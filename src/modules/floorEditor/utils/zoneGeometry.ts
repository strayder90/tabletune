import type {DecorElement, Table} from '@/types/firestore';
import {floorAreaStyle, isAreaType} from '@/utils/floorAreas';
import {getTableDimensions, tableFootprint} from '@modules/floorEditor/utils/tableUtils';

export interface ZoneRect {x: number; y: number; width: number; height: number}

export function zoneLabelLayout(element: DecorElement, width: number, height: number, angle: number = 0) {
    if (angle) {
        const sideways = angle % 180 !== 0;
        const label = unrotatedLabel(element, sideways ? height : width, sideways ? width : height);
        const x = angle === 90 ? label.y : angle === 180 ? width - label.x : width - label.y;
        const y = angle === 90 ? height - label.x : angle === 180 ? height - label.y : label.x;

        return {...label, x, y};
    }

    return unrotatedLabel(element, width, height);
}

function unrotatedLabel(element: DecorElement, width: number, height: number) {
    const position = element.zone?.labelPosition ?? 'top-left';
    const fontSize = element.style?.fontSize ?? 13;
    const align: 'left' | 'center' | 'right' = position === 'top-right' ? 'right' : position === 'top-center' || position === 'center' ? 'center' : 'left';

    return {x: 8, y: position === 'center' ? 0 : 5, width: Math.max(1, width - 16),
        height: position === 'center' ? height : Math.min(height - 5, fontSize * 1.4),
        align, verticalAlign: position === 'center' ? 'middle' as const : 'top' as const, fontSize,
        opacity: element.style?.opacity ?? 0.12};
}

export function zoneRectangle(start: {x: number; y: number}, end: {x: number; y: number}, width: number, height: number): ZoneRect {
    const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));
    const x = clamp(start.x, width), y = clamp(start.y, height);
    const ex = clamp(end.x, width), ey = clamp(end.y, height);

    return {x: Math.min(x, ex), y: Math.min(y, ey), width: Math.abs(ex - x), height: Math.abs(ey - y)};
}

function overlaps(a: ZoneRect, b: ZoneRect) {
    return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** A drawn region selects tables by their visual centre. Existing zones reserve their entire boundary. */
export function inspectZoneRectangle(rect: ZoneRect, zoneId: string, zones: DecorElement[], tables: Table[], width: number, height: number) {
    const tableIds = tables.filter((table) => {
        if (table.positionX === null || table.positionY === null || table.positionX === undefined || table.positionY === undefined) return false;
        const dimensions = getTableDimensions(table.shape, table.capacity, table.width, table.height, table.diameter);
        const footprint = tableFootprint({...dimensions, round: table.shape === 'round', rotation: table.rotation ?? 0});
        const cx = table.positionX + footprint.offsetX + footprint.width / 2;
        const cy = table.positionY + footprint.offsetY + footprint.height / 2;

        return cx >= rect.x && cx <= rect.x + rect.width && cy >= rect.y && cy <= rect.y + rect.height;
    }).map(({id}) => id);
    const others = zones.filter(({id}) => id !== zoneId);
    const invalid = others.some((zone) => {
        const boundary = zoneBounds(zone, tables, width, height);

        return (boundary && overlaps(rect, boundary)) || zoneData(zone).tableIds.some((id) => tableIds.includes(id));
    });

    return {tableIds, invalid};
}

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
    if (element.zone?.boundsMode === 'drawn') return {x: element.x, y: element.y, width: element.width, height: element.height};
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
