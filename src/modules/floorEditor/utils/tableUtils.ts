import type {Table, TableShape as TableShapeType, TableStatus, Reservation} from '@/types/firestore';
import type {LibraryTableTemplate, StatusColors} from '@modules/floorEditor/types';

const TABLE_BODY_FILL = '#424242';
const TABLE_LABEL_TEXT = '#F9F9F9';

// Table color scheme: Free=green border, Reserved=blue border, Occupied=orange border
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
 * Rotation is ignored (matches the editor's `clampToRoomBounds` placement
 * model); rotated tables near the canvas edge may be counted with their
 * unrotated box.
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
        const dimensions = getTableDimensions(table.shape, table.capacity, table.width, table.height);
        const halfWidth = dimensions.width / 2;
        const halfHeight = dimensions.height / 2;
        const isRound = table.shape === 'round';
        const minX = isRound ? table.positionX - halfWidth : table.positionX;
        const minY = isRound ? table.positionY - halfHeight : table.positionY;
        const maxX = minX + dimensions.width;
        const maxY = minY + dimensions.height;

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
