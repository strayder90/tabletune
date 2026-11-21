import {describe, expect, test} from 'vitest';

import {buildGuestAnalytics} from '@modules/analytics/utils/analyticsGuestAggregations';
import {buildAnalyticsViewModel} from '@modules/analytics/utils/analyticsAggregations';
import type {AnalyticsDateRange, AnalyticsSource} from '@modules/analytics/types';
import type {AppUser, Event, GuestProfile, GuestTag, Reservation} from '@/types/firestore';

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

function makeGuest(overrides: Partial<GuestProfile> = {}): GuestProfile {
    return {
        id: 'guest-1',
        organizationId: 'org-1',
        firstName: 'Ada',
        lastName: 'Lovelace',
        phone: '',
        email: 'ada@example.com',
        notes: '',
        tags: ['VIP'],
        createdAt: '',
        updatedAt: '',
        ...overrides,
    };
}

/** Simulates a legacy Firestore document written before the `tags` field existed. */
function makeGuestWithoutTags(overrides: Partial<GuestProfile> = {}): GuestProfile {

    const legacyGuest: Partial<GuestProfile> = makeGuest(overrides);

    delete legacyGuest.tags;

    return legacyGuest as GuestProfile;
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

describe('buildGuestAnalytics', () => {
    test('given resolved and unresolved guests, when aggregated, then unknown guests are excluded from ranking but stay in the denominator', () => {
        // GIVEN two resolved reservations and one with a guest ID outside the org roster
        const reservations = [
            makeReservation({id: 'r-1', guestId: 'guest-1'}),
            makeReservation({id: 'r-2', guestId: 'guest-1'}),
            makeReservation({id: 'r-3', guestId: 'ghost'}),
        ];
        const guests = [makeGuest()];

        // WHEN the guest analytics are built
        const result = buildGuestAnalytics(reservations, guests);

        // THEN only the resolved guest is ranked, but all three reservations set the share denominator
        expect(result.topGuests).toEqual([
            {guestId: 'guest-1', label: 'Ada Lovelace', count: 2, share: 66.7},
        ]);
        expect(result.guestTagMix).toEqual([
            {tag: 'VIP', label: 'VIP', count: 2, share: 66.7},
            {tag: 'Untagged', label: 'Untagged', count: 1, share: 33.3},
        ]);
        expect(result.guestFrequency).toEqual([
            {key: 'repeat', label: 'Repeat', count: 1, share: 100},
            {key: 'oneTime', label: 'One-time', count: 0, share: 0},
        ]);
    });

    test('given duplicate stored tags, when aggregated, then each reservation counts once per distinct tag and never as Untagged', () => {
        // GIVEN a guest with a duplicated tag, an untagged guest, and an unresolved guest
        const reservations = [
            makeReservation({id: 'r-1', guestId: 'guest-1'}),
            makeReservation({id: 'r-2', guestId: 'guest-1'}),
            makeReservation({id: 'r-3', guestId: 'guest-2'}),
            makeReservation({id: 'r-4', guestId: 'ghost'}),
        ];
        const guests = [
            makeGuest({tags: ['VIP', 'VIP', 'Regular']}),
            makeGuest({id: 'guest-2', firstName: '', lastName: '', email: '', tags: []}),
        ];

        // WHEN the tag mix is built
        const result = buildGuestAnalytics(reservations, guests);

        // THEN duplicate tags are deduped per profile and tag shares may exceed 100%
        expect(result.guestTagMix).toEqual([
            {tag: 'Regular', label: 'Regular', count: 2, share: 50},
            {tag: 'Untagged', label: 'Untagged', count: 2, share: 50},
            {tag: 'VIP', label: 'VIP', count: 2, share: 50},
        ]);
        expect(result.topGuests.map((datum) => datum.label)).toEqual(['Ada Lovelace', 'guest-2']);
    });

    test('given a resolved guest with missing name or email, when aggregated, then the label falls back deterministically', () => {
        // GIVEN one guest with no name, one with neither name nor email, and one fully named
        const reservations = [
            makeReservation({id: 'r-1', guestId: 'guest-1'}),
            makeReservation({id: 'r-2', guestId: 'guest-2'}),
            makeReservation({id: 'r-3', guestId: 'guest-3'}),
        ];
        const guests = [
            makeGuest({id: 'guest-1', firstName: '', lastName: '', email: 'email@example.com'}),
            makeGuest({id: 'guest-2', firstName: '', lastName: '', email: ''}),
            makeGuest({id: 'guest-3', firstName: 'Grace', lastName: 'Hopper', email: 'grace@example.com'}),
        ];

        // WHEN the top guests are built
        const result = buildGuestAnalytics(reservations, guests);

        // THEN email, then id, then the full name are used as label fallbacks
        expect(result.topGuests).toHaveLength(3);
        expect(result.topGuests.map((datum) => datum.label)).toEqual(expect.arrayContaining([
            'email@example.com',
            'guest-2',
            'Grace Hopper',
        ]));
    });

    test('given more than eight guests, when aggregated, then only the top eight are returned by count', () => {
        // GIVEN ten guests, one with three reservations and nine with one each
        const guests = Array.from({length: 10}, (_unused, index) => makeGuest({
            id: `g-${String(index + 1).padStart(2, '0')}`,
            firstName: 'Guest',
            lastName: String.fromCharCode(65 + index),
        }));
        const reservations = [
            makeReservation({id: 'top-1', guestId: 'g-01'}),
            makeReservation({id: 'top-2', guestId: 'g-01'}),
            makeReservation({id: 'top-3', guestId: 'g-01'}),
            ...Array.from({length: 9}, (_unused, index) => makeReservation({
                id: `other-${index}`,
                guestId: `g-${String(index + 2).padStart(2, '0')}`,
            })),
        ];

        // WHEN the guest analytics are built
        const result = buildGuestAnalytics(reservations, guests);

        // THEN the highest count leads and the remaining seven are the alphabetically first singles
        expect(result.topGuests.map((datum) => datum.guestId)).toEqual([
            'g-01', 'g-02', 'g-03', 'g-04', 'g-05', 'g-06', 'g-07', 'g-08',
        ]);
        expect(result.topGuests[0]).toEqual({guestId: 'g-01', label: 'Guest A', count: 3, share: 25});
    });

    test('given tied counts with duplicate labels, when aggregated, then label and guest ID break the tie', () => {
        // GIVEN three guests on one reservation each, two sharing a label
        const reservations = [
            makeReservation({id: 'r-1', guestId: 'z-1'}),
            makeReservation({id: 'r-2', guestId: 'z-2'}),
            makeReservation({id: 'r-3', guestId: 'a-1'}),
        ];
        const guests = [
            makeGuest({id: 'z-1', firstName: 'Zed', lastName: ''}),
            makeGuest({id: 'z-2', firstName: 'Alpha', lastName: 'Same'}),
            makeGuest({id: 'a-1', firstName: 'Alpha', lastName: 'Same'}),
        ];

        // WHEN the guest analytics are built
        const result = buildGuestAnalytics(reservations, guests);

        // THEN label ascending wins first, with guest ID as the final tiebreak
        expect(result.topGuests.map((datum) => datum.guestId)).toEqual(['a-1', 'z-2', 'z-1']);
        expect(result.topGuests.map((datum) => datum.share)).toEqual([33.3, 33.3, 33.3]);
    });

    test('given an empty org roster and active reservations, when aggregated, then every section degrades without dividing by zero', () => {
        // GIVEN reservations with guest IDs but no loaded profiles
        const reservations = [
            makeReservation({id: 'r-1', guestId: 'guest-1'}),
            makeReservation({id: 'r-2', guestId: 'guest-2'}),
        ];

        // WHEN the guest analytics are built
        const result = buildGuestAnalytics(reservations, []);

        // THEN all reservations are Untagged and no guest is ranked or classified
        expect(result.topGuests).toEqual([]);
        expect(result.guestTagMix).toEqual([
            {tag: 'Untagged', label: 'Untagged', count: 2, share: 100},
        ]);
        expect(result.guestFrequency).toEqual([]);
    });

    test('given no reservations, when aggregated, then all three series are empty', () => {
        // GIVEN a loaded roster with no filtered reservations
        // WHEN the guest analytics are built
        const result = buildGuestAnalytics([], [makeGuest()]);

        // THEN nothing is rendered and no denominator is evaluated
        expect(result).toEqual({topGuests: [], guestTagMix: [], guestFrequency: []});
    });

    test('given a single reservation, when aggregated, then one guest is One-time and nobody is Repeat', () => {
        // GIVEN one resolved reservation
        // WHEN the guest analytics are built
        const result = buildGuestAnalytics([makeReservation()], [makeGuest()]);

        // THEN both buckets are emitted in fixed order with distinct-guest shares
        expect(result.guestFrequency).toEqual([
            {key: 'repeat', label: 'Repeat', count: 0, share: 0},
            {key: 'oneTime', label: 'One-time', count: 1, share: 100},
        ]);
    });

    test('given one repeat and two one-time guests, when aggregated, then each bucket share uses the classified-guest denominator', () => {
        // GIVEN four reservations belonging to three resolvable guests
        const reservations = [
            makeReservation({id: 'r-1', guestId: 'guest-1'}),
            makeReservation({id: 'r-2', guestId: 'guest-1'}),
            makeReservation({id: 'r-3', guestId: 'guest-2'}),
            makeReservation({id: 'r-4', guestId: 'guest-3'}),
        ];
        const guests = [
            makeGuest(),
            makeGuest({id: 'guest-2', firstName: 'Grace', lastName: 'Hopper', email: 'grace@example.com'}),
            makeGuest({id: 'guest-3', firstName: 'Marie', lastName: 'Curie', email: 'marie@example.com'}),
        ];

        // WHEN the guest analytics are built
        const result = buildGuestAnalytics(reservations, guests);

        // THEN bucket counts are distinct guests (1/3 → 33.3%, 2/3 → 66.7%), not reservations
        expect(result.guestFrequency).toEqual([
            {key: 'repeat', label: 'Repeat', count: 1, share: 33.3},
            {key: 'oneTime', label: 'One-time', count: 2, share: 66.7},
        ]);
        expect(result.topGuests.map((datum) => datum.share)).toEqual([50, 25, 25]);
    });

    test('given malformed guest ID values, when aggregated, then every value is guarded and bucketed as Untagged', () => {
        // GIVEN missing, numeric, and whitespace-only guest IDs on legacy documents
        const reservations = [
            makeReservation({id: 'r-1', guestId: undefined as unknown as string}),
            makeReservation({id: 'r-2', guestId: 42 as unknown as string}),
            makeReservation({id: 'r-3', guestId: '   '}),
            makeReservation({id: 'r-4', guestId: ' guest-1 '}),
        ];

        // WHEN the guest analytics are built
        const result = buildGuestAnalytics(reservations, [makeGuest()]);

        // THEN only the trimmed non-empty ID resolves and nothing throws
        expect(result.topGuests).toEqual([
            {guestId: 'guest-1', label: 'Ada Lovelace', count: 1, share: 25},
        ]);
        expect(result.guestTagMix).toEqual([
            {tag: 'Untagged', label: 'Untagged', count: 3, share: 75},
            {tag: 'VIP', label: 'VIP', count: 1, share: 25},
        ]);
        expect(result.guestFrequency).toEqual([
            {key: 'repeat', label: 'Repeat', count: 0, share: 0},
            {key: 'oneTime', label: 'One-time', count: 1, share: 100},
        ]);
    });

    test('given duplicate and empty profile IDs in the roster, when aggregated, then the first profile wins and empty IDs never resolve', () => {
        // GIVEN two profiles sharing an ID plus a malformed empty-ID profile
        const reservations = [makeReservation({id: 'r-1', guestId: 'guest-1'})];
        const guests = [
            makeGuest({firstName: 'First', lastName: 'Profile'}),
            makeGuest({firstName: 'Second', lastName: 'Profile'}),
            makeGuest({id: '', firstName: 'Empty', lastName: 'Id'}),
        ];

        // WHEN the guest analytics are built
        const result = buildGuestAnalytics(reservations, guests);

        // THEN the first profile for an ID is kept and no empty-ID guest is ranked
        expect(result.topGuests).toEqual([
            {guestId: 'guest-1', label: 'First Profile', count: 1, share: 100},
        ]);
        expect(result.guestTagMix).toEqual([
            {tag: 'VIP', label: 'VIP', count: 1, share: 100},
        ]);
    });

    test('given a full org roster and only venue-scoped reservations, when aggregated, then guests without venue bookings are absent', () => {
        // GIVEN three org guests but reservations from only one venue's filtered set
        const reservations = [
            makeReservation({id: 'r-1', venueId: 'venue-1', guestId: 'guest-1'}),
            makeReservation({id: 'r-2', venueId: 'venue-1', guestId: 'guest-1'}),
        ];
        const guests = [
            makeGuest(),
            makeGuest({id: 'guest-2', firstName: 'Grace', lastName: 'Hopper', email: 'grace@example.com'}),
            makeGuest({id: 'guest-3', firstName: 'Marie', lastName: 'Curie', email: 'marie@example.com'}),
        ];

        // WHEN the caller passes just the already-filtered reservations
        const result = buildGuestAnalytics(reservations, guests);

        // THEN the org-wide roster does not manufacture counts for the other guests
        expect(result.topGuests.map((datum) => datum.guestId)).toEqual(['guest-1']);
        expect(result.guestFrequency).toEqual([
            {key: 'repeat', label: 'Repeat', count: 1, share: 100},
            {key: 'oneTime', label: 'One-time', count: 0, share: 0},
        ]);
        expect(result.guestTagMix).toEqual([
            {tag: 'VIP', label: 'VIP', count: 2, share: 100},
        ]);
    });

    test('given a legacy guest profile with no tags field, when aggregated, then the reservation is Untagged without throwing', () => {
        // GIVEN two reservations for a profile written before the tags field existed
        const reservations = [
            makeReservation({id: 'r-1', guestId: 'guest-1'}),
            makeReservation({id: 'r-2', guestId: 'guest-1'}),
        ];
        const guests = [makeGuestWithoutTags()];

        // WHEN the guest analytics are built
        const result = buildGuestAnalytics(reservations, guests);

        // THEN both reservations are Untagged and the total, ranking and trend are unchanged
        expect(result.guestTagMix).toEqual([
            {tag: 'Untagged', label: 'Untagged', count: 2, share: 100},
        ]);
        expect(result.topGuests).toEqual([
            {guestId: 'guest-1', label: 'Ada Lovelace', count: 2, share: 100},
        ]);
        expect(result.guestFrequency).toEqual([
            {key: 'repeat', label: 'Repeat', count: 1, share: 100},
            {key: 'oneTime', label: 'One-time', count: 0, share: 0},
        ]);
    });

    test('given legacy guests missing name fields, when aggregated, then labels fall back to email then id instead of "undefined undefined"', () => {
        // GIVEN two legacy profiles with no firstName/lastName and no tags: one with an email, one without
        const reservations = [
            makeReservation({id: 'r-1', guestId: 'guest-1'}),
            makeReservation({id: 'r-2', guestId: 'guest-2'}),
        ];
        const guests = [
            makeGuestWithoutTags({
                firstName: undefined as unknown as string,
                lastName: undefined as unknown as string,
                email: 'legacy@example.com',
            }),
            makeGuestWithoutTags({
                id: 'guest-2',
                firstName: undefined as unknown as string,
                lastName: undefined as unknown as string,
                email: '',
            }),
        ];

        // WHEN the guest analytics are built
        const result = buildGuestAnalytics(reservations, guests);

        // THEN email and id are used and no literal "undefined" text leaks into a label
        expect(result.topGuests).toEqual([
            {guestId: 'guest-2', label: 'guest-2', count: 1, share: 50},
            {guestId: 'guest-1', label: 'legacy@example.com', count: 1, share: 50},
        ]);
        expect(result.topGuests.every((datum) => !datum.label.includes('undefined'))).toBe(true);
    });

    test('given a legacy guest whose tags value is not an array, when aggregated, then the value is ignored without throwing', () => {
        // GIVEN a reservation for a profile whose tags field is a scalar string
        const reservations = [makeReservation({id: 'r-1', guestId: 'guest-1'})];
        const guests = [makeGuest({tags: 'VIP' as unknown as GuestTag[]})];

        // WHEN the guest analytics are built
        const result = buildGuestAnalytics(reservations, guests);

        // THEN the malformed tags are treated as no tags and nothing throws
        expect(result.guestTagMix).toEqual([
            {tag: 'Untagged', label: 'Untagged', count: 1, share: 100},
        ]);
        expect(result.topGuests).toEqual([
            {guestId: 'guest-1', label: 'Ada Lovelace', count: 1, share: 100},
        ]);
    });
});

describe('buildGuestAnalytics via buildAnalyticsViewModel', () => {
    test('given a date and event filter, when the view model is built, then guest charts use the same already-filtered set including cancelled reservations', () => {
        // GIVEN reservations inside and outside the window and event, one cancelled inside
        const reservations = [
            makeReservation({id: 'r-1', guestId: 'guest-1', eventId: 'event-1', status: 'confirmed'}),
            makeReservation({id: 'r-2', guestId: 'guest-1', eventId: 'event-1', status: 'cancelled'}),
            makeReservation({id: 'r-3', guestId: 'guest-2', eventId: 'event-2'}),
            makeReservation({id: 'r-4', guestId: 'guest-2', eventId: 'event-1', createdAt: '2026-11-25T20:00:00.000Z'}),
        ];
        const guests = [
            makeGuest(),
            makeGuest({id: 'guest-2', firstName: 'Grace', lastName: 'Hopper', email: 'grace@example.com'}),
        ];

        // WHEN only event-1 inside the range is aggregated
        const model = buildAnalyticsViewModel(
            source({reservations, guests, events: [makeEvent(), makeEvent({id: 'event-2', name: 'Saturday'})]}),
            'venue-1',
            range,
            'event-1'
        );

        // THEN the cancelled booking counts and neither out-of-event nor out-of-range guests leak in
        expect(model.summary.totalReservations).toBe(2);
        expect(model.topGuests).toEqual([
            {guestId: 'guest-1', label: 'Ada Lovelace', count: 2, share: 100},
        ]);
        expect(model.guestTagMix).toEqual([
            {tag: 'VIP', label: 'VIP', count: 2, share: 100},
        ]);
        expect(model.guestFrequency).toEqual([
            {key: 'repeat', label: 'Repeat', count: 1, share: 100},
            {key: 'oneTime', label: 'One-time', count: 0, share: 0},
        ]);
    });

    test('given an unknown creator and an unresolved guest, when the view model is built, then the two unknown labels stay distinct', () => {
        // GIVEN one reservation with no creator but a known guest, and one with a known creator but no guest profile
        const reservations = [
            makeReservation({id: 'r-1', createdBy: '', guestId: 'guest-1'}),
            makeReservation({id: 'r-2', createdBy: 'u-1', guestId: 'ghost'}),
        ];

        // WHEN the view model is built with only the creator on the staff roster
        const model = buildAnalyticsViewModel(
            source({reservations, users: [makeUser()], guests: [makeGuest()]}),
            'venue-1',
            range,
            'all'
        );

        // THEN "Unknown" remains a staff-chart label and "Unknown guest" never enters the guest charts
        expect(model.byStaff.find((datum) => datum.uid === '')?.label).toBe('Unknown');
        expect(model.topGuests).toEqual([
            {guestId: 'guest-1', label: 'Ada Lovelace', count: 1, share: 50},
        ]);
        expect(model.guestTagMix).toEqual([
            {tag: 'Untagged', label: 'Untagged', count: 1, share: 50},
            {tag: 'VIP', label: 'VIP', count: 1, share: 50},
        ]);
        expect(model.guestFrequency).toEqual([
            {key: 'repeat', label: 'Repeat', count: 0, share: 0},
            {key: 'oneTime', label: 'One-time', count: 1, share: 100},
        ]);
    });
});
