import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {renderHook, waitFor} from '@testing-library/react';
import {eventTimes, noonToday, openEveryDay} from '@/testing/eventTimes';
import type {Event, FloorMap, GuestProfile, Reservation, Table, TableStatus} from '@/types/firestore';
import {useDashboardOverview} from '@modules/dashboard/hooks/useDashboardOverview';

const mockUseActiveVenue = vi.hoisted(() => vi.fn());
const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockDayToDayHolds = vi.hoisted(() => [{id: 'dinner'}]);
const mockDayToDay = vi.hoisted((): {state: {isLoading?: boolean; isError?: boolean; refetch?: () => void}} => ({state: {}}));
const mockUseCurrentEvents = vi.hoisted(() => vi.fn());
const mockUseFloorMap = vi.hoisted(() => vi.fn());
const mockUseEventFloorMap = vi.hoisted(() => vi.fn());
const mockUseReservationsByEvent = vi.hoisted(() => vi.fn());
const mockUseTablesByFloorMap = vi.hoisted(() => vi.fn());
const mockUseTableStatusMap = vi.hoisted(() => vi.fn());
const mockUseBookingGuests = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/venues.hooks', () => ({useVenue: () => ({data: undefined, isLoading: false, isError: false})}));
vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: (...args: unknown[]) => mockUseActiveVenue(...args),
}));

vi.mock('@/hooks/events.hooks', () => ({
    useCurrentEvents: (...args: unknown[]) => mockUseCurrentEvents(...args),
}));

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useFloorMap: (...args: unknown[]) => mockUseFloorMap(...args),
}));

vi.mock('@/hooks/eventFloorMaps.hooks', () => ({
    useEventFloorMap: (...args: unknown[]) => mockUseEventFloorMap(...args),
}));

vi.mock('@/hooks/reservations.hooks', () => ({
    useReservationsByEvent: (...args: unknown[]) => mockUseReservationsByEvent(...args),
}));

vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByFloorMap: (...args: unknown[]) => mockUseTablesByFloorMap(...args),
}));

vi.mock('@/hooks/useTableStatusMap', () => ({
    useTableStatusMap: (...args: unknown[]) => mockUseTableStatusMap(...args),
}));

vi.mock('@/hooks/useTableHolds', async (importOriginal) => ({
    ...await importOriginal<typeof import('@/hooks/useTableHolds')>(), useDayToDayHolds: () => ({bookings: mockDayToDayHolds, isLoading: false, isError: false, refetch: vi.fn(), ...mockDayToDay.state}),
}));

vi.mock('@redux/hooks', () => ({useAppSelector: mockUseAppSelector, useAppDispatch: () => vi.fn()}));

vi.mock('@/hooks/guests.hooks', () => ({
    useBookingGuests: (...args: unknown[]) => mockUseBookingGuests(...args),
}));

function query<T>(data: T, isLoading = false, isError = false): {data: T; isLoading: boolean; isError: boolean} {
    return {data, isLoading, isError};
}

const activeEvent: Event = {
    id: 'evt-1',
    organizationId: 'org-1',
    venueId: 'venue-1',
    name: 'Neon Night',
    description: '',
    ...eventTimes(),
    floorMapSnapshotId: 'snap-1',
    status: 'confirmed',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
};

const floorMap: FloorMap = {
    id: 'map-orig',
    venueId: 'venue-1',
    organizationId: 'org-1',
    name: 'Main Floor',
    activeMap: true,
    canvasWidth: 1000,
    canvasHeight: 800,
    gridStep: 48,
    backgroundColor: '#333333',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: null,
};

const tables: Table[] = [
    {
        id: 't-1',
        venueId: 'venue-1',
        floorMapId: 'map-orig',
        label: 'Table 1',
        capacity: 4,
        shape: 'round',
        positionX: 100,
        positionY: 100,
        width: 80,
        height: 80,
        rotation: 0,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
        id: 't-2',
        venueId: 'venue-1',
        floorMapId: 'map-orig',
        label: 'VIP Booth A',
        capacity: 4,
        shape: 'vip_booth',
        positionX: 200,
        positionY: 200,
        width: 80,
        height: 60,
        rotation: 0,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
    },
];

function makeReservation(overrides: Partial<Reservation> & {id: string}): Reservation {
    return {
        organizationId: 'org-1',
        venueId: 'venue-1',
        eventId: 'evt-1',
        guestId: 'guest-1',
        tableId: 't-1',
        status: 'confirmed',
        guestsCount: 2,
        deposit: 0,
        depositCurrency: 'USD',
        notes: '',
        date: '2026-01-01',
        time: '22:00',
        tag: null,
        reservedBy: 'user-1',
        createdAt: '2026-01-01T20:00:00.000Z',
        updatedAt: '2026-01-01T20:00:00.000Z',
        createdBy: 'user-1',
        ...overrides,
    };
}

