import React from 'react';
import {Navigate, Outlet, useParams} from 'react-router-dom';

import ErrorState from '@modules/app/components/ErrorState';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {useEvent} from '@/hooks/events.hooks';

function EventVisibilityGuard(): React.JSX.Element {
    const {eventId} = useParams<{eventId?: string}>();
    const eventQuery = useEvent(eventId);

    if (eventQuery.data) return <Outlet />;

    // Only an answered read says that the event is gone or hidden; a failed one says nothing.
    if (eventQuery.isSuccess) return <Navigate to='/operations/events' replace />;

    if (eventQuery.isError) {
        return (
            <ErrorState
                title='Could not load this event'
                description='This is usually a temporary connection problem. Please try again.'
                onRetry={() => {
                    void eventQuery.refetch();
                }}
            />
        );
    }

    return <LoadingSpinner />;
}

export default EventVisibilityGuard;
