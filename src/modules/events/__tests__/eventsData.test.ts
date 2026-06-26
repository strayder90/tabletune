import {afterAll, beforeAll, describe, expect, test, vi} from 'vitest';

import {
    filterEventsBySearch,
    filterEventsByTab,
    getEventsDisplayData,
} from '@modules/events/utils/eventsData';
import type {EventDisplayData, EventTab} from '@modules/events/types';

describe('getEventsDisplayData', () => {
    test('returns all events from dummy data', () => {
        const result = getEventsDisplayData();
        expect(result).toHaveLength(6);
    });

    test('each event has required fields', () => {
        const result = getEventsDisplayData();
        for (const event of result) {
            expect(event.id).toBeTruthy();
            expect(event.name).toBeTruthy();
            expect(event.date.month).toBeTruthy();
            expect(event.date.day).toBeTruthy();
            expect(event.date.accent).toMatch(/^(blue|orange|green|purple)$/);
            expect(event.dateTime).toBeTruthy();
            expect(event.startTime).toBeTruthy();
            expect(event.endTime).toBeTruthy();
            expect(event.venue).toBeTruthy();
            expect(event.category).toMatch(/^(entertainment|business|food_drink|special_event)$/);
            expect(event.status).toMatch(/^(confirmed|planning|cancelled|completed)$/);
            expect(typeof event.guestsConfirmed).toBe('number');
            expect(typeof event.guestsTotal).toBe('number');
        }
    });

    test('returns a new copy each call', () => {
        const result1 = getEventsDisplayData();
        const result2 = getEventsDisplayData();
        expect(result1).not.toBe(result2);
        expect(result1).toEqual(result2);
    });

    test('Balkan Night is mapped correctly', () => {
        const result = getEventsDisplayData();
        const balkanNight = result.find((e) => e.id === 'evt-balkan-night');
        expect(balkanNight).toBeDefined();
        expect(balkanNight!.name).toBe('Balkan Night');
        expect(balkanNight!.date.month).toBe('MAY');
        expect(balkanNight!.date.day).toBe('29');
        expect(balkanNight!.date.accent).toBe('blue');
        expect(balkanNight!.status).toBe('confirmed');
        expect(balkanNight!.category).toBe('entertainment');
        expect(balkanNight!.guestsConfirmed).toBe(34);
        expect(balkanNight!.guestsTotal).toBe(198);
        expect(balkanNight!.hasFloorMap).toBe(true);
    });

    test('Ladies Night is cancelled', () => {
        const result = getEventsDisplayData();
        const ladiesNight = result.find((e) => e.id === 'ladies-night');
        expect(ladiesNight).toBeDefined();
        expect(ladiesNight!.status).toBe('cancelled');
        expect(ladiesNight!.hasFloorMap).toBe(false);
    });
});

describe('filterEventsByTab', () => {
    const now = new Date('2026-05-29T12:00:00');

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
            category: overrides.category ?? 'entertainment',
            status: overrides.status ?? 'planning',
            guestsConfirmed: overrides.guestsConfirmed ?? 0,
            guestsTotal: overrides.guestsTotal ?? 0,
            hasFloorMap: overrides.hasFloorMap ?? false,
        };
    }

    test('upcoming tab filters future events excluding cancelled/completed', () => {
        const events: EventDisplayData[] = [
            makeEvent({name: 'Future', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'planning'}),
            makeEvent({name: 'Cancelled Future', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'cancelled'}),
            makeEvent({name: 'Past Event', dateTime: 'Fri, May 28, 2026', dateIso: '2026-05-28', status: 'planning'}),
            makeEvent({name: 'Completed', dateTime: 'Fri, May 28, 2026', dateIso: '2026-05-28', status: 'completed'}),
        ];

        const result = filterEventsByTab(events, 'upcoming', now);
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Future');
    });

    test('past tab returns past dates and completed events', () => {
        const events: EventDisplayData[] = [
            makeEvent({name: 'Future', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'planning'}),
            makeEvent({name: 'Past', dateTime: 'Fri, May 28, 2026', dateIso: '2026-05-28', status: 'planning'}),
            makeEvent({name: 'Completed', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'completed'}),
        ];

        const result = filterEventsByTab(events, 'past', now);
        expect(result).toHaveLength(2);
        expect(result[0].name).toBe('Past');
        expect(result[1].name).toBe('Completed');
    });

    test('all tab returns all events', () => {
        const events: EventDisplayData[] = [
            makeEvent({name: 'Future', dateTime: 'Fri, May 30, 2026', dateIso: '2026-05-30', status: 'planning'}),
            makeEvent({name: 'Past', dateTime: 'Fri, May 28, 2026', dateIso: '2026-05-28', status: 'cancelled'}),
        ];

        const result = filterEventsByTab(events, 'all', now);
        expect(result).toHaveLength(2);
    });
});

describe('filterEventsBySearch', () => {
    const events: EventDisplayData[] = getEventsDisplayData();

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
        expect(result).toHaveLength(2);
    });
});
