import React from 'react';
import {Paper, Stack, Typography} from '@mui/material';

import type {DashboardMetricCard, DashboardMetricTone} from '@modules/dashboard/types';
import {themePalette as dashboardPalette} from '@utils/mui';

interface DashboardStatCardProps {
    metric: DashboardMetricCard;
}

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
                border: `1px solid ${dashboardPalette.borderPrimary}`,
                backgroundColor: dashboardPalette.backgroundSurface,
                position: 'relative',
                overflow: 'hidden',
            }}
        >
            <Stack spacing={1.15}>
                <Typography variant='body2' sx={{color: dashboardPalette.textMuted}}>
                    {metric.label}
                </Typography>
                <Typography variant='h4' sx={{color: dashboardPalette.textPrimary, fontWeight: 700}}>
                    {metric.value}
                </Typography>
                <Typography variant='caption' sx={{color: dashboardPalette.textSecondary}}>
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
