import React, {useRef, useCallback, useEffect, useState} from 'react';
import {useParams} from 'react-router-dom';
import {Alert, Box, CircularProgress, Typography} from '@mui/material';

import {useTablesByFloorMap, useCreateTable} from '@/hooks/tables.hooks';

import FloorCanvas from '../components/FloorCanvas';
import LibrarySidebar from '../components/LibrarySidebar';
import PropertiesPanel from '../components/PropertiesPanel';
import {useResolveFloorMapId} from '../hooks/useResolveFloorMapId';
import {useAutoCreateFloorMap} from '../hooks/useAutoCreateFloorMap';
import {useSelection} from '../hooks/useSelection';
import {snapToGrid, getViewportCenter, DEFAULT_GRID_STEP} from '../utils/snapUtils';
import type {CanvasViewportRef, PlaceTableParams} from '../types';

function FloorEditorPage(): React.JSX.Element {
    const {eventId} = useParams<{eventId: string}>();

    // Floor map resolution
    const queryResult = useResolveFloorMapId(eventId);
    const {floorMapId, isCreating, isCreateError} = useAutoCreateFloorMap(eventId, queryResult);
    const activeMap = queryResult.data;

    // Grid step from active floor map or default
    const gridStep = activeMap?.gridStep ?? DEFAULT_GRID_STEP;

    // Canvas viewport ref — shared with LibrarySidebar
    const canvasViewportRef = useRef<CanvasViewportRef>({
        scale: 1,
        position: {x: 0, y: 0},
        containerSize: {width: 0, height: 0},
    });

    // Table selection
    const {selectedTableId, selectTable, deselect, handleCanvasClick} = useSelection();

    // Table creation
    const createTable = useCreateTable();
    const {data: tables} = useTablesByFloorMap(floorMapId);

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

    const handlePlaceTable = useCallback(
        (params: PlaceTableParams) => {
            if (!floorMapId) {
                return;
            }

            const viewport = canvasViewportRef.current;
            const center = getViewportCenter({
                containerWidth: viewport.containerSize.width,
                containerHeight: viewport.containerSize.height,
                position: viewport.position,
                scale: viewport.scale,
            });

            const snappedX = snapToGrid(center.x, gridStep);
            const snappedY = snapToGrid(center.y, gridStep);

            labelCounter.current += 1;
            const nextLabel = `T${labelCounter.current}`;

            createTable.mutate(
                {
                    venueId: 'dev-venue-001',
                    floorMapId,
                    label: nextLabel,
                    shape: params.shape,
                    capacity: params.capacity,
                    positionX: snappedX,
                    positionY: snappedY,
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
        [floorMapId, gridStep, createTable]
    );

    // Error state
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

    // Loading state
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

    // Normal render
    return (
        <Box
            sx={{
                width: '100%',
                height: '100vh',
                display: 'flex',
                overflow: 'hidden',
                bgcolor: 'background.default',
            }}
        >
            <LibrarySidebar
                floorMapId={floorMapId}
                onPlaceTable={handlePlaceTable}
            />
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
                    selectedTableId={selectedTableId ?? undefined}
                    onTableClick={selectTable}
                    onCanvasClick={handleCanvasClick}
                />
                </Box>
            </Box>

            {selectedTableId && (
                <PropertiesPanel
                    tableId={selectedTableId}
                    gridStep={gridStep}
                    onClose={deselect}
                />
            )}
        </Box>
    );
}

export default FloorEditorPage;
