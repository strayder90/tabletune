import React from 'react';
import {useParams} from 'react-router-dom';
import {Box, Typography} from '@mui/material';

import FloorCanvas from '../components/FloorCanvas';

function FloorEditorPage(): React.JSX.Element {
    const {eventId} = useParams<{eventId: string}>();

    if (!eventId) {
        return (
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100vh',
                }}
            >
                <Typography color='error'>Event ID is missing</Typography>
            </Box>
        );
    }

    return (
        <Box
            sx={{
                width: '100%',
                height: '100vh',
                overflow: 'hidden',
                bgcolor: 'background.default',
            }}
        >
            <FloorCanvas eventId={eventId} />
        </Box>
    );
}

export default FloorEditorPage;
