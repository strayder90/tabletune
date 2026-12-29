import React, {useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
    AlertTitle,
    Box,
    Container,
    Stack,
    Tab,
    Tabs,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import BoltOutlined from '@mui/icons-material/BoltOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EventOutlined from '@mui/icons-material/EventOutlined';
import MapOutlined from '@mui/icons-material/MapOutlined';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';

import SearchInput from '@modules/app/components/SearchInput';
import {getEventStatusStyle, getEventTableDetails} from '@modules/tables/utils/eventStatusStyle';
import EmptyListMessage from '@modules/app/components/EmptyListMessage';
import {useMobileNavHandler} from '@modules/dashboard/hooks/useMobileNavHandler';
import PageLoadError from '@modules/app/components/PageLoadError';
import PageInfoBanner from '@modules/app/components/PageInfoBanner';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import ErrorState from '@modules/app/components/ErrorState';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {MOBILE_NAV_LIFT} from '@utils/layout/constants';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEventsByVenue} from '@/hooks/events.hooks';
import {useFloorMapsByVenue} from '@/hooks/floorMaps.hooks';
import {useNow} from '@/hooks/useNow';
import {getEventPhase, selectCurrentEvent} from '@/utils/operations';
import EventsTable from '@modules/tables/components/EventsTable';

