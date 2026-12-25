import React, {useMemo} from 'react';
import {BottomNavigation, BottomNavigationAction, Paper} from '@mui/material';
import {alpha} from '@mui/material/styles';
import type {SxProps, Theme} from '@mui/material/styles';
import HomeIcon from '@mui/icons-material/Home';
import EventOutlinedIcon from '@mui/icons-material/EventOutlined';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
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

const actionSx: SxProps<Theme> = {
    position: 'relative',
    minWidth: 0,
    color: 'text.secondary',
    '& .MuiSvgIcon-root': {fontSize: 22},
    // Same label size for both states, so nothing shifts on selection.
    '& .MuiBottomNavigationAction-label, & .MuiBottomNavigationAction-label.Mui-selected': {
        fontSize: '0.7rem',
        transition: 'none',
    },
    '& + &::before': {
        content: '""', position: 'absolute', left: 0, top: '26%', bottom: '26%', width: '1px', bgcolor: 'borderPrimary',
    },
    '&.Mui-selected': {color: 'beige.main'},
    '&.Mui-selected::after': {
        content: '""', position: 'absolute', left: '14%', right: '14%', bottom: 0, height: 3,
        borderRadius: '3px 3px 0 0', background: ({palette}: Theme) => palette.gradientGold,
    },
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
        <Paper
            elevation={0}
            sx={{
                position: 'fixed',
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: 1400,
                display: {xs: 'block', sm: 'none'},
                // Pages reserve exactly this height; the panel floats inside it, and the page shows around it.
                height: MOBILE_NAV_HEIGHT,
                background: 'none',
                pointerEvents: 'none',
            }}
        >
            <BottomNavigation
                value={selectedValue}
                onChange={(_event, newValue: MobileSection) => onChange(newValue)}
                showLabels
                sx={({palette}) => ({
                    height: 56,
                    mx: 1.5,
                    overflow: 'hidden',
                    pointerEvents: 'auto',
                    borderRadius: '20px',
                    border: `1px solid ${palette.borderPrimary}`,
                    background: `linear-gradient(180deg, ${alpha(palette.backgroundSurfaceLight, 0.8)}, ${alpha(palette.backgroundSurface, 0.8)})`,
                    // Text scrolling behind the bar must not disturb its labels.
                    backdropFilter: 'blur(12px)',
                })}
            >
                {visibleSections.map((section) => (
                    <BottomNavigationAction
                        key={section}
                        value={section}
                        icon={SECTION_ICON[section]}
                        label={SECTION_LABEL[section]}
                        sx={actionSx}
                    />
                ))}
            </BottomNavigation>
        </Paper>
    );
}

export default MobileBottomNav;
