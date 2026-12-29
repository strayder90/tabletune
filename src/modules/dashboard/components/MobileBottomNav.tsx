import React, {memo, useMemo} from 'react';
import HomeIcon from '@mui/icons-material/Home';
import EventOutlinedIcon from '@mui/icons-material/EventOutlined';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
import MenuOutlinedIcon from '@mui/icons-material/MenuOutlined';

import BottomBar from '@modules/dashboard/components/BottomBar';
import type {MobileBottomNavProps, MobileSection, NavItemGate} from '@modules/dashboard/types';
import {crudReadGate, isNavGateSatisfied} from '@modules/dashboard/utils/navGating';
import {usePermissionGate} from '@/hooks/permissions.hooks';

/**
 * Per-section visibility for the bottom bar.
 *
 * The bar is the mobile counterpart of the drawer, so it mirrors the drawer's
 * gates: Overview is the dashboard capability, Events/Reservations are the
 * matching CRUD READ bits. `menu` is intentionally ungated — it only opens the
 * drawer, so hiding it would leave a user with no way to reach the rest of the
 * app (or to log out).
 */
const MOBILE_SECTION_GATES: Record<MobileSection, NavItemGate | undefined> = {
    overview: {kind: 'capability', capability: 'dashboard.view'},
    events: crudReadGate('events'),
    reservations: crudReadGate('reservations'),
    menu: undefined,
};

/** The order the bar renders in. */
const MOBILE_SECTION_ORDER: readonly MobileSection[] = ['overview', 'events', 'reservations', 'menu'];

const SECTION_ICON: Record<MobileSection, React.ReactNode> = {
    overview: <HomeIcon />,
    events: <EventOutlinedIcon />,
    reservations: <EventNoteOutlinedIcon />,
    menu: <MenuOutlinedIcon />,
};

const SECTION_LABEL: Record<MobileSection, string> = {
    overview: 'Overview',
    events: 'Events',
    reservations: 'Reservations',
    menu: 'Menu',
};

function MobileBottomNav({value, onChange, isMenuActive}: MobileBottomNavProps): React.JSX.Element {
    const permissions = usePermissionGate();

    const visibleSections = useMemo(
        () => MOBILE_SECTION_ORDER.filter((section) => isNavGateSatisfied(MOBILE_SECTION_GATES[section], permissions)),
        [permissions]
    );

    // When drawer is open, mark the Menu tab as selected (matches drawer toggle state)
    const effectiveValue = isMenuActive ? 'menu' : value;

    // A hidden tab is never replaced by another one: the highlight must match the page.
    const selectedValue = visibleSections.find((section) => section === effectiveValue) ?? null;

    return (
        <BottomBar
            items={visibleSections.map((section) => ({value: section, label: SECTION_LABEL[section], icon: SECTION_ICON[section]}))}
            value={selectedValue}
            onChange={onChange}
            isMenuOpen={Boolean(isMenuActive)}
        />
    );
}

export default memo(MobileBottomNav);
