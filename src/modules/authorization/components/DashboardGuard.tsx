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
    const {data: profile, isSuccess: profileLoaded, isError: profileFailed, refetch: refetchProfile} = useUser(user?.uid);
    const isStaff = isStaffRole(profile?.role);

    // Wait for the profile read before making ANY routing decision: a member whose
    // role is still resolving must not be treated as a first-time owner and bounced
    // to /onboarding. This sits ABOVE the `isStaff` branch on purpose — the branch's
    // answer depends entirely on the profile, so evaluating it first admitted an
    // unresolved (and therefore unverified) role.
    //
    // The read settles on EVERY terminal outcome. Keying on `profile !== undefined`
    // alone hung the guard on a spinner forever when the read FAILED (a denied or
    // missing user doc leaves `data` at `undefined` permanently), which is the
    // exact bug `usePermissionGate` was hardened against — same sentinel here,
    // same remedy: a retryable error instead of an endless spinner.
    const profileSettled = profile !== undefined || profileLoaded || profileFailed;

    if (!profileSettled && user?.uid) {
        return <LoadingSpinner />;
    }

    if (profileFailed) {
        return <ErrorState onRetry={() => { void refetchProfile(); }} />;
    }

    if (isStaff) {
        return <Outlet />;
    }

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
