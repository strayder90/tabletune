import React, {useMemo, useState} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {
    Box,
    Button,
    Chip,
    Divider,
    Drawer,
    IconButton,
    List,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    Stack,
    Typography,
} from '@mui/material';
import {
    BarChart as BarChartIcon,
    BookOnline as BookOnlineIcon,
    CalendarMonthOutlined,
    CloseRounded,
    Dashboard as DashboardIcon,
    Event as EventIcon,
    Home as HomeIcon,
    Layers as LayersIcon,
    LogoutRounded,
    People as PeopleIcon,
    Security as SecurityIcon,
    Settings as SettingsIcon,
    TableRestaurant as TableRestaurantIcon,
} from '@mui/icons-material';

import {DrawerFooterBox, DrawerHeaderBox, NavSectionTitle} from '@modules/dashboard/styles/NavigationDrawer.styles';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';
import {useDashboardView} from '@modules/dashboard/hooks/useDashboardView';
import {crudReadGate, isNavItemVisible} from '@modules/dashboard/utils/navGating';
import {formatOperationsDate, getGreeting} from '@modules/dashboard/utils/dashboardEvents';
import {useBuildInfo} from '@modules/app/hooks/useBuildInfo';
import ErrorDialog from '@modules/app/components/ErrorDialog';
import type {NavItem, NavSection, NavigationDrawerProps} from '@modules/dashboard/types';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {useReservationMode} from '@/hooks/useReservationMode';
import {MOBILE_NAV_LIFT, MOBILE_NAV_LIFT_FALLBACK} from '@utils/layout/constants';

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
            {label: 'Restaurant Schedule', path: '/operations/reservations/schedule', gate: crudReadGate('reservations')},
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

function getIconForNavItem(item: NavItem): React.JSX.Element {
    switch (item.path) {
        case '/venues':
            return <HomeIcon />;
        case '/floor-maps':
            return <LayersIcon />;
        case '/dashboard':
            return <DashboardIcon />;
        case '/operations/events':
            return <EventIcon />;
        case '/operations/tables':
            return <TableRestaurantIcon />;
        case '/operations/reservations':
            return <BookOnlineIcon />;
        case '/operations/reservations/schedule':
            return <CalendarMonthOutlined />;
        case '/admin/staff':
            return <PeopleIcon />;
        case '/admin/roles':
            return <SecurityIcon />;
        case '/admin/settings':
            return <SettingsIcon />;
        default:
            return <BarChartIcon />;
    }
}

