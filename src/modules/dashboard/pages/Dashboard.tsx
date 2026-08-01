import React, {useMemo} from 'react';
import {useNavigate} from 'react-router-dom';
import {Alert, AlertTitle, Box, Stack, Typography} from '@mui/material';
import {EventBusyOutlined, InfoOutlined} from '@mui/icons-material';

import DashboardHeader from '@modules/dashboard/components/DashboardHeader';
import DashboardStatCard from '@modules/dashboard/components/DashboardStatCard';
import LiveOperationsFeed from '@modules/dashboard/components/LiveOperationsFeed';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {
    formatOperationsDate,
    getDashboardEvents,
    getDashboardMetrics,
    getGreeting,
    getTodaysDayName,
    getTodaysEvents,
} from '@modules/dashboard/utils/dashboardEvents';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {DashboardRoot} from '@modules/dashboard/styles/Dashboard.styles';

function Dashboard(): React.JSX.Element {
    const navigate = useNavigate();
    const user = useAppSelector(selectUser);
    const {handleLogout, isLoggingOut, logoutError} = useDashboardActions();
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();

    const now = useMemo(() => new Date(), []);
    const allEvents = useMemo(() => getDashboardEvents(), []);
    const todaysEvents = useMemo(
        () => getTodaysEvents(allEvents, now).filter((event) => event.status !== 'cancelled'),
        [allEvents, now]
    );
    const hasActiveEvent = todaysEvents.length > 0;
    const metrics = useMemo(() => getDashboardMetrics(todaysEvents), [todaysEvents]);

    const todaysDayName = useMemo(() => getTodaysDayName(now), [now]);

    const displayName = (user?.name?.trim() || user?.email?.split('@')[0] || 'Operator')
        .replace(/^(\w)/, (c) => c.toUpperCase());

    return (
        <DashboardRoot>
            <Stack spacing={3} sx={{maxWidth: 1200, mx: 'auto'}}>
                {/* Sticky header — hidden on mobile */}
                <Box
                    sx={{
                        position: 'sticky',
                        top: {xs: 8, md: 12},
                        zIndex: 30,
                        display: {xs: 'none', sm: 'block'},
                    }}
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
                <Stack spacing={3}>
                    <Stack
                        direction={{xs: 'column', sm: 'row'}}
                        spacing={1.5}
                        sx={{
                            justifyContent: 'space-between',
                            alignItems: {xs: 'flex-start', sm: 'center'},
                        }}
                    >
                        <Stack spacing={0.2}>
                            <Typography variant='h5' sx={{color: 'text.primary', fontWeight: 700}}>
                                {'Overview'}
                            </Typography>
                            <Typography variant='body2' sx={{color: 'text.secondary'}}>
                                {todaysDayName} &mdash; {"Tonight's operations snapshot"}
                            </Typography>
                        </Stack>
                    </Stack>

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
                                Set an event to active state to see its data here.
                            </Typography>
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
                        <>
                            <Stack
                                sx={{
                                    display: 'grid',
                                    gridTemplateColumns: {
                                        xs: '1fr',
                                        sm: 'repeat(2, minmax(0, 1fr))',
                                        xl: 'repeat(4, minmax(0, 1fr))',
                                    },
                                    gap: 2,
                                }}
                            >
                                {metrics.map((metric) => (
                                    <DashboardStatCard key={metric.id} metric={metric}/>
                                ))}
                            </Stack>

                            <LiveOperationsFeed
                                title={'Live Operations Feed'}
                                description={'Real-time venue capacity and staff focus.'}
                                capacityPoints={[]}
                                staffFocusItems={[]}
                            />
                        </>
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
