import {Outlet} from 'react-router-dom';

import ErrorState from '@modules/app/components/ErrorState';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import AccountOffScreen from '@modules/authorization/components/AccountOffScreen';
import {useStartTrial} from '@/hooks/organizations.hooks';
import {useUser} from '@/hooks/users.hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {isTeamLogin} from '@utils/teamLogin';

/**
 * Stops a login without a profile. A team member has none after being deleted on the Staff page, because only a server could
 * remove the login too. Anybody else never got one: TableTune writes the profile of an owner when it approves the request.
 */
function RemovedAccountGuard() {
    const user = useAppSelector(selectUser);
    const {data: profile, isError, refetch} = useUser(user?.uid);

    // Every page of a signed-in person opens through here, so this is where a first login is noticed.
    useStartTrial(profile);

    if (profile) {
        return <Outlet />;
    }

    if (profile === null) {
        return <AccountOffScreen reason={isTeamLogin(user?.email) ? 'removed' : 'notApproved'} />;
    }

    // Not the page itself: it reads the profile again as it opens, which would lead back here without end.
    return isError ? <ErrorState onRetry={() => { void refetch(); }} /> : <LoadingSpinner />;
}

export default RemovedAccountGuard;
