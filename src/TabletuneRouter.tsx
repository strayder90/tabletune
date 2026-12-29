import {Suspense, useEffect} from 'react';
import {useLocation, useRoutes} from 'react-router-dom';

import AppErrorBoundary from '@modules/app/components/AppErrorBoundary';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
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

        const timer = setTimeout(() => void preloadOtherPages(), PRELOAD_AFTER_MS);

        return () => clearTimeout(timer);
    }, [isSignedIn]);

    return (
        <AppErrorBoundary resetKey={pathname}>
            <Suspense fallback={<LoadingSpinner />}>{page}</Suspense>
        </AppErrorBoundary>
    );
}

export default TabletuneRouter;
