import dayjs from 'dayjs';
import {describe, expect, test} from 'vitest';

import {buildAnalyticsViewModel} from '@modules/analytics/utils/analyticsAggregations';
import type {AnalyticsDateRange, AnalyticsSource} from '@modules/analytics/types';
import type {AppUser, Event, Reservation, ReservationStatus} from '@/types/firestore';

const range: AnalyticsDateRange = {start: '2026-11-16', end: '2026-11-18', dayCount: 3};

function makeReservation(overrides: Partial<Reservation> = {}): Reservation {
    return {
        id: 'r-1',
        organizationId: 'org-1',
        venueId: 'venue-1',
        eventId: 'event-1',
        guestId: 'guest-1',
        tableId: null,
        status: 'confirmed',
        guestsCount: 2,
        deposit: 0,
        depositCurrency: 'USD',
        notes: '',
        date: '2020-01-01',
        time: '20:00',
        tag: null,
        reservedBy: 'guest',
        createdAt: '2026-11-16T20:00:00.000Z',
        updatedAt: '2026-11-16T20:00:00.000Z',
        createdBy: 'u-1',
        ...overrides,
    };
}

function makeUser(overrides: Partial<AppUser> = {}): AppUser {
    return {
        id: 'u-1',
        organizationId: 'org-1',
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'ada@example.com',
        role: 'staff',
        venueIds: ['venue-1'],
        isActive: true,
        createdAt: '',
        updatedAt: '',
        createdBy: null,
        updatedBy: null,
        ...overrides,
    };
}

function makeEvent(overrides: Partial<Event> = {}): Event {
    return {
        id: 'event-1',
        organizationId: 'org-1',
        venueId: 'venue-1',
        name: 'Friday Night',
        description: '',
        startDate: '2026-11-16T20:00:00.000Z',
        endDate: '2026-11-17T02:00:00.000Z',
        floorMapSnapshotId: null,
        status: 'confirmed',
        createdAt: '',
        updatedAt: '',
        ...overrides,
    };
}

function source(overrides: Partial<AnalyticsSource> = {}): AnalyticsSource {
    return {
        reservations: [],
        events: [],
        users: [],
        guests: [],
        ...overrides,
    };
}

