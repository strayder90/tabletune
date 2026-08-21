import React from 'react';
import {
    Alert,
    Box,
    Button,
    Paper,
    Skeleton,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material';
import {ChevronRight, EventOutlined} from '@mui/icons-material';

import type {EventsTableProps} from '@modules/tables/types';
import {formatDateMedium} from '@utils/date-utils';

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

const headerCellSx = {
    fontWeight: 600,
    color: 'text.secondary',
    fontSize: '0.75rem',
    letterSpacing: '0.5px',
    textTransform: 'uppercase' as const,
};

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
        return (
            <TableContainer
                component={Paper}
                sx={{
                    bgcolor: 'background.paper',
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: 'rgba(255, 255, 255, 0.05)',
                    overflow: 'hidden',
                }}
            >
                <Table>
                    <TableHead
                        sx={{
                            '&& .MuiTableRow-root': {
                                bgcolor: 'rgba(18, 22, 33, 0.85)',
                            },
                        }}
                    >
                        <TableRow
                            sx={{
                                '& .MuiTableCell-root': {px: 1.5, py: 2},
                            }}
                        >
                            <TableCell sx={headerCellSx}>Event Name</TableCell>
                            <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Date</TableCell>
                            <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Time</TableCell>
                            <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Status</TableCell>
                            <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Venue</TableCell>
                            <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Floor Map</TableCell>
                            <TableCell sx={{width: 40}} />
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {Array.from({length: 4}).map((_, index) => (
                            <TableRow key={index}>
                                <TableCell><Skeleton variant='text' width={140} /></TableCell>
                                <TableCell sx={{textAlign: 'center'}}><Skeleton variant='text' width={100} /></TableCell>
                                <TableCell sx={{textAlign: 'center'}}><Skeleton variant='text' width={60} /></TableCell>
                                <TableCell sx={{textAlign: 'center'}}><Skeleton variant='rounded' width={80} height={24} /></TableCell>
                                <TableCell sx={{textAlign: 'center'}}><Skeleton variant='text' width={100} /></TableCell>
                                <TableCell sx={{textAlign: 'center'}}><Skeleton variant='rounded' width={50} height={24} /></TableCell>
                                <TableCell sx={{textAlign: 'center'}}><Skeleton variant='text' width={20} /></TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        );
    }

    // ── Error state ──
    if (isError) {
        return (
            <Alert
                severity='error'
                action={
                    <Button color='inherit' size='small' onClick={onRefetch}>
                        Retry
                    </Button>
                }
                sx={{borderRadius: 2}}
            >
                {error?.message || 'Failed to load events'}
            </Alert>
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
        <TableContainer
            component={Paper}
            sx={{
                bgcolor: 'background.paper',
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'rgba(255, 255, 255, 0.05)',
                overflow: 'hidden',
            }}
        >
            <Table sx={{minWidth: 850}}>
                <TableHead
                    sx={{
                        '&& .MuiTableRow-root': {
                            bgcolor: 'rgba(18, 22, 33, 0.85)',
                        },
                    }}
                >
                    <TableRow
                        sx={{
                            '& .MuiTableCell-root': {px: 1.5, py: 2},
                        }}
                    >
                        <TableCell sx={headerCellSx}>Event Name</TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Date</TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Time</TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Status</TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Venue</TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>Floor Map</TableCell>
                        <TableCell sx={{width: 40}} />
                    </TableRow>
                </TableHead>
                <TableBody>
                    {events.map((event, index) => {
                        const statusKey = event.status as keyof typeof STATUS_STYLE;
                        const statusStyle = STATUS_STYLE[statusKey] ?? STATUS_STYLE.draft;
                        const statusTextColor = STATUS_TEXT_COLOR[statusKey] ?? '#F59E0B';

                        const dateStr = formatDateMedium(event.startDate);
                        const timeStr = event.startDate.includes('T')
                            ? (event.startDate.split('T')[1]?.slice(0, 5) || '—')
                            : '—';
                        const venueName = venueNameMap[event.venueId] || '—';
                        const hasFloorMap = Boolean(event.floorMapSnapshotId);
                        const floorMapName = hasFloorMap
                            ? (floorMapNameMap[event.floorMapSnapshotId!] ?? 'Yes')
                            : 'No';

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
                                    <Box
                                        sx={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 0.75,
                                            px: 1.25,
                                            py: 0.5,
                                            borderRadius: 1.5,
                                            bgcolor: statusStyle.bg,
                                        }}
                                    >
                                        <Box
                                            sx={{
                                                width: 8,
                                                height: 8,
                                                borderRadius: '50%',
                                                bgcolor: statusStyle.dot,
                                                flexShrink: 0,
                                                boxShadow: `0 0 4px ${statusStyle.dot}40`,
                                            }}
                                        />
                                        <Typography
                                            variant='caption'
                                            sx={{
                                                fontWeight: 600,
                                                fontSize: '0.7rem',
                                                letterSpacing: '0.3px',
                                                color: statusTextColor,
                                                textTransform: 'uppercase' as const,
                                                lineHeight: 1,
                                            }}
                                        >
                                            {statusStyle.label}
                                        </Typography>
                                    </Box>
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
                </TableBody>
            </Table>
        </TableContainer>
    );
}

export default EventsTable;
