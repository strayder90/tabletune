import type {ReactNode} from 'react';
import {Navigate, Outlet, useLocation} from 'react-router-dom';

import ErrorState from '@modules/app/components/ErrorState';
import PageLoader from '@modules/app/components/PageLoader';
import AccountOffScreen from '@modules/authorization/components/AccountOffScreen';
import {useOnboardingGate} from '@modules/authorization/hooks/useOnboardingGate';
import {useUser} from '@/hooks/users.hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {selectIsOnboardingComplete} from '@redux/venue/venueSelectors';
import {isAccountOff, isStaffRole, isSuperAdmin} from '@utils/roleUtils';
import {toLoadError} from '@utils/errors/appError';

interface VenueAccessGateProps {
    /** What an owner sees once onboarding is complete. */
    children: ReactNode;
}

/**
 * The part `DashboardGuard` and `OnboardingGuard` share: who the visitor is, and whether an owner finished onboarding.
 *
 * Team members (manager, hostess, staff) skip the owner checks. Their venues come from `venueIds` on their profile, and
 * onboarding is only for first-time owners. The admin of TableTune has no venue and goes to the Administration page.
 */
function VenueAccessGate({children}: VenueAccessGateProps) {
    const location = useLocation();
    const user = useAppSelector(selectUser);
    const isOnboardingComplete = useAppSelector(selectIsOnboardingComplete);
    const {hasVenues, isError, error, refetch} = useOnboardingGate();
    const {data: profile, isSuccess: profileLoaded, isError: profileFailed, error: profileError, refetch: refetchProfile} = useUser(user?.uid);

    // The profile decides everything below, so it comes first: a role that is still unknown must neither be let through as
    // staff nor sent to onboarding as an owner. A failed read is settled too, or the guard would show a spinner forever.
    const profileSettled = profile !== undefined || profileLoaded || profileFailed;

    if (!profileSettled && user?.uid) {
        return <PageLoader isSignedIn />;
    }

    if (profileFailed) {
        return <ErrorState error={toLoadError(profileError, 'load-account')} onRetry={() => { void refetchProfile(); }} />;
    }

    if (isAccountOff(profile)) {
        return <AccountOffScreen />;
    }

    if (isSuperAdmin(profile?.role)) {
        return <Navigate to='/administration' replace />;
    }

    if (isStaffRole(profile?.role)) {
        return <Outlet />;
    }

    if (hasVenues === null) {
        return isError ? <ErrorState error={toLoadError(error, 'load-venues')} onRetry={refetch} /> : <PageLoader isSignedIn />;
    }

    if (!isOnboardingComplete) {
        return <Navigate to='/onboarding' replace state={{from: location}} />;
    }

    return children;
}

export default VenueAccessGate;
