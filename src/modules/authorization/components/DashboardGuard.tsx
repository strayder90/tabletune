import React from 'react';
import {Navigate, Outlet, useLocation} from 'react-router-dom';

import {selectIsOnboardingComplete, selectSelectedVenueId} from '@redux/venue/venueSelectors';
import {useAppSelector} from '@redux/hooks';

function DashboardGuard() {
    const location = useLocation();
    const selectedVenueId = useAppSelector(selectSelectedVenueId);
    const isOnboardingComplete = useAppSelector(selectIsOnboardingComplete);

    if (!selectedVenueId && !isOnboardingComplete) {
        return <Navigate to='/onboarding' replace state={{from: location}} />;
    }

    if (!selectedVenueId) {
        return <Navigate to='/venues' replace state={{from: location}} />;
    }

    return <Outlet />;
}

export default DashboardGuard;
