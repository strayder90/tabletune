import type {BookingGuest, CapabilityKey, CrudResourceKey, Event, FloorMap, ScheduleReservation, Table, TableStatus, UserRole} from '@/types/firestore';
import type {useOperationsTab} from '@/hooks/useOperationsTab';
import type {ReservationMode} from '@/hooks/useReservationMode';
import type {PermissionActionValue, PermissionExpression} from '@/utils/permission';
import type {ShownError} from '@utils/errors/types';

export type DashboardMetricTone = 'primary' | 'gold' | 'success' | 'warning';

export interface DashboardMetricCard {
    id: string;
    label: string;
    value: string;
    description: string;
    tone: DashboardMetricTone;
    valueColor?: 'success.main' | 'error.main' | 'warning.main';
}

export type DashboardActivityTone = 'checkedIn' | 'confirmed' | 'waiting' | 'muted';

export interface DashboardActivityItem {
    id: string;
    title: string;          // classification string e.g. "Table assigned"
    statusLabel: string;    // from RESERVATION_STATUS_LABELS e.g. "Confirmed"
    tableLabel: string | null;  // table.label or null → "No table assigned"
    guestsCount: number;
    guestName: string;      // guestLookup.get(guestId) ?? 'Unknown'
    time: string;           // REQUIRED — state-change or created timestamp
    tone: DashboardActivityTone;
    isWalkIn: boolean;      // reservation.tag === 'Walk-in'
}

export interface ActivityRowProps {
    item: DashboardActivityItem;
}

export interface FloorStatusCounts {
    free: number;
    reserved: number;
    occupied: number;
    total: number;
}

// ── Component prop types ──

export type LiveStatusRowId =
    | 'current-event'
    | 'arrived-reservations'
    | 'walk-ins'
    | 'waiting-list'
    | 'vip-occupied'
    | 'tables-occupied';

export interface LiveStatusRow {
    id: LiveStatusRowId;
    label: string;
    value: string;
    /** Clamped 0–100; absent when the row has no progress bar */
    progress?: number;
}

export interface LiveStatusCardProps {
    rows: LiveStatusRow[];
}

export interface DashboardHeaderProps {
    welcomeMessage: string;
    userName: string;
    dateLabel: string;
    onLogout: () => Promise<void>;
    isLoggingOut: boolean;
}

export interface DashboardStatCardProps {
    metric: DashboardMetricCard;
}

export interface EventFloorPreviewProps {
    floorMap: FloorMap | null;
    tables: Table[];
    statusMap: Record<string, TableStatus>;
    /** The bookings behind `statusMap`, to find a table by its guest. */
    bookings: ScheduleReservation[];
    /** Leave out for people who may not see reservations: they search by table only. */
    guests?: BookingGuest[];
    onOpenFloor?: (level: 1 | 2) => void;
}

export interface LiveOperationsFeedHeaderProps {
    title: string;
    description: string;
}

export interface RecentActivityCardProps {
    activityItems: DashboardActivityItem[];
}

export interface UseDashboardOverviewResult {
    dayToDayBusiness?: boolean;
    venueId: string | undefined;
    mode: Pick<ReservationMode, 'hours' | 'now' | 'isEventLive'>;
    operations: ReturnType<typeof useOperationsTab>;
    /** The event on screen; `null` while the day-to-day half shows. */
    activeEvent: Event | null;
    metrics: DashboardMetricCard[];
    feedItems: DashboardActivityItem[];
    floorMap: FloorMap | null;
    tables: Table[];
    statusMap: Record<string, TableStatus>;
    /** Bookings that hold a table on this floor now, of the event and of day to day. */
    bookings: ScheduleReservation[];
    guests: BookingGuest[];
    isLoading: boolean;
    isError: boolean;
    /** What went wrong then. */
    failure: unknown;
    /** What nobody can say because a read failed. */
    unknown: {bookings: boolean; tables: boolean};
    retry: () => void;
}

export interface UseDashboardActionsResult {
    handleLogout: () => Promise<void>;

    handleOpenEventFloor(eventIdentifier: string, floorMapSnapshotId?: string | null, level?: 1 | 2): void;
    isLoggingOut: boolean;
    logoutError: ShownError | null;
}

export type MobileSection = 'overview' | 'events' | 'reservations' | 'menu';

export interface MobileBottomNavProps {
    /** The section this page belongs to, or null when no tab matches it. */
    value: MobileSection | null;

    onChange: (_newValue: MobileSection) => void;
    /** When true, the Menu tab appears selected (drawer is open) */
    isMenuActive?: boolean;
}

// ── Navigation Drawer Types ──

/**
 * Visibility requirement for a navigation entry.
 *
 * `crud` checks a bit of the role's per-resource mask (READ/CREATE/UPDATE/
 * DELETE); `capability` checks a boolean flag. Both resolve through
 * `usePermissionGate` and both fail closed.
 *
 * A capability gate can additionally carry a `roles` allow-list of
 * `users.role` levels, ANDed on top of the flag — mirroring
 * `PermissionGuard`'s `roles` prop. It exists for the surfaces the
 * `firestore.rules` authorize by ENUM rather than by a permission
 * (role-document writes are `roleIn(['venue_owner','manager'])`), so a
 * custom role doc holding `roles.manage` must not be handed a nav entry
 * whose every destination the rules refuse. Bypass levels always pass.
 */
export type NavItemGate =
    | {kind: 'crud'; resource: CrudResourceKey; action: PermissionActionValue}
    | {kind: 'capability'; capability: CapabilityKey; roles?: UserRole[]}
    | {kind: 'any'; gates: PermissionExpression[]};

export interface NavItem {
    label: string;
    path: string;
    disabled?: boolean;
    badge?: string;
    /**
     * Permission requirement for showing this entry. Absent = always visible
     * (used by static placeholders such as the disabled "Reports Dashboard").
     */
    gate?: NavItemGate;
}

export interface NavSection {
    id: string;
    title: string;
    items: NavItem[];
}

export interface DrawerContextType {
    isDrawerOpen: boolean;
    openDrawer: () => void;
    closeDrawer: () => void;
    toggleDrawer: () => void;
}

export interface NavigationDrawerProps {
    open: boolean;
    onClose: () => void;
}

export interface PlaceholderPageProps {
    title: string;
    phase?: string;
    description?: string;
}
