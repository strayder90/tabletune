import React, {useEffect, useMemo, useState} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {
    Box,
    Button,
    Chip,
    Collapse,
    Drawer,
    FormControl,
    IconButton,
    InputLabel,
    List,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    MenuItem,
    Select,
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
    ExpandLessRounded,
    ExpandMoreRounded,
    Home as HomeIcon,
    Layers as LayersIcon,
    LanguageRounded,
    LogoutRounded,
    People as PeopleIcon,
    Security as SecurityIcon,
    Settings as SettingsIcon,
    TableRestaurant as TableRestaurantIcon,
} from '@mui/icons-material';

import {DrawerFooterBox, DrawerHeaderBox, DrawerSection, DrawerSectionHeader} from '@modules/dashboard/styles/NavigationDrawer.styles';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';
import {useDashboardView} from '@modules/dashboard/hooks/useDashboardView';
import {crudReadGate, isNavItemVisible} from '@modules/dashboard/utils/navGating';
import {LANGUAGE_OPTIONS, readLanguagePreference, saveLanguagePreference, type LanguagePreference} from '@modules/dashboard/utils/languagePreference';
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

    if (path === '/operations/reservations' && pathname.startsWith('/operations/reservations/schedule')) return false;

    return pathname === path || pathname.startsWith(path + '/');
}

/** Only the current page's section starts open; pages outside the menu fall back to Dashboard. */
function initialExpandedSections(pathname: string): Record<string, boolean> {
    const current = NAV_SECTIONS.find(({items}) => items.some((item) => isActiveNavPath(item.path, pathname)));

    return {[current?.id ?? 'dashboard']: true};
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
    const [expanded, setExpanded] = useState<Record<string, boolean>>({});
    const [shownFor, setShownFor] = useState<string | null>(null);
    const [languageExpanded, setLanguageExpanded] = useState(false);
    const [language, setLanguage] = useState<LanguagePreference>(() => readLanguagePreference(user?.uid));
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

    // Reset while rendering, not in an effect, so the drawer slides in with the right section already open.
    const openedOn = open ? location.pathname : null;

    if (openedOn !== shownFor) {
        setShownFor(openedOn);

        if (openedOn !== null) {
            setExpanded(initialExpandedSections(openedOn));
            setLanguageExpanded(false);
        }
    }

    useEffect(() => {
        setLanguage(readLanguagePreference(user?.uid));
    }, [user?.uid]);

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
                        width: {xs: 'min(90vw, 360px)', sm: 350},
                        maxWidth: 380,
                        bgcolor: 'background.default',
                        backgroundImage: 'linear-gradient(160deg, #242B3B 0%, #171D29 55%, #151A25 100%)',
                        borderLeft: '1px solid', borderColor: 'borderPrimary',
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
                    <DrawerSectionHeader aria-label={`Toggle ${section.title} section`} aria-expanded={!!expanded[section.id]}
                        onClick={() => setExpanded((previous) => ({...previous, [section.id]: !previous[section.id]}))}>
                        <Box sx={{display: 'flex', color: section.id === 'dashboard' ? 'primary.light' : 'text.secondary'}}>{sectionIcon(section.id)}</Box>
                        {section.title}
                        <Box sx={{display: 'flex', ml: 'auto', color: 'text.secondary'}}>
                            {expanded[section.id] ? <ExpandLessRounded /> : <ExpandMoreRounded />}
                        </Box>
                    </DrawerSectionHeader>
                    <Collapse in={!!expanded[section.id]} timeout={200} unmountOnExit>
                    <List disablePadding sx={{borderTop: '1px solid', borderColor: 'borderPrimary', px: 0.75, py: 0.75}}>
                        {section.items.map((item) => (
                            <ListItemButton
                                key={item.label}
                                selected={isActiveNavPath(item.path, location.pathname)}
                                aria-current={isActiveNavPath(item.path, location.pathname) ? 'page' : undefined}
                                disabled={item.disabled}
                                onClick={() => {
                                    if (!item.disabled) {
                                        handleNavClick(item.path);
                                    }
                                }}
                                sx={{
                                    px: 1.5, py: 0.9, borderRadius: 1.25, position: 'relative',
                                    '&.Mui-selected': {
                                        background: 'linear-gradient(110deg, rgba(65,99,235,0.65), rgba(108,76,205,0.5))',
                                        '&:hover': {background: 'linear-gradient(110deg, rgba(65,99,235,0.75), rgba(108,76,205,0.6))'},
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
                <DrawerSection>
                    <DrawerSectionHeader aria-label='Toggle Language section' aria-expanded={languageExpanded}
                        onClick={() => setLanguageExpanded((previous) => !previous)}>
                        <Box sx={{display: 'flex', color: 'text.secondary'}}><LanguageRounded /></Box>
                        Language
                        <Box sx={{display: 'flex', ml: 'auto', color: 'text.secondary'}}>
                            {languageExpanded ? <ExpandLessRounded /> : <ExpandMoreRounded />}
                        </Box>
                    </DrawerSectionHeader>
                    <Collapse in={languageExpanded} timeout={200} unmountOnExit>
                        <Box sx={{borderTop: '1px solid', borderColor: 'borderPrimary', p: 1.5}}>
                            <FormControl fullWidth size='small'>
                                <InputLabel id='drawer-language-label'>Language</InputLabel>
                                <Select labelId='drawer-language-label' label='Language' value={language}
                                    onChange={(event) => {
                                        const selected = LANGUAGE_OPTIONS.find(({value}) => value === event.target.value)?.value;

                                        if (selected) {
                                            setLanguage(selected);
                                            saveLanguagePreference(user?.uid, selected);
                                        }
                                    }}>
                                    {LANGUAGE_OPTIONS.map(({value, label}) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
                                </Select>
                            </FormControl>
                            <Typography variant='caption' sx={{display: 'block', color: 'text.secondary', mt: 1}}>
                                Saved on this device. Translations will be available later.
                            </Typography>
                        </Box>
                    </Collapse>
                </DrawerSection>
            </Box>

            {/* Build info footer */}
            <DrawerFooterBox>
                <Stack direction='row' sx={{alignItems: 'center', justifyContent: 'space-between', gap: 1}}>
                <Box sx={{minWidth: 0}}>
                <Typography
                    variant='caption'
                    sx={{color: 'text.disabled', display: 'block', fontWeight: 600, letterSpacing: '0.5px'}}
                >
                    TableTune
                </Typography>
                {buildInfo && (
                    <Stack direction='column' sx={{mt: 0.5}}>
                        <Typography variant='caption' sx={{color: 'text.disabled', fontSize: '0.65rem'}}>
                            Version: v{buildInfo.version}
                        </Typography>
                        <Typography variant='caption' sx={{color: 'text.disabled', fontSize: '0.65rem'}}>
                            {buildInfo.buildDate}
                        </Typography>
                    </Stack>
                )}
                </Box>
                <Button variant='contained' size='small' startIcon={<LogoutRounded />}
                    onClick={() => {void handleLogout();}} disabled={isLoggingOut}
                    sx={(theme) => ({textTransform: 'none', whiteSpace: 'nowrap', fontWeight: 600, borderRadius: 1.5,
                        background: theme.palette.gradientPrimary, '&:hover': {background: theme.palette.gradientPrimary, boxShadow: theme.shadows[6]}})}>
                    {isLoggingOut ? 'Logging out...' : 'Log Out'}
                </Button>
                </Stack>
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
