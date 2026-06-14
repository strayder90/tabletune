export const GRID_SPACING = 20;
export const GRID_DOT_RADIUS = 1.5;
export const GRID_DOT_COLOR = 'rgba(255, 255, 255, 0.06)';
export const GRID_CROSS_SIZE = 3;  // half-arm length for grid crosshair + signs
export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 2;
export const ZOOM_FACTOR = 0.9;

// ── Room / Boundary ──
export const ROOM_WIDTH = 900;
export const ROOM_HEIGHT = 1305;
export const ROOM_BOUNDARY_PADDING = 50;
export const ROOM_BORDER_COLOR = 'rgba(255, 255, 255, 0.15)';
export const ROOM_BORDER_DASH = [10, 10];
export const ROOM_BORDER_STROKE_WIDTH = 2;

export interface ClampPanBoundsParams {
    position: {x: number; y: number};
    scale: number;
    containerWidth: number;
    containerHeight: number;
    roomWidth: number;
    roomHeight: number;
    padding: number;
}

/**
 * Clamps the canvas pan position so the room boundary stays within the
 * padded container viewport. When the room is smaller than the viewport,
 * the position is centered.
 */
export function clampPanBounds(params: ClampPanBoundsParams): {x: number; y: number} {
    const {position, scale, containerWidth, containerHeight, roomWidth, roomHeight, padding} = params;

    const minX = padding - roomWidth * scale;
    const maxX = containerWidth - padding;
    const minY = padding - roomHeight * scale;
    const maxY = containerHeight - padding;

    const clampedX = minX >= maxX
        ? (containerWidth - roomWidth * scale) / 2
        : Math.max(minX, Math.min(maxX, position.x));

    const clampedY = minY >= maxY
        ? (containerHeight - roomHeight * scale) / 2
        : Math.max(minY, Math.min(maxY, position.y));

    return {x: clampedX, y: clampedY};
}
