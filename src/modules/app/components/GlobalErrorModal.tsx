import React, {useCallback, useEffect} from 'react';
import {useNavigate} from 'react-router-dom';

import ErrorDialog from '@modules/app/components/ErrorDialog';
import {usePermissionDeniedNotification} from '@modules/app/hooks/usePermissionDeniedNotification';
import {getErrorMessage} from '@modules/app/utils/errorMessages';
import {useUser} from '@/hooks/users.hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {isAccountOff} from '@utils/roleUtils';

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
    const uid = useAppSelector(selectUser)?.uid;
    const {data: profile} = useUser(error ? uid : undefined);
    // Everything is refused to somebody whose account is turned off, deleted or not approved. Their page says so, and this
    // would cover it.
    const isOff = profile === null || isAccountOff(profile);

    useEffect(() => {
        if (isOff) dismiss();
    }, [isOff, dismiss]);

    const handleGoToDashboard = useCallback(() => {
        dismiss();
        navigate('/dashboard', {replace: true});
    }, [dismiss, navigate]);

    if (!error || isOff) {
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
