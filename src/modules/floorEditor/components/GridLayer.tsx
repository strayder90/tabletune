import React, {useCallback} from 'react';
import {Shape, Rect} from 'react-konva';
import type Konva from 'konva';

import {
    GRID_SPACING,
    GRID_DOT_RADIUS,
    GRID_DOT_COLOR,
    ROOM_BORDER_COLOR,
    ROOM_BORDER_DASH,
    ROOM_BORDER_STROKE_WIDTH,
} from '../utils/gridUtils';
import type {GridLayerProps} from '../types';

function drawGrid(context: Konva.Context, roomWidth: number, roomHeight: number): void {
    context.beginPath();

    for (let x = 0; x < roomWidth; x += GRID_SPACING) {
        for (let y = 0; y < roomHeight; y += GRID_SPACING) {
            context.moveTo(x, y);
            context.arc(x, y, GRID_DOT_RADIUS, 0, Math.PI * 2);
        }
    }

    context.fillStyle = GRID_DOT_COLOR;
    context.fill();
}

function GridLayer({showGrid, roomWidth, roomHeight, backgroundColor}: GridLayerProps): React.JSX.Element | null {
    const sceneFunc = useCallback(
        (context: Konva.Context): void => {
            drawGrid(context, roomWidth, roomHeight);
        },
        [roomWidth, roomHeight]
    );

    if (!showGrid) {
        return (
            <Rect
                x={0}
                y={0}
                width={roomWidth}
                height={roomHeight}
                fill={backgroundColor}
                listening={false}
            />
        );
    }

    return (
        <>
            {/* Room background fill */}
            <Rect
                x={0}
                y={0}
                width={roomWidth}
                height={roomHeight}
                fill={backgroundColor}
                listening={false}
            />
            {/* Room boundary */}
            <Rect
                x={0}
                y={0}
                width={roomWidth}
                height={roomHeight}
                stroke={ROOM_BORDER_COLOR}
                dash={ROOM_BORDER_DASH}
                strokeWidth={ROOM_BORDER_STROKE_WIDTH}
                listening={false}
            />
            {/* Grid dots */}
            <Shape sceneFunc={sceneFunc} listening={false} />
        </>
    );
}

export default GridLayer;
