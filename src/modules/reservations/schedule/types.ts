import type {ReservationStatus, ReservationTag, Table} from '@/types/firestore';

export type ScheduleTable = Pick<Table, 'id' | 'label' | 'capacity'>;

export interface ScheduleBooking {
    id: string;
    guestName: string;
    guestsCount: number;
    tableId: string | null;
    startsAt: number;
    endsAt: number;
    status: ReservationStatus;
    tag?: ReservationTag | null;
    editable: boolean;
}

export interface ScheduleMove {
    id: string;
    tableId: string;
    startsAt: number;
    endsAt: number;
}
