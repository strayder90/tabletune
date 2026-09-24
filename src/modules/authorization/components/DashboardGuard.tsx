import {Navigate, Outlet, useLocation} from 'react-router-dom';

import {selectIsOnboardingComplete, selectSelectedVenueId} from '@redux/venue/venueSelectors';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useOnboardingGate} from '@modules/authorization/hooks/useOnboardingGate';
import {useUser} from '@/hooks/users.hooks';
import {isStaffRole} from '@utils/roleUtils';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import ErrorState from '@modules/app/components/ErrorState';

function DashboardGuard() {
    const location = useLocation();
    const user = useAppSelector(selectUser);
    const selectedVenueId = useAppSelector(selectSelectedVenueId);
    const isOnboardingComplete = useAppSelector(selectIsOnboardingComplete);
    const {hasVenues, isError, refetch} = useOnboardingGate();

    // Org-assigned team members (manager / hostess / staff) skip the owner-centric
    // gate: their venues come from the user doc `venueIds`, never `ownerId`, and
    // onboarding is reserved for first-time venue owners. The dashboard resolves
    // their venue via useActiveVenue.
    const {data: profile} = useUser(user?.uid);
    const isStaff = isStaffRole(profile?.role);

    if (isStaff) {
        return <Outlet />;
    }

    if (hasVenues === null) {
        return isError ? <ErrorState onRetry={refetch} /> : <LoadingSpinner />;
    }

    // Wait for the profile read before routing: staff members whose role is still
    // resolving must not be treated as first-time owners and bounced to /onboarding.
    if (profile === undefined && user?.uid) {
        return <LoadingSpinner />;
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
