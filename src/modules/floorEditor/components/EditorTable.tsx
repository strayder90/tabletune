import {useLayoutEffect, useRef, type RefObject} from 'react';
import {Shape, Transformer} from 'react-konva';
import type Konva from 'konva';

import type {TableShapeProps} from '../types';
import {CHAIR_SURFACE, TABLE_SURFACE, getCornerRadius, getTableSeats, seatBounds} from '../utils/tableUtils';
import {drawSprite} from '../utils/canvasSprite';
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

export interface TableShadow {
    color: string;
    blur: number;
    offsetY: number;
}

// Room for the shadow around the chairs.
const MARGIN = 14;

// Tables of the same size share both the drawing and the geometry needed
// to place it. Limit the cache because resizing a table creates new sizes.
const layouts = new Map<string, ReturnType<typeof seatLayout>>();
const MAX_LAYOUTS = 128;

function seatLayout({shape, capacity}: Pick<TableShapeProps['table'], 'shape' | 'capacity'>, width: number, height: number) {
    const seats = getTableSeats({shape, capacity}, width, height);
    const top = shape === 'round' ? {x: -width / 2, y: -height / 2, width, height} : {x: 0, y: 0, width, height};
    const bounds = seats.length ? seatBounds(seats) : top;
    const left = Math.min(bounds.x, top.x) - MARGIN;
    const upper = Math.min(bounds.y, top.y) - MARGIN;
    const area = {x: left - bounds.x, y: upper - bounds.y,
        width: Math.max(bounds.x + bounds.width, top.x + width) + MARGIN - left,
        height: Math.max(bounds.y + bounds.height, top.y + height) + MARGIN - upper};

    return {seats, bounds, area};
}

/**
 * Everything under the tabletop: the chairs and the shadow the tabletop throws on them.
 *
 * One shape per table. A floor of 150 tables would otherwise draw 700 more objects on every frame.
 */
export function TableSeats({width, height, table, shadow}: Size & Pick<TableShapeProps, 'table'> & {shadow: TableShadow}) {
    const {shape, capacity} = table;
    const {color, blur, offsetY} = shadow;
    const key = [shape, capacity, width, height].join();
    let layout = layouts.get(key);

    if (!layout) {
        layout = seatLayout(table, width, height);

        if (layouts.size >= MAX_LAYOUTS) layouts.delete(layouts.keys().next().value!);
        layouts.set(key, layout);
    }

    const {seats, bounds, area} = layout;

    return <Shape name='table-seats' {...bounds} listening={false} sceneFunc={({_context}) => drawSprite(_context,
        ['table', key, color, blur, offsetY].join(), area, (context, scale) => {
            context.translate(-bounds.x, -bounds.y);
            drawSeats(context, seats);
            context.shadowColor = color;
            context.shadowBlur = blur * scale;
            context.shadowOffsetY = offsetY * scale;
            context.beginPath();

            if (shape === 'round') context.arc(0, 0, width / 2, 0, Math.PI * 2);
            else context.roundRect(0, 0, width, height, getCornerRadius(shape));
            context.fillStyle = TABLE_SURFACE.bottom;
            context.fill();
        })}/>;
}

function drawSeats(canvas: CanvasRenderingContext2D, seats: ReturnType<typeof getTableSeats>) {
    const {top, middle, bottom} = CHAIR_SURFACE;

    for (const seat of seats) {
        canvas.save();
        canvas.translate(seat.x, seat.y);
        canvas.rotate(seat.rotation * Math.PI / 180);
        canvas.translate(-seat.offsetX, -seat.offsetY);
        const surface = canvas.createLinearGradient(0, 0, 0, seat.height);

        surface.addColorStop(0, top);
        surface.addColorStop(0.18, middle);
        surface.addColorStop(1, bottom);
        canvas.beginPath();
        canvas.roundRect(0, 0, seat.width, seat.height, seat.cornerRadius);
        canvas.fillStyle = seat.fill ?? surface;
        canvas.fill();
        canvas.strokeStyle = seat.stroke;
        canvas.lineWidth = seat.strokeWidth;
        canvas.stroke();
        canvas.restore();
    }
}
