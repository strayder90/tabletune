import React, {useRef, useCallback, useEffect, useState, useMemo} from 'react';
import {useParams} from 'react-router-dom';
import {Alert, Box, CircularProgress, Typography} from '@mui/material';
import {useQueryClient} from '@tanstack/react-query';
import type Konva from 'konva';

import {useTablesByFloorMap, useCreateTable} from '@/hooks/tables.hooks';
import {useUpdateFloorMap} from '@/hooks/floorMaps.hooks';
import {floorMapKeys} from '@/hooks/queryKeys';

import FloorCanvas from '../components/FloorCanvas';
import LibrarySidebar from '../components/LibrarySidebar';
import PropertiesPanel from '../components/PropertiesPanel';
import FloorEditorTopBar from '../components/FloorEditorTopBar';
import StatusBar from '../components/StatusBar';
import {useResolveFloorMapId} from '../hooks/useResolveFloorMapId';
import {useAutoCreateFloorMap} from '../hooks/useAutoCreateFloorMap';
import {useSelection} from '../hooks/useSelection';
import {useCanvasZoom} from '../hooks/useCanvasZoom';
import {useContainerSize} from '../hooks/useContainerSize';
import {snapToGrid, getViewportCenter, clampToRoomBounds, DEFAULT_GRID_STEP} from '../utils/snapUtils';
import {ROOM_WIDTH, ROOM_HEIGHT, ROOM_BOUNDARY_PADDING} from '../utils/gridUtils';
import {getTableDimensions, getCircleDimensions} from '../utils/tableUtils';
import type {CanvasViewportRef, CursorPosition, PlaceTableParams, SaveState} from '../types';

