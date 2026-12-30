import {useEffect} from 'react';
import {useLocation, useRoutes} from 'react-router-dom';

import AppErrorBoundary from '@modules/app/components/AppErrorBoundary';
import {preloadOtherPages, RoutesConfig} from '@modules/routes';
import {selectAuthInitialized, selectIsAuthenticated} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';

/** Leaves the connection to the first page and its data. */
const PRELOAD_AFTER_MS = 2000;

function TabletuneRouter(): React.JSX.Element {
    const {pathname} = useLocation();
    const page = useRoutes(RoutesConfig);
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const isAuthInitialized = useAppSelector(selectAuthInitialized);
    const isSignedIn = isAuthInitialized && isAuthenticated;

    useEffect(() => {
        if (!isSignedIn) return;

        const controller = new AbortController();
        const timer = setTimeout(() => void preloadOtherPages(controller.signal), PRELOAD_AFTER_MS);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [isSignedIn]);

    return (
        <AppErrorBoundary resetKey={pathname}>
            {page}
        </AppErrorBoundary>
    );
}

export default TabletuneRouter;
