import {useCallback} from 'react';
import {useNavigate} from 'react-router-dom';

import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import type {MobileSection} from '@modules/dashboard/types';

const SECTION_ROUTES = {
    overview: '/dashboard',
    events: '/operations/events',
    reservations: '/operations/reservations',
};

interface MobileNavOptions {
    onSectionChange?: (section: MobileSection) => void;
    stayOnCurrent?: Exclude<MobileSection, 'menu'>;
    onToggleDrawer?: () => void;
}

export function useMobileNavHandler({onSectionChange, stayOnCurrent, onToggleDrawer}: MobileNavOptions = {}) {
    const navigate = useNavigate();
    const {toggleDrawer, closeDrawer} = useDrawer();

    return useCallback((section: MobileSection) => {
        if (section === 'menu') {
            (onToggleDrawer ?? toggleDrawer)();

            return;
        }

        closeDrawer();
        onSectionChange?.(section);

        if (section !== stayOnCurrent) {
            navigate(SECTION_ROUTES[section]);
        }
    }, [navigate, toggleDrawer, closeDrawer, onSectionChange, stayOnCurrent, onToggleDrawer]);
}
