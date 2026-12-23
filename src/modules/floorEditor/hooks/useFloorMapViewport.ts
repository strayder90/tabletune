import {useMemo, useRef} from 'react';
import type Konva from 'konva';

import {useCanvasZoom} from '@modules/floorEditor/hooks/useCanvasZoom';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import type {CanvasViewportRef} from '@modules/floorEditor/types';
import {ROOM_BOUNDARY_PADDING} from '@modules/floorEditor/utils/gridUtils';

export function useFloorMapViewport(roomWidth: number, roomHeight: number) {
    const stageRef = useRef<Konva.Stage | null>(null);
    const containerSize = useContainerSize();
    const canvasViewportRef = useRef<CanvasViewportRef>({
        scale: 1,
        position: {x: 0, y: 0},
        containerSize: {width: 0, height: 0},
    });
    const panBoundsConfig = useMemo(() => ({
        roomWidth, roomHeight, padding: ROOM_BOUNDARY_PADDING,
    }), [roomWidth, roomHeight]);
    const {scale, position, handleWheel, handleDragEnd, handleDragStart, isDragging, fitToScreen, transformRef, commitTransform} =
        useCanvasZoom(stageRef, panBoundsConfig, containerSize, roomWidth, roomHeight, true, roomWidth + 'x' + roomHeight);

    return {
        containerSize,
        fitToScreen,
        viewport: {canvasViewportRef, stageRef, panBoundsConfig, scale, position, handleWheel, handleDragEnd, handleDragStart, isDragging, transformRef, commitTransform},
    };
}
