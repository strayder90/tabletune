import {matchPath, useLocation, useNavigate} from 'react-router-dom';

import {useStableCallback} from '@/hooks/useStableCallback';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import type {MobileSection} from '@modules/dashboard/types';

const SECTION_ROUTES = {
    overview: '/dashboard',
    events: '/operations/events',
    reservations: '/operations/reservations',
};

/** The bar stays in reach below the event form, so a tap on the open tab must not throw away what was typed. */
const EVENT_FORM_PATHS = ['/operations/events/add', '/operations/events/:eventId/edit'];

/** What a tap on the bar at the bottom of a phone does. */
export function useMobileNavHandler() {
    const navigate = useNavigate();
    const {pathname} = useLocation();
    const {toggleDrawer, closeDrawer} = useDrawer();

    return useStableCallback((section: MobileSection) => {
        if (section === 'menu') {
            toggleDrawer();

            return;
        }

        closeDrawer();
        const openPaths = [SECTION_ROUTES[section], ...(section === 'events' ? EVENT_FORM_PATHS : [])];

        if (!openPaths.some((path) => matchPath(path, pathname))) navigate(SECTION_ROUTES[section]);
    });
}
