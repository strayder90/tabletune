import React from 'react';
import {Box, Paper, Stack, Typography} from '@mui/material';

import type {DashboardActivitySeverity, LiveOperationsFeedProps} from '@modules/dashboard/types';
import {themePalette as dashboardPalette} from '@utils/mui';
import {formatRelativeTime} from '@modules/dashboard/utils/dashboardOverview';

const severityColors: Record<DashboardActivitySeverity, string> = {
    high: dashboardPalette.error,
    medium: dashboardPalette.warning,
    low: dashboardPalette.textMuted,
};

function LiveOperationsFeed({title, description, activityItems}: LiveOperationsFeedProps): React.JSX.Element {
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

            <Paper
                elevation={0}
                sx={{
                    p: 2,
                    borderRadius: 2.5,
                    border: '1px solid',
                    borderColor: 'borderPrimary',
                    backgroundColor: 'backgroundSurface',
                }}
            >
                <Typography variant='subtitle1' sx={{color: 'text.primary', fontWeight: 600, mb: 2}}>
                    {'Recent Activity'}
                </Typography>

                {activityItems.length > 0 ? (
                    <Stack role='list' spacing={1.5}>
                        {activityItems.map((item) => (
                            <Stack
                                key={item.id}
                                role='listitem'
                                direction='row'
                                spacing={1.2}
                                sx={{alignItems: 'center', minWidth: 0}}
                            >
                                <Box
                                    sx={{
                                        width: 8,
                                        height: 8,
                                        borderRadius: '50%',
                                        backgroundColor: severityColors[item.severity],
                                        flexShrink: 0,
                                    }}
                                />
                                <Typography
                                    variant='body2'
                                    sx={{
                                        color: 'text.primary',
                                        flex: 1,
                                        minWidth: 0,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {item.label}
                                </Typography>
                                {item.time ? (
                                    <Typography variant='caption' sx={{color: 'text.disabled', flexShrink: 0}}>
                                        {formatRelativeTime(item.time)}
                                    </Typography>
                                ) : null}
                            </Stack>
                        ))}
                    </Stack>
                ) : (
                    <Typography variant='body2' sx={{color: 'text.disabled', textAlign: 'center', py: 3}}>
                        {'No recent activity'}
                    </Typography>
                )}
            </Paper>
        </Stack>
    );
}

export default LiveOperationsFeed;
