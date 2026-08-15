import React from 'react';
import type {ComponentType} from 'react';
import {
    EventNoteOutlined,
    PeopleOutlined,
    TableRestaurantOutlined,
    WorkspacePremiumOutlined,
} from '@mui/icons-material';
import {Box, Paper, Stack, Typography} from '@mui/material';
import type {SvgIconProps} from '@mui/material';
import {alpha} from '@mui/material/styles';

import type {DashboardMetricTone, DashboardStatCardProps} from '@modules/dashboard/types';
import {themePalette as dashboardPalette} from '@utils/mui';

interface MetricToneConfig {
    icon: ComponentType<SvgIconProps>;
    accent: string;
    tintBg: string;
}

const metricToneConfig: Record<DashboardMetricTone, MetricToneConfig> = {
    primary: {
        icon: EventNoteOutlined,
        accent: dashboardPalette.primary,
        tintBg: alpha(dashboardPalette.primary, 0.12),
    },
    gold: {
        icon: PeopleOutlined,
        accent: dashboardPalette.beige,
        tintBg: alpha(dashboardPalette.beige, 0.12),
    },
    success: {
        icon: TableRestaurantOutlined,
        accent: dashboardPalette.success,
        tintBg: alpha(dashboardPalette.success, 0.12),
    },
    warning: {
        icon: WorkspacePremiumOutlined,
        accent: dashboardPalette.warning,
        tintBg: alpha(dashboardPalette.warning, 0.12),
    },
};

function DashboardStatCard({metric}: DashboardStatCardProps): React.JSX.Element {
    const config = metricToneConfig[metric.tone];

    return (
        <Paper
            elevation={0}
            sx={{
                p: 1.5,
                height: '100%',
                minWidth: 0,
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: 'borderPrimary',
                backgroundColor: 'backgroundSurface',
                position: 'relative',
                overflow: 'hidden',
            }}
        >
            <Box
                aria-hidden
                sx={{
                    position: 'absolute',
                    left: 0,
                    top: 10,
                    bottom: 10,
                    width: 3,
                    borderRadius: '999px',
                    backgroundColor: config.accent,
                }}
            />
            <Stack direction='row' spacing={1} sx={{alignItems: 'center', height: '100%', minWidth: 0}}>
                <Stack spacing={1} sx={{flex: 1, minWidth: 0, height: '100%', justifyContent: 'space-between'}}>
                    <Typography
                        variant='body2'
                        title={metric.label}
                        sx={{
                            color: 'text.disabled',
                            // Label is single-line ellipsis-truncated at ALL breakpoints. On
                            // mobile the chip is absolute, so the content column spans the
                            // full card width (~132px at 360px viewport, ~112px at 320px):
                            // "Average Occupancy" (~124px at body2) fits at 360px, truncates
                            // on 320px-class phones (matches user requirement — labels stay
                            // on one line everywhere).
                            minWidth: 0,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {metric.label}
                    </Typography>
                    <Typography
                        variant='h4'
                        sx={{
                            color: 'text.primary',
                            fontWeight: 700,
                            fontSize: {xs: '1.5rem', sm: '2.125rem'},
                            minWidth: 0,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {metric.value}
                    </Typography>
                    <Typography
                        variant='caption'
                        title={metric.description}
                        sx={{
                            color: 'text.secondary',
                            // Description is single-line ellipsis-truncated at ALL
                            // breakpoints; on mobile the content column spans the full card
                            // width (~132px at 360px viewport, ~112px at 320px), so short
                            // descriptions like "Active reservations" fit everywhere while
                            // longer ones truncate (matches user requirement — descriptions
                            // must not wrap to 2 lines anywhere).
                            minWidth: 0,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {metric.description}
                    </Typography>
                </Stack>
                <Box
                    aria-hidden
                    sx={{
                        // Mobile (<600px): the chip floats absolutely over the
                        // value row's right side (values are short, ≤60px, so
                        // no overlap), freeing the full content-column width
                        // for one-line label + description. Desktop (≥600px):
                        // back in-flow beside the column (cards are wide).
                        width: {xs: 28, sm: 40},
                        height: {xs: 28, sm: 40},
                        borderRadius: 1.5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        backgroundColor: config.tintBg,
                        position: {xs: 'absolute', sm: 'static'},
                        top: {xs: '50%', sm: 'auto'},
                        right: {xs: 12, sm: 'auto'},
                        transform: {xs: 'translateY(-50%)', sm: 'none'},
                    }}
                >
                    <config.icon aria-hidden sx={{fontSize: {xs: 18, sm: 24}, color: config.accent}} />
                </Box>
            </Stack>
        </Paper>
    );
}

export default DashboardStatCard;
