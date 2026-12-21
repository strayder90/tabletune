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

export function TableHandles({target, width, height, table, panBoundsConfig, onEditTable}: HandlesProps) {
    const handles = useRef<Konva.Transformer>(null);
    const round = table.shape === 'round';
    const fixedRatio = round || table.shape === 'square';

    useLayoutEffect(() => {
        if (target.current) handles.current?.nodes([target.current]);
    }, [target]);

    function commit() {
        const node = target.current;

        if (!node) return;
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

    return <Transformer ref={handles} keepRatio={fixedRatio} flipEnabled={false} padding={4}
        {...(fixedRatio ? {enabledAnchors: ['top-left', 'top-right', 'bottom-left', 'bottom-right']} : {})}
        rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]} rotateAnchorOffset={22}
        borderStroke='#497EFF' anchorStroke='#497EFF' anchorFill='#F8FAFF' anchorSize={10}
        anchorStrokeWidth={2} borderStrokeWidth={1.6} ignoreStroke onTransformEnd={commit}
        boundBoxFunc={(oldBox, next) => next.width < 18 || next.height < 18 ? oldBox : next}/>;
}

export function TableSeats({width, height, table}: Size & Pick<TableShapeProps, 'table'>) {
    const {top, middle, bottom} = CHAIR_SURFACE;

    return <>{getTableSeats(table, width, height).map((seat, index) =>
        <Rect key={index} name='table-seat' {...seat}
            fillLinearGradientStartPoint={{x: 0, y: 0}} fillLinearGradientEndPoint={{x: 0, y: seat.height}}
            fillLinearGradientColorStops={seat.fill ? undefined : [0, top, 0.18, middle, 1, bottom]}/>)}</>;
}
