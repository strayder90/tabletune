import {useLayoutEffect, useRef} from 'react';
import type Konva from 'konva';
import {Circle, Group, Path, Rect, Text} from 'react-konva';

import type {DecorElement, StructureElement, StructureType, Table} from '@/types/firestore';
import {isAreaType} from '@/utils/floorAreas';
import {inspectZoneRectangle, zoneBounds, zoneData, type ZoneRect} from '@modules/floorEditor/utils/zoneGeometry';
import {floorOrder} from '@/utils/floorOrder';
import {drawWall, dropPosition, transformedStructure, wallEndpoints} from '@modules/floorEditor/utils/structureGeometry';
import {STRUCTURE_LABEL, structureAppearance} from '@modules/floorEditor/utils/structureAppearance';
import type {CanvasKey} from '@modules/floorEditor/utils/canvasTools';
import {snapDropped} from '@modules/floorEditor/utils/snapUtils';
import {boundTable} from '@modules/floorEditor/utils/editorGeometry';
import {syncSceneOrder} from '@modules/floorEditor/utils/sceneOrder';

import {CanvasHandles} from './EditorTable';
import {DecorObject} from './DecorObject';
import {ZoneBoundary} from './ZoneBoundary';

// Walls change length with their endpoint handles. Thin elements have no room for corner handles.
const RESIZE_ANCHORS: Partial<Record<StructureType, string[]>> = {
    wall: ['top-center', 'bottom-center'],
    door: ['middle-left', 'middle-right'],
    window: ['middle-left', 'middle-right'],
    divider: ['middle-left', 'middle-right', 'top-center', 'bottom-center'],
};

const NO_BOUNDS = {x: 0, y: 0, width: 0, height: 0};

/** Door swings and wall endpoints overhang the element, and must not stretch its resize box. */
function ignoreInBounds(node: Konva.Node | null) {
    if (node) node.getClientRect = () => NO_BOUNDS;
}

interface Props {
    multiSelectedKeys?: CanvasKey[];
    groupedKeys?: ReadonlySet<string>;
    onGroupMove?: (key: CanvasKey, x: number, y: number) => void;
    tables?: Map<string, React.ReactElement>;
    tableData?: Table[];
    objectOrder?: string[];
    elements: StructureElement[];
    decor?: DecorElement[];
    selectedDecorId?: string | null;
    onDecorSelect?: (id: string) => void;
    onDecorChange?: (id: string, changes: Partial<DecorElement>) => void;
    selectedId?: string | null;
    editor?: boolean;
    onSelect?: (id: string) => void;
    onChange?: (id: string, changes: Partial<StructureElement>) => void;
    roomWidth: number;
    roomHeight: number;
    snapStep: number;
}

