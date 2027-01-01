import {useId} from 'react';

import type {DecorElement, DecorType, ShapeType} from '@/types/firestore';
import {floorAreaStyle, isAreaType, zoneAppearance} from '@/utils/floorAreas';
import {ART_TONES, DECOR_CATALOG, decorArtwork, isShapeType, type ArtTone} from '@modules/floorEditor/utils/decorArtwork';
import {shapeArtwork, type ShapePrimitive} from '@modules/floorEditor/utils/shapeArtwork';
import {shapeStyle} from '@modules/floorEditor/utils/shapeStyle';

/** An id without the signs that `url(#…)` does not take. */
export const useSvgId = () => useId().replace(/[^a-zA-Z0-9_-]/g, '');

// The static floor preview only needs SVG. Keep canvas and Konva imports in the editor.
const tones = Object.keys(ART_TONES) as ArtTone[];

/** The colours and the shadow of all pieces. A floor with a hundred of them needs them only once. */
export function DecorDefs({id}: {id: string}) {
    return <defs>
        {tones.map((tone) => <linearGradient key={tone} id={`${id}-${tone}`} x1='0%' y1='0%' x2='35%' y2='100%'>
            <stop offset='0%' stopColor={ART_TONES[tone][0]}/><stop offset='100%' stopColor={ART_TONES[tone][1]}/>
        </linearGradient>)}
        <filter id={`${id}-shadow`} x='-15%' y='-15%' width='130%' height='130%'>
            <feDropShadow dx='1' dy='2' stdDeviation='2' floodColor='#0a101c' floodOpacity='0.55'/>
        </filter>
    </defs>;
}

export function DecorThumbnail({type, stretch = false, name, element, defsId}: {
    type: DecorType; stretch?: boolean; name?: string; element?: DecorElement;
    /** Id of a `DecorDefs` that is already on the page. Without it the thumbnail brings its own. */
    defsId?: string;
}) {
    const ownId = useSvgId();
    const id = defsId ?? ownId;
    const {width, height} = DECOR_CATALOG[type];

    if (isShapeType(type)) return <ShapeThumbnail element={{...element, type, name: element?.name ?? name}}
        width={element?.width ?? width} height={element?.height ?? height} stretch={stretch}/>;

    const scale = 90 / Math.max(width, height);
    const w = width * scale;
    const h = height * scale;
    const transform = stretch ? undefined : `translate(${(100 - w) / 2} ${(100 - h) / 2}) scale(${w / 100} ${h / 100})`;

    return <svg viewBox='0 0 100 100' width={stretch ? '100%' : 58} height={stretch ? '100%' : 58}
        preserveAspectRatio={stretch ? 'none' : 'xMidYMid meet'} aria-hidden='true'>
        {isAreaType(type) && <AreaThumbnail type={type} name={element?.name ?? name}
            color={element && zoneAppearance(element)?.fill} fontColor={element?.style?.fill}/>}
        {!defsId && <DecorDefs id={id}/>}
        <g transform={transform}>{decorArtwork(type).map((shape, i) => {
            if (shape.kind === 'line') return <polyline key={i} points={shape.points.reduce<string[]>((pairs, n, index) =>
                index % 2 ? pairs : [...pairs, `${n},${shape.points[index + 1]}`], []).join(' ')}
                fill='none' stroke={shape.color} strokeWidth={shape.width}/>;
            const fill = `url(#${id}-${shape.tone})`;
            const filter = 'shadow' in shape && shape.shadow ? `url(#${id}-shadow)` : undefined;

            if (shape.kind === 'rect') return <rect key={i} x={shape.x} y={shape.y} width={shape.width} height={shape.height} rx={shape.radius} fill={fill} filter={filter}/>;

            if (shape.kind === 'ellipse') return <ellipse key={i} cx={shape.x} cy={shape.y} rx={shape.rx} ry={shape.ry} fill={fill} filter={filter}/>;

            return <path key={i} d={shape.data} fill={fill}/>;
        })}</g>
    </svg>;
}

function AreaThumbnail({type, name, color, fontColor}: {type: Parameters<typeof floorAreaStyle>[0]; name?: string; color?: string; fontColor?: string}) {
    const style = floorAreaStyle(type);

    return <>
        <rect x='3' y='3' width='94' height='94' rx='4' fill={color || style.fill} fillOpacity='0.16'
            stroke={color || style.stroke} strokeWidth='2' strokeDasharray='5 4'/>
        <text x='8' y='17' fontSize='10' fontWeight='bold' fill={fontColor ?? style.text}>{name || style.name}</text>
    </>;
}

function SvgPrimitive({shape}: {shape: ShapePrimitive}) {
    if (shape.kind === 'rect') return <rect x={shape.x} y={shape.y} width={shape.width} height={shape.height}
        rx={shape.radius} fill={shape.fill} stroke={shape.stroke} strokeWidth={shape.strokeWidth}/>;

    if (shape.kind === 'ellipse') return <ellipse cx={shape.x} cy={shape.y} rx={shape.rx} ry={shape.ry}
        fill={shape.fill} stroke={shape.stroke} strokeWidth={shape.strokeWidth}/>;

    if (shape.kind === 'path') {
        const points = shape.points.reduce<string[]>((pairs, n, index) =>
            index % 2 ? pairs : [...pairs, `${n},${shape.points[index + 1]}`], []).join(' ');

        return shape.closed ? <polygon points={points} fill={shape.fill} stroke={shape.stroke} strokeWidth={shape.strokeWidth}
            strokeLinejoin='round'/> : <polyline points={points} fill='none' stroke={shape.stroke}
            strokeWidth={shape.strokeWidth} strokeLinecap='round'/>;
    }

    const x = shape.align === 'left' ? shape.x : shape.align === 'right' ? shape.x + shape.width : shape.x + shape.width / 2;

    return <text x={x} y={shape.y + shape.height / 2} dominantBaseline='central'
        textAnchor={shape.align === 'left' ? 'start' : shape.align === 'right' ? 'end' : 'middle'}
        fill={shape.fill} fontSize={shape.fontSize} fontWeight={shape.fontWeight}
        fontFamily='Roboto, Arial, sans-serif'>{shape.text}</text>;
}

function ShapeThumbnail({element, width, height, stretch = false}: {
    element: Pick<DecorElement, 'style' | 'name' | 'points'> & {type: ShapeType}; width: number; height: number; stretch?: boolean;
}) {
    return <svg viewBox={`-2 -2 ${width + 4} ${height + 4}`} width={stretch ? '100%' : 58}
        height={stretch ? '100%' : 58} preserveAspectRatio={stretch ? 'none' : 'xMidYMid meet'} aria-hidden='true'>
        <g opacity={shapeStyle(element).opacity}>
            {shapeArtwork(element, width, height).map((shape, index) => <SvgPrimitive key={index} shape={shape}/>)}
        </g>
    </svg>;
}
