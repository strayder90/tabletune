import {createContext, useCallback, useContext, useEffect, useRef, useState} from 'react';

import type {CreateTableInput, FloorMap, Table, UpdateFloorMapInput, UpdateTableInput} from '@/types/firestore';
import type {CanvasObject} from '@modules/floorEditor/utils/canvasTools';
import {floorAtLevel, type FloorLevel} from '@/utils/floorLevels';
import {moveStructures} from '@modules/floorEditor/utils/structureGeometry';
import type {FloorPlan} from '@modules/floorEditor/utils/floorPlanChanges';
import {toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';

import type {useFloorPersistence} from './useFloorPersistence';

type Backend = Pick<ReturnType<typeof useFloorPersistence>, 'save'>;
/** `level` is the floor on which the most recent change was made. */
type Draft = FloorPlan & {history: string[]; level: FloorLevel};

export type TableLayoutChanges = {creates: CreateTableInput[]; labels: {id: string; label: string}[]};

/** One undoable step made of several edits. New tables bring their own draft ID, so `floor` can refer to them. */
export interface DraftEdit {
    creates?: {id: string; input: CreateTableInput}[];
    updates?: {id: string; changes: UpdateTableInput}[];
    removes?: string[];
    floor?: UpdateFloorMapInput;
}

/** Repeated nudges within this time are one undo step. */
const MERGE_WINDOW_MS = 1000;

function draftTable(id: string, input: CreateTableInput): Table {
    const now = new Date().toISOString();

    return {...input, id, floorMapId: input.floorMapId ?? null, positionX: input.positionX ?? null,
        positionY: input.positionY ?? null, width: input.width ?? null, height: input.height ?? null,
        rotation: input.rotation ?? null, createdAt: now, updatedAt: now};
}

export const DraftTablesContext = createContext<Table[] | undefined>(undefined);
export const useDraftTables = () => useContext(DraftTablesContext);

/** Stage edits locally. Save compares the result with the floor the draft started from and writes the difference at once. */
export function useFloorDraft(backend: Backend, floor: FloorMap | null, tables: Table[] | undefined, level: FloorLevel = 1,
    onHistoryMove?: (level: FloorLevel, floor: FloorMap | null) => void) {
    const [draft, setDraft] = useState<Draft | null>(null);
    const current = useRef<Draft | null>(null);
    const past = useRef<Draft[]>([]);
    const future = useRef<Draft[]>([]);
    /** What the draft started from. Changes made elsewhere since then are not part of it. */
    const origin = useRef<FloorPlan | null>(null);
    const saving = useRef(false);
    const lastMerge = useRef<{key: string; at: number} | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<ShownError | null>(null);
    const base = (): Draft => current.current ?? {floor, tables: tables ?? [], history: [], level};
    const publish = (next: Draft | null) => {current.current = next; setDraft(next);};

    function stage(apply: (state: Draft) => Partial<FloorPlan>, label: string, mergeKey?: string) {
        if (saving.current) return;
        const previous = base();
        const now = Date.now();
        const merged = mergeKey && lastMerge.current?.key === mergeKey && now - lastMerge.current.at < MERGE_WINDOW_MS
            ? past.current.at(-1) : undefined;

        lastMerge.current = mergeKey ? {key: mergeKey, at: now} : null;
        origin.current ??= {floor: previous.floor, tables: previous.tables};

        if (!merged) past.current.push(previous);
        future.current = [];
        setError(null);
        publish({...previous, ...apply(previous), history: [...(merged ?? previous).history, label], level});
    }

    function applyTableLayout(changes: TableLayoutChanges) {
        if (!changes.creates.length && !changes.labels.length) return;
        const added = changes.creates.map((input) => draftTable('draft-' + crypto.randomUUID(), atLevel(input)));
        const labels = new Map(changes.labels.map(({id, label}) => [id, label]));

        stage((state) => ({tables: [
            ...state.tables.map((table) => labels.has(table.id) ? {...table, label: labels.get(table.id)!} : table), ...added,
        ]}), added.length ? 'Duplicated table layout' : 'Renumbered tables');
    }

    /** Applies several edits as one undo step. */
    function applyEdit({creates = [], updates = [], removes = [], floor: geometry}: DraftEdit, label: string, mergeKey?: string) {
        const changes = geometry && Object.keys(geometry).length ? scopedChanges(geometry) : null;

        if (!creates.length && !updates.length && !removes.length && !changes) return;
        const updated = new Map(updates.map(({id, changes: fields}) => [id, fields]));
        const removed = new Set(removes);

        // Untouched tables keep their identity, so the canvas does not draw them again.
        stage((state) => ({floor: state.floor && changes ? {...state.floor, ...changes} : state.floor,
            tables: !creates.length && !updates.length && !removes.length ? state.tables : [
                ...state.tables.filter(({id}) => !removed.has(id)).map((table) => updated.has(table.id) ? {...table, ...updated.get(table.id)} : table),
                ...creates.map(({id, input}) => draftTable(id, atLevel(input)))]}), label, mergeKey);
    }

    function applyCanvasPositions(positions: Pick<CanvasObject, 'key' | 'x' | 'y'>[], label: string, mergeKey?: string) {
        const map = base().floor;

        if (!map || !positions.length) return;
        const targets = (kind: string) => new Map(positions.filter(({key}) => key.startsWith(kind + ':'))
            .map((item) => [item.key.slice(kind.length + 1), item]));
        const structures = targets('structure');
        const decor = targets('decor');
        const layout = floorAtLevel(map, level);

        applyEdit({
            updates: [...targets('table')].map(([id, {x, y}]) => ({id, changes: {positionX: x, positionY: y}})),
            floor: {
                ...(structures.size && layout.structureElements ? {structureElements: moveStructures(layout.structureElements, structures)} : {}),
                ...(decor.size && layout.decorElements ? {decorElements: layout.decorElements.map((item) => {
                    const target = decor.get(item.id);

                    return target ? {...item, x: target.x, y: target.y} : item;
                })} : {}),
            },
        }, label, mergeKey);
    }

    function atLevel(input: CreateTableInput): CreateTableInput {
        return level === 2 ? {...input, level} : input;
    }

    function create(source: CreateTableInput, onCreated?: (id: string) => void) {
        const id = 'draft-' + crypto.randomUUID();

        stage((state) => ({tables: [...state.tables, draftTable(id, atLevel(source))]}), 'Added table');

        if (current.current?.tables.some((item) => item.id === id)) onCreated?.(id);
    }

    function update(id: string, changes: UpdateTableInput) {
        stage((state) => ({tables: state.tables.map((table) => table.id === id ? {...table, ...changes} : table)}), 'Updated table');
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

        stage((state) => ({floor: state.floor ? {...state.floor, ...changes} : null}), 'Updated floor');
    }

    function undo() {
        if (saving.current || !past.current.length) return;
        lastMerge.current = null;
        const previous = past.current.pop()!;
        const undone = base();
        future.current.push(undone);
        publish(previous);
        onHistoryMove?.(undone.level, previous.floor);
    }

    function redo() {
        if (saving.current || !future.current.length) return;
        lastMerge.current = null;
        past.current.push(base());
        const next = future.current.pop()!;
        publish(next);
        onHistoryMove?.(next.level, next.floor);
    }

    const discard = useCallback(() => {
        if (saving.current) return;
        current.current = null; origin.current = null; past.current = []; future.current = []; lastMerge.current = null;
        setDraft(null); setError(null);
    }, []);

    async function save() {
        if (saving.current || !current.current || !origin.current) return;
        saving.current = true;
        lastMerge.current = null;
        setBusy(true); setError(null);

        try {
            await backend.save(origin.current, current.current);
            origin.current = null; past.current = []; future.current = [];
            publish(null);
        } catch (cause) {
            setError(toShownError(cause, 'save-floor'));
        } finally {
            saving.current = false; setBusy(false);
        }
    }

    useEffect(() => {
        if (!draft?.history.length) return;
        const warn = (event: BeforeUnloadEvent) => {event.preventDefault(); event.returnValue = '';};
        window.addEventListener('beforeunload', warn);

        return () => window.removeEventListener('beforeunload', warn);
    }, [draft]);

    return {floor: draft?.floor ?? floor, tables: draft?.tables ?? tables, create, update, updateFloor, applyTableLayout, applyCanvasPositions, applyEdit,
        undo, redo, save, discard, busy, error, dirty: !!draft?.history.length,
        canUndo: !busy && !!past.current.length, canRedo: !busy && !!future.current.length,
        history: draft?.history ?? []};
}
