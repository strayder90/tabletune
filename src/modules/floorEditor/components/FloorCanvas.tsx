import React, {useEffect, useState, useCallback, useLayoutEffect, useRef} from 'react';
import {Stage, Layer, useStrictMode} from 'react-konva';
import {Box} from '@mui/material';

import GridLayer from './GridLayer';
import TableLayer from './TableLayer';
import type {FloorCanvasProps} from '../types';

function FloorCanvas({
    eventId,
    floorMapId,
    showGrid = true,
    previewMode = false,
    backgroundColor,
    canvasViewportRef,
    gridStep,
    selectedTableId,
    onTableClick,
    onCanvasClick,
    onMouseMove,
    onFloorMapChange,
    panBoundsConfig,
    roomWidth,
    roomHeight,
    stageRef,
    canvasContainerRef,
    containerWidth,
    containerHeight,
    scale,
    position,
    handleWheel,
    handleDragEnd,
    handleDragStart,
    isDragging,
}: FloorCanvasProps): React.JSX.Element {
    useStrictMode(true);

    // Local container ref for reading actual dimensions synchronously in useLayoutEffect
    const localContainerRef = useRef<HTMLDivElement | null>(null);

    const [isTableDragging, setTableIsDragging] = useState(false);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars, no-unused-vars
    const handleTableDragStart = useCallback((_tableId: string) => {
        stageRef.current?.draggable(false);
        setTableIsDragging(true);
    }, [stageRef]);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars, no-unused-vars
    const handleTableDragEnd = useCallback((_tableId: string) => {
        stageRef.current?.draggable(true);
        setTableIsDragging(false);
    }, [stageRef]);

    // Sync zoom/pan state to the ref on every change
    useEffect(() => {
        canvasViewportRef.current = {
            scale,
            position,
            containerSize: {width: containerWidth, height: containerHeight},
        };
    }, [scale, position, containerWidth, containerHeight, canvasViewportRef]);

    // Correct Konva Stage dimensions if React props are stale
    // (e.g., preview toggle causes layout change before ResizeObserver fires).
    // Position centering is handled by the useMemo in useCanvasZoom — the ResizeObserver
    // triggers a re-render with the correct centered position before paint.
    useLayoutEffect(() => {
        const stage = stageRef.current;
        const containerEl = localContainerRef.current;

        if (!stage || !containerEl) return;

        // Reading offsetWidth/offsetHeight forces a synchronous layout (reflow).
        // This gives us the actual container dimensions AFTER layout has been recalculated
        // (e.g., sidebars removed in preview) but BEFORE the browser paints.
        const actualWidth = containerEl.offsetWidth;
        const actualHeight = containerEl.offsetHeight;
        const roundedW = Math.round(actualWidth);
        const roundedH = Math.round(actualHeight);

        // Check if the Stage's React props are stale (don't match actual container size)
        if (roundedW !== containerWidth || roundedH !== containerHeight) {
            // Correct Konva Stage dimensions directly via ref (bypasses React prop cycle)
            stage.width(roundedW);
            stage.height(roundedH);
            // Position is NOT corrected here — useCanvasZoom's useMemo handles
            // centering when the ResizeObserver triggers a re-render before paint.
        }
    }, [containerWidth, containerHeight, stageRef]);

    // Stage mouse move handler for cursor position tracking
    const handleStageMouseMove = useCallback(() => {
        if (!stageRef.current || !onMouseMove) return;

        const pointer = stageRef.current.getPointerPosition();

        if (!pointer) return;

        const canvasX = (pointer.x - position.x) / scale;
        const canvasY = (pointer.y - position.y) / scale;

        onMouseMove({x: Math.round(canvasX), y: Math.round(canvasY)});
    }, [onMouseMove, position.x, position.y, scale, stageRef]);

    const cursorStyle = isDragging ? 'grabbing' : isTableDragging ? 'default' : previewMode ? 'default' : 'grab';

    return (
        <Box
            ref={(node: HTMLDivElement | null) => {
                localContainerRef.current = node;
                canvasContainerRef(node);
            }}
            sx={{
                width: '100%',
                height: '100%',
                overflow: 'hidden',
                position: 'relative',
                minHeight: '100%',
            }}
            data-event-id={eventId}
            data-testid='floor-canvas-container'
        >
            {containerWidth > 0 && containerHeight > 0 && (
                <Stage
                    ref={stageRef}
                    width={containerWidth}
                    height={containerHeight}
                    scaleX={scale}
                    scaleY={scale}
                    x={position.x}
                    y={position.y}
                    draggable={!isTableDragging && !previewMode}
                    onWheel={handleWheel}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                    onClick={(e) => { onCanvasClick?.(e as unknown as {target: EventTarget; currentTarget: EventTarget}); }}
                    onTap={(e) => { onCanvasClick?.(e as unknown as {target: EventTarget; currentTarget: EventTarget}); }}
                    onMouseMove={handleStageMouseMove}
                    style={{cursor: cursorStyle}}
                >
                    {/* Bottom layer: Grid + room background */}
                    <Layer>
                        <GridLayer
                            showGrid={showGrid}
                            previewMode={previewMode}
                            roomWidth={roomWidth}
                            roomHeight={roomHeight}
                            backgroundColor={backgroundColor ?? '#333333'}
                        />
                    </Layer>

                    {/* Top layer: Tables (render above grid) — TableLayer provides its own <Layer> */}
                    {floorMapId && (
                        <TableLayer
                            floorMapId={floorMapId}
                            gridStep={gridStep}
                            selectedTableId={selectedTableId}
                            onTableClick={onTableClick}
                            onTableDragStart={handleTableDragStart}
                            onTableDragEnd={handleTableDragEnd}
                            onFloorMapChange={onFloorMapChange}
                            panBoundsConfig={panBoundsConfig}
                            previewMode={previewMode}
                        />
                    )}
                </Stage>
            )}
        </Box>
    );
}

export default FloorCanvas;
