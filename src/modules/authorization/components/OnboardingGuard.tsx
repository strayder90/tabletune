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

    // Org-assigned team members never see onboarding — it is reserved for
    // first-time venue owners. They DO reach `/venues`: they are bound to
    // venues through their user doc `venueIds` and use that page to pick their
    // active venue, so the guard lets them through instead of bouncing them to
    // the dashboard (which only made the venue switcher unreachable).
    const {data: profile, isSuccess: profileLoaded, isError: profileFailed, refetch: refetchProfile} = useUser(user?.uid);
    const isStaff = isStaffRole(profile?.role);

    // Wait for the profile read before making ANY routing decision: staff must
    // never flash through /onboarding while their role is still resolving. This
    // sits ABOVE the `isStaff` branch on purpose — the branch's answer depends
    // entirely on the profile, so evaluating it first meant a staff member was
    // let through on an unresolved (and therefore unverified) role.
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

    return <Outlet />;
}

export default OnboardingGuard;
