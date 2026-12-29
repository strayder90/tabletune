import React, {Suspense, useEffect} from 'react';
import {Box} from '@mui/material';
import {Outlet, useLocation} from 'react-router-dom';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import NavigationDrawer from '@modules/dashboard/components/NavigationDrawer';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';

function DashboardLayoutInner(): React.JSX.Element {
    const {isDrawerOpen, closeDrawer} = useDrawer();
    const {pathname} = useLocation();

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
            <NavigationDrawer open={isDrawerOpen} onClose={closeDrawer} />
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
