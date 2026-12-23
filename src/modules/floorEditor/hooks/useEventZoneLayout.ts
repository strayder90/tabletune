import {useMemo} from 'react';

import type {FloorMap, Table} from '@/types/firestore';
import {readEventZoneSnapshot} from '@modules/floorEditor/utils/eventZoneSnapshot';
import {ROOM_WIDTH, ROOM_HEIGHT} from '@modules/floorEditor/utils/gridUtils';
import {DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';

export function useEventZoneLayout(canvasData: string | undefined, venueId: string, floorMapId: string | null | undefined,
    floor: FloorMap | null | undefined, liveTables: Table[] | undefined) {
    const snapshot = useMemo(() => readEventZoneSnapshot(canvasData, venueId, floorMapId), [canvasData, venueId, floorMapId]);

    return {
        tables: snapshot?.tables ?? liveTables,
        canvasProps: {
            structureElements: snapshot?.structureElements ?? floor?.structureElements,
            decorElements: snapshot?.decorElements ?? floor?.decorElements,
            objectOrder: snapshot?.objectOrder ?? floor?.objectOrder,
            layoutTables: snapshot?.tables,
            roomWidth: snapshot?.canvasWidth ?? floor?.canvasWidth ?? ROOM_WIDTH,
            roomHeight: snapshot?.canvasHeight ?? floor?.canvasHeight ?? ROOM_HEIGHT,
            backgroundColor: snapshot?.backgroundColor ?? floor?.backgroundColor ?? '#333333',
            gridStep: snapshot?.gridStep ?? floor?.gridStep ?? DEFAULT_GRID_STEP,
        },
    };
}
