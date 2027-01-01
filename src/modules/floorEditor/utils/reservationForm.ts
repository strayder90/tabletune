import {z} from 'zod';

import type {GuestProfile, Reservation, ReservationStatus, ScheduleReservation} from '@/types/firestore';
import {bookingDateTime} from '@modules/reservations/utils/scheduledReservationOption';

const formSchema = z.object({
    firstName: z.string().min(1, 'Required field'),
    lastName: z.string().min(1, 'Required field'),
    phoneNumber: z.string().default(''),
    email: z
        .string()
        .trim()
        .pipe(z.union([z.email('Enter a valid email address'), z.literal('')]))
        .default(''),
    date: z.string().min(1, 'Required field'),
    time: z.string().min(1, 'Required field'),
    guestsCount: z.coerce.number().int().min(1, 'Required field'),
    notes: z.string().optional().default(''),
    status: z.enum(['free', 'reserved', 'occupied']).default('reserved'),
    tag: z.string().optional().default(''),
    reservedBy: z.string().min(1, 'Required field'),
    eventId: z.string().default(''),
});

export type ReservationFormValues = z.infer<typeof formSchema>;

/** The event rule is part of the schema only while the event field is shown. */
export function createReservationFormSchema(requireEvent: boolean) {
    return formSchema.superRefine((values, ctx) => {
        if (requireEvent && !values.eventId) {
            ctx.addIssue({code: 'custom', path: ['eventId'], message: 'Required field'});
        }
    });
}

export const RESERVATION_FORM_DEFAULTS: ReservationFormValues = {
    firstName: '',
    lastName: '',
    phoneNumber: '',
    email: '',
    date: '',
    time: '',
    guestsCount: 1,
    notes: '',
    status: 'reserved',
    tag: '',
    reservedBy: '',
    eventId: '',
};

/**
 * Lifecycle status saved for each choice in the form. Free → completed applies to guests who were at the
 * table and to reservations that had ended before; guests who have not come yet move to the waiting list instead.
 */
export const LIFECYCLE_STATUS: Record<ReservationFormValues['status'], ReservationStatus> = {
    free: 'completed',
    reserved: 'confirmed',
    occupied: 'checked_in',
};

const FORM_STATUS: Partial<Record<ReservationStatus, ReservationFormValues['status']>> = {
    pending: 'reserved',
    confirmed: 'reserved',
    arrived: 'occupied',
    checked_in: 'occupied',
};

/** The status that was not changed in the form stays as it is stored, which the form shows less exactly. */
export function toStoredStatus(chosen: ReservationFormValues['status'], {status}: Pick<Reservation, 'status'>): ReservationStatus {
    return (FORM_STATUS[status] ?? 'free') === chosen ? status : LIFECYCLE_STATUS[chosen];
}

/** Where people change a field of a booking or of its guest. */
export const FIELD_BEHIND: Record<string, (keyof ReservationFormValues)[]> = {
    guestName: ['firstName', 'lastName'],
    firstName: ['firstName', 'lastName'],
    lastName: ['firstName', 'lastName'],
    phoneNumber: ['phoneNumber'],
    email: ['email'],
    date: ['date', 'time'],
    time: ['date', 'time'],
    guestsCount: ['guestsCount'],
    notes: ['notes'],
    status: ['status'],
    tableId: ['status'],
    tag: ['tag'],
    reservedBy: ['reservedBy'],
};

export function toReservationFormValues(reservation: Reservation, guest?: GuestProfile | null): ReservationFormValues {
    return {
        firstName: guest?.firstName ?? '',
        lastName: guest?.lastName ?? '',
        phoneNumber: guest?.phoneNumber ?? '',
        email: guest?.email ?? '',
        date: reservation.date || '',
        time: reservation.time || '',
        guestsCount: reservation.guestsCount,
        notes: reservation.notes || '',
        status: FORM_STATUS[reservation.status] ?? 'free',
        tag: reservation.tag || '',
        reservedBy: reservation.reservedBy || '',
        eventId: reservation.eventId ?? '',
    };
}

/** A guest who is already booked and now gets a table. Names are only shown, so a missing profile must not block saving. */
export function toScheduledGuestFormValues(booking: ScheduleReservation, timeZone: string, guest?: GuestProfile): ReservationFormValues {
    const values = toReservationFormValues({...booking, ...bookingDateTime(booking, timeZone)} as Reservation, guest);

    return {
        ...values,
        firstName: values.firstName || 'Guest',
        lastName: values.lastName || 'Guest',
        status: values.status === 'free' ? 'reserved' : values.status,
    };
}
