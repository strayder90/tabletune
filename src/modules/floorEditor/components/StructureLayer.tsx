import {useRef} from 'react';
import type Konva from 'konva';
import {Arc, Circle, Group, Line, Rect, Text} from 'react-konva';

import type {StructureElement} from '@/types/firestore';
import {floorOrder} from '@/utils/floorOrder';
import {snapToGrid} from '@modules/floorEditor/utils/snapUtils';
import {drawWall} from '@modules/floorEditor/utils/structureGeometry';
import {boundTable} from '@modules/floorEditor/utils/editorGeometry';

import {CanvasHandles} from './EditorTable';

interface Props {
    tables?: Map<string, React.ReactElement>;
    objectOrder?: string[];
    elements: StructureElement[];
    selectedId?: string | null;
    editor?: boolean;
    onSelect?: (id: string) => void;
    onChange?: (id: string, changes: Partial<StructureElement>) => void;
    roomWidth: number;
    roomHeight: number;
    snapStep: number;
}

export function StructureLayer({elements, tables, objectOrder, selectedId, editor = false, onSelect, onChange, roomWidth, roomHeight, snapStep}: Props) {
    const target = useRef<Konva.Group>(null);
    const active = editor && onChange && elements.find((item) => item.id === selectedId && !item.locked);
    const byKey = new Map(elements.map((element) => ['structure:' + element.id, element]));

    return <>{floorOrder(elements, tables?.keys() ?? [], objectOrder).map((key) => {
        const element = byKey.get(key);

        if (!element) return tables?.get(key.slice('table:'.length));
        const {id, type, x, y, width, height, rotation, color, locked} = element;
        const selected = editor && selectedId === id;
        const movable = editor && !locked && !!onChange;
        const stroke = selected ? '#5B8CFF' : color;
        const lineWidth = selected ? 3 : 2;

        return <Group key={key} ref={active === element ? target : undefined}
            x={x} y={y} rotation={rotation} draggable={movable} listening={editor}
            onClick={() => editor && onSelect?.(id)} onTap={() => editor && onSelect?.(id)}
            onDragEnd={(event) => {
                if (!movable || (event.currentTarget && event.target !== event.currentTarget)) return;
                const position = boundTable({width, height, rotation, roomWidth, roomHeight, round: false,
                    x: snapToGrid(event.target.x(), snapStep), y: snapToGrid(event.target.y(), snapStep)});
                event.target.position(position);
                onChange?.(id, position);
            }}>
            <Rect width={width} height={height} fill={color} opacity={type === 'window' || type === 'divider' ? 0.35 : 0.85}
                stroke={stroke} strokeWidth={lineWidth} dash={type === 'divider' ? [6, 4] : undefined}
                cornerRadius={type === 'column' ? Math.min(width, height) / 2 : 1}/>
            {type === 'window' && <Line points={[0, height / 2, width, height / 2]} stroke={stroke} strokeWidth={2}/>}
            {type === 'door' && <Arc innerRadius={0} outerRadius={Math.min(width, height)} angle={90}
                rotation={-90} stroke={stroke} strokeWidth={2}/>}
            {type === 'stairs' && Array.from({length: 5}, (_, i) =>
                <Line key={i} points={[0, height * (i + 1) / 6, width, height * (i + 1) / 6]} stroke='#DCE1ED' strokeWidth={1}/>)}
            {(type === 'entrance' || type === 'exit') && <Text text={type === 'entrance' ? 'IN' : 'OUT'}
                width={width} height={height} align='center' verticalAlign='middle' fill='#FFFFFF' fontSize={12} fontStyle='bold'/>}
            {selected && !movable && <Rect width={width + 6} height={height + 6} x={-3} y={-3} stroke='#5B8CFF' strokeWidth={2} listening={false}/>}
            {selected && type === 'wall' && movable && [0, width].map((localX, index) =>
                <Circle key={index} x={localX} y={height / 2} radius={7} fill='#5B8CFF' stroke='#FFFFFF'
                    strokeWidth={2} draggable onDragEnd={(event) => {
                        const pointer = event.target.getStage()?.getRelativePointerPosition();

                        if (!pointer) return;
                        const radians = rotation * Math.PI / 180;
                        const first = {x, y};
                        const last = {x: x + Math.cos(radians) * width, y: y + Math.sin(radians) * width};
                        const updated = drawWall(index === 0 ? pointer : first,
                            index === 1 ? pointer : last, snapStep, elements.filter((item) => item.id !== id));

                        if (updated) onChange?.(id, {x: updated.x, y: updated.y, width: updated.width, rotation: updated.rotation});
                        event.target.position({x: localX, y: height / 2});
                    }}/>) }
        </Group>;
    })}
        {active && <CanvasHandles key={active.id} target={target} rotationOnly onCommit={(node) => {
            const rotation = (Math.round(node.rotation() * 10) % 3600 + 3600) % 3600 / 10;
            const position = boundTable({...active, round: false, roomWidth, roomHeight,
                x: Math.round(node.x()), y: Math.round(node.y()), rotation});

            node.position(position);
            node.rotation(rotation);
            onChange?.(active.id, {...position, rotation});
        }}/>}
    </>;
}
