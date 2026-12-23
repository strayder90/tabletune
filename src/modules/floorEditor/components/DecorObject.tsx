import {useRef} from 'react';
import {Group, Rect, Text} from 'react-konva';
import type Konva from 'konva';

import type {DecorElement} from '@/types/firestore';
import {boundTable} from '@modules/floorEditor/utils/editorGeometry';
import {snapToGrid} from '@modules/floorEditor/utils/snapUtils';
import {tableFootprint} from '@modules/floorEditor/utils/tableUtils';

import {CanvasHandles} from './EditorTable';
import {DecorArtwork} from './DecorArtwork';

export function DecorObject({element, selected, editor, roomWidth, roomHeight, step, onSelect, onChange}: {
    element: DecorElement; selected: boolean; editor: boolean; roomWidth: number; roomHeight: number; step: number;
    onSelect?: (id: string) => void; onChange?: (id: string, changes: Partial<DecorElement>) => void;
}) {
    const target = useRef<Konva.Group>(null);
    const movable = editor && !element.locked && !!onChange;
    const {x, y, width, height, rotation, type, id} = element;
    const room = {roomWidth, roomHeight};

    return <>
        <Group ref={target} x={x} y={y} rotation={rotation} draggable={movable} listening={editor}
            onClick={() => editor && onSelect?.(id)} onTap={() => editor && onSelect?.(id)}
            onDragEnd={(event) => {
                if (!movable || event.target !== event.currentTarget) return;
                const position = boundTable({...room, width, height, rotation, round: false,
                    x: snapToGrid(event.target.x(), step), y: snapToGrid(event.target.y(), step)});

                event.target.position(position);
                onChange?.(id, position);
            }}>
            {type === 'vipArea' ? <>
                <Rect width={width} height={height} fill='rgba(139,92,246,0.12)' listening={editor}/>
                <Rect width={width} height={height} stroke={selected ? '#5B8CFF' : '#A78BFA'}
                    strokeWidth={2} dash={[7, 5]} hitStrokeWidth={12}/>
                <Text x={8} y={7} width={Math.max(1, width - 16)} text={element.name || 'VIP Area'}
                    fontSize={13} fontStyle='bold' fill='#C4B5FD' ellipsis wrap='none'/>
            </> : <>
                <Rect width={width} height={height} fill='rgba(0,0,0,0)' stroke={selected && !movable ? '#5B8CFF' : undefined}
                    strokeWidth={2}/>
                <DecorArtwork type={type} width={width} height={height}/>
            </>}
        </Group>
        {selected && movable && <CanvasHandles target={target} freeRotation minSize={4} onCommit={(node) => {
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
}

