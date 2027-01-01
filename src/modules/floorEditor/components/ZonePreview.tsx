import type {DecorElement} from '@/types/firestore';
import {zoneAppearance} from '@/utils/floorAreas';
import {zoneLabelLayout} from '@modules/floorEditor/utils/zoneGeometry';

/** SVG equivalent of the canvas zone for dashboard previews. */
export function ZonePreview({element}: {element: DecorElement}) {
    const appearance = zoneAppearance(element);

    if (!appearance) return null;
    const {width, height} = element;
    const label = zoneLabelLayout(element, width, height);
    const x = label.align === 'right' ? width - 8 : label.align === 'center' ? width / 2 : 8;
    const centered = element.zone?.labelPosition === 'center';

    return <svg viewBox={`0 0 ${width} ${height}`} width='100%' height='100%' preserveAspectRatio='none' aria-hidden='true'>
        <rect x={0.5} y={0.5} width={Math.max(0, width - 1)} height={Math.max(0, height - 1)}
            fill={appearance.fill} fillOpacity={label.opacity} stroke={appearance.stroke} strokeOpacity={0.65}/>
        <text x={x} y={centered ? height / 2 : 5 + label.fontSize} textAnchor={label.align === 'right' ? 'end' : label.align === 'center' ? 'middle' : 'start'}
            dominantBaseline={centered ? 'middle' : undefined} fontSize={label.fontSize} fontWeight={700} fill={element.style?.fill ?? '#E2E8F0'}>{element.name || appearance.name}</text>
    </svg>;
}
