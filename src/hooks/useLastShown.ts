import {useState} from 'react';

/** Keeps the last value while a dialog closes, so that it does not turn empty during the animation. */
export function useLastShown<T>(value: T | undefined): T | undefined {
    const [last, setLast] = useState(value);

    if (value !== undefined && value !== last) setLast(value);

    return value ?? last;
}