function TablesPage(): React.JSX.Element {
    const navigate = useNavigate();
    const handleMobileNavChange = useMobileNavHandler();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {isDrawerOpen, toggleDrawer} = useDrawer();

    const activeVenue = useActiveVenue();
    const {
        id: venueId,
        organizationId: activeOrgId,
        venues: activeVenues,
        venuesError,
        venuesResolved,
        refetchVenues,
    } = activeVenue;

    const {
        data: eventsData,
        isLoading: eventsLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useEventsByVenue(venueId, activeOrgId);

    // ORG RESOLUTION WINDOW — the org is the ACTIVE VENUE's owner uid, so it is
    // `undefined` until the venue resolves and the org-scoped event query
    // (`enabled: !!venueId && !!orgId`) simply waits. "No org yet" is NOT the same
    // as "still resolving": `venuesError` is not the settled sentinel (a staff
    // member with no `venueIds` leaves the venue query DISABLED, and a disabled
    // v5 query reports BOTH `isLoading === false` and `isError === false`), so
    // keying the loader off the query alone rendered the EMPTY events state
    // during that window. `venuesResolved` separates it from the legitimate
    // "zero venues" answer, and `venuesError` short-circuits it — a FAILED read
    // is settled too and must reach the venue-error branch below, not a spinner.
    const isOrgPending = !activeOrgId && !venuesResolved && !venuesError;
    const isLoading = isOrgPending || eventsLoading;

    // Role-aware venue name lookup — the owner-scoped query returned nothing
    // for an org-assigned team member, leaving every row's venue as "—".
    const venueNameMap = useMemo<Record<string, string>>(
        () => Object.fromEntries(activeVenues.map(({id, name}) => [id, name])), [activeVenues]
    );

    const {data: floorMapsData} = useFloorMapsByVenue(venueId, activeOrgId);

    const floorMapNameMap = useMemo<Record<string, string>>(() => {
        const map: Record<string, string> = {};

        if (floorMapsData) {
            for (const fm of floorMapsData) {
                map[fm.id] = fm.name;
            }
        }

        return map;
    }, [floorMapsData]);

    const [tabValue, setTabValue] = useState(0);
    const [searchQuery, setSearchQuery] = useState('');

    const {dayToDayBusiness, timeZone, serviceHours} = activeVenue;
    const now = useNow(60_000);

    const processedEvents = useMemo(() => {
        if (!eventsData) return [];

        const venueHours = {dayToDayBusiness, timeZone, serviceHours};
        const current = selectCurrentEvent(eventsData, venueHours, now).event;
        let filtered = [...eventsData];

        // Tab filter
        if (tabValue === 0) {
            // The event that is running, or else the next one
            filtered = filtered.filter((e) => e.id === current?.id);
        } else {
            filtered = filtered.filter((e) => e.id !== current?.id && getEventPhase(e, venueHours, now) !== 'past');
        }

        // Search filter (case-insensitive on name)
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            filtered = filtered.filter(e => e.name.toLowerCase().includes(q));
        }

        // Sort by startDate ascending
        filtered.sort((a, b) => a.startDate.localeCompare(b.startDate));

        return filtered;
    }, [eventsData, tabValue, searchQuery, now, dayToDayBusiness, timeZone, serviceHours]);

    // A refresh in the background keeps the loaded events in view. With nothing to show yet, it may still bring some.
    const isEmpty = processedEvents.length === 0;
    const isEmptyConfirmed = isEmpty && !isFetching;

    // ── Venue error state ──
    //
    // `venuesError` is a denied/timed-out VENUE read: the org-scoped event query
    // is disabled while the org is unknown, so it produces no error of its own.
    // It is NOT an empty event list — rendering the empty state here claimed
    // there are no events, with no retry. Same
    // retryable `ErrorState` the events and floor-maps pages use.
    if (venuesError) {
        return (
            <Box sx={{display: 'flex', flexDirection: 'column', minHeight: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']}}}>
                <ErrorState
                    title='Unable to Load Venues'
                    description={"We couldn't load your events right now. This may be a temporary issue or require additional configuration. Please try again in a moment."}
                    onRetry={refetchVenues}
                    secondaryAction={{
                        label: 'Go Back',
                        onClick: () => navigate(-1),
                    }}
                />
            </Box>
        );
    }

    if (isError && !isLoading) {
        return (
            <PageLoadError
                title='Error loading events'
                description={error?.message || 'Something went wrong'}
                onAction={() => { void refetch(); }}
            />
        );
    }

    // ── Loading state: header + divider + spinner, nothing else ──
    if (isLoading) {
        return (
            <PageShell>
                <PageHeader
                    title='Tables'
                    helper='Pick an event to manage its tables.'
                    onBack={() => navigate('/dashboard')}
                    onToggleDrawer={toggleDrawer}
                />
                <LoadingSpinner />
            </PageShell>
        );
    }

    return (
        <PageShell>
            <PageHeader
                title='Tables'
                helper='Pick an event to manage its tables.'
                onBack={() => navigate('/dashboard')}
                onToggleDrawer={toggleDrawer}
                tools={(
                    <>
                    <SearchInput
                        placeholder='Search events...'
                        value={searchQuery}
                        onChange={setSearchQuery}
                        fullWidth
                        testId='search-mobile'
                        sx={{display: {xs: 'flex', sm: 'none'}}}
                    />
                    <SearchInput
                        placeholder='Search events...'
                        value={searchQuery}
                        onChange={setSearchQuery}
                        testId='search-desktop'
                        sx={{display: {xs: 'none', sm: 'flex'}, width: 300}}
                    />

                    {/* Upcoming / All Events tabs */}
                    <Box sx={{mt: 1, mb: 0}}>
                        <Tabs
                            value={tabValue}
                            onChange={(_event: React.SyntheticEvent, newValue: number) => setTabValue(newValue)}
                            textColor='primary'
                            indicatorColor='primary'
                            sx={{
                                minHeight: 36,
                                '& .MuiTab-root': {
                                    textTransform: 'none',
                                    fontWeight: 600,
                                    fontSize: '0.85rem',
                                    minHeight: 36,
                                    py: 0.5,
                                    px: 2,
                                },
                            }}
                        >
                            <Tab label='Active' icon={<BoltOutlined sx={{fontSize: 16}} />} iconPosition='start' />
                            <Tab label='Upcoming' icon={<EventOutlined sx={{fontSize: 16}} />} iconPosition='start' />
                        </Tabs>
                    </Box>
                    </>
                )}
            />

            {isEmpty && isFetching && <LoadingSpinner />}

            {/* No active events info banner */}
            {isEmptyConfirmed && eventsData !== undefined && tabValue === 0 && !searchQuery.trim() && (
                <Container maxWidth='lg' sx={{pt: 2.5}}>
                    <PageInfoBanner>
                        <AlertTitle>No upcoming event</AlertTitle>
                        <Typography variant='body2' sx={{color: 'textMuted'}}>
                            Confirm an event to view its floor tables here.
                        </Typography>
                    </PageInfoBanner>
                </Container>
            )}

            {/* Empty state — NOT scrollable, centered vertically */}
            {isEmptyConfirmed && (
                <Box sx={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', pb: {xs: MOBILE_NAV_LIFT, md: 0}}}>
                    <Container maxWidth='lg'>
                        <EmptyListMessage icon={<EventOutlined sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4}} />} title='No tables found' description={<>Tables show here for a confirmed event.</>} />
                    </Container>
                </Box>
            )}

            {!isEmpty && (
                <PageScrollArea containerSx={{pt: 2.5}}>
                        {isMobile ? (
                            <Stack spacing={1.5}>
                                {processedEvents.map((event) => {
                                    const statusStyle = getEventStatusStyle(event.status);
                                    const statusTextColor = theme.palette.mode === 'light' ? 'text.primary' : statusStyle.dot;
                                    const {dateStr, timeStr, venueName, hasFloorMap, floorMapName} =
                                        getEventTableDetails(event, venueNameMap, floorMapNameMap);
                                    const mapColor = hasFloorMap ? 'statusActive' : 'statusDisabled';

                                    return (
                                        <Box
                                            key={event.id}
                                            onClick={() => navigate(`/operations/tables/events/${event.id}/manage`)}
                                            sx={{
                                                position: 'relative',
                                                p: 2,
                                                pr: 5,
                                                borderRadius: 2.5,
                                                bgcolor: 'background.paper',
                                                border: '1px solid',
                                                borderColor: 'rgba(91, 140, 255, 0.15)',
                                                cursor: 'pointer',
                                                transition: 'all 0.25s ease',
                                                boxShadow: '0 4px 20px rgba(91, 140, 255, 0.08)',
                                                '&:hover': {
                                                    borderColor: 'rgba(91, 140, 255, 0.35)',
                                                    boxShadow: '0 6px 28px rgba(91, 140, 255, 0.18)',
                                                    transform: 'translateY(-1px)',
                                                },
                                                '&::before': {
                                                    content: '""',
                                                    position: 'absolute',
                                                    inset: 0,
                                                    borderRadius: 'inherit',
                                                    padding: '1px',
                                                    background: 'linear-gradient(135deg, rgba(91,140,255,0.12), rgba(124,92,252,0.08))',
                                                    WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                                                    WebkitMaskComposite: 'xor',
                                                    maskComposite: 'exclude',
                                                    pointerEvents: 'none',
                                                },
                                            }}
                                        >
                                            <Typography variant='body1' sx={{fontWeight: 700, color: 'text.primary', mb: 1.5, fontSize: '0.95rem'}}>
                                                {event.name}
                                            </Typography>

                                            <Box sx={{display: 'flex', alignItems: 'center', gap: 1, mb: 0.75}}>
                                                <CalendarMonthOutlined sx={{fontSize: 15, color: 'text.disabled', flexShrink: 0}} />
                                                <Typography variant='body2' sx={{color: 'text.secondary', fontSize: '0.8rem'}}>
                                                    {dateStr}
                                                </Typography>
                                            </Box>

                                            <Box sx={{display: 'flex', alignItems: 'center', gap: 1, mb: 0.75}}>
                                                <AccessTimeOutlined sx={{fontSize: 15, color: 'text.disabled', flexShrink: 0}} />
                                                <Typography variant='body2' sx={{color: 'text.secondary', fontSize: '0.8rem'}}>
                                                    {timeStr}
                                                </Typography>
                                            </Box>

                                            <Box sx={{display: 'flex', alignItems: 'center', gap: 1, mb: 1.25}}>
                                                <PlaceOutlined sx={{fontSize: 15, color: 'text.disabled', flexShrink: 0}} />
                                                <Typography variant='body2' sx={{color: 'text.secondary', fontSize: '0.8rem'}}>
                                                    {venueName}
                                                </Typography>
                                            </Box>

                                            <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.5}}>
                                                <Box sx={{
                                                    display: 'inline-flex', alignItems: 'center', gap: 0.6,
                                                    px: 1.25, py: 0.4, borderRadius: 1.5, bgcolor: statusStyle.bg,
                                                }}>
                                                    <Box sx={{width: 7, height: 7, borderRadius: '50%', bgcolor: statusStyle.dot, flexShrink: 0, boxShadow: `0 0 4px ${statusStyle.dot}40`}} />
                                                    <Typography variant='caption' sx={{fontWeight: 600, fontSize: '0.65rem', letterSpacing: '0.3px', color: statusTextColor, textTransform: 'uppercase', lineHeight: 1}}>
                                                        {statusStyle.label}
                                                    </Typography>
                                                </Box>

                                                <Box sx={{
                                                    display: 'inline-flex', alignItems: 'center', gap: 0.5,
                                                    px: 1.25, py: 0.4, borderRadius: 1.5,
                                                    bgcolor: hasFloorMap ? 'rgba(76, 175, 80, 0.12)' : 'rgba(158, 158, 158, 0.10)',
                                                }}>
                                                    <MapOutlined sx={{fontSize: 12, color: mapColor}} />
                                                    <Typography variant='caption' sx={{fontWeight: 600, fontSize: '0.65rem', color: mapColor, textTransform: 'uppercase', lineHeight: 1}}>
                                                        {floorMapName}
                                                    </Typography>
                                                </Box>
                                            </Box>

                                            <ChevronRight sx={{
                                                position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                                                fontSize: 22, color: 'text.disabled', opacity: 0.6,
                                            }} />
                                        </Box>
                                    );
                                })}
                            </Stack>
                        ) : (
                            <EventsTable
                                events={processedEvents}
                                venueNameMap={venueNameMap}
                                floorMapNameMap={floorMapNameMap}
                                isLoading={false}
                                isError={false}
                                error={null}
                                onRefetch={refetch}
                                onEventClick={(eventId) => navigate(`/operations/tables/events/${eventId}/manage`)}
                            />
                        )}
                </PageScrollArea>
            )}

            {/* Mobile bottom navigation */}
            {isMobile && (
                <MobileBottomNav
                    value={null}
                    isMenuActive={isDrawerOpen}
                    onChange={handleMobileNavChange}
                />
            )}
        </PageShell>
    );
}

export default TablesPage;
