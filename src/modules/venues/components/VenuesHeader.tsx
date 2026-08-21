import {Box, Button, useMediaQuery, useTheme} from '@mui/material';
import {Add} from '@mui/icons-material';
import {useNavigate} from 'react-router-dom';

import PageHeader from '@modules/app/components/PageHeader';
import type {VenuesHeaderProps} from '@modules/venues/types';

function VenuesHeader({onCreateClick, venueCount}: VenuesHeaderProps) {
    const navigate = useNavigate();
    const theme = useTheme();
    // Back arrow is mobile-only — /venues is the post-login landing page with no parent route on desktop.
    const isDesktop = useMediaQuery(theme.breakpoints.up('md'));

    return (
        <PageHeader
            title='Venues'
            helper={`${venueCount} ${venueCount === 1 ? 'venue' : 'venues'} — select one to manage`}
            onBack={isDesktop ? undefined : () => navigate(-1)}
            tools={(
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
            )}
        />
    );
}

export default VenuesHeader;
