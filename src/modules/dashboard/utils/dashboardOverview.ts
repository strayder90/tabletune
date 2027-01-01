import type {Event, FloorLevelLayout, Reservation, ReservationStatus, Table, TableStatus} from '@/types/firestore';
import {tablesAtLevel} from '@/utils/floorLevels';
import type {
    DashboardActivityItem,
    DashboardActivityTone,
    DashboardMetricCard,
    FloorStatusCounts,
    LiveStatusRow,
} from '@modules/dashboard/types';
import {getOnFloorMapTables} from '@modules/floorEditor/utils/tableUtils';

/** How often (ms) the dashboard redraws its relative times, such as "5 min ago". The data itself is live. */
export const DASHBOARD_TICK_MS = 30_000;

/** The tables that are drawn, on both floors of a map with two. */
export function visibleAcrossLevels(tables: Table[], width: number, height: number, upper?: FloorLevelLayout) {
    if (!upper) return getOnFloorMapTables(tables, width, height);

    return [...getOnFloorMapTables(tablesAtLevel(tables, 1), width, height),
        ...getOnFloorMapTables(tablesAtLevel(tables, 2), upper.canvasWidth, upper.canvasHeight)];
}

/** Statuses that count toward live metrics and table occupancy */
export const ACTIVE_RESERVATION_STATUSES: ReservationStatus[] = [
    'pending',
    'confirmed',
    'arrived',
    'checked_in',
    'waiting',
];

/** Metrics and live status rows that count bookings, and those that say which tables are taken. */
const COUNTS_BOOKINGS = ['metric-reservations', 'metric-guests', 'arrived-reservations', 'walk-ins', 'waiting-list'];
const COUNTS_TABLES = ['metric-occupancy', 'metric-vip', 'vip-occupied', 'tables-occupied'];

/** Shows a dash instead of a number that was counted from an incomplete answer. */
export function hideUnknown<T extends {id: string; value: string; progress?: number}>(items: T[], unknown: {bookings: boolean; tables: boolean}): T[] {
    if (!unknown.bookings && !unknown.tables) return items;

    return items.map((item) => (unknown.bookings && COUNTS_BOOKINGS.includes(item.id)) || (unknown.tables && COUNTS_TABLES.includes(item.id))
        ? {...item, value: '—', progress: undefined} : item);
}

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

function countBookedVipTables(canvasTables: Table[], statusMap: Record<string, TableStatus>): number {
    return canvasTables.filter(({id, shape}) => shape === 'vip_booth' && RESERVED_OR_OCCUPIED.includes(statusMap[id] ?? 'free')).length;
}

/** The VIP card of an event and of the day to day. */
export function vipTablesMetric(canvasTables: Table[], statusMap: Record<string, TableStatus>): DashboardMetricCard {
    return {
        id: 'metric-vip',
        label: 'VIP Tables',
        value: countBookedVipTables(canvasTables, statusMap).toString(),
        description: 'Premium tables',
        tone: 'warning',
    };
}

/** Feed cap for the recent-activity card */
const ACTIVITY_FEED_LIMIT = 50;

/**
 * Threshold (ms) that separates a freshly-created confirmed reservation from
 * one whose table was assigned later. Confirmed + assigned table +
 * Δ(updatedAt − createdAt) > threshold ⇒ "Table assigned" (5 minutes).
 */
