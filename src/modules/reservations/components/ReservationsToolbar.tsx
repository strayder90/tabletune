import {memo} from 'react';
import {Box, Button, Stack} from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';

import MobileFilterButton from '@modules/app/components/MobileFilterButton';
import OperationsTabs from '@modules/app/components/OperationsTabs';
import EventSelector from '@modules/reservations/components/EventSelector';
import ReservationSearch from '@modules/reservations/components/ReservationSearch';
import ReservationWorkDate from '@modules/reservations/components/ReservationWorkDate';
import StatCards from '@modules/reservations/components/StatCards';
import type {useReservationsPage} from '@modules/reservations/hooks/useReservationsPage';
import type {StatsData, TabType} from '@modules/reservations/types';
import type {Event} from '@/types/firestore';

interface ReservationsToolbarProps extends Pick<ReturnType<typeof useReservationsPage>, 'mode' | 'operations'> {
    isMobile: boolean;
    filtersOpen: boolean;
    onOpenFilters: () => void;
    search: string;
    onSearch: (search: string) => void;
    /** The day of the list; missing on the event tab. */
    workDate?: string;
    onWorkDate: (date: string) => void;
    /** The events to choose from; missing when there is nothing to choose. */
    events?: Event[];
    selectedEventId: string | null;
    onEvent: (id: string | null) => void;
    /** Missing for people who may not add reservations. */
    onAdd?: () => void;
    stats: StatsData;
    activeTab: TabType;
    onStatus: (tab: TabType) => void;
    onOperationsTab: () => void;
}

/** Everything above the list of reservations: day or event, filters, Add Reservation and the status cards. */
function ReservationsToolbar({
    mode, operations, isMobile, filtersOpen, onOpenFilters, search, onSearch, workDate, onWorkDate, events, selectedEventId, onEvent, onAdd,
    stats, activeTab, onStatus, onOperationsTab,
}: ReservationsToolbarProps) {
    // Icon and label stay visible on phones, in a smaller size. The button is never repeated in the filter sheet.
    const addButton = onAdd && (
        <Button
            variant='contained'
            size='medium'
            onClick={onAdd}
            sx={{
                whiteSpace: 'nowrap',
                fontWeight: 600,
                borderRadius: 1.5,
                px: {xs: 1.25, md: 2.5},
                minWidth: {xs: 44, md: 'auto'},
                height: {xs: 44, md: 'auto'},
                flexShrink: 0,
                ml: 'auto',
                fontSize: {xs: '0.75rem', md: '0.875rem'},
                background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                '&:hover': {
                    background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                    boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
                },
                textTransform: 'none' as const,
            }}
        >
            <Box component='span' sx={{display: 'inline-flex', alignItems: 'center', gap: {xs: 0.5, md: 1}}}>
                <AddRounded sx={{fontSize: {xs: '18px', md: '22px'}}} />
                Add Reservation
            </Box>
        </Button>
    );

    return (
        <>
            {operations.showTabs && (
                <Box sx={{mb: 2}}>
                    <OperationsTabs mode={mode} operations={operations} onChange={onOperationsTab} />
                </Box>
            )}
            {isMobile ? (
                <Stack direction='row' sx={{display: {xs: 'flex', sm: 'none'}, gap: 1.5, width: '100%', minWidth: 0, mb: 2}}>
                    <MobileFilterButton testId='reservations-filters-open' expanded={filtersOpen} onClick={onOpenFilters} />
                    {addButton}
                </Stack>
            ) : (
                <Box sx={{display: 'flex', gap: 2, mb: 2, alignItems: 'center'}}>
                    <ReservationSearch value={search} onChange={onSearch} sx={{width: {xs: '100%', md: '300px'}}} />
                    {workDate && <ReservationWorkDate date={workDate} onChange={onWorkDate} />}
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5, flex: 1}}>
                        {events && <EventSelector events={events} selectedEventId={selectedEventId} onChange={onEvent} />}
                        {addButton}
                    </Box>
                </Box>
            )}
            <StatCards stats={stats} activeTab={activeTab} onSelect={onStatus} />
        </>
    );
}

// Opening a form or the details of a reservation changes nothing up here.
export default memo(ReservationsToolbar);
