import {useSyncExternalStore} from 'react';

/** A value that changes many times a second. Only components that read it with `useLiveValue` render again. */
export interface LiveValue<T> {
    get: () => T;
    set: (_value: T) => void;
    subscribe: (_onChange: () => void) => () => void;
}

export function createLiveValue<T>(initial: T): LiveValue<T> {
    const listeners = new Set<() => void>();
    let current = initial;

    return {
        get: () => current,
        set: (value) => {
            if (Object.is(value, current)) return;
            current = value;
            listeners.forEach((listener) => listener());
        },
        subscribe: (listener) => {
            listeners.add(listener);

            return () => {listeners.delete(listener);};
        },
    };
}

export function useLiveValue<T>(live: LiveValue<T>): T {
    return useSyncExternalStore(live.subscribe, live.get);
}
