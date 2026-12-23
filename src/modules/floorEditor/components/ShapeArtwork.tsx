import {Ellipse, Group, Line, Rect, Text} from 'react-konva';

import type {DecorElement, ShapeType} from '@/types/firestore';
import {shapeArtwork, type ShapePrimitive} from '@modules/floorEditor/utils/shapeArtwork';
import {shapeStyle} from '@modules/floorEditor/utils/shapeStyle';

type ShapeElement = Pick<DecorElement, 'style' | 'name' | 'points'> & {type: ShapeType};

function KonvaPrimitive({shape}: {shape: ShapePrimitive}) {
    if (shape.kind === 'rect') return <Rect x={shape.x} y={shape.y} width={shape.width} height={shape.height}
        cornerRadius={shape.radius} fill={shape.fill} stroke={shape.stroke} strokeWidth={shape.strokeWidth}/>;

    if (shape.kind === 'ellipse') return <Ellipse x={shape.x} y={shape.y} radiusX={shape.rx} radiusY={shape.ry}
        fill={shape.fill} stroke={shape.stroke} strokeWidth={shape.strokeWidth}/>;

    if (shape.kind === 'path') return <Line points={shape.points} closed={shape.closed}
        fill={shape.fill} stroke={shape.stroke} strokeWidth={shape.strokeWidth} lineJoin='round' lineCap='round'/>;

    return <Text x={shape.x} y={shape.y} width={shape.width} height={shape.height} text={shape.text}
        fill={shape.fill} fontSize={shape.fontSize} fontFamily='Roboto, Arial, sans-serif'
        fontStyle={String(shape.fontWeight)} align={shape.align} verticalAlign='middle' wrap='none' ellipsis/>;
}

export function ShapeArtwork({element, width, height}: {element: ShapeElement; width: number; height: number}) {
    return <Group opacity={shapeStyle(element).opacity} listening={false}>
        {shapeArtwork(element, width, height).map((shape, index) => <KonvaPrimitive key={index} shape={shape}/>)}
    </Group>;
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

export function ShapeThumbnail({element, width, height, stretch = false}: {
    element: ShapeElement; width: number; height: number; stretch?: boolean;
}) {
    return <svg viewBox={`-2 -2 ${width + 4} ${height + 4}`} width={stretch ? '100%' : 58}
        height={stretch ? '100%' : 58} preserveAspectRatio={stretch ? 'none' : 'xMidYMid meet'} aria-hidden='true'>
        <g opacity={shapeStyle(element).opacity}>
            {shapeArtwork(element, width, height).map((shape, index) => <SvgPrimitive key={index} shape={shape}/>)}
        </g>
    </svg>;
}
