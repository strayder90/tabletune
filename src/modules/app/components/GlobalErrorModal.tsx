import {useCallback, useEffect} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';

import AppErrorBoundary from '@modules/app/components/AppErrorBoundary';
import {useIsShownByPage} from '@modules/app/hooks/shownErrors';
import {usePermissionDeniedNotification} from '@modules/app/hooks/usePermissionDeniedNotification';
import {useLastShown} from '@/hooks/useLastShown';
import {useUser} from '@/hooks/users.hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {toLoadError} from '@utils/errors/appError';
import {preloadable} from '@utils/preloadable';
import {isAccountOff} from '@utils/roleUtils';

/** Hardly anybody ever sees it, so it is not part of what everybody downloads first. */
const ErrorDialog = preloadable(() => import('@modules/app/components/ErrorDialog'), null);

/**
 * One window for the whole app when a read is refused, such as at the address of another team's event. It is for refusals that the page
 * says nothing about: a page or a form that says so already is enough, whichever of its questions was refused first.
 */
function GlobalErrorModal() {
    const navigate = useNavigate();
    const {pathname} = useLocation();
    const uid = useAppSelector(selectUser)?.uid;
    const {error, dismiss} = usePermissionDeniedNotification(uid);
    const {data: profile} = useUser(error ? uid : undefined);
    const shown = toLoadError(error, 'open-page');
    const isShownByPage = useIsShownByPage(shown?.reference);
    // Everything is refused to somebody whose account is turned off, deleted or not approved. Their page says so, and this
    // would cover it.
    const isOff = profile === null || isAccountOff(profile);

    const isAnswered = isOff || isShownByPage;

    // For good: it must not open on the next page, when this one has gone.
    useEffect(() => {
        if (isAnswered) dismiss();
    }, [isAnswered, dismiss]);

    const handleGoToDashboard = useCallback(() => {
        dismiss();
        navigate('/dashboard', {replace: true});
    }, [dismiss, navigate]);

    const open = isAnswered ? null : shown;

    // Stays after it was needed once, so that the window can fade away.
    if (!useLastShown(open ?? undefined)) return null;

    return (
        <AppErrorBoundary resetKey={pathname}>
            <ErrorDialog error={open} action={{label: 'Go to Dashboard', onClick: handleGoToDashboard}} />
        </AppErrorBoundary>
    );
}

export default GlobalErrorModal;
