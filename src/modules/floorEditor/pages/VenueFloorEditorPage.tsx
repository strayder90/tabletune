import React from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {Box, Button, CircularProgress, Typography, useMediaQuery, useTheme} from '@mui/material';
import MapOutlined from '@mui/icons-material/MapOutlined';

import {useFloorMap} from '@/hooks/floorMaps.hooks';
import FloorEditorShell from '@modules/floorEditor/components/FloorEditorShell';

function VenueFloorEditorPage(): React.JSX.Element {
    const {floorMapId} = useParams<{floorMapId: string}>();
    const {data: activeMap, isLoading, isError} = useFloorMap(floorMapId);

    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const navigate = useNavigate();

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
                <MapOutlined sx={{fontSize: 70, color: 'text.disabled', opacity: 0.5}} />
                <Typography variant='h5' sx={{fontWeight: 600, color: 'text.primary'}}>
                    Floor Plan Editor Unavailable
                </Typography>
                <Typography variant='body1' color='text.secondary' sx={{maxWidth: 400}}>
                    For the best experience, floor plans can only be created and edited on desktop devices.
                    Please switch to a desktop or laptop computer to manage your venue layouts.
                </Typography>
                <Button
                    variant='contained'
                    onClick={() => navigate('/floor-maps')}
                    sx={{mt: 1}}
                >
                    Back to Floor Maps
                </Button>
            </Box>
        );
    }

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
