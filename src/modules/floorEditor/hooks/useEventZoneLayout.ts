import {useMemo} from 'react';

import type {FloorMap, Table} from '@/types/firestore';
import {readEventZoneSnapshot} from '@modules/floorEditor/utils/eventZoneSnapshot';
import {ROOM_WIDTH, ROOM_HEIGHT} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';
import {floorAtLevel, tablesAtLevel} from '@/utils/floorLevels';
import {useOperationalFloorLevel} from '@modules/floorEditor/hooks/useOperationalFloorLevel';

export function useEventZoneLayout(canvasData: string | undefined, venueId: string, floorMapId: string | null | undefined,
    floor: FloorMap | null | undefined, liveTables: Table[] | undefined, targetTableId?: string | null) {
    const snapshot = useMemo(() => readEventZoneSnapshot(canvasData, venueId, floorMapId), [canvasData, venueId, floorMapId]);

    const allTables = snapshot?.tables ?? liveTables;
    // A legacy snapshot without table IDs uses live tables, but remains a single-level event.
    const hasSecondLevel = Boolean(snapshot ? snapshot.secondLevel : !canvasData && floor?.secondLevel);
    const {level, setLevel} = useOperationalFloorLevel(hasSecondLevel, allTables?.find((table) => table.id === targetTableId)?.level);
    const tables = useMemo(() => allTables && tablesAtLevel(allTables, level), [allTables, level]);
    const layout = snapshot && floor ? {...floor, ...snapshot, secondLevel: snapshot.secondLevel} : floor;
    const current = layout ? floorAtLevel(layout, level) : snapshot?.secondLevel && level === 2 ? snapshot.secondLevel : snapshot;

    return {
        tables,
        allTables,
        hasSecondLevel, level, setLevel,
        canvasProps: {
            structureElements: current?.structureElements,
            decorElements: current?.decorElements,
            objectOrder: current?.objectOrder,
            layoutTables: tables,
            roomWidth: current?.canvasWidth ?? ROOM_WIDTH,
            roomHeight: current?.canvasHeight ?? ROOM_HEIGHT,
            backgroundColor: current?.backgroundColor ?? '#333333',
            gridStep: current?.gridStep ?? DEFAULT_GRID_STEP,
        },
    };
}