function FloorEditorPage(): React.JSX.Element {
    const {eventId} = useParams<{eventId: string}>();

    // Floor map resolution
    const queryResult = useResolveFloorMapId(eventId);
    const {floorMapId, isCreating, isCreateError} = useAutoCreateFloorMap(eventId, queryResult);
    const activeMap = queryResult.data;

    // ── Derived values ──
    const gridStep = activeMap?.gridStep ?? DEFAULT_GRID_STEP;
    const roomWidth = activeMap?.canvasWidth ?? ROOM_WIDTH;
    const roomHeight = activeMap?.canvasHeight ?? ROOM_HEIGHT;
    const floorBgColor = activeMap?.backgroundColor ?? '#333333';

    // Canvas viewport ref — shared with LibrarySidebar
    const canvasViewportRef = useRef<CanvasViewportRef>({
        scale: 1,
        position: {x: 0, y: 0},
        containerSize: {width: 0, height: 0},
    });

    // ── Editor state (declared early as it's used by useCanvasZoom and other hooks) ──
    const [isPreviewMode, setIsPreviewMode] = useState(false);

    // ── Shared refs for zoom/pan (lifted from FloorCanvas to enable programmatic zoom) ──
    const stageRef = useRef<Konva.Stage | null>(null);

    const containerSize = useContainerSize();

    // Pan bounds configuration derived from room dimensions
    const panBoundsConfig = useMemo(() => ({
        roomWidth,
        roomHeight,
        padding: ROOM_BOUNDARY_PADDING,
    }), [roomWidth, roomHeight]);

    const {
        scale,
        position,
        zoomIn,
        zoomOut,
        fitToScreen,
        handleWheel,
        handleDragEnd,
        handleDragStart,
        isDragging,
        relativeZoom,
    } = useCanvasZoom(stageRef, panBoundsConfig, containerSize, roomWidth, roomHeight, isPreviewMode);

    // Table selection
    const {selectedTableId, selectTable, deselect, handleCanvasClick} = useSelection();

    // Table creation
    const createTable = useCreateTable();
    const {data: tables} = useTablesByFloorMap(floorMapId);

    // Floor map update
    const updateFloorMap = useUpdateFloorMap();

    // Query client for cache invalidation (H1)
    const queryClient = useQueryClient();

    // ── Editor state ──
    const [cursorPosition, setCursorPosition] = useState<CursorPosition | null>(null);
    const [isGridVisible, setIsGridVisible] = useState(true);
    const [, setIsDirty] = useState(false);
    const [saveState, setSaveState] = useState<SaveState>('saved');
    const [localFloorName, setLocalFloorName] = useState('');

    // Floor name error state (F3)
    const [floorNameError, setFloorNameError] = useState<string | null>(null);

    // Sync floor name from active map
    useEffect(() => {
        if (activeMap?.name) {
            setLocalFloorName(activeMap.name);
        }
    }, [activeMap?.name]);

    // Label counter for table auto-naming (race-condition safe)
    const labelCounter = useRef(0);

    // Initialize label counter when tables first arrive or change
    useEffect(() => {
        if (tables) {
            labelCounter.current = tables.length;
        }
    }, [tables]);

    // Place table error state
    const [placeError, setPlaceError] = useState<string | null>(null);

    // ── Handlers ──

    const handlePlaceTable = useCallback(
        (params: PlaceTableParams) => {
            if (!floorMapId) {
                return;
            }

            const center = getViewportCenter({
                containerWidth: containerSize.width,
                containerHeight: containerSize.height,
                position,
                scale,
            });

            const snappedX = snapToGrid(center.x, gridStep);
            const snappedY = snapToGrid(center.y, gridStep);

            // Compute dimensions for bounds clamping
            const isRound = params.shape === 'round';
            let effectiveWidth: number;
            let effectiveHeight: number;

            if (isRound) {
                const circleDims = getCircleDimensions(params.capacity);
                effectiveWidth = circleDims.radius * 2;
                effectiveHeight = circleDims.radius * 2;
            } else {
                const rectDims = getTableDimensions(params.shape, params.capacity, params.width, params.height);
                effectiveWidth = rectDims.width;
                effectiveHeight = rectDims.height;
            }

            const clamped = clampToRoomBounds({
                x: snappedX,
                y: snappedY,
                width: effectiveWidth,
                height: effectiveHeight,
                isCenterAnchored: isRound,
                roomWidth,
                roomHeight,
            });

            labelCounter.current += 1;
            const nextLabel = `T${labelCounter.current}`;

            createTable.mutate(
                {
                    venueId: 'dev-venue-001',
                    floorMapId,
                    label: nextLabel,
                    shape: params.shape,
                    capacity: params.capacity,
                    positionX: clamped.x,
                    positionY: clamped.y,
                    width: params.width,
                    height: params.height,
                },
                {
                    onError: (err: Error) => {
                        setPlaceError(err?.message || 'Failed to place table');
                    },
                    onSuccess: () => {
                        setPlaceError(null);
                    },
                }
            );
        },
        [floorMapId, gridStep, createTable, roomWidth, roomHeight, containerSize, position, scale]
    );

    const handleCanvasMouseMove = useCallback((pos: CursorPosition) => {
        setCursorPosition(pos);
    }, []);

    const handleFloorNameChange = useCallback(
        (name: string) => {
            if (!floorMapId) return;

            updateFloorMap.mutate(
                {mapId: floorMapId, data: {name}},
                {
                    onError: () => {
                        // Revert to previous name on error
                        setLocalFloorName(activeMap?.name ?? '');
                        setFloorNameError('Failed to update floor name');
                    },
                    onSuccess: () => {
                        setFloorNameError(null);
                    },
                }
            );
            setIsDirty(true);
            setSaveState('unsaved');
        },
        [floorMapId, updateFloorMap, activeMap?.name]
    );

    const handleGridToggle = useCallback(() => {
        setIsGridVisible((prev) => !prev);
    }, []);

    const handlePreviewToggle = useCallback(() => {
        setIsPreviewMode((prev) => !prev);
    }, []);

    const handleFloorMapChange = useCallback(() => {
        setSaveState('unsaved');
    }, []);

    // ── Save handler (H1) — invalidate queries to confirm persistence ──
    const handleSave = useCallback(() => {
        setSaveState('saving');
        queryClient.invalidateQueries({queryKey: floorMapKeys.all});
        setTimeout(() => setSaveState('saved'), 300);
    }, [queryClient]);

    // Escape key exits preview mode
    useEffect(() => {
        if (!isPreviewMode) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsPreviewMode(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isPreviewMode]);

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

    // ── Normal render ──
    return (
        <Box
            sx={{
                width: '100%',
                height: '100vh',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                bgcolor: 'background.default',
            }}
        >
            {floorNameError && (
                <Alert severity='error' onClose={() => setFloorNameError(null)} sx={{m: 1}}>
                    {floorNameError}
                </Alert>
            )}
            <FloorEditorTopBar
                floorMapId={floorMapId}
                floorName={localFloorName}
                isGridVisible={isGridVisible}
                isPreviewMode={isPreviewMode}
                zoomLevel={scale}
                zoomPercent={relativeZoom}
                saveState={saveState}
                onFloorNameChange={handleFloorNameChange}
                onGridToggle={handleGridToggle}
                onPreviewToggle={handlePreviewToggle}
                onZoomIn={zoomIn}
                onZoomOut={zoomOut}
                onFitToScreen={fitToScreen}
                onSave={handleSave}
            />
            <Box sx={{display: 'flex', flex: 1, overflow: 'hidden'}}>
                {!isPreviewMode && (
                    <LibrarySidebar
                        floorMapId={floorMapId}
                        onPlaceTable={handlePlaceTable}
                    />
                )}
                <Box sx={{flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden'}}>
                    {placeError && (
                        <Alert severity='error' onClose={() => setPlaceError(null)} sx={{m: 1}}>
                            {placeError}
                        </Alert>
                    )}
                    <Box sx={{flex: 1, overflow: 'hidden', position: 'relative'}}>
                        <FloorCanvas
                            eventId={eventId!}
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
                            selectedTableId={selectedTableId ?? undefined}
                            onTableClick={selectTable}
                            onCanvasClick={handleCanvasClick}
                            panBoundsConfig={panBoundsConfig}
                            showGrid={isGridVisible}
                            previewMode={isPreviewMode}
                            backgroundColor={floorBgColor}
                            onMouseMove={handleCanvasMouseMove}
                            onFloorMapChange={handleFloorMapChange}
                            roomWidth={roomWidth}
                            roomHeight={roomHeight}
                        />
                    </Box>
                    <StatusBar cursorPosition={cursorPosition} zoomPercent={relativeZoom} />
                </Box>
                {!isPreviewMode && (
                    <PropertiesPanel
                        tableId={selectedTableId ?? undefined}
                        floorMapId={floorMapId}
                        gridStep={gridStep}
                        roomWidth={roomWidth}
                        roomHeight={roomHeight}
                        backgroundColor={floorBgColor}
                        onClose={deselect}
                        onFloorMapChange={handleFloorMapChange}
                    />
                )}
            </Box>
        </Box>
    );
}

export default FloorEditorPage;
