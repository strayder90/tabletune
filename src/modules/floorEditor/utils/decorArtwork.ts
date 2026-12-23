import {SHAPE_TYPES, type DecorType, type ShapeType} from '@/types/firestore';

export const DECOR_CATALOG: Record<DecorType, {label: string; width: number; height: number; category: 'seating' | 'venue' | 'shapes' | 'zones'}> = {
    chair: {label: 'Chair', width: 28, height: 28, category: 'seating'},
    sofa: {label: 'Sofa', width: 100, height: 40, category: 'seating'},
    lSofa: {label: 'L-shaped sofa', width: 100, height: 85, category: 'seating'},
    uSofa: {label: 'U-shaped sofa', width: 110, height: 75, category: 'seating'},
    barStool: {label: 'Bar stool', width: 24, height: 24, category: 'seating'},
    highTable: {label: 'High table', width: 48, height: 48, category: 'seating'},
    straightBar: {label: 'Straight bar', width: 160, height: 46, category: 'venue'},
    lBar: {label: 'L-shaped bar', width: 130, height: 100, category: 'venue'},
    circularBar: {label: 'Circular bar', width: 100, height: 100, category: 'venue'},
    djBooth: {label: 'DJ booth', width: 92, height: 46, category: 'venue'},
    danceFloor: {label: 'Dance floor', width: 150, height: 120, category: 'venue'},
    stage: {label: 'Stage', width: 150, height: 75, category: 'venue'},
    reception: {label: 'Reception desk', width: 85, height: 42, category: 'venue'},
    kitchen: {label: 'Kitchen', width: 130, height: 95, category: 'venue'},
    restrooms: {label: 'Restrooms', width: 75, height: 75, category: 'venue'},
    cloakroom: {label: 'Cloakroom', width: 85, height: 50, category: 'venue'},
    storage: {label: 'Storage', width: 75, height: 60, category: 'venue'},
    plant: {label: 'Plant', width: 32, height: 32, category: 'venue'},
    palmTree: {label: 'Palm tree', width: 65, height: 65, category: 'venue'},
    swimmingPool: {label: 'Swimming pool', width: 160, height: 95, category: 'venue'},
    sunbed: {label: 'Sunbed', width: 30, height: 65, category: 'venue'},
    parasol: {label: 'Parasol', width: 65, height: 65, category: 'venue'},
    cabana: {label: 'Cabana', width: 85, height: 75, category: 'venue'},
    office: {label: 'Office', width: 110, height: 90, category: 'venue'},
    ropeDivider: {label: 'Rope Divider', width: 100, height: 28, category: 'venue'},
    smokingArea: {label: 'Smoking Area', width: 180, height: 130, category: 'venue'},
    elevator: {label: 'Elevator', width: 65, height: 70, category: 'venue'},
    outdoorTerrace: {label: 'Outdoor Terrace', width: 250, height: 170, category: 'venue'},
    serviceStation: {label: 'Service Station', width: 95, height: 45, category: 'venue'},
    vipArea: {label: 'VIP Area', width: 220, height: 160, category: 'venue'},
    zone: {label: 'Zone', width: 220, height: 160, category: 'zones'},
    shapeRectangle: {label: 'Rectangle', width: 100, height: 65, category: 'shapes'},
    shapeCircle: {label: 'Circle', width: 65, height: 65, category: 'shapes'},
    shapeLine: {label: 'Line', width: 100, height: 20, category: 'shapes'},
    shapeArrow: {label: 'Arrow', width: 100, height: 30, category: 'shapes'},
    shapePolygon: {label: 'Polygon', width: 90, height: 90, category: 'shapes'},
    shapeText: {label: 'Text label', width: 140, height: 35, category: 'shapes'},
    shapeDirection: {label: 'Direction indicator', width: 45, height: 65, category: 'shapes'},
};

export function isShapeType(type: DecorType): type is ShapeType {
    return (SHAPE_TYPES as readonly DecorType[]).includes(type);
}

