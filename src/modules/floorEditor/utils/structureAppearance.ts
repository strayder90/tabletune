import type {StructureElement} from '@/types/firestore';

interface StructureAppearance {
    opacity: number;
    radius: number;
    dash?: number[];
    mark?: {path: string; stroke: string; strokeWidth: number};
    label?: string;
}

/** Quarter circle from the open door leaf back to the closed position, plus the leaf itself. */
function doorPath({width, height, hinge = 'left', swing = 'up'}: StructureElement) {
    const hingeX = hinge === 'left' ? 0 : width;
    const edge = swing === 'up' ? 0 : height;
    const tip = swing === 'up' ? -width : height + width;
    const sweep = (hinge === 'left') === (swing === 'up') ? 1 : 0;

    return `M${hingeX} ${edge}V${tip}A${width} ${width} 0 0 ${sweep} ${width - hingeX} ${edge}`;
}

/**
 * How a structure looks, in its own coordinates. The Konva canvas and the dashboard's SVG preview both draw from this,
 * so they cannot drift apart. `path` is SVG path data.
 */
export function structureAppearance(element: StructureElement): StructureAppearance {
    const {type, width, height, color} = element;
    const base = {
        // Solid walls, so the overlap where two of them join stays invisible.
        opacity: type === 'wall' ? 1 : type === 'window' || type === 'divider' ? 0.35 : 0.85,
        radius: type === 'column' ? Math.min(width, height) / 2 : 1,
        dash: type === 'divider' ? [6, 4] : undefined,
    };

    if (type === 'door') return {...base, mark: {path: doorPath(element), stroke: color, strokeWidth: 2}};

    if (type === 'window') return {...base, mark: {path: `M0 ${height / 2}H${width}`, stroke: color, strokeWidth: 2}};

    if (type === 'stairs') {
        const path = Array.from({length: 5}, (_, i) => `M0 ${height * (i + 1) / 6}H${width}`).join('');

        return {...base, mark: {path, stroke: '#DCE1ED', strokeWidth: 1}};
    }

    if (type === 'entrance' || type === 'exit') return {...base, label: type === 'entrance' ? 'IN' : 'OUT'};

    return base;
}

export const STRUCTURE_LABEL = {fill: '#FFFFFF', fontSize: 12};
