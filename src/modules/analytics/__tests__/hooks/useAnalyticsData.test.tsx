import {renderHook} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {useAnalyticsData} from '@modules/analytics/hooks/useAnalyticsData';
import type {AnalyticsDateRange, AnalyticsFilters, AnalyticsVenueScope} from '@modules/analytics/types';
import type {ActiveVenue} from '@/hooks/useActiveVenue';
import type {AppUser, Event, GuestProfile, Reservation} from '@/types/firestore';

const hooks = vi.hoisted(() => ({
    useActiveVenue: vi.fn(),
    useReservationsByVenue: vi.fn(),
    useEventsByVenue: vi.fn(),
    useUsersByOrganization: vi.fn(),
    useBookingGuests: vi.fn(),
}));

vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: hooks.useActiveVenue}));
vi.mock('@/hooks/reservations.hooks', () => ({useReservationsByVenue: hooks.useReservationsByVenue}));
vi.mock('@/hooks/events.hooks', () => ({useEventsByVenue: hooks.useEventsByVenue}));
vi.mock('@/hooks/users.hooks', () => ({useUsersByOrganization: hooks.useUsersByOrganization}));
vi.mock('@/hooks/guests.hooks', () => ({useBookingGuests: hooks.useBookingGuests}));

const filters: AnalyticsFilters = {
    venueId: 'venue-1',
    preset: 'thisWeek',
    eventId: 'all',
    customStart: '',
    customEnd: '',
};

const scope: AnalyticsVenueScope = {
    id: 'venue-1',
    name: 'Main Room',
    organizationId: 'org-1',
    ownerId: 'owner-77',
};

const range: AnalyticsDateRange = {start: '2026-11-16', end: '2026-11-18', dayCount: 3};

function venue(overrides: Partial<ActiveVenue> = {}): ActiveVenue {
    return {
        id: 'venue-1',
        name: 'Main Room',
        organizationId: 'org-1',
        isLoading: false,
        venuesError: false,
        venuesResolved: true,
        refetchVenues: vi.fn(),
        venues: [{id: 'venue-1', name: 'Main Room', organizationId: 'org-1', ownerId: 'org-1'}],
        ...overrides,
    };
}

