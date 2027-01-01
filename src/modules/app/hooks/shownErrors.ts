import {useEffect, useSyncExternalStore} from 'react';

import type {AppError, ShownError} from '@utils/errors/types';

type Shown = Pick<AppError, 'reference' | 'code'>;

/** The errors that a page or a form shows right now. Usually empty. */
let shown: Shown[] = [];
const listeners = new Set<() => void>();

function show(next: Shown[]): void {
    shown = next;

    for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);

    return () => { listeners.delete(listener); };
}

/** For a page or a form that tells people about this error, so that the window over the whole app doesn't do it again. */
export function useShowsError(error: ShownError | null | undefined): void {
    const {reference, code} = typeof error === 'object' && error ? error : {};

    useEffect(() => {
        if (!reference || !code) return undefined;

        const own = {reference, code};

        show([...shown, own]);

        return () => show(shown.filter((other) => other !== own));
    }, [reference, code]);
}

/** Whether the page shows this refusal, or says of another one that people have no access. */
export function useIsShownByPage(reference: string | undefined): boolean {
    return useSyncExternalStore(subscribe, () => reference !== undefined
        && shown.some((error) => error.reference === reference || error.code === 'TT-PERM-001'));
}
