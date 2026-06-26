import React, {useCallback, useMemo, useState} from 'react';
import {Box, Button, Dialog, DialogContent, TextField, Typography} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import {HomeOutlined} from '@mui/icons-material';
import {useNavigate} from 'react-router-dom';

import SegmentedTabs from '@modules/events/components/SegmentedTabs';
import EventCard from '@modules/events/components/EventCard';
import LoadMoreButton from '@modules/events/components/LoadMoreButton';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import type {EventDisplayData, EventTab} from '@modules/events/types';
import {
    filterEventsBySearch,
    filterEventsByTab,
    getEventsDisplayData,
} from '@modules/events/utils/eventsData';

const TAB_OPTIONS: {value: string; label: string}[] = [
    {value: 'upcoming', label: 'Upcoming'},
    {value: 'all', label: 'All Events'},
    {value: 'past', label: 'Past Events'},
];

const EVENTS_PER_PAGE = 10;

function EventsPage(): React.JSX.Element {
    const navigate = useNavigate();
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const [activeTab, setActiveTab] = useState<EventTab>('upcoming');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const mobileSection = 'events' as const;
    const [visibleCount, setVisibleCount] = useState<number>(EVENTS_PER_PAGE);
    const [floorMapDialogEvent, setFloorMapDialogEvent] = useState<EventDisplayData | null>(null);

    const allEvents = useMemo<EventDisplayData[]>(() => getEventsDisplayData(), []);

    const tabFiltered = useMemo<EventDisplayData[]>(
        () => filterEventsByTab(allEvents, activeTab, new Date()),
        [allEvents, activeTab]
    );

    const searchedEvents = useMemo<EventDisplayData[]>(
        () => filterEventsBySearch(tabFiltered, searchQuery),
        [tabFiltered, searchQuery]
    );

    const visibleEvents = useMemo<EventDisplayData[]>(
        () => searchedEvents.slice(0, visibleCount),
        [searchedEvents, visibleCount]
    );

    const hasMore = visibleCount < searchedEvents.length;

    const handleLoadMore = useCallback(() => {
        setVisibleCount((prev) => prev + EVENTS_PER_PAGE);
    }, []);

    const handleTabChange = useCallback((value: string) => {
        setActiveTab(value as EventTab);
        setVisibleCount(EVENTS_PER_PAGE);
    }, []);

    const handleSearchChange = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            setSearchQuery(e.target.value);
            setVisibleCount(EVENTS_PER_PAGE);
        },
        []
    );

    const handleEventClick = useCallback(
        (event: EventDisplayData): void => {

            if (event.hasFloorMap) {
                navigate('/events/' + event.id + '/floor');
            } else {
                setFloorMapDialogEvent(event);
            }
        },
        [navigate]
    );

    const sectionTitle = useMemo<string>(() => {

        switch (activeTab) {
            case 'upcoming':

                return 'Upcoming Events';
            case 'all':

                return 'All Events';
            case 'past':

                return 'Past Events';
        }
    }, [activeTab]);

    const isEmpty = searchedEvents.length === 0;

    return (
        <Box
            sx={{
                p: {xs: 2, md: 3},
                maxWidth: '1400px',
                mx: 'auto',
                pb: {xs: '80px', sm: 3},
            }}
        >
            {/* Header */}
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    mb: 3,
                    gap: 2,
                }}
            >
                <Typography
                    sx={(theme) => ({
                        fontSize: {xs: '22px', md: '28px'},
                        fontWeight: 700,
                        lineHeight: 1,
                        color: theme.palette.text.primary,
                    })}
                >
                    Events Management
                </Typography>

                <Box sx={{display: 'flex', gap: 1.5, alignItems: 'center'}}>
                <Button
                    variant='contained'
                    size='medium'
                    startIcon={<HomeOutlined/>}
                    onClick={() => navigate('/dashboard')}
                    sx={{
                        display: {xs: 'none', md: 'inline-flex'},
                        textTransform: 'none',
                        fontWeight: 600,
                        borderRadius: 1.5,
                        px: 2.5,
                        background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                        boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                        '&:hover': {
                            background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                            boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
                        },
                    }}
                >
                    Dashboard
                </Button>
                <Button
                    variant='contained'
                    startIcon={<AddRoundedIcon sx={{fontSize: '18px'}} />}
                    sx={(theme) => ({
                        whiteSpace: 'nowrap',
                        fontWeight: 600,
                        borderRadius: 1.5,
                        px: 2.5,
                        background: theme.palette.gradientPrimary,
                        boxShadow: theme.shadows[4],
                        '&:hover': {
                            background: theme.palette.gradientPrimary,
                            boxShadow: theme.shadows[8],
                        },
                        textTransform: 'none',
                    })}
                >
                    Add Event
                </Button>
                </Box>
            </Box>

            {/* Segmented Tabs */}
            <Box sx={{mb: {xs: 2, md: 3}}}>
                <SegmentedTabs
                    tabs={TAB_OPTIONS}
                    value={activeTab}
                    onChange={handleTabChange}
                />
            </Box>

            {/* Search + Filter Row */}
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'row',
                    gap: 2,
                    mb: {xs: 2, md: 3},
                    alignItems: 'center',
                }}
            >
                <TextField
                    value={searchQuery}
                    onChange={handleSearchChange}
                    placeholder='Search events...'
                    slotProps={{
                        input: {
                            startAdornment: (
                                <SearchRoundedIcon
                                    sx={(theme) => ({
                                        fontSize: '18px',
                                        color: theme.palette.textMuted,
                                        mr: 1.5,
                                    })}
                                />
                            ),
                        },
                    }}
                    sx={(theme) => ({
                        flex: 1,
                        maxWidth: {md: '300px'},
                        '& .MuiOutlinedInput-root': {
                            height: {xs: '44px', md: '42px'},
                            borderRadius: '14px',
                            backgroundColor: theme.palette.backgroundInput,
                            '& fieldset': {
                                borderColor: theme.palette.borderPrimary,
                            },
                            '&:hover fieldset': {
                                borderColor: theme.palette.borderLight,
                            },
                            '&.Mui-focused fieldset': {
                                borderColor: theme.palette.borderFocus,
                            },
                        },
                        '& .MuiInputBase-input': {
                            color: theme.palette.text.primary,
                            fontSize: '14px',
                            '&::placeholder': {
                                color: theme.palette.textMuted,
                                opacity: 1,
                            },
                        },
                        /* Kill browser autofill blue background */
                        '& input:-webkit-autofill': {
                            WebkitBoxShadow: `0 0 0 30px ${theme.palette.backgroundInput} inset !important`,
                            WebkitTextFillColor: `${theme.palette.text.primary} !important`,
                        },
                    })}
                />


            </Box>

            {/* Section Title */}
            <Typography
                sx={(theme) => ({
                    fontSize: {xs: '16px', md: '24px'},
                    fontWeight: 700,
                    lineHeight: {xs: '22px', md: '30px'},
                    color: theme.palette.text.primary,
                    mb: {xs: 1.5, md: 2},
                })}
            >
                {sectionTitle}
            </Typography>

            {/* Event Cards */}
            {isEmpty ? (
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        py: 8,
                        gap: 2,
                    }}
                >
                    <Typography
                        sx={(theme) => ({
                            fontSize: '18px',
                            fontWeight: 600,
                            color: theme.palette.text.secondary,
                        })}
                    >
                        No events found
                    </Typography>
                    <Typography
                        sx={(theme) => ({
                            fontSize: '14px',
                            color: theme.palette.textMuted,
                            textAlign: 'center',
                            maxWidth: '320px',
                        })}
                    >
                        {searchQuery
                            ? 'Try adjusting your search or filters to find what you\'re looking for.'
                            : 'There are no upcoming events to display in this section.'}
                    </Typography>
                </Box>
            ) : (
                <Box sx={{display: 'flex', flexDirection: 'column', gap: 2}}>
                    {visibleEvents.map((eventItem) => (
                        <EventCard
                            key={eventItem.id}
                            event={eventItem}
                            onClick={() => handleEventClick(eventItem)}
                        />
                    ))}
                </Box>
            )}

            {/* Load More */}
            {hasMore && !isEmpty && (
                <Box sx={{mt: 3}}>
                    <LoadMoreButton onClick={handleLoadMore} />
                </Box>
            )}

            {/* Mobile Bottom Nav */}
            <MobileBottomNav
                value={mobileSection}
                isMenuActive={isDrawerOpen}
                onChange={(newValue) => {

                    if (newValue === 'menu') {
                        toggleDrawer();
                    } else {
                        closeDrawer();
                        navigate('/dashboard');
                    }
                }}
            />

            {/* No Floor Map Dialog */}
            <Dialog
                open={!!floorMapDialogEvent}
                onClose={() => setFloorMapDialogEvent(null)}
                maxWidth='xs'
                fullWidth
                sx={{'& .MuiPaper-root': {borderRadius: '16px', p: 2}}}
            >
                <DialogContent sx={{textAlign: 'center', py: 4}}>
                    <MapOutlinedIcon
                        sx={(theme) => ({
                            fontSize: 48,
                            color: theme.palette.textMuted,
                            mb: 2,
                        })}
                    />
                    <Typography variant='h6' sx={{fontWeight: 600, mb: 1}}>
                        No Floor Map Found
                    </Typography>
                    <Typography
                        variant='body2'
                        sx={(theme) => ({
                            color: theme.palette.text.secondary,
                            mb: 3,
                            px: 2,
                        })}
                    >
                        This event doesn&apos;t have a floor map assigned yet.
                        Please assign a floor map to this event to start managing reservations.
                    </Typography>
                    <Button
                        variant='outlined'
                        onClick={() => setFloorMapDialogEvent(null)}
                        sx={{borderRadius: '12px', textTransform: 'none'}}
                    >
                        Close
                    </Button>
                </DialogContent>
            </Dialog>
        </Box>
    );
}

export default EventsPage;
