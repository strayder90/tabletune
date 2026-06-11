import React, {useRef} from 'react';
import {Stage, Layer, useStrictMode} from 'react-konva';
import {Box} from '@mui/material';
import type Konva from 'konva';

import GridLayer from './GridLayer';
import {useCanvasZoom} from '../hooks/useCanvasZoom';
import {useContainerSize} from '../hooks/useContainerSize';

interface FloorCanvasProps {
    eventId: string;
}

function FloorCanvas({eventId}: FloorCanvasProps): React.JSX.Element {
    useStrictMode(true);

    const containerRef = useRef<HTMLDivElement | null>(null);
    const stageRef = useRef<Konva.Stage | null>(null);

    const {scale, position, handleWheel, handleDragEnd, handleDragStart, isDragging} =
        useCanvasZoom(stageRef);
    const containerSize = useContainerSize(containerRef);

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
                    style={{cursor: isDragging ? 'grabbing' : 'grab'}}
                >
                    <Layer>
                        <GridLayer showGrid={true} />
                    </Layer>
                </Stage>
            )}
        </Box>
    );
}

export default FloorCanvas;
