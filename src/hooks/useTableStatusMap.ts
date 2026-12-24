import {useMemo} from 'react';

import type {Reservation, ServiceReservation, TableStatus} from '@/types/firestore';
import {deriveTableStatusMap} from '@modules/floorEditor/utils/tableUtils';

/**
 * Shared hook that derives per-event table status from reservation documents.
 *
 * Builds an in-memory Map<tableId, TableStatus> from reservations matching
 * the current event. Tables with no active reservation are omitted (treated as 'free').
 * `dayToDayHolds` are restaurant bookings that keep a table of the same floor (see `useDayToDayHolds`).
 *
 * Returns a stable reference when its inputs haven't changed.
 */
export function useTableStatusMap(
    reservations: Reservation[] | undefined,
    dayToDayHolds?: ServiceReservation[]
): Record<string, TableStatus> {
    return useMemo(
        () => deriveTableStatusMap([...(reservations ?? []), ...(dayToDayHolds ?? [])]),
        [reservations, dayToDayHolds]
    );
}
