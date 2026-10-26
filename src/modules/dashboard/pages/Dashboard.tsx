import React, {useEffect, useMemo, useReducer} from 'react';
import {useNavigate} from 'react-router-dom';
import {Alert, AlertTitle, Box, Stack, Typography} from '@mui/material';
import {CalendarMonthOutlined, EventBusyOutlined, EventOutlined, InfoOutlined} from '@mui/icons-material';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {useReservationsByEvent} from '@/hooks/reservations.hooks';
import DashboardHeader from '@modules/dashboard/components/DashboardHeader';
import DashboardStatCard from '@modules/dashboard/components/DashboardStatCard';
import EventFloorPreview from '@modules/dashboard/components/EventFloorPreview';
import LiveOperationsFeedHeader from '@modules/dashboard/components/LiveOperationsFeedHeader';
import LiveStatusCard from '@modules/dashboard/components/LiveStatusCard';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import RecentActivityCard from '@modules/dashboard/components/RecentActivityCard';
import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';
import {useDashboardOverview} from '@modules/dashboard/hooks/useDashboardOverview';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {formatOperationsDate, getGreeting, getTodaysDayName} from '@modules/dashboard/utils/dashboardEvents';
import {computeLiveStatusRows, DASHBOARD_POLL_INTERVAL_MS} from '@modules/dashboard/utils/dashboardOverview';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {DashboardRoot} from '@modules/dashboard/styles/Dashboard.styles';

