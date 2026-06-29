import React, {useRef, useMemo, useCallback, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {Box, Button, CircularProgress, Typography} from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import type Konva from 'konva';

import {useEvent} from '@/hooks/events.hooks';
import {useEventFloorMap} from '@/hooks/eventFloorMaps.hooks';
import {useFloorMap} from '@/hooks/floorMaps.hooks';
import {useReservationsByEvent} from '@/hooks/reservations.hooks';
import type {Reservation} from '@/types/firestore';

import {useResolveFloorMapId} from '../hooks/useResolveFloorMapId';
import {useAutoCreateFloorMap} from '../hooks/useAutoCreateFloorMap';
import {useCanvasZoom} from '../hooks/useCanvasZoom';
import {useContainerSize} from '../hooks/useContainerSize';
import {ROOM_WIDTH, ROOM_HEIGHT, ROOM_BOUNDARY_PADDING} from '../utils/gridUtils';
import {DEFAULT_GRID_STEP} from '../utils/snapUtils';
import FloorCanvas from '../components/FloorCanvas';
import ReservationFormDialog from '../components/ReservationFormDialog';
import type {CanvasViewportRef} from '../types';

function EventFloorPage(): React.JSX.Element {
    const {eventId} = useParams<{eventId: string}>();
    const navigate = useNavigate();

    // Floor map resolution — supports both event snapshot and active floor map
    // Priority: Event's floorMapSnapshotId → originalFloorMapId → active venue floor map
    const {data: eventForFloor, isLoading: eventLoading} = useEvent(eventId);
    const snapshotId = eventForFloor?.floorMapSnapshotId;

    const {data: eventFloorMapData, isLoading: snapshotLoading} = useEventFloorMap(snapshotId);
    const originalFloorMapId = eventFloorMapData?.originalFloorMapId;

    // Fetch the original floor map to get canvas dimensions
    const floorMapResult = useFloorMap(originalFloorMapId);

    // Standard resolution (fallback when no snapshot)
    const queryResult = useResolveFloorMapId(eventId);

    const {floorMapId: autoFloorMapId, isCreating, isCreateError} = useAutoCreateFloorMap(eventId, queryResult);

    // Determine which floor map ID to use
    const floorMapId = originalFloorMapId ?? autoFloorMapId;
    const activeMap = floorMapResult.data ?? queryResult.data;

    // Derived values
    const roomWidth = activeMap?.canvasWidth ?? ROOM_WIDTH;
    const roomHeight = activeMap?.canvasHeight ?? ROOM_HEIGHT;
    const floorBgColor = activeMap?.backgroundColor ?? '#333333';
    const gridStep = activeMap?.gridStep ?? DEFAULT_GRID_STEP;

    // Canvas setup
    const stageRef = useRef<Konva.Stage | null>(null);
    const containerSize = useContainerSize();
    const canvasViewportRef = useRef<CanvasViewportRef>({
        scale: 1,
        position: {x: 0, y: 0},
        containerSize: {width: 0, height: 0},
    });

    const panBoundsConfig = useMemo(() => ({
        roomWidth,
        roomHeight,
        padding: ROOM_BOUNDARY_PADDING,
    }), [roomWidth, roomHeight]);

    const {
        scale,
        position,
        handleWheel,
        handleDragEnd,
        handleDragStart,
        isDragging,
    } = useCanvasZoom(stageRef, panBoundsConfig, containerSize, roomWidth, roomHeight, true);

    // ── Event & reservation data ──
    // eventForFloor is already fetched above for floor map resolution
    const organizationId = eventForFloor?.organizationId ?? activeMap?.organizationId ?? '';
    const venueId = eventForFloor?.venueId ?? activeMap?.venueId ?? '';

    const {data: reservations = []} = useReservationsByEvent(eventId);

    // ── Reservation dialog state ──
    const [selectedReservationTable, setSelectedReservationTable] = useState<{
        id: string;
        label: string;
        existingReservation?: Reservation;
    } | null>(null);

    const handleTableClick = useCallback(
        (tableId: string) => {
            // Find table label from floor map tables data
            const tableLabel = tableId;

            // Look for existing reservation for this table
            const existing = reservations.find((r) => r.tableId === tableId);

            setSelectedReservationTable({
                id: tableId,
                label: tableLabel,
                existingReservation: existing,
            });
        },
        [reservations]
    );

    const handleReservationDialogClose = useCallback(() => {
        setSelectedReservationTable(null);
    }, []);

    // ── Loading state ──
    const isLoading = eventLoading || (!!snapshotId && snapshotLoading) || queryResult.isLoading;

    if (isLoading) {
        return (
            <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh'}}>
                <CircularProgress />
            </Box>
        );
    }

    // ── Error state ──
    if (queryResult.isError || isCreateError) {
        return (
            <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', p: 3}}>
                <Typography color='error'>Failed to load floor plan</Typography>
            </Box>
        );
    }

    // ── Creating floor map ──
    if (isCreating) {
        return (
            <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: 2}}>
                <CircularProgress />
                <Typography sx={{color: 'text.secondary'}}>Creating floor plan...</Typography>
            </Box>
        );
    }

    // ── No floor map fallback ──
    if (!floorMapId) {
        return (
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100vh',
                    gap: 2,
                    p: 3,
                }}
            >
                <MapOutlinedIcon sx={{fontSize: 72, color: 'text.secondary', opacity: 0.6}} />
                <Typography variant='h5' sx={{fontWeight: 600, textAlign: 'center'}}>
                    No dedicated floors found
                </Typography>
                <Typography
                    variant='body1'
                    sx={{color: 'text.secondary', textAlign: 'center', maxWidth: 420, lineHeight: 1.6}}
                >
                    Please create and assign a floor to this event.
                </Typography>
                <Button
                    variant='contained'
                    startIcon={<ArrowBackRoundedIcon />}
                    onClick={() => navigate(-1)}
                    sx={{
                        mt: 2,
                        textTransform: 'none',
                        fontWeight: 600,
                        borderRadius: 1.5,
                        px: 2.5,
                        background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                        boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                        '&:hover': {
                            background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                            boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
                        },
                    }}
                >
                    Go Back
                </Button>
            </Box>
        );
    }

    // ── Render read-only floor canvas with clickable tables ──
    return (
        <Box
            sx={{
                width: '100%',
                height: '100vh',
                overflow: 'hidden',
                bgcolor: 'background.default',
            }}
        >
            <Box sx={{width: '100%', height: '100%', position: 'relative'}}>
                <FloorCanvas
                    eventId={eventId ?? ''}
                    floorMapId={floorMapId}
                    canvasViewportRef={canvasViewportRef}
                    gridStep={gridStep}
                    stageRef={stageRef}
                    canvasContainerRef={containerSize.ref}
                    containerWidth={containerSize.width}
                    containerHeight={containerSize.height}
                    scale={scale}
                    position={position}
                    handleWheel={handleWheel}
                    handleDragEnd={handleDragEnd}
                    handleDragStart={handleDragStart}
                    isDragging={isDragging}
                    showGrid={false}
                    previewMode={true}
                    tableClickable={true}
                    backgroundColor={floorBgColor}
                    roomWidth={roomWidth}
                    roomHeight={roomHeight}
                    onTableClick={handleTableClick}
                    panBoundsConfig={panBoundsConfig}
                />
            </Box>

            {/* Reservation form dialog */}
            {selectedReservationTable && (
                <ReservationFormDialog
                    open={!!selectedReservationTable}
                    onClose={handleReservationDialogClose}
                    tableLabel={selectedReservationTable.label}
                    tableId={selectedReservationTable.id}
                    eventId={eventId ?? ''}
                    venueId={venueId}
                    organizationId={organizationId}
                    existingReservation={selectedReservationTable.existingReservation}
                />
            )}
        </Box>
    );
}

export default EventFloorPage;