describe('buildAnalyticsViewModel', () => {
    test('given reservations in range, when aggregated, then all statuses count by createdAt and the trend is zero-filled', () => {
        // GIVEN one active user, one event, and four reservations including a cancelled one
        const reservations: Reservation[] = [
            makeReservation({id: 'r-1', createdAt: '2026-11-16T20:00:00.000Z', reservedBy: 'u-1'}),
            makeReservation({id: 'r-2', createdAt: '2026-11-16T21:00:00.000Z', status: 'cancelled', reservedBy: 'u-1'}),
            makeReservation({id: 'r-3', createdAt: '2026-11-18T21:00:00.000Z', reservedBy: 'u-2'}),
            makeReservation({id: 'r-4', createdAt: '2026-11-20T21:00:00.000Z', reservedBy: 'u-1'}),
            makeReservation({id: 'r-5', createdAt: 'not-a-date', reservedBy: 'u-1'}),
        ];

        // WHEN the view model is built
        const model = buildAnalyticsViewModel(
            source({
                reservations,
                events: [makeEvent()],
                users: [makeUser(), makeUser({id: 'u-2', firstName: 'Grace', lastName: 'Hopper', email: 'grace@example.com'})],
            }),
            'venue-1',
            range,
            'all'
        );

        // THEN only in-range reservations count, every day is present, and shares are percentages
        expect(model.summary.totalReservations).toBe(3);
        expect(model.summary.activeTeamMembers).toBe(2);
        expect(model.summary.averagePerDay).toBe(1);
        expect(model.trend.map((point) => point.count)).toEqual([2, 0, 1]);
        expect(model.trend.map((point) => point.date)).toEqual(['2026-11-16', '2026-11-17', '2026-11-18']);
        expect(model.byStaff).toEqual([
            {uid: 'u-1', label: 'Ada Lovelace', count: 2, share: 66.7},
            {uid: 'u-2', label: 'Grace Hopper', count: 1, share: 33.3},
        ]);
        expect(model.byEvent).toEqual([{eventId: 'event-1', label: 'Friday Night', count: 3}]);
    });

    test('given an event filter, when aggregated, then every derived section uses only that event', () => {
        // GIVEN reservations across two events
        const reservations = [
            makeReservation({id: 'r-1', eventId: 'event-1', reservedBy: 'u-1'}),
            makeReservation({id: 'r-2', eventId: 'event-2', reservedBy: 'u-2'}),
        ];
        const events = [makeEvent(), makeEvent({id: 'event-2', name: 'Saturday Night'})];

        // WHEN the event filter is applied
        const model = buildAnalyticsViewModel(
            source({reservations, events, users: [makeUser(), makeUser({id: 'u-2', firstName: 'Grace', lastName: 'Hopper', email: 'grace@example.com'})]}),
            'venue-1',
            range,
            'event-2'
        );

        // THEN totals, charts, and team rows all reflect only event-2
        expect(model.summary.totalReservations).toBe(1);
        expect(model.trend.map((point) => point.count)).toEqual([1, 0, 0]);
        expect(model.byStaff).toEqual([{uid: 'u-2', label: 'Grace Hopper', count: 1, share: 100}]);
        expect(model.byEvent).toEqual([{eventId: 'event-2', label: 'Saturday Night', count: 1}]);
        expect(model.teamRows.map((row) => row.count)).toEqual([1, 0]);
    });

    test('given roster edge cases, when aggregated, then only active venue members count and labels fall back deterministically', () => {
        // GIVEN inactive, other-venue, and incomplete-name users alongside an active venue user
        const users = [
            makeUser({id: 'u-1', firstName: '', lastName: '', email: ''}),
            makeUser({id: 'u-2', isActive: false}),
            makeUser({id: 'u-3', venueIds: ['venue-2']}),
            makeUser({id: 'u-4', venueIds: []}),
        ];

        // WHEN the roster is built
        const model = buildAnalyticsViewModel(source({users}), 'venue-1', range, 'all');

        // THEN only u-1 is active on this venue and its label falls back to the UID
        expect(model.summary.activeTeamMembers).toBe(1);
        expect(model.teamRows).toEqual([
            {uid: 'u-1', label: 'u-1', email: '', count: 0, share: 0},
        ]);
    });

    test('given unknown reserved-by UIDs, when aggregated, then top creator excludes them and staff chart labels them Unknown', () => {
        // GIVEN two unknown reservation owners and one mapped owner with equal counts
        const reservations = [
            makeReservation({id: 'r-1', reservedBy: ''}),
            makeReservation({id: 'r-2', reservedBy: 'ghost'}),
            makeReservation({id: 'r-3', reservedBy: 'u-2'}),
        ];
        const users = [makeUser(), makeUser({id: 'u-2', firstName: 'Grace', lastName: 'Hopper', email: 'grace@example.com'})];

        // WHEN the view model is built
        const model = buildAnalyticsViewModel(source({reservations, users}), 'venue-1', range, 'all');

        // THEN only mapped roster owners are eligible for top creator
        expect(model.summary.topCreator).toEqual({uid: 'u-2', label: 'Grace Hopper', count: 1, share: 33.3});
        expect(model.byStaff.find((row) => row.uid === '')).toEqual({uid: '', label: 'Unknown', count: 1, share: 33.3});
        expect(model.byStaff.find((row) => row.uid === 'ghost')).toEqual({uid: 'ghost', label: 'Unknown', count: 1, share: 33.3});
    });

    test('given tied reservation-owner counts, when aggregated, then label and UID break the tie', () => {
        // GIVEN three mapped owners with the same count
        const reservations = [
            makeReservation({id: 'r-1', reservedBy: 'z-1'}),
            makeReservation({id: 'r-2', reservedBy: 'a-2'}),
            makeReservation({id: 'r-3', reservedBy: 'a-1'}),
        ];
        const users = [
            makeUser({id: 'z-1', firstName: 'Zoe'}),
            makeUser({id: 'a-2', firstName: 'Anna', lastName: 'Z'}),
            makeUser({id: 'a-1', firstName: 'Anna', lastName: 'A'}),
        ];

        // WHEN the view model is built
        const model = buildAnalyticsViewModel(source({reservations, users}), 'venue-1', range, 'all');

        // THEN the alphabetically first label wins, with UID as the final tiebreak
        expect(model.summary.topCreator?.uid).toBe('a-1');
        expect(model.teamRows.map((row) => row.uid)).toEqual(['a-1', 'a-2', 'z-1']);
    });

    test('given no reservations and a zero-day range, when aggregated, then average is null', () => {
        // GIVEN an invalid zero-day range
        // WHEN the view model is built
        const model = buildAnalyticsViewModel(source(), 'venue-1', {start: '2026-11-16', end: '2026-11-16', dayCount: 0}, 'all');

        // THEN no average can be computed
        expect(model.summary.averagePerDay).toBeNull();
        expect(model.hasReservations).toBe(false);
    });

    test('given an empty event id, when aggregated, then the event chart uses its unknown label', () => {
        // GIVEN a reservation with no event association
        const reservations = [makeReservation({id: 'r-1', eventId: ''})];

        // WHEN the view model is built
        const model = buildAnalyticsViewModel(source({reservations}), 'venue-1', range, 'all');

        // THEN the chart remains readable
        expect(model.byEvent).toEqual([{eventId: '', label: 'Unknown event', count: 1}]);
    });

    test('given tied counts and duplicate labels, when aggregated, then charts and roster use deterministic ordering', () => {
        // GIVEN two events with equal counts and two members sharing a label
        const reservations = [
            makeReservation({id: 'r-1', eventId: 'event-1'}),
            makeReservation({id: 'r-2', eventId: 'event-2'}),
        ];
        const events = [makeEvent(), makeEvent({id: 'event-2', name: 'Alpha Event'})];
        const users = [
            makeUser({id: 'z-1', firstName: 'Same', lastName: '', email: 'z@example.com'}),
            makeUser({id: 'a-1', firstName: 'Same', lastName: '', email: 'a@example.com'}),
        ];

        // WHEN the view model is built
        const model = buildAnalyticsViewModel(source({reservations, events, users}), 'venue-1', range, 'all');

        // THEN equal counts fall through to label and UID ordering
        expect(model.byEvent.map((item) => item.label)).toEqual(['Alpha Event', 'Friday Night']);
        expect(model.teamRows.map((row) => row.uid)).toEqual(['a-1', 'z-1']);
    });

    test('given historical reservations for a completed event, when a custom range covers them, then they are aggregated', () => {
        // GIVEN a past "Ladies night" event and reservations created before analytics shipped
        const customRange: AnalyticsDateRange = {start: '2024-05-10', end: '2024-05-12', dayCount: 3};
        const ladiesNight = makeEvent({id: 'ladies-night', name: 'Ladies night', status: 'completed'});
        const otherEvent = makeEvent({id: 'other-event', name: 'Other event'});
        const reservations = [
            makeReservation({id: 'legacy-1', eventId: 'ladies-night', createdAt: '2024-05-10T19:00:00', reservedBy: 'u-1'}),
            makeReservation({
                id: 'legacy-2', eventId: 'ladies-night', createdAt: '2024-05-12T19:00:00',
                reservedBy: 'u-2', status: 'cancelled',
            }),
            makeReservation({id: 'later', eventId: 'ladies-night', createdAt: '2024-06-01T19:00:00', reservedBy: 'u-1'}),
            makeReservation({id: 'other', eventId: 'other-event', createdAt: '2024-05-11T19:00:00', reservedBy: 'u-1'}),
        ];
        const users = [makeUser(), makeUser({id: 'u-2', firstName: 'Grace', lastName: 'Hopper', email: 'grace@example.com'})];

        // WHEN that dropdown-selected event is aggregated over the historical window
        const model = buildAnalyticsViewModel(
            source({reservations, events: [ladiesNight, otherEvent], users}),
            'venue-1',
            customRange,
            'ladies-night'
        );

        // THEN every pre-existing reservation counts (including cancelled), and only in range
        expect(model.summary.totalReservations).toBe(2);
        expect(model.summary.averagePerDay).toBe(0.7);
        expect(model.trend.map((point) => point.count)).toEqual([1, 0, 1]);
        expect(model.byEvent).toEqual([{eventId: 'ladies-night', label: 'Ladies night', count: 2}]);
        expect(model.byStaff).toEqual([
            {uid: 'u-1', label: 'Ada Lovelace', count: 1, share: 50},
            {uid: 'u-2', label: 'Grace Hopper', count: 1, share: 50},
        ]);
        expect(model.summary.topCreator?.uid).toBe('u-1');
        expect(model.teamRows.map((row) => row.count)).toEqual([1, 1]);
    });

    test('given a long range with many reservations, when aggregated, then the zero-filled trend is still exact', () => {
        // GIVEN a 1,050-day custom range and 400 reservations sharing one day
        const start = '2024-01-01';
        const dayCount = 1050;
        const longRange: AnalyticsDateRange = {
            start,
            end: dayjs(start).add(dayCount - 1, 'day').format('YYYY-MM-DD'),
            dayCount,
        };
        const targetDay = dayjs(start).add(500, 'day').format('YYYY-MM-DD');
        const reservations = Array.from({length: 400}, (_unused, index) => makeReservation({
            id: `r-${index}`,
            // Local (no timezone suffix) keeps the key stable in every test timezone.
            createdAt: `${targetDay}T12:00:00`,
        }));

        // WHEN the view model is built
        const model = buildAnalyticsViewModel(source({reservations}), 'venue-1', longRange, 'all');

        // THEN every day is filled once and only the target day carries the count
        expect(model.trend).toHaveLength(dayCount);
        expect(model.trend[500]).toEqual({date: targetDay, label: dayjs(targetDay).format('MMM D'), count: 400});
        expect(model.trend.filter((point) => point.count > 0)).toHaveLength(1);
        expect(model.summary.totalReservations).toBe(400);
    });

    test('given a legacy reservation without reservedBy, when aggregated, then it is counted as Unknown instead of throwing', () => {
        // GIVEN one document that predates the reserved-by field and one mapped document
        const legacyRange: AnalyticsDateRange = {start: '2024-05-10', end: '2024-05-10', dayCount: 1};
        const reservations = [
            makeReservation({id: 'legacy', createdAt: '2024-05-10T19:00:00', reservedBy: undefined as unknown as string}),
            makeReservation({id: 'mapped', createdAt: '2024-05-10T20:00:00', reservedBy: 'u-1'}),
        ];

        // WHEN the view model is built with one roster member for the mapped owner
        const model = buildAnalyticsViewModel(source({reservations, users: [makeUser()]}), 'venue-1', legacyRange, 'all');

        // THEN the legacy row is still counted and bucketed as Unknown, but never tops the roster
        expect(model.summary.totalReservations).toBe(2);
        expect(model.trend).toEqual([{date: '2024-05-10', label: 'May 10', count: 2}]);
        expect(model.byStaff.find((row) => row.uid === '')).toEqual({uid: '', label: 'Unknown', count: 1, share: 50});
        expect(model.summary.topCreator).toEqual({uid: 'u-1', label: 'Ada Lovelace', count: 1, share: 50});
        expect(model.teamRows.map((row) => row.uid)).toEqual(['u-1']);
    });

    test('given a trimmed reserved-by UID, when aggregated, then it joins the matching roster member', () => {
        // GIVEN one reservation whose owner UID is padded with whitespace
        const reservations = [makeReservation({id: 'r-1', reservedBy: ' u-1 '})];

        // WHEN the view model is built with that user on the roster
        const model = buildAnalyticsViewModel(source({reservations, users: [makeUser()]}), 'venue-1', range, 'all');

        // THEN the trimmed UID resolves to the roster member instead of Unknown
        expect(model.byStaff).toEqual([{uid: 'u-1', label: 'Ada Lovelace', count: 1, share: 100}]);
        expect(model.summary.topCreator).toEqual({uid: 'u-1', label: 'Ada Lovelace', count: 1, share: 100});
    });

    test('given empty, whitespace, and non-string reserved-by values, when aggregated, then all stay in the Unknown bucket without ranking', () => {
        // GIVEN four in-range reservations with no resolvable owner
        const reservations = [
            makeReservation({id: 'r-1', reservedBy: ''}),
            makeReservation({id: 'r-2', reservedBy: '   '}),
            makeReservation({id: 'r-3', reservedBy: undefined as unknown as string}),
            makeReservation({id: 'r-4', reservedBy: 42 as unknown as string}),
        ];

        // WHEN the view model is built with one roster member
        const model = buildAnalyticsViewModel(source({reservations, users: [makeUser()]}), 'venue-1', range, 'all');

        // THEN the empty-UID bucket keeps all four in the denominator but never ranks or tops the roster
        expect(model.summary.totalReservations).toBe(4);
        expect(model.byStaff).toEqual([{uid: '', label: 'Unknown', count: 4, share: 100}]);
        expect(model.summary.topCreator).toBeNull();
        expect(model.teamRows).toEqual([
            {uid: 'u-1', label: 'Ada Lovelace', email: 'ada@example.com', count: 0, share: 0},
        ]);
    });

    test('given distinct unresolved reserved-by UIDs, when aggregated, then each stays a separate Unknown row', () => {
        // GIVEN two different non-empty UIDs outside the roster
        const reservations = [
            makeReservation({id: 'r-1', reservedBy: 'ghost-a'}),
            makeReservation({id: 'r-2', reservedBy: 'ghost-b'}),
        ];

        // WHEN the view model is built
        const model = buildAnalyticsViewModel(source({reservations}), 'venue-1', range, 'all');

        // THEN they are not merged into a single Unknown row
        expect(model.byStaff).toEqual([
            {uid: 'ghost-a', label: 'Unknown', count: 1, share: 50},
            {uid: 'ghost-b', label: 'Unknown', count: 1, share: 50},
        ]);
    });

    test('given a booking created by one user but reserved by another, when aggregated, then only the reserved-by user is credited', () => {
        // GIVEN user 1 is logged in and creates a reservation that belongs to user 2 via Reserved by
        const reservations = [makeReservation({id: 'r-1', createdBy: 'u-1', reservedBy: 'u-2'})];
        const users = [makeUser(), makeUser({id: 'u-2', firstName: 'Grace', lastName: 'Hopper', email: 'grace@example.com'})];

        // WHEN the view model is built
        const model = buildAnalyticsViewModel(source({reservations, users}), 'venue-1', range, 'all');

        // THEN Users, team rows, and Top Creator all credit u-2, while the creator u-1 gets zero
        expect(model.byStaff).toEqual([{uid: 'u-2', label: 'Grace Hopper', count: 1, share: 100}]);
        expect(model.teamRows).toEqual([
            {uid: 'u-2', label: 'Grace Hopper', email: 'grace@example.com', count: 1, share: 100},
            {uid: 'u-1', label: 'Ada Lovelace', email: 'ada@example.com', count: 0, share: 0},
        ]);
        expect(model.summary.topCreator).toEqual({uid: 'u-2', label: 'Grace Hopper', count: 1, share: 100});
    });
});
