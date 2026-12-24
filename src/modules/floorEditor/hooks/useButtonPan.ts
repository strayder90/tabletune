import {useEffect} from 'react';
import type {RefObject} from 'react';

const LEFT = 1;
/** `MouseEvent.button` → its bit in `MouseEvent.buttons`: middle and right. */
const PAN_BUTTONS: Record<number, number> = {1: 4, 2: 2};

interface UseButtonPanInput {
    enabled: boolean;
    containerRef: RefObject<HTMLElement | null>;
    onPan: (dx: number, dy: number) => void;
    onPanEnd: () => void;
}

/**
 * Moves the floor while the right or middle button is held, wherever the drag starts. Konva reads those buttons as a
 * click or an object drag, so the press is caught before it gets there.
 */
export function useButtonPan({enabled, containerRef, onPan, onPanEnd}: UseButtonPanInput) {
    useEffect(() => {
        const container = containerRef.current;

        if (!enabled || !container) return;
        let pan: {held: number; x: number; y: number} | null = null;
        // Windows opens the menu after the release, which can happen outside the canvas.
        let released = 0;

        function end() {
            if (!pan) return;
            pan = null;
            released = Date.now();
            delete container!.dataset.panning;
            onPanEnd();
        }

        function press(event: MouseEvent) {
            const held = PAN_BUTTONS[event.button];

            if (!held && !pan) return;
            event.stopPropagation();
            // Also stops the browser's own scrolling with the middle button.
            event.preventDefault();

            if (pan || event.buttons & LEFT) return;
            pan = {held, x: event.clientX, y: event.clientY};
            container!.dataset.panning = '';
        }

        function move(event: MouseEvent) {
            if (!pan) return;

            // The button was released outside the window.
            if (!(event.buttons & pan.held)) {
                end();

                return;
            }
            onPan(event.clientX - pan.x, event.clientY - pan.y);
            pan = {...pan, x: event.clientX, y: event.clientY};
        }

        function release(event: MouseEvent) {
            if (pan && PAN_BUTTONS[event.button] === pan.held) end();
        }

        function hideMenu(event: MouseEvent) {
            if (pan || Date.now() - released < 100 || container!.contains(event.target as Node)) event.preventDefault();
        }

        container.addEventListener('mousedown', press, true);
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', release);
        window.addEventListener('contextmenu', hideMenu);

        return () => {
            end();
            container.removeEventListener('mousedown', press, true);
            window.removeEventListener('mousemove', move);
            window.removeEventListener('mouseup', release);
            window.removeEventListener('contextmenu', hideMenu);
        };
    }, [enabled, containerRef, onPan, onPanEnd]);
}
