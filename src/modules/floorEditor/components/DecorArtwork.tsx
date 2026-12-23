import {memo, useId} from 'react';
import {Shape} from 'react-konva';

import type {DecorType} from '@/types/firestore';
import {floorAreaStyle, isAreaType, zoneAppearance} from '@/utils/floorAreas';
import {ART_TONES, DECOR_CATALOG, decorArtwork, isShapeType, type ArtTone} from '@modules/floorEditor/utils/decorArtwork';
import {drawSprite} from '@modules/floorEditor/utils/canvasSprite';

import {ShapeThumbnail} from './ShapeArtwork';

const tones = Object.keys(ART_TONES) as ArtTone[];

// Room around the 100 × 100 artwork for its shadows.
const MARGIN = 10;

/** Paints the artwork in its 100 × 100 box. `scale` is how large one unit is on screen, which shadows need. */
function paintArtwork(context: CanvasRenderingContext2D, type: DecorType, scale: number) {
    function fill(tone: ArtTone, width: number, height: number, path?: Path2D) {
        const [top, bottom] = ART_TONES[tone];
        const gradient = context.createLinearGradient(0, 0, width * 0.35, height);

        gradient.addColorStop(0, top);
        gradient.addColorStop(1, bottom);
        context.fillStyle = gradient;

        if (path) context.fill(path);
        else context.fill();
    }

    for (const shape of decorArtwork(type)) {
        context.save();

        if ('shadow' in shape && shape.shadow) {
            context.shadowColor = 'rgba(10, 16, 28, 0.55)';
            context.shadowBlur = 4 * scale;
            context.shadowOffsetX = scale;
            context.shadowOffsetY = 2 * scale;
        }
        context.beginPath();

        if (shape.kind === 'line') {
            for (let i = 0; i < shape.points.length; i += 2) context.lineTo(shape.points[i], shape.points[i + 1]);
            context.strokeStyle = shape.color;
            context.lineWidth = shape.width;
            context.stroke();
        } else if (shape.kind === 'rect') {
            context.translate(shape.x, shape.y);
            context.roundRect(0, 0, shape.width, shape.height, shape.radius);
            fill(shape.tone, shape.width, shape.height);
        } else if (shape.kind === 'ellipse') {
            context.translate(shape.x, shape.y);
            context.ellipse(0, 0, shape.rx, shape.ry, 0, 0, Math.PI * 2);
            fill(shape.tone, shape.rx * 2, shape.ry * 2);
        } else fill(shape.tone, 100, 100, new Path2D(shape.data));
        context.restore();
    }
}

export const DecorArtwork = memo(function DecorArtwork({type, width, height}: {type: DecorType; width: number; height: number}) {
    const unitX = width / 100;
    const unitY = height / 100;

    return <Shape width={width} height={height} listening={false} sceneFunc={({_context}) => drawSprite(_context,
        `${type}:${width}x${height}`,
        {x: -MARGIN * unitX, y: -MARGIN * unitY, width: width + 2 * MARGIN * unitX, height: height + 2 * MARGIN * unitY},
        (context, scale) => {
            context.scale(unitX, unitY);
            paintArtwork(context, type, scale * Math.min(unitX, unitY));
        })}/>;
});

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

