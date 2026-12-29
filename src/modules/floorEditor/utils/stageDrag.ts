import {Konva} from 'konva/lib/Global';
import type {Stage} from 'konva/lib/Stage';

/**
 * Konva repaints the whole floor for every changed attribute, also for this one, which nobody can see. Each touch switches
 * it off and on again, so a phone would paint everything twice before it answers a tap.
 */
export function setStageDraggable(stage: Stage | null, draggable: boolean) {
    const {autoDrawEnabled} = Konva;

    Konva.autoDrawEnabled = false;
    stage?.draggable(draggable);
    Konva.autoDrawEnabled = autoDrawEnabled;
}