function reservation(overrides: Partial<Reservation> = {}): Reservation {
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

function user(overrides: Partial<AppUser> = {}): AppUser {
    return {
        id: 'u-1',
        organizationId: 'org-1',
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'ada@example.com',
        phoneNumber: null,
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

function event(overrides: Partial<Event> = {}): Event {
    return {
        id: 'event-1',
        organizationId: 'org-1',
        venueId: 'venue-1',
        name: 'Friday Night',
        description: '',
        startDate: '2026-11-16T20:00:00.000Z',
        endDate: '2026-11-17T02:00:00.000Z',
        floorMapSnapshotId: null,
        status: 'draft',
        createdAt: '',
        updatedAt: '',
        ...overrides,
    };
}

function guest(overrides: Partial<GuestProfile> = {}): GuestProfile {
    return {
        id: 'guest-1',
        organizationId: 'org-1',
        firstName: 'Grace',
        lastName: 'Hopper',
        phoneNumber: '',
        email: 'grace@example.com',
        notes: '',
        tags: ['VIP'],
        createdAt: '',
        updatedAt: '',
        ...overrides,
    };
}

function queryResult<T>(data: T, overrides: Record<string, unknown> = {}) {
    return {
        data,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
        ...overrides,
    };
}

describe('useAnalyticsData', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        hooks.useActiveVenue.mockReturnValue(venue());
        hooks.useReservationsByVenue.mockReturnValue(queryResult([reservation()]));
        hooks.useEventsByVenue.mockReturnValue(queryResult([event(), event({id: 'event-2', name: 'Saturday', status: 'cancelled'})]));
        hooks.useUsersByOrganization.mockReturnValue(queryResult([user()]));
        hooks.useBookingGuests.mockReturnValue(queryResult([guest()]));
    });

    test('given a resolved tenant, when data loads, then a view model and every event option are produced', () => {
        // GIVEN a resolved active venue and successful existing-hook reads
        // WHEN the analytics data hook renders
        const {result} = renderHook(() => useAnalyticsData(filters, range, scope));

        // THEN the service-boundary hooks receive the safe tenant pair
        expect(hooks.useReservationsByVenue).toHaveBeenCalledWith('venue-1', 'org-1', range);
        expect(hooks.useEventsByVenue).toHaveBeenCalledWith('venue-1', 'org-1');
        expect(hooks.useUsersByOrganization).toHaveBeenCalledWith('org-1');
        expect(hooks.useBookingGuests).toHaveBeenLastCalledWith('org-1', [expect.objectContaining({guestId: 'guest-1'})]);

        // THEN a model is built and event options include all venue events, regardless of status
        expect(result.current.venueName).toBe('Main Room');
        expect(result.current.isLoading).toBe(false);
        expect(result.current.isError).toBe(false);
        expect(result.current.viewModel?.summary.totalReservations).toBe(1);
        expect(result.current.viewModel?.topGuests).toEqual([
            {guestId: 'guest-1', label: 'Grace Hopper', count: 1, share: 100},
        ]);
        expect(result.current.viewModel?.guestFrequency).toEqual([
            {key: 'repeat', label: 'Repeat', count: 0, share: 0},
            {key: 'oneTime', label: 'One-time', count: 1, share: 100},
        ]);
        expect(result.current.eventOptions).toEqual([
            {id: 'event-1', name: 'Friday Night'},
            {id: 'event-2', name: 'Saturday'},
        ]);
    });

    test('given a past completed event, when data loads, then it is still offered as a filter option', () => {
        // GIVEN a completed event created before analytics shipped
        hooks.useEventsByVenue.mockReturnValue(queryResult([
            event({id: 'ladies-night', name: 'Ladies night', status: 'completed'}),
        ]));

        // WHEN the hook renders
        const {result} = renderHook(() => useAnalyticsData(filters, range, scope));

        // THEN historical events remain selectable in the dropdown
        expect(result.current.eventOptions).toEqual([{id: 'ladies-night', name: 'Ladies night'}]);
    });

    test('given an invalid range, when the hook renders, then all queries are disabled', () => {
        // GIVEN no resolvable date range
        // WHEN the hook renders
        const {result} = renderHook(() => useAnalyticsData(filters, null, scope));

        // THEN every query is passed null inputs and no model is computed
        expect(hooks.useReservationsByVenue).toHaveBeenCalledWith(null, null, null);
        expect(hooks.useEventsByVenue).toHaveBeenCalledWith(null, null);
        expect(hooks.useUsersByOrganization).toHaveBeenCalledWith(null);
        expect(hooks.useBookingGuests).toHaveBeenCalledWith(null, undefined);
        expect(result.current.viewModel).toBeNull();
    });

    test('given no selected venue scope, when venue resolution settles, then tenantUnresolved is true', () => {
        // GIVEN a settled venue list with no usable selected scope
        hooks.useActiveVenue.mockReturnValue(venue());

        // WHEN the hook renders without a selected venue
        const {result} = renderHook(() => useAnalyticsData(filters, range, null));

        // THEN the page can show its unresolved-tenant state
        expect(result.current.tenantUnresolved).toBe(true);
        expect(result.current.viewModel).toBeNull();
        expect(hooks.useReservationsByVenue).toHaveBeenCalledWith(null, null, expect.anything());
    });

    test('given a scope different from the active venue, when data loads, then every read and mapper input uses the scope', () => {
        // GIVEN an active venue that differs from the page-local selected scope
        hooks.useActiveVenue.mockReturnValue(venue({
            id: 'venue-active',
            name: 'Active Room',
            organizationId: 'org-active',
        }));
        const selectedScope: AnalyticsVenueScope = {
            id: 'venue-2',
            name: 'Rooftop',
            organizationId: 'org-2',
            ownerId: 'owner-2',
        };
        hooks.useEventsByVenue.mockReturnValue(queryResult([
            event({id: 'event-2', name: 'Saturday', venueId: 'venue-2', organizationId: 'org-2'}),
        ]));
        hooks.useUsersByOrganization.mockReturnValue(queryResult([
            user({id: 'u-2', venueIds: ['venue-2'], organizationId: 'org-2'}),
            user({id: 'owner-2', firstName: 'Vera', lastName: 'Owner', email: 'vera@example.com',
                role: 'venue_owner', venueIds: [], organizationId: 'org-2'}),
        ]));

        // WHEN the analytics hook composes the reads
        const {result} = renderHook(() => useAnalyticsData(filters, range, selectedScope));

        // THEN all four payload reads are scoped to the selected venue, not the active one
        expect(hooks.useReservationsByVenue).toHaveBeenCalledWith('venue-2', 'org-2', range);
        expect(hooks.useEventsByVenue).toHaveBeenCalledWith('venue-2', 'org-2');
        expect(hooks.useUsersByOrganization).toHaveBeenCalledWith('org-2');
        expect(hooks.useBookingGuests).toHaveBeenLastCalledWith('org-2', expect.any(Array));

        // THEN the venue name, event options and roster owner come from that same scope
        expect(result.current.venueName).toBe('Rooftop');
        expect(result.current.eventOptions).toEqual([{id: 'event-2', name: 'Saturday'}]);
        expect(result.current.viewModel?.byStaff.map((row) => row.uid)).toEqual(['guest', 'u-2', 'owner-2']);
        expect(result.current.viewModel?.teamRows.map((row) => row.uid)).toEqual(['u-2', 'owner-2']);
    });

    test('given a failed query, when retry runs, then every failed read is re-run', () => {
        // GIVEN one failed data query
        const venueRefetch = vi.fn();
        const reservationsRefetch = vi.fn();
        const eventsRefetch = vi.fn();
        const usersRefetch = vi.fn();
        const guestsRefetch = vi.fn();
        const error = new Error('denied');
        const guestsRefetchError = new Error('guests denied');
        hooks.useActiveVenue.mockReturnValue(venue({refetchVenues: venueRefetch}));
        hooks.useReservationsByVenue.mockReturnValue(queryResult([], {isError: true, error, refetch: reservationsRefetch}));
        hooks.useEventsByVenue.mockReturnValue(queryResult([], {refetch: eventsRefetch}));
        hooks.useUsersByOrganization.mockReturnValue(queryResult([], {refetch: usersRefetch}));
        hooks.useBookingGuests.mockReturnValue(queryResult([], {
            isError: true,
            error: guestsRefetchError,
            refetch: guestsRefetch,
        }));

        // WHEN the hook renders and retry is invoked
        const {result} = renderHook(() => useAnalyticsData(filters, range, scope));
        result.current.retry();

        // THEN failure is surfaced and every read is retried
        expect(result.current.isError).toBe(true);
        expect(result.current.error).toBe(error);
        expect(venueRefetch).toHaveBeenCalledTimes(1);
        expect(reservationsRefetch).toHaveBeenCalledTimes(1);
        expect(eventsRefetch).toHaveBeenCalledTimes(1);
        expect(usersRefetch).toHaveBeenCalledTimes(1);
        expect(guestsRefetch).toHaveBeenCalledTimes(1);
        expect(result.current.viewModel).toBeNull();
    });

    test('given in-flight reads, when the hook renders, then isLoading is true', () => {
        // GIVEN pending queries
        hooks.useReservationsByVenue.mockReturnValue(queryResult(undefined, {isLoading: true}));

        // WHEN the hook renders
        const {result} = renderHook(() => useAnalyticsData(filters, range, scope));

        // THEN the page can show its loader
        expect(result.current.isLoading).toBe(true);
    });

    test('given settled queries with undefined payloads, when the hook renders, then empty collections are aggregated', () => {
        // GIVEN settled reads that have not produced payloads yet
        hooks.useReservationsByVenue.mockReturnValue(queryResult(undefined));
        hooks.useEventsByVenue.mockReturnValue(queryResult(undefined));
        hooks.useUsersByOrganization.mockReturnValue(queryResult(undefined));

        // WHEN the hook renders
        const {result} = renderHook(() => useAnalyticsData(filters, range, scope));

        // THEN it degrades to an empty model without crashing
        expect(result.current.eventOptions).toEqual([]);
        expect(result.current.viewModel?.summary.totalReservations).toBe(0);
        expect(result.current.viewModel?.hasReservations).toBe(false);
    });

    test('given an in-flight guest read, when the hook renders, then the whole report stays in loading', () => {
        // GIVEN only the guest query is still loading
        hooks.useBookingGuests.mockReturnValue(queryResult(undefined, {isLoading: true}));

        // WHEN the hook renders
        const {result} = renderHook(() => useAnalyticsData(filters, range, scope));

        // THEN no partial report is exposed
        expect(result.current.isLoading).toBe(true);
        expect(result.current.viewModel).toBeNull();
    });

    test('given a failed guest read, when the hook renders, then the guest error is surfaced', () => {
        // GIVEN every other query succeeded but the org guest roster failed
        const guestError = new Error('guest roster denied');
        hooks.useBookingGuests.mockReturnValue(queryResult(undefined, {isError: true, error: guestError}));

        // WHEN the hook renders
        const {result} = renderHook(() => useAnalyticsData(filters, range, scope));

        // THEN the page can show its retryable error state
        expect(result.current.isError).toBe(true);
        expect(result.current.error).toBe(guestError);
        expect(result.current.viewModel).toBeNull();
    });

    test('given a settled empty guest roster, when the hook renders, then guest sections degrade safely', () => {
        // GIVEN reservations with guest IDs but no org roster payload
        hooks.useBookingGuests.mockReturnValue(queryResult(undefined));

        // WHEN the hook renders
        const {result} = renderHook(() => useAnalyticsData(filters, range, scope));

        // THEN no guest is ranked, while how often they came needs no profile
        expect(result.current.viewModel?.topGuests).toEqual([]);
        expect(result.current.viewModel?.guestFrequency.map(({key, count}) => [key, count])).toEqual([['repeat', 0], ['oneTime', 1]]);
    });

    test('given a venue owner outside venueIds, when data loads, then the owner reaches the staff chart and team rows', () => {
        // GIVEN an active owner with no venue assignment and a reservation by an unknown UID
        hooks.useActiveVenue.mockReturnValue({...venue(), ownerId: 'owner-77'});
        hooks.useReservationsByVenue.mockReturnValue(queryResult([reservation({reservedBy: 'ghost'})]));
        hooks.useUsersByOrganization.mockReturnValue(queryResult([
            user(),
            user({id: 'owner-77', firstName: 'Vera', lastName: 'Owner', email: 'vera@example.com', role: 'venue_owner', venueIds: []}),
        ]));

        // WHEN the analytics hook composes the reads
        const {result} = renderHook(() => useAnalyticsData(filters, range, scope));

        // THEN the owner row is present at zero and the non-roster owner stays Unknown
        expect(result.current.viewModel?.byStaff).toEqual([
            {uid: 'ghost', label: 'Unknown', count: 1, share: 100},
            {uid: 'u-1', label: 'Ada Lovelace', count: 0, share: 0},
            {uid: 'owner-77', label: 'Vera Owner', count: 0, share: 0},
        ]);
        expect(result.current.viewModel?.teamRows.map((row) => row.uid)).toEqual(['u-1', 'owner-77']);
        expect(result.current.viewModel?.summary.activeTeamMembers).toBe(2);
    });
});
