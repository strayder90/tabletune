import React, {useEffect} from 'react';
import {Box} from '@mui/material';
import {Outlet, useLocation} from 'react-router-dom';

import NavigationDrawer from '@modules/dashboard/components/NavigationDrawer';
import {DashboardViewProvider} from '@modules/dashboard/hooks/useDashboardView';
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
            <Outlet />
            <NavigationDrawer open={isDrawerOpen} onClose={closeDrawer} />
        </Box>
    );
}

function DashboardLayout(): React.JSX.Element {
    return (
        <DrawerContextProvider>
            <DashboardViewProvider>
                <DashboardLayoutInner />
            </DashboardViewProvider>
        </DrawerContextProvider>
    );
}

export default DashboardLayout;
