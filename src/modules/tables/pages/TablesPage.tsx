import React, {useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    CircularProgress,
    Container,
    Divider,
    IconButton,
    InputAdornment,
    Stack,
    Tab,
    Tabs,
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
    type Theme,
} from '@mui/material';
import {
    AccessTimeOutlined,
    ArrowBackRounded,
    BoltOutlined,
    CalendarMonthOutlined,
    ChevronRight,
    EventOutlined,
    InfoOutlined,
    MapOutlined,
    MenuOutlined,
    PlaceOutlined,
    SearchRounded,
} from '@mui/icons-material';

import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {MOBILE_NAV_LIFT, MOBILE_NAV_LIFT_FALLBACK} from '@utils/layout/constants';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useEventsByVenue} from '@/hooks/events.hooks';
import {useVenuesByOwner} from '@/hooks/venues.hooks';
import {useFloorMapsByVenue} from '@/hooks/floorMaps.hooks';
import EventsTable from '@modules/tables/components/EventsTable';

const STATUS_STYLE = {
    draft: {dot: '#F59E0B', bg: 'rgba(245, 158, 11, 0.12)', label: 'Draft'},
    confirmed: {dot: '#4CAF50', bg: 'rgba(76, 175, 80, 0.12)', label: 'Confirmed'},
    completed: {dot: '#2196F3', bg: 'rgba(33, 150, 243, 0.12)', label: 'Completed'},
    cancelled: {dot: '#9E9E9E', bg: 'rgba(158, 158, 158, 0.10)', label: 'Cancelled'},
} as const;

const STATUS_TEXT_COLOR: Record<string, string> = {
    draft: '#F59E0B',
    confirmed: '#4CAF50',
    completed: '#2196F3',
    cancelled: '#9E9E9E',
};

function TablesPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();

    const user = useAppSelector(selectUser);
    const {id: venueId} = useActiveVenue();

    const {
        data: eventsData,
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useEventsByVenue(venueId);

    const {data: venuesData} = useVenuesByOwner(user?.uid);

    const venueNameMap = useMemo<Record<string, string>>(() => {
        const map: Record<string, string> = {};

        if (venuesData) {
            for (const v of venuesData) {
                map[v.id] = v.name;
            }
        }

        return map;
    }, [venuesData]);

    const {data: floorMapsData} = useFloorMapsByVenue(venueId);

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

    const todayISO = useMemo(() => new Date().toISOString().slice(0, 10), []);

    const processedEvents = useMemo(() => {
        if (!eventsData) return [];

        let filtered = [...eventsData];

        // Tab filter
        if (tabValue === 0) {
            // Today: show active events only
            filtered = filtered.filter(e => e.isActive === true);
        } else {
            // All Events: show upcoming events only (today + future), exclude past
            filtered = filtered.filter(e => {
                // Compare date part — handles both ISO and legacy DD/MM/YYYY
                const datePart = e.startDate.slice(0, 10);

                if (datePart.includes('/')) {
                    const [d, m, y] = datePart.split('/');

                    return `${y}-${m}-${d}` >= todayISO;
                }

                return datePart >= todayISO;
            });
        }

        // Search filter (case-insensitive on name)
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            filtered = filtered.filter(e => e.name.toLowerCase().includes(q));
        }

        // Sort by startDate ascending
        filtered.sort((a, b) => a.startDate.localeCompare(b.startDate));

        return filtered;
    }, [eventsData, tabValue, searchQuery, todayISO]);

    // ── Error state ──
    if (isError && !isLoading) {
        return (
            <Box
                sx={{
                    minHeight: '100vh',
                    pb: {xs: [MOBILE_NAV_LIFT_FALLBACK, MOBILE_NAV_LIFT], md: 0},
                    background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
                }}
            >
                <Container maxWidth='lg' sx={{py: {xs: 3, md: 4}}}>
                    <Box
                        sx={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            minHeight: '60vh',
                            gap: 2,
                            textAlign: 'center',
                        }}
                    >
                        <Typography variant='h5' sx={{fontWeight: 600, color: 'text.primary'}}>
                            Error loading events
                        </Typography>
                        <Typography variant='body2' color='text.secondary'>
                            {error?.message || 'Something went wrong'}
                        </Typography>
                        <Button variant='contained' onClick={() => refetch()}>
                            Retry
                        </Button>
                    </Box>
                </Container>
            </Box>
        );
    }

    return (
<Box
                    sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']},
                        overflow: 'hidden',
                        background: 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)',
                    }}
