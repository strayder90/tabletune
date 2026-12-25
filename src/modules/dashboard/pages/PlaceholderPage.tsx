import React from 'react';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import {Box, Button, Chip, Paper, Stack, Typography} from '@mui/material';
import {useNavigate} from 'react-router-dom';

import type {PlaceholderPageProps} from '@modules/dashboard/types';

function PlaceholderPage({title, phase, description}: PlaceholderPageProps): React.JSX.Element {
    const navigate = useNavigate();

    return (
        <Box
            sx={(theme) => ({
                minHeight: '100vh',
                p: {xs: 2, md: 3},
                background: theme.palette.gradientDark,
            })}
        >
            <Paper
                elevation={0}
                sx={{
                    maxWidth: 640,
                    mx: 'auto',
                    mt: 8,
                    p: {xs: 3, md: 4},
                    borderRadius: 3,
                    border: '1px solid',
                    borderColor: 'borderPrimary',
                    backgroundColor: 'backgroundSurface',
                    textAlign: 'center',
                }}
            >
                <Stack spacing={3} sx={{alignItems: 'center'}}>
                    <Button
                        variant='outlined'
                        startIcon={<ArrowBackRounded/>}
                        onClick={() => navigate('/dashboard')}
                        sx={{
                            alignSelf: 'flex-start',
                            borderColor: 'borderLight',
                            color: 'text.primary',
                            '&:hover': {borderColor: 'primary.main'},
                        }}
                    >
                        Back to Dashboard
                    </Button>

                    <Typography variant='h4' sx={{color: 'text.primary', fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}, mt: 2}}>
                        {title}
                    </Typography>

                    {phase ? (
                        <Chip
                            label={`Planned for Phase ${phase}`}
                            size='small'
                            sx={{
                                backgroundColor: 'backgroundInput',
                                color: 'text.secondary',
                                border: '1px solid',
                                borderColor: 'borderPrimary',
                            }}
                        />
                    ) : null}

                    <Typography variant='body1' sx={{color: 'text.disabled', maxWidth: 440}}>
                        {description || 'This feature is coming soon. It will be available in an upcoming release.'}
                    </Typography>
                </Stack>
            </Paper>
        </Box>
    );
}

export default PlaceholderPage;
