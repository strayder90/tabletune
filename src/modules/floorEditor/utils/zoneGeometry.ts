import type {DecorElement, Table} from '@/types/firestore';
import {floorAreaStyle, isAreaType} from '@/utils/floorAreas';
import {getTableDimensions, tableFootprint} from '@modules/floorEditor/utils/tableUtils';

export function zoneData(element: DecorElement): NonNullable<DecorElement['zone']> {
    return element.zone ?? {tableIds: [], visible: true,
        color: isAreaType(element.type) ? floorAreaStyle(element.type).fill : '#6366F1'};
}

export function tableZone(decor: DecorElement[], tableId: string): DecorElement | undefined {
    return decor.find((element) => isAreaType(element.type) && element.zone?.tableIds.includes(tableId));
}

/** Assignments are exclusive, including zones currently hidden on the canvas. */
export function toggleZoneTable(decor: DecorElement[], zoneId: string, tableId: string): DecorElement[] {
    const zone = decor.find((element) => element.id === zoneId && isAreaType(element.type));

    if (!zone || zone.locked) return decor;
    const data = zoneData(zone);
    const owner = tableZone(decor, tableId);

    if (owner && owner.id !== zoneId) return decor;
    const tableIds = data.tableIds.includes(tableId) ? data.tableIds.filter((id) => id !== tableId) : [...data.tableIds, tableId];

    return decor.map((element) => element.id === zoneId ? {...element, zone: {...data, tableIds}} : element);
}

/** Bounds include the rotated table footprint and padding for the zone label. */
export function zoneBounds(element: DecorElement, tables: Table[], roomWidth: number, roomHeight: number) {
    const ids = new Set(zoneData(element).tableIds);
    const boxes = tables.flatMap((table) => {
        if (!ids.has(table.id) || table.positionX === null || table.positionY === null) return [];
        const dimensions = getTableDimensions(table.shape, table.capacity, table.width, table.height, table.diameter);
        const box = tableFootprint({...dimensions, round: table.shape === 'round', rotation: table.rotation ?? 0});
        const x = table.positionX + box.offsetX;
        const y = table.positionY + box.offsetY;

        return [{x, y, right: x + box.width, bottom: y + box.height}];
    });

    if (!boxes.length) return null;
    const x = Math.max(0, Math.min(...boxes.map((box) => box.x)) - 16);
    const y = Math.max(0, Math.min(...boxes.map((box) => box.y)) - 28);
    const right = Math.min(roomWidth, Math.max(...boxes.map((box) => box.right)) + 16);
    const bottom = Math.min(roomHeight, Math.max(...boxes.map((box) => box.bottom)) + 16);

    return right > x && bottom > y ? {x, y, width: right - x, height: bottom - y} : null;
}

export function zoneStats(element: DecorElement, tables: Table[]) {
    const ids = new Set(zoneData(element).tableIds);
    const assigned = tables.filter(({id}) => ids.has(id));

    return {count: assigned.length, capacity: assigned.reduce((sum, table) => sum + table.capacity, 0)};
}
