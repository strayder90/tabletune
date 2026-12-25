import {
    Box,
    Button,
    Typography,
} from '@mui/material';
import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import CalendarTodayRounded from '@mui/icons-material/CalendarTodayRounded';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EventOutlined from '@mui/icons-material/EventOutlined';
import FlagOutlined from '@mui/icons-material/FlagOutlined';
import LayersOutlined from '@mui/icons-material/LayersOutlined';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';

import AppBanner from '@modules/app/components/AppBanner';
import DataTable from '@modules/app/components/DataTable';
import type {DataColumn} from '@modules/app/components/DataTable';
import ListPagination from '@modules/app/components/ListPagination';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import StatusPill from '@modules/app/components/StatusPill';
import type {EventsTableProps} from '@modules/tables/types';
import {getEventStatusStyle, getEventTableDetails} from '@modules/tables/utils/eventStatusStyle';
import type {Event} from '@/types/firestore';
import {activeStatusColor} from '@utils/mui/colorTokens';

function EventsTable({
    events,
    venueNameMap,
    floorMapNameMap,
    isLoading,
    isError,
    error,
    onRefetch,
    onEventClick,
}: EventsTableProps) {
    // ── Loading state ──
    if (isLoading) {
        return <LoadingSpinner />;
    }

    // ── Error state ──
    if (isError) {
        return (
            <AppBanner
                severity='error'
                action={
                    <Button color='inherit' size='small' onClick={onRefetch}>
                        Retry
                    </Button>
                }
            >
                {error?.message || 'Failed to load events'}
            </AppBanner>
        );
    }

    // ── Empty state ──
    if (!events || events.length === 0) {
        return (
            <Box sx={{textAlign: 'center', py: 8}}>
                <EventOutlined sx={{fontSize: 48, color: 'text.disabled', mb: 1}} />
                <Typography variant='h6' sx={{color: 'text.secondary', mb: 0.5}}>
                    No events found
                </Typography>
                <Typography variant='body2' sx={{color: 'text.disabled'}}>
                    Create an event first to start managing tables
                </Typography>
            </Box>
        );
    }

    // ── Data state ──
    const detailsOf = (event: Event) => getEventTableDetails(event, venueNameMap, floorMapNameMap);

    const columns: DataColumn<Event>[] = [
        {label: 'Event Name', render: (event) => event.name},
        {label: 'Date', Icon: CalendarTodayRounded, render: (event) => detailsOf(event).dateStr},
        {label: 'Time', Icon: AccessTimeRounded, render: (event) => detailsOf(event).timeStr},
        {label: 'Venue', from: 'md', Icon: StorefrontOutlined, render: (event) => detailsOf(event).venueName},
        {
            label: 'Floor Map',
            Icon: LayersOutlined,
            render: (event) => {
                const {hasFloorMap, floorMapName} = detailsOf(event);

                return <StatusPill dot={false} label={floorMapName} color={activeStatusColor(hasFloorMap)} />;
            },
        },
        {
            label: 'Status',
            Icon: FlagOutlined,
            render: (event) => {
                const {label, dot} = getEventStatusStyle(event.status);

                return <StatusPill label={label} color={dot} />;
            },
        },
        {label: '', render: () => <ChevronRight sx={{display: 'block', ml: 'auto', fontSize: 22}} />},
    ];

    return (
        <>
            <DataTable
                columns={columns}
                rows={events}
                getRowKey={(event) => event.id}
                getRowColor={(event) => getEventStatusStyle(event.status).dot}
                onRowClick={(event) => onEventClick(event.id)}
            />
            <ListPagination total={events.length} noun='event' />
        </>
    );
}

export default EventsTable;