// Shared 100 × 100 view box for the canvas and library thumbnails.
export const ART_TONES = {
    wood: ['#bf956c', '#765338'], fabric: ['#899ab4', '#485770'],
    dark: ['#536175', '#283344'], metal: ['#b2c0cc', '#617183'],
    water: ['#63c9dc', '#28789b'], leaf: ['#8cbe70', '#286646'],
    warm: ['#e1c59b', '#a8855e'], light: ['#e0e5e9', '#9caabc'],
    purple: ['#9584d4', '#514783'], glass: ['#90b8bb', '#426b76'], red: ['#e54e58', '#8d2031'],
} as const;
export type ArtTone = keyof typeof ART_TONES;
export type ArtShape =
    | {kind: 'rect'; x: number; y: number; width: number; height: number; radius: number; tone: ArtTone; shadow?: boolean}
    | {kind: 'ellipse'; x: number; y: number; rx: number; ry: number; tone: ArtTone; shadow?: boolean}
    | {kind: 'line'; points: number[]; color: string; width: number}
    | {kind: 'path'; data: string; tone: ArtTone};

const rect = (x: number, y: number, width: number, height: number, radius: number, tone: ArtTone, shadow = false): ArtShape =>
    ({kind: 'rect', x, y, width, height, radius, tone, shadow});
const oval = (x: number, y: number, rx: number, ry: number, tone: ArtTone, shadow = false): ArtShape =>
    ({kind: 'ellipse', x, y, rx, ry, tone, shadow});
const line = (points: number[], color = '#d4deeb', width = 1): ArtShape => ({kind: 'line', points, color, width});
const range = (n: number) => Array.from({length: n}, (_, i) => i);

function sofa(x: number, y: number, w: number, h: number, count: number): ArtShape[] {
    return [rect(x, y, w, h, 5, 'dark', true), rect(x + 2, y + 2, w - 4, h * 0.22, 3, 'fabric'),
        ...range(count).map((i) => rect(x + w * 0.1 + i * w * 0.8 / count, y + h * 0.28,
            w * 0.8 / count - 1, h * 0.65, 3, 'fabric')),
        rect(x + 1, y + h * 0.22, w * 0.08, h * 0.72, 3, 'fabric'),
        rect(x + w * 0.91, y + h * 0.22, w * 0.08, h * 0.72, 3, 'fabric')];
}

function foliage(palm: boolean): ArtShape[] {
    const count = palm ? 9 : 12;
    const leaves: ArtShape[] = range(count).map((i) => {
        const angle = i * Math.PI * 2 / count;
        const x = 50 + Math.cos(angle) * 44;
        const y = 50 + Math.sin(angle) * 44;
        const dx = -Math.sin(angle) * (palm ? 7 : 10);
        const dy = Math.cos(angle) * (palm ? 7 : 10);

        return {kind: 'path', tone: 'leaf', data: `M50 50 Q${(50 + x) / 2 + dx} ${(50 + y) / 2 + dy} ${x} ${y} Q${(50 + x) / 2 - dx} ${(50 + y) / 2 - dy} 50 50Z`};
    });

    return [oval(50, 50, 17, 17, 'wood', true), ...leaves, oval(50, 50, 5, 5, 'warm')];
}

