import React from 'react';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import EventNoteOutlined from '@mui/icons-material/EventNoteOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import {Box, Stack, Typography} from '@mui/material';

import type {ActivityRowProps, DashboardActivityTone} from '@modules/dashboard/types';
import {themePalette} from '@utils/mui';
import {ACCENT_BLUE, ACCENT_ORANGE, ACCENT_PURPLE} from '@utils/mui/colorTokens';
import {formatRelativeTime} from '@modules/dashboard/utils/dashboardOverview';

type ToneIcon = typeof CheckCircleOutlined;

interface ActivityToneConfig {
    icon: ToneIcon;
    tintBg: string;
    iconColor: string;
}

const TONE_CONFIG: Record<DashboardActivityTone, ActivityToneConfig> = {
    checkedIn: {
        icon: CheckCircleOutlined,
        tintBg: 'rgba(245, 158, 11, 0.12)',
        iconColor: ACCENT_ORANGE,
    },
    confirmed: {
        icon: EventNoteOutlined,
        tintBg: 'rgba(59, 130, 246, 0.12)',
        iconColor: ACCENT_BLUE,
    },
    waiting: {
        icon: ScheduleOutlined,
        tintBg: 'rgba(139, 92, 246, 0.12)',
        iconColor: ACCENT_PURPLE,
    },
    muted: {
        icon: HistoryOutlined,
        tintBg: 'rgba(148, 163, 184, 0.12)',
        iconColor: themePalette.textMuted,
    },
};

function ActivityRow({item}: ActivityRowProps): React.JSX.Element {
    const config = TONE_CONFIG[item.tone];
    const relativeTime = formatRelativeTime(item.time);

    return (
        <Stack
            role='listitem'
            direction='row'
            spacing={1.25}
            sx={{
                alignItems: 'flex-start',
                minWidth: 0,
                // Same row-divider token as LiveStatusCard's list dividers
                // (borderPrimary) — every row carries its own divider so the
                // last row before pagination is separated too.
                borderBottom: '1px solid',
                borderColor: 'borderPrimary',
                pb: 1.25,
            }}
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
                <config.icon aria-hidden sx={{fontSize: 18, color: config.iconColor}} />
            </Box>

            <Stack spacing={0.5} sx={{flex: 1, minWidth: 0}}>
                {/* LINE 1 — guest name (primary) */}
                <Typography
                    variant='body2'
                    sx={{
                        color: 'text.primary',
                        fontWeight: 600,
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                    }}
                >
                    {item.guestName}
                </Typography>
                {/* LINE 2 — status label (own line, body2) */}
                <Typography variant='body2' sx={{color: 'text.primary', fontWeight: 500}}>
                    {item.statusLabel}
                </Typography>
                {/* LINE 3 — detail: table • guests • activity title */}
                <Typography
                    variant='caption'
                    sx={{
                        color: 'text.secondary',
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                    }}
                >
                    <Box component='span' sx={item.tableLabel === null ? {color: 'error.main'} : undefined}>
                        {item.tableLabel ?? 'No table assigned'}
                    </Box>
                    <Box component='span'>{' • '}</Box>
                    <Box component='span'>{`${item.guestsCount} guests`}</Box>
                    <Box component='span'>{' • '}</Box>
                    <Box component='span'>{item.title}</Box>
                </Typography>
            </Stack>

            <Stack direction='row' spacing={0.5} sx={{alignItems: 'center', flexShrink: 0}}>
                <AccessTimeOutlined sx={{fontSize: 15, color: 'text.disabled'}} />
                {relativeTime ? (
                    <Typography variant='caption' sx={{color: 'text.secondary'}}>
                        {relativeTime}
                    </Typography>
                ) : null}
            </Stack>
        </Stack>
    );
}

export default ActivityRow;