>
                    {/* Fixed header section — search + tabs stay visible while cards scroll */}
                    <Box sx={{flexShrink: 0, overflow: 'visible'}}>
                <Container maxWidth='lg' sx={[{pt: {xs: 2, md: 3}}, {pt: {xs: 'calc(16px + env(safe-area-inset-top))', md: 3}}]}>
                    {/* Header */}
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            mb: '5px',
                            gap: 1,
                        }}
                    >
                        <IconButton onClick={() => navigate(-1)} sx={{color: 'text.secondary'}}>
                            <ArrowBackRounded />
                        </IconButton>
                        <Typography
                            variant='h4'
                            sx={{
                                fontWeight: 700,
                                fontSize: {xs: '1.35rem', md: '1.75rem'},
                                flex: 1,
                            }}
                        >
                            Tables
                        </Typography>
                        <IconButton onClick={toggleDrawer} sx={{display: {xs: 'none', md: 'inline-flex'}, color: 'text.secondary'}}>
                            <MenuOutlined />
                        </IconButton>
                    </Box>

                    {/* Description */}
                    <Typography variant='body1' sx={{mb: '5px', color: 'rgba(255, 255, 255, 0.25)'}}>
                        Pick an event to manage it&apos;s tables.
                    </Typography>

                    {/* Divider */}
                    <Divider sx={{mb: '10px', borderColor: 'rgba(255, 255, 255, 0.08)'}} />

                    {/* Search + tabs — only when not loading */}
                    {!isLoading && (<>
                    {/* Mobile search — full width on xs only */}
                    <TextField
                        size='small'
                        placeholder='Search events...'
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        fullWidth
                        data-testid='search-mobile'
                        sx={(theme: Theme) => ({
                            display: {xs: 'flex', sm: 'none'},
                            '& .MuiOutlinedInput-root': {
                                height: {xs: '44px', md: '42px'},
                                borderRadius: '14px',
                                backgroundColor: theme.palette.backgroundInput,
                                '& fieldset': {borderColor: theme.palette.borderPrimary},
                                '&:hover fieldset': {borderColor: theme.palette.borderLight},
                                '&.Mui-focused fieldset': {borderColor: theme.palette.borderFocus},
                            },
                            '& .MuiInputBase-input': {
                                color: theme.palette.text.primary,
                                fontSize: '14px',
                                '&::placeholder': {color: theme.palette.textMuted, opacity: 1},
                            },
                            '& input:-webkit-autofill': {
                                WebkitBoxShadow: `0 0 0 30px ${theme.palette.backgroundInput} inset !important`,
                                WebkitTextFillColor: `${theme.palette.text.primary} !important`,
                            },
                        })}
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position='start'>
                                        <SearchRounded sx={(theme: Theme) => ({fontSize: '18px', color: theme.palette.textMuted, mr: 1.5})} />
                                    </InputAdornment>
                                ),
                            },
                        }}
                    />

                    {/* Desktop search — left-aligned, normal width */}
                    <TextField
                        size='small'
                        placeholder='Search events...'
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        data-testid='search-desktop'
                        sx={(theme: Theme) => ({
                            display: {xs: 'none', sm: 'flex'},
                            width: 300,
                            '& .MuiOutlinedInput-root': {
                                height: {xs: '44px', md: '42px'},
                                borderRadius: '14px',
                                backgroundColor: theme.palette.backgroundInput,
                                '& fieldset': {borderColor: theme.palette.borderPrimary},
                                '&:hover fieldset': {borderColor: theme.palette.borderLight},
                                '&.Mui-focused fieldset': {borderColor: theme.palette.borderFocus},
                            },
                            '& .MuiInputBase-input': {
                                color: theme.palette.text.primary,
                                fontSize: '14px',
                                '&::placeholder': {color: theme.palette.textMuted, opacity: 1},
                            },
                            '& input:-webkit-autofill': {
                                WebkitBoxShadow: `0 0 0 30px ${theme.palette.backgroundInput} inset !important`,
                                WebkitTextFillColor: `${theme.palette.text.primary} !important`,
                            },
                        })}
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position='start'>
                                        <SearchRounded sx={(theme: Theme) => ({fontSize: '18px', color: theme.palette.textMuted, mr: 1.5})} />
                                    </InputAdornment>
                                ),
                            },
                        }}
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
                            <Tab label='Upcoming' icon={<BoltOutlined sx={{fontSize: 16}} />} iconPosition='start' />
                            <Tab label='All Events' icon={<EventOutlined sx={{fontSize: 16}} />} iconPosition='start' />
                        </Tabs>
                    </Box>
                    </>)}
                </Container>
            </Box>

            {/* No active events info banner */}
            {!isLoading && !isFetching && eventsData !== undefined && tabValue === 0 && processedEvents.length === 0 && !searchQuery.trim() && (
                <Container maxWidth='lg' sx={{pt: 2.5}}>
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
                            Set an event to active state in order to display it here.
                        </Typography>
                    </Alert>
                </Container>
            )}

            {/* Loading spinner */}
            {isLoading && (
                <Box sx={{display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1}}>
                    <CircularProgress size={40} sx={{color: 'primary.main'}} />
                </Box>
            )}

            {/* Empty state — NOT scrollable, centered vertically */}
            {!isLoading && !isFetching && eventsData && (eventsData.length === 0 || processedEvents.length === 0) && (
                <Box sx={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', pb: {xs: [MOBILE_NAV_LIFT_FALLBACK, MOBILE_NAV_LIFT], md: 0}}}>
                    <Container maxWidth='lg'>
                        <Box
                            sx={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 2,
                                textAlign: 'center',
                            }}
                        >
                            <EventOutlined sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4}} />
                            <Typography
                                sx={(theme: Theme) => ({
                                    fontSize: '18px',
                                    fontWeight: 600,
                                    color: theme.palette.text.secondary,
                                })}
                            >
                                No events found
                            </Typography>
                            <Typography
                                sx={(theme: Theme) => ({
                                    fontSize: '14px',
                                    color: theme.palette.textMuted,
                                    textAlign: 'center',
                                    maxWidth: '320px',
                                })}
                            >
                                Try adjusting the search or tab filter.
                            </Typography>
                        </Box>
                    </Container>
                </Box>
            )}

            {!isLoading && !isFetching && eventsData && eventsData.length > 0 && processedEvents.length > 0 && (
                <Box sx={{flex: 1, overflowY: 'auto', pb: {xs: [MOBILE_NAV_LIFT_FALLBACK, MOBILE_NAV_LIFT], md: 0}}}>
                    <Container maxWidth='lg' sx={{pt: 2.5, pb: {xs: 2, md: 3}}}>
                        {isMobile ? (
                            <Stack spacing={1.5}>
                                {processedEvents.map((event) => {
                                    const statusKey = event.status as keyof typeof STATUS_STYLE;
                                    const statusStyle = STATUS_STYLE[statusKey] ?? STATUS_STYLE.draft;
                                    const statusTextColor = STATUS_TEXT_COLOR[statusKey] ?? '#F59E0B';
                                    const dateStr = new Date(event.startDate).toLocaleDateString('en-GB');
                                    const timeStr = event.startDate.includes('T')
                                        ? (event.startDate.split('T')[1]?.slice(0, 5) || '—')
                                        : '—';
                                    const venueName = venueNameMap[event.venueId] || '—';
                                    const hasFloorMap = Boolean(event.floorMapSnapshotId);
                                    const floorMapName = hasFloorMap
                                        ? (floorMapNameMap[event.floorMapSnapshotId!] ?? 'Yes')
                                        : 'No';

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
                                                    <MapOutlined sx={{fontSize: 12, color: hasFloorMap ? '#4CAF50' : '#9E9E9E'}} />
                                                    <Typography variant='caption' sx={{fontWeight: 600, fontSize: '0.65rem', color: hasFloorMap ? '#4CAF50' : '#9E9E9E', textTransform: 'uppercase', lineHeight: 1}}>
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
                    </Container>
                </Box>
            )}

            {/* Mobile bottom navigation */}
            {isMobile && (
                <MobileBottomNav
                    value='overview'
                    isMenuActive={isDrawerOpen}
                    onChange={(newValue) => {
                        if (newValue === 'menu') {
                            toggleDrawer();
                        } else {
                            closeDrawer();

                            if (newValue === 'events') {
                                navigate('/operations/events');
                            } else if (newValue === 'reservations') {
                                navigate('/operations/reservations');
                            } else {
                                navigate('/dashboard');
                            }
                        }
                    }}
                />
            )}
        </Box>
    );
}

export default TablesPage;
