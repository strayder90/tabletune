import React, {useEffect, useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {Alert, Box, Stack, Tab, Typography, InputAdornment} from '@mui/material';
import {SearchRounded} from '@mui/icons-material';

import DashboardEventsGrid from '@modules/dashboard/components/DashboardEventsGrid';
import DashboardHeader from '@modules/dashboard/components/DashboardHeader';
import DashboardStatCard from '@modules/dashboard/components/DashboardStatCard';
import LiveOperationsFeed from '@modules/dashboard/components/LiveOperationsFeed';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';
import {useDashboardView} from '@modules/dashboard/hooks/useDashboardView';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {
    filterEventsByName,
    formatOperationsDate,
    getDashboardEvents,
    getDashboardMetrics,
    getEventsForTab,
    getGreeting,
    getTodaysDayName,
    getTodaysEvents,
} from '@modules/dashboard/utils/dashboardEvents';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import type {EventTab} from '@modules/dashboard/types';
import {DashboardRoot, StyledSearchField, StyledTabs} from '@modules/dashboard/styles/Dashboard.styles';

function Dashboard(): React.JSX.Element {
    const navigate = useNavigate();
    const user = useAppSelector(selectUser);
    const {handleLogout, handleOpenEventFloor, isLoggingOut, logoutError} = useDashboardActions();
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const [isDashboardLoading, setIsDashboardLoading] = useState<boolean>(true);
    const [eventTab, setEventTab] = useState<EventTab>('upcoming');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const {mobileSection, setMobileSection} = useDashboardView();

    const now = useMemo(() => new Date(), []);
    const allEvents = useMemo(() => getDashboardEvents(), []);
    const todaysEvents = useMemo(() => getTodaysEvents(allEvents, now), [allEvents, now]);
    const metrics = useMemo(() => getDashboardMetrics(todaysEvents), [todaysEvents]);

    const tabEvents = useMemo(() => getEventsForTab(allEvents, eventTab, now), [allEvents, eventTab, now]);
    const filteredEvents = useMemo(() => filterEventsByName(tabEvents, searchQuery), [tabEvents, searchQuery]);

    const todaysDayName = useMemo(() => getTodaysDayName(now), [now]);

    const displayName = (user?.name?.trim() || user?.email?.split('@')[0] || 'Operator')
        .replace(/^(\w)/, (c) => c.toUpperCase());

    useEffect(() => {
        const timer = setTimeout(() => {
            setIsDashboardLoading(false);
        }, 200);

        return () => clearTimeout(timer);
    }, []);

    const handleTabChange = (_event: React.SyntheticEvent, newValue: EventTab): void => {
        setEventTab(newValue);
        setSearchQuery('');
    };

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

                {/* Overview section — mobile: only when tab selected, desktop: always */}
                <Stack
                    spacing={3}
                    sx={{
                        display: {
                            xs: mobileSection === 'overview' ? 'flex' : 'none',
                            sm: 'flex',
                        },
                    }}
                >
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
                </Stack>

                {/* Events section — mobile: only when tab selected, desktop: always */}
                <Stack
                    spacing={2}
                    sx={{
                        display: {
                            xs: mobileSection === 'events' ? 'flex' : 'none',
                            sm: 'flex',
                        },
                    }}
                >
                    <Stack spacing={1.2}>
                        <Stack
                            direction='row'
                            sx={{
                                justifyContent: 'space-between',
                                alignItems: 'center',
                            }}
                        >
                            <Typography variant='h5' sx={{color: 'text.primary', fontWeight: 700}}>
                                {'Upcoming Events'}
                            </Typography>
                        </Stack>
                        <Typography variant='body2' sx={{color: 'text.secondary'}}>
                            {'Select an event to jump into floor/table management.'}
                        </Typography>
                    </Stack>

                    <Stack spacing={2}>
                        <Stack
                            direction={{xs: 'column', sm: 'row'}}
                            spacing={2}
                            sx={{
                                justifyContent: 'space-between',
                                alignItems: {sm: 'center'},
                            }}
                        >
                            <StyledTabs
                                value={eventTab}
                                onChange={handleTabChange}
                            >
                                <Tab label={'Upcoming'} value='upcoming'/>
                                <Tab label={'View all Events'} value='all'/>
                            </StyledTabs>

                            {eventTab === 'all' && (
                                <StyledSearchField
                                    size='small'
                                    placeholder={'Search events...'}
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    slotProps={{
                                        input: {
                                            startAdornment: (
                                                <InputAdornment position='start'>
                                                    <SearchRounded sx={{color: 'text.disabled', fontSize: 18}}/>
                                                </InputAdornment>
                                            ),
                                        },
                                    }}
                                />
                            )}
                        </Stack>

                        <DashboardEventsGrid
                            events={filteredEvents}
                            isLoading={isDashboardLoading}
                            onSelectEvent={handleOpenEventFloor}
                        />
                    </Stack>
                </Stack>

                {/* Mobile bottom navigation — hidden on tablet+ */}
                <MobileBottomNav
                    value={mobileSection}
                    isMenuActive={isDrawerOpen}
                    onChange={(newValue) => {
                        if (newValue === 'menu') {
                            toggleDrawer();
                        } else if (newValue === 'events') {
                            closeDrawer();
                            setMobileSection(newValue);
                            navigate('/operations/events');
                        } else if (newValue === 'reservations') {
                            closeDrawer();
                            setMobileSection(newValue);
                            navigate('/operations/reservations');
                        } else {
                            closeDrawer();
                            setMobileSection(newValue);
                        }
                    }}
                />
            </Stack>
        </DashboardRoot>
    );
}

export default Dashboard;
