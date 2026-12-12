import React from 'react';
import {Navigate, Outlet, useParams} from 'react-router-dom';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {useReservation} from '@/hooks/reservations.hooks';
import {useEvent} from '@/hooks/events.hooks';

function ReservationVisibilityGuard(): React.JSX.Element {
    const {reservationId} = useParams<{reservationId?: string}>();
    const reservationQuery = useReservation(reservationId);
    const eventQuery = useEvent(reservationQuery.data?.eventId);

    if (reservationQuery.isLoading || (!!reservationQuery.data && eventQuery.isLoading)) {
        return <LoadingSpinner />;
    }

    if (!reservationQuery.data || (reservationQuery.data.eventId && !eventQuery.data)) {
        return <Navigate to='/operations/reservations' replace />;
    }

    return <Outlet />;
}

export default ReservationVisibilityGuard;
