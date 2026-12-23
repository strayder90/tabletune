import React, {useMemo} from 'react';
import {BottomNavigation, BottomNavigationAction, Paper} from '@mui/material';
import HomeIcon from '@mui/icons-material/Home';
import ContentPasteSearchOutlinedIcon from '@mui/icons-material/ContentPasteSearchOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import MenuOutlinedIcon from '@mui/icons-material/MenuOutlined';

import type {MobileBottomNavProps, MobileSection, NavItemGate} from '@modules/dashboard/types';
import {crudReadGate, isNavGateSatisfied} from '@modules/dashboard/utils/navGating';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {MOBILE_NAV_HEIGHT} from '@utils/layout/constants';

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

/** The order the bar renders in — also the fallback order for `value`. */
const MOBILE_SECTION_ORDER: readonly MobileSection[] = ['overview', 'events', 'reservations', 'menu'];

const SECTION_ICON: Record<MobileSection, React.ReactNode> = {
    overview: <HomeIcon />,
    events: <ContentPasteSearchOutlinedIcon />,
    reservations: <CalendarMonthOutlinedIcon />,
    menu: <MenuOutlinedIcon />,
};

const SECTION_LABEL: Record<MobileSection, string> = {
    overview: 'Overview',
    events: 'Events',
    reservations: 'Reservations',
    menu: 'Menu',
};

const selectedActionSx = {
    '&.Mui-selected': {
        color: 'beige.main',
    },
} as const;

function MobileBottomNav({value, onChange, isMenuActive}: MobileBottomNavProps): React.JSX.Element {
    const permissions = usePermissionGate();

    const visibleSections = useMemo(
        () => MOBILE_SECTION_ORDER.filter((section) => isNavGateSatisfied(MOBILE_SECTION_GATES[section], permissions)),
        [permissions]
    );

    // When drawer is open, mark the Menu tab as selected (matches drawer toggle state)
    const effectiveValue = isMenuActive ? 'menu' : value;

    // The caller's `value` may name a section the current role cannot see (the
    // page is reachable by deep link, or the role changed mid-session). MUI
    // BottomNavigation would then render nothing selected — fall back to the
    // first remaining action. `menu` is ungated, so the bar is never empty.
    const safeValue = effectiveValue === null ? null : visibleSections.includes(effectiveValue)
        ? effectiveValue
        : (visibleSections[0] ?? 'menu');

    return (
        <Paper
            elevation={8}
            sx={{
                position: 'fixed',
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: 1400,
                display: {xs: 'block', sm: 'none'},
                // No external padding — the bar sits flush at the screen bottom (the iOS home
                // indicator zone is covered by the bar's own background, not a gray band under it)
                borderRadius: 0,
            }}
        >
            <BottomNavigation
                value={safeValue}
                onChange={(_event, newValue: MobileSection) => onChange(newValue)}
                showLabels
                sx={{
                    // Geometry: 64px border-box bar (overrides MUI default 56px) + 14px inner
                    // bottom padding → 50px content box. Icons/labels center ~25px from the top,
                    // giving comfortable air above the icons while the bar's own dark bg covers
                    // the iOS home-indicator inset (no gray band under the bar).
                    height: MOBILE_NAV_HEIGHT,
                    paddingBottom: '14px',
                    // Keep label size identical for selected and unselected states
                    '& .MuiBottomNavigationAction-label': {
                        fontSize: '0.7rem',
                        transition: 'none',
                    },
                    '& .MuiBottomNavigationAction-root.Mui-selected .MuiBottomNavigationAction-label': {
                        fontSize: '0.7rem',
                    },
                }}
            >
                {visibleSections.map((section) => (
                    <BottomNavigationAction
                        key={section}
                        value={section}
                        icon={SECTION_ICON[section]}
                        label={SECTION_LABEL[section]}
                        sx={selectedActionSx}
                    />
                ))}
            </BottomNavigation>
        </Paper>
    );
}

export default MobileBottomNav;
