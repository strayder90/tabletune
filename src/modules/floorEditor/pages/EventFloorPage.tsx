import React, {useRef, useMemo} from 'react';
import {useParams} from 'react-router-dom';
import {Box, CircularProgress, Typography} from '@mui/material';
import type Konva from 'konva';

import {useResolveFloorMapId} from '../hooks/useResolveFloorMapId';
import {useAutoCreateFloorMap} from '../hooks/useAutoCreateFloorMap';
import {useCanvasZoom} from '../hooks/useCanvasZoom';
import {useContainerSize} from '../hooks/useContainerSize';
import {useSelection} from '../hooks/useSelection';
import {ROOM_WIDTH, ROOM_HEIGHT, ROOM_BOUNDARY_PADDING} from '../utils/gridUtils';
import {DEFAULT_GRID_STEP} from '../utils/snapUtils';
import FloorCanvas from '../components/FloorCanvas';
import type {CanvasViewportRef} from '../types';

function EventFloorPage(): React.JSX.Element {
    const {eventId} = useParams<{eventId: string}>();

    // Floor map resolution
    const queryResult = useResolveFloorMapId(eventId);
    const {floorMapId, isCreating, isCreateError} = useAutoCreateFloorMap(eventId, queryResult);
    const activeMap = queryResult.data;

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

    const {selectedTableId, selectTable, handleCanvasClick} = useSelection();

    // ── Error state ──
    if (queryResult.isError || isCreateError) {
        return (
            <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh'}}>
                <Typography color='error'>Failed to load floor plan</Typography>
            </Box>
        );
    }

    // ── Loading state ──
    if (queryResult.isLoading || isCreating || !floorMapId) {
        return (
            <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh'}}>
                <CircularProgress />
            </Box>
        );
    }

    // ── Render read-only floor canvas ──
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
                    backgroundColor={floorBgColor}
                    roomWidth={roomWidth}
                    roomHeight={roomHeight}
                    selectedTableId={selectedTableId ?? undefined}
                    onTableClick={selectTable}
                    onCanvasClick={handleCanvasClick}
                    panBoundsConfig={panBoundsConfig}
                />
            </Box>
        </Box>
    );
}

export default EventFloorPage;
