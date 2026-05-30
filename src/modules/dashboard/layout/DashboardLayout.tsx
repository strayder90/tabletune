import React from 'react';
import {Box} from '@mui/material';
import {Outlet} from 'react-router-dom';

import NavigationDrawer from '@modules/dashboard/components/NavigationDrawer';
import {DashboardViewProvider} from '@modules/dashboard/hooks/useDashboardView';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';

function DashboardLayoutInner(): React.JSX.Element {
    const {isDrawerOpen, closeDrawer} = useDrawer();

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
