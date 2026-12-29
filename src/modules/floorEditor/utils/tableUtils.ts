import type {Table, TableShape as TableShapeType, TableStatus, Reservation} from '@/types/firestore';
import type {LibraryTableTemplate, StatusColors} from '@modules/floorEditor/types';

const TABLE_BODY_FILL = '#424242';
const TABLE_LABEL_TEXT = '#F9F9F9';

export const TABLE_SURFACE = {top: '#505B6D', bottom: '#343E4D', labelSize: 16, stroke: '#9FAABC', strokeWidth: 1.4};
/** How a found or chosen table blinks on every floor: between fully visible and this. It never disappears completely. */
export const HIGHLIGHT_BLINK = {lowOpacity: 0.3, seconds: 0.6};

export const CHAIR_SURFACE = {top: '#DCE1ED', middle: '#AAB4C5', bottom: '#636F85'};

function chairPosition(i: number, count: number, width: number, height: number, round: boolean) {
    if (round) {
        const angle = 2 * Math.PI * i / count;
        const r = width / 2 + 5;

        return {x: Math.sin(angle) * r, y: -Math.cos(angle) * r, rotation: 360 * i / count};
    }

    if (i < 2) return {x: i ? width + 5 : -5, y: height / 2, rotation: i ? 90 : -90};
    const bottom = i % 2;
    const perSide = Math.ceil((count - 2 - bottom) / 2);

    return {x: Math.floor(i / 2) * width / (perSide + 1), y: bottom ? height + 5 : -5, rotation: bottom * 180};
}

/**
 * Seating uses the same local origin as the tabletop. Both the canvas and the
 * dashboard rotate the whole arrangement around this point.
 */
export function getTableSeats(table: Pick<Table, 'shape' | 'capacity'>, width: number, height: number) {
    if (table.shape === 'vip_booth') {
        return [{x: -10, y: -13, width: width + 20, height: height + 5, offsetX: 0, offsetY: 0,
            rotation: 0, cornerRadius: [24, 24, 4, 4], stroke: '#B8B8CF', strokeWidth: 2, fill: '#797996'}];
    }
    const count = Math.min(20, table.capacity);
    const round = table.shape === 'round';
    const seat = Math.min(24, round ? Math.PI * width / count * 0.8 : width / Math.max(2, Math.ceil(count / 2)) * 0.85);

    return Array.from({length: count}, (_, i) => ({
        ...chairPosition(i, count, width, height, round),
        offsetX: seat / 2, offsetY: 8, width: seat, height: 16, cornerRadius: 4,
        stroke: '#C9D0DF', strokeWidth: 1, fill: undefined,
    }));
}

// Table color scheme: Free=gray border, Reserved=blue border, Occupied=orange border
// Background fill remains dark for the floor canvas dark theme
// These colors match the MUI theme palette where possible:
//   reserved → #3b82f6 (primary blue)
//   occupied → #FF9800 (warning/orange)
//   free     → #9E9E9E (gray-500)
export const DEFAULT_STATUS_COLORS: StatusColors = {
    free: {fill: TABLE_BODY_FILL, stroke: '#9E9E9E', text: TABLE_LABEL_TEXT},
    reserved: {fill: TABLE_BODY_FILL, stroke: '#3b82f6', text: TABLE_LABEL_TEXT},
    occupied: {fill: TABLE_BODY_FILL, stroke: '#FF9800', text: TABLE_LABEL_TEXT},
};

export function getTableStatusColors(status: TableStatus): StatusColors[TableStatus] {
    return DEFAULT_STATUS_COLORS[status];
}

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
export function getCircleDimensions(capacity: number, diameter?: number | null): CircleDimensions {
    const radius = diameter && diameter > 0 ? diameter / 2 : 24 + capacity * 2;

    return {radius, width: radius * 2, height: radius * 2};
}

/**
 * Computes the visual dimensions for a table based on its shape, capacity,
 * and any explicitly stored width/height values.
 *
 * Round tables use their explicit diameter or the legacy capacity-based default.
 *
 * Square / rectangle / vip_booth tables use stored width/height when available,
 * falling back to default dimensions defined in SHAPE_DIMENSIONS.
 */
