import React from 'react';
import {Box, Paper, Stack, Typography} from '@mui/material';

import type {LiveOperationsFeedProps, CapacityBarProps, StaffFocusRowProps} from '@modules/dashboard/types';
import {themePalette as dashboardPalette} from '@utils/mui';

const capacityBarColors: Record<string, string> = {
    low: dashboardPalette.success,
    medium: dashboardPalette.warning,
    high: dashboardPalette.error,
    peak: dashboardPalette.primary,
};

const severityColors: Record<string, string> = {
    high: dashboardPalette.error,
    medium: dashboardPalette.warning,
    low: dashboardPalette.textMuted,
};

function LiveOperationsFeed({title, description, capacityPoints, staffFocusItems}: LiveOperationsFeedProps): React.JSX.Element {
    return (
        <Stack spacing={2}>
            <Stack spacing={0.2}>
                <Typography variant='h5' sx={{color: 'text.primary', fontWeight: 700}}>
                    {title}
                </Typography>
                <Typography variant='body2' sx={{color: 'text.secondary'}}>
                    {description}
                </Typography>
            </Stack>

            <Stack
                direction={{xs: 'column', md: 'row'}}
                spacing={2}
            >
                <Paper
                    elevation={0}
                    sx={{
                        flex: 1,
                        p: 2,
                        borderRadius: 2.5,
                        border: '1px solid',
                        borderColor: 'borderPrimary',
                        backgroundColor: 'backgroundSurface',
                    }}
                >
                    <Typography variant='subtitle1' sx={{color: 'text.primary', fontWeight: 600, mb: 2}}>
                        Club Capacity Timeline
                    </Typography>
                    <Stack spacing={1.5}>
                        {capacityPoints.map((point) => (
                            <CapacityBar key={point.id} point={point}/>
                        ))}
                    </Stack>
                </Paper>

                <Paper
                    elevation={0}
                    sx={{
                        width: {xs: '100%', md: 320},
                        p: 2,
                        borderRadius: 2.5,
                        border: '1px solid',
                        borderColor: 'borderPrimary',
                        backgroundColor: 'backgroundSurface',
                    }}
                >
                    <Typography variant='subtitle1' sx={{color: 'text.primary', fontWeight: 600, mb: 2}}>
                        Staff Focus Panel
                    </Typography>
                    <Stack spacing={1.5}>
                        <Typography variant='caption' sx={{color: 'text.disabled', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5}}>
                            Attention Needed
                        </Typography>
                        {staffFocusItems.map((item) => (
                            <StaffFocusRow key={item.id} item={item}/>
                        ))}
                    </Stack>
                </Paper>
            </Stack>
        </Stack>
    );
}

function CapacityBar({point}: CapacityBarProps): React.JSX.Element {
    const barColor = capacityBarColors[point.tone] || dashboardPalette.textMuted;

    return (
        <Stack spacing={0.5}>
            <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'center'}}>
                <Typography variant='body2' sx={{color: 'text.secondary', fontWeight: 600}}>
                    {point.time}
                </Typography>
                <Typography variant='body2' sx={{color: 'text.primary', fontWeight: 700}}>
                    {point.label || `${point.occupancyPercentage}% occupancy`}
                </Typography>
            </Stack>
            <Box
                sx={{
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: 'backgroundInput',
                    overflow: 'hidden',
                }}
            >
                <Box
                    sx={{
                        height: '100%',
                        width: `${point.occupancyPercentage}%`,
                        borderRadius: 4,
                        background: barColor,
                        transition: 'width 600ms ease',
                    }}
                />
            </Box>
        </Stack>
    );
}

function StaffFocusRow({item}: StaffFocusRowProps): React.JSX.Element {
    const dotColor = severityColors[item.severity] || dashboardPalette.textMuted;

    return (
        <Stack direction='row' spacing={1.2} sx={{alignItems: 'center'}}>
            <Box
                sx={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    backgroundColor: dotColor,
                    flexShrink: 0,
                }}
            />
            <Typography variant='body2' sx={{color: 'text.primary'}}>
                {item.label}
            </Typography>
        </Stack>
    );
}

export default LiveOperationsFeed;