const ACTIVITY_ASSIGNED_DELTA_MS = 300_000;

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
    canvasHeight: number = 0,
    upper?: FloorLevelLayout
): DashboardMetricCard[] {
    const activeReservations = reservations.filter((reservation) =>
        ACTIVE_RESERVATION_STATUSES.includes(reservation.status)
    );
    const reservationsCount = activeReservations.length;
    const expectedGuests = activeReservations.reduce(
        (total, reservation) => total + reservation.guestsCount,
        0
    );
    const canvasTables = visibleAcrossLevels(tables, canvasWidth, canvasHeight, upper);
    const occupiedCount = canvasTables.filter((table) => statusMap[table.id] === 'occupied').length;
    const averageOccupancy = canvasTables.length > 0 ? Math.round((occupiedCount / canvasTables.length) * 100) : 0;

    return [
        {
            id: 'metric-reservations',
            label: 'Reservations',
            value: reservationsCount.toString(),
            description: 'Active reservations',
            tone: 'primary',
        },
        {
            id: 'metric-guests',
            label: 'Expected Guests',
            value: expectedGuests.toString(),
            description: 'Guest count',
            tone: 'gold',
        },
        {
            id: 'metric-occupancy',
            label: 'Average Occupancy',
            value: `${averageOccupancy}%`,
            description: 'Physically seated tables',
            tone: 'success',
        },
        vipTablesMetric(canvasTables, statusMap),
    ];
}

/** Clamps a 0–1 ratio to a 0–100 progress percentage */
function clampProgress(ratio: number): number {
    return Math.min(100, Math.max(0, Math.round(ratio * 100)));
}

/**
 * Builds the six LIVE STATUS card rows for the active event.
 *
 * Returns [] when there is no active event. Arrived Reservations row:
 * checked_in count over ALL event reservations (every status, no tableId
 * filter). Walk-ins: active-status reservations tagged 'Walk-in'. Waiting
 * List: reservations with status 'waiting'. VIP Tables Occupied: booked
 * (reserved OR occupied) on-floor-map VIP booths over the on-floor-map VIP
 * booth total (free booths count in the denominator but not the booked
 * numerator) — renders `—` without a progress value when there are no VIP
 * booths. Tables Occupied: on-floor-map tables currently
 * 'occupied' (strict — reserved excluded) over on-floor-map floor-map tables
 * (unplaced ghost tables with null positions AND positioned-but-off-canvas
 * tables are excluded, matching what the canvas renders). Ratios clamp 0-100.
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
    canvasHeight: number = 0,
    upper?: FloorLevelLayout
): LiveStatusRow[] {
    if (event === null) {
        return [];
    }

    const checkedInCount = reservations.filter((reservation) => reservation.status === 'checked_in').length;
    const canvasTables = visibleAcrossLevels(tables, canvasWidth, canvasHeight, upper);
    const occupiedCount = canvasTables.filter((table) => (statusMap[table.id] ?? 'free') === 'occupied').length;
    const vipCount = canvasTables.filter((table) => table.shape === 'vip_booth').length;
    const bookedVipCount = countBookedVipTables(canvasTables, statusMap);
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
            id: 'arrived-reservations',
            label: 'Arrived Reservations',
            value: reservations.length > 0 ? `${checkedInCount} / ${reservations.length}` : '—',
            progress: reservations.length > 0 ? clampProgress(checkedInCount / reservations.length) : undefined,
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
        {
            id: 'vip-occupied',
            label: 'VIP Tables Occupied',
            value: vipCount > 0 ? `${bookedVipCount} / ${vipCount}` : '—',
        },
        {
            id: 'tables-occupied',
            label: 'Tables Occupied',
            value: canvasTables.length > 0 ? `${occupiedCount} / ${canvasTables.length}` : '—',
            progress: canvasTables.length > 0 ? clampProgress(occupiedCount / canvasTables.length) : undefined,
        },
    ];
}

function getStatusDeltaMs(reservation: Reservation): number {
    return new Date(reservation.updatedAt).getTime() - new Date(reservation.createdAt).getTime();
}

/**
 * True when a confirmed reservation's table was assigned later than creation
 * (Δ(updatedAt − createdAt) > ACTIVITY_ASSIGNED_DELTA_MS) rather than at
 * creation time. Shared by classifyActivity and getActivityTime so both derive
 * the headline and the timestamp from the same rule. Boundary: Δ ≤ 300000 →
 * created, Δ > 300000 → assigned.
 */
function isTableAssignedLater(reservation: Reservation): boolean {
    return reservation.tableId !== null && getStatusDeltaMs(reservation) > ACTIVITY_ASSIGNED_DELTA_MS;
}

