import React from 'react';
import {Button, Paper, Stack, Typography} from '@mui/material';
import SystemUpdateAltRoundedIcon from '@mui/icons-material/SystemUpdateAltRounded';

import {useAppUpdate} from '@modules/app/hooks/useAppUpdate';

function AppUpdateNotification(): React.JSX.Element | null {
    const {needRefresh, updateServiceWorker, closePrompt} = useAppUpdate();

    if (!needRefresh) {
        return null;
    }

    return (
        <Paper
            elevation={12}
            role='dialog'
            aria-label='Application update available'
            sx={{
                position: 'fixed',
                top: {xs: 0, sm: 16},
                left: {xs: 0, sm: '50%'},
                right: {xs: 0, sm: 'auto'},
                transform: {xs: 'none', sm: 'translateX(-50%)'},
                zIndex: 9999,
                maxWidth: {xs: '100%', sm: 480},
                p: {xs: 2, sm: 2.5},
                borderRadius: {xs: 0, sm: 2},
                border: '1px solid',
                borderColor: 'glassBorder',
                background: (theme) =>
                    `linear-gradient(135deg, ${theme.palette.backgroundSurfaceLight} 0%, ${theme.palette.backgroundSurface} 100%)`,
                backdropFilter: 'blur(12px)',
                boxShadow: '0 12px 40px rgba(0, 0, 0, 0.5)',
            }}
        >
            <Stack spacing={1.5}>
                <Stack direction='row' spacing={1.5} sx={{alignItems: 'center'}}>
                    <SystemUpdateAltRoundedIcon sx={{color: 'beige.main', fontSize: 24}} />
                    <Typography variant='subtitle1' sx={{color: 'text.primary', fontWeight: 700}}>
                        Application Updated
                    </Typography>
                </Stack>

                <Typography variant='body2' sx={{color: 'text.secondary', px: 0.5}}>
                    A new version of TableTune is available.
                </Typography>

                <Stack
                    direction={{xs: 'column-reverse', sm: 'row'}}
                    spacing={1}
                    sx={{justifyContent: 'flex-end', pt: 0.5}}
                >
                    <Button
                        variant='outlined'
                        size='small'
                        onClick={closePrompt}
                        sx={{
                            width: {xs: '100%', sm: 'auto'},
                            borderColor: 'borderLight',
                            color: 'text.secondary',
                            textTransform: 'none',
                            fontWeight: 600,
                            '&:hover': {
                                borderColor: 'primary.main',
                                color: 'text.primary',
                            },
                        }}
                    >
                        Later
                    </Button>
                    <Button
                        variant='contained'
                        size='small'
                        onClick={() => { void updateServiceWorker(); }}
                        sx={{
                            width: {xs: '100%', sm: 'auto'},
                            textTransform: 'none',
                            fontWeight: 600,
                            backgroundColor: 'primary.main',
                            '&:hover': {backgroundColor: 'primaryHover'},
                        }}
                    >
                        Update Now
                    </Button>
                </Stack>
            </Stack>
        </Paper>
    );
}

export default AppUpdateNotification;
