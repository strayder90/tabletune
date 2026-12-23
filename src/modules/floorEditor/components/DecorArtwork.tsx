import {useId} from 'react';
import {Ellipse, Group, Line, Path, Rect} from 'react-konva';

import type {DecorType} from '@/types/firestore';
import {floorAreaStyle, isAreaType, zoneAppearance} from '@/utils/floorAreas';
import {ART_TONES, DECOR_CATALOG, decorArtwork, isShapeType, type ArtTone} from '@modules/floorEditor/utils/decorArtwork';

import {ShapeThumbnail} from './ShapeArtwork';

const tones = Object.keys(ART_TONES) as ArtTone[];

function gradient(tone: ArtTone, width: number, height: number) {
    const [top, bottom] = ART_TONES[tone];

    return {fillLinearGradientStartPoint: {x: 0, y: 0}, fillLinearGradientEndPoint: {x: width * 0.35, y: height},
        fillLinearGradientColorStops: [0, top, 1, bottom]};
}

export function DecorArtwork({type, width, height}: {type: DecorType; width: number; height: number}) {
    return <Group scaleX={width / 100} scaleY={height / 100} listening={false}>
        {decorArtwork(type).map((shape, i) => {
            if (shape.kind === 'line') return <Line key={i} points={shape.points} stroke={shape.color} strokeWidth={shape.width} listening={false}/>;
            const shadow = 'shadow' in shape && shape.shadow ? {shadowColor: '#0a101c', shadowBlur: 4, shadowOffset: {x: 1, y: 2}, shadowOpacity: 0.55} : {};

            if (shape.kind === 'rect') return <Rect key={i} x={shape.x} y={shape.y} width={shape.width} height={shape.height}
                cornerRadius={shape.radius} {...gradient(shape.tone, shape.width, shape.height)} {...shadow}/>;

            if (shape.kind === 'ellipse') return <Ellipse key={i} x={shape.x} y={shape.y} radiusX={shape.rx} radiusY={shape.ry}
                {...gradient(shape.tone, shape.rx * 2, shape.ry * 2)} {...shadow}/>;

            return <Path key={i} data={shape.data} {...gradient(shape.tone, 100, 100)}/>;
        })}
    </Group>;
}

export function DecorThumbnail({type, stretch = false, name, element}: {
    type: DecorType; stretch?: boolean; name?: string; element?: import('@/types/firestore').DecorElement;
}) {
    const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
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
            color={element && zoneAppearance(element)?.fill}/>}
        <defs>
            {tones.map((tone) => <linearGradient key={tone} id={`${id}-${tone}`} x1='0%' y1='0%' x2='35%' y2='100%'>
                <stop offset='0%' stopColor={ART_TONES[tone][0]}/><stop offset='100%' stopColor={ART_TONES[tone][1]}/>
            </linearGradient>)}
            <filter id={`${id}-shadow`} x='-15%' y='-15%' width='130%' height='130%'>
                <feDropShadow dx='1' dy='2' stdDeviation='2' floodColor='#0a101c' floodOpacity='0.55'/>
            </filter>
        </defs>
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

function AreaThumbnail({type, name, color}: {type: Parameters<typeof floorAreaStyle>[0]; name?: string; color?: string}) {
    const style = floorAreaStyle(type);

    return <>
        <rect x='3' y='3' width='94' height='94' rx='4' fill={color || style.fill} fillOpacity='0.16'
            stroke={color || style.stroke} strokeWidth='2' strokeDasharray='5 4'/>
        <text x='8' y='17' fontSize='10' fontWeight='bold' fill={style.text}>{name || style.name}</text>
    </>;
}

