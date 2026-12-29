import {Navigate, useLocation} from 'react-router-dom';

import PageLoader from '@modules/app/components/PageLoader';
import RemovedAccountGuard from '@modules/authorization/components/RemovedAccountGuard';
import type {AuthorizationGuardProps} from '@modules/authorization/types';
import {selectAuthInitialized, selectIsAuthenticated} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';

function AuthorizationGuard({redirectTo = '/'}: AuthorizationGuardProps) {
    const location: ReturnType<typeof useLocation> = useLocation();
    const isAuthenticated: boolean = useAppSelector(selectIsAuthenticated);
    const authInitialized: boolean = useAppSelector(selectAuthInitialized);

    if (!authInitialized) {
        return <PageLoader />;
    }

    if (!isAuthenticated) {
        return <Navigate to={redirectTo} replace state={{from: location}}/>;
    }

    return <RemovedAccountGuard/>;
}

export default AuthorizationGuard;
