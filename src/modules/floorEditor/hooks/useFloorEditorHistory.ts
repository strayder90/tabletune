import {useCallback, useEffect, useRef, useState} from 'react';
import {hashKey, useQueryClient} from '@tanstack/react-query';

import {floorMapKeys, tableKeys} from '@/hooks/queryKeys';
import {getFloorMap, updateFloorMap} from '@/services/floorMaps';
import {createTable, deleteTable, getTable, updateTable} from '@/services/tables';
import {getVenueBookings} from '@/services/reservations';
import {importFloorPlan, restoreFloorTable} from '@/services/floorPlanPersistence';
import {getErrorMessage} from '@modules/app/utils/errorMessages';
import type {CreateTableInput, FloorMap, Table, UpdateFloorMapInput, UpdateTableInput} from '@/types/firestore';
import type {SaveState} from '@modules/floorEditor/types';
import {downloadFloorPlan, parseFloorPlanFile} from '@modules/floorEditor/utils/floorPlanFile';

type FloorChanges = Omit<UpdateFloorMapInput, 'activeMap'>;
type Action =
    | {kind: 'create'; table: Table; label: string}
    | {kind: 'delete'; table: Table; label: string}
    | {kind: 'table'; id: string; before: UpdateTableInput; after: UpdateTableInput; label: string}
    | {kind: 'floor'; before: FloorChanges; after: FloorChanges; label: string};

interface Options {
    floorMapId: string;
    venueId: string;
    organizationId: string;
    floor: FloorMap | null | undefined;
    tables: Table[] | undefined;
    canCreateTable: boolean;
    canUpdateTable: boolean;
    canDeleteTable: boolean;
    canUpdateFloor: boolean;
    canCreateFloor: boolean;
    onImported?: (floorMapId: string) => void;
}

function previousFields<T extends object>(source: T, changes: Partial<T>): Partial<T> {
    return Object.fromEntries(Object.keys(changes).map((key) => [key, source[key as keyof T] ?? null])) as Partial<T>;
}

function fieldsMatch<T extends object>(source: T, expected: Partial<T>): boolean {
    return Object.entries(expected).every(([key, value]) => {
        const current = source[key as keyof T] ?? null;

        // Firestore may reorder map keys inside the array. Element order still matters.
        if (Array.isArray(value)) return hashKey([current ?? []]) === hashKey([value]);

        if (value && typeof value === 'object') return hashKey([current]) === hashKey([value]);

        return current === (value ?? null);
    });
}

function requirePermission(allowed: boolean): void {
    if (!allowed) throw new Error('You do not have permission to make this change.');
}

