import {useCallback, useEffect, useRef, useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';

import {FirestoreServiceError, isPermissionDeniedError} from '@/services/errors';

/** A page draws its own error within this time. Without the wait, the window would open for a moment and close again. */
export const PAGE_FIRST_MS = 100;

export interface PermissionDeniedNotification {
    /** The first refusal that nobody has answered yet, or `null`. */
    error: FirestoreServiceError | null;
    /** Clears the surfaced error so the modal closes. */
    dismiss: () => void;
}

/**
 * Watches every query of the app for a refusal, whichever page asked. Several at once, as when a page asks five questions about
 * something it may not see, are one problem: the first stays until it is answered.
 *
 * A query with `meta: {showsRefusalItself: true}` is left out, because a part of a page must not block the rest of it. Only new
 * failures count, so nothing comes back from the cache by itself. Whoever signs in next (`uid`) hears nothing of the last person.
 */
export function usePermissionDeniedNotification(uid?: string): PermissionDeniedNotification {
    const queryClient = useQueryClient();
    const [found, setFound] = useState<{error: FirestoreServiceError; uid?: string} | null>(null);
    const waiting = useRef<ReturnType<typeof setTimeout>>(undefined);

    useEffect(() => {
        const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
            if (event.type !== 'updated' || event.action.type !== 'error' || event.query.meta?.showsRefusalItself) return;

            const {error} = event.query.state;

            if (!isPermissionDeniedError(error) || waiting.current) return;

            waiting.current = setTimeout(() => {
                waiting.current = undefined;
                setFound((current) => current?.uid === uid && current ? current : {error: error as FirestoreServiceError, uid});
            }, PAGE_FIRST_MS);
        });

        return () => {
            unsubscribe();
            clearTimeout(waiting.current);
            waiting.current = undefined;
        };
    }, [queryClient, uid]);

    const dismiss = useCallback(() => setFound(null), []);

    return {error: found?.uid === uid ? found?.error ?? null : null, dismiss};
}
