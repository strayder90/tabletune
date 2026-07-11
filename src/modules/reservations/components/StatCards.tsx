import {Box, Grid, Typography} from '@mui/material';

import type {StatsData} from '@modules/reservations/types';

interface StatCardsProps {
    stats: StatsData;
}

interface StatCardConfig {
    key: keyof StatsData;
    label: string;
    gradient: string;
}

const CARD_CONFIGS: StatCardConfig[] = [
    {
        key: 'todayReservations',
        label: "Today's",
        gradient:
            'linear-gradient(135deg, rgba(91, 140, 255, 0.15) 0%, rgba(91, 140, 255, 0.05) 100%)',
    },
    {
        key: 'pending',
        label: 'Pending',
        gradient:
            'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(245, 158, 11, 0.05) 100%)',
    },
    {
        key: 'checkedIn',
        label: 'Checked In',
        gradient:
            'linear-gradient(135deg, rgba(76, 175, 80, 0.15) 0%, rgba(76, 175, 80, 0.05) 100%)',
    },
    {
        key: 'history',
        label: 'History',
        gradient:
            'linear-gradient(135deg, rgba(158, 158, 158, 0.15) 0%, rgba(158, 158, 158, 0.05) 100%)',
    },
];

function StatCards({stats}: StatCardsProps): React.JSX.Element {
    return (
        <Grid container spacing={{xs: 0.75, md: 1.5}} sx={{mb: {xs: 1.5, md: 2.5}}}>
            {CARD_CONFIGS.map((cfg) => (
                <Grid key={cfg.key} size={{xs: 3, md: 3}}>
                    <Box
                        sx={{
                            p: {xs: 0.75, md: 1.5},
                            borderRadius: {xs: 1.5, md: 2.5},
                            background: cfg.gradient,
                            border: '1px solid rgba(91, 140, 255, 0.15)',
                            textAlign: 'center',
                        }}
                    >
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
                                color: 'rgba(255,255,255,0.4)',
                                fontWeight: 500,
                                fontSize: {xs: '0.55rem', md: '0.7rem'},
                                textTransform: 'uppercase',
                                letterSpacing: '0.3px',
                                display: 'block',
                                whiteSpace: {xs: 'nowrap', md: 'normal'},
                            }}
                        >
                            {cfg.label}
                        </Typography>
                    </Box>
                </Grid>
            ))}
        </Grid>
    );
}

export default StatCards;
