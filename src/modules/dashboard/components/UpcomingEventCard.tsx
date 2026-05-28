import React from 'react';
import {ArrowForwardRounded} from '@mui/icons-material';
import {Box, CardActionArea, Chip, Paper, Stack, Typography} from '@mui/material';

import type {DashboardEvent} from '@modules/dashboard/types';
import {
    formatEventDate,
    getStatusLabel,
    getStatusTone,
} from '@modules/dashboard/utils/dashboardEvents';
import {themePalette as dashboardPalette} from '@utils/mui';

interface UpcomingEventCardProps {
    event: DashboardEvent;
    // eslint-disable-next-line no-unused-vars
    onSelect(eventIdentifier: string): void;
}

function UpcomingEventCard({event, onSelect}: UpcomingEventCardProps): React.JSX.Element {
    const statusTone = getStatusTone(event.status);

    return (
        <Paper
            elevation={0}
            sx={{
                borderRadius: 3,
                border: `1px solid ${dashboardPalette.borderPrimary}`,
                backgroundColor: dashboardPalette.backgroundSurface,
                transition: 'transform 220ms ease, border-color 220ms ease, box-shadow 220ms ease',
                '&:hover': {
                    transform: 'translateY(-3px)',
                    borderColor: dashboardPalette.borderFocus,
                    boxShadow: '0 14px 26px rgba(0, 0, 0, 0.34)',
                },
            }}
        >
            <CardActionArea
                onClick={() => onSelect(event.id)}
                sx={{
                    p: 2,
                    borderRadius: 3,
                    display: 'flex',
                    alignItems: 'stretch',
                    justifyContent: 'space-between',
                    gap: 1.5,
                }}
            >
                <Stack spacing={1.25} sx={{width: '100%'}}>
                    <Stack
                        direction='row'
                        spacing={1}
                        sx={{
                            justifyContent: 'space-between',
                            alignItems: 'center',
                        }}
                    >
                        <Typography variant='h6' sx={{color: dashboardPalette.textPrimary, fontWeight: 600}}>
                            {event.name}
                        </Typography>
                        <Chip
                            size='small'
                            label={getStatusLabel(event.status)}
                            color={statusTone}
                            variant='filled'
                        />
                    </Stack>

                    <Typography variant='body2' sx={{color: dashboardPalette.textSecondary}}>
                        {formatEventDate(event.dateIso)} • {event.startTime} - {event.endTime}
                    </Typography>

                    <Box
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                            gap: 1,
                        }}
                    >
                        <EventMiniStat label='Reservations' value={event.reservations.toString()}/>
                        <EventMiniStat label='Expected Guests' value={event.expectedGuests.toString()}/>
                        <EventMiniStat label='Occupancy' value={`${event.occupancyPercentage}%`}/>
                        <EventMiniStat label='VIP Tables' value={event.vipTablesReserved.toString()}/>
                    </Box>

                    <Stack
                        direction='row'
                        spacing={1}
                        sx={{
                            alignItems: 'center',
                        }}
                    >
                        <Chip
                            size='small'
                            label={`${event.walkInExpected} walk-ins expected`}
                            sx={{
                                color: dashboardPalette.textSecondary,
                                backgroundColor: dashboardPalette.backgroundInput,
                                border: `1px solid ${dashboardPalette.borderPrimary}`,
                            }}
                        />
                    </Stack>
                </Stack>

                <Stack sx={{justifyContent: 'center'}}>
                    <ArrowForwardRounded sx={{color: dashboardPalette.textMuted}}/>
                </Stack>
            </CardActionArea>
        </Paper>
    );
}

interface EventMiniStatProps {
    label: string;
    value: string;
}

function EventMiniStat({label, value}: EventMiniStatProps): React.JSX.Element {
    return (
        <Stack
            spacing={0.35}
            sx={{
                p: 1.1,
                borderRadius: 1.6,
                border: `1px solid ${dashboardPalette.borderPrimary}`,
                backgroundColor: dashboardPalette.backgroundInput,
            }}
        >
            <Typography variant='caption' sx={{color: dashboardPalette.textMuted}}>
                {label}
            </Typography>
            <Typography variant='body2' sx={{color: dashboardPalette.textPrimary, fontWeight: 600}}>
                {value}
            </Typography>
        </Stack>
    );
}

export default UpcomingEventCard;
