import {useLayoutEffect, useRef, useState} from 'react';

type Handlers = Record<string, (..._args: never[]) => unknown>;

/**
 * `useStableCallback` for a whole set of handlers, so memoized panels skip renders that do not concern them.
 *
 * The set of names must stay the same between renders.
 */
export function useStableHandlers<T extends Handlers>(handlers: T): T {
    const latest = useRef(handlers);

    useLayoutEffect(() => {
        latest.current = handlers;
    });

    const [stable] = useState(() => Object.fromEntries(Object.keys(handlers).map((name) =>
        [name, (...args: never[]) => latest.current[name](...args)])) as T);

    return stable;
}
