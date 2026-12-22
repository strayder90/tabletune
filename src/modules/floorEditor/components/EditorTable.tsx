import {useLayoutEffect, useRef, type RefObject} from 'react';
import {Rect, Transformer} from 'react-konva';
import type Konva from 'konva';

import type {TableShapeProps} from '../types';
import {getTableSeats, CHAIR_SURFACE} from '../utils/tableUtils';
import {transformedTable} from '../utils/editorGeometry';

interface Size {
    width: number;
    height: number;
}

interface HandlesProps extends Size, Pick<TableShapeProps, 'table' | 'panBoundsConfig' | 'onEditTable'> {
    target: RefObject<Konva.Group | null>;
}

export function CanvasHandles({target, fixedRatio = false, anchors, freeRotation = false, minSize = 18, onCommit}: {
    target: HandlesProps['target'];
    fixedRatio?: boolean;
    /** Resize handles to show. All of them when missing. */
    anchors?: string[];
    freeRotation?: boolean;
    minSize?: number;
    onCommit: (node: Konva.Group) => void;
}) {
    const handles = useRef<Konva.Transformer>(null);

    useLayoutEffect(() => {
        if (target.current) handles.current?.nodes([target.current]);
    }, [target]);

    return <Transformer ref={handles} keepRatio={fixedRatio} flipEnabled={false} padding={4}
        {...(fixedRatio ? {enabledAnchors: ['top-left', 'top-right', 'bottom-left', 'bottom-right']} : anchors ? {enabledAnchors: anchors} : {})}
        rotationSnaps={freeRotation ? [] : [0, 45, 90, 135, 180, 225, 270, 315]}
        rotateAnchorOffset={22} borderStroke='#497EFF' anchorStroke='#497EFF' anchorFill='#F8FAFF' anchorSize={10}
        anchorStrokeWidth={2} borderStrokeWidth={1.6} ignoreStroke
        onTransformEnd={() => {if (target.current) onCommit(target.current);}}
        boundBoxFunc={(oldBox, next) => next.width < minSize || next.height < minSize ? oldBox : next}/>;
}

export function TableHandles({target, width, height, table, panBoundsConfig, onEditTable}: HandlesProps) {
    const round = table.shape === 'round';

    function commit(node: Konva.Group) {
        const changes = transformedTable({...panBoundsConfig, width, height, round,
            x: node.x(), y: node.y(), rotation: node.rotation()}, node.scaleX(), node.scaleY());

        node.scale({x: 1, y: 1});

        if (!changes) {
            node.position({x: table.positionX ?? 0, y: table.positionY ?? 0});
            node.rotation(table.rotation ?? 0);

            return;
        }
        onEditTable?.(table.id, changes);
    }

    return <CanvasHandles target={target} fixedRatio={round || table.shape === 'square'} onCommit={commit}/>;
}

export function TableSeats({width, height, table}: Size & Pick<TableShapeProps, 'table'>) {
    const {top, middle, bottom} = CHAIR_SURFACE;

    return <>{getTableSeats(table, width, height).map((seat, index) =>
        <Rect key={index} name='table-seat' {...seat}
            fillLinearGradientStartPoint={{x: 0, y: 0}} fillLinearGradientEndPoint={{x: 0, y: seat.height}}
            fillLinearGradientColorStops={seat.fill ? undefined : [0, top, 0.18, middle, 1, bottom]}/>)}</>;
}
