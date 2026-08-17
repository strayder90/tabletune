import {describe, expect, test} from 'vitest';

import {
    filterEventsBySearch,
    filterEventsByTab,
} from '@modules/events/utils/eventsData';
import type {EventDisplayData} from '@modules/events/types';

function makeEvent(overrides: Partial<EventDisplayData> & {name: string; dateTime: string; dateIso: string}): EventDisplayData {
    return {
        id: overrides.id ?? 'test-id',
        name: overrides.name,
        date: overrides.date ?? {month: 'JUN', day: '1', accent: 'blue'},
        dateIso: overrides.dateIso,
        dateTime: overrides.dateTime,
        startTime: overrides.startTime ?? '20:00',
        endTime: overrides.endTime ?? '02:00',
        venue: overrides.venue ?? 'Main Hall',
        categoryLabel: overrides.categoryLabel ?? '',
        status: overrides.status ?? 'draft',
        guestsConfirmed: overrides.guestsConfirmed ?? 0,
        guestsTotal: overrides.guestsTotal ?? 0,
        hasFloorMap: overrides.hasFloorMap ?? false,
        floorMapName: overrides.floorMapName ?? '',
        isActive: overrides.isActive ?? false,
    };
}

describe('filterEventsByTab', () => {
    const now = new Date('2026-05-29T12:00:00');

    test('active tab returns only events with isActive === true', () => {
        const events: EventDisplayData[] = [
            makeEvent({name: 'Active Event', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'draft', isActive: true}),
            makeEvent({name: 'Inactive Future', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'draft', isActive: false}),
            makeEvent({name: 'Inactive Past', dateTime: 'Fri, May 28, 2026', dateIso: '2026-05-28', status: 'draft', isActive: false}),
        ];

        const result = filterEventsByTab(events, 'active', now);
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Active Event');
    });

    test('active tab returns event with isActive regardless of date', () => {
        const pastDate = new Date('2026-01-15T12:00:00');
        const events: EventDisplayData[] = [
            makeEvent({name: 'Old Active', dateTime: 'Fri, Jan 15, 2026', dateIso: '2026-01-15', status: 'draft', isActive: true}),
            makeEvent({name: 'Future Inactive', dateTime: 'Fri, Jun 15, 2026', dateIso: '2026-06-15', status: 'draft', isActive: false}),
        ];

        const result = filterEventsByTab(events, 'active', pastDate);
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Old Active');
    });

    test('past tab returns only events with date before today (today excluded)', () => {
        const events: EventDisplayData[] = [
            makeEvent({name: 'Future', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'draft'}),
            makeEvent({name: 'Past', dateTime: 'Fri, May 28, 2026', dateIso: '2026-05-28', status: 'draft'}),
            makeEvent({name: 'Completed', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'completed'}),
            makeEvent({name: 'Today', dateTime: 'Fri, May 29, 2026', dateIso: '2026-05-29', status: 'draft'}),
        ];

        const result = filterEventsByTab(events, 'past', now);
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Past');
    });

    test('upcoming tab returns only events with date on or after today', () => {
        const events: EventDisplayData[] = [
            makeEvent({name: 'Future', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'draft'}),
            makeEvent({name: 'Past', dateTime: 'Fri, May 28, 2026', dateIso: '2026-05-28', status: 'cancelled'}),
        ];

        const result = filterEventsByTab(events, 'upcoming', now);
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Future');
    });

    test('upcoming tab includes inactive events with today\'s date', () => {
        const events: EventDisplayData[] = [
            makeEvent({name: 'Today Inactive', dateTime: 'Fri, May 29, 2026', dateIso: '2026-05-29', status: 'draft', isActive: false}),
            makeEvent({name: 'Future Inactive', dateTime: 'Sat, May 30, 2026', dateIso: '2026-05-30', status: 'draft', isActive: false}),
            makeEvent({name: 'Past Inactive', dateTime: 'Thu, May 28, 2026', dateIso: '2026-05-28', status: 'draft', isActive: false}),
            makeEvent({name: 'Today Active', dateTime: 'Fri, May 29, 2026', dateIso: '2026-05-29', status: 'draft', isActive: true}),
        ];

        const result = filterEventsByTab(events, 'upcoming', now);
        expect(result).toHaveLength(2);
        expect(result.map((e) => e.name).sort()).toEqual(['Future Inactive', 'Today Inactive']);
    });
});

describe('filterEventsBySearch', () => {
    const events: EventDisplayData[] = [
        makeEvent({name: 'Balkan Night', dateTime: 'Fri, May 29, 2026', dateIso: '2026-05-29', venue: 'Main Hall'}),
        makeEvent({name: 'Techno Saturday', dateTime: 'Sat, May 30, 2026', dateIso: '2026-05-30', venue: 'Main Hall'}),
    ];

    test('returns all events when query is empty', () => {
        expect(filterEventsBySearch(events, '')).toHaveLength(events.length);
    });

    test('returns all events when query is whitespace', () => {
        expect(filterEventsBySearch(events, '   ')).toHaveLength(events.length);
    });

    test('filters by name case-insensitively', () => {
        const result = filterEventsBySearch(events, 'balkan');
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Balkan Night');
    });

    test('filters by venue', () => {
        const result = filterEventsBySearch(events, 'main hall');
        expect(result).toHaveLength(events.length);
    });

    test('returns empty array when no match', () => {
        const result = filterEventsBySearch(events, 'nonexistent');
        expect(result).toHaveLength(0);
    });

    test('matches partial name', () => {
        const result = filterEventsBySearch(events, 'night');
        expect(result).toHaveLength(1);
    });
});
