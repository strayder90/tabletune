import type {DecorElement, ShapeStyle} from '@/types/firestore';

export const DEFAULT_SHAPE_STYLE: Required<ShapeStyle> = {
    fill: '#334155', stroke: '#94A3B8', strokeWidth: 2, opacity: 1, cornerRadius: 6,
    fontSize: 18, fontWeight: 600, textAlign: 'center',
};

export function shapeStyle(element: Pick<DecorElement, 'style'> & {type?: DecorElement['type']}): Required<ShapeStyle> {
    const fill = element.type === 'shapeText' || element.type === 'shapeDirection' ? '#E2E8F0' : DEFAULT_SHAPE_STYLE.fill;

    return {...DEFAULT_SHAPE_STYLE, fill, ...element.style};
}

/** Polygon coordinates are percentages so resizing preserves the outline. */
export function regularPolygon(sides: number = 5): number[] {
    return Array.from({length: sides}, (_, index) => {
        const angle = -Math.PI / 2 + index * 2 * Math.PI / sides;

        return [50 + 48 * Math.cos(angle), 50 + 48 * Math.sin(angle)];
    }).flat();
}

export function polygonCoordinates(element: Pick<DecorElement, 'points'>, width: number, height: number) {
    return (element.points ?? regularPolygon()).map((value, index) => value / 100 * (index % 2 ? height : width));
}

export function arrowHead(width: number, height: number): number[] {
    const length = Math.min(width * 0.3, Math.max(height * 0.6, 8));

    return [width - length, height * 0.2, width, height / 2, width - length, height * 0.8];
}
