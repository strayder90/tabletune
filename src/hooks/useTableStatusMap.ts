import {useMemo} from 'react';

import type {Reservation, TableStatus} from '@/types/firestore';
import {deriveTableStatusMap} from '@modules/floorEditor/utils/tableUtils';

/**
 * Shared hook that derives per-event table status from reservation documents.
 *
 * Builds an in-memory Map<tableId, TableStatus> from reservations matching
 * the current event. Tables with no active reservation are omitted (treated as 'free').
 *
 * Returns a stable reference when `reservations` hasn't changed.
 */
export function useTableStatusMap(
    reservations: Reservation[] | undefined
): Record<string, TableStatus> {
    return useMemo(
        () => deriveTableStatusMap(reservations ?? []),
        [reservations]
    );
}
