import React, {useEffect, useState} from 'react';
import {Box} from '@mui/material';
import {Outlet, useLocation} from 'react-router-dom';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useHasOpened} from '@/hooks/useHasOpened';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import NavigationDrawer from '@modules/dashboard/components/lazyNavigationDrawer';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {HideBottomBarContext} from '@modules/dashboard/hooks/useHiddenBottomBar';
import {useMobileNavHandler} from '@modules/dashboard/hooks/useMobileNavHandler';
import {getMobileSection} from '@modules/dashboard/utils/mobileSection';
import ConnectionNotice from '@modules/dashboard/components/ConnectionNotice';

interface DashboardLayoutProps {
    /** For pages that draw a bottom bar of their own. */
    hasOwnBottomBar?: boolean;
}

function DashboardLayoutInner({hasOwnBottomBar = false}: DashboardLayoutProps): React.JSX.Element {
    const {isDrawerOpen, closeDrawer} = useDrawer();
    const {pathname} = useLocation();
    const [isBottomBarHidden, setIsBottomBarHidden] = useState(false);
    const handleMobileNavChange = useMobileNavHandler();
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
            <HideBottomBarContext value={setIsBottomBarHidden}>
                <Outlet />
            </HideBottomBarContext>
            {/* Outside the pages, so that it stays in its place while one makes way for the next. */}
            {!hasOwnBottomBar && !isBottomBarHidden && (
                <MobileBottomNav value={getMobileSection(pathname)} isMenuActive={isDrawerOpen} onChange={handleMobileNavChange} />
            )}
            <ConnectionNotice />
            {mountDrawer && <NavigationDrawer open={isDrawerOpen} onClose={closeDrawer} />}
        </Box>
    );
}

function DashboardLayout(props: DashboardLayoutProps): React.JSX.Element {
    return (
        <DrawerContextProvider>
            <DashboardLayoutInner {...props} />
        </DrawerContextProvider>
    );
}

export default DashboardLayout;
