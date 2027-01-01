import {useContext, memo, useRef} from 'react';
import {Circle, Group, Rect, Text} from 'react-konva';
import type Konva from 'konva';

import type {DecorElement} from '@/types/firestore';
import {ViewRotation} from '@modules/floorEditor/utils/viewRotation';
import {zoneAppearance} from '@/utils/floorAreas';
import {boundTable} from '@modules/floorEditor/utils/editorGeometry';
import {snapDropped} from '@modules/floorEditor/utils/snapUtils';
import {tableFootprint} from '@modules/floorEditor/utils/tableUtils';
import {isShapeType} from '@modules/floorEditor/utils/decorArtwork';
import {regularPolygon} from '@modules/floorEditor/utils/shapeStyle';
import {zoneLabelLayout} from '@modules/floorEditor/utils/zoneGeometry';

import {CanvasHandles} from './EditorTable';
import {DecorArtwork} from './DecorArtwork';
import {ShapeArtwork} from './ShapeArtwork';

export const DecorObject = memo(function DecorObject({element, selected, editor, roomWidth, roomHeight, step, onSelect, onChange, movesTogether, onGroupMove}: {
    element: DecorElement; selected: boolean; editor: boolean; roomWidth: number; roomHeight: number; step: number;
    onSelect?: (id: string) => void; onChange?: (id: string, changes: Partial<DecorElement>) => void;
    /** Selected or grouped with other objects, so it has no resize handles of its own. */
    movesTogether?: boolean; onGroupMove?: (id: string, x: number, y: number) => void;
}) {
    const target = useRef<Konva.Group>(null);
    const movable = editor && !element.locked && !!onChange;
    const {x, y, width, height, rotation, type, id} = element;
    const room = {roomWidth, roomHeight};
    const points = element.points ?? regularPolygon();
    const area = zoneAppearance(element);
    const viewRotation = useContext(ViewRotation) ?? 0;
    const label = zoneLabelLayout(element, width, height, viewRotation);

    if (area && element.zone?.visible === false) return null;

    return <>
        <Group ref={target} id={'canvas-decor:' + id} x={x} y={y} rotation={rotation} draggable={movable} listening={editor}
            onClick={() => editor && onSelect?.(id)} onTap={() => editor && onSelect?.(id)}
            onDragEnd={(event) => {
                if (!movable || event.target !== event.currentTarget) return;
                const position = boundTable({...room, width, height, rotation, round: false,
                    ...snapDropped(event.target, step)});

                event.target.position(movesTogether ? {x, y} : position);

                if (movesTogether) onGroupMove?.(id, position.x, position.y);
                else onChange?.(id, position);
            }}>
            {area ? <>
                <Rect width={width} height={height} fill={area.fill} opacity={label.opacity} listening={editor}/>
                <Rect width={width} height={height} stroke={selected ? '#5B8CFF' : area.stroke}
                    strokeWidth={selected ? 2 : 1} opacity={selected ? 1 : 0.65} hitStrokeWidth={12}/>
                <Text rotation={-viewRotation} x={label.x} y={label.y} width={label.width} height={label.height} align={label.align}
                    verticalAlign={label.verticalAlign} text={element.name || area.name}
                    fontSize={label.fontSize} fontStyle='bold' fill={element.style?.fill ?? area.text} ellipsis wrap='none'/>
            </> : isShapeType(type) ? <>
                <Rect width={width} height={height} fill='rgba(0,0,0,0)'/>
                <ShapeArtwork element={{...element, type}} width={width} height={height}/>
                {type === 'shapePolygon' && selected && movable && points.filter((_, index) => index % 2 === 0).map((_, index) =>
                    <Circle key={index} x={points[index * 2] * width / 100} y={points[index * 2 + 1] * height / 100}
                        radius={5} fill='#5B8CFF' stroke='#FFFFFF' strokeWidth={2} draggable
                        onDragStart={(event) => {event.cancelBubble = true;}}
                        onDragEnd={(event) => {
                            event.cancelBubble = true;
                            const next = [...points];

                            next[index * 2] = Math.max(0, Math.min(100, event.target.x() / width * 100));
                            next[index * 2 + 1] = Math.max(0, Math.min(100, event.target.y() / height * 100));
                            onChange?.(id, {points: next});
                        }}/>)}
            </> : <>
                <Rect width={width} height={height} fill='rgba(0,0,0,0)' stroke={selected && !movable ? '#5B8CFF' : undefined}
                    strokeWidth={2}/>
                <DecorArtwork type={type} width={width} height={height}/>
            </>}
        </Group>
        {selected && movable && !movesTogether && <CanvasHandles target={target} fixedRatio={type === 'shapeCircle'} freeRotation minSize={4} onCommit={(node) => {
            const nextWidth = Math.max(4, Math.round(width * node.scaleX()));
            const nextHeight = Math.max(4, Math.round(height * node.scaleY()));
            const nextRotation = ((node.rotation() % 360) + 360) % 360;
            const footprint = tableFootprint({width: nextWidth, height: nextHeight, rotation: nextRotation, round: false});
            const position = footprint.width <= roomWidth && footprint.height <= roomHeight
                ? boundTable({...room, width: nextWidth, height: nextHeight, rotation: nextRotation, round: false, x: node.x(), y: node.y()}) : null;

            node.scale({x: 1, y: 1});
            node.position(position ?? {x, y});
            node.rotation(position ? nextRotation : rotation);

            if (position) onChange?.(id, {...position, width: nextWidth, height: nextHeight, rotation: nextRotation});
        }}/>}
    </>;
});

