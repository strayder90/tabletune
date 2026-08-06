import React from 'react';
import {Paper, Stack, Typography} from '@mui/material';

import type {DashboardMetricTone, DashboardStatCardProps} from '@modules/dashboard/types';
import {themePalette as dashboardPalette} from '@utils/mui';

const metricToneAccent: Record<DashboardMetricTone, string> = {
    primary: dashboardPalette.gradientPrimary,
    gold: dashboardPalette.gradientGold,
    success: `linear-gradient(135deg, ${dashboardPalette.success} 0%, ${dashboardPalette.info} 100%)`,
    warning: `linear-gradient(135deg, ${dashboardPalette.warning} 0%, ${dashboardPalette.beigeDark} 100%)`,
};

function DashboardStatCard({metric}: DashboardStatCardProps): React.JSX.Element {
    return (
        <Paper
            elevation={0}
            sx={{
                p: 2,
                height: '100%',
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: 'borderPrimary',
                backgroundColor: 'backgroundSurface',
                position: 'relative',
                overflow: 'hidden',
                // Direct grid child of the 2×2 metrics grid — allow shrink so
                // long labels never push the track wider than minmax(0, 1fr)
                // on narrow mobile columns.
                minWidth: 0,
            }}
        >
            <Stack spacing={1.15}>
                <Typography variant='body2' sx={{color: 'text.disabled'}}>
                    {metric.label}
                </Typography>
                <Typography variant='h4' sx={{color: 'text.primary', fontWeight: 700}}>
                    {metric.value}
                </Typography>
                <Typography variant='caption' sx={{color: 'text.secondary'}}>
                    {metric.description}
                </Typography>
            </Stack>

            <Stack
                sx={{
                    mt: 2,
                    height: 3,
                    borderRadius: 2,
                    background: metricToneAccent[metric.tone],
                }}
            />
        </Paper>
    );
}

export default DashboardStatCard;
