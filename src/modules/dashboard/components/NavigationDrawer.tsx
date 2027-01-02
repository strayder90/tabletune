import React, {useMemo, useState} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {
    Box,
    Tooltip,
    useTheme,
    Chip,
    Collapse,
    Drawer,
    IconButton,
    List,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    Stack,
    Typography,
} from '@mui/material';
import ApartmentRounded from '@mui/icons-material/ApartmentRounded';
import BarChartIcon from '@mui/icons-material/BarChart';
import BookOnlineIcon from '@mui/icons-material/BookOnline';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import CloseRounded from '@mui/icons-material/CloseRounded';
import CreditCardOutlined from '@mui/icons-material/CreditCardOutlined';
import DashboardIcon from '@mui/icons-material/Dashboard';
import EventIcon from '@mui/icons-material/Event';
import ExpandLessRounded from '@mui/icons-material/ExpandLessRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import HomeIcon from '@mui/icons-material/Home';
import InboxOutlined from '@mui/icons-material/InboxOutlined';
import LayersIcon from '@mui/icons-material/Layers';
import LogoutRounded from '@mui/icons-material/LogoutRounded';
import PeopleIcon from '@mui/icons-material/People';
import SecurityIcon from '@mui/icons-material/Security';
import SettingsIcon from '@mui/icons-material/Settings';
import SupportAgentOutlined from '@mui/icons-material/SupportAgentOutlined';
import TableRestaurantIcon from '@mui/icons-material/TableRestaurant';
import LightModeRounded from '@mui/icons-material/LightModeRounded';
import DarkModeRounded from '@mui/icons-material/DarkModeRounded';

import DrawerPageLink from '@modules/dashboard/components/DrawerPageLink';
import LanguageSelect from '@modules/dashboard/components/LanguageSelect';
import TrialStatus from '@modules/dashboard/components/TrialStatus';
import {DrawerFooterBox, DrawerHeaderBox, DrawerSection, DrawerSectionHeader} from '@modules/dashboard/styles/NavigationDrawer.styles';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';
import {crudReadGate, isNavItemVisible} from '@modules/dashboard/utils/navGating';
import {formatOperationsDate, getGreeting} from '@modules/dashboard/utils/dashboardEvents';
import type {NavItem, NavSection, NavigationDrawerProps} from '@modules/dashboard/types';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {useReservationMode} from '@/hooks/useReservationMode';
import {MOBILE_NAV_LIFT, MOBILE_NAV_LIFT_FALLBACK} from '@utils/layout/constants';
import {ThemeModeContext} from '@utils/mui/themeMode';
import {isSuperAdmin} from '@utils/roleUtils';

const NAV_SECTIONS: NavSection[] = [
    {
        id: 'dashboard',
        title: 'Dashboard',
        items: [
            {label: 'Dashboard', path: '/dashboard', gate: {kind: 'capability', capability: 'dashboard.view'}},
            // Route parity: /venues requires the venues READ bit (venue-switch capability retired).
            {label: 'Venues', path: '/venues', gate: crudReadGate('venues')},
            {label: 'Floors', path: '/floor-maps', gate: crudReadGate('floors')},
        ],
    },
    {
        id: 'operations',
        title: 'Operations',
        items: [
            {label: 'Events', path: '/operations/events', gate: crudReadGate('events')},
            {label: 'Tables', path: '/operations/tables', gate: crudReadGate('tables')},
            {label: 'Reservations', path: '/operations/reservations', gate: crudReadGate('reservations')},
            {label: 'Scheduler', path: '/operations/schedule', gate: crudReadGate('schedule')},
        ],
    },
    {
        id: 'administration',
        title: 'Administration',
        items: [
            {label: 'Staff/Users', path: '/admin/staff', gate: crudReadGate('staff')},
            // Route parity: /admin/roles* is gated on `roles.manage` AND the
            // manager allow-list (the rules authorize role-doc writes by enum),
            // so the entry is shown only to the same audience — a staff-level
            // custom role holding the capability must not see a dead-end nav.
            {label: 'Roles & Permissions', path: '/admin/roles', gate: {kind: 'capability', capability: 'roles.manage', roles: ['manager']}},
            // Ungated hub: the Settings catalogue carries no data or action of
            // its own — per-card destinations are gated on the page (fail-closed),
            // so the entry belongs to every operator who can open the dashboard.
            {label: 'Settings', path: '/admin/settings'},
        ],
    },
    {
        id: 'analytics',
        title: 'Analytics / Reports',
        items: [
            // Route parity: /analytics is gated on the same capability the
            // route guard checks, so the drawer never advertises a dead end.
            {label: 'Analytics & Reports', path: '/analytics', gate: {kind: 'capability', capability: 'analytics.view'}},
        ],
    },
];

