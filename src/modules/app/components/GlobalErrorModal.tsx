import React, {useCallback} from 'react';
import {useNavigate} from 'react-router-dom';

import ErrorDialog from '@modules/app/components/ErrorDialog';
import {usePermissionDeniedNotification} from '@modules/app/hooks/usePermissionDeniedNotification';
import {getErrorMessage} from '@modules/app/utils/errorMessages';

/**
 * App-wide "access denied" modal.
 *
 * Mounted once at the root so any permission-denied query error (for example
 * opening another organization's raw-ID event/floor URL) surfaces a single,
 * consistent dialog instead of a silent failure. "Go to Dashboard" returns the
 * user to their own workspace.
 */
function GlobalErrorModal(): React.JSX.Element | null {
    const navigate = useNavigate();
    const {error, dismiss} = usePermissionDeniedNotification();

    const handleGoToDashboard = useCallback(() => {
        dismiss();
        navigate('/dashboard', {replace: true});
    }, [dismiss, navigate]);

    if (!error) {
        return null;
    }

    return (
        <ErrorDialog
            open
            title='Access denied'
            message={getErrorMessage(error)}
            actionLabel='Go to Dashboard'
            onBackToPage={handleGoToDashboard}
        />
    );
}

export default GlobalErrorModal;
