import {Navigate, Outlet, useLocation} from 'react-router-dom';

import VenueAccessGate from '@modules/authorization/components/VenueAccessGate';
import {useAppSelector} from '@redux/hooks';
import {selectSelectedVenueId} from '@redux/venue/venueSelectors';

/** Guards the pages that work on one venue: an owner without a selected one picks it first. */
function DashboardGuard() {
    const location = useLocation();
    const selectedVenueId = useAppSelector(selectSelectedVenueId);

    return (
        <VenueAccessGate>
            {selectedVenueId ? <Outlet /> : <Navigate to='/venues' replace state={{from: location}} />}
        </VenueAccessGate>
    );
}

export default DashboardGuard;
