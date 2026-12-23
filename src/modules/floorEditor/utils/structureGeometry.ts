import type {StructureElement, StructureType} from '@/types/firestore';
import {boundTable} from '@modules/floorEditor/utils/editorGeometry';
import {snapToGrid} from '@modules/floorEditor/utils/snapUtils';
import {tableFootprint} from '@modules/floorEditor/utils/tableUtils';

export const MAX_STRUCTURES = 300;

/** Endpoints this close join even when the grid is finer or snapping is off. */
const ENDPOINT_TOLERANCE = 12;

interface Point {
    x: number;
    y: number;
}

interface Room {
    roomWidth: number;
    roomHeight: number;
}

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

const direction = (rotation: number) => {
    const radians = rotation * Math.PI / 180;

    return {cos: Math.cos(radians), sin: Math.sin(radians)};
};

const normalizeRotation = (rotation: number) => (Math.round(rotation * 10) % 3600 + 3600) % 3600 / 10;

/** Walls join along their centre line, so corners meet whichever way each wall was drawn. */
export function wallEndpoints(wall: Pick<StructureElement, 'x' | 'y' | 'width' | 'height' | 'rotation'>): [Point, Point] {
    const {cos, sin} = direction(wall.rotation);
    const start = {x: wall.x - sin * wall.height / 2, y: wall.y + cos * wall.height / 2};

    return [start, {x: start.x + cos * wall.width, y: start.y + sin * wall.width}];
}

function nearestEndpoint(point: Point, walls: StructureElement[], step: number) {
    let best: {point: Point; distance: number} | null = null;

    for (const candidate of walls.filter(({type}) => type === 'wall').flatMap(wallEndpoints)) {
        const distance = Math.hypot(candidate.x - point.x, candidate.y - point.y);

        if (distance <= Math.max(step, ENDPOINT_TOLERANCE) && (!best || distance < best.distance)) best = {point: candidate, distance};
    }

    return best;
}

/** Wall geometry between two points, joined to nearby endpoints. Null when the points are too close. */
export function drawWall(start: Point, end: Point, {step, existing, room, thickness = dimensions.wall[1]}: {
    step: number;
    existing: StructureElement[];
    room: Room;
    thickness?: number;
}): Pick<StructureElement, 'x' | 'y' | 'width' | 'rotation'> | null {
    const snapPoint = (point: Point) => nearestEndpoint(point, existing, step)?.point ?? {
        x: Math.max(0, Math.min(room.roomWidth, snapToGrid(point.x, step))),
        y: Math.max(0, Math.min(room.roomHeight, snapToGrid(point.y, step))),
    };
    const a = snapPoint(start);
    const b = snapPoint(end);
    const width = Math.round(Math.hypot(b.x - a.x, b.y - a.y));

    if (width < Math.max(12, step)) return null;
    const rotation = normalizeRotation(Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI);
    const {cos, sin} = direction(rotation);
    const position = boundTable({...room, round: false, width, height: thickness, rotation,
        x: a.x + sin * thickness / 2, y: a.y - cos * thickness / 2});

    return {...position, width, rotation};
}

/** Where an element lands when dropped. Walls prefer a nearby wall endpoint, everything else uses the grid. */
export function dropPosition(element: StructureElement, dropped: Point, elements: StructureElement[], step: number, room: Room): Point {
    const bound = (point: Point) => boundTable({...element, ...point, ...room, round: false});

    if (element.type !== 'wall') return bound({x: snapToGrid(dropped.x, step), y: snapToGrid(dropped.y, step)});
    const others = elements.filter(({id}) => id !== element.id);
    const ends = wallEndpoints({...element, ...dropped});
    const joins = ends.flatMap((end) => {
        const match = nearestEndpoint(end, others, step);

        return match ? [{...match, end}] : [];
    }).sort((a, b) => a.distance - b.distance);
    const [start] = ends;
    const {end, point} = joins[0] ?? {end: start, point: {x: snapToGrid(start.x, step), y: snapToGrid(start.y, step)}};

    return bound({x: dropped.x + point.x - end.x, y: dropped.y + point.y - end.y});
}

