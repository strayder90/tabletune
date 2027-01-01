import {Navigate, Outlet} from 'react-router-dom';

import ErrorState from '@modules/app/components/ErrorState';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {isSuperAdmin} from '@utils/roleUtils';
import {toLoadError} from '@utils/errors/appError';

/** Lets only the admin of TableTune through. Owners pass every other gate, so `PermissionGuard` cannot keep them out. */
function AdministrationGuard() {
    const {isReady, isError, error, retry, isBypass, userRole} = usePermissionGate();

    if (!isReady) return <LoadingSpinner />;

    if (isError) return <ErrorState error={toLoadError(error, 'load-account')} onRetry={retry} />;

    // `isBypass` is off for an account that was switched off.
    return isBypass && isSuperAdmin(userRole) ? <Outlet /> : <Navigate to='/dashboard' replace />;
}

export default AdministrationGuard;
