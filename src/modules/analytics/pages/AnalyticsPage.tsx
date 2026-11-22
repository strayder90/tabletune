import React from 'react';
import {Box, Paper, Typography, useMediaQuery, useTheme} from '@mui/material';
import {useNavigate} from 'react-router-dom';

import {useActiveVenue} from '@/hooks/useActiveVenue';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import ErrorState from '@modules/app/components/ErrorState';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import type {MobileSection} from '@modules/dashboard/types';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import AnalyticsFilterBar from '@modules/analytics/components/AnalyticsFilterBar';
import SummaryCards from '@modules/analytics/components/SummaryCards';
import AnalyticsCharts from '@modules/analytics/components/AnalyticsCharts';
import TeamPerformanceTable from '@modules/analytics/components/TeamPerformanceTable';
import {GuestAnalyticsCharts} from '@modules/analytics/components/GuestAnalyticsCharts';
import {useAnalyticsData} from '@modules/analytics/hooks/useAnalyticsData';
import {useAnalyticsFilters} from '@modules/analytics/hooks/useAnalyticsFilters';

function AnalyticsPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const activeVenue = useActiveVenue();
    const {
        filters,
        range,
        rangeError,
        setVenue,
        setPreset,
        setEvent,
        setCustomStart,
        setCustomEnd,
    } = useAnalyticsFilters(activeVenue.id, activeVenue.organizationId);
    const selectedVenue = activeVenue.venues.find((venue) => venue.id === filters.venueId) ?? null;
    const {isLoading, isError, error, retry, tenantUnresolved, eventOptions, viewModel} = useAnalyticsData(
        filters,
        range,
        selectedVenue
    );
    const hasReportRows = Boolean(viewModel && (viewModel.hasReservations || viewModel.summary.activeTeamMembers > 0));

    const handleMobileNavChange = (newValue: MobileSection): void => {
        if (newValue === 'menu') {
            toggleDrawer();

            return;
        }
        closeDrawer();

        if (newValue === 'events') navigate('/operations/events');
        else if (newValue === 'reservations') navigate('/operations/reservations');
        else navigate('/dashboard');
    };

    const filterBar = (
        <AnalyticsFilterBar
            venueOptions={activeVenue.venues}
            onVenueChange={setVenue}
            filters={filters}
            eventOptions={eventOptions}
            rangeError={rangeError}
            onPresetChange={setPreset}
            onEventChange={setEvent}
            onCustomStartChange={setCustomStart}
            onCustomEndChange={setCustomEnd}
        />
    );

    return (
        <PageShell>
            <Box data-testid='analytics-page' sx={{display: 'contents'}}>
                <PageHeader
                    title='Analytics & Reports'
                    helper="Monitor reservation activity and understand your team's performance."
                    onBack={() => navigate(-1)}
                    onToggleDrawer={toggleDrawer}
                    tools={filterBar}
                />
                <PageScrollArea>
                    {rangeError ? null : (
                        <>
                            {isLoading && (
                                <Box data-testid='analytics-loading'>
                                    <LoadingSpinner />
                                </Box>
                            )}

                            {!isLoading && tenantUnresolved && (
                                <Paper data-testid='analytics-unresolved-tenant' elevation={0} sx={{p: 4, textAlign: 'center'}}>
                                    <Typography variant='body1' sx={{color: 'text.primary', fontWeight: 600}}>
                                        No active venue is available
                                    </Typography>
                                    <Typography variant='body2' sx={{color: 'text.secondary', mt: 0.5}}>
                                        Select or assign a venue, then return to view analytics.
                                    </Typography>
                                </Paper>
                            )}

                            {!isLoading && !tenantUnresolved && isError && (
                                <Box data-testid='analytics-error'>
                                    <ErrorState
                                        title='Could not load analytics'
                                        description='Some analytics data could not be loaded. Try again in a moment.'
                                        error={error}
                                        onRetry={retry}
                                    />
                                </Box>
                            )}

                            {!isLoading && !tenantUnresolved && !isError && viewModel && !hasReportRows && (
                                <Paper data-testid='analytics-empty' elevation={0} sx={{p: 4, textAlign: 'center'}}>
                                    <Typography variant='body1' sx={{color: 'text.primary', fontWeight: 600}}>
                                        No reservations match the selected filters.
                                    </Typography>
                                    <Typography variant='body2' sx={{color: 'text.secondary', mt: 0.5}}>
                                        Try a wider date range or choose All Events.
                                    </Typography>
                                </Paper>
                            )}

                            {!isLoading && !tenantUnresolved && !isError && hasReportRows && viewModel && (
                                <Box sx={{display: 'flex', flexDirection: 'column', gap: {xs: 1.5, md: 2}, minWidth: 0}}>
                                    <SummaryCards summary={viewModel.summary} />
                                    <AnalyticsCharts model={viewModel} />
                                    <TeamPerformanceTable rows={viewModel.teamRows} />
                                    <GuestAnalyticsCharts model={viewModel} />
                                </Box>
                            )}
                        </>
                    )}
                </PageScrollArea>
                {isMobile && (
                    <MobileBottomNav
                        value='overview'
                        isMenuActive={isDrawerOpen}
                        onChange={handleMobileNavChange}
                    />
                )}
            </Box>
        </PageShell>
    );
}

export default AnalyticsPage;
