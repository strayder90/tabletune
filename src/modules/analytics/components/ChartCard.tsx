import React from 'react';
import {Box, Paper, Typography} from '@mui/material';

import type {AnalyticsChartCardProps} from '@modules/analytics/types';

export function ChartEmpty(): React.JSX.Element {
    return (
        <Box
            sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: 160,
                px: 2,
                textAlign: 'center',
            }}
        >
            <Typography variant='body2' sx={{color: 'text.secondary'}}>
                No chart data for the selected filters.
            </Typography>
        </Box>
    );
}

function ChartCard({testId, title, subtitle, children, centerContent = false}: AnalyticsChartCardProps): React.JSX.Element {
    return (
        <Paper
            elevation={0}
            data-testid={testId}
            sx={{
                p: 2,
                minWidth: 0,
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: 'borderPrimary',
                backgroundColor: 'backgroundSurface',
                height: '100%',
                ...(centerContent ? {display: 'flex', flexDirection: 'column'} : {}),
            }}
        >
            <Typography variant='subtitle1' sx={{color: 'text.primary', fontWeight: 700, mb: subtitle ? 0 : 1}}>
                {title}
            </Typography>
            {subtitle && (
                <Typography variant='body2' sx={{color: 'text.secondary', mb: 1}}>
                    {subtitle}
                </Typography>
            )}
            <Box
                sx={{
                    width: '100%',
                    minWidth: 0,
                    ...(centerContent
                        ? {flexGrow: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center'}
                        : {}),
                }}
            >
                {children}
            </Box>
        </Paper>
    );
}

export default ChartCard;
