import type {DecorElement, DecorType, StructureElement, StructureType, Table} from '@/types/firestore';
import {getPositionedTables, getTableDimensions} from '@modules/floorEditor/utils/tableUtils';
import type {CanvasKey} from '@modules/floorEditor/utils/canvasTools';
import {boxesOverlap, type GuideBox} from '@modules/floorEditor/utils/smartGuides';

export interface Solid {
    key: CanvasKey;
    /** Corners in floor coordinates: x1, y1, x2, y2, … */
    points: number[];
    box: GuideBox;
}

/** Objects closer than this only touch. Rounding must not report neighbours as overlapping. */
const TOUCHING = 1;
const CIRCLE_CORNERS = 16;

const SOLID_STRUCTURES: StructureType[] = ['wall', 'column', 'divider', 'stairs'];

// Seating tucks under tables, and floors such as a stage or dance floor can hold them.
const SOLID_DECOR: DecorType[] = ['straightBar', 'lBar', 'circularBar', 'djBooth', 'reception', 'kitchen', 'restrooms',
    'cloakroom', 'storage', 'swimmingPool', 'elevator', 'office', 'serviceStation'];

function solid(key: CanvasKey, x: number, y: number, rotation: number, corners: [number, number][]): Solid {
    const angle = rotation * Math.PI / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const points = corners.flatMap(([cx, cy]) => [x + cx * cos - cy * sin, y + cx * sin + cy * cos]);
    const xs = points.filter((_, index) => index % 2 === 0);
    const ys = points.filter((_, index) => index % 2 === 1);
    const left = Math.min(...xs);
    const top = Math.min(...ys);

    return {key, points, box: {left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top}};
}

const rectangle = (width: number, height: number): [number, number][] => [[0, 0], [width, 0], [width, height], [0, height]];

/** The true, rotated outlines of everything a table cannot share space with. */
export function solidObjects(tables: Table[], structures: StructureElement[], decor: DecorElement[]): Solid[] {
    return [
        ...getPositionedTables(tables).map((table) => {
            const {width, height} = getTableDimensions(table.shape, table.capacity, table.width, table.height, table.diameter);
            const corners = table.shape === 'round'
                ? Array.from({length: CIRCLE_CORNERS}, (_, index): [number, number] => {
                    const angle = index * 2 * Math.PI / CIRCLE_CORNERS;

                    return [Math.cos(angle) * width / 2, Math.sin(angle) * width / 2];
                })
                : rectangle(width, height);

            return solid(`table:${table.id}`, table.positionX, table.positionY, table.rotation ?? 0, corners);
        }),
        ...structures.filter(({type}) => SOLID_STRUCTURES.includes(type)).map((item) =>
            solid(`structure:${item.id}`, item.x, item.y, item.rotation, rectangle(item.width, item.height))),
        ...decor.filter(({type}) => SOLID_DECOR.includes(type)).map((item) =>
            solid(`decor:${item.id}`, item.x, item.y, item.rotation, rectangle(item.width, item.height))),
    ];
}

/** Separating axis test: convex shapes are apart when some edge direction separates them. */
function outlinesOverlap(a: number[], b: number[]): boolean {
    for (const shape of [a, b]) {
        for (let i = 0; i < shape.length; i += 2) {
            const next = (i + 2) % shape.length;
            const nx = shape[i + 1] - shape[next + 1];
            const ny = shape[next] - shape[i];
            const length = Math.hypot(nx, ny);

            if (!length) continue;
            const project = (points: number[]) => {
                const values = points.flatMap((x, index) => index % 2 ? [] : [(x * nx + points[index + 1] * ny) / length]);

                return [Math.min(...values), Math.max(...values)];
            };
            const [minA, maxA] = project(a);
            const [minB, maxB] = project(b);

            if (Math.min(maxA, maxB) - Math.max(minA, minB) <= TOUCHING) return false;
        }
    }

    return true;
}

/** Tables that overlap something solid, together with whatever they overlap. */
export function findCollisions(solids: Solid[]): Solid[] {
    const colliding = new Set<Solid>();

    solids.forEach((a, index) => {
        if (!a.key.startsWith('table:')) return;

        solids.forEach((b, other) => {
            const counted = b.key.startsWith('table:') && other <= index;

            if (counted || !boxesOverlap(a.box, b.box) || !outlinesOverlap(a.points, b.points)) return;
            colliding.add(a);
            colliding.add(b);
        });
    });

    return [...colliding];
}
