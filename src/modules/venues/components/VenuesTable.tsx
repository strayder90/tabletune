import {
    Box,
    Chip,
    IconButton,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Tooltip,
    Typography,
} from '@mui/material';
import {CalendarMonthOutlined, ChevronRight, EditOutlined, PlaceOutlined} from '@mui/icons-material';
import type {Timestamp} from 'firebase/firestore';

import type {VenuesTableProps} from '../types';

const VENUE_TYPE_COLORS: Record<string, string> = {
    nightclub: '#8B5CF6',
    restaurant: '#F59E0B',
    bar: '#3B82F6',
    lounge: '#EC4899',
    catering: '#10B981',
};

const headerCellSx = {
    fontWeight: 600,
    color: 'text.secondary',
    fontSize: '0.75rem',
    letterSpacing: '0.5px',
    textTransform: 'uppercase' as const,
};

function VenueTypeChip({type}: {type: string}) {
    const color = VENUE_TYPE_COLORS[type.toLowerCase()] || '#CBD5E1';

    return (
        <Chip
            label={type}
            size='small'
            sx={{
                color,
                fontWeight: 600,
                fontSize: '0.75rem',
                backgroundColor: `${color}18`,
                border: `1px solid ${color}30`,
                borderRadius: 1,
                textTransform: 'capitalize' as const,
                height: 26,
            }}
        />
    );
}

function ActiveDot({active}: {active: boolean}) {
    const color = active ? '#22c55e' : '#ef4444';

    return (
        <Box
            sx={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                bgcolor: color,
                boxShadow: `0 0 8px ${color}80`,
                animation: active ? 'pulse 2s infinite' : undefined,
                '@keyframes pulse': {
                    '0%, 100%': {opacity: 1},
                    '50%': {opacity: 0.5},
                },
            }}
        />
    );
}

function formatDateOrDash(createdAt: Timestamp, updatedAt: Timestamp): string {
    const created = createdAt.toDate().getTime();
    const updated = updatedAt.toDate().getTime();

    // Firestore server timestamps are sentinel values on creation;
    // if updated equals created, nothing was changed
    if (Math.abs(updated - created) < 1000) {
        return '—';
    }

    return updatedAt.toDate().toLocaleDateString('en-GB');
}

function VenuesTable({venues, onVenueClick, isLoading, error, selectedVenueId, onEditVenue}: VenuesTableProps) {
    if (error) return null;

    if (isLoading) return null;

    const formatDate = (timestamp: Timestamp): string => {
        return timestamp.toDate().toLocaleDateString('en-GB');
    };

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
            <Table sx={{minWidth: 750}}>
                <TableHead
                    sx={{
                        '&& .MuiTableRow-root': {
                            bgcolor: 'rgba(18, 22, 33, 0.85)',
                        },
                    }}
                >
                    <TableRow
                        sx={{
                            '& .MuiTableCell-root': {px: 3},
                        }}
                    >
                        <TableCell sx={headerCellSx}>
                            Venue Name
                        </TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>
                            Type
                        </TableCell>
                        <TableCell
                            sx={{
                                ...headerCellSx,
                                textAlign: 'center',
                                display: {xs: 'none', md: 'table-cell'},
                            }}
                        >
                            Address
                        </TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>
                            Created
                        </TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>
                            Updated
                        </TableCell>
                        <TableCell sx={{...headerCellSx, textAlign: 'center'}}>
                            Active
                        </TableCell>
                        <TableCell sx={{width: 40}} />
                    </TableRow>
                </TableHead>
                <TableBody>
                    {venues.map((venue, index) => {
                        const isSelected = selectedVenueId === venue.id;

                        return (
                            <TableRow
                                key={venue.id}
                                hover
                                onClick={() => onVenueClick(venue.id)}
                                selected={isSelected}
                                sx={{
                                    cursor: 'pointer',
                                    '& .MuiTableCell-root': {px: 3},
                                    '&:hover': {
                                        bgcolor: 'rgba(91, 140, 255, 0.04)',
                                        '& .MuiSvgIcon-root': {opacity: 1},
                                        '& .edit-icon': {opacity: 1},
                                    },
                                    borderBottom: index < venues.length - 1 ? '1px solid' : 'none',
                                    borderColor: 'rgba(255, 255, 255, 0.04)',
                                    transition: 'background-color 0.2s ease',
                                    ...(isSelected && {
                                        bgcolor: 'rgba(91, 140, 255, 0.08) !important',
                                        '& .MuiSvgIcon-root': {opacity: 1},
                                    }),
                                }}
                            >
                                <TableCell>
                                    <Typography variant='body2' sx={{fontWeight: 600, color: 'text.primary'}}>
                                        {venue.name}
                                    </Typography>
                                </TableCell>
                                <TableCell sx={{textAlign: 'center'}}>
                                    <VenueTypeChip type={venue.type} />
                                </TableCell>
                                <TableCell sx={{textAlign: 'center', display: {xs: 'none', md: 'table-cell'}}}>
                                    <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5}}>
                                        <PlaceOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                        <Typography variant='body2' color='text.secondary'>
                                            {venue.address}
                                        </Typography>
                                    </Box>
                                </TableCell>
                                <TableCell sx={{textAlign: 'center'}}>
                                    <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5}}>
                                        <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                        <Typography variant='body2' color='text.disabled'>
                                            {formatDate(venue.createdAt)}
                                        </Typography>
                                    </Box>
                                </TableCell>
                                <TableCell sx={{textAlign: 'center'}}>
                                    <Typography variant='body2' color='text.disabled'>
                                        {formatDateOrDash(venue.createdAt, venue.updatedAt)}
                                    </Typography>
                                </TableCell>
                                <TableCell sx={{textAlign: 'center'}}>
                                    <Box sx={{display: 'inline-flex', alignItems: 'center'}}>
                                        <ActiveDot active={venue.active} />
                                    </Box>
                                </TableCell>
                                <TableCell sx={{width: 40, textAlign: 'right'}}>
                                    {onEditVenue && (
                                        <Tooltip title='Edit venue'>
                                            <IconButton
                                                size='small'
                                                className='edit-icon'
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onEditVenue(venue);
                                                }}
                                                sx={{
                                                    opacity: isSelected ? 1 : 0,
                                                    transition: 'opacity 0.2s ease',
                                                    color: 'primary.main',
                                                }}
                                            >
                                                <EditOutlined fontSize='small' />
                                            </IconButton>
                                        </Tooltip>
                                    )}
                                    <ChevronRight
                                        sx={{
                                            fontSize: 20,
                                            color: 'text.disabled',
                                            opacity: isSelected ? 1 : 0.3,
                                            transition: 'opacity 0.2s ease',
                                            display: onEditVenue ? {xs: 'none', md: 'inline'} : 'inline',
                                        }}
                                    />
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </TableContainer>
    );
}

export default VenuesTable;
