import type {FloorLevelLayout, FloorMap} from '@/types/firestore';

export type FloorLevel = 1 | 2;

export const floorCount = (map: Pick<FloorMap, 'secondLevel'>): 1 | 2 => map.secondLevel ? 2 : 1;

export function createSecondLevel({canvasWidth, canvasHeight, gridStep, backgroundColor}: FloorLevelLayout): FloorLevelLayout {
    return {canvasWidth, canvasHeight, gridStep, backgroundColor, structureElements: [], decorElements: [], objectOrder: []};
}

export function floorAtLevel(map: FloorMap, level: FloorLevel): FloorMap {
    if (level === 1 || !map.secondLevel) return map;
    const upper = map.secondLevel;

    return {...map, ...upper, structureElements: upper.structureElements, decorElements: upper.decorElements, objectOrder: upper.objectOrder,
        objectGroups: upper.objectGroups, lockedTableIds: upper.lockedTableIds};
}

export function tablesAtLevel<T extends {level?: FloorLevel}>(tables: T[], level: FloorLevel): T[] {
    return tables.filter((table) => (table.level ?? 1) === level);
}