/** The admin of TableTune has no venue, so none of the pages above. */
const ADMIN_SECTIONS: NavSection[] = [
    {
        id: 'administration',
        title: 'Administration',
        items: [
            {label: 'Overview', path: '/administration/overview'},
            {label: 'Requests', path: '/administration/requests'},
            {label: 'Customers', path: '/administration/customers'},
            {label: 'Support', path: '/administration/support'},
        ],
    },
];

const PRICING_PATH = '/pricing';
const SUPPORT_PATH = '/support';

function getIconForNavItem(item: NavItem): React.JSX.Element {
    switch (item.path) {
        case '/venues':
            return <HomeIcon />;
        case '/floor-maps':
            return <LayersIcon />;
        case '/dashboard':
        case '/administration/overview':
            return <DashboardIcon />;
        case '/operations/events':
            return <EventIcon />;
        case '/operations/tables':
            return <TableRestaurantIcon />;
        case '/operations/reservations':
            return <BookOnlineIcon />;
        case '/operations/schedule':
            return <CalendarMonthOutlined />;
        case '/admin/staff':
            return <PeopleIcon />;
        case '/admin/roles':
            return <SecurityIcon />;
        case '/administration/requests':
            return <InboxOutlined />;
        case '/administration/customers':
            return <ApartmentRounded />;
        case '/administration/support':
            return <SupportAgentOutlined />;
        case '/admin/settings':
            return <SettingsIcon />;
        default:
            return <BarChartIcon />;
    }
}

function sectionIcon(id: string): React.JSX.Element {
    switch (id) {
        case 'dashboard': return <DashboardIcon />;
        case 'operations': return <EventIcon />;
        case 'administration': return <PeopleIcon />;
        default: return <BarChartIcon />;
    }
}

function isActiveNavPath(path: string, pathname: string): boolean {
    if (path === '/dashboard') return pathname === '/dashboard';

    return pathname === path || pathname.startsWith(path + '/');
}

/** Only the current page's section starts open; pages outside the menu fall back to the first one, Dashboard. */
function initialSection(sections: NavSection[], pathname: string): string {
    const current = sections.find(({items}) => items.some((item) => isActiveNavPath(item.path, pathname)));

    return (current ?? sections[0]).id;
}

