import {afterAll, beforeAll, describe, expect, test, vi} from 'vitest';

import {
    filterEventsByName,
    formatEventDate,
    formatOperationsDate,
    getDashboardEvents,
    getDashboardMetrics,
    getEventTier,
    getEventsForTab,
    getFilteredUpcomingEvents,
    getGreeting,
    getNextEventCountdown,
    getStatusLabel,
    getStatusTone,
    getTodaysDayName,
    getTodaysDayNameLower,
    getTodaysEvents,
    sortEventsByPriority,
} from '@modules/dashboard/utils/dashboardEvents';
import type {DashboardEvent} from '@modules/dashboard/types';

function createMockEvent(overrides: Partial<DashboardEvent> & {name: string; status: DashboardEvent['status']; dateIso: string}): DashboardEvent {
    return {
        id: overrides.id ?? 'test-id',
        name: overrides.name,
        category: overrides.category ?? 'friday',
        dateIso: overrides.dateIso,
        startTime: overrides.startTime ?? '20:00',
        endTime: overrides.endTime ?? '02:00',
        reservations: overrides.reservations ?? 0,
        expectedGuests: overrides.expectedGuests ?? 0,
        occupancyPercentage: overrides.occupancyPercentage ?? 0,
        status: overrides.status,
        vipTablesReserved: overrides.vipTablesReserved ?? 0,
        walkInExpected: overrides.walkInExpected ?? 0,
    };
}

describe('getStatusLabel', () => {
    test('returns "Live now" for live status', () => {
        expect(getStatusLabel('live')).toBe('Live now');
    });

    test('returns "Cancelled" for cancelled status', () => {
        expect(getStatusLabel('cancelled')).toBe('Cancelled');
    });

    test('returns "Scheduled" for scheduled status', () => {
        expect(getStatusLabel('scheduled')).toBe('Scheduled');
    });
});

describe('getStatusTone', () => {
    test('returns "success" for live status', () => {
        expect(getStatusTone('live')).toBe('success');
    });

    test('returns "error" for cancelled status', () => {
        expect(getStatusTone('cancelled')).toBe('error');
    });

    test('returns "warning" for scheduled status', () => {
        expect(getStatusTone('scheduled')).toBe('warning');
    });
});

describe('filterEventsByName', () => {
    const events: DashboardEvent[] = [
        createMockEvent({name: 'Balkan Night', status: 'scheduled', dateIso: '2026-06-01'}),
        createMockEvent({name: 'Techno Friday', status: 'scheduled', dateIso: '2026-06-05'}),
        createMockEvent({name: 'Jazz Evening', status: 'scheduled', dateIso: '2026-06-10'}),
    ];

    test('returns all events when query is empty', () => {
        const result = filterEventsByName(events, '');
        expect(result).toHaveLength(3);
    });

    test('returns all events when query is whitespace only', () => {
        const result = filterEventsByName(events, '   ');
        expect(result).toHaveLength(3);
    });

    test('filters events by name case-insensitively', () => {
        const result = filterEventsByName(events, 'techno');
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Techno Friday');
    });

    test('returns empty array when no events match', () => {
        const result = filterEventsByName(events, 'nonexistent');
        expect(result).toHaveLength(0);
    });

    test('matches partial names', () => {
        const result = filterEventsByName(events, 'night');
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Balkan Night');
    });
});

describe('sortEventsByPriority', () => {
    const now = new Date('2026-05-29T12:00:00');

    test('places live events first', () => {
        const events: DashboardEvent[] = [
            createMockEvent({name: 'Scheduled Event', status: 'scheduled', dateIso: '2026-05-29'}),
            createMockEvent({name: 'Live Event', status: 'live', dateIso: '2026-05-29'}),
        ];

        const result = sortEventsByPriority(events, now);
        expect(result[0].name).toBe('Live Event');
        expect(result[1].name).toBe('Scheduled Event');
    });

    test('sorts events by date when tier is the same', () => {
        const events: DashboardEvent[] = [
            createMockEvent({name: 'Later Event', status: 'scheduled', dateIso: '2026-06-01'}),
            createMockEvent({name: 'Earlier Event', status: 'scheduled', dateIso: '2026-05-31'}),
        ];

        const result = sortEventsByPriority(events, now);
        expect(result[0].name).toBe('Earlier Event');
        expect(result[1].name).toBe('Later Event');
    });

    test('does not mutate the original array', () => {
        const events: DashboardEvent[] = [
            createMockEvent({name: 'B', status: 'scheduled', dateIso: '2026-06-05'}),
            createMockEvent({name: 'A', status: 'scheduled', dateIso: '2026-05-29'}),
        ];

        const originalOrder = events.map((e) => e.name);
        sortEventsByPriority(events, now);
        expect(events.map((e) => e.name)).toEqual(originalOrder);
    });
});

