import type {Event} from '@/types/firestore';

export type EventVisibilitySurface = 'default' | 'events-upcoming';

export function filterVisibleEvents(
    events: readonly Event[],
    hidesDrafts: boolean,
    surface: EventVisibilitySurface = 'default'
): Event[] {
    if (surface === 'events-upcoming' && !hidesDrafts) {
        return [...events];
    }

    return events.filter((event) => event.status !== 'draft');
}

export function hideDraftEvent(event: Event | null | undefined): Event | null {
    if (!event) return null;

    return event.status === 'draft' ? null : event;
}

/** Drops bookings, snapshots and the like of events the person can't see, and everything while the events load. */
export function filterItemsOfVisibleEvents<T extends {eventId: string}>(
    items: T[],
    hidesDrafts: boolean,
    events: {isSuccess: boolean; data?: readonly Event[]}
): T[] {
    if (!hidesDrafts) return items;

    if (!events.isSuccess) return [];

    const visibleEventIds = new Set((events.data ?? []).map(({id}) => id));

    return items.filter(({eventId}) => visibleEventIds.has(eventId));
}
