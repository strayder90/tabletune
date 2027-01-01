import {Outlet} from 'react-router-dom';

import ErrorState from '@modules/app/components/ErrorState';
import PageLoader from '@modules/app/components/PageLoader';
import AccountOffScreen from '@modules/authorization/components/AccountOffScreen';
import {useUser} from '@/hooks/users.hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {isTeamLogin} from '@utils/teamLogin';
import {toLoadError} from '@utils/errors/appError';

/**
 * Stops a login without a profile. A team member has none after being deleted on the Staff page, because only a server could
 * remove the login too. Anybody else never got one: TableTune writes the profile of an owner when it approves the request.
 */
function RemovedAccountGuard() {
    const user = useAppSelector(selectUser);
    const {data: profile, isError, error, refetch} = useUser(user?.uid);

    if (profile) {
        return <Outlet />;
    }

    if (profile === null) {
        return <AccountOffScreen reason={isTeamLogin(user?.email) ? 'removed' : 'notApproved'} />;
    }

    // Not the page itself: it reads the profile again as it opens, which would lead back here without end.
    return isError ? <ErrorState error={toLoadError(error, 'load-account')} onRetry={() => { void refetch(); }} /> : <PageLoader isSignedIn />;
}

export default RemovedAccountGuard;
