import {Outlet} from 'react-router-dom';

import ErrorState from '@modules/app/components/ErrorState';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import AccountOffScreen from '@modules/authorization/components/AccountOffScreen';
import {useUser} from '@/hooks/users.hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {isTeamLogin} from '@utils/roleUtils';

/**
 * Stops somebody whose account was deleted on the Staff page. Deleting removes the profile, but only a server could remove
 * the login too. Without this they would be taken for a new owner, who has no profile either, and be asked to set up a venue.
 */
function RemovedAccountGuard() {
    const user = useAppSelector(selectUser);
    const isTeamMember = isTeamLogin(user?.email);
    const {data: profile, isError, refetch} = useUser(isTeamMember ? user?.uid : undefined);

    if (!isTeamMember || profile) {
        return <Outlet />;
    }

    if (profile === null) {
        return <AccountOffScreen isRemoved />;
    }

    // Not the page itself: it reads the profile again as it opens, which would lead back here without end.
    return isError ? <ErrorState onRetry={() => { void refetch(); }} /> : <LoadingSpinner />;
}

export default RemovedAccountGuard;
