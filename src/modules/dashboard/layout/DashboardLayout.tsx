import React, {Suspense, useEffect, useState} from 'react';
import {Box} from '@mui/material';
import {Outlet, useLocation} from 'react-router-dom';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useHasOpened} from '@/hooks/useHasOpened';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import NavigationDrawer from '@modules/dashboard/components/lazyNavigationDrawer';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {HideBottomBarContext} from '@modules/dashboard/hooks/useHiddenBottomBar';
import {useMobileNavHandler} from '@modules/dashboard/hooks/useMobileNavHandler';
import {getMobileSection} from '@modules/dashboard/utils/mobileSection';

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
            {/* Here and not only around the whole app, so that the menu can slide away while the next page loads. */}
            <HideBottomBarContext value={setIsBottomBarHidden}>
                <Suspense fallback={<LoadingSpinner />}><Outlet /></Suspense>
            </HideBottomBarContext>
            {/* Outside the pages, so that it stays in its place while one makes way for the next. */}
            {!hasOwnBottomBar && !isBottomBarHidden && (
                <MobileBottomNav value={getMobileSection(pathname)} isMenuActive={isDrawerOpen} onChange={handleMobileNavChange} />
            )}
            {mountDrawer && (
                <Suspense fallback={<LoadingSpinner label='Loading navigation' />}>
                    <NavigationDrawer open={isDrawerOpen} onClose={closeDrawer} />
                </Suspense>
            )}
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
