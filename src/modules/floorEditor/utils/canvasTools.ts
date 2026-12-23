import type {DecorElement, StructureElement, Table} from '@/types/firestore';
import {isAreaType} from '@/utils/floorAreas';
import {getTableDimensions, tableFootprint} from '@modules/floorEditor/utils/tableUtils';

export type CanvasKey = `table:${string}` | `structure:${string}` | `decor:${string}`;
export type ToolMode = 'select' | 'multi' | 'measure';
export type LayoutAction = 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom' | 'horizontal' | 'vertical';
export interface CanvasObject {
    key: CanvasKey;
    x: number;
    y: number;
    left: number;
    top: number;
    width: number;
    height: number;
}

/**
 * Canvas coordinates use the center for round tables and the local origin for other objects.
 * Locked elements and zones are left out unless `includeFixed` is set, because they cannot be arranged.
 */
export function canvasObjects(tables: Table[], structures: StructureElement[], decor: DecorElement[], includeFixed: boolean = false): CanvasObject[] {
    function object(key: CanvasKey, x: number, y: number, width: number, height: number, rotation: number, round: boolean = false): CanvasObject {
        const box = tableFootprint({width, height, rotation, round});

        return {key, x, y, left: x + box.offsetX, top: y + box.offsetY, width: box.width, height: box.height};
    }

    return [
        ...tables.flatMap((table) => typeof table.positionX !== 'number' || typeof table.positionY !== 'number' ? [] : [
            object(`table:${table.id}`, table.positionX, table.positionY,
                ...(() => {
                    const size = getTableDimensions(table.shape, table.capacity, table.width, table.height, table.diameter);

                    return [size.width, size.height] as const;
                })(), table.rotation ?? 0, table.shape === 'round'),
        ]),
        ...structures.filter((item) => includeFixed || !item.locked).map((item) =>
            object(`structure:${item.id}`, item.x, item.y, item.width, item.height, item.rotation)),
        ...decor.filter((item) => includeFixed || (!item.locked && !isAreaType(item.type))).map((item) =>
            object(`decor:${item.id}`, item.x, item.y, item.width, item.height, item.rotation)),
    ];
}

export function layoutPositions(objects: CanvasObject[], action: LayoutAction, roomWidth: number, roomHeight: number) {
    if (objects.length < (action === 'horizontal' || action === 'vertical' ? 3 : 2)) return [];
    const horizontal = ['left', 'centerX', 'right', 'horizontal'].includes(action);
    const start = (item: CanvasObject) => horizontal ? item.left : item.top;
    const size = (item: CanvasObject) => horizontal ? item.width : item.height;
    const min = Math.min(...objects.map(start));
    const max = Math.max(...objects.map((item) => start(item) + size(item)));
    const distribution = action === 'horizontal' || action === 'vertical';
    const sorted = [...objects].sort((a, b) => start(a) - start(b) || a.key.localeCompare(b.key));
    const gap = (max - min - sorted.reduce((sum, item) => sum + size(item), 0)) / (sorted.length - 1);

    if (distribution && gap < 0) return [];
    let cursor = min;

    const positions = sorted.map((item) => {
        const target = distribution ? cursor : action === 'left' || action === 'top' ? min :
            action === 'right' || action === 'bottom' ? max - size(item) : (min + max - size(item)) / 2;

        if (distribution) cursor += size(item) + gap;
        const delta = target - start(item);

        return {key: item.key, x: item.x + (horizontal ? delta : 0), y: item.y + (horizontal ? 0 : delta),
            left: item.left + (horizontal ? delta : 0), top: item.top + (horizontal ? 0 : delta), width: item.width, height: item.height};
    });

    return positions.some((item) => item.left < -0.01 || item.top < -0.01 ||
        item.left + item.width > roomWidth + 0.01 || item.top + item.height > roomHeight + 0.01) ? [] : positions;
}

export function groupTranslation(objects: CanvasObject[], dx: number, dy: number, roomWidth: number, roomHeight: number) {
    if (!objects.length) return {dx: 0, dy: 0};
    const minX = Math.min(...objects.map((item) => item.left));
    const minY = Math.min(...objects.map((item) => item.top));
    const maxX = Math.max(...objects.map((item) => item.left + item.width));
    const maxY = Math.max(...objects.map((item) => item.top + item.height));

    return {dx: Math.max(-minX, Math.min(dx, roomWidth - maxX)), dy: Math.max(-minY, Math.min(dy, roomHeight - maxY))};
}