export function getTableDimensions(
    shape: TableShapeType,
    capacity: number,
    width?: number | null,
    height?: number | null,
    diameter?: number | null
): ShapeDimensions {
    if (shape === 'round') {
        return getCircleDimensions(capacity, diameter);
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

// Round tables rotate around the center. Other shapes rotate around their local origin.
export function tableFootprint({round, rotation, width, height}: {round: boolean; rotation: number; width: number; height: number}) {
    if (round) return {offsetX: -width / 2, offsetY: -height / 2, width, height};
    const angle = rotation * Math.PI / 180;
    const c = Math.cos(angle);
    const s = Math.sin(angle);

    return {
        offsetX: Math.min(0, width * c) + Math.min(0, -height * s),
        offsetY: Math.min(0, width * s) + Math.min(0, height * c),
        width: Math.abs(width * c) + Math.abs(height * s),
        height: Math.abs(width * s) + Math.abs(height * c),
    };
}

/** The box around every seat, so handles and exports leave room for the chairs. */
export function seatBounds(seats: ReturnType<typeof getTableSeats>) {
    const edges = seats.map((seat) => {
        const angle = seat.rotation * Math.PI / 180;
        const box = tableFootprint({...seat, round: false});
        const left = seat.x - seat.offsetX * Math.cos(angle) + seat.offsetY * Math.sin(angle) + box.offsetX;
        const top = seat.y - seat.offsetX * Math.sin(angle) - seat.offsetY * Math.cos(angle) + box.offsetY;

        return {left, top, right: left + box.width, bottom: top + box.height};
    });
    const x = Math.min(...edges.map(({left}) => left));
    const y = Math.min(...edges.map(({top}) => top));

    return {x, y, width: Math.max(...edges.map(({right}) => right)) - x, height: Math.max(...edges.map(({bottom}) => bottom)) - y};
}

export type PositionedTable = Table & {positionX: number; positionY: number};

/**
 * Tables that can actually be placed on the canvas (parity with
 * TableLayer/EventFloorPreview).
 *
 * Unplaced/ghost tables (null positionX/positionY) are skipped by the floor
 * canvas and the read-only floor preview, so every count that derives table
 * denominators/numerators from the floor map must filter through this helper
 * to stay in sync with what is visually rendered.
 *
 * The filter doubles as a type guard so consumers can read positionX/positionY
 * as `number` without re-narrowing.
 */
export function getPositionedTables(tables: Table[]): PositionedTable[] {
    return tables.filter(
        (table): table is PositionedTable => table.positionX !== null && table.positionY !== null
    );
}

/**
 * Tables actually on the floor map canvas: positioned (non-null positionX/Y)
 * AND whose box intersects the canvas rectangle [0, canvasWidth] ×
 * [0, canvasHeight]. Round tables are center-anchored (Konva Circle at
 * x/y = center), all other shapes are top-left anchored — mirroring
 * EventFloorPreview/FloorCanvas anchor correction. A table whose box only
 * partially hangs off an edge still intersects the canvas and is counted; a
 * table fully outside is excluded. Falls back to positioned-only when the
 * canvas dims are unknown (<= 0), preserving the pre-canvas-bounds behavior.
 *
 * Use the rotated bounding box so a table turned inward at the edge remains visible.
 */
export function getOnFloorMapTables(
    tables: Table[],
    canvasWidth: number,
    canvasHeight: number
): PositionedTable[] {
    const positioned = getPositionedTables(tables);

    if (!(canvasWidth > 0 && canvasHeight > 0)) {
        return positioned;
    }

    return positioned.filter((table): boolean => {
        const dimensions = getTableDimensions(table.shape, table.capacity, table.width, table.height, table.diameter);
        const box = tableFootprint({...dimensions, round: table.shape === 'round', rotation: table.rotation ?? 0});
        const minX = table.positionX + box.offsetX;
        const minY = table.positionY + box.offsetY;
        const maxX = minX + box.width;
        const maxY = minY + box.height;

        return maxX > 0 && minX < canvasWidth && maxY > 0 && minY < canvasHeight;
    });
}

/**
 * Derives a map of tableId → TableStatus from reservations for a given event.
 * Tables with no active reservation are omitted from the map (treated as 'free').
 *
 * Uses upgrade-only precedence: occupied > reserved > free. A later reservation
 * can only upgrade a table's status (free → reserved → occupied), never downgrade
 * it — a guest who has already arrived keeps the table occupied regardless of
 * Firestore document order. Waiting reservations count as reserved so the floor
 * preview stays consistent with the dashboard feed's severity flags.
 *
 * Used to determine per-event table visual state without writing to the table doc.
 * Restaurant views can require check-in before a table is considered physically occupied.
 */
export function deriveTableStatusMap(
    reservations: Pick<Reservation, 'tableId' | 'status'>[],
    physicallySeatedOnly: boolean = false
): Record<string, TableStatus> {
    const statusMap: Record<string, TableStatus> = {};
    const precedence: Record<TableStatus, number> = {free: 0, reserved: 1, occupied: 2};

    for (const reservation of reservations) {
        if (!reservation.tableId) continue;

        let status: TableStatus | null = null;

        switch (reservation.status) {
            case 'waiting':
            case 'pending':
            case 'confirmed':
                status = 'reserved';
                break;
            case 'arrived':
                status = physicallySeatedOnly ? 'reserved' : 'occupied';
                break;
            case 'checked_in':
                status = 'occupied';
                break;
            // cancelled, no_show, completed → free (don't set)
        }

        if (!status) continue;

        const current = statusMap[reservation.tableId];

        if (!current || precedence[status] > precedence[current]) {
            statusMap[reservation.tableId] = status;
        }
    }

    return statusMap;
}
