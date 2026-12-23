import {useLayoutEffect, useRef} from 'react';
import type Konva from 'konva';
import {Group} from 'react-konva';

import type {DecorElement, StructureElement, StructureType, Table} from '@/types/firestore';
import {isAreaType} from '@/utils/floorAreas';
import {inspectZoneRectangle, zoneBounds, zoneData, type ZoneRect} from '@modules/floorEditor/utils/zoneGeometry';
import {floorOrder} from '@/utils/floorOrder';
import {drawWall, dropPosition, transformedStructure, wallEndpoints} from '@modules/floorEditor/utils/structureGeometry';
import type {CanvasKey} from '@modules/floorEditor/utils/canvasTools';
import {snapDropped} from '@modules/floorEditor/utils/snapUtils';
import {boundTable} from '@modules/floorEditor/utils/editorGeometry';
import {syncSceneOrder} from '@modules/floorEditor/utils/sceneOrder';
import {useStableCallback} from '@modules/floorEditor/hooks/useStableCallback';

import {CanvasHandles} from './EditorTable';
import {DecorObject} from './DecorObject';
import StructureObject from './StructureObject';
import {ZoneBoundary} from './ZoneBoundary';

// Walls change length with their endpoint handles. Thin elements have no room for corner handles.
const RESIZE_ANCHORS: Partial<Record<StructureType, string[]>> = {
    wall: ['top-center', 'bottom-center'],
    door: ['middle-left', 'middle-right'],
    window: ['middle-left', 'middle-right'],
    divider: ['middle-left', 'middle-right', 'top-center', 'bottom-center'],
};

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
    const selection = new Set<string>(multiSelectedKeys);
    const movesTogether = (key: string) => selection.has(key) || !!groupedKeys?.has(key);
    const byKey = new Map(elements.map((element) => ['structure:' + element.id, element]));

    const decorByKey = new Map(decor.map((element) => ['decor:' + element.id, element]));
    const order = floorOrder(elements, tables?.keys() ?? [], objectOrder, decor);

    const selectStructure = useStableCallback((id: string) => onSelect?.(id));
    const selectDecor = useStableCallback((id: string) => onDecorSelect?.(id));
    const changeDecor = useStableCallback((id: string, changes: Partial<DecorElement>) => onDecorChange?.(id, changes));
    const moveDecorGroup = useStableCallback((id: string, x: number, y: number) => onGroupMove?.(`decor:${id}`, x, y));

    const dropStructure = useStableCallback((id: string, node: Konva.Node) => {
        const element = elements.find((item) => item.id === id);

        if (!element) return;
        const together = movesTogether('structure:' + id);
        const position = together ? snapDropped(node, snapStep) :
            element.type === 'wall' ? dropPosition(element, {x: node.x(), y: node.y()}, elements, snapStep, room) :
            boundTable({...element, ...snapDropped(node, snapStep), ...room, round: false});

        node.position(together ? {x: element.x, y: element.y} : position);

        if (together) onGroupMove?.(`structure:${id}`, position.x, position.y);
        else onChange?.(id, position);
    });

    const moveWallEnd = useStableCallback((id: string, end: number, node: Konva.Node) => {
        const pointer = node.getStage()?.getRelativePointerPosition();
        const element = elements.find((item) => item.id === id);

        if (!pointer || !element) return;
        const [first, last] = wallEndpoints(element);
        const updated = drawWall(end === 0 ? pointer : first, end === 1 ? pointer : last,
            {step: snapStep, existing: elements.filter((item) => item.id !== id), room, thickness: element.height});

        if (updated) onChange?.(id, updated);
    });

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

        if (decoration) return <DecorObject key={key} element={decoration} selected={editor && (selectedDecorId === decoration.id || selection.has(key))}
            editor={editor} roomWidth={roomWidth} roomHeight={roomHeight} step={snapStep}
            movesTogether={movesTogether(key)} onGroupMove={moveDecorGroup}
            onSelect={selectDecor} onChange={onDecorChange ? changeDecor : undefined}/>;
        const element = byKey.get(key);

        if (!element) return tables?.get(key.slice('table:'.length));
        const grouped = !!groupedKeys?.has(key);

        return <StructureObject key={key} element={element} target={active === element ? target : undefined}
            selected={editor && (selectedId === element.id || selection.has(key))} grouped={grouped}
            multiSelection={selection.has(key)} editor={editor} movable={editor && !element.locked && !!onChange}
            onSelect={selectStructure} onDrop={dropStructure} onWallEnd={moveWallEnd}/>;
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
