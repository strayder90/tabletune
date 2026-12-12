import React from 'react';
import {Navigate, Outlet, useParams} from 'react-router-dom';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {useEvent} from '@/hooks/events.hooks';

function EventVisibilityGuard(): React.JSX.Element {
    const {eventId} = useParams<{eventId?: string}>();
    const eventQuery = useEvent(eventId);

    if (eventQuery.isLoading) return <LoadingSpinner />;

    if (!eventQuery.data) return <Navigate to='/operations/events' replace />;

    return <Outlet />;
}

export default EventVisibilityGuard;
