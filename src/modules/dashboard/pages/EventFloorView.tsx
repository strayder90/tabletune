import React from 'react';
import {ArrowBackRounded} from '@mui/icons-material';
import {Box, Button, Chip, Paper, Stack, Typography} from '@mui/material';
import {useNavigate, useParams} from 'react-router-dom';

import {themePalette as dashboardPalette} from '@utils/mui';

function EventFloorView(): React.JSX.Element {
    const navigate = useNavigate();
    const {eventId = 'unknown-event'} = useParams();

    return (
        <Box
            sx={{
                minHeight: '100vh',
                p: {xs: 2, md: 3},
                background: dashboardPalette.gradientDark,
            }}
        >
            <Paper
                elevation={0}
                sx={{
                    maxWidth: 920,
                    mx: 'auto',
                    p: {xs: 2.5, md: 3.5},
                    borderRadius: 3,
                    border: `1px solid ${dashboardPalette.borderPrimary}`,
                    backgroundColor: dashboardPalette.backgroundSurface,
                }}
            >
                <Stack spacing={2}>
                    <Stack
                        direction='row'
                        sx={{
                            justifyContent: 'space-between',
                            alignItems: 'center',
                        }}
                    >
                        <Button
                            variant='outlined'
                            startIcon={<ArrowBackRounded/>}
                            onClick={() => navigate('/dashboard')}
                            sx={{
                                borderColor: dashboardPalette.borderLight,
                                color: dashboardPalette.textPrimary,
                                '&:hover': {
                                    borderColor: dashboardPalette.primary,
                                },
                            }}
                        >
                            Back to Dashboard
                        </Button>
                        <Chip label='Event Floor View' sx={{backgroundColor: dashboardPalette.backgroundInput, color: dashboardPalette.textSecondary}}/>
                    </Stack>

                    <Typography variant='h4' sx={{color: dashboardPalette.textPrimary, fontWeight: 700}}>
                        Event Floor Management
                    </Typography>
                    <Typography variant='body1' sx={{color: dashboardPalette.textSecondary}}>
                        Event ID: <strong>{eventId}</strong>
                    </Typography>
                    <Typography variant='body2' sx={{color: dashboardPalette.textMuted}}>
                        This route is the handoff destination from the Dashboard. Floor/table layout and reservation
                        controls can be implemented here next.
                    </Typography>
                </Stack>
            </Paper>
        </Box>
    );
}

export default EventFloorView;