export function StructureLayer({elements, decor = [], selectedDecorId, onDecorSelect, onDecorChange, tables, tableData = [], objectOrder, selectedId, editor = false, onSelect, onChange, roomWidth, roomHeight, snapStep, multiSelectedKeys, groupedKeys, onGroupMove}: Props) {
    const target = useRef<Konva.Group>(null);
    const scene = useRef<Konva.Group>(null);
    const room = {roomWidth, roomHeight};
    const active = editor && onChange && elements.find((item) => item.id === selectedId && !item.locked &&
        !groupedKeys?.has('structure:' + item.id));
    const movesTogether = (key: string) => !!multiSelectedKeys?.includes(key as CanvasKey) || !!groupedKeys?.has(key);
    const byKey = new Map(elements.map((element) => ['structure:' + element.id, element]));

    const decorByKey = new Map(decor.map((element) => ['decor:' + element.id, element]));
    const order = floorOrder(elements, tables?.keys() ?? [], objectOrder, decor);

    // Keep Konva's actual child order in sync when React components gain or lose handles.
    useLayoutEffect(() => {
        const group = scene.current;

        if (!group) return;
        syncSceneOrder(group, order);
    });

    return <Group ref={scene}>{order.map((key) => {
        const decoration = decorByKey.get(key);

        if (decoration && isAreaType(decoration.type)) {
            if (decoration.zone?.visible === false) return null;
            const bounds = zoneBounds(decoration, tableData, roomWidth, roomHeight);
            const inspect = (rect: ZoneRect) => inspectZoneRectangle(rect, decoration.id, decor, tableData, roomWidth, roomHeight);

            if (bounds) return <ZoneBoundary key={key} element={decoration} bounds={bounds}
                selected={editor && selectedDecorId === decoration.id} onSelect={editor ? onDecorSelect : undefined}
                roomWidth={roomWidth} roomHeight={roomHeight} inspectMove={(rect) => inspect(rect).invalid}
                onMove={editor && onDecorChange && !multiSelectedKeys ? (rect) => onDecorChange(decoration.id,
                    {...rect, zone: {...zoneData(decoration), tableIds: inspect(rect).tableIds}}) : undefined}/>;
        }

        if (decoration) return <DecorObject key={key} element={decoration} selected={editor && (selectedDecorId === decoration.id || !!multiSelectedKeys?.includes(key as CanvasKey))}
            editor={editor} roomWidth={roomWidth} roomHeight={roomHeight} step={snapStep}
            multiSelection={!!multiSelectedKeys || !!groupedKeys?.has(key)} movesTogether={movesTogether(key)} onGroupMove={(id, x, y) => onGroupMove?.(('decor:' + id) as CanvasKey, x, y)}
            onSelect={onDecorSelect} onChange={onDecorChange}/>;
        const element = byKey.get(key);

        if (!element) return tables?.get(key.slice('table:'.length));
        const {id, type, x, y, width, height, rotation, color, locked} = element;
        const selected = editor && (selectedId === id || !!multiSelectedKeys?.includes(key as CanvasKey));
        const movable = editor && !locked && !!onChange;
        const stroke = selected ? '#5B8CFF' : color;
        const {opacity, radius, dash, mark, label} = structureAppearance(element);

        return <Group key={key} id={'canvas-' + key} ref={active === element ? target : undefined}
            x={x} y={y} rotation={rotation} draggable={movable} listening={editor}
            onClick={() => editor && onSelect?.(id)} onTap={() => editor && onSelect?.(id)}
            onDragEnd={(event) => {
                if (!movable || (event.currentTarget && event.target !== event.currentTarget)) return;
                const together = movesTogether(key);
                const position = together ? snapDropped(event.target, snapStep) :
                    type === 'wall' ? dropPosition(element, {x: event.target.x(), y: event.target.y()}, elements, snapStep, room) :
                    boundTable({...element, ...snapDropped(event.target, snapStep), ...room, round: false});

                event.target.position(together ? {x, y} : position);

                if (together) onGroupMove?.(('structure:' + id) as CanvasKey, position.x, position.y);
                else onChange?.(id, position);
            }}>
            <Rect width={width} height={height} fill={color} opacity={opacity} stroke={stroke}
                strokeWidth={selected ? 3 : 2} hitStrokeWidth={16} dash={dash} cornerRadius={radius}/>
            {mark && <Path ref={ignoreInBounds} data={mark.path} stroke={mark.stroke} strokeWidth={mark.strokeWidth} listening={false}/>}
            {label && <Text text={label} width={width} height={height} align='center' verticalAlign='middle'
                fill={STRUCTURE_LABEL.fill} fontSize={STRUCTURE_LABEL.fontSize} fontStyle='bold'/>}
            {selected && (!movable || groupedKeys?.has(key)) && <Rect width={width + 6} height={height + 6} x={-3} y={-3} stroke='#5B8CFF' strokeWidth={2} listening={false}/>}
            {selected && !multiSelectedKeys && !groupedKeys?.has(key) && type === 'wall' && movable && [0, width].map((localX, index) =>
                <Circle key={index} ref={ignoreInBounds} x={localX} y={height / 2} radius={7} fill='#5B8CFF' stroke='#FFFFFF'
                    strokeWidth={2} draggable onDragEnd={(event) => {
                        const pointer = event.target.getStage()?.getRelativePointerPosition();

                        if (!pointer) return;
                        const [first, last] = wallEndpoints(element);
                        const updated = drawWall(index === 0 ? pointer : first, index === 1 ? pointer : last,
                            {step: snapStep, existing: elements.filter((item) => item.id !== id), room, thickness: height});

                        if (updated) onChange?.(id, updated);
                        event.target.position({x: localX, y: height / 2});
                    }}/>) }
        </Group>;
    })}
        {active && <CanvasHandles key={active.id} target={target} freeRotation minSize={4} anchors={RESIZE_ANCHORS[active.type]}
            onCommit={(node) => {
                const changes = transformedStructure(active, {x: node.x(), y: node.y(), rotation: node.rotation(),
                    scaleX: node.scaleX(), scaleY: node.scaleY()}, room);

                node.scale({x: 1, y: 1});
                node.position({x: changes?.x ?? active.x, y: changes?.y ?? active.y});
                node.rotation(changes?.rotation ?? active.rotation);

                if (changes) onChange?.(active.id, changes);
            }}/>}
    </Group>;
}
