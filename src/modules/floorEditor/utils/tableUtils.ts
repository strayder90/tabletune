import type {TableShape as TableShapeType} from '@/types/firestore';

import type {LibraryTableTemplate, StatusColors} from '../types';

export const DEFAULT_STATUS_COLORS: StatusColors = {
    free: {fill: 'rgba(34,197,94,.12)', stroke: '#22c55e', text: '#22c55e'},
    reserved: {fill: 'rgba(250,204,21,.12)', stroke: '#eab308', text: '#eab308'},
    confirmed: {fill: 'rgba(59,130,246,.12)', stroke: '#3b82f6', text: '#3b82f6'},
    occupied: {fill: 'rgba(239,68,68,.12)', stroke: '#ef4444', text: '#ef4444'},
};

export interface ShapeDimensions {
    width: number;
    height: number;
    radius?: number;
}

export interface CircleDimensions {
    radius: number;
    width: number;
    height: number;
}

/**
 * Library templates for the sidebar — provides default dimensions and labels
 * for each table shape type.
 */
export const LIBRARY_TABLE_TEMPLATES: LibraryTableTemplate[] = [
    {shape: 'round',     label: 'Round',     defaultCapacity: 4, defaultWidth: 80, defaultHeight: 80},
    {shape: 'square',    label: 'Square',    defaultCapacity: 4, defaultWidth: 60, defaultHeight: 60},
    {shape: 'rectangle', label: 'Rectangle', defaultCapacity: 6, defaultWidth: 80, defaultHeight: 50},
    {shape: 'vip_booth', label: 'VIP Booth', defaultCapacity: 4, defaultWidth: 80, defaultHeight: 60},
];

// Default dimensions by shape type — used when table.width/height is null
const SHAPE_DIMENSIONS: Record<TableShapeType, ShapeDimensions> = {
    round: {width: 80, height: 80, radius: 32}, // default capacity=4 gives radius=32
    square: {width: 60, height: 60},
    rectangle: {width: 80, height: 50},
    vip_booth: {width: 80, height: 60},
};

/**
 * Computes circle dimensions from capacity.
 * Always returns a non-nullable radius.
 *
 *   radius = 24 + capacity * 2
 */
export function getCircleDimensions(capacity: number): CircleDimensions {
    const radius = 24 + capacity * 2;

    return {radius, width: radius * 2, height: radius * 2};
}

/**
 * Computes the visual dimensions for a table based on its shape, capacity,
 * and any explicitly stored width/height values.
 *
 * Round tables derive dimensions entirely from capacity via getCircleDimensions.
 *
 * Square / rectangle / vip_booth tables use stored width/height when available,
 * falling back to default dimensions defined in SHAPE_DIMENSIONS.
 */
export function getTableDimensions(
    shape: TableShapeType,
    capacity: number,
    width?: number | null,
    height?: number | null
): ShapeDimensions {
    if (shape === 'round') {
        return getCircleDimensions(capacity);
    }

    const defaults = SHAPE_DIMENSIONS[shape];

    return {
        width: width ?? defaults.width,
        height: height ?? defaults.height,
    };
}

/**
 * Returns the corner radius for a table shape.
 * Only vip_booth tables have rounded corners (radius 8).
 */
export function getCornerRadius(shape: TableShapeType): number {
    return shape === 'vip_booth' ? 8 : 0;
}
