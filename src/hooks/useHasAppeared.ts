import {useDeferredValue} from 'react';

/**
 * Turns true right after something was drawn for the first time, or opened again.
 * For what nobody needs to see at once: a slow field, or a read whose answer would come while the window is still opening.
 */
export function useHasAppeared(isOpen: boolean = true): boolean {
    const hasAppeared = useDeferredValue(isOpen, false);

    return isOpen && hasAppeared;
}
