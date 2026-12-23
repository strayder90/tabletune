import {useCallback, useLayoutEffect, useRef} from 'react';

/**
 * Keeps one function identity across renders while always running the newest version.
 *
 * Canvas objects are memoized, so a handler that changes on every render would redraw the whole floor.
 */
export function useStableCallback<Args extends unknown[], Result>(callback: (..._args: Args) => Result): (..._args: Args) => Result {
    const latest = useRef(callback);

    useLayoutEffect(() => {
        latest.current = callback;
    });

    return useCallback((...args: Args) => latest.current(...args), []);
}