function NavigationDrawer({open, onClose}: NavigationDrawerProps): React.JSX.Element {
    const location = useLocation();
    const navigate = useNavigate();
    const user = useAppSelector(selectUser);
    const {handleLogout, isLoggingOut} = useDashboardActions();
    const now = useMemo(() => new Date(), []);
    const [openSections, setOpenSections] = useState<string[]>([]);
    const [shownFor, setShownFor] = useState<string | null>(null);
    const permissions = usePermissionGate();
    const {canOpenSchedule} = useReservationMode();
    const isAdmin = permissions.isBypass && isSuperAdmin(permissions.userRole);
    const sections = isAdmin ? ADMIN_SECTIONS : NAV_SECTIONS;

    // Permission-filtered navigation. A section whose items are ALL filtered
    // out is dropped entirely — an orphaned section title with nothing under
    // it reads as a rendering bug.
    const visibleSections = useMemo(
        () => sections
            .map((section) => ({
                ...section,
                items: section.items.filter((item) =>
                    (item.path !== '/operations/schedule' || canOpenSchedule) && isNavItemVisible(item, permissions)),
            }))
            .filter((section) => section.items.length > 0),
        [sections, permissions, canOpenSchedule]
    );

    const displayName = (user?.name?.trim() || user?.email?.split('@')[0] || 'Operator')
        .replace(/^(\w)/, (c) => c.toUpperCase());

    // Reset while rendering, not in an effect, so the drawer slides in with the right section already open.
    const openedOn = open ? location.pathname : null;

    if (openedOn !== shownFor) {
        setShownFor(openedOn);

        if (openedOn !== null) {
            setOpenSections([initialSection(sections, openedOn)]);
        }
    }

    const light = useTheme().palette.mode === 'light';
    const toggleMode = React.useContext(ThemeModeContext);
    const switchLabel = light ? 'Switch to dark mode' : 'Switch to light mode';

    function handleNavClick(path: string): void {
        navigate(path);
        onClose();
    }

    return (
        <Drawer
            anchor='right'
            variant='temporary'
            open={open}
            onClose={onClose}
            sx={[
                // Mobile bottom nav clearance fallback for legacy Safari (<11.2,
                // no env()/max()) — later declarations win where valid
                {'& .MuiDrawer-paper': {paddingBottom: {xs: MOBILE_NAV_LIFT_FALLBACK, sm: 0}}},
                {
                    '& .MuiBackdrop-root': {
                        backgroundColor: 'rgba(0, 0, 0, 0.5)',
                    },
                    '& .MuiDrawer-paper': {
                        width: {xs: 'min(90vw, 360px)', sm: 350},
                        maxWidth: 380,
                        bgcolor: light ? 'background.paper' : 'background.default',
                        backgroundImage: light ? 'none' : 'linear-gradient(160deg, #242B3B 0%, #171D29 55%, #151A25 100%)',
                        borderLeft: '1px solid', borderColor: 'borderPrimary',
                        // mobile bottom nav clearance: 76px strip + safe-area inset, min 92px
                        paddingBottom: {xs: MOBILE_NAV_LIFT, sm: 0},
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                    },
                },
            ]}
        >
            {/* Header area */}
            <DrawerHeaderBox>
                <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'flex-start'}}>
                    <Box sx={{minWidth: 0}}>
                        <Typography variant='subtitle2' sx={{color: 'text.secondary'}}>
                            {getGreeting(now)}
                        </Typography>
                        <Typography variant='h5' sx={{color: 'text.primary', fontWeight: 700, overflowWrap: 'anywhere', mb: 0.75}}>
                            {displayName}
                        </Typography>
                            <Chip
                                size='small'
                                icon={<CalendarMonthOutlined />}
                                label={formatOperationsDate(now)}
                                sx={{
                                    color: 'text.secondary',
                                    backgroundColor: 'glassBackground',
                                    border: '1px solid',
                                    borderColor: 'glassBorder',
                                }}
                            />
                    </Box>
                    <IconButton aria-label='Close menu' onClick={onClose} sx={{color: 'text.secondary', bgcolor: 'action.hover'}}>
                        <CloseRounded />
                    </IconButton>
                </Stack>
            </DrawerHeaderBox>

            {/* Navigation sections — scrollable */}
            <Box sx={{flex: 1, minHeight: 0, overflowY: 'auto', px: 2, pb: 2, display: 'flex', flexDirection: 'column', gap: 1.5}}>
                {visibleSections.map((section) => (
                <DrawerSection key={section.id}>
                    <DrawerSectionHeader aria-label={`Toggle ${section.title} section`} aria-expanded={openSections.includes(section.id)}
                        onClick={() => setOpenSections((open) => open.includes(section.id) ? open.filter((id) => id !== section.id) : [...open, section.id])}>
                        <Box sx={{display: 'flex', color: section.id === 'dashboard' ? 'primary.light' : 'text.secondary'}}>{sectionIcon(section.id)}</Box>
                        {section.title}
                        <Box sx={{display: 'flex', ml: 'auto', color: 'text.secondary'}}>
                            {openSections.includes(section.id) ? <ExpandLessRounded /> : <ExpandMoreRounded />}
                        </Box>
                    </DrawerSectionHeader>
                    <Collapse in={openSections.includes(section.id)} timeout={200} unmountOnExit>
                    <List disablePadding sx={{borderTop: '1px solid', borderColor: 'borderPrimary', px: 0.75, py: 0.75}}>
                        {section.items.map((item) => (
                            <ListItemButton
                                key={item.label}
                                selected={isActiveNavPath(item.path, location.pathname)}
                                aria-current={isActiveNavPath(item.path, location.pathname) ? 'page' : undefined}
                                data-testid={`${item.path.split('/').at(-1)}-nav-link`}
                                disabled={item.disabled}
                                onClick={() => {
                                    if (!item.disabled) {
                                        handleNavClick(item.path);
                                    }
                                }}
                                sx={{
                                    px: 1.5, py: 0.9, borderRadius: 1.25, position: 'relative',
                                    '&.Mui-selected': {
                                        background: light ? '#E6EDFF' : 'linear-gradient(110deg, rgba(65,99,235,0.65), rgba(108,76,205,0.5))',
                                        '&:hover': {background: light ? '#DAE5FF' : 'linear-gradient(110deg, rgba(65,99,235,0.75), rgba(108,76,205,0.6))'},
                                        '&::before': {content: '""', position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: 'primary.main'},
                                    },
                                    opacity: item.disabled ? 0.5 : undefined,
                                }}
                            >
                                <ListItemIcon
                                    sx={{
                                        minWidth: 36,
                                        color: isActiveNavPath(item.path, location.pathname) ? 'primary.light' : 'text.secondary',
                                    }}
                                >
                                    {getIconForNavItem(item)}
                                </ListItemIcon>
                                <ListItemText
                                    primary={item.label}
                                    slotProps={{
                                        primary: {
                                            sx: {
                                                fontSize: '0.875rem',
                                                fontWeight: isActiveNavPath(item.path, location.pathname) ? 650 : 400,
                                            },
                                        },
                                    }}
                                />
                                {item.badge ? (
                                    <Chip size='small' label={item.badge} sx={{ml: 1}} />
                                ) : null}
                            </ListItemButton>
                        ))}
                    </List>
                    </Collapse>
                </DrawerSection>
            ))}
                {permissions.isMainOwner && (
                    <DrawerPageLink label='Pricing' Icon={CreditCardOutlined} isOpen={isActiveNavPath(PRICING_PATH, location.pathname)} onClick={() => handleNavClick(PRICING_PATH)} />
                )}
                {!isAdmin && (
                    <DrawerPageLink label='Contact Support' Icon={SupportAgentOutlined} isOpen={isActiveNavPath(SUPPORT_PATH, location.pathname)} onClick={() => handleNavClick(SUPPORT_PATH)} />
                )}
            </Box>

            <DrawerFooterBox>
                <TrialStatus />
                <Box sx={{display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', justifyItems: 'start'}}>
                    <LanguageSelect key={user?.uid} userId={user?.uid} />
                    <Tooltip title={switchLabel}>
                        <IconButton aria-label={switchLabel} onClick={toggleMode}
                            sx={{width: 44, height: 44, borderRadius: '12px', bgcolor: 'glassBackground',
                                color: light ? 'primary.dark' : 'beige.main', '&:hover': {bgcolor: 'action.selected'}}}>
                            {light ? <DarkModeRounded /> : <LightModeRounded />}
                        </IconButton>
                    </Tooltip>
                    <Tooltip title={isLoggingOut ? '' : 'Log Out'}>
                        <IconButton aria-label={isLoggingOut ? 'Logging out...' : 'Log Out'} disabled={isLoggingOut}
                            onClick={() => {void handleLogout();}}
                            sx={({palette}) => ({justifySelf: 'end', width: 44, height: 44, borderRadius: '12px',
                                color: 'common.white', background: palette.gradientPrimary,
                                '&:hover': {boxShadow: 3}, '&.Mui-disabled': {opacity: 0.55}})}>
                            <LogoutRounded fontSize='small' />
                        </IconButton>
                    </Tooltip>
                </Box>
            </DrawerFooterBox>
        </Drawer>
    );
}

export default NavigationDrawer;
