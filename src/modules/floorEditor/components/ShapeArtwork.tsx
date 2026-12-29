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
