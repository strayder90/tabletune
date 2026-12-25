import type {ReservationStatus, ReservationTag, ServiceReservation, Table} from '@/types/firestore';

export interface RestaurantEditorDraft {
    firstName: string;
    lastName: string;
    phoneNumber: string;
    email: string;
    date: string;
    start: string;
    end: string;
    count: string;
    status: ReservationStatus;
    tag?: ReservationTag | null;
    reservedBy: string;
    notes: string;
    tableId: string;
    knownInstants: {start: string | null; end: string | null};
    initialInstants: {start: string; end: string};
    initialValues: {firstName: string; lastName: string; phoneNumber: string; email: string; date: string;
        count: number; status: ReservationStatus; tag?: ReservationTag | null; reservedBy: string; notes: string};
}

export interface RestaurantEditorReturn {
    reservation?: ServiceReservation;
    draft: RestaurantEditorDraft;
}

export interface RestaurantTableAssignment extends RestaurantEditorReturn {
    organizationId: string;
    venueId: string;
    floorId: string;
    startsAt: string;
    endsAt: string;
}

export interface RestaurantExistingAssignment {
    reservationId: string;
    organizationId: string;
    venueId: string;
    floorId: string;
    date: string;
    originalTableId: string | null;
}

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
    arrivalOnly?: boolean;
    /** Set for a booking of the other kind on the same table: the name of the event or `Day to day`. When `editable`, only its table can change here. */
    bookedFor?: string;
}

export interface ScheduleMove {
    id: string;
    tableId: string;
    startsAt: number;
    endsAt: number;
    arrivalOnly?: boolean;
}
