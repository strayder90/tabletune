import React from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {Box, Button, CircularProgress, Typography, useMediaQuery, useTheme} from '@mui/material';
import MapOutlined from '@mui/icons-material/MapOutlined';

import FloorEditorShell from '@modules/floorEditor/components/FloorEditorShell';
import {useResolveFloorMapId} from '@modules/floorEditor/hooks/useResolveFloorMapId';
import {useAutoCreateFloorMap} from '@modules/floorEditor/hooks/useAutoCreateFloorMap';

function FloorEditorPage(): React.JSX.Element {
    const {eventId} = useParams<{eventId: string}>();
    const navigate = useNavigate();

    // Floor map resolution
    const queryResult = useResolveFloorMapId(eventId);
    const {floorMapId, isCreating, isCreateError} = useAutoCreateFloorMap(eventId, queryResult);
    const activeMap = queryResult.data;

    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    // ── Mobile block ──
    if (isMobile) {
        return (
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '100vh',
                    px: 3,
                    textAlign: 'center',
                    gap: 2,
                }}
            >
                <MapOutlined sx={{fontSize: 64, color: 'text.disabled', opacity: 0.4}} />
                <Typography variant='h5' sx={{fontWeight: 600, color: 'text.primary'}}>
                    Floor Plan Editor Unavailable
                </Typography>
                <Typography variant='body2' color='text.secondary' sx={{maxWidth: 400}}>
                    For the best experience, floor plans can only be created and edited on desktop devices.
                    Please switch to a desktop or laptop computer to manage your venue layouts.
                </Typography>
                <Button
                    variant='contained'
                    onClick={() => window.location.href = '/floor-maps'}
                    sx={{mt: 1}}
                >
                    Back to Floor Maps
                </Button>
            </Box>
        );
    }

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
            key={floorMapId}
            onExit={() => navigate('/floor-maps')}
            onImported={(id: string) => navigate(`/floor-maps/floors/${id}/edit`)}
            floorMapId={floorMapId}
            activeMap={activeMap ?? null}
            eventId={eventId}
        />
    );
}

export default FloorEditorPage;
