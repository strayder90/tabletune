import React from 'react';
import {Box, Button, Card, CardContent, Chip, Divider, IconButton, Tooltip, Typography} from '@mui/material';
import Apartment from '@mui/icons-material/Apartment';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EditOutlined from '@mui/icons-material/EditOutlined';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';

import {raisedActionSx} from '@utils/mui/formButtonSx';
import type {VenueCardProps} from '@modules/venues/types';
import {formatDateTime} from '@utils/date-utils';

const VENUE_TYPE_COLORS: Record<string, string> = {
    nightclub: '#8B5CF6',
    restaurant: '#F59E0B',
    bar: '#3B82F6',
    lounge: '#EC4899',
    catering: '#10B981',
};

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
                flexShrink: 0,
                animation: active ? 'pulse 2s infinite' : undefined,
                '@keyframes pulse': {
                    '0%, 100%': {opacity: 1},
                    '50%': {opacity: 0.5},
                },
            }}
        />
    );
}

function getUpdatedDate(createdAt: string, updatedAt: string): string | null {
    // Raw ISO strings — if equal, no update occurred
    if (createdAt === updatedAt) {
        return null;
    }

    return updatedAt;
}

function VenueCard({venue, onSelectClick, onEditVenue}: VenueCardProps) {
    const typeColor = VENUE_TYPE_COLORS[venue.type.toLowerCase()] || '#CBD5E1';
    const updatedDate = getUpdatedDate(venue.createdAt, venue.updatedAt);

    return (
        <Card
            onClick={() => onSelectClick(venue.id)}
            sx={{
                position: 'relative',
                bgcolor: 'background.paper',
                borderRadius: 2,
                border: '1px solid',
                borderColor: ({palette}) => palette.mode === 'light' ? palette.divider : 'rgba(255, 255, 255, 0.06)',
                cursor: 'pointer',
                overflow: 'hidden',
                transition: 'all 0.3s ease',
                boxShadow: ({palette}) => palette.mode === 'light' ? '0 4px 14px rgba(24,34,48,0.07)' : '0 8px 24px rgba(0, 0, 0, 0.28)',
                '&::before': {
                    content: '""',
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: '60%',
                    background: 'linear-gradient(180deg, rgba(91, 140, 255, 0.03) 0%, transparent 100%)',
                    pointerEvents: 'none',
                },
                '&::after': {
                    content: '""',
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: 2,
                    background: 'linear-gradient(90deg, #5B8CFF 0%, #7C5CFC 100%)',
                },
                '&:hover': {
                    borderColor: 'rgba(91, 140, 255, 0.25)',
                    transform: 'scale(1.015)',
                    boxShadow: ({palette}) => palette.mode === 'light' ? '0 6px 20px rgba(24,34,48,0.12)' : '0 14px 44px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(91, 140, 255, 0.12)',
                },
            }}
        >
            <CardContent sx={{p: 3, '&:last-child': {pb: 3}, position: 'relative', zIndex: 1}}>
                {/* Header */}
                <Box sx={{display: 'flex', alignItems: 'flex-start', gap: 2, mb: 2}}>
                    <Box
                        sx={{
                            width: 44,
                            height: 44,
                            borderRadius: 1.5,
                            background: 'linear-gradient(135deg, rgba(91, 140, 255, 0.15) 0%, rgba(139, 92, 246, 0.15) 100%)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                        }}
                    >
                        <Apartment sx={{color: 'primary.main', fontSize: 22}} />
                    </Box>
                    <Box sx={{flex: 1, minWidth: 0}}>
                        <Typography variant='h6' sx={{fontWeight: 600, fontSize: '1rem', mb: 0.5}}>
                            {venue.name}
                        </Typography>
                        <Chip
                            label={venue.type}
                            size='small'
                            sx={{
                                color: ({palette}) => palette.mode === 'light' ? palette.text.primary : typeColor,
                                fontWeight: 600,
                                fontSize: '0.7rem',
                                backgroundColor: `${typeColor}18`,
                                border: `1px solid ${typeColor}30`,
                                borderRadius: 1,
                                textTransform: 'capitalize' as const,
                                height: 22,
                            }}
                        />
                    </Box>
                    <ChevronRight sx={{color: 'text.disabled', fontSize: 20, mt: 0.5, flexShrink: 0}} />
                </Box>

                {/* Details */}
                <Box sx={{display: 'flex', flexDirection: 'column', gap: 1, mb: 0}}>
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 1}}>
                        <PlaceOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                        <Typography variant='body2' color='text.secondary' sx={{fontSize: '0.82rem'}}>
                            {venue.address}
                        </Typography>
                    </Box>
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 1}}>
                        <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                        <Typography variant='body2' color='text.disabled' sx={{fontSize: '0.82rem'}}>
                            Created {formatDateTime(venue.createdAt)}
                        </Typography>
                    </Box>
                    {updatedDate && (
                        <Box sx={{display: 'flex', alignItems: 'center', gap: 1}}>
                            <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                            <Typography variant='body2' color='text.disabled' sx={{fontSize: '0.82rem'}}>
                                Updated {formatDateTime(updatedDate)}
                            </Typography>
                        </Box>
                    )}
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 1}}>
                        <ActiveDot active={venue.active} />
                        <Typography variant='body2' color='text.secondary' sx={{fontSize: '0.82rem'}}>
                            {venue.active ? 'Active' : 'Inactive'}
                        </Typography>
                    </Box>
                </Box>

                <Divider sx={{my: 2.5, borderColor: ({palette}) => palette.mode === 'light' ? palette.divider : 'rgba(255, 255, 255, 0.06)'}} />

                {/* Bottom row: Choose Venue + Edit */}
                <Box sx={{display: 'flex', gap: 1, alignItems: 'center'}}>
                    <Button
                        variant='contained'
                        onClick={(e: React.MouseEvent) => {
                            e.stopPropagation();
                            onSelectClick(venue.id);
                        }}
                        sx={{
                            flex: 1,
                            minHeight: 44,
                            fontWeight: 600,
                            fontSize: '0.85rem',
                            borderRadius: 1.5,
                            ...raisedActionSx,
                            textTransform: 'none' as const,
                        }}
                    >
                        Choose Venue
                    </Button>
                    {onEditVenue && (
                        <Tooltip title='Edit venue'>
                            <IconButton
                                size='small'
                                onClick={(e: React.MouseEvent) => {
                                    e.stopPropagation();
                                    onEditVenue(venue);
                                }}
                                sx={{
                                    color: 'primary.main',
                                    border: '1px solid',
                                    borderColor: 'rgba(91, 140, 255, 0.2)',
                                    borderRadius: 1.5,
                                    width: 44,
                                    height: 44,
                                }}
                            >
                                <EditOutlined fontSize='small' />
                            </IconButton>
                        </Tooltip>
                    )}
                </Box>
            </CardContent>
        </Card>
    );
}

export default VenueCard;
