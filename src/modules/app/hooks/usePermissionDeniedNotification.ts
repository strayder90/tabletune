import {useCallback, useEffect, useRef, useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';

import {FirestoreServiceError, isPermissionDeniedError} from '@/services/errors';

export interface PermissionDeniedNotification {
    /** The most recent permission-denied error surfaced by a query, or `null`. */
    error: FirestoreServiceError | null;
    /** Clears the surfaced error so the modal closes. */
    dismiss: () => void;
}

/**
 * Global observer over the TanStack Query cache.
 *
 * Watches every query that settles with a permission-denied error and exposes
 * it so the app can show a single, app-wide "access denied" modal no matter
 * which page triggered the denied read (e.g. opening another organization's
 * raw-ID URL).
 *
 * A query with `meta: {showsRefusalItself: true}` is left out, because a part of a page must not block the rest of it.
 *
 * Only *new* error transitions emit cache events — a cached failure from a
 * previous session never surfaces by itself; the query must fail again.
 * Repeated failures of the same query (e.g. retries) are deduplicated while
 * the error is surfaced, so the modal doesn't flicker or re-trigger.
 */
export function usePermissionDeniedNotification(): PermissionDeniedNotification {
    const queryClient = useQueryClient();
    const [error, setError] = useState<FirestoreServiceError | null>(null);
    // Query hash already surfaced — prevents re-showing the same failure on
    // duplicate cache events while the modal is open. Reset on dismiss so a
    // *new* failure of the same query surfaces again.
    const shownQueryHashRef = useRef<string | null>(null);

    useEffect(() => {
        const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
            if (event.type !== 'updated' || event.query.state.status !== 'error' || event.query.meta?.showsRefusalItself) {
                return;
            }

            const queryError = event.query.state.error;

            if (isPermissionDeniedError(queryError) && event.query.queryHash !== shownQueryHashRef.current) {
                shownQueryHashRef.current = event.query.queryHash;
                setError(queryError);
            }
        });

        return unsubscribe;
    }, [queryClient]);

    const dismiss = useCallback(() => {
        shownQueryHashRef.current = null;
        setError(null);
    }, []);

    return {error, dismiss};
}
