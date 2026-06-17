import React from 'react';
import {useParams} from 'react-router-dom';
import {Box, CircularProgress, Typography} from '@mui/material';

import FloorEditorShell from '../components/FloorEditorShell';
import {useResolveFloorMapId} from '../hooks/useResolveFloorMapId';
import {useAutoCreateFloorMap} from '../hooks/useAutoCreateFloorMap';

function FloorEditorPage(): React.JSX.Element {
    const {eventId} = useParams<{eventId: string}>();

    // Floor map resolution
    const queryResult = useResolveFloorMapId(eventId);
    const {floorMapId, isCreating, isCreateError} = useAutoCreateFloorMap(eventId, queryResult);
    const activeMap = queryResult.data;

    // ── Error state ──
    if (queryResult.isError || isCreateError) {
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
    if (queryResult.isLoading || isCreating || !floorMapId) {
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
            eventId={eventId}
        />
    );
}

export default FloorEditorPage;
