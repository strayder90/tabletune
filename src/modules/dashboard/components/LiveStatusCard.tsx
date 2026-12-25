import React from 'react';
import DirectionsWalkOutlined from '@mui/icons-material/DirectionsWalkOutlined';
import EventNoteOutlined from '@mui/icons-material/EventNoteOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import TableRestaurantOutlined from '@mui/icons-material/TableRestaurantOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import {Box, Divider, LinearProgress, Paper, Stack, Typography} from '@mui/material';

import type {LiveStatusCardProps, LiveStatusRowId} from '@modules/dashboard/types';
import {
    ACCENT_BLUE,
    ACCENT_GREEN,
    ACCENT_ORANGE,
    ACCENT_PURPLE,
    STATUS_PENDING,
    STATUS_PENDING_BG,
} from '@utils/mui/colorTokens';

type RowIcon = typeof EventOutlined;

interface LiveStatusRowConfig {
    icon: RowIcon;
    tintBg: string;
    iconColor: string;
    barColor?: 'primary' | 'warning';
    barAriaLabel?: string;
}

const ROW_CONFIG: Record<LiveStatusRowId, LiveStatusRowConfig> = {
    'current-event': {
        icon: EventOutlined,
        tintBg: 'rgba(59, 130, 246, 0.12)',
        iconColor: ACCENT_BLUE,
    },
    'arrived-reservations': {
        icon: EventNoteOutlined,
        tintBg: 'rgba(59, 130, 246, 0.12)',
        iconColor: ACCENT_BLUE,
        barColor: 'primary',
        barAriaLabel: 'Arrived Reservations',
    },
    'walk-ins': {
        icon: DirectionsWalkOutlined,
        tintBg: 'rgba(34, 197, 94, 0.12)',
        iconColor: ACCENT_GREEN,
    },
    'waiting-list': {
        icon: ScheduleOutlined,
        tintBg: STATUS_PENDING_BG,
        iconColor: STATUS_PENDING,
    },
    'vip-occupied': {
        icon: WorkspacePremiumOutlined,
        tintBg: 'rgba(139, 92, 246, 0.12)',
        iconColor: ACCENT_PURPLE,
    },
    'tables-occupied': {
        icon: TableRestaurantOutlined,
        tintBg: 'rgba(245, 158, 11, 0.12)',
        iconColor: ACCENT_ORANGE,
        barColor: 'warning',
        barAriaLabel: 'Tables occupied',
    },
};

function LiveStatusCard({rows}: LiveStatusCardProps): React.JSX.Element {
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
            }}
        >
            <Stack direction='row' spacing={1.25} sx={{alignItems: 'center'}}>
                <Box
                    aria-hidden
                    sx={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        backgroundColor: 'success.main',
                        boxShadow: '0 0 6px rgba(34, 197, 94, 0.4)',
                        flexShrink: 0,
                    }}
                />
                <Typography
                    variant='subtitle1'
                    sx={{color: 'text.primary', fontWeight: 600, letterSpacing: '0.5px'}}
                >
                    {'LIVE STATUS'}
                </Typography>
            </Stack>

            <Divider sx={{borderColor: 'rgba(255, 255, 255, 0.08)', my: 1.5}} />

            <Stack
                role='list'
                spacing={1.5}
                divider={<Divider sx={{borderColor: 'borderPrimary'}} />}
            >
                {rows.map((row) => {
                    const config = ROW_CONFIG[row.id];
                    const showBar = row.progress !== undefined && config.barColor !== undefined;

                    return (
                        <Stack key={row.id} role='listitem' spacing={showBar ? 0.75 : 0}>
                            <Stack
                                direction='row'
                                spacing={1.25}
                                sx={{alignItems: 'center', minWidth: 0}}
                            >
                                <Box
                                    aria-hidden
                                    sx={{
                                        width: 32,
                                        height: 32,
                                        borderRadius: 1.5,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        backgroundColor: config.tintBg,
                                        flexShrink: 0,
                                    }}
                                >
                                    <config.icon
                                        aria-hidden
                                        sx={{fontSize: 18, color: config.iconColor}}
                                    />
                                </Box>
                                <Typography
                                    variant='body2'
                                    sx={{
                                        color: 'text.secondary',
                                        flex: 1,
                                        minWidth: 0,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {row.label}
                                </Typography>
                                <Typography
                                    variant='body2'
                                    sx={{color: 'text.primary', fontWeight: 600, flexShrink: 0}}
                                >
                                    {row.value}
                                </Typography>
                            </Stack>

                            {showBar ? (
                                <LinearProgress
                                    variant='determinate'
                                    value={row.progress}
                                    color={config.barColor}
                                    aria-label={config.barAriaLabel}
                                    sx={{
                                        width: '100%',
                                        height: 4,
                                        borderRadius: 2,
                                        '& .MuiLinearProgress-bar': {borderRadius: 2},
                                    }}
                                />
                            ) : null}
                        </Stack>
                    );
                })}
            </Stack>
        </Paper>
    );
}

export default LiveStatusCard;
