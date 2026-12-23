import {createContext, useCallback, useContext, useEffect, useRef, useState} from 'react';

import type {CreateTableInput, FloorMap, Table, UpdateFloorMapInput, UpdateTableInput} from '@/types/firestore';

import type {useFloorEditorHistory} from './useFloorEditorHistory';

type Backend = ReturnType<typeof useFloorEditorHistory>;
type Command = {kind: 'create'; id: string; input: CreateTableInput} |
    {kind: 'update'; id: string; changes: UpdateTableInput} | {kind: 'remove'; id: string} |
    {kind: 'floor'; changes: UpdateFloorMapInput};
type Draft = {floor: FloorMap | null; tables: Table[]; commands: Command[]};

export const DraftTablesContext = createContext<Table[] | undefined>(undefined);
export const useDraftTables = () => useContext(DraftTablesContext);

/** Stage edits locally and replay them through the permission-checked persistence layer on Save. */
export function useFloorDraft(backend: Backend, floor: FloorMap | null, tables: Table[] | undefined) {
    const [draft, setDraft] = useState<Draft | null>(null);
    const current = useRef<Draft | null>(null);
    const past = useRef<Draft[]>([]);
    const future = useRef<Draft[]>([]);
    const completed = useRef(0);
    const ids = useRef(new Map<string, string>());
    const saving = useRef(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [partial, setPartial] = useState(false);
    const base = () => current.current ?? {floor, tables: tables ?? [], commands: []};
    const publish = (next: Draft | null) => {current.current = next; setDraft(next);};

    function stage(command: Command, apply: (state: Draft) => Draft) {
        if (saving.current || completed.current) return;
        const previous = base();
        const next = apply(previous);
        past.current.push(previous);
        future.current = [];
        setError(null);
        publish({...next, commands: [...previous.commands, command]});
    }

    function create(input: CreateTableInput, onCreated?: (id: string) => void) {
        const id = 'draft-' + crypto.randomUUID();
        const now = new Date().toISOString();
        const table: Table = {...input, id, floorMapId: input.floorMapId ?? null, positionX: input.positionX ?? null,
            positionY: input.positionY ?? null, width: input.width ?? null, height: input.height ?? null,
            rotation: input.rotation ?? null, createdAt: now, updatedAt: now};
        stage({kind: 'create', id, input}, (state) => ({...state, tables: [...state.tables, table]}));

        if (current.current?.tables.some((item) => item.id === id)) onCreated?.(id);
    }

    function update(id: string, changes: UpdateTableInput) {
        stage({kind: 'update', id, changes}, (state) => ({...state,
            tables: state.tables.map((table) => table.id === id ? {...table, ...changes} : table)}));
    }

    function remove(id: string) {
        stage({kind: 'remove', id}, (state) => ({...state, tables: state.tables.filter((table) => table.id !== id)}));
    }

    function updateFloor(changes: UpdateFloorMapInput) {
        stage({kind: 'floor', changes}, (state) => ({...state, floor: state.floor ? {...state.floor, ...changes} : null}));
    }

    function undo() {
        if (saving.current || completed.current || !past.current.length) return;
        const previous = past.current.pop()!;
        future.current.push(base());
        publish(previous);
    }

    function redo() {
        if (saving.current || completed.current || !future.current.length) return;
        past.current.push(base());
        publish(future.current.pop()!);
    }

    const discard = useCallback(() => {
        if (saving.current || completed.current) return;
        current.current = null; past.current = []; future.current = [];
        setDraft(null); setError(null);
    }, []);

    async function save() {
        if (saving.current || !current.current) return;
        saving.current = true;
        setBusy(true); setError(null);

        try {
            const commands = current.current.commands;
            const resolve = (id: string) => ids.current.get(id) ?? id;

            for (; completed.current < commands.length; completed.current++) {
                const command = commands[completed.current];

                if (command.kind === 'create') {
                    backend.create(command.input, (id) => ids.current.set(command.id, id));
                } else if (command.kind === 'update') backend.update(resolve(command.id), command.changes);
                else if (command.kind === 'remove') backend.remove(resolve(command.id));
                else {
                    const changes = {...command.changes};

                    if (changes.objectOrder) changes.objectOrder = changes.objectOrder.map((key) =>
                        key.startsWith('table:') ? 'table:' + resolve(key.slice(6)) : key);

                    if (changes.decorElements) changes.decorElements = changes.decorElements.map((element) => element.zone
                        ? {...element, zone: {...element.zone, tableIds: element.zone.tableIds.map(resolve)}} : element);
                    backend.updateFloor(changes);
                }
                await backend.settle();
            }
            completed.current = 0; ids.current.clear(); past.current = []; future.current = [];
            setPartial(false); publish(null);
        } catch (cause) {
            setPartial(completed.current > 0);
            setError(cause instanceof Error ? cause.message : 'Unable to save the floor draft.');
        } finally {
            saving.current = false; setBusy(false);
        }
    }

    useEffect(() => {
        if (!draft?.commands.length) return;
        const warn = (event: BeforeUnloadEvent) => {event.preventDefault(); event.returnValue = '';};
        window.addEventListener('beforeunload', warn);

        return () => window.removeEventListener('beforeunload', warn);
    }, [draft]);

    return {floor: draft?.floor ?? floor, tables: draft?.tables ?? tables, create, update, remove, updateFloor,
        undo, redo, save, discard, busy, error, partial, dirty: !!draft?.commands.length,
        canUndo: !busy && !partial && !!past.current.length, canRedo: !busy && !partial && !!future.current.length,
        history: draft?.commands.map((command) => command.kind === 'floor' ? 'Updated floor' :
            command.kind === 'create' ? 'Added table' : command.kind === 'remove' ? 'Deleted table' : 'Updated table') ?? []};
}
