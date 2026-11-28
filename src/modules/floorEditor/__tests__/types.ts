import type {Reservation} from '@/types/firestore';

export type GatedProps = {
    open?: boolean;
    tableId?: string;
    existingReservation?: Reservation;
    enableEventSelection?: boolean;
    eventId?: string;
    venueId?: string;
    organizationId?: string;
};
