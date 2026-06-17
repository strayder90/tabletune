import React from 'react';
import {useParams} from 'react-router-dom';
import {Box, CircularProgress, Typography} from '@mui/material';

import {useFloorMap} from '@/hooks/floorMaps.hooks';

import FloorEditorShell from '../components/FloorEditorShell';

function VenueFloorEditorPage(): React.JSX.Element {
    const {floorMapId} = useParams<{floorMapId: string}>();
    const {data: activeMap, isLoading, isError} = useFloorMap(floorMapId);

    // ── Error state ──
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

    // ── Loading state ──
    if (isLoading || !floorMapId) {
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

    // ── Render editor shell ──
    return (
        <FloorEditorShell
            floorMapId={floorMapId}
            activeMap={activeMap ?? null}
            eventId=''
        />
    );
}

export default VenueFloorEditorPage;
