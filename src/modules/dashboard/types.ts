export type DashboardEventCategory = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday' | 'special';

export type DashboardEventStatus = 'scheduled' | 'live' | 'cancelled';

export interface DashboardEvent {
    id: string;
    name: string;
    category: DashboardEventCategory;
    dateIso: string;
    startTime: string;
    endTime: string;
    reservations: number;
    expectedGuests: number;
    occupancyPercentage: number;
    status: DashboardEventStatus;
    vipTablesReserved: number;
    walkInExpected: number;
}

export type DashboardMetricTone = 'primary' | 'gold' | 'success' | 'warning';

export interface DashboardMetricCard {
    id: string;
    label: string;
    value: string;
    description: string;
    tone: DashboardMetricTone;
}

export type CapacityTone = 'low' | 'medium' | 'high' | 'peak';

export type StaffFocusSeverity = 'low' | 'medium' | 'high';

export interface CapacityPoint {
    id: string;
    time: string;
    occupancyPercentage: number;
    label?: string;
    tone: CapacityTone;
}

export interface StaffFocusItem {
    id: string;
    label: string;
    severity: StaffFocusSeverity;
}

export type EventTab = 'upcoming' | 'all';

// ── Component prop types ──

export interface DashboardHeaderProps {
    welcomeMessage: string;
    userName: string;
    clubName: string;
    dateLabel: string;
    onLogout: () => Promise<void>;
    isLoggingOut: boolean;
}

export interface DashboardStatCardProps {
    metric: DashboardMetricCard;
}

export interface LiveOperationsFeedProps {
    title: string;
    description: string;
    capacityPoints: CapacityPoint[];
    staffFocusItems: StaffFocusItem[];
}

export interface CapacityBarProps {
    point: CapacityPoint;
}

export interface StaffFocusRowProps {
    item: StaffFocusItem;
}

export interface DashboardEventsGridProps {
    events: DashboardEvent[];
    isLoading: boolean;

    onSelectEvent(eventIdentifier: string): void;
}

export interface UpcomingEventCardProps {
    event: DashboardEvent;

    onSelect(eventIdentifier: string): void;
}

export interface EventMiniStatProps {
    label: string;
    value: string;
}

export interface UseDashboardActionsResult {
    handleLogout: () => Promise<void>;

    handleOpenEventFloor(eventIdentifier: string): void;
    isLoggingOut: boolean;
    logoutError: string | null;
}

export type MobileSection = 'overview' | 'events' | 'menu';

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
