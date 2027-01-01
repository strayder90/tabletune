import {useEffect, useRef} from 'react';
import type {RefObject} from 'react';

import {ChangedMeanwhileError} from '@/services/errors';

type SeenRecord<T> = RefObject<T | undefined>;

/**
 * For a form on live data: the record as people last saw it there. A field that is being changed stays as it was before, so that a
 * save can tell whether a colleague has changed it too. Everything else follows the latest version, which the form shows as well.
 */
export function useSeenRecord<T extends {id: string}>(latest: T | null | undefined, isBeingChanged: (key: string) => boolean): SeenRecord<T> {
    const seen = useRef<T | undefined>(undefined);

    useEffect(() => {
        const earlier = seen.current && seen.current.id === latest?.id ? Object.entries(seen.current).filter(([key]) => isBeingChanged(key)) : [];

        seen.current = latest ? {...latest, ...Object.fromEntries(earlier)} : undefined;
    }, [latest, isBeingChanged]);

    return seen;
}

/** The message names what the colleague entered, so from now on it has been seen, and saving again is a decision. */
export function rememberSeen(cause: unknown, ...records: RefObject<object | undefined>[]): void {
    if (!(cause instanceof ChangedMeanwhileError)) return;

    for (const record of records) {
        if (record.current) record.current = {...record.current, ...cause.current};
    }
}
