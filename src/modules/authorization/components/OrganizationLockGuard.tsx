import type {ReactNode} from 'react';
import {matchPath, Outlet, useLocation} from 'react-router-dom';

import ErrorState from '@modules/app/components/ErrorState';
import PageLoader from '@modules/app/components/PageLoader';
import AccountOffScreen from '@modules/authorization/components/AccountOffScreen';
import {useOwnedOrganization, useStartTrial} from '@/hooks/organizations.hooks';
import {useOrganizationLock} from '@/hooks/useOrganizationLock';
import {toLoadError} from '@utils/errors/appError';

interface OrganizationLockGuardProps {
    /** What the main owner sees in place of the app. Comes from `routes.tsx`, because it belongs to another module. */
    ownerPage: ReactNode;
}

/** What the main owner can still open. Nothing here writes what the rules refuse. */
const OWNER_PATHS = ['/pricing', '/admin/settings/pricing', '/admin/settings/billing', '/admin/settings/account', '/support', '/support/message'];

/** Stops a whole organization after its free trial and during a pause. It opens again by itself, without a new login. */
function OrganizationLockGuard({ownerPage}: OrganizationLockGuardProps) {
    const {pathname} = useLocation();
    const lock = useOrganizationLock();
    const ownedOrganization = useOwnedOrganization();
    // Every page of a signed-in person opens through here, so this is where a first login is noticed.
    const {hasFailed, error, retry} = useStartTrial();

    if (lock === 'loading') return <PageLoader isSignedIn />;

    if (!lock) return <Outlet />;

    if (!ownedOrganization) return <AccountOffScreen reason={lock} />;

    // Here for the first time: the free days begin now, and the rules let nothing be saved before that.
    if (lock === 'ended' && !ownedOrganization.trialStartedAt) return hasFailed ? <ErrorState error={toLoadError(error, 'load-account')} onRetry={retry} /> : <PageLoader isSignedIn />;

    return OWNER_PATHS.some((path) => matchPath(path, pathname)) ? <Outlet /> : ownerPage;
}

export default OrganizationLockGuard;
