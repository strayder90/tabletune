import {Box, Button, Divider, IconButton, Typography} from '@mui/material';
import {Add, ArrowBackRounded} from '@mui/icons-material';
import {useNavigate} from 'react-router-dom';

import type {VenuesHeaderProps} from '@modules/venues/types';

function VenuesHeader({onCreateClick, venueCount}: VenuesHeaderProps) {
    const navigate = useNavigate();

    return (
        <Box>
            {/* Header row: arrow + title (no burger — page has no drawer) */}
            <Box sx={{display: 'flex', alignItems: 'center', mb: '5px', gap: 1}}>
                <IconButton onClick={() => navigate(-1)} sx={{color: 'text.secondary'}} aria-label='Go back'>
                    <ArrowBackRounded />
                </IconButton>
                <Typography variant='h4' sx={{fontWeight: 700, fontSize: {xs: '1.35rem', md: '1.75rem'}, flex: 1}}>
                    Venues
                </Typography>
            </Box>

            {/* Helper text — canonical color/variant/position (was body2 text.secondary) */}
            <Typography variant='body1' sx={{mb: '5px', color: 'rgba(255, 255, 255, 0.25)'}}>
                {venueCount} {venueCount === 1 ? 'venue' : 'venues'} — select one to manage
            </Typography>

            {/* Divider */}
            <Divider sx={{mb: '10px', borderColor: 'rgba(255, 255, 255, 0.08)'}} />

            {/* Tools row — Add Venue button (moved below divider, right-aligned) */}
            <Box sx={{display: 'flex', justifyContent: 'flex-end', mb: 2}}>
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
            </Box>
        </Box>
    );
}

export default VenuesHeader;