export function useFloorEditorHistory({
    floorMapId, venueId, organizationId, floor, tables, canCreateTable, canUpdateTable,
    canDeleteTable, canUpdateFloor, canCreateFloor, onImported,
}: Options) {
    const client = useQueryClient();
    const floorRef = useRef(floor);
    const tablesRef = useRef(new Map((tables ?? []).map((table) => [table.id, table])));
    const past = useRef<Action[]>([]);
    const future = useRef<Action[]>([]);
    const queue = useRef<Promise<void>>(Promise.resolve());
    const pending = useRef(0);
    const failure = useRef<unknown>(null);
    const optimistic = useRef(new Map<number, {id: string; changes: UpdateTableInput}>());
    const nextEdit = useRef(0);
    const [busy, setBusy] = useState(false);
    const [saveState, setSaveState] = useState<SaveState>('saved');
    const [error, setError] = useState<string | null>(null);
    const [, refreshHistory] = useState(0);

    useEffect(() => {
        if (pending.current) return;
        floorRef.current = floor;

        if (tables) tablesRef.current = new Map(tables.map((table) => [table.id, table]));
    }, [floor, tables]);

    useEffect(() => {
        past.current = [];
        future.current = [];
        refreshHistory((n) => n + 1);
    }, [floorMapId]);

    const syncTables = useCallback(() => {
        const next = Array.from(tablesRef.current.values()).map((table) => {
            let result = table;

            for (const edit of optimistic.current.values()) {
                if (edit.id === table.id) result = {...result, ...edit.changes};
            }

            return result;
        });

        client.setQueryData(tableKeys.byFloorMap(venueId, floorMapId), next);

        for (const table of next) client.setQueryData(tableKeys.detail(table.id), table);

        if (!optimistic.current.size) void client.invalidateQueries({queryKey: tableKeys.all});
    }, [client, venueId, floorMapId]);

    const syncFloor = useCallback(() => {
        if (floorRef.current) client.setQueryData(floorMapKeys.detail(floorMapId), floorRef.current);
        void client.invalidateQueries({queryKey: floorMapKeys.all});
    }, [client, floorMapId]);

    const enqueue = useCallback((task: () => Promise<void>) => {
        pending.current++;
        setBusy(true);
        setSaveState('saving');
        setError(null);
        queue.current = queue.current.then(task).catch((cause: unknown) => {
            failure.current = cause;
            setError(getErrorMessage(cause));
            setSaveState('unsaved');
        }).finally(() => {
            pending.current--;

            if (!pending.current) {
                setBusy(false);
                setSaveState((state) => state === 'unsaved' ? state : 'saved');
                refreshHistory((n) => n + 1);
            }
        });
    }, []);

    const settle = useCallback(async () => {
        await queue.current;

        if (failure.current) {
            const cause = failure.current;
            failure.current = null;
            throw cause;
        }
    }, []);

    const record = useCallback((action: Action, reversible = true) => {
        future.current = [];

        if (reversible) past.current = [...past.current.slice(-49), action];
        else past.current = [];
        refreshHistory((n) => n + 1);
    }, []);

    const currentTable = useCallback((id: string): Table => {
        const table = tablesRef.current.get(id);

        if (!table || table.venueId !== venueId || table.floorMapId !== floorMapId) throw new Error('This table is unavailable on the current floor.');

        return table;
    }, [venueId, floorMapId]);

    const validateLabel = useCallback((label: string, exceptId?: string): string => {
        const trimmed = label.trim();

        if (!trimmed || trimmed.length > 100) throw new Error('Enter a table label of at most 100 characters.');

        if (Array.from(tablesRef.current.values()).some((table) =>
            table.id !== exceptId && table.label.trim().toLowerCase() === trimmed.toLowerCase())) {
            throw new Error('A table with this label already exists on this floor.');
        }

        return trimmed;
    }, []);

    const safeDelete = useCallback(async (id: string, expected?: Table) => {
        requirePermission(canDeleteTable);
        const table = await getTable(id);

        if (!table || table.venueId !== venueId || table.floorMapId !== floorMapId) throw new Error('This table is unavailable on the current floor.');

        if (expected && !fieldsMatch(table, {label: expected.label, shape: expected.shape, capacity: expected.capacity,
            positionX: expected.positionX, positionY: expected.positionY, width: expected.width, height: expected.height,
            rotation: expected.rotation, diameter: expected.diameter ?? null})) {
            throw new Error('This table changed elsewhere. History cannot be applied safely.');
        }

        const bookings = await getVenueBookings(venueId, organizationId);

        if (bookings.some((booking) => booking.tableId === id)) throw new Error('This table is referenced by a reservation and cannot be deleted.');
        await deleteTable(id);
        tablesRef.current.delete(id);
        client.removeQueries({queryKey: tableKeys.detail(id), exact: true});
        syncTables();

        return table;
    }, [canDeleteTable, venueId, floorMapId, organizationId, client, syncTables]);

    /** Refuses a bulk deletion before its first write, so it cannot stop half way at a reserved table. */
    const verifyRemovals = useCallback(async (removals: string[]) => {
        const bookings = await getVenueBookings(venueId, organizationId);
        const reserved = removals.find((id) => bookings.some((booking) => booking.tableId === id));

        if (reserved) {
            throw new Error(`Table ${tablesRef.current.get(reserved)?.label ?? ''} is referenced by a reservation and cannot be deleted. Undo the deletion to save your other changes.`);
        }
    }, [venueId, organizationId]);

    const restore = useCallback(async (table: Table) => {
        requirePermission(canCreateTable);
        validateLabel(table.label, table.id);
        await restoreFloorTable(table);
        tablesRef.current.set(table.id, table);
        syncTables();
    }, [canCreateTable, syncTables, validateLabel]);

    const writeTable = useCallback(async (id: string, changes: UpdateTableInput) => {
        requirePermission(canUpdateTable);

        if (changes.floorMapId !== undefined) throw new Error('Moving tables between floors is unavailable in this editor.');
        const table = currentTable(id);

        if (changes.label !== undefined) validateLabel(changes.label, id);

        await updateTable(id, changes);
        tablesRef.current.set(id, {...table, ...changes});
        syncTables();
    }, [canUpdateTable, currentTable, syncTables, validateLabel]);

    const writeFloor = useCallback(async (changes: FloorChanges) => {
        requirePermission(canUpdateFloor);

        if (!floorRef.current) throw new Error('The floor is unavailable.');

        if ('activeMap' in changes) throw new Error('Active floor selection cannot be changed here.');
        await updateFloorMap(floorMapId, changes);
        floorRef.current = {...floorRef.current, ...changes};
        syncFloor();
    }, [canUpdateFloor, floorMapId, syncFloor]);

    const create = useCallback((input: CreateTableInput, onCreated?: (id: string) => void) => {
        enqueue(async () => {
            requirePermission(canCreateTable);

            if (input.venueId !== venueId || input.floorMapId !== floorMapId) throw new Error('The table must belong to this floor.');
            const label = validateLabel(input.label);
            const id = await createTable({...input, label});
            const now = new Date().toISOString();
            const table: Table = {id, venueId, floorMapId, label, shape: input.shape, capacity: input.capacity,
                ...(input.level ? {level: input.level} : {}),
                positionX: input.positionX ?? null, positionY: input.positionY ?? null, width: input.width ?? null,
                height: input.height ?? null, rotation: input.rotation ?? null, diameter: input.diameter ?? null,
                createdAt: now, updatedAt: now};

            tablesRef.current.set(id, table);
            syncTables();
            record({kind: 'create', table, label: `Added ${table.label}`}, canDeleteTable);
            onCreated?.(id);
        });
    }, [enqueue, canCreateTable, canDeleteTable, venueId, floorMapId, syncTables, record, validateLabel]);

    const update = useCallback((id: string, input: UpdateTableInput) => {
        const changes = input.label === undefined ? input : {...input, label: input.label.trim()};
        const token = nextEdit.current++;
        const table = tablesRef.current.get(id);

        if (canUpdateTable && table && table.venueId === venueId && table.floorMapId === floorMapId &&
            changes.floorMapId === undefined) {
            optimistic.current.set(token, {id, changes});
            syncTables();
        }

        enqueue(async () => {
            try {
                const current = currentTable(id);
                const before = previousFields<Table>(current, changes) as UpdateTableInput;

                if (fieldsMatch(current, changes)) return;
                await writeTable(id, changes);
                record({kind: 'table', id, before, after: changes, label: `Updated ${current.label}`});
            } finally {
                if (optimistic.current.delete(token)) syncTables();
            }
        });
    }, [enqueue, currentTable, writeTable, record, canUpdateTable, venueId, floorMapId, syncTables]);

    const remove = useCallback((id: string) => {
        enqueue(async () => {
            const table = await safeDelete(id);

            record({kind: 'delete', table, label: `Deleted ${table.label}`}, canCreateTable);
        });
    }, [enqueue, safeDelete, record, canCreateTable]);

    const updateFloor = useCallback((changes: FloorChanges) => {
        enqueue(async () => {
            if (!floorRef.current) throw new Error('The floor is unavailable.');

            if (fieldsMatch(floorRef.current, changes)) return;
            const before = previousFields<FloorMap>(floorRef.current, changes) as FloorChanges;

            for (const field of ['structureElements', 'decorElements', 'objectOrder', 'objectGroups', 'lockedTableIds'] as const) {
                if (changes[field] !== undefined) Object.assign(before, {[field]: floorRef.current[field] ?? []});
            }

            await writeFloor(changes);
            record({kind: 'floor', before, after: changes,
                label: changes.objectOrder ? 'Reordered floor objects' :
                    changes.structureElements !== undefined ? 'Updated floor structure' :
                    changes.decorElements !== undefined ? 'Updated floor furniture' : 'Updated floor settings'});
        });
    }, [enqueue, writeFloor, record]);

    const replay = useCallback(async (action: Action, forward: boolean) => {
        if (action.kind === 'create' || action.kind === 'delete') {
            const shouldExist = action.kind === 'create' ? forward : !forward;

            if (shouldExist) await restore(action.table);
            else await safeDelete(action.table.id, action.table);
        } else if (action.kind === 'table') {
            const expected = forward ? action.before : action.after;
            const live = await getTable(action.id);

            if (!live || !fieldsMatch(live, expected)) throw new Error('This table changed elsewhere. History cannot be applied safely.');
            await writeTable(action.id, forward ? action.after : action.before);
        } else {
            const expected = forward ? action.before : action.after;
            const live = await getFloorMap(floorMapId);

            if (!live || !fieldsMatch(live, expected)) throw new Error('This floor changed elsewhere. History cannot be applied safely.');
            await writeFloor(forward ? action.after : action.before);
        }
    }, [restore, safeDelete, writeTable, writeFloor, floorMapId]);

    const undo = useCallback(() => {
        if (pending.current || !past.current.length) return;
        enqueue(async () => {
            const action = past.current[past.current.length - 1];

            await replay(action, false);
            past.current.pop();
            future.current.push(action);
        });
    }, [enqueue, replay]);

    const redo = useCallback(() => {
        if (pending.current || !future.current.length) return;
        enqueue(async () => {
            const action = future.current[future.current.length - 1];

            await replay(action, true);
            future.current.pop();
            past.current.push(action);
        });
    }, [enqueue, replay]);

    const importFile = useCallback((file: File) => {
        enqueue(async () => {
            requirePermission(canCreateFloor && canCreateTable);

            if (!venueId || !organizationId || !onImported) throw new Error('The destination venue is unavailable.');

            if (file.size > 1024 * 1024) throw new Error('The floor plan file must be smaller than 1 MB.');
            const plan = parseFloorPlanFile(await file.text());
            const id = await importFloorPlan({...plan.floor, venueId, organizationId, activeMap: false}, plan.tables);

            void client.invalidateQueries({queryKey: floorMapKeys.all});
            void client.invalidateQueries({queryKey: tableKeys.all});
            onImported(id);
        });
    }, [enqueue, canCreateFloor, canCreateTable, venueId, organizationId, onImported, client]);

    const exportFile = useCallback(() => {
        if (!floorRef.current) return;

        try {
            downloadFloorPlan(floorRef.current, Array.from(tablesRef.current.values()));
        } catch (cause: unknown) {
            setError(getErrorMessage(cause));
        }
    }, []);

    return {create, update, remove, updateFloor, undo, redo, canUndo: !busy && past.current.length > 0,
        canRedo: !busy && future.current.length > 0, history: past.current.map((action) => action.label),
        saveState, error, clearError: () => setError(null), busy, importFile, exportFile, settle, verifyRemovals};
}
