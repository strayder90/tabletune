import React, {useRef, useCallback, useEffect, useState, useMemo} from 'react';
import {Alert, Box} from '@mui/material';
import {useQueryClient} from '@tanstack/react-query';
import type Konva from 'konva';

import {useTablesByFloorMap, useCreateTable} from '@/hooks/tables.hooks';
import {useUpdateFloorMap} from '@/hooks/floorMaps.hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import {getErrorMessage} from '@modules/app/utils/errorMessages';
import {floorMapKeys} from '@/hooks/queryKeys';
import type {FloorMap} from '@/types/firestore';
import {useSelection} from '@modules/floorEditor/hooks/useSelection';
import {useCanvasZoom} from '@modules/floorEditor/hooks/useCanvasZoom';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import {snapToGrid, getViewportCenter, clampToRoomBounds, DEFAULT_GRID_STEP} from '@modules/floorEditor/utils/snapUtils';
import {ROOM_WIDTH, ROOM_HEIGHT, ROOM_BOUNDARY_PADDING} from '@modules/floorEditor/utils/gridUtils';
import {getTableDimensions, getCircleDimensions} from '@modules/floorEditor/utils/tableUtils';
import type {CanvasViewportRef, CursorPosition, PlaceTableParams, SaveState} from '@modules/floorEditor/types';

import StatusBar from './StatusBar';
import FloorEditorTopBar from './FloorEditorTopBar';
import PropertiesPanel from './PropertiesPanel';
import LibrarySidebar from './LibrarySidebar';
import FloorCanvas from './FloorCanvas';

interface FloorEditorShellProps {
    floorMapId: string;
    activeMap: FloorMap | null;
    eventId?: string;
}

function FloorEditorShell({floorMapId, activeMap, eventId = ''}: FloorEditorShellProps): React.JSX.Element {
    // ── Phase 2 RBAC ──
    // The floor itself is a `floors` document; the tables laid out on it are
    // `tables` documents. Each write answers to its OWN bit, so a role that
    // may lay out tables but not rename a floor keeps the sidebar while
    // losing the name field, and vice versa.
    const {can} = usePermissionGate();
    const canCreateTable = can('tables', PermissionAction.CREATE);
    const canUpdateTable = can('tables', PermissionAction.UPDATE);
    const canDeleteTable = can('tables', PermissionAction.DELETE);
    const canUpdateFloor = can('floors', PermissionAction.UPDATE);

    // No table bit at all → the editor becomes a viewer. Rendering a live
    // canvas whose every control is a no-op reads as a broken tool, so the
    // shell drops the editing chrome entirely and keeps only what still
    // works: pan, zoom, fit, grid, preview. Same shape as the dashboard's
    // read-only `EventFloorPreview`.
    //
    // It also makes the canvas itself non-interactive (`interactive={false}`
    // below). Stripping the chrome was not enough: `previewMode` is the only
    // drag kill-switch Konva sees, and a viewer's `previewMode` is `false`, so
    // tables stayed draggable and every drag fired a `tables` UPDATE the rules
    // refuse — the table jumped and silently snapped back.
    const isTableReadOnly = !canCreateTable && !canUpdateTable && !canDeleteTable;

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
        transformRef,
        commitTransform,
    } = useCanvasZoom(stageRef, panBoundsConfig, containerSize, roomWidth, roomHeight, isPreviewMode);

    // Table selection
    const {selectedTableId, selectTable, deselect, handleCanvasClick} = useSelection();

    // Table creation
    const createTable = useCreateTable();
    const {data: tables} = useTablesByFloorMap(activeMap?.venueId ?? '', floorMapId);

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

    // A refused/failed table-position write (a race against a revoked bit, a
    // lost connection). Surfaced so the table's snap-back reads as "the server
    // said no" rather than a glitch.
    const [tableWriteError, setTableWriteError] = useState<string | null>(null);

    // ── Handlers ──

    const handlePlaceTable = useCallback(
        (params: PlaceTableParams) => {
            if (!floorMapId || !canCreateTable) {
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
                    venueId: activeMap?.venueId ?? '',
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
        [floorMapId, canCreateTable, gridStep, createTable, roomWidth, roomHeight, containerSize, position, scale, activeMap]
    );

    const handleCanvasMouseMove = useCallback((pos: CursorPosition) => {
        setCursorPosition(pos);
    }, []);

    const handleFloorNameChange = useCallback(
        (name: string) => {
            if (!floorMapId || !canUpdateFloor) return;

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
        [floorMapId, canUpdateFloor, updateFloorMap, activeMap?.name]
    );

    const handleGridToggle = useCallback(() => {
        setIsGridVisible((prev) => !prev);
    }, []);

    const handleTableWriteError = useCallback((error: unknown) => {
        setTableWriteError(getErrorMessage(error));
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

    // ── Normal render ──
    return (
        <Box
            sx={{
                width: '100%',
                height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']},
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
            {isTableReadOnly && (
                <Alert severity='info' sx={{m: 1}} data-testid='floor-editor-read-only'>
                    You are viewing this floor plan in read-only mode. Ask an administrator if you need to
                    add, move or remove tables.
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
                canRenameFloor={canUpdateFloor}
                onFloorNameChange={handleFloorNameChange}
                onGridToggle={handleGridToggle}
                onPreviewToggle={handlePreviewToggle}
                onZoomIn={zoomIn}
                onZoomOut={zoomOut}
                onFitToScreen={fitToScreen}
                onSave={handleSave}
            />
            <Box sx={{display: 'flex', flex: 1, overflow: 'hidden'}}>
                {/*
                  The sidebar is a creation tool and nothing else — its
                  templates are gated on `tables` CREATE, and the remaining
                  sections are "coming soon" placeholders. With no table bit at
                  all it has nothing to offer, so it leaves entirely. The
                  Properties panel stays: it is the read view of the current
                  selection, and it renders its values without the controls
                  that write. The canvas stays in both cases — a viewer's
                  canvas is not a broken one.
                */}
                {!isPreviewMode && !isTableReadOnly && (
                    <LibrarySidebar
                        floorMapId={floorMapId}
                        onPlaceTable={handlePlaceTable}
                        canCreateTable={canCreateTable}
                    />
                )}
                <Box sx={{flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden'}}>
                    {placeError && (
                        <Alert severity='error' onClose={() => setPlaceError(null)} sx={{m: 1}}>
                            {placeError}
                        </Alert>
                    )}
                    {tableWriteError && (
                        <Alert severity='error' onClose={() => setTableWriteError(null)} sx={{m: 1}}>
                            {tableWriteError}
                        </Alert>
                    )}
                    <Box sx={{flex: 1, overflow: 'hidden', position: 'relative'}}>
                        <FloorCanvas
                            eventId={eventId}
                            floorMapId={floorMapId}
                            venueId={activeMap?.venueId ?? ''}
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
                            onTableWriteError={handleTableWriteError}
                            interactive={!isTableReadOnly}
                            roomWidth={roomWidth}
                            roomHeight={roomHeight}
                            transformRef={transformRef}
                            commitTransform={commitTransform}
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
                    canUpdateFloor={canUpdateFloor}
                    canUpdateTable={canUpdateTable}
                    canDeleteTable={canDeleteTable}
                />
            )}
            </Box>
        </Box>
    );
}

export default FloorEditorShell;
