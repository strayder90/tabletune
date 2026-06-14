import React, {useEffect, useState, useCallback} from 'react';
import {Stage, Layer, useStrictMode} from 'react-konva';
import {Box} from '@mui/material';

import GridLayer from './GridLayer';
import TableLayer from './TableLayer';
import {useContainerSize} from '../hooks/useContainerSize';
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
    panBoundsConfig,
    roomWidth,
    roomHeight,
    stageRef,
    canvasContainerRef,
    scale,
    position,
    handleWheel,
    handleDragEnd,
    handleDragStart,
    isDragging,
}: FloorCanvasProps): React.JSX.Element {
    useStrictMode(true);

    const containerSize = useContainerSize(canvasContainerRef);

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
            containerSize,
        };
    }, [scale, position, containerSize, canvasViewportRef]);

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
            ref={canvasContainerRef}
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
            {containerSize.width > 0 && containerSize.height > 0 && (
                <Stage
                    ref={stageRef}
                    width={containerSize.width}
                    height={containerSize.height}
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
