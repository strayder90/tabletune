import {memo, type RefObject} from 'react';
import type Konva from 'konva';
import {Circle, Group, Path, Rect, Text} from 'react-konva';

import type {StructureElement} from '@/types/firestore';
import {STRUCTURE_LABEL, structureAppearance} from '@modules/floorEditor/utils/structureAppearance';

const NO_BOUNDS = {x: 0, y: 0, width: 0, height: 0};

/** Door swings and wall endpoints overhang the element, and must not stretch its resize box. */
function ignoreInBounds(node: Konva.Node | null) {
    if (node) node.getClientRect = () => NO_BOUNDS;
}

interface Props {
    element: StructureElement;
    selected: boolean;
    grouped: boolean;
    /** Part of a selection of several objects, which has no handles of its own. */
    multiSelection: boolean;
    editor: boolean;
    movable: boolean;
    /** Set on the one element that shows resize handles. */
    target?: RefObject<Konva.Group | null>;
    onSelect: (id: string) => void;
    onDrop: (id: string, node: Konva.Node) => void;
    onWallEnd: (id: string, end: number, node: Konva.Node) => void;
}

function StructureObject({element, selected, grouped, multiSelection, editor, movable, target, onSelect, onDrop, onWallEnd}: Props) {
    const {id, type, x, y, width, height, rotation, color} = element;
    const {opacity, radius, dash, mark, label} = structureAppearance(element);

    return <Group id={'canvas-structure:' + id} ref={target}
        x={x} y={y} rotation={rotation} draggable={movable} listening={editor}
        onClick={() => editor && onSelect(id)} onTap={() => editor && onSelect(id)}
        onDragEnd={(event) => {
            if (!movable || (event.currentTarget && event.target !== event.currentTarget)) return;
            onDrop(id, event.target);
        }}>
        <Rect width={width} height={height} fill={color} opacity={opacity} stroke={selected ? '#5B8CFF' : color}
            strokeWidth={selected ? 3 : 2} hitStrokeWidth={16} dash={dash} cornerRadius={radius} perfectDrawEnabled={false}/>
        {mark && <Path ref={ignoreInBounds} data={mark.path} stroke={mark.stroke} strokeWidth={mark.strokeWidth} listening={false}/>}
        {label && <Text text={label} width={width} height={height} align='center' verticalAlign='middle'
            fill={STRUCTURE_LABEL.fill} fontSize={STRUCTURE_LABEL.fontSize} fontStyle='bold' listening={false}/>}
        {selected && (!movable || grouped) && <Rect width={width + 6} height={height + 6} x={-3} y={-3} stroke='#5B8CFF' strokeWidth={2} listening={false}/>}
        {selected && !multiSelection && !grouped && type === 'wall' && movable && [0, width].map((localX, index) =>
            <Circle key={index} ref={ignoreInBounds} x={localX} y={height / 2} radius={7} fill='#5B8CFF' stroke='#FFFFFF'
                strokeWidth={2} draggable onDragEnd={(event) => {
                    onWallEnd(id, index, event.target);
                    event.target.position({x: localX, y: height / 2});
                }}/>)}
    </Group>;
}

export default memo(StructureObject);
