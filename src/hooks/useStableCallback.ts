import {useCallback, useLayoutEffect, useRef} from 'react';

/**
 * Keeps one function identity across renders while always running the newest version.
 *
 * For the handlers of memoized components, such as canvas objects and list cards: one that changes on every render would redraw them all.
 */
export function useStableCallback<Args extends unknown[], Result>(callback: (..._args: Args) => Result): (..._args: Args) => Result {
    const latest = useRef(callback);

    useLayoutEffect(() => {
        latest.current = callback;
    });

    return useCallback((...args: Args) => latest.current(...args), []);
}
