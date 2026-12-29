import React, {Suspense, useEffect} from 'react';
import {Box} from '@mui/material';
import {Outlet, useLocation} from 'react-router-dom';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useHasOpened} from '@/hooks/useHasOpened';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';

const NavigationDrawer = React.lazy(() => import('@modules/dashboard/components/NavigationDrawer'));

function DashboardLayoutInner(): React.JSX.Element {
    const {isDrawerOpen, closeDrawer} = useDrawer();
    const {pathname} = useLocation();
    const mountDrawer = useHasOpened(isDrawerOpen);

    // Resolve the venue even when staff cannot access the page and never open the drawer.
    useActiveVenue();

    // Reset document scroll on route change. Dashboard scrolls the document
    // (minHeight: 100vh normal flow); without this, scrollY from the previous
    // page is retained into the next page and its fixed header is pushed above
    // the viewport (back arrow + title not visible).
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);

    return (
        <Box sx={{minHeight: '100vh'}}>
            {/* Here and not only around the whole app, so that the menu can slide away while the next page loads. */}
            <Suspense fallback={<LoadingSpinner />}><Outlet /></Suspense>
            {mountDrawer && (
                <Suspense fallback={<LoadingSpinner label='Loading navigation' />}>
                    <NavigationDrawer open={isDrawerOpen} onClose={closeDrawer} />
                </Suspense>
            )}
        </Box>
    );
}

function DashboardLayout(): React.JSX.Element {
    return (
        <DrawerContextProvider>
            <DashboardLayoutInner />
        </DrawerContextProvider>
    );
}

export default DashboardLayout;