function Dashboard(): React.JSX.Element {
    const navigate = useNavigate();
    const user = useAppSelector(selectUser);
    const {handleLogout, handleOpenEventFloor, isLoggingOut, logoutError} = useDashboardActions();
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const {hasCapability} = usePermissionGate();
    const {
        activeEvent,
        metrics,
        feedItems,
        floorMap,
        tables,
        statusMap,
        isLoading,
        isError,
    } = useDashboardOverview();

    const hasActiveEvent = activeEvent !== null;
    const now = useMemo(() => new Date(), []);
    const todaysDayName = useMemo(() => getTodaysDayName(now), [now]);

    // Capability-gated section: the recent-activity feed is a cross-operator
    // view of reservation state, so it follows `activityLogs.view` rather than
    // any CRUD bit.
    const canViewActivityLogs = hasCapability('activityLogs.view');

    // The floor preview is the selected venue's read-only floor map — gated
    // independently so a role can see the feed without the map (or vice versa).
    const canViewFloorPreview = hasCapability('floorPreview.view');

    // Same query key as the overview chain's reservation query — TanStack
    // dedupes, so this adds no network traffic; the overview result does not
    // expose raw reservations, so the card subscribes here instead.
    const {data: reservationsData} = useReservationsByEvent(activeEvent?.id, activeEvent?.organizationId, {refetchInterval: DASHBOARD_POLL_INTERVAL_MS});
    const liveStatusRows = useMemo(
        () => computeLiveStatusRows(activeEvent, tables, statusMap, reservationsData ?? [], floorMap?.canvasWidth ?? 0, floorMap?.canvasHeight ?? 0),
        [activeEvent, tables, statusMap, reservationsData, floorMap]
    );

    // Re-render every 30s so feed relative times stay fresh even when TanStack
    // refetch returns an identical data reference (no re-render of its own).
    const [, forceTick] = useReducer((x: number) => x + 1, 0);

    useEffect(() => {
        if (!hasActiveEvent) return;

        const id = setInterval(forceTick, DASHBOARD_POLL_INTERVAL_MS);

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
                    {!isLoading ? (
                        <Stack
                            data-testid='dashboard-header-row'
                            direction={{xs: 'column', sm: 'row'}}
                            spacing={1.5}
                            sx={{
                                justifyContent: 'space-between',
                                alignItems: {xs: 'flex-start', sm: 'flex-start'},
                            }}
                        >
                            <Stack spacing={0.2} sx={{minWidth: 0}}>
                                <Typography variant='h5' sx={{color: 'text.primary', fontWeight: 700}}>
                                    {'Overview'}
                                </Typography>

                                {hasActiveEvent ? (
                                    <Stack direction='row' spacing={1} sx={{alignItems: 'center', minWidth: 0}}>
                                        <EventOutlined sx={{fontSize: 18, color: 'text.disabled', flexShrink: 0}} />
                                        <Typography variant='subtitle1' sx={{color: 'text.primary', fontWeight: 600}}>
                                            {activeEvent?.name}
                                        </Typography>
                                    </Stack>
                                ) : null}

                                <Stack direction='row' spacing={1} sx={{alignItems: 'center', minWidth: 0}}>
                                    <CalendarMonthOutlined sx={{fontSize: 15, color: 'text.disabled', flexShrink: 0}} />
                                    <Typography variant='body2' sx={{color: 'text.secondary'}}>
                                        {todaysDayName} &mdash; {"Tonight's operations"}
                                    </Typography>
                                </Stack>
                            </Stack>

                            {hasActiveEvent ? (
                                <Box
                                    data-testid='dashboard-feed-header-desktop'
                                    // Flex-item participation is decided by the PARENT (dashboard-header-row is
                                    // display:flex) — this wrapper's own display value does not affect
                                    // justify-content: space-between / alignItems: flex-start. 'block' matches the
                                    // sticky-header precedent (DashboardHeader wrapper, line 76). minWidth: 0 is
                                    // mandatory: it was on the Stack as a direct flex item and must move to the
                                    // new flex item so long titles still truncate (shrink below content size).
                                    sx={{display: {xs: 'none', sm: 'block'}, minWidth: 0}}
                                >
                                    <LiveOperationsFeedHeader
                                        title={'Live Operations Feed'}
                                        description={'Real-time event operations and recent activity.'}
                                    />
                                </Box>
                            ) : null}
                        </Stack>
                    ) : null}

                    {isLoading ? (
                        <LoadingSpinner />
                    ) : (
                        <>
                            {!hasActiveEvent ? (
                                <Alert
                                    severity='info'
                                    icon={<InfoOutlined />}
                                    sx={(theme) => ({
                                        borderRadius: 2,
                                        backgroundColor: theme.palette.backgroundInput,
                                        border: `1px solid ${theme.palette.borderPrimary}`,
                                        borderLeft: `4px solid ${theme.palette.primary.main}`,
                                        '& .MuiAlert-message': {
                                            color: theme.palette.text.primary,
                                        },
                                        '& .MuiAlert-icon': {
                                            color: theme.palette.primary.main,
                                        },
                                        '& .MuiAlertTitle-root': {
                                            color: theme.palette.text.primary,
                                            fontWeight: 600,
                                        },
                                    })}
                                >
                                    <AlertTitle>No Active Events</AlertTitle>
                                    <Typography variant='body2' sx={{color: 'textMuted'}}>
                                        Activate an event to view it&#39;s data here.
                                    </Typography>
                                </Alert>
                            ) : null}

                            {isError ? (
                                <Alert
                                    severity='error'
                                    sx={{
                                        borderRadius: 2,
                                        border: 1,
                                        borderColor: 'error.main',
                                    }}
                                >
                                    Failed to load dashboard data.
                                </Alert>
                            ) : null}

                            {logoutError ? (
                                <Alert
                                    severity='error'
                                    sx={{
                                        borderRadius: 2,
                                        border: 1,
                                        borderColor: 'error.main',
                                    }}
                                >
                                    {logoutError}
                                </Alert>
                            ) : null}

                            {hasActiveEvent ? (
                                <Box
                                    data-testid='dashboard-active-grid'
                                    sx={{
                                        display: 'grid',
                                        gridTemplateColumns: {
                                            xs: '1fr',
                                            lg: 'minmax(0, 2fr) minmax(0, 1fr)',
                                        },
                                        gap: {xs: 3, lg: 2},
                                        alignItems: 'start',
                                    }}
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

                                    {/* Mobile-only feed heading (2nd DOM child): display:none at sm+ → it generates no
                                        box and CSS auto-placement SKIPS it, so the four rendered children place exactly
                                        as before at lg+ (metrics r1c1, LIVE STATUS r1c2, floor r2c1, recent r2c2).
                                        NO gridColumn — at xs it stacks in DOM order between the metrics grid and
                                        LIVE STATUS (single column). minWidth 0 prevents grid-track blowout. */}
                                    <Box data-testid='dashboard-feed-header-mobile' sx={{display: {xs: 'block', sm: 'none'}, minWidth: 0}}>
                                        <LiveOperationsFeedHeader
                                            title={'Live Operations Feed'}
                                            description={'Real-time event operations and recent activity.'}
                                        />
                                    </Box>

                                    {/* 3rd DOM child (2nd *rendered* — the mobile feed header above is `display:none`
                                        at sm+ so it occupies no grid cell) → r1c2 at lg+; NO gridColumn (an explicit
                                        rule would break the mobile single-column stack). alignSelf stretch matches the
                                        feed-column styling it replaces. */}
                                    <Box data-testid='dashboard-live-status' sx={{minWidth: 0, alignSelf: 'stretch'}}>
                                        <LiveStatusCard rows={liveStatusRows}/>
                                    </Box>

                                    {/* Grid placement (lg+, 2 columns):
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
                                            sx={{gridColumn: canViewActivityLogs ? '1' : '1 / -1', minWidth: 0}}
                                        >
                                            <EventFloorPreview
                                                floorMap={floorMap}
                                                tables={tables}
                                                statusMap={statusMap}
                                                onOpenFloor={() => {
                                                    if (activeEvent) {
                                                        handleOpenEventFloor(activeEvent.id, activeEvent.floorMapSnapshotId);
                                                    }
                                                }}
                                            />
                                        </Box>
                                    ) : null}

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
                                                {minWidth: 0, alignSelf: 'stretch'},
                                                !canViewFloorPreview && {gridColumn: '1 / -1'},
                                            ]}
                                        >
                                            <RecentActivityCard activityItems={feedItems}/>
                                        </Box>
                                    ) : null}
                                </Box>
                            ) : (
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
                                        {'There is no current active event.'}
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
