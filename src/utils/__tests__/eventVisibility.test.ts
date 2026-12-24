import {describe, expect, test} from 'vitest';

import type {Event} from '@/types/firestore';
import {filterVisibleEvents} from '@/utils/eventVisibility';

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

describe('filterVisibleEvents', () => {
    const events = [event('draft'), event('confirmed', 'event-2')];

    test('shows drafts on the Events Upcoming surface only, and only to those who see them', () => {
        expect(filterVisibleEvents(events, false, 'events-upcoming')).toEqual(events);
        expect(filterVisibleEvents(events, false)).toEqual([event('confirmed', 'event-2')]);
        expect(filterVisibleEvents(events, true, 'events-upcoming')).toEqual([event('confirmed', 'event-2')]);
    });
});
