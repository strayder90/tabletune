import React, {useEffect, useMemo, useReducer} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {AlertTitle, Box, IconButton, Stack, Tooltip, Typography} from '@mui/material';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';

import AppBanner from '@modules/app/components/AppBanner';
import BannerLinkButton from '@modules/app/components/BannerLinkButton';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import OperationsTabs from '@modules/app/components/OperationsTabs';
import VenueTimeNotice from '@modules/app/components/VenueTimeNotice';
import {useReservationsByEvent} from '@/hooks/reservations.hooks';
import DashboardHeader from '@modules/dashboard/components/DashboardHeader';
import DashboardStatCard from '@modules/dashboard/components/DashboardStatCard';
import RestaurantDashboard from '@modules/dashboard/components/RestaurantDashboard';
import EventFloorPreview from '@modules/dashboard/components/EventFloorPreview';
import LiveOperationsFeedHeader from '@modules/dashboard/components/LiveOperationsFeedHeader';
import LiveStatusCard from '@modules/dashboard/components/LiveStatusCard';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import RecentActivityCard from '@modules/dashboard/components/RecentActivityCard';
import TrialEndingNotice from '@modules/dashboard/components/TrialEndingNotice';
import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';
import {useDashboardOverview} from '@modules/dashboard/hooks/useDashboardOverview';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {formatOperationsDate, getGreeting, getTodaysDayName} from '@modules/dashboard/utils/dashboardEvents';
import {computeLiveStatusRows, DASHBOARD_TICK_MS} from '@modules/dashboard/utils/dashboardOverview';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {formatDateMedium} from '@/utils/date-utils';
import {PermissionAction} from '@/utils/permission';
import {DashboardRoot} from '@modules/dashboard/styles/Dashboard.styles';

/** Columns shared by the heading row and the cards, so a heading lines up with the card below it. */
const DASHBOARD_COLUMNS_SX = {
    display: 'grid',
    gridTemplateColumns: {xs: '1fr', lg: 'minmax(0, 2fr) minmax(0, 1fr)'},
    gap: 2,
    alignItems: 'start',
} as const;

