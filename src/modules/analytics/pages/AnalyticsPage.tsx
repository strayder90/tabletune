import React, {useCallback, useMemo, useState} from 'react';
import {
    Box,
    Button,
    IconButton,
    Paper,
    Stack,
    SwipeableDrawer,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import {useNavigate} from 'react-router-dom';
import dayjs from 'dayjs';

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

    const [filtersSheetOpen, setFiltersSheetOpen] = useState(false);

    const openFiltersSheet = useCallback(() => {
        setFiltersSheetOpen(true);
    }, []);

    const closeFiltersSheet = useCallback(() => {
        setFiltersSheetOpen(false);
    }, []);

    const isDefaultFilters = useMemo(() => {
        const today = dayjs().startOf('day');
        const defaultStart = today.format('YYYY-MM-DD');
        const defaultEnd = today.add(1, 'day').format('YYYY-MM-DD');

        return (
            filters.preset === 'custom' &&
            filters.eventId === 'all' &&
            filters.customStart === defaultStart &&
            filters.customEnd === defaultEnd
        );
    }, [filters.preset, filters.eventId, filters.customStart, filters.customEnd]);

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

    const filterBarDesktop = (
        <AnalyticsFilterBar
            useNativeSelect={false}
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

    const applyVenue = useCallback((id: string) => {
        setVenue(id);
        setEvent('all');
    }, [setVenue, setEvent]);
    const applyPreset = useCallback((preset: 'thisWeek' | 'lastWeek' | 'thisMonth' | 'lastMonth' | 'custom') => {
        setPreset(preset);
    }, [setPreset]);
    const applyEvent = useCallback((eventId: string) => {
        setEvent(eventId);
    }, [setEvent]);
    const applyCustomStart = useCallback((val: string) => {
        setCustomStart(val);
    }, [setCustomStart]);
    const applyCustomEnd = useCallback((val: string) => {
        setCustomEnd(val);
    }, [setCustomEnd]);

    const filterBarSheet = (
        <AnalyticsFilterBar
            venueOptions={activeVenue.venues}
            onVenueChange={applyVenue}
            filters={filters}
            eventOptions={eventOptions}
            rangeError={rangeError}
            onPresetChange={applyPreset}
            onEventChange={applyEvent}
            onCustomStartChange={applyCustomStart}
            onCustomEndChange={applyCustomEnd}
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
                    tools={isMobile ? undefined : filterBarDesktop}
                />
                <PageScrollArea>
                    {isMobile && (
                        <Button
                            data-testid='analytics-filters-open'
                            fullWidth
                            variant='outlined'
                            onClick={openFiltersSheet}
                            startIcon={<TuneRoundedIcon />}
                            endIcon={<KeyboardArrowDownRoundedIcon />}
                            sx={{
                                mb: 2,
                                height: {xs: 64, sm: 72},
                                borderRadius: '16px',
                                borderColor: 'borderPrimary',
                                backgroundColor: 'background.paper',
                                color: 'text.primary',
                                textTransform: 'none',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                px: 2,
                                '&:hover': {
                                    borderColor: 'borderLight',
                                    backgroundColor: 'backgroundSurfaceLight',
                                },
                            }}
                        >
                            <Box sx={{textAlign: 'left', flex: 1, minWidth: 0}}>
                                <Typography variant='subtitle2' sx={{fontWeight: 700, lineHeight: 1.2}}>
                                    Filters{!isDefaultFilters ? ' •' : ''}
                                </Typography>
                                <Typography variant='caption' sx={{color: 'text.secondary', display: 'block'}} noWrap>
                                    {'Customize your analytics view'}
                                </Typography>
                            </Box>
                        </Button>
                    )}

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

                {/* Mobile Filters Bottom Sheet - auto apply */}
                {isMobile && (
                <SwipeableDrawer
                    anchor='bottom'
                    disableDiscovery
                    disableSwipeToOpen
                    open={filtersSheetOpen}
                    onClose={closeFiltersSheet}
                    onOpen={() => {}}
                    slotProps={{
                        paper: {
                            sx: {
                                borderTopLeftRadius: 20,
                                borderTopRightRadius: 20,
                                backgroundColor: 'backgroundApp',
                                maxHeight: 'min(92dvh, calc(100dvh - 12px))',
                                display: 'flex',
                                flexDirection: 'column',
                                boxShadow: '0 -12px 48px rgba(0,0,0,0.6)',
                                borderTop: '1px solid rgba(255,255,255,0.06)',
                                overflow: 'hidden',
                            },
                        },
                    }}
                >
                    <Box sx={{px: 2.5, pt: 2, pb: 2, flexShrink: 0, backgroundColor: 'backgroundSurface'}}>
                        <Box sx={{display: 'flex', justifyContent: 'center', mb: 1.5}}>
                            <Box sx={{width: 48, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)'}} />
                        </Box>
                        <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'flex-start'}}>
                            <Box>
                                <Typography variant='h6' sx={{fontWeight: 700, color: 'text.primary', letterSpacing: '-0.01em'}}>
                                    Analytics Filters
                                </Typography>
                                <Typography variant='body2' sx={{color: 'text.secondary', mt: 0.25}}>
                                    Adjust filters to update results instantly.
                                </Typography>
                            </Box>
                            <IconButton aria-label='Close filters' onClick={closeFiltersSheet} sx={{color: 'text.secondary', mt: -0.5}}>
                                <CloseRoundedIcon />
                            </IconButton>
                        </Stack>
                    </Box>
                    <Box sx={{
                        backgroundColor: 'backgroundSurface',
                        borderRadius: 0,
                        p: 2,
                        mb: 7,
                    }}>
                        {filterBarSheet}
                    </Box>
                </SwipeableDrawer>
                )}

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
