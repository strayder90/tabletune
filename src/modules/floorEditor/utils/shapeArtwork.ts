import type {DecorElement, ShapeType} from '@/types/firestore';
import {arrowHead, shapeStyle, polygonCoordinates} from '@modules/floorEditor/utils/shapeStyle';

type Paint = {fill?: string; stroke?: string; strokeWidth?: number};
type TextPaint = {fill: string; fontSize: number; fontWeight: number; align: 'left' | 'center' | 'right'};
export type ShapePrimitive =
    | ({kind: 'rect'; x: number; y: number; width: number; height: number; radius: number} & Paint)
    | ({kind: 'ellipse'; x: number; y: number; rx: number; ry: number} & Paint)
    | ({kind: 'path'; points: number[]; closed: boolean} & Paint)
    | ({kind: 'text'; x: number; y: number; width: number; height: number; text: string} & TextPaint);

export function shapeArtwork(element: Pick<DecorElement, 'style' | 'name' | 'points'> & {type: ShapeType}, width: number, height: number): ShapePrimitive[] {
    const style = shapeStyle(element);
    const paint = {fill: style.fill, stroke: style.stroke, strokeWidth: style.strokeWidth};
    const stroke = {stroke: style.stroke, strokeWidth: style.strokeWidth};
    const text = (value: string, y: number, h: number): ShapePrimitive => ({
        kind: 'text', x: 2, y, width: Math.max(1, width - 4), height: h, text: value,
        fill: style.fill, fontSize: style.fontSize, fontWeight: style.fontWeight, align: style.textAlign,
    });

    switch (element.type) {
    case 'shapeRectangle': return [{kind: 'rect', x: 0, y: 0, width, height,
        radius: Math.min(style.cornerRadius, width / 2, height / 2), ...paint}];
    case 'shapeCircle': return [{kind: 'ellipse', x: width / 2, y: height / 2, rx: width / 2, ry: height / 2, ...paint}];
    case 'shapeLine': return [{kind: 'path', points: [0, height / 2, width, height / 2], closed: false, ...stroke}];
    case 'shapeArrow': return [
        {kind: 'path', points: [0, height / 2, width, height / 2], closed: false, ...stroke},
        {kind: 'path', points: arrowHead(width, height), closed: true, ...paint},
    ];
    case 'shapePolygon': return [{kind: 'path', points: polygonCoordinates(element, width, height), closed: true, ...paint}];
    case 'shapeText': return [text(element.name || 'Text label', 0, height)];
    case 'shapeDirection': return [
        {kind: 'path', points: [width / 2, 0, width * 0.9, height * 0.63, width / 2, height * 0.48,
            width * 0.1, height * 0.63], closed: true, ...paint},
        text(element.name || 'N', height * 0.65, height * 0.35),
    ];
    }
}
