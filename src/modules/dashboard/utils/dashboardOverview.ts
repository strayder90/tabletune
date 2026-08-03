import type {Event, Reservation, ReservationStatus, Table, TableStatus} from '@/types/firestore';
import type {
    DashboardActivityItem,
    DashboardActivitySeverity,
    DashboardMetricCard,
    FloorStatusCounts,
    LiveStatusRow,
} from '@modules/dashboard/types';
import {getOnFloorMapTables} from '@modules/floorEditor/utils/tableUtils';

/** Poll interval (ms) for the dashboard's live overview queries */
export const DASHBOARD_POLL_INTERVAL_MS = 30_000;

/** Statuses that count toward live metrics and table occupancy */
export const ACTIVE_RESERVATION_STATUSES: ReservationStatus[] = [
    'pending',
    'confirmed',
    'arrived',
    'checked_in',
    'waiting',
];

const RESERVED_OR_OCCUPIED: TableStatus[] = ['reserved', 'occupied'];

const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
    pending: 'Pending',
    confirmed: 'Confirmed',
    arrived: 'Arrived',
    checked_in: 'Checked in',
    cancelled: 'Cancelled',
    no_show: 'No show',
    completed: 'Completed',
    waiting: 'Waiting',
};

export const TABLE_STATUS_LABELS: Record<TableStatus, string> = {
    free: 'Free',
    reserved: 'Reserved',
    occupied: 'Occupied',
};

const ACTIVITY_FEED_LIMIT = 8;

/**
 * Selects the venue's active event.
 *
 * Events flagged `isActive` win; if that event's status is `cancelled` or
 * `completed` it is treated as having no active event.
 */
export function selectActiveEvent(events: Event[] | undefined): Event | null {
    const active = events?.find((event) => event.isActive === true) ?? null;

    if (!active) {
        return null;
    }

    if (active.status === 'cancelled' || active.status === 'completed') {
        return null;
    }

    return active;
}

/**
 * Computes the four dashboard metric cards from live tables and reservations.
 *
 * Reservations metrics count every reservation with an active status (including
 * reservations without a table assignment). Occupancy and VIP metrics are
 * derived from table statuses over the on-floor-map table set (positioned
 * AND intersecting the canvas rectangle — off-canvas ghost tables are
 * excluded, matching what the floor canvas actually renders).
 *
 * `canvasWidth`/`canvasHeight` default to 0 (unknown dims), which falls back
 * to positioned-only filtering.
 */
export function computeDashboardMetrics(
    tables: Table[],
    statusMap: Record<string, TableStatus>,
    reservations: Reservation[],
    canvasWidth: number = 0,
    canvasHeight: number = 0
): DashboardMetricCard[] {
    const activeReservations = reservations.filter((reservation) =>
        ACTIVE_RESERVATION_STATUSES.includes(reservation.status)
    );
    const reservationsCount = activeReservations.length;
    const expectedGuests = activeReservations.reduce(
        (total, reservation) => total + reservation.guestsCount,
        0
    );
    const canvasTables = getOnFloorMapTables(tables, canvasWidth, canvasHeight);
    const bookedCount = canvasTables.filter((table) =>
        RESERVED_OR_OCCUPIED.includes(statusMap[table.id] ?? 'free')
    ).length;
    const averageOccupancy = canvasTables.length > 0 ? Math.round((bookedCount / canvasTables.length) * 100) : 0;
    const vipCount = canvasTables.filter(
        (table) => table.shape === 'vip_booth' && RESERVED_OR_OCCUPIED.includes(statusMap[table.id] ?? 'free')
    ).length;

    return [
        {
            id: 'metric-reservations',
            label: 'Reservations',
            value: reservationsCount.toString(),
            description: 'Active reservations for the current event',
            tone: 'primary',
        },
        {
            id: 'metric-guests',
            label: 'Expected Guests',
            value: expectedGuests.toString(),
            description: 'Guests expected for the current event',
            tone: 'gold',
        },
        {
            id: 'metric-occupancy',
            label: 'Average Occupancy',
            value: `${averageOccupancy}%`,
            description: 'Table utilization based on reservations',
            tone: 'success',
        },
        {
            id: 'metric-vip',
            label: 'VIP Tables',
            value: vipCount.toString(),
            description: 'Reserved premium table inventory',
            tone: 'warning',
        },
    ];
}

/** Clamps a 0–1 ratio to a 0–100 progress percentage */
function clampProgress(ratio: number): number {
    return Math.min(100, Math.max(0, Math.round(ratio * 100)));
}

/**
 * Builds the six LIVE STATUS card rows for the active event.
 *
 * Returns [] when there is no active event. Reservations row: checked_in count
 * over ALL event reservations (every status, no tableId filter). Tables
 * Occupied: on-floor-map tables currently 'occupied' (strict — reserved
 * excluded) over on-floor-map floor-map tables (unplaced ghost tables with
 * null positions AND positioned-but-off-canvas tables are excluded, matching
 * what the canvas renders). VIP, Walk-ins, Waiting List rows unchanged except
 * VIP also derives from the on-floor-map set. Zero denominators render `—`
 * without a progress value; ratios clamp 0-100.
 *
 * `canvasWidth`/`canvasHeight` default to 0 (unknown dims), which falls back
 * to positioned-only filtering.
 */
