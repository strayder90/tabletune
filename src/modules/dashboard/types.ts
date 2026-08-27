import type {Event, FloorMap, Table, TableStatus} from '@/types/firestore';

export type DashboardMetricTone = 'primary' | 'gold' | 'success' | 'warning';

export interface DashboardMetricCard {
    id: string;
    label: string;
    value: string;
    description: string;
    tone: DashboardMetricTone;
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
    onOpenFloor: () => void;
}

export interface LiveOperationsFeedHeaderProps {
    title: string;
    description: string;
}

export interface RecentActivityCardProps {
    activityItems: DashboardActivityItem[];
}

export interface UseDashboardOverviewResult {
    venueId: string | undefined;
    activeEvent: Event | null;
    metrics: DashboardMetricCard[];
    feedItems: DashboardActivityItem[];
    floorMap: FloorMap | null;
    tables: Table[];
    statusMap: Record<string, TableStatus>;
    isLoading: boolean;
    isError: boolean;
}

export interface UseDashboardActionsResult {
    handleLogout: () => Promise<void>;

    handleOpenEventFloor(eventIdentifier: string, floorMapSnapshotId?: string | null): void;
    isLoggingOut: boolean;
    logoutError: string | null;
}

export type MobileSection = 'overview' | 'events' | 'reservations' | 'menu';

export interface MobileBottomNavProps {
    value: MobileSection;

    onChange: (_newValue: MobileSection) => void;
    /** When true, the Menu tab appears selected (drawer is open) */
    isMenuActive?: boolean;
}

export interface DashboardViewContextType {
    mobileSection: MobileSection;

    setMobileSection: (section: MobileSection) => void;
}

// ── Navigation Drawer Types ──

export interface NavItem {
    label: string;
    path: string;
    disabled?: boolean;
    badge?: string;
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
