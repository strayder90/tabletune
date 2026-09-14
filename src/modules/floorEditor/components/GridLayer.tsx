import React, {useCallback} from 'react';
import {Shape, Rect} from 'react-konva';
import type Konva from 'konva';

import {
    GRID_SPACING,
    ROOM_BORDER_COLOR,
    ROOM_BORDER_DASH,
    ROOM_BORDER_STROKE_WIDTH,
    drawGridCrosses,
} from '@modules/floorEditor/utils/gridUtils';
import type {GridLayerProps} from '@modules/floorEditor/types';

function GridLayer({showGrid, previewMode = false, roomWidth, roomHeight, backgroundColor, gridStep}: GridLayerProps): React.JSX.Element {
    const step = gridStep && gridStep > 0 ? gridStep : GRID_SPACING;

    const sceneFunc = useCallback(
        (context: Konva.Context): void => {
            drawGridCrosses(context, roomWidth, roomHeight, step);
        },
        [roomWidth, roomHeight, step]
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
