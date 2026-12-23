import {createContext, useCallback, useContext, useEffect, useRef, useState} from 'react';

import type {CreateTableInput, FloorMap, Table, UpdateFloorMapInput, UpdateTableInput} from '@/types/firestore';
import type {CanvasObject} from '@modules/floorEditor/utils/canvasTools';
import {floorAtLevel, type FloorLevel} from '@/utils/floorLevels';

import type {useFloorEditorHistory} from './useFloorEditorHistory';

type Backend = ReturnType<typeof useFloorEditorHistory>;
type Command = {kind: 'create'; id: string; input: CreateTableInput} |
    {kind: 'update'; id: string; changes: UpdateTableInput} | {kind: 'remove'; id: string} |
    {kind: 'floor'; changes: UpdateFloorMapInput};
/** `level` is the floor on which the most recent command was made. */
type Draft = {floor: FloorMap | null; tables: Table[]; commands: Command[]; history: string[]; level: FloorLevel};

export type TableLayoutChanges = {creates: CreateTableInput[]; labels: {id: string; label: string}[]};

export const DraftTablesContext = createContext<Table[] | undefined>(undefined);
export const useDraftTables = () => useContext(DraftTablesContext);

/** Stage edits locally and replay them through the permission-checked persistence layer on Save. */
export function useFloorDraft(backend: Backend, floor: FloorMap | null, tables: Table[] | undefined, level: FloorLevel = 1,
    onHistoryMove?: (level: FloorLevel, floor: FloorMap | null) => void) {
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
    const base = (): Draft => current.current ?? {floor, tables: tables ?? [], commands: [], history: [], level};
    const publish = (next: Draft | null) => {current.current = next; setDraft(next);};

    function stage(command: Command | Command[], apply: (state: Draft) => Draft, label?: string) {
        if (saving.current || completed.current) return;
        const previous = base();
        const next = apply(previous);
        past.current.push(previous);
        future.current = [];
        setError(null);
        const commands = Array.isArray(command) ? command : [command];
        const first = commands[0];
        const description = label ?? (first.kind === 'floor' ? 'Updated floor' : first.kind === 'create' ? 'Added table' :
            first.kind === 'remove' ? 'Deleted table' : 'Updated table');

        publish({...next, commands: [...previous.commands, ...commands], history: [...previous.history, description], level});
    }

    function applyTableLayout(changes: TableLayoutChanges) {
        const commands: Command[] = [];
        const added: Table[] = [];
        const now = new Date().toISOString();

        for (const source of changes.creates) {
            const input = atLevel(source);
            const id = 'draft-' + crypto.randomUUID();

            commands.push({kind: 'create', id, input});
            added.push({...input, id, floorMapId: input.floorMapId ?? null, positionX: input.positionX ?? null,
                positionY: input.positionY ?? null, width: input.width ?? null, height: input.height ?? null,
                rotation: input.rotation ?? null, createdAt: now, updatedAt: now});
        }
        // Free all original labels first so swaps also pass the persistence layer's uniqueness check.
        const temporary = changes.labels.map(({id}) => ({kind: 'update' as const, id,
            changes: {label: '__layout_' + crypto.randomUUID()}}));

        commands.push(...temporary, ...changes.labels.map(({id, label}) => ({kind: 'update' as const, id, changes: {label}})));

        if (!commands.length) return;

        const labels = new Map(changes.labels.map(({id, label}) => [id, label]));

        stage(commands, (state) => ({...state, tables: [
            ...state.tables.map((table) => labels.has(table.id) ? {...table, label: labels.get(table.id)!} : table), ...added,
        ]}), changes.creates.length ? 'Duplicated table layout' : 'Renumbered tables');
    }

    function applyCanvasPositions(positions: Pick<CanvasObject, 'key' | 'x' | 'y'>[], label: string) {
        const previous = base();

        if (!previous.floor || !positions.length) return;
        const commands: Command[] = [];
        const tables = new Map(positions.filter(({key}) => key.startsWith('table:')).map((item) => [item.key.slice(6), item]));
        const structures = new Map(positions.filter(({key}) => key.startsWith('structure:')).map((item) => [item.key.slice(10), item]));
        const decor = new Map(positions.filter(({key}) => key.startsWith('decor:')).map((item) => [item.key.slice(6), item]));

        for (const [id, {x, y}] of tables) commands.push({kind: 'update', id, changes: {positionX: x, positionY: y}});
        const layout = floorAtLevel(previous.floor, level);
        const geometry: UpdateFloorMapInput = {};

        if (structures.size) geometry.structureElements = layout.structureElements?.map((item) =>
            structures.has(item.id) ? {...item, x: structures.get(item.id)!.x, y: structures.get(item.id)!.y} : item);

        if (decor.size) geometry.decorElements = layout.decorElements?.map((item) =>
            decor.has(item.id) ? {...item, x: decor.get(item.id)!.x, y: decor.get(item.id)!.y} : item);

        const floorChanges = scopedChanges(geometry);

        if (structures.size || decor.size) commands.push({kind: 'floor', changes: floorChanges});

        if (!commands.length) return;

        stage(commands, (state) => ({...state, floor: state.floor ? {...state.floor, ...floorChanges} : null,
            tables: state.tables.map((item) => tables.has(item.id)
                ? {...item, positionX: tables.get(item.id)!.x, positionY: tables.get(item.id)!.y} : item)}), label);
    }

    function atLevel(input: CreateTableInput): CreateTableInput {
        return level === 2 ? {...input, level} : input;
    }

    function create(source: CreateTableInput, onCreated?: (id: string) => void) {
        const input = atLevel(source);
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

    function scopedChanges(changes: UpdateFloorMapInput): UpdateFloorMapInput {
        const upper = base().floor?.secondLevel;

        if (level !== 2 || !upper) return changes;
        const {name, ...geometry} = changes;

        return {...(name !== undefined ? {name} : {}),
            ...(Object.keys(geometry).length ? {secondLevel: {...upper, ...geometry}} : {})};
    }

    function updateFloor(input: UpdateFloorMapInput) {
        const changes = scopedChanges(input);
        stage({kind: 'floor', changes}, (state) => ({...state, floor: state.floor ? {...state.floor, ...changes} : null}));
    }

    function undo() {
        if (saving.current || completed.current || !past.current.length) return;
        const previous = past.current.pop()!;
        const undone = base();
        future.current.push(undone);
        publish(previous);
        onHistoryMove?.(undone.level, previous.floor);
    }

    function redo() {
        if (saving.current || completed.current || !future.current.length) return;
        past.current.push(base());
        const next = future.current.pop()!;
        publish(next);
        onHistoryMove?.(next.level, next.floor);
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

                    if (changes.secondLevel) changes.secondLevel = {...changes.secondLevel};
                    const layout = changes.secondLevel ?? changes;

                    if (layout.objectOrder) layout.objectOrder = layout.objectOrder.map((key) =>
                        key.startsWith('table:') ? 'table:' + resolve(key.slice(6)) : key);

                    if (layout.decorElements) layout.decorElements = layout.decorElements.map((element) => element.zone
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

    return {floor: draft?.floor ?? floor, tables: draft?.tables ?? tables, create, update, remove, updateFloor, applyTableLayout, applyCanvasPositions,
        undo, redo, save, discard, busy, error, partial, dirty: !!draft?.commands.length,
        canUndo: !busy && !partial && !!past.current.length, canRedo: !busy && !partial && !!future.current.length,
        history: draft?.history ?? []};
}
