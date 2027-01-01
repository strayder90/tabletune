import {useState} from 'react';

import {useEvent} from '@/hooks/events.hooks';
import type {ScheduleReservation, Venue} from '@/types/firestore';
import {getEventNight} from '@/utils/operations';
import {resolveVenueTimeZone} from '@/utils/venue-time';
import {useSeatableReservations} from '@modules/reservations/hooks/useSeatableReservations';
import {toScheduledReservationOption} from '@modules/reservations/utils/scheduledReservationOption';

interface ScheduledGuestsParams {
    open: boolean;
    enabled: boolean;
    eventId: string;
    organizationId: string;
    venue: Venue | null | undefined;
}

/** The guests an event form can seat, from the event and from day to day, and the one being seated. */
export function useScheduledGuests({open, enabled, eventId, organizationId, venue}: ScheduledGuestsParams) {
    const [active, setActive] = useState(false);
    const [selected, setSelected] = useState<ScheduleReservation | null>(null);
    const [wasOpen, setWasOpen] = useState(open);

    // The form stays mounted between two tables: each opening starts clean, a closing one keeps its look.
    if (open !== wasOpen) {
        setWasOpen(open);

        if (open) {
            setActive(false);
            setSelected(null);
        }
    }

    const {timeZone} = resolveVenueTimeZone(venue?.timeZone);
    const {data: event} = useEvent(enabled ? eventId : null);
    const seatable = useSeatableReservations({
        enabled, choosing: active, organizationId, venueId: venue?.id ?? '', timeZone, eventId, event, chosenId: selected?.id,
        serviceDate: venue?.dayToDayBusiness ? event ? getEventNight(event, venue) : null : null,
    });
    const {reservations, guestOf} = seatable;
    const toOption = (item: ScheduleReservation) => toScheduledReservationOption(item, guestOf(item), timeZone);

    return {
        /** Offered only with somebody to seat. It stays while in use, and when the bookings could not be read. */
        offered: enabled && (reservations.length > 0 || active || seatable.isError),
        active: enabled && active,
        selected,
        setActive,
        setSelected,
        reservations,
        guestOf,
        timeZone,
        value: selected ? toOption(selected) : null,
        options: reservations.map(toOption),
        loading: seatable.isLoading,
        failed: seatable.isError,
    };
}
