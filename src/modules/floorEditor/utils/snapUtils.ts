export const DEFAULT_GRID_STEP = 8;

/**
 * Snaps a value to the nearest grid step.
 *
 * @example
 * snapToGrid(17, 8) // → 16
 * snapToGrid(10, 8) // → 8
 * snapToGrid(35, 8) // → 32
 */
export function snapToGrid(value: number, gridStep: number = DEFAULT_GRID_STEP): number {
    if (gridStep <= 0) {
        gridStep = DEFAULT_GRID_STEP;
    }

    return Math.round(value / gridStep) * gridStep;
}

/** Marks a dragged node as lined up with a smart guide, so dropping it does not pull it back to the grid. */
export const GUIDE_X = 'guideAlignedX';
export const GUIDE_Y = 'guideAlignedY';

/** Where a dragged node lands: on the grid, except along an axis where a smart guide holds it. */
export function snapDropped(node: {x: () => number; y: () => number; getAttr?: (name: string) => unknown}, gridStep: number) {
    return {x: node.getAttr?.(GUIDE_X) ? node.x() : snapToGrid(node.x(), gridStep),
        y: node.getAttr?.(GUIDE_Y) ? node.y() : snapToGrid(node.y(), gridStep)};
}

/**
 * Computes the center of the viewport in canvas coordinates,
 * accounting for current pan position and zoom scale.
 */
export function getViewportCenter(canvasState: {
    containerWidth: number;
    containerHeight: number;
    position: {x: number; y: number};
    scale: number;
}): {x: number; y: number} {
    return {
        x: (canvasState.containerWidth / 2 - canvasState.position.x) / canvasState.scale,
        y: (canvasState.containerHeight / 2 - canvasState.position.y) / canvasState.scale,
    };
}

export interface ClampToRoomBoundsParams {
    x: number;
    y: number;
    width: number;
    height: number;
    isCenterAnchored: boolean;
    roomWidth: number;
    roomHeight: number;
}

/**
 * Clamps a table's position so it stays within the room boundary.
 *
 * For center-anchored shapes (round tables), the position represents
 * the center point and clamping uses half the width/height as radius.
 *
 * For top-left anchored shapes (rectangular tables), the position
 * represents the top-left corner.
 *
 * When the table is larger than the room, it is centered within the room.
 */
export function clampToRoomBounds(params: ClampToRoomBoundsParams): {x: number; y: number} {
    const {x, y, width, height, isCenterAnchored, roomWidth, roomHeight} = params;

    const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

    if (isCenterAnchored) {
        const radius = width / 2;

        return {
            x: clamp(x, radius, roomWidth - radius),
            y: clamp(y, radius, roomHeight - radius),
        };
    }

    const clampedX = width > roomWidth
        ? Math.round((roomWidth - width) / 2)
        : clamp(x, 0, roomWidth - width);

    const clampedY = height > roomHeight
        ? Math.round((roomHeight - height) / 2)
        : clamp(y, 0, roomHeight - height);

    return {x: clampedX, y: clampedY};
}
