import type {JSX} from 'react';
import {Box} from '@mui/material';

import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';
import type {FloorCanvasProps} from '@modules/floorEditor/types';
import type {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';

type ContainerSize = ReturnType<typeof useContainerSize>;
type ViewportProps = Pick<FloorCanvasProps,
    'canvasViewportRef' | 'gridStep' | 'stageRef' | 'scale' | 'position' |
    'handleWheel' | 'handleDragEnd' | 'handleDragStart' | 'isDragging' |
    'panBoundsConfig' | 'transformRef' | 'commitTransform'>;

export type PreviewFloorCanvasProps = Omit<FloorCanvasProps,
    keyof ViewportProps | 'canvasContainerRef' | 'containerWidth' | 'containerHeight' |
    'showGrid' | 'previewMode' | 'tableClickable'> & {
    containerSize: ContainerSize;
    viewport: ViewportProps;
    children?: React.ReactNode;
};

function PreviewFloorCanvas({containerSize, viewport, children, ...props}: PreviewFloorCanvasProps): JSX.Element {
    return (
        <Box ref={containerSize.ref} sx={{flex: 1, position: 'relative', overflow: 'hidden'}}>
            <FloorCanvas
                {...props}
                {...viewport}
                canvasContainerRef={containerSize.ref}
                containerWidth={containerSize.width}
                containerHeight={containerSize.height}
                showGrid={false}
                previewMode
                tableClickable
            />
            {children}
        </Box>
    );
}

export default PreviewFloorCanvas;
