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
        entryPrice: overrides.entryPrice ?? '0',
        startTime: overrides.startTime ?? '20:00',
        endTime: overrides.endTime ?? '02:00',
        venue: overrides.venue ?? 'Main Hall',
        categoryLabel: overrides.categoryLabel ?? '',
        status: overrides.status ?? 'draft',
        guestsConfirmed: overrides.guestsConfirmed ?? 0,
        guestsTotal: overrides.guestsTotal ?? 0,
        guestsWaiting: overrides.guestsWaiting ?? 0,
        hasFloorMap: overrides.hasFloorMap ?? false,
        floorMapName: overrides.floorMapName ?? '',
        isActive: overrides.isActive ?? false,
        isPast: overrides.isPast ?? false,
    };
}

describe('filterEventsByTab', () => {
    const day = {dateTime: 'Fri, May 29, 2026', dateIso: '2026-05-29'};
    const events = [
        makeEvent({...day, name: 'Running', isActive: true}),
        makeEvent({...day, name: 'Tonight'}),
        makeEvent({...day, name: 'Finished', isPast: true}),
    ];

    test.each([
        ['active', ['Running']],
        ['upcoming', ['Tonight']],
        ['past', ['Finished']],
    ] as const)('the %s tab shows %j', (tab, names) => {
        expect(filterEventsByTab(events, tab).map(({name}) => name)).toEqual(names);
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
