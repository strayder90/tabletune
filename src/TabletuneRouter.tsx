import {Suspense} from 'react';
import {useLocation, useRoutes} from 'react-router-dom';

import AppErrorBoundary from '@modules/app/components/AppErrorBoundary';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {RoutesConfig} from '@modules/routes';

function TabletuneRouter(): React.JSX.Element {
    const {pathname} = useLocation();
    const page = useRoutes(RoutesConfig);

    return (
        <AppErrorBoundary resetKey={pathname}>
            <Suspense fallback={<LoadingSpinner />}>{page}</Suspense>
        </AppErrorBoundary>
    );
}

export default TabletuneRouter;
