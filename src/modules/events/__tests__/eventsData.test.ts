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
    };
}

describe('filterEventsByTab', () => {
    const now = new Date('2026-05-29T12:00:00');

    test('upcoming tab filters future events excluding cancelled/completed', () => {
        const events: EventDisplayData[] = [
            makeEvent({name: 'Future', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'draft'}),
            makeEvent({name: 'Cancelled Future', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'cancelled'}),
            makeEvent({name: 'Past Event', dateTime: 'Fri, May 28, 2026', dateIso: '2026-05-28', status: 'draft'}),
            makeEvent({name: 'Completed', dateTime: 'Fri, May 28, 2026', dateIso: '2026-05-28', status: 'completed'}),
        ];

        const result = filterEventsByTab(events, 'upcoming', now);
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Future');
    });

    test('upcoming tab includes today events', () => {
        const today = new Date('2026-05-29T12:00:00');
        const events: EventDisplayData[] = [
            makeEvent({name: 'Today Event', dateTime: 'Fri, May 29, 2026', dateIso: '2026-05-29', status: 'draft'}),
            makeEvent({name: 'Future', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'draft'}),
            makeEvent({name: 'Yesterday', dateTime: 'Fri, May 28, 2026', dateIso: '2026-05-28', status: 'draft'}),
        ];

        const result = filterEventsByTab(events, 'upcoming', today);
        expect(result).toHaveLength(2);
        expect(result.map(r => r.name).sort()).toEqual(['Future', 'Today Event']);
    });

    test('past tab returns past dates and completed events', () => {
        const events: EventDisplayData[] = [
            makeEvent({name: 'Future', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'draft'}),
            makeEvent({name: 'Past', dateTime: 'Fri, May 28, 2026', dateIso: '2026-05-28', status: 'draft'}),
            makeEvent({name: 'Completed', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'completed'}),
        ];

        const result = filterEventsByTab(events, 'past', now);
        expect(result).toHaveLength(2);
        expect(result[0].name).toBe('Past');
        expect(result[1].name).toBe('Completed');
    });

    test('all tab returns all events', () => {
        const events: EventDisplayData[] = [
            makeEvent({name: 'Future', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'draft'}),
            makeEvent({name: 'Past', dateTime: 'Fri, May 28, 2026', dateIso: '2026-05-28', status: 'cancelled'}),
        ];

        const result = filterEventsByTab(events, 'all', now);
        expect(result).toHaveLength(2);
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
