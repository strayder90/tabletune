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

export type OperationalStatusTone = 'stable' | 'busy' | 'critical';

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
