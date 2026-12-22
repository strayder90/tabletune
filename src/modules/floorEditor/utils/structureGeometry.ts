import type {StructureElement, StructureType} from '@/types/firestore';
import {snapToGrid} from '@modules/floorEditor/utils/snapUtils';

export const MAX_STRUCTURES = 300;

const dimensions: Record<StructureType, [number, number]> = {
    wall: [120, 12], door: [48, 12], window: [48, 10], column: [32, 32],
    divider: [100, 8], stairs: [80, 80], entrance: [72, 32], exit: [72, 32],
};

const colors: Record<StructureType, string> = {
    wall: '#59647A', door: '#B99164', window: '#77BDE4', column: '#59647A',
    divider: '#737E96', stairs: '#59647A', entrance: '#3AAE86', exit: '#DF8666',
};

export function makeStructure(type: StructureType, x: number, y: number, step: number): StructureElement {
    const [width, height] = dimensions[type];

    return {id: crypto.randomUUID(), type, x: snapToGrid(x, step), y: snapToGrid(y, step),
        width, height, rotation: 0, color: colors[type], locked: false, layer: 0};
}

export function drawWall(start: {x: number; y: number}, end: {x: number; y: number}, step: number,
    existing: StructureElement[]): StructureElement | null {
    const snapEndpoint = (point: {x: number; y: number}) => {
        const nearby = existing.filter((item) => item.type === 'wall').flatMap((item) => {
            const radians = item.rotation * Math.PI / 180;

            return [{x: item.x, y: item.y},
                {x: item.x + Math.cos(radians) * item.width, y: item.y + Math.sin(radians) * item.width}];
        }).find((candidate) => Math.hypot(candidate.x - point.x, candidate.y - point.y) <= step);

        return nearby ?? {x: snapToGrid(point.x, step), y: snapToGrid(point.y, step)};
    };
    const a = snapEndpoint(start);
    const b = snapEndpoint(end);
    const length = Math.round(Math.hypot(b.x - a.x, b.y - a.y));

    if (length < Math.max(12, step)) return null;

    return {...makeStructure('wall', a.x, a.y, step), ...a, width: length,
        rotation: Math.round(Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI)};
}

export function attachToWall(element: StructureElement, elements: StructureElement[]): StructureElement {
    if (element.type !== 'door' && element.type !== 'window') return element;

    let best: {wall: StructureElement; x: number; y: number; distance: number} | null = null;

    for (const wall of elements) {
        if (wall.type !== 'wall') continue;
        const angle = wall.rotation * Math.PI / 180;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        const projection = Math.max(0, Math.min(wall.width - element.width,
            (element.x - wall.x) * dx + (element.y - wall.y) * dy));
        const x = wall.x + projection * dx;
        const y = wall.y + projection * dy;
        const distance = Math.hypot(element.x - x, element.y - y);

        if (distance <= 30 && (!best || distance < best.distance)) best = {wall, x, y, distance};
    }

    if (!best) {
        const {wallId: _wallId, ...detached} = element;

        return detached;
    }

    return {...element, x: best.x, y: best.y, rotation: best.wall.rotation, wallId: best.wall.id};
}

export function applyStructureChange(elements: StructureElement[], id: string,
    changes: Partial<StructureElement>): StructureElement[] {
    const original = elements.find((element) => element.id === id);

    if (!original) return elements;
    let updated = {...original, ...changes};

    const opening = updated.type === 'door' || updated.type === 'window';
    const rotated = changes.rotation !== undefined && changes.rotation !== original.rotation;

    if (!opening || rotated || ('wallId' in changes && changes.wallId === undefined)) delete updated.wallId;

    if (opening && changes.wallId && changes.wallId !== original.wallId) {
        const wall = elements.find((element) => element.id === changes.wallId && element.type === 'wall');

        if (wall) {
            updated.x = wall.x + Math.cos(wall.rotation * Math.PI / 180) * Math.max(0, (wall.width - updated.width) / 2);
            updated.y = wall.y + Math.sin(wall.rotation * Math.PI / 180) * Math.max(0, (wall.width - updated.width) / 2);
            updated.rotation = wall.rotation;
        }
    }

    if (opening && changes.rotation === undefined && !('wallId' in changes) &&
        (changes.x !== undefined || changes.y !== undefined || (updated.wallId && changes.width !== undefined))) {
        updated = attachToWall(updated, elements);
    }

    const next = elements.map((element) => element.id === id ? updated : element);

    if (original.type === 'wall' && updated.type !== 'wall') return detachOpenings(next, id);

    if (original.type === 'wall' && (changes.x !== undefined || changes.y !== undefined ||
        changes.width !== undefined || changes.rotation !== undefined)) {
        const oldAngle = original.rotation * Math.PI / 180;
        const newAngle = updated.rotation * Math.PI / 180;

        return next.map((element) => {
            if (element.wallId !== id) return element;
            const distance = Math.max(0, Math.min(updated.width - element.width,
                (element.x - original.x) * Math.cos(oldAngle) + (element.y - original.y) * Math.sin(oldAngle)));

            return {...element, x: updated.x + distance * Math.cos(newAngle),
                y: updated.y + distance * Math.sin(newAngle), rotation: updated.rotation};
        });
    }

    return next;
}

export function detachOpenings(elements: StructureElement[], wallId: string) {
    return elements.map((item) => {
        if (item.wallId !== wallId) return item;
        const {wallId: _wallId, ...detached} = item;

        return detached;
    });
}