function humanizeStatus(status: string): string {
    return status.replaceAll('_', ' ').replace(/^\w/, (c) => c.toUpperCase());
}

export interface ActivityClassification {
    title: string;
    statusLabel: string;
    tone: DashboardActivityTone;
}

/**
 * Classifies a reservation into a human-readable activity headline.
 *
 * Confirmed reservations with an assigned table flip from "Reservation
 * created" to "Table assigned" once Δ(updatedAt − createdAt) exceeds
 * `ACTIVITY_ASSIGNED_DELTA_MS` (the table was assigned later, not at creation).
 * Terminal statuses (cancelled / no_show / completed) and unknown statuses are
 * muted — they intentionally do not use the spec accent colors.
 */
export function classifyActivity(reservation: Reservation): ActivityClassification {
    const {status} = reservation;

    switch (status) {
        case 'checked_in':
            return {title: 'Reservation arrived', statusLabel: 'Checked in', tone: 'checkedIn'};
        case 'confirmed': {
            const tableAssignedLater = isTableAssignedLater(reservation);

            return tableAssignedLater
                ? {title: 'Table assigned', statusLabel: 'Confirmed', tone: 'confirmed'}
                : {title: 'Reservation created', statusLabel: 'Confirmed', tone: 'confirmed'};
        }
        case 'waiting':
            return {title: 'Waiting for table', statusLabel: 'Waiting', tone: 'waiting'};
        case 'pending':
            return {title: 'New reservation', statusLabel: 'Pending', tone: 'confirmed'};
        case 'arrived':
            return {title: 'Arrived', statusLabel: 'Arrived', tone: 'checkedIn'};
        case 'cancelled':
        case 'no_show':
        case 'completed':
            return {
                title: RESERVATION_STATUS_LABELS[status],
                statusLabel: RESERVATION_STATUS_LABELS[status],
                tone: 'muted',
            };
        default:
            return {title: humanizeStatus(status), statusLabel: humanizeStatus(status), tone: 'muted'};
    }
}

/**
 * Selects the timestamp that best represents when the activity happened.
 *
 * State-change statuses (checked_in / waiting / arrived) and confirmed
 * reservations whose table was assigned later use `updatedAt`; everything else
 * uses `createdAt`.
 */
export function getActivityTime(reservation: Reservation): string {
    const {status} = reservation;

    switch (status) {
        case 'checked_in':
        case 'waiting':
        case 'arrived':
            return reservation.updatedAt;
        case 'confirmed': {
            return isTableAssignedLater(reservation) ? reservation.updatedAt : reservation.createdAt;
        }
        default:
            return reservation.createdAt;
    }
}

/**
 * Builds the recent-activity feed from reservations.
 *
 * Sorted newest-first by the status-derived activity time (tie-broken by
 * updatedAt) and capped at `ACTIVITY_FEED_LIMIT` items. Guest display names
 * come from `guestLookup`, falling back to "Unknown" for missing profiles.
 */
export function buildActivityFeed(
    reservations: Reservation[],
    tables: Table[],
    guestLookup: ReadonlyMap<string, string>
): DashboardActivityItem[] {
    return [...reservations]
        .sort((a, b) => {
            const timeDiff = new Date(getActivityTime(b)).getTime() - new Date(getActivityTime(a)).getTime();

            if (timeDiff !== 0) {
                return timeDiff;
            }

            return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        })
        .slice(0, ACTIVITY_FEED_LIMIT)
        .map((reservation) => {
            const table = reservation.tableId ? tables.find((t) => t.id === reservation.tableId) : undefined;
            const classification = classifyActivity(reservation);

            return {
                id: reservation.id,
                title: classification.title,
                statusLabel: classification.statusLabel,
                tableLabel: table?.label ?? null,
                guestsCount: reservation.guestsCount,
                guestName: guestLookup.get(reservation.guestId) ?? 'Unknown',
                time: getActivityTime(reservation),
                tone: classification.tone,
                isWalkIn: reservation.tag === 'Walk-in',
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
