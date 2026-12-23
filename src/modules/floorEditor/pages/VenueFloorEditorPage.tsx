import React from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {Box, Button, Typography, useMediaQuery, useTheme} from '@mui/material';
import MapOutlined from '@mui/icons-material/MapOutlined';

import {useFloorMap} from '@/hooks/floorMaps.hooks';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import ErrorDialog from '@modules/app/components/ErrorDialog';
import FloorLoader from '@modules/floorEditor/components/FloorLoader';
import FloorEditorShell from '@modules/floorEditor/components/FloorEditorShell';

function VenueFloorEditorPage(): React.JSX.Element {
    const {floorMapId} = useParams<{floorMapId: string}>();
    const {data: activeMap, isLoading, isError} = useFloorMap(floorMapId);
    // The editor reads the same query. Waiting for it here keeps the tables from appearing after the room.
    const {isLoading: tablesLoading} = useTablesByFloorMap(activeMap?.venueId, activeMap?.id);

    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const navigate = useNavigate();

    // Missing documents resolve to null. Undefined data can still mean the
    // query is waiting, even when isLoading is false.
    if (floorMapId && !isError && (isLoading || tablesLoading || activeMap === undefined)) {
        return (
            <Box sx={{height: '100dvh'}}>
                <FloorLoader/>
            </Box>
        );
    }

    if (!floorMapId || isError || !activeMap) {
        return (
            <ErrorDialog
                open
                title={isError ? 'Failed to load floor plan' : 'Floor plan not found'}
                message={isError
                    ? 'We could not load this floor plan. Return to Floor Maps and try again.'
                    : 'The requested floor plan could not be found. Choose another plan from Floor Maps.'}
                actionLabel='Back to Floor Maps'
                onBackToPage={() => navigate('/floor-maps')}
            />
        );
    }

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

    // ── Render editor shell ──
    return (
        <FloorEditorShell
            key={floorMapId}
            onExit={() => navigate('/floor-maps')}
            onImported={(id: string) => navigate(`/floor-maps/floors/${id}/edit`)}
            floorMapId={floorMapId}
            activeMap={activeMap}
            eventId=''
        />
    );
}

export default VenueFloorEditorPage;
