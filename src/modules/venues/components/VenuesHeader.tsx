import {Box, Button, Stack, Typography} from '@mui/material';
import {Add} from '@mui/icons-material';

import type {VenuesHeaderProps} from '@modules/venues/types';

function VenuesHeader({onCreateClick, venueCount}: VenuesHeaderProps) {
    return (
        <Stack
            direction={{xs: 'column', md: 'row'}}
            sx={{
                justifyContent: 'space-between',
                alignItems: {xs: 'flex-start', md: 'center'},
                mb: 3,
                gap: {xs: 2, md: 0},
            }}
        >
            <Box>
                <Typography
                    variant='h4'
                    sx={{
                        fontWeight: 700,
                        fontSize: {xs: '1.35rem', md: '1.75rem'},
                        letterSpacing: '-0.02em',
                    }}
                >
                    Venues
                </Typography>
                <Typography variant='body2' color='text.secondary' sx={{mt: 0.25}}>
                    {venueCount} {venueCount === 1 ? 'venue' : 'venues'} — select one to manage
                </Typography>
            </Box>
            <Button
                variant='contained'
                size='medium'
                startIcon={<Add />}
                onClick={onCreateClick}
                sx={{
                    alignSelf: {xs: 'flex-end', md: 'auto'},
                    whiteSpace: 'nowrap',
                    fontWeight: 600,
                    borderRadius: 1.5,
                    px: 2.5,
                    background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                    boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                    '&:hover': {
                        background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                        boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
                    },
                    textTransform: 'none' as const,
                }}
            >
                Add Venue
            </Button>
        </Stack>
    );
}

export default VenuesHeader;