describe('getDashboardEvents', () => {
    test('returns a copy of all events', () => {
        const result = getDashboardEvents();
        expect(result).toHaveLength(6);
    });

    test('returns a different reference (copy)', () => {
        const result1 = getDashboardEvents();
        const result2 = getDashboardEvents();
        expect(result1).not.toBe(result2);
    });
});

describe('getGreeting', () => {
    test("returns 'Good morning' before 12pm", () => {
        expect(getGreeting(new Date('2026-05-29T08:00:00'))).toBe('Good morning');
    });

    test("returns 'Good afternoon' between 12pm and 6pm", () => {
        expect(getGreeting(new Date('2026-05-29T14:00:00'))).toBe('Good afternoon');
    });

    test("returns 'Good evening' after 6pm", () => {
        expect(getGreeting(new Date('2026-05-29T20:00:00'))).toBe('Good evening');
    });
});

describe('getTodaysDayName / getTodaysDayNameLower', () => {
    test('returns the day name for a given date', () => {
        expect(getTodaysDayName(new Date('2026-05-29'))).toBe('Friday');
    });

    test('returns lowercase version', () => {
        expect(getTodaysDayNameLower(new Date('2026-05-29'))).toBe('friday');
    });
});

describe('getTodaysEvents', () => {
    const events: DashboardEvent[] = [
        createMockEvent({name: 'Friday Event', status: 'scheduled', dateIso: '2026-05-29', category: 'friday'}),
        createMockEvent({name: 'Saturday Event', status: 'scheduled', dateIso: '2026-05-30', category: 'saturday'}),
        createMockEvent({name: 'Special Event', status: 'scheduled', dateIso: '2026-06-02', category: 'special'}),
    ];

    test('filters events by category matching today day name', () => {
        const now = new Date('2026-05-29');
        const result = getTodaysEvents(events, now);
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Friday Event');
    });

    test('returns empty array when no events match today', () => {
        const now = new Date('2026-05-31');
        const result = getTodaysEvents(events, now);
        expect(result).toHaveLength(0);
    });
});

describe('getEventTier', () => {
    const now = new Date('2026-05-29T12:00:00');

    test('returns 0 for live events', () => {
        const event = createMockEvent({name: 'Live', status: 'live', dateIso: '2026-06-01'});
        expect(getEventTier(event, now)).toBe(0);
    });

    test('returns 1 for events today', () => {
        const event = createMockEvent({name: 'Today', status: 'scheduled', dateIso: '2026-05-29'});
        expect(getEventTier(event, now)).toBe(1);
    });

    test('returns 2 for events tomorrow', () => {
        const event = createMockEvent({name: 'Tomorrow', status: 'scheduled', dateIso: '2026-05-30'});
        expect(getEventTier(event, now)).toBe(2);
    });

    test('returns 3 for events within 3 days', () => {
        const event = createMockEvent({name: 'In3Days', status: 'scheduled', dateIso: '2026-05-31'});
        expect(getEventTier(event, now)).toBe(3);
    });

    test('returns 4 for events within 7 days', () => {
        const event = createMockEvent({name: 'In7Days', status: 'scheduled', dateIso: '2026-06-02'});
        expect(getEventTier(event, now)).toBe(4);
    });

    test('returns 5 for events further out', () => {
        const event = createMockEvent({name: 'FarOut', status: 'scheduled', dateIso: '2026-06-20'});
        expect(getEventTier(event, now)).toBe(5);
    });
});

describe('getFilteredUpcomingEvents', () => {
    const now = new Date('2026-05-29T12:00:00');

    test('filters out events with tier > 4', () => {
        const events: DashboardEvent[] = [
            createMockEvent({name: 'Far', status: 'scheduled', dateIso: '2026-06-20'}),
            createMockEvent({name: 'Soon', status: 'scheduled', dateIso: '2026-05-30'}),
        ];
        const result = getFilteredUpcomingEvents(events, now);
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Soon');
    });

    test('includes events with tier <= 4', () => {
        const events: DashboardEvent[] = [
            createMockEvent({name: 'Today', status: 'scheduled', dateIso: '2026-05-29'}),
            createMockEvent({name: 'InWeek', status: 'scheduled', dateIso: '2026-06-02'}),
        ];
        const result = getFilteredUpcomingEvents(events, now);
        expect(result).toHaveLength(2);
    });

    test('returns events sorted by priority', () => {
        const events: DashboardEvent[] = [
            createMockEvent({name: 'ScheduledToday', status: 'scheduled', dateIso: '2026-05-29'}),
            createMockEvent({name: 'LiveEvent', status: 'live', dateIso: '2026-05-30'}),
        ];
        const result = getFilteredUpcomingEvents(events, now);
        expect(result[0].name).toBe('LiveEvent');
    });
});

