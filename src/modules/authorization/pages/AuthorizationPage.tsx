import React, {useEffect} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';

import ErrorState from '@modules/app/components/ErrorState';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {LoginForm} from '@modules/authorization/components/lazyLoginForm';
import {useLoginActions} from '@modules/authorization/hooks/useLoginActions';
import {useOnboardingGate} from '@modules/authorization/hooks/useOnboardingGate';
import {selectIsAuthenticated, selectAuthInitialized, selectUser} from '@redux/authentication/authenticationSelectors';
import {wasSignedIn} from '@redux/authentication/signInHint';
import {useAppDispatch, useAppSelector} from '@redux/hooks';
import {selectVenue} from '@redux/venue/VenueSlice';
import {useUser} from '@/hooks/users.hooks';
import {isAccountOff, isStaffRole} from '@utils/roleUtils';
import {toLoadError} from '@utils/errors/appError';
import {preloadable} from '@utils/preloadable';

const RecoveryForm = preloadable(() => import('@modules/authorization/components/RecoveryForm'), <LoadingSpinner inline />);

function AuthorizationPage(): React.JSX.Element {
    const isAuthenticated: boolean = useAppSelector(selectIsAuthenticated);
    const authInitialized: boolean = useAppSelector(selectAuthInitialized);
    const authUser = useAppSelector(selectUser);
    const {hasVenues, venues, isError, error, refetch} = useOnboardingGate();
    const navigate: ReturnType<typeof useNavigate> = useNavigate();
    const dispatch = useAppDispatch();
    const {submitLogin, serverError} = useLoginActions();
    const {search} = useLocation();
    const recovering = new URLSearchParams(search).get('forgot') === '1';

    // The Firestore profile carries role + venueIds, which routing needs to send
    // org-assigned staff straight to /dashboard instead of onboarding.
    const {data: profile, isError: profileFailed, error: profileError, refetch: refetchProfile} = useUser(authUser?.uid);
    // Somebody whose account is turned off goes the same way: the dashboard's guard tells them.
    const skipsOnboarding: boolean = isStaffRole(profile?.role) || isAccountOff(profile);

    useEffect(() => {
        if (recovering || !authInitialized || !isAuthenticated) {
            return;
        }

        // Wait for the Firestore profile before any routing decision: it carries
        // the role that decides owner flow vs staff flow.
        if (profile === undefined) {
            return;
        }

        // Org-assigned team members (manager / hostess / staff) skip onboarding:
        // they were created by a venue_owner and belong straight on /dashboard.
        // Their venues come from the user doc `venueIds`, never `ownerId`, so the
        // owner-centric venue gate below does not apply to them.
        if (skipsOnboarding) {
            navigate('/dashboard', {replace: true});

            return;
        }

        if (hasVenues === null) {
            return;
        }

        if (!hasVenues) {
            navigate('/onboarding', {replace: true});

            return;
        }

        if (venues === undefined) {
            return;
        }

        if (venues.length === 1) {
            dispatch(selectVenue(venues[0].id));
            navigate('/dashboard', {replace: true});

            return;
        }

        navigate('/venues', {replace: true});
    }, [recovering, authInitialized, isAuthenticated, profile, skipsOnboarding, hasVenues, venues, navigate, dispatch]);

    // An expired action may be opened in a browser signed into a different account.
    if (recovering) return <RecoveryForm />;

    // Don't render the login form at "/" when already authenticated.
    // The useEffect above handles navigation to the correct route.
    // Without this early return, the login form briefly flashes before
    // navigation completes. Placed after the effect so hook order stays
    // consistent across renders (Rules of Hooks).
    if (authInitialized && isAuthenticated) {
        // Wait for the Firestore profile before routing: staff must never flash
        // through /onboarding while their role is still resolving.
        if (profile === undefined) {
            if (profileFailed) return <ErrorState error={toLoadError(profileError, 'load-account')} onRetry={() => { void refetchProfile(); }} />;

            return <LoadingSpinner inline />;
        }

        // Error recovery while the venue gate resolves at "/".
        // Covers first-run (hasVenues null) AND persisted-flag (hasVenues true) failures —
        // a query failure with persisted hasVenues=true must not spin forever.
        // Staff skip this entirely — their routing never depends on owned venues.
        if (!skipsOnboarding && isError && (hasVenues === null || (hasVenues && venues === undefined))) {
            return <ErrorState error={toLoadError(error, 'load-venues')} onRetry={refetch} />;
        }

        // Loading indicator under the logo until the gate resolves AND the effect
        // navigates. Never render blank: the spinner persists until the component
        // unmounts on navigation, so there is no logo-only flash between loading
        // and the destination page.
        return <LoadingSpinner inline />;
    }

    // Somebody who was signed in most likely still is, and must not see the form while Firebase checks.
    if (!authInitialized && wasSignedIn) return <LoadingSpinner inline />;

    return <LoginForm serverError={serverError} submitLogin={submitLogin} />;
}

export default AuthorizationPage;
