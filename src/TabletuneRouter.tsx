import {useEffect} from 'react';
import {useIsFetching} from '@tanstack/react-query';
import {useLocation, useRoutes} from 'react-router-dom';

import AppErrorBoundary from '@modules/app/components/AppErrorBoundary';
import {preloadOtherPages, RoutesConfig} from '@modules/routes';
import {selectAuthInitialized, selectIsAuthenticated} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {QUIET_MS} from '@utils/idle';

/**
 * Leaves the connection to the open page and its data: the code of the other pages comes once nothing has been loading for a
 * moment, and makes way again when something does. By the clock alone it would hold up the bookings on a slow connection.
 *
 * A component of its own, because it is drawn again whenever a question starts or ends, and the pages must not be.
 */
function OtherPages(): null {
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const isAuthInitialized = useAppSelector(selectAuthInitialized);
    const isLoading = useIsFetching() > 0;
    const isQuiet = isAuthInitialized && isAuthenticated && !isLoading;

    useEffect(() => {
        if (!isQuiet) return;

        const controller = new AbortController();
        const timer = setTimeout(() => void preloadOtherPages(controller.signal), QUIET_MS);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [isQuiet]);

    return null;
}

function TabletuneRouter(): React.JSX.Element {
    const {pathname} = useLocation();
    const page = useRoutes(RoutesConfig);

    return (
        <>
            <AppErrorBoundary resetKey={pathname}>
                {page}
            </AppErrorBoundary>
            <OtherPages />
        </>
    );
}

export default TabletuneRouter;
