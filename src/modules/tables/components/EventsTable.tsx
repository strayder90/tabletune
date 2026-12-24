import React from 'react';
import {
    Box,
    Button,
    TableCell,
    TableRow,
    Typography,
} from '@mui/material';
import {ChevronRight, EventOutlined} from '@mui/icons-material';

import AppBanner from '@modules/app/components/AppBanner';
import DataTable, {CenteredHeaderCell, headerCellSx} from '@modules/app/components/DataTable';
import StatusBadge from '@modules/app/components/StatusBadge';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import type {EventsTableProps} from '@modules/tables/types';
import {getEventStatusStyle, getEventTableDetails} from '@modules/tables/utils/eventStatusStyle';

function EventsTable({
    events,
    venueNameMap,
    floorMapNameMap,
    isLoading,
    isError,
    error,
    onRefetch,
    onEventClick,
}: EventsTableProps): React.JSX.Element {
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
    return (
        <>
            <DataTable header={(
                <>
                    <TableCell sx={headerCellSx}>Event Name</TableCell>
                    <CenteredHeaderCell>Date</CenteredHeaderCell>
                    <CenteredHeaderCell>Time</CenteredHeaderCell>
                    <CenteredHeaderCell>Status</CenteredHeaderCell>
                    <CenteredHeaderCell>Venue</CenteredHeaderCell>
                    <CenteredHeaderCell>Floor Map</CenteredHeaderCell>
                    <TableCell sx={{width: 40}} />
                </>
            )}>
                {events.map((event, index) => {
                    const statusStyle = getEventStatusStyle(event.status);

                    const {dateStr, timeStr, venueName, hasFloorMap, floorMapName} =
                        getEventTableDetails(event, venueNameMap, floorMapNameMap);

                    return (
                        <TableRow
                            key={event.id}
                            hover
                            onClick={() => onEventClick(event.id)}
                            sx={{
                                cursor: 'pointer',
                                borderBottom: index < events.length - 1 ? '1px solid' : 'none',
                                borderColor: 'rgba(255, 255, 255, 0.04)',
                                '& .MuiSvgIcon-root': {opacity: 0.5},
                                '&:hover .MuiSvgIcon-root': {opacity: 1},
                            }}
                        >
                            <TableCell>
                                <Typography variant='body2' sx={{fontWeight: 600, color: 'text.primary'}}>
                                    {event.name}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Typography variant='body2' sx={{color: 'text.secondary'}}>
                                    {dateStr}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Typography variant='body2' sx={{color: 'text.secondary'}}>
                                    {timeStr}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <StatusBadge
                                    label={statusStyle.label}
                                    dot={statusStyle.dot}
                                    background={statusStyle.bg}
                                    color={statusStyle.dot}
                                />
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Typography variant='body2' sx={{color: 'text.secondary'}}>
                                    {venueName}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Box
                                    sx={{
                                        display: 'inline-flex',
                                        px: 1.25,
                                        py: 0.5,
                                        borderRadius: 1.5,
                                        bgcolor: hasFloorMap
                                            ? 'rgba(76, 175, 80, 0.12)'
                                            : 'rgba(158, 158, 158, 0.10)',
                                    }}
                                >
                                    <Typography
                                        variant='caption'
                                        sx={{
                                            fontWeight: 600,
                                            fontSize: '0.7rem',
                                            letterSpacing: '0.3px',
                                            color: hasFloorMap ? '#4CAF50' : '#9E9E9E',
                                            textTransform: 'uppercase' as const,
                                            lineHeight: 1,
                                        }}
                                    >
                                        {floorMapName}
                                    </Typography>
                                </Box>
                            </TableCell>
                            <TableCell sx={{width: 40, textAlign: 'center'}}>
                                <ChevronRight sx={{fontSize: 20, color: 'text.disabled'}} />
                            </TableCell>
                        </TableRow>
                    );
                })}
            </DataTable>
        </>
    );
}

export default EventsTable;
