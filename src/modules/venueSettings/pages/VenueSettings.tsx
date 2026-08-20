import React from 'react';
import {Box, Typography, useTheme} from '@mui/material';
import {useNavigate} from 'react-router-dom';

import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {contentCardSx} from '@modules/venueSettings/styles/VenueSettings.styles';

function VenueSettings(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const {toggleDrawer} = useDrawer();

    return (
        <PageShell background={theme.palette.gradientDark}>
            <PageHeader
                title='Venue Settings'
                onBack={() => navigate('/dashboard')}
                onToggleDrawer={toggleDrawer}
            />
            <PageScrollArea withNavReserve={false}>
                <Box sx={contentCardSx}>
                    <Typography variant='body1' sx={{color: 'text.secondary'}}>
                        Venue settings and configuration will appear here.
                    </Typography>
                </Box>
            </PageScrollArea>
        </PageShell>
    );
}

export default VenueSettings;
