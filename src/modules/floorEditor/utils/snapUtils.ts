export const DEFAULT_GRID_STEP = 24;

/**
 * Snaps a value to the nearest grid step.
 *
 * @example
 * snapToGrid(17, 24) // → 24
 * snapToGrid(10, 24) // → 0
 * snapToGrid(35, 24) // → 48
 */
export function snapToGrid(value: number, gridStep: number = DEFAULT_GRID_STEP): number {
    if (gridStep <= 0) {
        // eslint-disable-next-line no-console
        console.warn(`snapToGrid: invalid gridStep ${gridStep}, using default`);
        gridStep = DEFAULT_GRID_STEP;
    }

    return Math.round(value / gridStep) * gridStep;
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
