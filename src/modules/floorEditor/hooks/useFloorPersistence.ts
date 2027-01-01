import {useCallback, useRef, useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';

import {floorMapKeys, tableKeys} from '@/hooks/queryKeys';
import {importFloorPlan, saveFloorPlan} from '@/services/floorPlanPersistence';
import {findReservedTable} from '@/services/reservations';
import {onBothLevels, remapLayoutTables} from '@/utils/floorLayout';
import type {FloorMap, Table} from '@/types/firestore';
import {readFloorPlanFile} from '@modules/floorEditor/utils/floorPlanFile';
import {assertTableLabels, floorPlanChanges, type FloorPlan} from '@modules/floorEditor/utils/floorPlanChanges';
import {toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';
import {FirestoreServiceError, RefusedError} from '@/services/errors';

interface Options {
    floorMapId: string;
    venueId: string;
    organizationId: string;
    /** The latest stored tables, to notice one that was removed elsewhere. */
    tables: Table[] | undefined;
    canCreateTable: boolean;
    canUpdateTable: boolean;
    canDeleteTable: boolean;
    canUpdateFloor: boolean;
    canCreateFloor: boolean;
    onImported?: (floorMapId: string) => void;
}

function requirePermission(allowed: boolean): void {
    if (!allowed) throw new FirestoreServiceError('permission-denied', 'The role does not allow this change.');
}

/** Permission-checked writes of the floor editor: saving a whole draft and importing a file. */
export function useFloorPersistence({
    floorMapId, venueId, organizationId, tables, canCreateTable, canUpdateTable, canDeleteTable, canUpdateFloor, canCreateFloor, onImported,
}: Options) {
    const client = useQueryClient();
    const importing = useRef(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<ShownError | null>(null);

    async function save(before: FloorPlan, after: FloorPlan): Promise<void> {
        const changes = floorPlanChanges(before, after);
        const {floor, creates, updates, removes} = changes;

        if (!floor && !creates.length && !updates.length && !removes.length) return;
        requirePermission((!floor || canUpdateFloor) && (!creates.length || canCreateTable) &&
            (!updates.length || canUpdateTable) && (!removes.length || canDeleteTable));
        assertTableLabels(after.tables, changes);

        const labels = new Map(before.tables.map(({id, label}) => [id, label]));
        const stored = new Set(tables?.map(({id}) => id));
        const missing = [...updates.map(({id}) => id), ...removes].find((id) => !stored.has(id));

        if (missing) throw new RefusedError('floor/changed', `Table ${labels.get(missing) ?? ''} was removed elsewhere. Discard your changes to load the latest floor.`);

        if (removes.length) {
            const reserved = await findReservedTable(removes, organizationId);

            if (reserved) {
                throw new RefusedError('table/reserved', `Table ${labels.get(reserved) ?? ''} is referenced by a reservation and cannot be deleted. Undo the deletion to save your other changes.`);
            }
        }

        const ids = await saveFloorPlan(floorMapId, changes);
        const resolve = (id: string) => ids.get(id) ?? id;
        const kept = new Set(after.tables.map(({id}) => id));

        // Show the saved floor at once. The refetch only confirms it.
        client.setQueryData(tableKeys.byFloorMap(venueId, floorMapId), after.tables.map((table) => ({...table, id: resolve(table.id)})));

        if (after.floor && floor) client.setQueryData<FloorMap>(floorMapKeys.detail(floorMapId),
            onBothLevels(after.floor, (layout) => remapLayoutTables(layout, (id) => kept.has(id) ? resolve(id) : undefined)));

        if (creates.length || updates.length || removes.length) void client.invalidateQueries({queryKey: tableKeys.all});

        if (floor) void client.invalidateQueries({queryKey: floorMapKeys.all});
    }

    const importFile = useCallback(async (file: File) => {
        if (importing.current) return;
        importing.current = true;
        setBusy(true);
        setError(null);
        let isRead = false;

        try {
            requirePermission(canCreateFloor && canCreateTable);

            if (!venueId || !organizationId || !onImported) throw new FirestoreServiceError('failed-precondition', 'The venue is not known yet.');

            const plan = await readFloorPlanFile(file);
            isRead = true;
            const id = await importFloorPlan({...plan.floor, venueId, organizationId, activeMap: false}, plan.tables);

            void client.invalidateQueries({queryKey: floorMapKeys.all});
            void client.invalidateQueries({queryKey: tableKeys.all});
            onImported(id);
        } catch (cause: unknown) {
            setError(toShownError(cause, isRead ? 'create-floor' : 'import-floor'));
        } finally {
            importing.current = false;
            setBusy(false);
        }
    }, [canCreateFloor, canCreateTable, venueId, organizationId, onImported, client]);

    return {save, importFile, busy, error, setError};
}