function makeGuest(overrides: Partial<GuestProfile> & {id: string}): GuestProfile {
    return {
        organizationId: 'org-1',
        firstName: 'John',
        lastName: 'Doe',
        phoneNumber: '+1234567890',
        email: 'john@example.com',
        notes: '',
        tags: [],
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        ...overrides,
    };
}

describe('useDashboardOverview', () => {
    test('keeps the upstairs event layout and table when the live map is unavailable', async () => {
        const layout = {canvasWidth: 700, canvasHeight: 500, gridStep: 12, backgroundColor: '#222222'};
        const upper = {id: 'upper', label: 'T5', level: 2, shape: 'round', capacity: 4, positionX: 120,
            positionY: 100, width: 80, height: 80, rotation: 0};

        mockUseCurrentEvents.mockReturnValue(query([activeEvent]));
        mockUseFloorMap.mockReturnValue(query(null));
        mockUseEventFloorMap.mockReturnValue(query({originalFloorMapId: floorMap.id, venueId: activeEvent.venueId,
            organizationId: activeEvent.organizationId, createdAt: activeEvent.createdAt,
            canvasData: JSON.stringify({...layout, secondLevel: layout, tables: [upper]})}));
        mockUseTablesByFloorMap.mockReturnValue(query(tables));
        const {result} = renderHook(() => useDashboardOverview());

        expect(result.current.isLoading).toBe(true);
        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(result.current.floorMap?.secondLevel).toMatchObject(layout);
        expect(result.current.tables).toEqual([expect.objectContaining(upper)]);
    });

    beforeEach(() => {
        vi.clearAllMocks();
        mockUseActiveVenue.mockReturnValue({id: 'venue-1', organizationId: 'org-1', isLoading: false, venuesResolved: true, timeZone: 'UTC'});
        mockUseCurrentEvents.mockReturnValue(query<Event[]>([]));
        mockUseFloorMap.mockReturnValue(query<FloorMap | null>(null));
        mockUseEventFloorMap.mockReturnValue(query<{originalFloorMapId: string} | null>(null));
        mockUseReservationsByEvent.mockReturnValue(query<Reservation[]>([]));
        mockUseTablesByFloorMap.mockReturnValue(query<Table[]>([]));
        mockUseTableStatusMap.mockReturnValue({});
        mockUseAppSelector.mockReturnValue(null);
        mockUseBookingGuests.mockReturnValue(query<GuestProfile[]>([]));
    });

    test('returns empty defaults when there is no active event', () => {
        const {result} = renderHook(() => useDashboardOverview());

        expect(result.current.venueId).toBe('venue-1');
        expect(result.current.activeEvent).toBeNull();
        expect(result.current.floorMap).toBeNull();
        expect(result.current.tables).toEqual([]);
        expect(result.current.feedItems).toEqual([]);
        expect(result.current.statusMap).toEqual({});
        expect(result.current.isLoading).toBe(false);
        expect(result.current.isError).toBe(false);
        expect(result.current.metrics.map((m) => m.value)).toEqual(['0', '0', '0%', '0']);
        // No active event → guests query receives undefined orgId and self-disables
        expect(mockUseBookingGuests).toHaveBeenCalledWith(undefined, [], mockDayToDayHolds);
    });

    test('ORs loading across the venue and every query', () => {
        mockUseActiveVenue.mockReturnValue({id: 'venue-1', organizationId: 'org-1', isLoading: true});
        const {result} = renderHook(() => useDashboardOverview());
        expect(result.current.isLoading).toBe(true);
    });

    test('ORs loading when a downstream query is still loading', () => {
        mockUseCurrentEvents.mockReturnValue(query<Event[]>([activeEvent]));
        mockUseReservationsByEvent.mockReturnValue(query<Reservation[]>([], true));
        const {result} = renderHook(() => useDashboardOverview());
        expect(result.current.isLoading).toBe(true);
    });

    describe('without a part of the bookings', () => {
        const refetch = vi.fn();
        const values = () => {
            const {result} = renderHook(() => useDashboardOverview());

            result.current.retry();

            return {...result.current, metrics: result.current.metrics.map(({value}) => value)};
        };

        beforeEach(() => {
            refetch.mockReset();
            mockUseCurrentEvents.mockReturnValue(query<Event[]>([activeEvent]));
        });

        afterEach(() => { mockDayToDay.state = {}; });

        test('waits for the day-to-day guests, who can have a table of the event', () => {
            mockDayToDay.state = {isLoading: true};
            expect(values().isLoading).toBe(true);
        });

        test('says nothing about the tables when the day-to-day guests are missing, and tries again', () => {
            mockDayToDay.state = {isError: true, refetch};
            expect(values()).toMatchObject({isError: true, unknown: {bookings: false, tables: true}, metrics: ['0', '0', '—', '—']});
            expect(refetch).toHaveBeenCalledOnce();
        });

        test('says nothing about guests or tables when those of the event are missing, and tries again', () => {
            mockUseReservationsByEvent.mockReturnValue({...query<Reservation[] | undefined>(undefined, false, true), refetch});
            expect(values()).toMatchObject({isError: true, unknown: {bookings: true, tables: true}, metrics: ['—', '—', '—', '—']});
            expect(refetch).toHaveBeenCalledOnce();
        });

        test('asks for the events again when nobody knows whether there is one tonight', () => {
            mockUseCurrentEvents.mockReturnValue({...query<Event[] | undefined>(undefined, false, true), refetch});
            expect(values()).toMatchObject({isError: true, isLoading: false, activeEvent: null, unknown: {bookings: true, tables: true}});
            expect(refetch).toHaveBeenCalledOnce();
        });
    });

    test('ORs error across queries', () => {
        mockUseCurrentEvents.mockReturnValue(query<Event[]>([], false, true));
        const {result} = renderHook(() => useDashboardOverview());
        expect(result.current.isError).toBe(true);
    });

    test('ignores legacy-path errors when the direct floor map path renders', () => {
        mockUseCurrentEvents.mockReturnValue(query<Event[]>([activeEvent]));
        // Legacy eventFloorMaps snapshot query fails (permission denied)…
        mockUseEventFloorMap.mockReturnValue(query(null, false, true));
        // …but the direct floor map snapshot renders fine.
        mockUseFloorMap.mockReturnValue(query<FloorMap | null>(floorMap));

        const {result} = renderHook(() => useDashboardOverview());

        expect(result.current.floorMap?.id).toBe('map-orig');
        expect(result.current.isError).toBe(false);
    });

    test('surfaces errors from the primary floor map query', () => {
        mockUseCurrentEvents.mockReturnValue(query<Event[]>([activeEvent]));
        mockUseEventFloorMap.mockReturnValue(query(null));
        mockUseFloorMap.mockReturnValue(query<FloorMap | null>(null, false, true));

        const {result} = renderHook(() => useDashboardOverview());

        expect(result.current.isError).toBe(true);
    });

    test('treats a cancelled active event as no active event', () => {
        mockUseCurrentEvents.mockReturnValue(query<Event[]>([{...activeEvent, status: 'cancelled'}]));
        const {result} = renderHook(() => useDashboardOverview());

        expect(result.current.activeEvent).toBeNull();
        expect(mockUseReservationsByEvent).toHaveBeenCalledWith(undefined, undefined);
        expect(mockUseBookingGuests).toHaveBeenCalledWith(undefined, [], mockDayToDayHolds);
        expect(result.current.isLoading).toBe(false);
    });

    test('resolves the full chain for an active event with a snapshot link', async () => {
        mockUseCurrentEvents.mockReturnValue(query<Event[]>([activeEvent]));
        mockUseEventFloorMap.mockReturnValue(
            query({id: 'snap-1', eventId: 'evt-1', venueId: 'venue-1', organizationId: 'org-1',
                originalFloorMapId: 'map-orig', originalFloorMapVersion: 1, canvasData: '{}',
                createdAt: '2026-01-01T00:00:00.000Z'})
        );
        mockUseFloorMap.mockImplementation((mapId: string | null | undefined) =>
            mapId === 'snap-1' ? query<FloorMap | null>(null) : query<FloorMap | null>(floorMap)
        );
        const reservations = [
            makeReservation({id: 'r-1', status: 'confirmed'}),
            makeReservation({
                id: 'r-2',
                status: 'waiting',
                tableId: null,
                createdAt: '2026-01-01T21:00:00.000Z',
                updatedAt: '2026-01-01T21:05:00.000Z',
            }),
        ];
        mockUseReservationsByEvent.mockReturnValue(query(reservations));
        mockUseTablesByFloorMap.mockReturnValue(query(tables));
        mockUseTableStatusMap.mockReturnValue({'t-1': 'reserved', 't-2': 'occupied'} as Record<string, TableStatus>);
        mockUseBookingGuests.mockReturnValue(query<GuestProfile[]>([
            makeGuest({id: 'guest-1', firstName: 'John', lastName: 'Doe'}),
        ]));

        const {result} = renderHook(() => useDashboardOverview());
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        expect(result.current.activeEvent?.id).toBe('evt-1');
        expect(result.current.floorMap?.id).toBe('map-orig');
        expect(result.current.tables).toHaveLength(2);
        expect(result.current.statusMap['t-1']).toBe('reserved');
        expect(result.current.isLoading).toBe(false);
        expect(result.current.isError).toBe(false);

        expect(mockUseEventFloorMap).toHaveBeenCalledWith('snap-1');
        expect(mockUseCurrentEvents).toHaveBeenCalledWith('venue-1', 'org-1');
        expect(mockUseFloorMap).toHaveBeenCalledWith('snap-1');
        expect(mockUseFloorMap).toHaveBeenCalledWith('map-orig');
        expect(mockUseReservationsByEvent).toHaveBeenCalledWith('evt-1', 'org-1');
        expect(mockUseTablesByFloorMap).toHaveBeenCalledWith('venue-1', 'map-orig');
        expect(mockUseTableStatusMap).toHaveBeenCalledWith(expect.any(Array), mockDayToDayHolds);
        expect(mockUseBookingGuests).toHaveBeenCalledWith('org-1', mockUseReservationsByEvent.mock.results.at(-1)?.value.data, mockDayToDayHolds);

        const metricById = new Map(result.current.metrics.map((m) => [m.id, m.value]));
        expect(metricById.get('metric-reservations')).toBe('2');
        expect(metricById.get('metric-guests')).toBe('4');
        expect(metricById.get('metric-occupancy')).toBe('50%');
        expect(metricById.get('metric-vip')).toBe('1');
        expect(result.current.feedItems).toHaveLength(2);
        // r-2 waiting → activity time = updatedAt (21:05) → sorts first
        expect(result.current.feedItems[0].title).toBe('Waiting for table');
        expect(result.current.feedItems[0].statusLabel).toBe('Waiting');
        expect(result.current.feedItems[0].tableLabel).toBeNull();
        expect(result.current.feedItems[0].guestName).toBe('John Doe');
        expect(result.current.feedItems[0].time).toBe('2026-01-01T21:05:00.000Z');
        expect(result.current.feedItems[0].tone).toBe('waiting');
        expect(result.current.feedItems[1].guestName).toBe('John Doe');
    });

    test('guests loading does not block the dashboard (isolation)', () => {
        mockUseCurrentEvents.mockReturnValue(query<Event[]>([activeEvent]));
        mockUseBookingGuests.mockReturnValue(query<GuestProfile[]>([], true));
        const {result} = renderHook(() => useDashboardOverview());

        expect(result.current.isLoading).toBe(false);
    });

    test('guests error does not surface as a dashboard error (isolation)', () => {
        mockUseCurrentEvents.mockReturnValue(query<Event[]>([activeEvent]));
        mockUseBookingGuests.mockReturnValue(query<GuestProfile[]>([], false, true));
        const {result} = renderHook(() => useDashboardOverview());

        expect(result.current.isError).toBe(false);
    });

    test('feed recomputes when guests data changes', () => {
        mockUseCurrentEvents.mockReturnValue(query<Event[]>([activeEvent]));
        mockUseReservationsByEvent.mockReturnValue(query([makeReservation({id: 'r-1'})]));
        let guests: GuestProfile[] = [];
        mockUseBookingGuests.mockReturnValue(query(guests));

        const {result, rerender} = renderHook(() => useDashboardOverview());

        expect(result.current.feedItems[0].guestName).toBe('Unknown');

        guests = [makeGuest({id: 'guest-1', firstName: 'Jane', lastName: 'Smith'})];
        mockUseBookingGuests.mockReturnValue(query(guests));
        rerender();

        expect(result.current.feedItems[0].guestName).toBe('Jane Smith');
    });

    test('falls back to empty arrays when reservations/tables/guests have no data yet', () => {
        mockUseCurrentEvents.mockReturnValue(query<Event[]>([activeEvent]));
        // Queries without data (still loading, pre-hydration) → ?? [] fallbacks
        mockUseReservationsByEvent.mockReturnValue({data: undefined, isLoading: false, isError: false});
        mockUseTablesByFloorMap.mockReturnValue({data: undefined, isLoading: false, isError: false});
        mockUseBookingGuests.mockReturnValue({data: undefined, isLoading: false, isError: false});

        const {result} = renderHook(() => useDashboardOverview());

        expect(result.current.tables).toEqual([]);
        expect(result.current.statusMap).toEqual({});
        expect(result.current.feedItems).toEqual([]);
        expect(result.current.isLoading).toBe(false);
        expect(result.current.isError).toBe(false);
    });

    test('falls back to the direct floor map when no snapshot link exists', () => {
        mockUseCurrentEvents.mockReturnValue(query<Event[]>([activeEvent]));
        mockUseEventFloorMap.mockReturnValue(query(null));
        mockUseFloorMap.mockImplementation((mapId: string | null | undefined) =>
            mapId === 'snap-1' ? query<FloorMap | null>(floorMap) : query<FloorMap | null>(null)
        );

        const {result} = renderHook(() => useDashboardOverview());

        expect(result.current.floorMap?.id).toBe('map-orig');
        expect(mockUseTablesByFloorMap).toHaveBeenCalledWith('venue-1', 'snap-1');
    });

    test('counts tables that dinner guests still keep as taken for the event', () => {
        mockUseCurrentEvents.mockReturnValue(query<Event[]>([activeEvent]));
        renderHook(() => useDashboardOverview());

        expect(mockUseTableStatusMap).toHaveBeenLastCalledWith([], mockDayToDayHolds);
    });

    describe('at a venue with day-to-day hours', () => {
        const venue = (closes: string) => ({id: 'venue-1', organizationId: 'org-1', isLoading: false, venuesResolved: true,
            timeZone: 'UTC', dayToDayBusiness: true, serviceHours: openEveryDay('08:00', closes)});

        beforeEach(() => {
            vi.setSystemTime(noonToday());
            mockUseCurrentEvents.mockReturnValue(query<Event[]>([{...activeEvent, ...eventTimes(9)}]));
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        test('shows the day to day and loads no event data while working hours last', () => {
            mockUseActiveVenue.mockReturnValue(venue('16:00'));
            const {result} = renderHook(() => useDashboardOverview());

            expect(result.current.operations).toMatchObject({tab: 'day', showTabs: true});
            expect(result.current.activeEvent).toBeNull();
            expect(mockUseReservationsByEvent).toHaveBeenLastCalledWith(undefined, undefined);
        });

        test('leaves only the event once working hours are over, whatever tab was picked', () => {
            mockUseActiveVenue.mockReturnValue(venue('11:00'));
            mockUseAppSelector.mockReturnValue({phase: 'venue-1:evt-1:event', tab: 'day'});
            const {result} = renderHook(() => useDashboardOverview());

            expect(result.current.operations).toMatchObject({tab: 'event', isDayClosed: true});
            expect(result.current.activeEvent?.id).toBe('evt-1');
        });

        test('stays on the day to day when tonight is cancelled, even with the next event picked elsewhere', () => {
            mockUseActiveVenue.mockReturnValue(venue('11:00'));
            mockUseCurrentEvents.mockReturnValue(query([{...activeEvent, ...eventTimes(4), status: 'cancelled'}, {...activeEvent, id: 'next', ...eventTimes(48)}]));
            mockUseAppSelector.mockReturnValue({phase: `venue-1:${new Date().toISOString().slice(0, 10)}:day:cancelled`, tab: 'event'});
            const {result} = renderHook(() => useDashboardOverview());

            expect(result.current.operations).toMatchObject({tab: 'day', event: null, cancelledEvent: {id: 'evt-1'}});
            expect(result.current.activeEvent).toBeNull();
        });
    });

    test('switches to the newly selected venue', () => {
        let venueId = 'venue-1';
        mockUseActiveVenue.mockImplementation(() => ({id: venueId, organizationId: 'org-1', isLoading: false}));

        const {rerender} = renderHook(() => useDashboardOverview());
        expect(mockUseCurrentEvents).toHaveBeenLastCalledWith('venue-1', 'org-1');

        venueId = 'venue-2';
        rerender();
        expect(mockUseCurrentEvents).toHaveBeenLastCalledWith('venue-2', 'org-1');
    });

    test('keeps the live map when the saved layout of the event is damaged, and never calls it ready without one', async () => {
        mockUseCurrentEvents.mockReturnValue(query([activeEvent]));
        mockUseFloorMap.mockReturnValue(query(floorMap));
        mockUseEventFloorMap.mockReturnValue(query({originalFloorMapId: floorMap.id, venueId: activeEvent.venueId, organizationId: activeEvent.organizationId,
            createdAt: activeEvent.createdAt, canvasData: '{"tables": "none"}'}));
        const {result} = renderHook(() => useDashboardOverview());

        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(result.current.floorMap).toEqual(floorMap);
    });
});
