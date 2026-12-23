import type {DecorType} from '@/types/firestore';

const AREA_STYLES = {
    vipArea: {name: 'VIP Area', fill: '#8B5CF6', stroke: '#A78BFA', text: '#C4B5FD'},
    smokingArea: {name: 'Smoking Area', fill: '#F59E0B', stroke: '#FBBF24', text: '#FCD34D'},
    outdoorTerrace: {name: 'Outdoor Terrace', fill: '#22C55E', stroke: '#4ADE80', text: '#86EFAC'},
} as const;

export function isAreaType(type: DecorType): type is keyof typeof AREA_STYLES {
    return Object.prototype.hasOwnProperty.call(AREA_STYLES, type);
}

export function floorAreaStyle(type: keyof typeof AREA_STYLES) {
    return AREA_STYLES[type];
}
