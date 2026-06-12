import React, {useEffect, useRef} from 'react';
import {Stage, Layer, useStrictMode} from 'react-konva';
import {Box} from '@mui/material';
import type Konva from 'konva';

import GridLayer from './GridLayer';
import TableLayer from './TableLayer';
import {useCanvasZoom} from '../hooks/useCanvasZoom';
import {useContainerSize} from '../hooks/useContainerSize';
import type {FloorCanvasProps} from '../types';

function FloorCanvas({
    eventId,
    floorMapId,
    showGrid = true,
    canvasViewportRef,
    gridStep,
    selectedTableId,
    onTableClick,
    onCanvasClick,
}: FloorCanvasProps): React.JSX.Element {
    useStrictMode(true);

    const containerRef = useRef<HTMLDivElement | null>(null);
    const stageRef = useRef<Konva.Stage | null>(null);

    const {scale, position, handleWheel, handleDragEnd, handleDragStart, isDragging} =
        useCanvasZoom(stageRef);
    const containerSize = useContainerSize(containerRef);

    // Sync zoom/pan state to the ref on every change
    useEffect(() => {
        canvasViewportRef.current = {
            scale,
            position,
            containerSize,
        };
    }, [scale, position, containerSize, canvasViewportRef]);

    return (
        <Box
            ref={containerRef}
            sx={{
                width: '100%',
                height: '100vh',
                overflow: 'hidden',
                position: 'relative',
                minHeight: '100vh',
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
                    draggable={true}
                    onWheel={handleWheel}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                    onClick={(e) => { onCanvasClick?.(e as unknown as {target: EventTarget; currentTarget: EventTarget}); }}
                    onTap={(e) => { onCanvasClick?.(e as unknown as {target: EventTarget; currentTarget: EventTarget}); }}
                    style={{cursor: isDragging ? 'grabbing' : 'grab'}}
                >
                    {/* Bottom layer: Grid */}
                    <Layer>
                        <GridLayer showGrid={showGrid} />
                    </Layer>

                    {/* Top layer: Tables (render above grid) — TableLayer provides its own <Layer> */}
                    {floorMapId && (
                        <TableLayer
                            floorMapId={floorMapId}
                            gridStep={gridStep}
                            selectedTableId={selectedTableId}
                            onTableClick={onTableClick}
                        />
                    )}
                </Stage>
            )}
        </Box>
    );
}

export default FloorCanvas;
