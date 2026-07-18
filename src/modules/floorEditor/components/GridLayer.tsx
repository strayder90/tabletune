import React, {useCallback} from 'react';
import {Shape, Rect} from 'react-konva';
import type Konva from 'konva';

import {
    GRID_SPACING,
    GRID_DOT_COLOR,
    GRID_CROSS_SIZE,
    ROOM_BORDER_COLOR,
    ROOM_BORDER_DASH,
    ROOM_BORDER_STROKE_WIDTH,
} from '@modules/floorEditor/utils/gridUtils';
import type {GridLayerProps} from '@modules/floorEditor/types';

function drawGridCrosses(context: Konva.Context, roomWidth: number, roomHeight: number): void {
    context.beginPath();
    const s = GRID_CROSS_SIZE;

    for (let x = 0; x < roomWidth; x += GRID_SPACING) {
        for (let y = 0; y < roomHeight; y += GRID_SPACING) {
            // Horizontal arm
            context.moveTo(x - s, y);
            context.lineTo(x + s, y);
            // Vertical arm
            context.moveTo(x, y - s);
            context.lineTo(x, y + s);
        }
    }

    context.strokeStyle = GRID_DOT_COLOR;
    context.lineWidth = 1;
    context.stroke();
}

function GridLayer({showGrid, previewMode = false, roomWidth, roomHeight, backgroundColor}: GridLayerProps): React.JSX.Element {
    const sceneFunc = useCallback(
        (context: Konva.Context): void => {
            drawGridCrosses(context, roomWidth, roomHeight);
        },
        [roomWidth, roomHeight]
    );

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
            {/* Grid crosses — hidden in preview mode or when showGrid is false */}
            {showGrid && !previewMode && (
                <Shape sceneFunc={sceneFunc} listening={false} />
            )}
        </>
    );
}

export default GridLayer;
