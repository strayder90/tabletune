import {Group, Rect, Text} from 'react-konva';

import type {DecorElement} from '@/types/firestore';
import {zoneAppearance} from '@/utils/floorAreas';

export function ZoneBoundary({element, bounds, selected, onSelect}: {
    element: DecorElement; bounds: {x: number; y: number; width: number; height: number}; selected: boolean;
    onSelect?: (id: string) => void;
}) {
    const appearance = zoneAppearance(element);

    if (!appearance) return null;

    return <Group x={bounds.x} y={bounds.y} listening={!!onSelect}
        onClick={() => onSelect?.(element.id)} onTap={() => onSelect?.(element.id)}>
        <Rect width={bounds.width} height={bounds.height} fill={appearance.fill} opacity={0.12} listening={false}/>
        <Rect width={bounds.width} height={bounds.height} stroke={selected ? '#5B8CFF' : appearance.stroke}
            strokeWidth={2} dash={[7, 5]} hitStrokeWidth={12}/>
        <Text x={8} y={5} width={Math.max(1, bounds.width - 16)} text={element.name || appearance.name}
            fontSize={13} fontStyle='bold' fill='#E2E8F0' ellipsis wrap='none'/>
    </Group>;
}