export function computeLiveStatusRows(
    event: Event | null,
    tables: Table[],
    statusMap: Record<string, TableStatus>,
    reservations: Reservation[],
    canvasWidth: number = 0,
    canvasHeight: number = 0
): LiveStatusRow[] {
    if (event === null) {
        return [];
    }

    const checkedInCount = reservations.filter((reservation) => reservation.status === 'checked_in').length;
    const canvasTables = getOnFloorMapTables(tables, canvasWidth, canvasHeight);
    const occupiedCount = canvasTables.filter((table) => (statusMap[table.id] ?? 'free') === 'occupied').length;
    const vipCount = canvasTables.filter((table) => table.shape === 'vip_booth').length;
    const bookedVipCount = canvasTables.filter(
        (table) => table.shape === 'vip_booth' && RESERVED_OR_OCCUPIED.includes(statusMap[table.id] ?? 'free')
    ).length;
    const walkInsCount = reservations.filter(
        (reservation) => reservation.tag === 'Walk-in' && ACTIVE_RESERVATION_STATUSES.includes(reservation.status)
    ).length;
    const waitingCount = reservations.filter((reservation) => reservation.status === 'waiting').length;

    return [
        {
            id: 'current-event',
            label: 'Current Event',
            value: event.name,
        },
        {
            id: 'reservations',
            label: 'Reservations',
            value: reservations.length > 0 ? `${checkedInCount} / ${reservations.length}` : '—',
            progress: reservations.length > 0 ? clampProgress(checkedInCount / reservations.length) : undefined,
        },
        {
            id: 'tables-occupied',
            label: 'Tables Occupied',
            value: canvasTables.length > 0 ? `${occupiedCount} / ${canvasTables.length}` : '—',
            progress: canvasTables.length > 0 ? clampProgress(occupiedCount / canvasTables.length) : undefined,
        },
        {
            id: 'vip-remaining',
            label: 'VIP Tables Remaining',
            value: vipCount > 0 ? `${vipCount - bookedVipCount} / ${vipCount}` : '—',
        },
        {
            id: 'walk-ins',
            label: 'Walk-ins',
            value: walkInsCount.toString(),
        },
        {
            id: 'waiting-list',
            label: 'Waiting List',
            value: waitingCount.toString(),
        },
    ];
}

function getActivitySeverity(status: ReservationStatus): DashboardActivitySeverity {
    switch (status) {
        case 'pending':
        case 'confirmed':
            return 'medium';
        case 'arrived':
        case 'checked_in':
        case 'waiting':
        case 'cancelled':
        case 'no_show':
            return 'high';
        case 'completed':
            return 'low';
    }
}

/**
 * Builds the recent-activity feed from reservations.
 *
 * Sorted newest-first (createdAt, tie-broken by updatedAt) and capped at 8
 * items. Reservations without a matching table render as "Unassigned".
 */
export function buildActivityFeed(
    reservations: Reservation[],
    tables: Table[]
): DashboardActivityItem[] {
    return [...reservations]
        .sort((a, b) => {
            const timeDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

            if (timeDiff !== 0) {
                return timeDiff;
            }

            return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        })
        .slice(0, ACTIVITY_FEED_LIMIT)
        .map((reservation) => {
            const table = reservation.tableId ? tables.find((t) => t.id === reservation.tableId) : undefined;

            return {
                id: reservation.id,
                label: `${table?.label ?? 'Unassigned'} — ${reservation.guestsCount} guests — ${RESERVATION_STATUS_LABELS[reservation.status]}`,
                severity: getActivitySeverity(reservation.status),
                time: reservation.createdAt,
            };
        });
}

/**
 * Counts floor tables per status. Tables with no status entry default to free.
 * Only on-floor-map tables (parity with the canvas) are counted — unplaced
 * ghost tables (null position) and positioned-but-off-canvas tables are
 * excluded from every count.
 *
 * `canvasWidth`/`canvasHeight` default to 0 (unknown dims), which falls back
 * to positioned-only filtering.
 */
export function countFloorStatuses(
    tables: Table[],
    statusMap: Record<string, TableStatus>,
    canvasWidth: number = 0,
    canvasHeight: number = 0
): FloorStatusCounts {
    const canvasTables = getOnFloorMapTables(tables, canvasWidth, canvasHeight);
    const reserved = canvasTables.filter((table) => (statusMap[table.id] ?? 'free') === 'reserved').length;
    const occupied = canvasTables.filter((table) => (statusMap[table.id] ?? 'free') === 'occupied').length;

    return {
        free: canvasTables.length - reserved - occupied,
        reserved,
        occupied,
        total: canvasTables.length,
    };
}

/**
 * Formats an ISO timestamp as a compact relative time label.
 * Returns '' for non-parseable input.
 */
export function formatRelativeTime(iso: string, now?: Date): string {
    const timestamp = new Date(iso).getTime();

    if (Number.isNaN(timestamp)) {
        return '';
    }

    const reference = now ?? new Date();
    const diffSeconds = Math.floor((reference.getTime() - timestamp) / 1000);

    if (diffSeconds < 60) {
        return 'just now';
    }

    const diffMinutes = Math.floor(diffSeconds / 60);

    if (diffMinutes < 60) {
        return `${diffMinutes}m ago`;
    }

    const diffHours = Math.floor(diffMinutes / 60);

    if (diffHours < 24) {
        return `${diffHours}h ago`;
    }

    const diffDays = Math.floor(diffHours / 24);

    return `${diffDays}d ago`;
}
