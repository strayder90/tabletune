import React, {useEffect, useMemo, useState} from 'react';
import {Alert, Box, Stack, Tab, Typography, InputAdornment} from '@mui/material';
import {SearchRounded} from '@mui/icons-material';

import {dashboardContent} from '@db/dashboard/content';
import {capacityDummyData, staffFocusDummyData} from '@db/dashboard/timeline';
import DashboardEventsGrid from '@modules/dashboard/components/DashboardEventsGrid';
import DashboardHeader from '@modules/dashboard/components/DashboardHeader';
import DashboardStatCard from '@modules/dashboard/components/DashboardStatCard';
import LiveOperationsFeed from '@modules/dashboard/components/LiveOperationsFeed';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import type {MobileSection} from '@modules/dashboard/types';
import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';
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
    const user = useAppSelector(selectUser);
    const {handleLogout, handleOpenEventFloor, isLoggingOut, logoutError} = useDashboardActions();
    const [isDashboardLoading, setIsDashboardLoading] = useState<boolean>(true);
    const [eventTab, setEventTab] = useState<EventTab>('upcoming');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [mobileSection, setMobileSection] = useState<MobileSection>('overview');

    const now = useMemo(() => new Date(), []);
    const allEvents = useMemo(() => getDashboardEvents(), []);
    const todaysEvents = useMemo(() => getTodaysEvents(allEvents, now), [allEvents, now]);
    const metrics = useMemo(() => getDashboardMetrics(todaysEvents), [todaysEvents]);

    const tabEvents = useMemo(() => getEventsForTab(allEvents, eventTab, now), [allEvents, eventTab, now]);
    const filteredEvents = useMemo(() => filterEventsByName(tabEvents, searchQuery), [tabEvents, searchQuery]);

    const todaysDayName = useMemo(() => getTodaysDayName(now), [now]);

    const displayName = (user?.name?.trim() || user?.email?.split('@')[0] || dashboardContent.fallbackOperatorName)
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
                        clubName={dashboardContent.clubName}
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
                                {dashboardContent.overviewTitle}
                            </Typography>
                            <Typography variant='body2' sx={{color: 'text.secondary'}}>
                                {todaysDayName} &mdash; {dashboardContent.overviewDescription}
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
                        title={dashboardContent.liveOpsFeedTitle}
                        description={dashboardContent.liveOpsFeedDescription}
                        capacityPoints={capacityDummyData}
                        staffFocusItems={staffFocusDummyData}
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
                                {dashboardContent.upcomingEventsTitle}
                            </Typography>
                        </Stack>
                        <Typography variant='body2' sx={{color: 'text.secondary'}}>
                            {dashboardContent.upcomingEventsDescription}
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
                                <Tab label={dashboardContent.tabUpcoming} value='upcoming'/>
                                <Tab label={dashboardContent.tabAllEvents} value='all'/>
                            </StyledTabs>

                            {eventTab === 'all' && (
                                <StyledSearchField
                                    size='small'
                                    placeholder={dashboardContent.searchPlaceholder}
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

                {/* Menu section — mobile only, placeholder */}
                <Stack
                    spacing={2}
                    sx={{
                        display: {
                            xs: mobileSection === 'menu' ? 'flex' : 'none',
                            sm: 'none',
                        },
                        alignItems: 'center',
                        py: 8,
                    }}
                >
                    <Typography variant='h6' color='text.secondary'>
                        Menu
                    </Typography>
                    <Typography variant='body2' color='text.disabled'>
                        Coming soon
                    </Typography>
                </Stack>

                {/* Mobile bottom navigation — hidden on tablet+ */}
                <MobileBottomNav
                    value={mobileSection}
                    onChange={setMobileSection}
                />
            </Stack>
        </DashboardRoot>
    );
}

export default Dashboard;
