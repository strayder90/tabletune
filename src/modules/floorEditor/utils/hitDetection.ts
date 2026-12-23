import type Konva from 'konva';

const paused = new WeakMap<Konva.Stage, Konva.Layer[]>();

/**
 * Konva paints every layer twice: once to show it and once, out of sight, to find what is under the pointer.
 * Nothing is clicked in the middle of a zoom, so that second painting can wait until the gesture ends.
 */
export function pauseHitDetection(stage: Konva.Stage) {
    if (paused.has(stage)) return;
    const layers = stage.getLayers().filter((layer) => layer.listening());

    paused.set(stage, layers);

    for (const layer of layers) layer.listening(false);
}

export function resumeHitDetection(stage: Konva.Stage | null) {
    const layers = stage && paused.get(stage);

    if (!layers) return;
    paused.delete(stage);

    for (const layer of layers) {
        layer.listening(true);
        // Konva would do this with its next frame, which is too late for the press that ended the gesture.
        layer.drawHit();
    }
}
