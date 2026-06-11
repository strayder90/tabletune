import React, {useCallback} from 'react';
import {Shape} from 'react-konva';
import type Konva from 'konva';

import {GRID_SPACING, GRID_EXTENT, GRID_DOT_RADIUS, GRID_DOT_COLOR} from '../utils/gridUtils';

interface GridLayerProps {
    showGrid: boolean;
}

function drawGrid(context: Konva.Context): void {
    context.beginPath();

    for (let x = -GRID_EXTENT; x <= GRID_EXTENT; x += GRID_SPACING) {
        for (let y = -GRID_EXTENT; y <= GRID_EXTENT; y += GRID_SPACING) {
            context.moveTo(x, y);
            context.arc(x, y, GRID_DOT_RADIUS, 0, Math.PI * 2);
        }
    }

    context.fillStyle = GRID_DOT_COLOR;
    context.fill();
}

function GridLayer({showGrid}: GridLayerProps): React.JSX.Element | null {
    const sceneFunc = useCallback(
        (context: Konva.Context): void => {
            drawGrid(context);
        },
        []
    );

    if (!showGrid) {
        return null;
    }

    return <Shape sceneFunc={sceneFunc} listening={false} />;
}

export default GridLayer;