function NavigationDrawer({open, onClose}: NavigationDrawerProps): React.JSX.Element {
    const location = useLocation();
    const navigate = useNavigate();
    const user = useAppSelector(selectUser);
    const {handleLogout, isLoggingOut} = useDashboardActions();
    const {setMobileSection} = useDashboardView();
    const now = useMemo(() => new Date(), []);
    const {info: buildInfo, error: buildError} = useBuildInfo();
    const [buildErrorDismissed, setBuildErrorDismissed] = useState(false);
    const permissions = usePermissionGate();
    const {canOpenSchedule} = useReservationMode();

    // Permission-filtered navigation. A section whose items are ALL filtered
    // out is dropped entirely — an orphaned section title with nothing under
    // it reads as a rendering bug.
    const visibleSections = useMemo(
        () => NAV_SECTIONS
            .map((section) => ({
                ...section,
                items: section.items.filter((item) =>
                    (item.path !== '/operations/reservations/schedule' || canOpenSchedule) && isNavItemVisible(item, permissions)),
            }))
            .filter((section) => section.items.length > 0),
        [permissions, canOpenSchedule]
    );

    const displayName = (user?.name?.trim() || user?.email?.split('@')[0] || 'Operator')
        .replace(/^(\w)/, (c) => c.toUpperCase());

    function isActivePath(path: string): boolean {
        if (path === '/dashboard') {
            return location.pathname === '/dashboard';
        }

        if (path === '/operations/reservations' && location.pathname.startsWith('/operations/reservations/schedule')) {
            return false;
        }

        return location.pathname.startsWith(path);
    }

    function handleNavClick(path: string): void {
        if (path === '/dashboard') {
            setMobileSection('overview');
        }

        navigate(path);
        onClose();
    }

    return (
        <>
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
                        width: {xs: '70%', sm: 320},
                        maxWidth: 360,
                        bgcolor: 'background.default',
                        // mobile bottom nav clearance: flat 64px bar + safe-area inset, min 80px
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
                    <Box>
                        <Typography variant='subtitle2' sx={{color: 'text.secondary'}}>
                            {getGreeting(now)}
                        </Typography>
                        <Typography variant='h6' sx={{color: 'text.primary', fontWeight: 700}}>
                            {displayName}
                        </Typography>
                        <Stack direction='column' spacing={1} sx={{alignItems: 'stretch', mt: 0}}>
                            <Chip
                                size='small'
                                label={formatOperationsDate(now)}
                                sx={{
                                    alignSelf: 'flex-start',
                                    color: 'text.secondary',
                                    backgroundColor: 'glassBackground',
                                    border: '1px solid',
                                    borderColor: 'glassBorder',
                                }}
                            />
                            <Button
                                variant='contained'
                                size='small'
                                startIcon={<LogoutRounded sx={{fontSize: {xs: '18px', sm: '16px'}}} />}
                                onClick={() => { void handleLogout(); }}
                                disabled={isLoggingOut}
                                sx={(theme) => ({
                                    px: {xs: 1.5, sm: 1.5},
                                    minHeight: {xs: 34, sm: 30},
                                    textTransform: 'none',
                                    fontWeight: 600,
                                    borderRadius: 1.5,
                                    width: '100%',
                                    background: theme.palette.gradientPrimary,
                                    boxShadow: theme.shadows[4],
                                    '&:hover': {
                                        background: theme.palette.gradientPrimary,
                                        boxShadow: theme.shadows[8],
                                    },
                                })}
                            >
                                {isLoggingOut ? 'Logging out...' : 'Log Out'}
                            </Button>
                        </Stack>
                    </Box>
                    <IconButton onClick={onClose} sx={{color: 'text.secondary'}}>
                        <CloseRounded />
                    </IconButton>
                </Stack>
            </DrawerHeaderBox>

            {/* Navigation sections — scrollable */}
            <Box sx={{flex: 1, overflowY: 'auto', px: 1}}>
                {visibleSections.map((section) => (
                <React.Fragment key={section.id}>
                    <Divider sx={{mx: 2, my: 1, color: 'text.disabled', border: '0.1px solid'}} />
                    <NavSectionTitle variant='caption'>
                        {section.title}
                    </NavSectionTitle>
                    <List disablePadding>
                        {section.items.map((item) => (
                            <ListItemButton
                                key={item.label}
                                selected={isActivePath(item.path)}
                                disabled={item.disabled}
                                onClick={() => {
                                    if (!item.disabled) {
                                        handleNavClick(item.path);
                                    }
                                }}
                                sx={{
                                    px: 2,
                                    py: 1,
                                    borderRadius: 1,
                                    mx: 1,
                                    opacity: item.disabled ? 0.5 : undefined,
                                }}
                            >
                                <ListItemIcon
                                    sx={{
                                        minWidth: 40,
                                        color: isActivePath(item.path) ? 'primary.main' : 'text.secondary',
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
                                                fontWeight: isActivePath(item.path) ? 600 : 400,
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
                </React.Fragment>
            ))}
            </Box>

            {/* Build info footer */}
            <DrawerFooterBox>
                <Typography
                    variant='caption'
                    sx={{color: 'text.disabled', display: 'block', fontWeight: 600, letterSpacing: '0.5px'}}
                >
                    TableTune
                </Typography>
                {buildInfo && (
                    <Stack direction='row' spacing={1} sx={{mt: 0.5}}>
                        <Typography variant='caption' sx={{color: 'text.disabled', fontSize: '0.65rem'}}>
                            Version: v{buildInfo.version}
                        </Typography>
                        <Typography variant='caption' sx={{color: 'text.disabled', fontSize: '0.65rem'}}>
                            {buildInfo.buildDate}
                        </Typography>
                    </Stack>
                )}
            </DrawerFooterBox>
        </Drawer>

        <ErrorDialog
            open={!!buildError && !buildErrorDismissed}
            message={buildError ?? 'Something went wrong while loading the app. Please try again later.'}
            onCancel={() => setBuildErrorDismissed(true)}
            onBackToPage={() => {
                setBuildErrorDismissed(true);
                navigate('/venues', {replace: true});
            }}
        />
        </>
    );
}

export default NavigationDrawer;