describe('getEventsForTab', () => {
    const now = new Date('2026-05-29T12:00:00');
    const events: DashboardEvent[] = [
        createMockEvent({name: 'Far', status: 'scheduled', dateIso: '2026-06-20'}),
        createMockEvent({name: 'Soon', status: 'scheduled', dateIso: '2026-05-30'}),
    ];

    test("returns filtered upcoming events for 'upcoming' tab", () => {
        const result = getEventsForTab(events, 'upcoming', now);
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Soon');
    });

    test("returns all sorted events for 'all' tab", () => {
        const result = getEventsForTab(events, 'all', now);
        expect(result).toHaveLength(2);
    });
});

describe('getDashboardMetrics', () => {
    const events: DashboardEvent[] = [
        createMockEvent({name: 'A', status: 'scheduled', dateIso: '2026-05-29', reservations: 10, expectedGuests: 50, occupancyPercentage: 60, vipTablesReserved: 2}),
        createMockEvent({name: 'B', status: 'scheduled', dateIso: '2026-05-30', reservations: 20, expectedGuests: 100, occupancyPercentage: 80, vipTablesReserved: 4}),
    ];

    test('returns 4 metric cards', () => {
        const result = getDashboardMetrics(events);
        expect(result).toHaveLength(4);
    });

    test('calculates correct aggregates from events', () => {
        const result = getDashboardMetrics(events);
        expect(result.find((m) => m.id === 'metric-reservations')!.value).toBe('30');
        expect(result.find((m) => m.id === 'metric-guests')!.value).toBe('150');
        expect(result.find((m) => m.id === 'metric-occupancy')!.value).toBe('70%');
        expect(result.find((m) => m.id === 'metric-vip')!.value).toBe('6');
    });
});

describe('formatEventDate', () => {
    test('formats a date ISO string in short format', () => {
        const result = formatEventDate('2026-05-29');
        expect(result).toBe('Fri, May 29');
    });
});

describe('formatOperationsDate', () => {
    test('formats a Date in long format', () => {
        const result = formatOperationsDate(new Date('2026-05-29'));
        expect(result).toBe('Friday, May 29');
    });
});

describe('getNextEventCountdown', () => {
    beforeAll(() => {
        vi.stubEnv('TZ', 'Asia/Kolkata');
    });

    afterAll(() => {
        vi.unstubAllEnvs();
    });

    test('returns null when no events', () => {
        expect(getNextEventCountdown([], new Date('2026-05-29T12:00:00'))).toBeNull();
    });

    test("returns 'Event is LIVE' for live events", () => {
        const events: DashboardEvent[] = [
            createMockEvent({name: 'Live', status: 'live', dateIso: '2026-05-29'}),
        ];
        expect(getNextEventCountdown(events, new Date('2026-05-29T12:00:00'))).toBe('Event is LIVE');
    });

    test("returns 'Starting now' for past events", () => {
        const now = new Date('2026-05-30T00:30:00');
        const events: DashboardEvent[] = [
            createMockEvent({name: 'Past', status: 'scheduled', dateIso: '2026-05-30', startTime: '00:00'}),
        ];
        expect(getNextEventCountdown(events, now)).toBe('Starting now');
    });

    test('returns minutes countdown for events < 1 hour away', () => {
        const now = new Date('2026-05-30T00:30:00');
        const events: DashboardEvent[] = [
            createMockEvent({name: 'Soon', status: 'scheduled', dateIso: '2026-05-30', startTime: '01:00'}),
        ];
        expect(getNextEventCountdown(events, now)).toBe('Event starts in 30m');
    });

    test('returns hours/minutes for events < 24 hours away', () => {
        const now = new Date('2026-05-29T14:00:00');
        const events: DashboardEvent[] = [
            createMockEvent({name: 'Later', status: 'scheduled', dateIso: '2026-05-30', startTime: '12:00'}),
        ];
        expect(getNextEventCountdown(events, now)).toBe('Event starts in 22h 0m');
    });

    test('returns day name for events >= 24 hours away', () => {
        const now = new Date('2026-05-29T14:00:00');
        const events: DashboardEvent[] = [
            createMockEvent({name: 'Far', status: 'scheduled', dateIso: '2026-05-31', startTime: '20:00'}),
        ];
        expect(getNextEventCountdown(events, now)).toBe('Sunday at 20:00');
    });
});
