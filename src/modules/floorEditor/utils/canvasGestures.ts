import type Konva from 'konva';

/**
 * Pure utility functions for canvas gesture computation.
 * No React, no side effects — pure math only.
 */

import {MIN_ZOOM, MAX_ZOOM} from '@modules/floorEditor/utils/gridUtils';

// ── Types ──

export interface TransformState {
    x: number;
    y: number;
    scale: number;
}

// ── Touch math ──

/** Euclidean distance between two touch points. */
export function getPinchDistance(t1: Touch, t2: Touch): number {
    const dx = t1.clientX - t2.clientX;
    const dy = t1.clientY - t2.clientY;

    return Math.sqrt(dx * dx + dy * dy);
}

/** Midpoint between two touch points in screen coordinates. */
export function getMidpoint(t1: Touch, t2: Touch): {x: number; y: number} {
    return {
        x: (t1.clientX + t2.clientX) / 2,
        y: (t1.clientY + t2.clientY) / 2,
    };
}

/** Convert screen coordinates to canvas (world) coordinates. */
export function screenToCanvas(
    screenX: number,
    screenY: number,
    transform: TransformState
): {x: number; y: number} {
    return {
        x: (screenX - transform.x) / transform.scale,
        y: (screenY - transform.y) / transform.scale,
    };
}

/** Centres the room in the container, with a small margin around it. */
export function computeFitTransform(
    container: {width: number; height: number},
    room: {width: number; height: number},
    inset?: number
): TransformState {
    const fitScale = inset === undefined ? Math.min(container.width / room.width, container.height / room.height) * 0.9
        : Math.min(Math.max(1, container.width - inset * 2) / room.width, Math.max(1, container.height - inset * 2) / room.height);
    const scale = Math.min(MAX_ZOOM, inset === undefined ? Math.max(MIN_ZOOM, fitScale) : fitScale);

    return {
        x: (container.width - room.width * scale) / 2,
        y: (container.height - room.height * scale) / 2,
        scale,
    };
}

/**
 * Compute new transform for finger-anchored pinch zoom.
 * The midpoint between two fingers stays at the same world position.
 */
export function computeFingerAnchoredZoom(
    transform: TransformState,
    finger1: {clientX: number; clientY: number},
    finger2: {clientX: number; clientY: number},
    initialDistance: number,
    minZoom: number = MIN_ZOOM,
    maxZoom: number = MAX_ZOOM
): TransformState {
    const dx = finger1.clientX - finger2.clientX;
    const dy = finger1.clientY - finger2.clientY;
    const currentDistance = Math.sqrt(dx * dx + dy * dy);

    if (initialDistance <= 0 || currentDistance <= 0) {
        return {...transform};
    }

    const ratio = currentDistance / initialDistance;
    const newScale = Math.max(minZoom, Math.min(maxZoom, transform.scale * ratio));

    // Finger midpoint in screen coords
    const midX = (finger1.clientX + finger2.clientX) / 2;
    const midY = (finger1.clientY + finger2.clientY) / 2;

    // What world point was under the midpoint at the old scale?
    const worldX = (midX - transform.x) / transform.scale;
    const worldY = (midY - transform.y) / transform.scale;

    // New position so the same world point stays under the midpoint
    return {
        x: midX - worldX * newScale,
        y: midY - worldY * newScale,
        scale: newScale,
    };
}

/**
 * Compute new transform for center-anchored zoom.
 * The center of the container stays at the same world position.
 */
export function computeCenterAnchoredZoom(
    transform: TransformState,
    containerWidth: number,
    containerHeight: number,
    targetScale: number,
    minZoom: number = MIN_ZOOM,
    maxZoom: number = MAX_ZOOM
): TransformState {
    const newScale = Math.max(minZoom, Math.min(maxZoom, targetScale));
    const centerX = containerWidth / 2;
    const centerY = containerHeight / 2;
    const worldX = (centerX - transform.x) / transform.scale;
    const worldY = (centerY - transform.y) / transform.scale;

    return {
        x: centerX - worldX * newScale,
        y: centerY - worldY * newScale,
        scale: newScale,
    };
}

/**
 * Compute new transform for pointer-anchored zoom.
 * The pointer position stays at the same world position.
 */
export function computePointerAnchoredZoom(
    transform: TransformState,
    pointerX: number,
    pointerY: number,
    targetScale: number,
    minZoom: number = MIN_ZOOM,
    maxZoom: number = MAX_ZOOM
): TransformState {
    const newScale = Math.max(minZoom, Math.min(maxZoom, targetScale));
    const worldX = (pointerX - transform.x) / transform.scale;
    const worldY = (pointerY - transform.y) / transform.scale;

    return {
        x: pointerX - worldX * newScale,
        y: pointerY - worldY * newScale,
        scale: newScale,
    };
}

/**
 * Clamp position so the room boundary stays within the padded viewport.
 * When room is smaller than viewport, center it.
 */
export function clampPosition(
    transform: TransformState,
    containerWidth: number,
    containerHeight: number,
    roomWidth: number,
    roomHeight: number,
    padding: number
): TransformState {
    const minX = padding - roomWidth * transform.scale;
    const maxX = containerWidth - padding;
    const minY = padding - roomHeight * transform.scale;
    const maxY = containerHeight - padding;

    const x = minX >= maxX
        ? (containerWidth - roomWidth * transform.scale) / 2
        : Math.max(minX, Math.min(maxX, transform.x));

    const y = minY >= maxY
        ? (containerHeight - roomHeight * transform.scale) / 2
        : Math.max(minY, Math.min(maxY, transform.y));

    return {x, y, scale: transform.scale};
}

/**
 * Animate from one transform to another with ease-out quad timing.
 * Returns a cancel function.
 */
export function animateTransform(
    from: TransformState,
    to: TransformState,
    duration: number,
    onFrame: (t: TransformState) => void,
    onComplete: () => void
): () => void {
    let cancelled = false;
    const startTime = performance.now();

    function step(currentTime: number) {
        if (cancelled) return;

        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        // Ease-out quad: t * (2 - t)
        const ease = progress * (2 - progress);

        const frame: TransformState = {
            x: from.x + (to.x - from.x) * ease,
            y: from.y + (to.y - from.y) * ease,
            scale: from.scale + (to.scale - from.scale) * ease,
        };

        onFrame(frame);

        if (progress < 1) {
            requestAnimationFrame(step);
        } else {
            // Ensure exact end position (avoids float drift)
            onFrame({...to});
            onComplete();
        }
    }

    requestAnimationFrame(step);

    return () => {
        cancelled = true;
    };
}

/**
 * Lets a second finger turn a touch into a pinch. Konva is ready to drag whatever is under each finger, so without this
 * the pinch would move those objects too. Returns false when an object is already moving, which goes on undisturbed.
 */
export function claimForPinch(stage: Konva.Stage): boolean {
    const nodes = stage.find((node: Konva.Node) => node.draggable());

    for (const node of nodes) {
        if (node.isDragging()) continue;
        // Forgets a drag that has not started. `stopDrag` would report a drop and save the position.
        node.draggable(false);
        node.draggable(true);
    }

    return !nodes.some((node) => node.isDragging());
}
