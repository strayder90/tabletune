import {afterEach, describe, expect, test, vi} from 'vitest';

import type {Event} from '@/types/firestore';
import {formatEventOptionLabel, formatEventStartDate, selectDefaultEventId} from '@modules/floorEditor/utils/eventSelection';

function makeEvent(id: string, startDate: unknown): Event {
    const dateKey = startDate as Event['startDate'];

    return {
        id,
        organizationId: 'org-001',
        venueId: 'venue-001',
        name: `Event ${id}`,
        description: '',
        startDate: dateKey,
        endDate: dateKey,
        floorMapSnapshotId: null,
        status: 'confirmed',
        createdAt: '',
        updatedAt: '',
    };
}

const NOW = new Date(2026, 10, 28, 23, 30); // 2026-11-28 local — never an ISO-Z string

describe('selectDefaultEventId', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    test('picks the earliest validated startDate on or after local today, ignoring the time suffix', () => {
        const events = [
            makeEvent('past', '2026-10-01T19:00:00Z'),
            makeEvent('later', '2026-12-05T20:00:00Z'),
            makeEvent('upcoming', '2026-11-29T19:30:00+03:00'),
        ];

        expect(selectDefaultEventId(events, NOW)).toBe('upcoming');
    });

    test('counts an event on today by date-only key even when its UTC suffix is tomorrow', () => {
        const events = [
            makeEvent('later', '2026-11-29'),
            makeEvent('today', '2026-11-28T23:59:00Z'),
        ];

        expect(selectDefaultEventId(events, NOW)).toBe('today');
    });

    test('falls back to the earliest valid event overall when none are upcoming', () => {
        const events = [
            makeEvent('later-past', '2026-05-01'),
            makeEvent('earliest-past', '2026-01-02'),
            makeEvent('middle-past', '2026-03-01'),
        ];

        expect(selectDefaultEventId(events, NOW)).toBe('earliest-past');
    });

    test('keeps query order for tied date keys', () => {
        const events = [
            makeEvent('first', '2026-11-29T08:00:00'),
            makeEvent('second', '2026-11-29T22:00:00'),
        ];

        expect(selectDefaultEventId(events, NOW)).toBe('first');
    });

    test('skips impossible calendar dates and missing or malformed values', () => {
        const events = [
            makeEvent('impossible', '2026-02-30'),
            makeEvent('malformed', 'not-a-date'),
            makeEvent('missing', ''),
            makeEvent('valid', '2026-11-30'),
        ];

        expect(selectDefaultEventId(events, NOW)).toBe('valid');
    });

    test('skips non-string startDate values in default selection', () => {
        const events = [
            makeEvent('undefined', undefined),
            makeEvent('number', 20261128),
            makeEvent('null', null),
            makeEvent('valid', '2026-11-30'),
        ];

        expect(selectDefaultEventId(events, NOW)).toBe('valid');
    });

    test('returns an empty string when every date is invalid or the list is empty', () => {
        expect(selectDefaultEventId([makeEvent('bad', '2026-02-30'), makeEvent('missing', '')], NOW)).toBe('');
        expect(selectDefaultEventId([], NOW)).toBe('');
    });

    test('does not mutate the input array or its events', () => {
        const events = [
            makeEvent('later', '2026-12-01'),
            makeEvent('upcoming', '2026-11-29'),
        ];
        const before = events.map((event) => ({id: event.id, startDate: event.startDate}));

        expect(selectDefaultEventId(events, NOW)).toBe('upcoming');
        expect(events.map((event) => ({id: event.id, startDate: event.startDate}))).toEqual(before);
    });

    test('uses the current local date when now is omitted', () => {
        vi.useFakeTimers({toFake: ['Date']});
        vi.setSystemTime(new Date(2026, 10, 28, 9, 0));
        const events = [
            makeEvent('future', '2026-12-01'),
            makeEvent('today', '2026-11-28'),
        ];

        expect(selectDefaultEventId(events)).toBe('today');
    });
});

describe('formatEventStartDate', () => {
    test('formats a validated date-only prefix, ignoring any time suffix', () => {
        expect(formatEventStartDate('2026-11-28T19:30:00Z')).toBe('28-11-2026');
        expect(formatEventStartDate('2026-01-02')).toBe('02-01-2026');
    });

    test.each([
        ['impossible calendar date', '2026-02-30'],
        ['malformed text', 'not-a-date'],
        ['wrong shape', '28/11/2026'],
        ['empty string', ''],
        ['undefined', undefined],
        ['null', null],
        ['number', 20261128],
    ])('returns an empty string for %s', (_description, value) => {
        expect(formatEventStartDate(value)).toBe('');
    });
});

describe('formatEventOptionLabel', () => {
    test('appends an em-dash-separated zero-padded date for a valid startDate', () => {
        expect(formatEventOptionLabel(makeEvent('valid', '2026-11-28T19:30:00Z'))).toBe('Event valid — 28-11-2026');
    });

    test('returns only the name for invalid, missing, or non-string dates with no trailing separator', () => {
        expect(formatEventOptionLabel(makeEvent('impossible', '2026-02-30'))).toBe('Event impossible');
        expect(formatEventOptionLabel(makeEvent('missing', ''))).toBe('Event missing');
        expect(formatEventOptionLabel(makeEvent('undefined', undefined))).toBe('Event undefined');
        expect(formatEventOptionLabel(makeEvent('number', 20261128))).toBe('Event number');
    });

    test('does not mutate the event while formatting its label', () => {
        const event = makeEvent('valid', '2026-11-28');
        const before = {...event};

        expect(formatEventOptionLabel(event)).toBe('Event valid — 28-11-2026');
        expect(event).toEqual(before);
    });
});
