import React from 'react';
import {Box, Button, Chip, Paper, Stack, Typography} from '@mui/material';

import {themePalette as dashboardPalette} from '@utils/mui';

interface DashboardHeaderProps {
    welcomeMessage: string;
    userName: string;
    clubName: string;
    dateLabel: string;
    onLogout: () => Promise<void>;
    isLoggingOut: boolean;
}

function DashboardHeader({
    welcomeMessage,
    userName,
    clubName,
    dateLabel,
    onLogout,
    isLoggingOut,
}: DashboardHeaderProps): React.JSX.Element {
    return (
        <Paper
            elevation={0}
            sx={{
                p: {xs: 2.5, md: 3},
                borderRadius: 3,
                border: `1px solid ${dashboardPalette.glassBorder}`,
                background: `linear-gradient(155deg, ${dashboardPalette.backgroundSurfaceLight} 0%, ${dashboardPalette.backgroundSurface} 75%)`,
                backdropFilter: 'blur(6px)',
                boxShadow: '0 18px 34px rgba(0, 0, 0, 0.35)',
            }}
        >
            <Stack
                direction={{xs: 'column', md: 'row'}}
                spacing={2}
                sx={{
                    justifyContent: 'space-between',
                    alignItems: {xs: 'flex-start', md: 'center'},
                }}
            >
                <Box>
                    <Typography variant='subtitle2' sx={{color: dashboardPalette.textSecondary}}>
                        {welcomeMessage}
                    </Typography>
                    <Typography variant='h5' sx={{color: dashboardPalette.textPrimary, fontWeight: 700}}>
                        {userName}
                    </Typography>
                </Box>

                <Typography variant='h4' sx={{color: dashboardPalette.beige, fontWeight: 600}}>
                    {clubName}
                </Typography>

                <Stack
                    spacing={1.15}
                    sx={{
                        display: {md: 'flex'},
                        alignItems: {xs: 'flex-start', md: 'flex-end'},
                        width: {xs: '100%', md: 'auto'},
                    }}
                >
                    <Box sx={{textAlign: {xs: 'left', md: 'right'}}}>
                        <Chip
                            size='small'
                            label={dateLabel}
                            sx={{
                                color: dashboardPalette.textSecondary,
                                backgroundColor: dashboardPalette.glassBackground,
                                border: `1px solid ${dashboardPalette.glassBorder}`,
                            }}
                        />
                    </Box>

                    <Stack
                        direction='row'
                        spacing={1.1}
                        sx={{
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            justifyContent: {xs: 'flex-start', md: 'flex-end'},
                        }}
                    >
                        <Button
                            variant='contained'
                            onClick={() => {
                                void onLogout();
                            }}
                            disabled={isLoggingOut}
                            sx={{
                                px: 2,
                                minHeight: 30,
                                textTransform: 'none',
                                fontWeight: 600,
                                borderRadius: 2,
                                backgroundColor: dashboardPalette.primary,
                                '&:hover': {
                                    backgroundColor: dashboardPalette.primaryHover,
                                },
                            }}
                        >
                            {isLoggingOut ? 'Logging out...' : 'Log Out'}
                        </Button>
                    </Stack>
                </Stack>
            </Stack>
        </Paper>
    );
}

export default DashboardHeader;
