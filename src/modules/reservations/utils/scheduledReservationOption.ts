import type {GuestProfile, ScheduleReservation} from '@/types/firestore';
import {instantToVenueParts} from '@/utils/venue-time';

export interface ScheduledReservationOption {
    id: string;
    label: string;
    /** What the guest is booked for; shown as a heading once the list holds both kinds. */
    group: string;
}

/** Day and time of a booking as clocks at the venue show them. */
export function bookingDateTime(booking: ScheduleReservation, timeZone: string): {date: string; time: string} {
    return booking.bookingType === 'service'
        ? instantToVenueParts(booking.startsAt, timeZone)
        : {date: booking.date.slice(0, 10), time: booking.time};
}

/** How a booking without a table reads in the "Add scheduled reservation" list. */
export function toScheduledReservationOption(
    booking: ScheduleReservation, guest: GuestProfile | undefined, timeZone: string
): ScheduledReservationOption {
    const name = guest ? `${guest.firstName} ${guest.lastName}`.trim() : 'Guest';
    const {time} = bookingDateTime(booking, timeZone);

    return {
        id: booking.id,
        label: `${name} - ${time} - ${booking.guestsCount} ${booking.guestsCount === 1 ? 'guest' : 'guests'}`,
        group: booking.bookingType === 'service' ? 'Day to day' : 'Event',
    };
}
