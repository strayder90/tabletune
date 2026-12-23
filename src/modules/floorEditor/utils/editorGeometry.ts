import type {Table, UpdateTableInput} from '@/types/firestore';

import {clampToRoomBounds, snapToGrid} from './snapUtils';
import {boxesOverlap, type GuideBox} from './smartGuides';
import {getTableDimensions, getPositionedTables, tableFootprint} from './tableUtils';

export function nextTableLabel(tables: Pick<Table, 'label'>[], pending: Set<string>) {
    const labels = new Set(tables.map(({label}) => label.trim().toUpperCase()));
    let index = 1;

    while (labels.has('T' + index) || pending.has('T' + index)) index++;

    return 'T' + index;
}

interface Geometry {
    x: number;
    y: number;
    rotation: number;
    width: number;
    height: number;
    round: boolean;
    roomWidth: number;
    roomHeight: number;
}

export function boundTable(params: Geometry) {
    const {offsetX, offsetY, width, height} = tableFootprint(params);
    const clamped = clampToRoomBounds({...params, isCenterAnchored: false, width, height,
        x: params.x + offsetX, y: params.y + offsetY});

    return {x: clamped.x - offsetX, y: clamped.y - offsetY};
}

// Search outward from the desired spot. Leave space for seats on both sides.
export function findPlacement(params: Geometry, tables: Table[], step: number, obstacles: GuideBox[] = []) {
    const seats = 28;
    const boxes = getPositionedTables(tables).map((table) => {
        const size = getTableDimensions(table.shape, table.capacity, table.width, table.height, table.diameter);
        const box = tableFootprint({...size, round: table.shape === 'round', rotation: table.rotation ?? 0});

        return {x: table.positionX + box.offsetX, y: table.positionY + box.offsetY, width: box.width, height: box.height};
    });
    const box = tableFootprint(params);

    if (box.width > params.roomWidth || box.height > params.roomHeight) return null;
    const origin = boundTable(params);
    const stride = Math.max(step, Math.ceil(Math.min(box.width, box.height) / (step * 2)) * step);

    for (let radius = 0; radius <= 40; radius++) {
        for (let dx = -radius; dx <= radius; dx++) {
            const dy = radius - Math.abs(dx);

            for (const sign of dy === 0 ? [1] : [1, -1]) {
                const pos = boundTable({...params, x: snapToGrid(origin.x + stride * dx, step),
                    y: snapToGrid(origin.y + stride * dy * sign, step)});
                const x = pos.x + box.offsetX;
                const y = pos.y + box.offsetY;
                const free = boxes.every((other) => x + box.width + seats <= other.x || x >= other.x + other.width + seats ||
                    y + box.height + seats <= other.y || y >= other.y + other.height + seats);

                if (free && obstacles.every((other) => !boxesOverlap({left: x, top: y, width: box.width, height: box.height}, other))) return pos;
            }
        }
    }

    return null;
}

export function transformedTable(params: Geometry, scaleX: number, scaleY: number): UpdateTableInput | null {
    const width = Math.max(1, Math.round(params.width * scaleX));
    const height = params.round ? width : Math.max(1, Math.round(params.height * scaleY));
    const rotation = (Math.round(params.rotation) % 360 + 360) % 360;
    const box = tableFootprint({...params, width, height, rotation});

    if (box.width > params.roomWidth + 1e-6 || box.height > params.roomHeight + 1e-6) return null;
    const {x, y} = boundTable({...params, width, height, rotation});
    const size = width === params.width && height === params.height ? {} :
        params.round ? {diameter: width} : {width, height};

    return {positionX: Math.round(x), positionY: Math.round(y), rotation, ...size};
}
