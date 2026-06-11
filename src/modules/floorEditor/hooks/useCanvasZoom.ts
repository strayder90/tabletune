import {useState, useCallback} from 'react';
import type Konva from 'konva';

import type {CanvasPosition, CanvasState} from '../types';
import {MIN_ZOOM, MAX_ZOOM, ZOOM_FACTOR} from '../utils/gridUtils';

interface KonvaWheelEvent {
    evt: WheelEvent;
    target: Konva.Node;
    currentTarget: Konva.Node;
}

interface KonvaDragEvent {
    target: Konva.Node;
    currentTarget: Konva.Node;
}

const INITIAL_STATE: CanvasState = {scale: 1, position: {x: 0, y: 0}};

export function useCanvasZoom(
    stageRef: React.RefObject<Konva.Stage | null>
) {
    const [canvasState, setCanvasState] = useState<CanvasState>(INITIAL_STATE);
    const [isDragging, setIsDragging] = useState<boolean>(false);

    const handleWheel = useCallback(
        (e: KonvaWheelEvent): void => {
            e.evt.preventDefault();

            const stage = stageRef.current;

            if (!stage) {
                return;
            }

            const pointer = stage.getPointerPosition();

            if (!pointer) {
                return;
            }

            setCanvasState((prev) => {
                const mousePointTo = {
                    x: (pointer.x - prev.position.x) / prev.scale,
                    y: (pointer.y - prev.position.y) / prev.scale,
                };
                const direction = e.evt.deltaY > 0 ? -1 : 1;
                const newScale =
                    direction > 0
                        ? Math.min(prev.scale / ZOOM_FACTOR, MAX_ZOOM)
                        : Math.max(prev.scale * ZOOM_FACTOR, MIN_ZOOM);
                const newPosition: CanvasPosition = {
                    x: pointer.x - mousePointTo.x * newScale,
                    y: pointer.y - mousePointTo.y * newScale,
                };

                return {scale: newScale, position: newPosition};
            });
        },
        [stageRef]
    );

    const handleDragEnd = useCallback((e: KonvaDragEvent): void => {
        const newPosition: CanvasPosition = {
            x: e.target.x(),
            y: e.target.y(),
        };

        setCanvasState((prev) => ({...prev, position: newPosition}));
        setIsDragging(false);
    }, []);

    const handleDragStart = useCallback((): void => {
        setIsDragging(true);
    }, []);

    return {
        scale: canvasState.scale,
        position: canvasState.position,
        handleWheel,
        handleDragEnd,
        handleDragStart,
        isDragging,
    };
}
