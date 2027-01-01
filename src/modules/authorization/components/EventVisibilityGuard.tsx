import React from 'react';
import {Navigate, Outlet, useNavigate, useParams} from 'react-router-dom';

import ErrorState from '@modules/app/components/ErrorState';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {useEvent} from '@/hooks/events.hooks';
import {toLoadError} from '@utils/errors/appError';

function EventVisibilityGuard(): React.JSX.Element {
    const {eventId} = useParams<{eventId?: string}>();
    const eventQuery = useEvent(eventId);
    const navigate = useNavigate();

    if (eventQuery.data) return <Outlet />;

    // Only an answered read says that the event is gone or hidden; a failed one says nothing.
    if (eventQuery.isSuccess) return <Navigate to='/operations/events' replace />;

    if (eventQuery.isError) {
        return (
            <ErrorState
                error={toLoadError(eventQuery.error, 'load-event')}
                onRetry={() => {
                    void eventQuery.refetch();
                }}
                secondaryAction={{label: 'Back to Events', onClick: () => { navigate('/operations/events', {replace: true}); }}}
            />
        );
    }

    return <LoadingSpinner />;
}

export default EventVisibilityGuard;
