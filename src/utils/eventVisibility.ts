import type {Event, UserRole} from '@/types/firestore';

export function isDraftHiddenRole(role: UserRole | null | undefined): boolean {
    return role === 'staff' || role === 'hostess';
}

export type EventVisibilitySurface = 'default' | 'events-upcoming';

export function filterEventsForRole(
    events: readonly Event[],
    role: UserRole | null | undefined,
    surface: EventVisibilitySurface = 'default'
): Event[] {
    if (surface === 'events-upcoming' && !isDraftHiddenRole(role)) {
        return [...events];
    }

    return events.filter((event) => event.status !== 'draft');
}

export function filterEventForRole(event: Event | null | undefined, _role: UserRole | null | undefined): Event | null {
    if (!event) return null;

    return event.status === 'draft' ? null : event;
}

export function filterEventLinkedItemsForVisibleEvents<T extends {eventId: string}>(
    items: readonly T[],
    visibleEventIds: ReadonlySet<string>
): T[] {
    return items.filter((item) => visibleEventIds.has(item.eventId));
}
