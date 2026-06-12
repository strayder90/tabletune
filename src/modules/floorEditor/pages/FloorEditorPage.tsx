import React from 'react';
import {useParams} from 'react-router-dom';
import {Box, CircularProgress, Typography} from '@mui/material';

import FloorCanvas from '../components/FloorCanvas';
import {useResolveFloorMapId} from '../hooks/useResolveFloorMapId';

function FloorEditorPage(): React.JSX.Element {
    const {eventId} = useParams<{eventId: string}>();
    // Phase 2: loading/error UI is minimal stub. Real venue resolution
    // arrives in Phase 3 — that step must add proper loading skeletons
    // and inline error recovery (retry button, etc.).
    const {data: activeMap, isLoading, isError} = useResolveFloorMapId(eventId);
    const floorMapId = activeMap?.id;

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

    if (isLoading) {
        return (
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100vh',
                }}
            >
                <CircularProgress />
            </Box>
        );
    }

    if (isError) {
        return (
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100vh',
                }}
            >
                <Typography color='error'>Failed to load floor plan</Typography>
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
            <FloorCanvas eventId={eventId} floorMapId={floorMapId} />
        </Box>
    );
}

export default FloorEditorPage;