/** Changes made by the canvas handles, or null when the result does not fit in the room. */
export function transformedStructure(element: StructureElement, node: Point & {rotation: number; scaleX: number; scaleY: number},
    room: Room): Partial<StructureElement> | null {
    const width = Math.max(1, Math.round(element.width * node.scaleX));
    const height = Math.max(1, Math.round(element.height * node.scaleY));
    const rotation = normalizeRotation(node.rotation);
    const footprint = tableFootprint({round: false, width, height, rotation});

    if (footprint.width > room.roomWidth + 1e-6 || footprint.height > room.roomHeight + 1e-6) return null;

    return {
        ...boundTable({...room, round: false, x: Math.round(node.x), y: Math.round(node.y), width, height, rotation}),
        ...(width === element.width ? {} : {width}),
        ...(height === element.height ? {} : {height}),
        // Rotating an opening detaches it from its wall, so only report a real rotation.
        ...(rotation === normalizeRotation(element.rotation) ? {} : {rotation}),
    };
}

/** Places an opening a given distance along a wall, centred across its thickness. */
function placeOnWall(opening: StructureElement, wall: StructureElement, distance: number): StructureElement {
    const {cos, sin} = direction(wall.rotation);
    const along = Math.max(0, Math.min(wall.width - opening.width, distance));
    const across = (wall.height - opening.height) / 2;

    return {...opening, x: wall.x + along * cos - across * sin, y: wall.y + along * sin + across * cos, rotation: wall.rotation};
}

function distanceAlong(wall: StructureElement, point: Point) {
    const {cos, sin} = direction(wall.rotation);

    return (point.x - wall.x) * cos + (point.y - wall.y) * sin;
}

export function attachToWall(element: StructureElement, elements: StructureElement[]): StructureElement {
    if (element.type !== 'door' && element.type !== 'window') return element;

    let best: {placed: StructureElement; wallId: string; distance: number} | null = null;

    for (const wall of elements) {
        if (wall.type !== 'wall') continue;
        const placed = placeOnWall(element, wall, distanceAlong(wall, element));
        const distance = Math.hypot(element.x - placed.x, element.y - placed.y);

        if (distance <= 30 && (!best || distance < best.distance)) best = {placed, wallId: wall.id, distance};
    }

    if (!best) {
        const {wallId: _wallId, ...detached} = element;

        return detached;
    }

    return {...best.placed, wallId: best.wallId};
}

export function applyStructureChange(elements: StructureElement[], id: string,
    changes: Partial<StructureElement>): StructureElement[] {
    const original = elements.find((element) => element.id === id);

    if (!original) return elements;
    let updated = {...original, ...changes};

    const opening = updated.type === 'door' || updated.type === 'window';
    const rotated = changes.rotation !== undefined && changes.rotation !== original.rotation;

    if (updated.type !== 'door') {
        delete updated.hinge;
        delete updated.swing;
    }

    if (!opening || rotated || ('wallId' in changes && changes.wallId === undefined)) delete updated.wallId;

    if (opening && changes.wallId && changes.wallId !== original.wallId) {
        const wall = elements.find((element) => element.id === changes.wallId && element.type === 'wall');

        if (wall) updated = placeOnWall(updated, wall, (wall.width - updated.width) / 2);
    }

    if (opening && changes.rotation === undefined && !('wallId' in changes) &&
        (changes.x !== undefined || changes.y !== undefined || (updated.wallId && (changes.width !== undefined || changes.height !== undefined)))) {
        updated = attachToWall(updated, elements);
    }

    const next = elements.map((element) => element.id === id ? updated : element);

    if (original.type === 'wall' && updated.type !== 'wall') return detachOpenings(next, id);

    if (original.type === 'wall' && (changes.x !== undefined || changes.y !== undefined ||
        changes.width !== undefined || changes.height !== undefined || changes.rotation !== undefined)) {
        return next.map((element) => element.wallId === id
            ? placeOnWall(element, updated, distanceAlong(original, element)) : element);
    }

    return next;
}

/** Moves several elements. Doors and windows follow their wall, or join the wall they were moved to. */
export function moveStructures(elements: StructureElement[], positions: Map<string, Point>): StructureElement[] {
    const moved = elements.map((element) => {
        const target = positions.get(element.id);

        if (target) return {...element, x: target.x, y: target.y};
        const wall = element.wallId ? elements.find(({id}) => id === element.wallId) : undefined;
        const wallTarget = wall && positions.get(wall.id);

        return wallTarget ? {...element, x: element.x + wallTarget.x - wall.x, y: element.y + wallTarget.y - wall.y} : element;
    });

    return moved.map((element) => positions.has(element.id) ? attachToWall(element, moved) : element);
}

export function detachOpenings(elements: StructureElement[], wallId: string) {
    return elements.map((item) => {
        if (item.wallId !== wallId) return item;
        const {wallId: _wallId, ...detached} = item;

        return detached;
    });
}
