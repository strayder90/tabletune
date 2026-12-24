import React from 'react';
import {Navigate, Outlet, useParams} from 'react-router-dom';
import {useQueryClient} from '@tanstack/react-query';

import {useEventVisibility} from '@/hooks/useEventVisibility';
import {useReservation} from '@/hooks/reservations.hooks';
import {useEvent} from '@/hooks/events.hooks';
import {reservationKeys} from '@/hooks/queryKeys';
import type {Reservation} from '@/types/firestore';

/**
 * Non-blocking visibility gate shared by the reservations list + details routes.
 *
 * It renders `<Outlet/>` for every pending/unresolved state so the list page
 * stays mounted — and keeps its local event/tab/search/page state — while the
 * reservation and its linked event resolve. Only a settled-and-hidden decision
 * redirects back to the list. Keeping ONE pathless element around both routes is
 * what preserves the `ReservationsPage` instance across list↔details.
 */
function ReservationVisibilityGuard(): React.JSX.Element {
    const {reservationId} = useParams<{reservationId?: string}>();
    const {isResolved} = useEventVisibility();
    const reservationQuery = useReservation(reservationId);
    const queryClient = useQueryClient();

    // `useReservation` projects `data` to `null` for people who don't see drafts until the
    // linked event resolves, which hides the raw `eventId` this decision needs.
    // Read the RAW cached reservation under the same detail key (read-only — no
    // extra fetch, no second cache entry) to recover it during that window.
    const cachedReservation = reservationId
        ? queryClient.getQueryData<Reservation | null>(reservationKeys.detail(reservationId))
        : undefined;

    const guardEventId = reservationQuery.data?.eventId ?? cachedReservation?.eventId;
    const eventQuery = useEvent(guardEventId);

    // 1 — no reservationId: the list, /add and the floor-plan routes.
    if (!reservationId) return <Outlet />;

    // 2 — role/profile still resolving. A disabled `useEvent` query must not be
    // read as "hidden" before we know the role.
    if (!isResolved) return <Outlet />;

    // 3 — reservation query not settled yet. `isLoading` alone is wrong: a
    // DISABLED TanStack query reports `isLoading === false`.
    if (!(reservationQuery.isSuccess || reservationQuery.isError)) return <Outlet />;

    // 4 — settled with no projected data.
    if (!reservationQuery.data) {
        if (guardEventId) {
            const isEventSettled = eventQuery.isSuccess || eventQuery.isError;

            // Still resolving the linked event: this is the hidden-draft
            // projection window, NOT a missing reservation document.
            if (!isEventSettled) return <Outlet />;

            // The linked event is visible, so the projection would have lifted;
            // the reservation itself is genuinely gone.
            if (eventQuery.data) return <Outlet />;
        }

        return <Navigate to='/operations/reservations' replace />;
    }

    // 5 — visible row with no linked event (verbatim prior behaviour).
    if (!reservationQuery.data.eventId) return <Outlet />;

    // 6 — linked event not settled yet.
    if (!(eventQuery.isSuccess || eventQuery.isError)) return <Outlet />;

    // 7 — event settled with no visible data of any kind: a draft projection,
    // a deleted event, or an event read error (settled `isError` has
    // `data === undefined`). Fail closed — never admit the reservation.
    if (!eventQuery.data) return <Navigate to='/operations/reservations' replace />;

    // 8 — otherwise the reservation is visible.
    return <Outlet />;
}

export default ReservationVisibilityGuard;
