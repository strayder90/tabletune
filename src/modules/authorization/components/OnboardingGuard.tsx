import {Navigate, Outlet, useLocation} from 'react-router-dom';

import {selectIsOnboardingComplete} from '@redux/venue/venueSelectors';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useOnboardingGate} from '@modules/authorization/hooks/useOnboardingGate';
import {useUser} from '@/hooks/users.hooks';
import {isStaffRole} from '@utils/roleUtils';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import ErrorState from '@modules/app/components/ErrorState';

function OnboardingGuard() {
    const location = useLocation();
    const user = useAppSelector(selectUser);
    const isOnboardingComplete = useAppSelector(selectIsOnboardingComplete);
    const {hasVenues, isError, refetch} = useOnboardingGate();

    // Org-assigned team members never see onboarding or venue management — they
    // are staff, not owners, and belong behind /dashboard.
    const {data: profile} = useUser(user?.uid);
    const isStaff = isStaffRole(profile?.role);

    if (isStaff) {
        return <Navigate to='/dashboard' replace state={{from: location}} />;
    }

    if (hasVenues === null) {
        return isError ? <ErrorState onRetry={refetch} /> : <LoadingSpinner />;
    }

    // Wait for the profile read before routing: staff must never flash through
    // /onboarding while their role is still resolving.
    if (profile === undefined && user?.uid) {
        return <LoadingSpinner />;
    }

    if (!isOnboardingComplete) {
        return <Navigate to='/onboarding' replace state={{from: location}} />;
    }

    return <Outlet />;
}

export default OnboardingGuard;
