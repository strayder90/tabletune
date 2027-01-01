import {useContext, useState} from 'react';
import {Group, Rect, Text} from 'react-konva';

import type {DecorElement} from '@/types/firestore';
import {ViewRotation} from '@modules/floorEditor/utils/viewRotation';
import {zoneAppearance} from '@/utils/floorAreas';
import {zoneLabelLayout, type ZoneRect} from '@modules/floorEditor/utils/zoneGeometry';

export function ZoneBoundary({element, bounds, selected, onSelect, inspectMove, onMove, roomWidth, roomHeight}: {
    element: DecorElement; bounds: {x: number; y: number; width: number; height: number}; selected: boolean;
    onSelect?: (id: string) => void;
    inspectMove?: (rect: ZoneRect) => boolean; onMove?: (rect: ZoneRect) => void; roomWidth: number; roomHeight: number;
}) {
    const [invalid, setInvalid] = useState(false);
    const appearance = zoneAppearance(element);
    const viewRotation = useContext(ViewRotation) ?? 0;

    if (!appearance) return null;
    const label = zoneLabelLayout(element, bounds.width, bounds.height, viewRotation);

    const movable = selected && !element.locked && element.zone?.boundsMode === 'drawn' && !!onMove;
    const clamp = (x: number, y: number): ZoneRect => ({...bounds,
        x: Math.max(0, Math.min(roomWidth - bounds.width, x)), y: Math.max(0, Math.min(roomHeight - bounds.height, y))});

    return <Group id={'canvas-decor:' + element.id} x={bounds.x} y={bounds.y} listening={!!onSelect} draggable={movable}
        onDragMove={(event) => {
            const rect = clamp(event.target.x(), event.target.y());

            event.target.position({x: rect.x, y: rect.y});
            setInvalid(!!inspectMove?.(rect));
        }} onDragEnd={(event) => {
            const rect = clamp(event.target.x(), event.target.y());

            if (inspectMove?.(rect)) event.target.position({x: bounds.x, y: bounds.y});
            else onMove?.(rect);
            setInvalid(false);
        }}
        onClick={() => onSelect?.(element.id)} onTap={() => onSelect?.(element.id)}>
        <Rect width={bounds.width} height={bounds.height} fill={invalid ? '#EF4444' : appearance.fill} opacity={label.opacity} listening={!!onSelect}/>
        <Rect width={bounds.width} height={bounds.height} stroke={invalid ? '#EF4444' : selected ? '#5B8CFF' : appearance.stroke}
            strokeWidth={selected ? 2 : 1} opacity={selected ? 1 : 0.65} hitStrokeWidth={12}/>
        <Text rotation={-viewRotation} x={label.x} y={label.y} width={label.width} height={label.height} align={label.align}
            verticalAlign={label.verticalAlign} text={element.name || appearance.name}
            fontSize={label.fontSize} fontStyle='bold' fill={element.style?.fill ?? '#E2E8F0'} ellipsis wrap='none'/>
    </Group>;
}
