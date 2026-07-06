import React from 'react';
import {Box, Button, Stack, Typography} from '@mui/material';
import {ArrowBackRounded} from '@mui/icons-material';
import {useNavigate} from 'react-router-dom';

import {pageContainerSx, contentCardSx, backButtonSx} from '@modules/venueSettings/styles/VenueSettings.styles';

function VenueSettings(): React.JSX.Element {
    const navigate = useNavigate();

    return (
        <Box
            sx={(theme) => ({
                ...pageContainerSx,
                background: theme.palette.gradientDark,
            })}
        >
            <Box sx={contentCardSx}>
                <Stack spacing={3}>
                    <Stack spacing={2}>
                        <Button
                            variant='outlined'
                            startIcon={<ArrowBackRounded />}
                            onClick={() => navigate('/dashboard')}
                            sx={backButtonSx}
                        >
                            Back to Dashboard
                        </Button>
                        <Typography variant='h4' sx={{color: 'text.primary', fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}}}>
                            Venue Settings
                        </Typography>
                        <Typography variant='body1' sx={{color: 'text.secondary'}}>
                            Venue settings and configuration will appear here.
                        </Typography>
                    </Stack>
                </Stack>
            </Box>
        </Box>
    );
}

export default VenueSettings;
