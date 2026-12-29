import {memo} from 'react';
import type {JSX} from 'react';
import {Box, ButtonBase, Grid, Typography} from '@mui/material';
import BoltOutlined from '@mui/icons-material/BoltOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import GridViewOutlined from '@mui/icons-material/GridViewOutlined';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';

import type {StatsData, TabType} from '@modules/reservations/types';

interface StatCardsProps {
    stats: StatsData;
    activeTab: TabType;
    onSelect: (tab: TabType) => void;
}

interface StatCardConfig {
    key: keyof StatsData;
    label: string;
    tab: TabType;
    icon: JSX.Element;
    gradient: string;
    glowColor: string;
    statusColor: string;
}

const CARD_CONFIGS: StatCardConfig[] = [
    {
        key: 'pending',
        label: 'Pending',
        tab: 'upcoming',
        icon: <BoltOutlined aria-hidden sx={{fontSize: 16}} />,
        gradient:
            'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(245, 158, 11, 0.05) 100%)',
        glowColor: 'rgba(245, 158, 11, 0.30)',
        statusColor: '#F59E0B',
    },
    {
        key: 'waitList',
        label: 'Waiting',
        tab: 'waiting',
        icon: <HourglassEmptyOutlined aria-hidden sx={{fontSize: 16}} />,
        gradient:
            'linear-gradient(135deg, rgba(139, 92, 246, 0.15) 0%, rgba(139, 92, 246, 0.05) 100%)',
        glowColor: 'rgba(139, 92, 246, 0.30)',
        statusColor: '#8B5CF6',
    },
    {
        key: 'checkedIn',
        label: 'CHECKED',
        tab: 'checked_in',
        icon: <CheckCircleOutlined aria-hidden sx={{fontSize: 16}} />,
        gradient:
            'linear-gradient(135deg, rgba(76, 175, 80, 0.15) 0%, rgba(76, 175, 80, 0.05) 100%)',
        glowColor: 'rgba(76, 175, 80, 0.30)',
        statusColor: '#4CAF50',
    },
    {
        key: 'todayReservations',
        label: 'Total',
        tab: 'history',
        icon: <GridViewOutlined aria-hidden sx={{fontSize: 16}} />,
        gradient:
            'linear-gradient(135deg, rgba(91, 140, 255, 0.15) 0%, rgba(91, 140, 255, 0.05) 100%)',
        glowColor: 'rgba(91, 140, 255, 0.30)',
        statusColor: '#5B8CFF',
    },
];

function StatCards({stats, activeTab, onSelect}: StatCardsProps): JSX.Element {
    return (
        <Grid container spacing={{xs: 0.75, md: 1.5}} sx={{mb: {xs: 1.5, md: 2.5}}}>
            {CARD_CONFIGS.map((cfg) => {
                const isSelected = activeTab === cfg.tab;

                return (
                    <Grid key={cfg.key} size={{xs: 3, md: 3}}>
                        <ButtonBase
                            onClick={() => onSelect(cfg.tab)}
                            aria-pressed={isSelected}
                            data-selected={isSelected}
                            sx={(theme) => ({
                                display: 'block',
                                width: '100%',
                                minHeight: 44,
                                borderRadius: {xs: 1.5, md: 2.5},
                                boxShadow: isSelected ? `0 0 24px ${cfg.glowColor}` : 'none',
                                '&.Mui-focusVisible, &:focus-visible': {
                                    outline: `2px solid ${theme.palette.primary.main}`,
                                },
                            })}
                        >
                            <Box
                                sx={{
                                    p: {xs: 0.75, md: 1.5},
                                    borderRadius: {xs: 1.5, md: 2.5},
                                    background: cfg.gradient,
                                    border: isSelected
                                        ? `1px solid ${cfg.statusColor}`
                                        : '1px solid rgba(91, 140, 255, 0.15)',
                                    textAlign: 'center',
                                }}
                            >
                                <Box sx={{display: 'flex', justifyContent: 'center', mb: 0.25}}>
                                    {cfg.icon}
                                </Box>
                                <Typography
                                    variant='h5'
                                    sx={{
                                        fontWeight: 700,
                                        fontSize: {xs: '1rem', md: '1.5rem'},
                                        color: 'text.primary',
                                        lineHeight: 1.1,
                                        mb: 0.1,
                                    }}
                                >
                                    {stats[cfg.key]}
                                </Typography>
                                <Typography
                                    variant='caption'
                                    sx={{
                                        color: ({palette}) => palette.mode === 'light' ? palette.text.secondary : 'rgba(255,255,255,0.4)',
                                        fontWeight: 500,
                                        fontSize: {xs: '0.55rem', md: '0.7rem'},
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.5px',
                                        display: 'block',
                                        whiteSpace: {xs: 'nowrap', md: 'normal'},
                                    }}
                                >
                                    {cfg.label}
                                </Typography>
                            </Box>
                        </ButtonBase>
                    </Grid>
                );
            })}
        </Grid>
    );
}

export default memo(StatCards);