export function decorArtwork(type: DecorType): ArtShape[] {
    switch (type) {
    case 'chair': return [rect(12, 12, 76, 78, 20, 'dark', true), rect(18, 26, 64, 58, 15, 'fabric'), rect(10, 8, 80, 20, 9, 'fabric')];
    case 'sofa': return sofa(2, 8, 96, 84, 3);
    case 'lSofa': return [...sofa(2, 2, 96, 34, 3), ...sofa(2, 35, 32, 63, 1)];
    case 'uSofa': return [...sofa(2, 2, 96, 34, 3), ...sofa(2, 35, 27, 63, 1), ...sofa(71, 35, 27, 63, 1)];
    case 'barStool': return [oval(50, 52, 33, 33, 'metal', true), oval(50, 46, 38, 38, 'fabric'), oval(50, 46, 28, 28, 'dark')];
    case 'highTable': return [oval(50, 54, 43, 43, 'metal', true), oval(50, 46, 43, 43, 'wood'), oval(50, 46, 36, 36, 'warm')];
    case 'straightBar': return [rect(3, 10, 94, 80, 8, 'wood', true), rect(6, 14, 88, 42, 5, 'warm'),
        ...range(5).map((i) => line([12 + i * 18, 19, 12 + i * 18, 51], '#987652', 0.7)), rect(9, 64, 82, 16, 3, 'dark')];
    case 'lBar': return [rect(3, 3, 94, 32, 5, 'wood', true), rect(3, 31, 32, 66, 5, 'wood', true),
        rect(6, 6, 88, 23, 3, 'warm'), rect(6, 31, 23, 62, 3, 'warm')];
    case 'circularBar': return [oval(50, 50, 47, 47, 'wood', true), oval(50, 50, 41, 41, 'warm'),
        oval(50, 50, 25, 25, 'dark'), oval(50, 50, 19, 19, 'metal')];
    case 'djBooth': return [rect(3, 8, 94, 84, 7, 'dark', true), rect(8, 15, 84, 63, 4, 'metal'),
        oval(24, 45, 13, 24, 'dark'), oval(76, 45, 13, 24, 'dark'), oval(24, 45, 4, 7, 'purple'),
        oval(76, 45, 4, 7, 'purple'), rect(40, 23, 20, 47, 3, 'dark'),
        ...range(4).map((i) => line([43, 30 + i * 9, 57, 30 + i * 9], '#9fb4ca'))];
    case 'danceFloor': return [rect(2, 2, 96, 96, 3, 'dark', true),
        ...range(6).flatMap((y) => range(8).map((x) => rect(5 + x * 11.4, 5 + y * 15, 10.4, 13.8, 1, (x + y) % 3 === 0 ? 'purple' : 'dark')))];
    case 'stage': return [rect(3, 5, 94, 90, 4, 'dark', true), rect(6, 8, 88, 75, 3, 'wood'),
        ...range(7).map((i) => line([12 + i * 12, 10, 12 + i * 12, 80], '#8e694a')), rect(12, 86, 76, 6, 2, 'metal')];
    case 'reception': return [rect(3, 10, 94, 80, 18, 'wood', true), rect(7, 14, 86, 50, 12, 'warm'),
        rect(34, 22, 32, 23, 3, 'dark'), rect(39, 25, 22, 14, 2, 'glass')];
    case 'kitchen': return [rect(2, 2, 96, 96, 5, 'dark', true), rect(5, 5, 90, 25, 3, 'metal'),
        rect(5, 30, 25, 65, 3, 'metal'), rect(10, 9, 25, 17, 3, 'dark'),
        ...range(4).map((i) => oval(48 + (i % 2) * 13, 11 + Math.floor(i / 2) * 11, 4, 4, 'dark')), rect(9, 40, 17, 22, 4, 'glass')];
    case 'restrooms': return [rect(3, 3, 94, 94, 6, 'dark', true), line([50, 7, 50, 93], '#aab8c5', 3),
        ...[26, 74].flatMap((x) => [rect(x - 12, 12, 24, 15, 4, 'light'), oval(x, 35, 12, 17, 'light'),
            oval(x, 35, 6, 10, 'glass'), rect(x - 12, 73, 24, 15, 4, 'metal')])];
    case 'cloakroom': return [rect(3, 8, 94, 84, 6, 'wood', true), rect(7, 13, 86, 12, 3, 'metal'),
        ...range(6).map((i) => rect(10 + i * 14, 32, 11, 48, 4, i % 2 ? 'fabric' : 'dark'))];
    case 'storage': return [rect(3, 4, 94, 92, 5, 'dark', true),
        ...range(3).flatMap((y) => range(3).map((x) => rect(8 + x * 29, 9 + y * 28, 25, 24, 3, 'wood')))];
    case 'plant': return foliage(false);
    case 'palmTree': return foliage(true);
    case 'swimmingPool': return [rect(2, 2, 96, 96, 9, 'light', true), rect(6, 7, 88, 86, 7, 'water'),
        ...range(4).map((i) => line([12, 25 + i * 16, 88, 25 + i * 16], '#83d7e5', 0.8)), line([79, 3, 79, 24, 86, 24, 86, 3], '#e0e5e9', 2)];
    case 'sunbed': return [rect(10, 2, 80, 96, 8, 'wood', true), rect(17, 7, 66, 28, 5, 'warm'), rect(17, 38, 66, 54, 5, 'fabric')];
    case 'parasol': return [oval(50, 50, 47, 47, 'warm', true),
        ...range(8).map((i) => line([50, 50, 50 + 45 * Math.cos(i * Math.PI / 4), 50 + 45 * Math.sin(i * Math.PI / 4)], '#9d7958')),
        oval(50, 50, 5, 5, 'wood')];
    case 'cabana': return [rect(3, 3, 94, 94, 6, 'wood', true), rect(9, 9, 82, 82, 5, 'dark'),
        rect(16, 15, 68, 70, 7, 'fabric'), rect(20, 19, 60, 19, 5, 'light'),
        ...[8, 88].flatMap((x) => [rect(x, 4, 5, 20, 2, 'warm'), rect(x, 76, 5, 20, 2, 'warm')])];
    case 'office': return [rect(2, 2, 96, 96, 5, 'dark', true), rect(5, 5, 90, 90, 3, 'wood'),
        rect(10, 10, 18, 60, 3, 'warm'), ...range(3).map((i) => line([12, 24 + i * 15, 26, 24 + i * 15], '#765338')),
        oval(61, 69, 13, 15, 'dark', true), rect(34, 30, 55, 30, 5, 'warm', true),
        rect(48, 34, 29, 5, 2, 'dark'), rect(52, 41, 22, 7, 2, 'metal'), oval(81, 46, 3, 4, 'dark'),
        rect(36, 34, 8, 11, 1, 'light')];
    case 'ropeDivider': return [oval(9, 52, 8, 27, 'metal', true), oval(91, 52, 8, 27, 'metal', true),
        {kind: 'path', tone: 'red', data: 'M9 34 Q50 91 91 34 L91 48 Q50 105 9 48Z'},
        oval(9, 39, 5, 18, 'warm'), oval(91, 39, 5, 18, 'warm')];
    case 'elevator': return [rect(3, 3, 94, 94, 5, 'dark', true), rect(9, 8, 82, 72, 3, 'metal'),
        rect(15, 13, 70, 60, 2, 'dark'), rect(17, 16, 66, 53, 2, 'metal'),
        rect(17, 72, 32, 12, 1, 'light'), rect(51, 72, 32, 12, 1, 'light'),
        line([50, 72, 50, 85], '#283344', 2), rect(87, 72, 6, 14, 2, 'dark'), oval(90, 77, 2, 2, 'purple')];
    case 'serviceStation': return [rect(3, 8, 94, 84, 6, 'wood', true), rect(6, 12, 88, 52, 4, 'warm'),
        rect(8, 69, 84, 16, 3, 'dark'), rect(13, 20, 27, 35, 3, 'metal'),
        oval(21, 30, 5, 7, 'light'), oval(31, 30, 5, 7, 'light'),
        rect(49, 22, 35, 29, 4, 'metal'), rect(53, 26, 27, 21, 3, 'dark'),
        ...range(3).map((i) => oval(58 + i * 8, 36, 3, 5, 'light'))];
    case 'smokingArea':
    case 'outdoorTerrace':
    case 'zone':
    case 'vipArea':
    case 'shapeRectangle':
    case 'shapeCircle':
    case 'shapeLine':
    case 'shapeArrow':
    case 'shapePolygon':
    case 'shapeText':
    case 'shapeDirection': return [];
    }
}

