import {useMemo, useRef} from 'react';
import type Konva from 'konva';

import {useCanvasZoom} from '@modules/floorEditor/hooks/useCanvasZoom';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import type {CanvasViewportRef} from '@modules/floorEditor/types';
import {ROOM_BOUNDARY_PADDING} from '@modules/floorEditor/utils/gridUtils';

import {FLOOR_INSET, useFloorRotation} from './useFloorRotation';

export function useFloorMapViewport(width: number, height: number, floorId?: string | null, level: number = 1) {
    const stageRef = useRef<Konva.Stage | null>(null);
    const containerSize = useContainerSize();
    const {rotation, rotate, mobile} = useFloorRotation(floorId ?? undefined, level, width, height, containerSize.width, containerSize.height);
    const sideways = rotation % 180 !== 0;
    const roomWidth = sideways ? height : width;
    const roomHeight = sideways ? width : height;
    const layout = mobile ? [floorId, level, rotation, width, height, containerSize.width, containerSize.height].join(':') : width + 'x' + height;
    const canvasViewportRef = useRef<CanvasViewportRef>({
        scale: 1,
        position: {x: 0, y: 0},
        containerSize: {width: 0, height: 0},
    });
    const panBoundsConfig = useMemo(() => ({
        roomWidth, roomHeight, padding: ROOM_BOUNDARY_PADDING, fitInset: mobile ? FLOOR_INSET : undefined,
    }), [roomWidth, roomHeight, mobile]);
    const {scale, position, handleWheel, handleDragEnd, handleDragStart, isDragging, fitToScreen, transformRef, commitTransform} =
        useCanvasZoom(stageRef, panBoundsConfig, containerSize, roomWidth, roomHeight, true, layout);

    return {
        containerSize,
        fitToScreen,
        rotate,
        viewport: {viewRotation: mobile ? rotation : undefined, canvasViewportRef, stageRef, panBoundsConfig, scale, position,
            handleWheel, handleDragEnd, handleDragStart, isDragging, transformRef, commitTransform},
    };
}