function Dashboard(): React.JSX.Element {
    const navigate = useNavigate();
    const user = useAppSelector(selectUser);
    const {handleLogout, handleOpenEventFloor, isLoggingOut, logoutError} = useDashboardActions();
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const {can, hasCapability} = usePermissionGate();
    const {
        venueId,
        dayToDayBusiness,
        mode,
        operations,
        activeEvent,
        metrics,
        feedItems,
        floorMap,
        tables,
        statusMap,
        bookings,
        guests,
        isLoading,
        isError,
    } = useDashboardOverview();

    const hasActiveEvent = activeEvent !== null;
    const showRestaurant = !hasActiveEvent && Boolean(venueId) && dayToDayBusiness;
    // The tabs stay while the other half loads, so their highlight can slide across.
    const showsHeaderRow = !isLoading || operations.showTabs;
    const now = useMemo(() => new Date(), []);
    const todaysDayName = useMemo(() => getTodaysDayName(now), [now]);

    // Capability-gated section: the recent-activity feed is a cross-operator
    // view of reservation state, so it follows `activityLogs.view` rather than
    // any CRUD bit.
    const canViewActivityLogs = hasCapability('activityLogs.view');

    // The floor preview is the selected venue's read-only floor map — gated
    // independently so a role can see the feed without the map (or vice versa).
    const canViewFloorPreview = hasCapability('floorPreview.view');
    const canViewReservations = can('reservations', PermissionAction.READ) || can('schedule', PermissionAction.READ);

    // Same query key as the overview chain's reservation query — TanStack
    // dedupes, so this adds no network traffic; the overview result does not
    // expose raw reservations, so the card subscribes here instead.
    const {data: reservationsData} = useReservationsByEvent(activeEvent?.id, activeEvent?.organizationId);
    const liveStatusRows = useMemo(
        () => computeLiveStatusRows(activeEvent, tables, statusMap, reservationsData ?? [],
            floorMap?.canvasWidth ?? 0, floorMap?.canvasHeight ?? 0, floorMap?.secondLevel),
        [activeEvent, tables, statusMap, reservationsData, floorMap]
    );

    // Re-render every 30s so the relative times in the feed stay right while nothing else changes.
    const [, forceTick] = useReducer((x: number) => x + 1, 0);

    useEffect(() => {
        if (!hasActiveEvent) return;

        const id = setInterval(forceTick, DASHBOARD_TICK_MS);

        return () => clearInterval(id);
    }, [hasActiveEvent]);

    const displayName = (user?.name?.trim() || user?.email?.split('@')[0] || 'Operator')
        .replace(/^(\w)/, (c) => c.toUpperCase());

    return (
        <DashboardRoot>
            <Stack spacing={3} sx={{maxWidth: 1200, mx: 'auto'}}>
                {/* Sticky header — hidden on mobile */}
                <Box
                    data-testid='dashboard-sticky-header'
                    sx={[
                        {
                            position: 'sticky',
                            top: {xs: 8, md: 12},
                            zIndex: 30,
                            display: {xs: 'none', sm: 'block'},
                        },
                        {top: {sm: 'calc(8px + env(safe-area-inset-top))', md: 12}},
                    ]}
                >
                    <DashboardHeader
                        welcomeMessage={getGreeting(now)}
                        userName={displayName}
                        dateLabel={formatOperationsDate(now)}
                        onLogout={handleLogout}
                        isLoggingOut={isLoggingOut}
                    />
                </Box>

                {/* Overview section — always visible (events/reservations have dedicated pages) */}
                <Stack spacing={2.5}>
                    <TrialEndingNotice />
                    {showsHeaderRow ? (
                        <Box data-testid='dashboard-header-row' sx={DASHBOARD_COLUMNS_SX}>
                            {/* Only an event has a second column here, for the feed heading. */}
                            <Stack spacing={2.5} sx={{minWidth: 0, gridColumn: hasActiveEvent ? undefined : '1 / -1'}}>
                                {/* Without an event there are no tabs, and the calendar stands beside the title instead. */}
                                <Stack direction={operations.showTabs ? 'column' : 'row'} spacing={2.5}>
                                    <Stack spacing={0.2} sx={{minWidth: 0}}>
                                        <Typography variant='h5' sx={{color: 'text.primary', fontWeight: 700}}>
                                            {'Overview'}
                                        </Typography>

                                        {hasActiveEvent ? (
                                            <Stack direction='row' spacing={1} sx={{alignItems: 'center', minWidth: 0}}>
                                                <EventOutlined sx={{fontSize: 18, color: 'text.disabled', flexShrink: 0}} />
                                                <Typography variant='subtitle1' sx={{color: 'text.primary', fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere'}}>
                                                    {activeEvent?.name}
                                                </Typography>
                                                <Typography variant='body2' sx={{color: 'text.secondary', whiteSpace: 'nowrap', flexShrink: 0}}>
                                                    {formatDateMedium(activeEvent?.startDate)}
                                                </Typography>
                                            </Stack>
                                        ) : null}

                                        {(!hasActiveEvent || mode.isEventLive) && (
                                            <Stack direction='row' spacing={1} sx={{alignItems: 'center', minWidth: 0}}>
                                                <CalendarMonthOutlined sx={{fontSize: 15, color: 'text.disabled', flexShrink: 0}} />
                                                <Typography variant='body2' sx={{color: 'text.secondary'}}>
                                                    {`${todaysDayName} — Today's operations`}
                                                </Typography>
                                            </Stack>
                                        )}
                                    </Stack>

                                    <Stack direction='row' spacing={1} useFlexGap sx={{alignItems: 'center', flexGrow: 1}}>
                                        <OperationsTabs mode={mode} operations={operations} todayOnly />
                                        {showRestaurant && can('schedule', PermissionAction.READ) && (
                                            <Tooltip title='Open schedule' placement='top-end' arrow describeChild slotProps={{tooltip: {sx: {fontSize: '0.8rem'}}}}>
                                                {/* The icon itself ends level with what it stands beside, near the card below. On phones it is centred on the tabs. */}
                                                <IconButton component={Link} to='/operations/schedule' aria-label='Open schedule'
                                                    sx={{color: 'common.white', width: 44, height: 44, flexShrink: 0, ml: 'auto',
                                                        ...(operations.showTabs
                                                            ? {alignSelf: {sm: 'flex-end'}, mb: {sm: '-10px'}}
                                                            : {alignSelf: 'flex-end', mb: '-10px'})}}>
                                                    <CalendarMonthOutlined />
                                                </IconButton>
                                            </Tooltip>
                                        )}
                                    </Stack>
                                </Stack>
                                <VenueTimeNotice withLink />
                            </Stack>

                            {hasActiveEvent ? (
                                <Box
                                    data-testid='dashboard-feed-header-desktop'
                                    // Takes the column of LIVE STATUS below it, so the heading is centred right above that card.
                                    sx={{display: {xs: 'none', lg: 'block'}, minWidth: 0, alignSelf: 'end'}}
                                >
                                    <LiveOperationsFeedHeader
                                        title={'Live Operations Feed'}
                                        description={'Real-time event operations and recent activity.'}
                                    />
                                </Box>
                            ) : null}
                        </Box>
                    ) : null}

                    {isLoading ? (
                        <LoadingSpinner />
                    ) : (
                        <>
                            {!hasActiveEvent && !showRestaurant ? (
                                <AppBanner severity='info' action={<BannerLinkButton to='/operations/events' resource='events'>Events</BannerLinkButton>}>
                                    <AlertTitle>No upcoming event</AlertTitle>
                                    Add an event or confirm a draft to see its operations here.
                                </AppBanner>
                            ) : null}

                            {isError ? (
                                <AppBanner
                                    severity='error'
                                >
                                    Failed to load dashboard data.
                                </AppBanner>
                            ) : null}

                            {logoutError ? (
                                <AppBanner
                                    severity='error'
                                >
                                    {logoutError}
                                </AppBanner>
                            ) : null}

                            {hasActiveEvent ? (
                                <Box
                                    data-testid='dashboard-active-grid'
                                    sx={{...DASHBOARD_COLUMNS_SX, gap: {xs: 3, lg: 2}}}
                                >
                                    <Stack
                                        data-testid='dashboard-metrics-grid'
                                        sx={{
                                            display: 'grid',
                                            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                                            gap: 2,
                                            minWidth: 0,
                                            alignSelf: 'stretch',
                                        }}
                                    >
                                        {metrics.map((metric) => (
                                            <DashboardStatCard key={metric.id} metric={metric}/>
                                        ))}
                                    </Stack>

                                    {/* Below lg the cards stack in DOM order, so the floor comes before the feed. At lg+
                                        `order` puts the floor and the recent activity after LIVE STATUS, which stays at r1c2:
                                        · both sections visible → floor r2c1, feed auto-places r2c2.
                                        · feed hidden → floor spans BOTH columns (no orphan cell).
                                        · floor hidden → feed spans BOTH columns.
                                        · both hidden → nothing extra to place.
                                        The floor wrapper is rendered only for roles carrying
                                        `floorPreview.view`; the gate is fail-closed while the role
                                        resolves, which merely skips the section. */}
                                    {canViewFloorPreview ? (
                                        <Box
                                            data-testid='dashboard-floor-preview'
                                            // Column 1 when the feed shares the row; the whole row when it does not.
                                            // Auto-placement (row-major sparse) puts the next rendered child (the
                                            // feed) at r2c2 in the both-visible case.
                                            sx={{order: {lg: 1}, gridColumn: canViewActivityLogs ? '1' : '1 / -1', minWidth: 0}}
                                        >
                                            <EventFloorPreview
                                                floorMap={floorMap}
                                                tables={tables}
                                                statusMap={statusMap}
                                                bookings={bookings}
                                                guests={canViewReservations ? guests : undefined}
                                                onOpenFloor={(level) => {
                                                    if (activeEvent) {
                                                        if (level === 2) handleOpenEventFloor(activeEvent.id, activeEvent.floorMapSnapshotId, level);
                                                        else handleOpenEventFloor(activeEvent.id, activeEvent.floorMapSnapshotId);
                                                    }
                                                }}
                                            />
                                        </Box>
                                    ) : null}

                                    {/* Feed heading below lg, right above LIVE STATUS. At lg+ it takes no grid cell and
                                        the copy in the header row is shown instead. */}
                                    <Box data-testid='dashboard-feed-header-mobile' sx={{display: {xs: 'block', lg: 'none'}, minWidth: 0}}>
                                        <LiveOperationsFeedHeader
                                            title={'Live Operations Feed'}
                                            description={'Real-time event operations and recent activity.'}
                                        />
                                    </Box>

                                    <Box data-testid='dashboard-live-status' sx={{minWidth: 0, alignSelf: 'stretch'}}>
                                        <LiveStatusCard rows={liveStatusRows}/>
                                    </Box>

                                    {/* The recent-activity feed surfaces other operators' reservation
                                        activity, so it renders only for roles carrying the
                                        `activityLogs.view` flag. The check is fail-closed while the
                                        role resolves, which merely skips the card — the rest of the
                                        dashboard is unaffected. It spans both columns only when the floor
                                        preview is hidden (no orphan cell); with both visible it carries no
                                        `gridColumn` rule so auto-placement lands it at r2c2. */}
                                    {canViewActivityLogs ? (
                                        <Box
                                            data-testid='dashboard-recent-activity'
                                            sx={[
                                                {order: {lg: 1}, minWidth: 0, alignSelf: 'stretch'},
                                                !canViewFloorPreview && {gridColumn: '1 / -1'},
                                            ]}
                                        >
                                            <RecentActivityCard activityItems={feedItems}/>
                                        </Box>
                                    ) : null}
                                </Box>
                            ) : showRestaurant ? <RestaurantDashboard /> : (
                                <Box
                                    sx={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        minHeight: {xs: '60vh', md: '55vh'},
                                        gap: 2,
                                        textAlign: 'center',
                                    }}
                                >
                                    <EventBusyOutlined
                                        sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4}}
                                    />
                                    <Typography
                                        sx={(theme) => ({
                                            fontSize: '18px',
                                            fontWeight: 600,
                                            color: theme.palette.text.secondary,
                                        })}
                                    >
                                        {'No data to show'}
                                    </Typography>
                                    <Typography
                                        sx={(theme) => ({
                                            fontSize: '14px',
                                            color: theme.palette.textMuted,
                                            textAlign: 'center',
                                            maxWidth: '320px',
                                        })}
                                    >
                                        {'There is no running or upcoming event.'}
                                    </Typography>
                                </Box>
                            )}
                        </>
                    )}
                </Stack>

                {/* Mobile bottom navigation — hidden on tablet+ */}
                <MobileBottomNav
                    value='overview'
                    isMenuActive={isDrawerOpen}
                    onChange={(newValue) => {
                        if (newValue === 'menu') {
                            toggleDrawer();
                        } else if (newValue === 'events') {
                            closeDrawer();
                            navigate('/operations/events');
                        } else if (newValue === 'reservations') {
                            closeDrawer();
                            navigate('/operations/reservations');
                        } else {
                            closeDrawer();
                        }
                    }}
                />
            </Stack>
        </DashboardRoot>
    );
}

export default Dashboard;
