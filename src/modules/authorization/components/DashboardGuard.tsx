import React from 'react';
import {Navigate, Outlet, useLocation} from 'react-router-dom';

import {selectSelectedVenueId} from '@redux/venue/venueSelectors';
import {useAppSelector} from '@redux/hooks';

function DashboardGuard() {
    const location = useLocation();
    const selectedVenueId = useAppSelector(selectSelectedVenueId);

    if (!selectedVenueId) {
        return <Navigate to='/venues' replace state={{from: location}} />;
    }

    return <Outlet />;
}

export default DashboardGuard;
