import type {Event, Reservation, ReservationStatus, Table, TableStatus} from '@/types/firestore';
import type {
    DashboardActivityItem,
    DashboardActivitySeverity,
    DashboardMetricCard,
    FloorStatusCounts,
    LiveStatusRow,
} from '@modules/dashboard/types';

/** Poll interval (ms) for the dashboard's live reservation queries */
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
 * derived from table statuses.
 */
export function computeDashboardMetrics(
    tables: Table[],
    statusMap: Record<string, TableStatus>,
    reservations: Reservation[]
): DashboardMetricCard[] {
    const activeReservations = reservations.filter((reservation) =>
        ACTIVE_RESERVATION_STATUSES.includes(reservation.status)
    );
    const reservationsCount = activeReservations.length;
    const expectedGuests = activeReservations.reduce(
        (total, reservation) => total + reservation.guestsCount,
        0
    );
    const bookedCount = tables.filter((table) =>
        RESERVED_OR_OCCUPIED.includes(statusMap[table.id] ?? 'free')
    ).length;
    const averageOccupancy = tables.length > 0 ? Math.round((bookedCount / tables.length) * 100) : 0;
    const vipCount = tables.filter(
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
 * Returns [] when there is no active event. Reservations count every active
 * status (including unassigned); seats is the sum of floor-map table capacity.
 * Occupancy and VIP rows derive from the table status map (free default).
 * Zero denominators render `—` without a progress value; bar percentages clamp
 * at 100 when the numerator exceeds the denominator.
 */
export function computeLiveStatusRows(
    event: Event | null,
    tables: Table[],
    statusMap: Record<string, TableStatus>,
    reservations: Reservation[]
): LiveStatusRow[] {
    if (event === null) {
        return [];
    }

    const activeReservations = reservations.filter((reservation) =>
        ACTIVE_RESERVATION_STATUSES.includes(reservation.status)
    );
    const seats = tables.reduce((total, table) => total + table.capacity, 0);
    const bookedCount = tables.filter((table) =>
        RESERVED_OR_OCCUPIED.includes(statusMap[table.id] ?? 'free')
    ).length;
    const vipCount = tables.filter((table) => table.shape === 'vip_booth').length;
    const bookedVipCount = tables.filter(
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
            value: seats > 0 ? `${activeReservations.length} / ${seats}` : '—',
            progress: seats > 0 ? clampProgress(activeReservations.length / seats) : undefined,
        },
        {
            id: 'tables-occupied',
            label: 'Tables Occupied',
            value: tables.length > 0 ? `${bookedCount} / ${tables.length}` : '—',
            progress: tables.length > 0 ? clampProgress(bookedCount / tables.length) : undefined,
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
 */
export function countFloorStatuses(
    tables: Table[],
    statusMap: Record<string, TableStatus>
): FloorStatusCounts {
    const reserved = tables.filter((table) => (statusMap[table.id] ?? 'free') === 'reserved').length;
    const occupied = tables.filter((table) => (statusMap[table.id] ?? 'free') === 'occupied').length;

    return {
        free: tables.length - reserved - occupied,
        reserved,
        occupied,
        total: tables.length,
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
