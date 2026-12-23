import {memo, useEffect, useImperativeHandle, useRef, type Ref} from 'react';
import type Konva from 'konva';
import {Box} from '@mui/material';

import {useCanvasZoom} from '@modules/floorEditor/hooks/useCanvasZoom';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import type {LiveValue} from '@modules/floorEditor/hooks/useLiveValue';
import type {CanvasViewportRef, CursorPosition, FloorCanvasProps} from '@modules/floorEditor/types';
import {getViewportCenter} from '@modules/floorEditor/utils/snapUtils';

import FloorCanvas from './FloorCanvas';

export interface EditorCanvasHandle {
    zoomIn: () => void;
    zoomOut: () => void;
    fitToScreen: () => void;
    /** The floor position in the middle of the screen. */
    center: () => CursorPosition;
    /** The floor position under a mouse event. */
    toFloor: (_clientX: number, _clientY: number) => CursorPosition;
    /** Call when a side panel starts to move. See `useContainerSize`. */
    holdWidth: (_target: number, _ms: number) => void;
}

type ViewportProps = 'canvasViewportRef' | 'stageRef' | 'canvasContainerRef' | 'containerWidth' | 'containerHeight' | 'scale' |
    'position' | 'handleWheel' | 'handleDragEnd' | 'handleDragStart' | 'isDragging' | 'transformRef' | 'commitTransform';

type Props = Omit<FloorCanvasProps, ViewportProps> & {
    ref?: Ref<EditorCanvasHandle>;
    /** A new value fits the floor to the screen again. */
    level: number;
    /** Kept up to date with the zoom, where 100 is the whole floor on screen. */
    zoomPercent: LiveValue<number>;
};

const NO_OP = () => {};

/**
 * The editor's canvas with its zoom, position and size.
 *
 * These change on every wheel step, so they live here and not in the shell, where each change would render every panel.
 */
function EditorCanvas({ref, level, zoomPercent, ...props}: Props) {
    const {roomWidth, roomHeight, panBoundsConfig, previewMode} = props;
    const stage = useRef<Konva.Stage | null>(null);
    const frame = useRef<HTMLDivElement>(null);
    const viewport = useRef<CanvasViewportRef>({scale: 1, position: {x: 0, y: 0}, containerSize: {width: 0, height: 0}});
    const size = useContainerSize();
    const zoom = useCanvasZoom(stage, panBoundsConfig, size, roomWidth, roomHeight, previewMode, level,
        (relative) => zoomPercent.set(100 + relative));
    const {transformRef} = zoom;

    useEffect(() => {
        zoomPercent.set(100 + zoom.relativeZoom);
    }, [zoomPercent, zoom.relativeZoom]);

    useImperativeHandle(ref, () => ({
        zoomIn: zoom.zoomIn, zoomOut: zoom.zoomOut, fitToScreen: zoom.fitToScreen, holdWidth: size.holdWidth,
        center: () => {
            const {x, y, scale} = transformRef.current;

            return getViewportCenter({containerWidth: size.width, containerHeight: size.height, position: {x, y}, scale});
        },
        toFloor: (clientX, clientY) => {
            const {x, y, scale} = transformRef.current;
            const box = frame.current!.getBoundingClientRect();

            return {x: (clientX - box.left - x) / scale, y: (clientY - box.top - y) / scale};
        },
    }));

    // While a side panel moves, the canvas keeps one size and stays centred in the changing space around it.
    return <Box ref={size.ref} sx={{height: '100%', overflow: 'hidden'}}>
        <Box ref={frame} sx={{height: '100%'}}
            style={size.held ? {width: size.width, marginLeft: `calc(50% - ${size.width / 2}px)`} : undefined}>
            <FloorCanvas {...props} canvasViewportRef={viewport} stageRef={stage} canvasContainerRef={NO_OP}
                containerWidth={size.width} containerHeight={size.height} scale={zoom.scale} position={zoom.position}
                handleWheel={zoom.handleWheel} handleDragEnd={zoom.handleDragEnd} handleDragStart={zoom.handleDragStart}
                isDragging={zoom.isDragging} transformRef={transformRef} commitTransform={zoom.commitTransform}/>
        </Box>
    </Box>;
}

export default memo(EditorCanvas);
