import {Navigate, Outlet, useLocation} from 'react-router-dom';

import {selectIsOnboardingComplete, selectSelectedVenueId} from '@redux/venue/venueSelectors';
import {useAppSelector} from '@redux/hooks';
import {useOnboardingGate} from '@modules/authorization/hooks/useOnboardingGate';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import ErrorState from '@modules/app/components/ErrorState';

function DashboardGuard() {
    const location = useLocation();
    const selectedVenueId = useAppSelector(selectSelectedVenueId);
    const isOnboardingComplete = useAppSelector(selectIsOnboardingComplete);
    const {hasVenues, isError, refetch} = useOnboardingGate();

    if (hasVenues === null) {
        return isError ? <ErrorState onRetry={refetch} /> : <LoadingSpinner />;
    }

    if (!isOnboardingComplete) {
        return <Navigate to='/onboarding' replace state={{from: location}} />;
    }

    if (!selectedVenueId) {
        return <Navigate to='/venues' replace state={{from: location}} />;
    }

    return <Outlet />;
}

export default DashboardGuard;
