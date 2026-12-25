import {Box, Button, Stack, Typography} from '@mui/material';
import Error from '@mui/icons-material/Error';

import type {VenuesErrorStateProps} from '@modules/venues/types';

function VenuesErrorState({error, onRetry, onBack}: VenuesErrorStateProps) {
    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '60vh',
                p: {xs: 2, md: 3},
            }}
        >
            <Error
                sx={{
                    fontSize: {xs: 48, md: 64},
                    color: 'error.main',
                    mb: 2,
                }}
            />
            <Typography
                variant='h5'
                sx={{
                    fontWeight: 600,
                    color: 'text.primary',
                    mb: 1,
                    textAlign: 'center',
                }}
            >
                Error loading venues
            </Typography>
            <Typography
                variant='body2'
                color='text.secondary'
                sx={{
                    maxWidth: 400,
                    mb: 3,
                    textAlign: 'center',
                }}
            >
                {error?.message || 'Unable to fetch venue data. Please try again.'}
            </Typography>
            <Stack direction={{xs: 'column', sm: 'row'}} spacing={1}>
                <Button variant='contained' onClick={onRetry}>
                    Retry
                </Button>
                {onBack && (
                    <Button variant='outlined' onClick={onBack}>
                        Go Back
                    </Button>
                )}
            </Stack>
        </Box>
    );
}

export default VenuesErrorState;
