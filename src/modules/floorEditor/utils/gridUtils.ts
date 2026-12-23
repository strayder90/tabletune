import type Konva from 'konva';

export const GRID_SPACING = 20;
export const GRID_DOT_RADIUS = 1.5;
export const GRID_DOT_COLOR = 'rgba(255, 255, 255, 0.06)';
export const GRID_CROSS_SIZE = 3;  // half-arm length for grid crosshair + signs
export const MAX_GRID_POINTS = 25000;
export const MIN_GRID_STEP = 4;  // visual minimum for grid crosses (3px half-arm + 1px gap)
export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 2;
export const ZOOM_FACTOR = 0.9;

// ── Room / Boundary ──
/** Limits per floor map. Tables count across both levels, furniture per level. */
export const MAX_TABLES = 200;
export const MAX_DECOR = 300;

export const ROOM_WIDTH = 900;
export const ROOM_HEIGHT = 1305;
export const ROOM_BOUNDARY_PADDING = 50;
export const ROOM_BORDER_COLOR = 'rgba(255, 255, 255, 0.15)';
export const ROOM_BORDER_DASH = [10, 10];
export const ROOM_BORDER_STROKE_WIDTH = 2;

/**
 * Draws the visual grid crosses for the floor canvas as a single batched path.
 * The step is clamped to a MIN_GRID_STEP (4px) visual minimum so small snap-grid
 * values (floor map schema allows any positive int) cannot render overlapping
 * crosses (cross half-arm is 3px) or unbounded canvas segments on every Konva
 * redraw. Steps >= 4 render unchanged; non-positive steps fall back to
 * GRID_SPACING. This is a visual clamp only — snapping keeps raw gridStep.
 */
export function drawGridCrosses(context: Konva.Context, roomWidth: number, roomHeight: number, step: number): void {
    if (!Number.isFinite(roomWidth) || !Number.isFinite(roomHeight) || roomWidth <= 0 || roomHeight <= 0) return;

    context.beginPath();
    const s = GRID_CROSS_SIZE;
    let safeStep = Math.max(MIN_GRID_STEP, Number.isFinite(step) && step > 0 ? step : GRID_SPACING);

    // Keep imported or legacy oversized rooms from generating unbounded canvas paths.
    while (Math.ceil(roomWidth / safeStep) * Math.ceil(roomHeight / safeStep) > MAX_GRID_POINTS) safeStep *= 2;

    for (let x = 0; x < roomWidth; x += safeStep) {
        for (let y = 0; y < roomHeight; y += safeStep) {
            // Horizontal arm
            context.moveTo(x - s, y);
            context.lineTo(x + s, y);
            // Vertical arm
            context.moveTo(x, y - s);
            context.lineTo(x, y + s);
        }
    }

    context.strokeStyle = GRID_DOT_COLOR;
    context.lineWidth = 1;
    context.stroke();
}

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
