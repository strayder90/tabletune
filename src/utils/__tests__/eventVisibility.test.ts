import {describe, expect, test} from 'vitest';

import type {Event} from '@/types/firestore';
import {
    filterEventsForRole,
    isDraftHiddenRole,
} from '@/utils/eventVisibility';

const event = (status: Event['status'], id = 'event-1'): Event => ({
    id,
    organizationId: 'org-1',
    venueId: 'venue-1',
    name: 'Test Event',
    description: '',
    startDate: '2026-12-12',
    endDate: '2026-12-12',
    floorMapSnapshotId: null,
    status,
    createdAt: '2026-12-12',
    updatedAt: '2026-12-12',
});

describe('eventVisibility', () => {
    test.each(['staff', 'hostess'] as const)(
        'hides only draft events for %s',
        (role) => {
            expect(isDraftHiddenRole(role)).toBe(true);
            expect(filterEventsForRole([
                event('draft'),
                event('confirmed', 'event-2'),
            ], role, 'events-upcoming')).toEqual([event('confirmed', 'event-2')]);
        }
    );

    test.each(['manager', 'venue_owner', 'super_admin'] as const)(
        'hides drafts outside the Events Upcoming surface for %s',
        (role) => {
            const events = [event('draft'), event('confirmed', 'event-2')];
            expect(isDraftHiddenRole(role)).toBe(false);
            expect(filterEventsForRole(events, role)).toEqual([event('confirmed', 'event-2')]);
        }
    );

    test.each(['manager', 'venue_owner', 'super_admin'] as const)(
        'keeps drafts visible in the Events Upcoming surface for %s',
        (role) => {
            const events = [event('draft'), event('confirmed', 'event-2')];
            expect(filterEventsForRole(events, role, 'events-upcoming')).toEqual(events);
        }
    );
});
