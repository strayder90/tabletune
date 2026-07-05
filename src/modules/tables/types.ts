import type {Event} from '@/types/firestore';

export interface EventsTableProps {
    events: Event[];
    venueNameMap: Record<string, string>;
    floorMapNameMap: Record<string, string>;
    isLoading: boolean;
    isError: boolean;
    error: Error | null;
    onRefetch: () => void;
    onEventClick: (eventId: string) => void;
}

// ── Tables Management Display Types ──

export type TableManagementStatus = 'all' | 'available' | 'occupied' | 'reserved' | 'out-of-service';

export interface TableManagementStats {
    total: number;
    available: number;
    occupied: number;
    reserved: number;
    outOfService: number;
}

export interface TableCardAction {
    label: string;
    action: 'edit' | 'duplicate' | 'reserve' | 'out-of-service' | 'delete';
}
