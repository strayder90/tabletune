import React from 'react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {renderHook, act} from '@testing-library/react';
import {MemoryRouter, useLocation} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {configureStore} from '@reduxjs/toolkit';
import {Provider} from 'react-redux';

import {DrawerContextProvider} from '@modules/dashboard/hooks/useDrawer';
import type {Event, Reservation} from '@/types/firestore';
import {withoutDrafts} from '@/testing/eventQueries';
import {eventTimes, noonToday, openEveryDay} from '@/testing/eventTimes';
import reservationsReducer from '@redux/reservations/ReservationsSlice';
import {useReservationsPage} from '@modules/reservations/hooks/useReservationsPage';

// ── Mocks ──
const mockUseActiveVenue = vi.fn();
const mockUseCurrentEvents = vi.fn();
/** The question for events by their id. Answers with `mockUseCurrentEvents` unless a test says otherwise. */
const eventsAsked = vi.fn();
const mockUseBookingGuests = vi.fn();
const mockUseGuestProfiles = vi.fn();
const mockUseReservationsByEvent = vi.fn();
const mockUseServiceReservations = vi.fn();
const mockUseTablesByVenue = vi.fn();
const mockUseUsersByIds = vi.fn();
const mockUseUser = vi.fn();
const mockRefetchVenues = vi.fn();
const mockNavigate = vi.fn();
const mockVenueHours: {value: ReturnType<typeof openEveryDay> | undefined} = {value: undefined};

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectUser: (state: unknown) => state,
}));

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

vi.mock('@modules/dashboard/hooks/useDrawer', () => ({
    useDrawer: () => ({toggleDrawer: vi.fn()}),
    DrawerContextProvider: ({children}: {children: React.ReactNode}) => <>{children}</>,
}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => mockUseActiveVenue(),
}));

vi.mock('@/hooks/events.hooks', () => ({
    useKnownEvents: (...args: unknown[]) => eventsAsked(...args) ?? withoutDrafts(mockUseCurrentEvents(...args)),
    useCurrentEvents: (...args: unknown[]) => withoutDrafts(mockUseCurrentEvents(...args)),
}));

vi.mock('@/hooks/guests.hooks', () => ({
    useBookingGuests: (...args: unknown[]) => mockUseBookingGuests(...args),
    useGuestProfiles: (...args: unknown[]) => mockUseGuestProfiles(...args),
}));

vi.mock('@/hooks/reservations.hooks', () => ({
    useReservationsByEvent: (...args: unknown[]) => mockUseReservationsByEvent(...args),
    useServiceReservations: (...args: unknown[]) => mockUseServiceReservations(...args),
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useVenue: () => ({data: {timeZone: 'UTC', serviceHours: mockVenueHours.value}}),
}));

vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByVenue: (...args: unknown[]) => mockUseTablesByVenue(...args),
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUser: (...args: unknown[]) => mockUseUser(...args),
    useUsersByIds: (...args: unknown[]) => mockUseUsersByIds(...args),
}));

const today = new Date().toISOString().split('T')[0];
const future = '2099-01-01';
const past = '2020-01-01';

function makeEvent(overrides: Partial<Event>): Event {
    return {
        id: 'evt-1',
        organizationId: 'org-1',
        venueId: 'venue-1',
        name: 'Event',
        description: '',
        startDate: today,
        endDate: '',
        floorMapSnapshotId: null,
        status: 'confirmed',
        category: '',
        visibility: 'public',
        contactEmail: '',
        contactPhone: '',
        externalUrl: '',
        tags: [],
        coverImageUrl: '',
        createdAt: '2026-01-01T00:00:00',
        updatedAt: '2026-01-01T00:00:00',
        ...overrides,
    } as Event;
}

const mockReservation = {
    id: 'res-1',
    guestId: 'guest-1',
    eventId: 'event-1',
    venueId: 'venue-1',
    tableId: 'table-1',
    status: 'confirmed',
    guestsCount: 4,
    date: today,
    time: '19:00',
    notes: '',
    createdAt: '',
    updatedBy: '',
    organizationId: 'org-1',
    createdBy: '',
    tag: null,
} as unknown as Reservation;

function queryResult(overrides: Record<string, unknown>) {
    return {
        data: [],
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
        ...overrides,
    };
}

let queryClient: QueryClient;
let reservationStore: ReturnType<typeof createReservationStore>;

function createReservationStore() {
    return configureStore({reducer: {reservations: reservationsReducer}});
}

function wrapper({children}: {children: React.ReactNode}) {
    return (
        <Provider store={reservationStore}>
            <QueryClientProvider client={queryClient}>
                <MemoryRouter>
                    <DrawerContextProvider>{children}</DrawerContextProvider>
                </MemoryRouter>
            </QueryClientProvider>
        </Provider>
    );
}

function eventWrapper(eventId: string) {
    return function EventWrapper({children}: {children: React.ReactNode}) {
        return <Provider store={reservationStore}><MemoryRouter initialEntries={[`/operations/reservations?eventId=${eventId}`]}>
            <DrawerContextProvider>{children}</DrawerContextProvider>
        </MemoryRouter></Provider>;
    };
}

function restaurantWrapper({children}: {children: React.ReactNode}) {
    return <Provider store={reservationStore}><MemoryRouter initialEntries={['/operations/reservations?mode=restaurant']}>
        <DrawerContextProvider>{children}</DrawerContextProvider>
    </MemoryRouter></Provider>;
}

function setupDefaultMocks() {
    // Settled successfully: the active venue resolved, so its owner uid IS the
    // org scope for every org-scoped query below.
    mockUseActiveVenue.mockReturnValue({
        id: 'venue-1',
        name: 'Test Venue',
        dayToDayBusiness: true,
        timeZone: 'UTC',
        // Always open, so only an event can move the page to the other tab.
        serviceHours: openEveryDay('00:00', '00:00'),
        organizationId: 'org-1',
        isLoading: false,
        venuesError: false,
        venuesResolved: true,
        refetchVenues: mockRefetchVenues,
        venues: [{id: 'venue-1', name: 'Test Venue'}],
    });
    eventsAsked.mockReset();
    mockUseCurrentEvents.mockReturnValue(queryResult({data: []}));
    mockUseBookingGuests.mockReturnValue(queryResult({data: []}));
    // Read only with an organization, like the real hook.
    mockUseGuestProfiles.mockImplementation((orgId: string | null) => orgId ? mockUseBookingGuests() : queryResult({data: undefined}));
    mockUseUsersByIds.mockReturnValue(queryResult({data: []}));
    mockUseUser.mockReturnValue(queryResult({data: null}));
    mockUseTablesByVenue.mockReturnValue(queryResult({data: []}));
    mockUseReservationsByEvent.mockReturnValue(queryResult({data: [mockReservation]}));
    mockUseServiceReservations.mockReturnValue(queryResult({data: [mockReservation]}));
}

describe('useReservationsPage', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    beforeEach(() => {
        vi.clearAllMocks();
        reservationStore = createReservationStore();
        queryClient = new QueryClient({
            defaultOptions: {queries: {retry: false, gcTime: Infinity}},
        });
        setupDefaultMocks();
    });

    test('stays on the working day after midnight and moves on when the venue closes', () => {
        mockVenueHours.value = openEveryDay('08:00', '01:00');
        vi.useFakeTimers();

        try {
            vi.setSystemTime(Date.parse('2026-06-11T00:59:30Z'));
            const {result} = renderHook(() => useReservationsPage(), {wrapper: restaurantWrapper});
            expect(result.current.workDate).toBe('2026-06-10');

            act(() => vi.advanceTimersByTime(30_000));
            expect(result.current.workDate).toBe('2026-06-11');
        } finally {
            vi.useRealTimers();
            mockVenueHours.value = undefined;
        }
    });

    test('stores the chosen event in the URL while retaining other parameters', () => {
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [
            makeEvent({id: 'active', ...eventTimes()}),
            makeEvent({id: 'other', startDate: future}),
        ]}));
        function selectionWrapper({children}: {children: React.ReactNode}) {
            return (
                <Provider store={reservationStore}>
                    <MemoryRouter initialEntries={['/operations/reservations?view=compact']}>
                        <DrawerContextProvider>{children}</DrawerContextProvider>
                    </MemoryRouter>
                </Provider>
            );
        }
        const {result} = renderHook(() => ({page: useReservationsPage(), location: useLocation()}), {wrapper: selectionWrapper});

        act(() => result.current.page.setSelectedEventId('other'));
        expect(result.current.page.selectedEventId).toBe('other');
        expect(new URLSearchParams(result.current.location.search).get('eventId')).toBe('other');
        expect(new URLSearchParams(result.current.location.search).get('view')).toBe('compact');
    });

    test('switches between active-event and day-to-day bookings without moving records', () => {
        const event = makeEvent({id: 'active', ...eventTimes()});
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [event]}));
        const {result, rerender} = renderHook(() => useReservationsPage(), {wrapper});

        expect(result.current.selectedEventId).toBe('active');
        expect(result.current.isGeneralMode).toBe(false);
        expect(mockUseServiceReservations).toHaveBeenLastCalledWith('org-1', null, expect.any(String), expect.any(String), {keepPrevious: true});

        mockUseCurrentEvents.mockReturnValue(queryResult({data: [{...event, ...eventTimes(48)}]}));
        rerender();
        expect(result.current.isGeneralMode).toBe(true);
        expect(result.current.selectedEventId).toBeNull();
        expect(mockUseServiceReservations).toHaveBeenLastCalledWith('org-1', 'venue-1', expect.any(String), expect.any(String), {keepPrevious: true});

        mockUseCurrentEvents.mockReturnValue(queryResult({data: [event]}));
        rerender();
        expect(result.current.selectedEventId).toBe('active');
        expect(result.current.isGeneralMode).toBe(false);
    });

    test('preserves explicit event links when no event is active', () => {
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [makeEvent({id: 'past-event', startDate: past})]}));
        const {result} = renderHook(() => useReservationsPage(), {wrapper: eventWrapper('past-event')});
        expect(result.current.isGeneralMode).toBe(false);
        expect(result.current.selectedEventId).toBe('past-event');
        expect(mockUseReservationsByEvent).toHaveBeenLastCalledWith('past-event', 'org-1');
    });

    test('a restaurant link opens the day to day, also while an event runs', () => {
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [
            makeEvent({id: 'active', ...eventTimes()}),
            makeEvent({id: 'old', startDate: future}),
        ]}));
        function legacyWrapper({children}: {children: React.ReactNode}) {
            return <Provider store={reservationStore}><MemoryRouter initialEntries={['/operations/reservations/add?mode=restaurant&eventId=old']}>
                <DrawerContextProvider>{children}</DrawerContextProvider>
            </MemoryRouter></Provider>;
        }
        const {result} = renderHook(() => useReservationsPage(), {wrapper: legacyWrapper});
        expect(result.current.isGeneralMode).toBe(true);
        expect(result.current.selectedEventId).toBeNull();
        expect(mockUseServiceReservations).toHaveBeenLastCalledWith('org-1', 'venue-1', expect.any(String), expect.any(String), {keepPrevious: true});
    });

    test('picking a tab drops the event a link asked for and stays until the clock moves on', () => {
        vi.setSystemTime(noonToday());
        const upcoming = makeEvent({id: 'tonight', ...eventTimes(5)});
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [upcoming, makeEvent({id: 'later', startDate: future})]}));
        const {result, rerender} = renderHook(() => ({page: useReservationsPage(), location: useLocation()}), {wrapper: eventWrapper('later')});
        expect(result.current.page.operations).toMatchObject({tab: 'event', showTabs: true});

        act(() => result.current.page.operations.setTab('day'));
        expect(result.current.page.isGeneralMode).toBe(true);
        expect(new URLSearchParams(result.current.location.search).has('eventId')).toBe(false);

        act(() => result.current.page.operations.setTab('event'));
        expect(result.current.page.selectedEventId).toBe('tonight');

        act(() => result.current.page.operations.setTab('day'));
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [{...upcoming, ...eventTimes(-1)}]}));
        rerender();
        expect(result.current.page.selectedEventId).toBe('tonight');
    });

    test('legacy venues without the flag stay event-based when there is no active event', () => {
        mockUseActiveVenue.mockReturnValue({id: 'venue-1', organizationId: 'org-1', venuesResolved: true});
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [makeEvent({id: 'upcoming', startDate: future})]}));
        const {result} = renderHook(() => useReservationsPage(), {wrapper: restaurantWrapper});
        expect(result.current.isGeneralMode).toBe(false);
        expect(result.current.showEventFilter).toBe(true);
        expect(mockUseServiceReservations).toHaveBeenLastCalledWith('org-1', null, expect.any(String), expect.any(String), {keepPrevious: true});
        act(() => result.current.setSelectedEventId('upcoming'));
        expect(result.current.selectedEventId).toBe('upcoming');
    });

    test.each(['waiting', 'checked_in'] as const)('restores the %s card across an edit route remount', (tab) => {
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [makeEvent({id: 'evt-1', startDate: future})]}));
        let initialPath = '/operations/reservations?eventId=evt-1&view=compact';

        function routeWrapper({children}: {children: React.ReactNode}) {
            return <Provider store={reservationStore}><MemoryRouter initialEntries={[initialPath]}>{children}</MemoryRouter></Provider>;
        }

        const first = renderHook(() => ({page: useReservationsPage(), location: useLocation()}), {wrapper: routeWrapper});
        act(() => first.result.current.page.setActiveTab(tab));
        const search = first.result.current.location.search;
        expect(new URLSearchParams(search).has('tab')).toBe(false);
        expect(new URLSearchParams(search).get('eventId')).toBe('evt-1');
        expect(new URLSearchParams(search).get('view')).toBe('compact');
        first.unmount();

        initialPath = `/operations/reservations/res-1/edit${search}`;
        const edit = renderHook(() => ({page: useReservationsPage(), location: useLocation()}), {wrapper: routeWrapper});
        expect(edit.result.current.page.activeTab).toBe(tab);
        const closeSearch = edit.result.current.location.search;
        edit.unmount();

        initialPath = `/operations/reservations/res-1/details${closeSearch}`;
        const details = renderHook(() => ({page: useReservationsPage(), location: useLocation()}), {wrapper: routeWrapper});
        expect(details.result.current.page.activeTab).toBe(tab);
        const detailsSearch = details.result.current.location.search;
        details.unmount();

        initialPath = `/operations/reservations${detailsSearch}`;
        const closed = renderHook(() => useReservationsPage(), {wrapper: routeWrapper});
        expect(closed.result.current.activeTab).toBe(tab);
    });

    test('removes a legacy tab parameter without changing the selected event or Redux card', () => {
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [makeEvent({id: 'evt-1', startDate: future})]}));

        function legacyWrapper({children}: {children: React.ReactNode}) {
            return (
                <Provider store={reservationStore}>
                    <MemoryRouter initialEntries={['/operations/reservations?eventId=evt-1&tab=waiting&view=compact']}>
                        {children}
                    </MemoryRouter>
                </Provider>
            );
        }

        const {result} = renderHook(() => ({page: useReservationsPage(), location: useLocation()}), {wrapper: legacyWrapper});
        const params = new URLSearchParams(result.current.location.search);
        expect(params.has('tab')).toBe(false);
        expect(params.get('eventId')).toBe('evt-1');
        expect(params.get('view')).toBe('compact');
        expect(result.current.page.activeTab).toBe('upcoming');
    });

    test('a. active event is selected by default', () => {
        const futureActive = makeEvent({id: 'evt-active', name: 'Active', ...eventTimes()});
        const futureInactive = makeEvent({id: 'evt-inactive', name: 'Inactive', startDate: future});
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [futureActive, futureInactive]}));

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        expect(result.current.selectedEventId).toBe('evt-active');
        expect(result.current.isGeneralMode).toBe(false);
        expect(result.current.showEventFilter).toBe(true);
        expect(result.current.hasActiveEvent).toBe(true);
        expect(result.current.activeEvent).toEqual(futureActive);
    });

    test('shows a table-created restaurant booking in Pending until the event starts', () => {
        const tableBooking = {...mockReservation, id: 'table-booking', bookingType: 'service', bookingSource: 'floor',
            tableId: 'table-1', status: 'pending', serviceDate: today,
            startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z'};
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [makeEvent({id: 'active', startDate: future})]}));
        mockUseServiceReservations.mockReturnValue(queryResult({data: [tableBooking]}));
        const {result, rerender} = renderHook(() => useReservationsPage(), {wrapper});

        expect(mockUseServiceReservations).toHaveBeenCalledWith('org-1', 'venue-1', expect.any(String), expect.any(String), {keepPrevious: true});
        expect(result.current.stats.pending).toBe(1);
        expect(result.current.searchedData).toEqual([expect.objectContaining({id: 'table-booking', tableId: 'table-1', status: 'pending', bookingType: 'service'})]);
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [makeEvent({id: 'active', ...eventTimes()})]}));
        rerender();
        expect(result.current.reservations).toEqual([mockReservation]);
    });

    test('looks up only the event of a link, however long it is over', () => {
        const over = makeEvent({id: 'over', status: 'completed', startDate: '2026-01-01', endDate: '2026-01-02'});

        renderHook(() => useReservationsPage(), {wrapper});
        renderHook(() => useReservationsPage(), {wrapper: restaurantWrapper});

        for (const call of eventsAsked.mock.calls) expect(call).toEqual(['venue-1', 'org-1', []]);

        mockUseCurrentEvents.mockReturnValue(queryResult({data: [over]}));
        const {result} = renderHook(() => useReservationsPage(), {wrapper: eventWrapper('over')});

        expect(eventsAsked).toHaveBeenLastCalledWith('venue-1', 'org-1', ['over']);
        expect(result.current).toMatchObject({isGeneralMode: false, selectedEventId: 'over'});
    });

    test('keeps the event of a link until it is known, also when it cannot be loaded', () => {
        eventsAsked.mockReturnValue(queryResult({data: undefined, isLoading: true}));
        const {result, rerender} = renderHook(() => ({page: useReservationsPage(), search: useLocation().search}), {wrapper: eventWrapper('gone')});

        expect(result.current.search).toBe('?eventId=gone');
        expect(result.current.page.isLoading).toBe(true);

        eventsAsked.mockReturnValue(queryResult({data: undefined, isError: true, error: new Error('Offline')}));
        rerender();
        expect(result.current.search).toBe('?eventId=gone');
        expect(result.current.page).toMatchObject({isLoading: false, isError: true, error: expect.objectContaining({title: 'Unable to load the events'})});

        eventsAsked.mockReturnValue(undefined);
        rerender();
        expect(result.current.search).toBe('');
        expect(result.current.page.isLoading).toBe(false);
    });

    test('filters restaurant cards and search by work date while leaving event mode unchanged', () => {
        const base = {...mockReservation, bookingType: 'service', startsAt: '2026-06-10T12:00:00Z'};
        const saved = [
            {...base, id: 'first', serviceDate: '2026-06-10', status: 'pending'},
            {...base, id: 'second', serviceDate: '2026-06-11', status: 'waiting'},
        ];
        mockUseServiceReservations.mockImplementation((_org, _venue, from: string, through: string) =>
            queryResult({data: saved.filter(({serviceDate}) => serviceDate >= from && serviceDate <= through)}));
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [makeEvent({id: 'evt', startDate: future})]}));
        const {result} = renderHook(() => useReservationsPage(), {wrapper: restaurantWrapper});

        act(() => result.current.setWorkDate('2026-06-10'));
        expect(result.current.stats.pending).toBe(1);
        expect(result.current.searchedData.map((item) => item.id)).toEqual(['first']);
        act(() => { result.current.setWorkDate('2026-06-11'); result.current.setSearchQuery('first'); });
        expect(result.current.stats.waitList).toBe(1);
        expect(result.current.searchedData).toEqual([]);
        expect(result.current.isGeneralMode).toBe(true);
    });

    test('lists the guests of the day in the order they arrive', () => {
        const base = {...mockReservation, bookingType: 'service', serviceDate: today};

        mockUseServiceReservations.mockReturnValue(queryResult({data: [
            {...base, id: 'late', startsAt: `${today}T21:00:00Z`},
            {...base, id: 'lunch', startsAt: `${today}T12:00:00Z`},
            {...base, id: 'dinner', startsAt: `${today}T18:30:00Z`},
        ]}));
        const {result} = renderHook(() => useReservationsPage(), {wrapper: restaurantWrapper});

        expect(result.current.searchedData.map(({id}) => id)).toEqual(['lunch', 'dinner', 'late']);
    });

    test('lists guests who come to an event after midnight behind those of the evening', () => {
        const party = makeEvent({id: 'party', startDate: `${future}T21:00:00`, endDate: '2099-01-02T04:00:00'});
        const base = {...mockReservation, eventId: 'party', date: future};

        mockUseCurrentEvents.mockReturnValue(queryResult({data: [party]}));
        mockUseReservationsByEvent.mockReturnValue(queryResult({data: [{...base, id: 'after', time: '00:30'}, {...base, id: 'evening', time: '22:00'}]}));
        const {result} = renderHook(() => useReservationsPage(), {wrapper: eventWrapper('party')});

        expect(result.current.searchedData.map(({id}) => id)).toEqual(['evening', 'after']);
    });

    test('hides the guests of the day before while another day is loading, without reloading the page', () => {
        mockUseServiceReservations.mockReturnValue({...queryResult({data: [mockReservation]}), isPlaceholderData: true});
        const {result} = renderHook(() => useReservationsPage(), {wrapper: restaurantWrapper});

        expect(result.current).toMatchObject({isGeneralMode: true, isListLoading: true, isLoading: false, allDisplayData: []});
    });

    test('b. an explicitly linked past event shows its reservations but cannot be chosen', () => {
        const pastActive = makeEvent({id: 'evt-past-active', name: 'Past Active', startDate: past});
        const pastInactive = makeEvent({id: 'evt-past-inactive', name: 'Past Inactive', startDate: past});
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [pastActive, pastInactive]}));

        const {result} = renderHook(() => useReservationsPage(), {wrapper: eventWrapper('evt-past-active')});

        expect(result.current.selectedEventId).toBe('evt-past-active');
        expect(result.current.isGeneralMode).toBe(false);
        expect(result.current.activeEvent).toBeNull();

        // returned `events` (filtered dropdown options) must exclude past events
        expect(result.current.events).not.toBeNull();
        expect(result.current.events?.find((e) => e.id === 'evt-past-active')).toBeUndefined();
        expect(result.current.events?.find((e) => e.id === 'evt-past-inactive')).toBeUndefined();
        // event-scoped reservations are used
        expect(result.current.reservations).toEqual([mockReservation]);
    });

    test('c. upcoming events exist but none active — day-to-day mode', () => {
        const futureInactive = makeEvent({id: 'evt-future-inactive', name: 'Upcoming', startDate: future});
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [futureInactive]}));

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        expect(result.current.selectedEventId).toBeNull();
        expect(result.current.isGeneralMode).toBe(true);
        expect(result.current.showEventFilter).toBe(false);
        expect(result.current.operations).toMatchObject({tab: 'day', showTabs: true});

        act(() => result.current.operations.setTab('event'));
        expect(result.current.selectedEventId).toBe('evt-future-inactive');
        expect(result.current.showEventFilter).toBe(true);
    });

    test('d. no active + no upcoming (empty events) — filter hidden', () => {
        mockUseCurrentEvents.mockReturnValue(queryResult({data: []}));

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        expect(result.current.showEventFilter).toBe(false);
        expect(result.current.hasActiveEvent).toBe(false);
        expect(result.current.isGeneralMode).toBe(true);
        expect(result.current.selectedEventId).toBeNull();
    });

    test('e. all-past, none active — filter hidden, general mode', () => {
        const pastInactive = makeEvent({id: 'evt-past-inactive', name: 'Past', startDate: past});
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [pastInactive]}));

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        expect(result.current.activeEvent).toBeNull();
        expect(result.current.showEventFilter).toBe(false);
        expect(result.current.selectedEventId).toBeNull();
        expect(result.current.isGeneralMode).toBe(true);
    });

    test('f. reservations source follows active-event context and returns to day-to-day', () => {
        const venueRes = {...mockReservation, id: 'venue-res'};
        const eventRes = {...mockReservation, id: 'event-res'};
        mockUseCurrentEvents.mockReturnValue(queryResult({data: []}));
        mockUseServiceReservations.mockReturnValue(queryResult({data: [venueRes]}));
        mockUseReservationsByEvent.mockReturnValue(queryResult({data: [eventRes]}));

        const {result, rerender} = renderHook(() => useReservationsPage(), {wrapper});
        expect(result.current.isGeneralMode).toBe(true);
        expect(result.current.serviceReservations).toEqual([venueRes]);

        mockUseCurrentEvents.mockReturnValue(queryResult({data: [makeEvent({id: 'evt-1', ...eventTimes()})]}));
        rerender();
        expect(result.current.isGeneralMode).toBe(false);
        expect(result.current.reservations).toEqual([eventRes]);
        expect(mockUseReservationsByEvent).toHaveBeenLastCalledWith('evt-1', 'org-1');
    });

    test('g. empty reservations produce empty display data', () => {
        mockUseCurrentEvents.mockReturnValue(queryResult({data: []}));
        mockUseServiceReservations.mockReturnValue(queryResult({data: []}));

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        expect(result.current.serviceReservations).toEqual([]);
        expect(result.current.allDisplayData).toEqual([]);
        expect(result.current.stats.todayReservations).toBe(0);
    });

    test('h. guest/user/table lookups build display data', () => {
        mockUseCurrentEvents.mockReturnValue(queryResult({data: []}));
        mockUseServiceReservations.mockReturnValue(queryResult({data: [mockReservation]}));
        mockUseBookingGuests.mockReturnValue(
            queryResult({data: [{id: 'guest-1', firstName: 'Ada', lastName: 'Lovelace', phoneNumber: '555', email: 'a@b', tags: ['VIP']}]})
        );
        mockUseUsersByIds.mockReturnValue(
            queryResult({data: [{id: 'creator-1', firstName: 'Grace', lastName: 'Hopper', email: 'g@h'}]})
        );
        mockUseTablesByVenue.mockReturnValue(queryResult({data: [{id: 'table-1', label: 'T1'}]}));

        const res = {
            ...mockReservation,
            guestId: 'guest-1',
            tableId: 'table-1',
            createdBy: 'creator-1',
        };
        mockUseServiceReservations.mockReturnValue(queryResult({data: [res]}));

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        expect(result.current.allDisplayData[0]?.guestName).toBe('Ada Lovelace');
        expect(result.current.allDisplayData[0]?.tableLabel).toBe('T1');
        expect(result.current.allDisplayData[0]?.creatorName).toBe('Grace Hopper');
    });

    test('asks only for the people who took the bookings, and never twice for the owner', () => {
        mockUseActiveVenue.mockReturnValue({...mockUseActiveVenue(), ownerId: 'owner'});
        mockUseUser.mockReturnValue(queryResult({data: {id: 'owner', firstName: 'Olga', lastName: 'Owner', email: 'o@w'}}));
        mockUseUsersByIds.mockReturnValue(queryResult({data: [{id: 'sam', firstName: 'Sam', lastName: 'Hill', email: 's@h'}]}));
        mockUseServiceReservations.mockReturnValue(queryResult({data: [
            {...mockReservation, id: 'by-sam', createdBy: 'maria', reservedBy: 'sam'}, {...mockReservation, id: 'by-owner', createdBy: 'owner'},
            {...mockReservation, id: 'by-nobody', createdBy: ''},
        ]}));

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        expect(mockUseUsersByIds).toHaveBeenLastCalledWith('org-1', ['sam']);
        expect(Object.fromEntries(result.current.allDisplayData.map(({id, creatorName}) => [id, creatorName])))
            .toEqual({'by-sam': 'Sam Hill', 'by-owner': 'Olga Owner', 'by-nobody': '—'});
    });

    test('reads the profiles only when somebody looks for a phone number, and finds the guest by it', () => {
        mockUseServiceReservations.mockReturnValue(queryResult({data: [
            {...mockReservation, id: 'r-1', guestId: 'g-1'}, {...mockReservation, id: 'r-2', guestId: 'g-2'},
        ]}));
        mockUseGuestProfiles.mockImplementation((orgId: string | null) =>
            queryResult({data: orgId ? [{id: 'g-1', phoneNumber: '+43 664 123'}, {id: 'g-2', phoneNumber: null}] : undefined}));
        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        for (const query of ['', 'Ada', 'T12', '12']) {
            act(() => { result.current.setSearchQuery(query); });
            expect(mockUseGuestProfiles).toHaveBeenLastCalledWith(null, expect.anything());
        }
        act(() => { result.current.setSearchQuery('664 12'); });

        expect(mockUseGuestProfiles).toHaveBeenLastCalledWith('org-1', expect.anything());
        expect(result.current.searchedData.map(({id}) => id)).toEqual(['r-1']);
    });

    test('displays the venue owner when credited outside the organization roster', () => {
        mockUseActiveVenue.mockReturnValue({
            id: 'venue-1', organizationId: 'org-1', ownerId: 'owner-1', venuesResolved: true, dayToDayBusiness: true,
        });
        mockUseUser.mockReturnValue(queryResult({data: {
            id: 'owner-1', firstName: 'Venue', lastName: 'Owner', email: 'owner@example.com',
        }}));
        mockUseServiceReservations.mockReturnValue(queryResult({data: [{
            ...mockReservation, createdBy: 'staff-1', reservedBy: 'owner-1',
        }]}));

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        expect(mockUseUser).toHaveBeenCalledWith('owner-1');
        expect(result.current.allDisplayData[0]?.creatorName).toBe('Venue Owner');
    });

    test('i. event without startDate is excluded from dropdown options', () => {
        const noStart = makeEvent({id: 'evt-no-start', name: 'No Start', startDate: ''});
        const futureInactive = makeEvent({id: 'evt-future', name: 'Future', startDate: future});
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [noStart, futureInactive]}));

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        // no-start event not in dropdown options
        expect(result.current.events?.find((e) => e.id === 'evt-no-start')).toBeUndefined();
        expect(result.current.isGeneralMode).toBe(true);
    });

    test('shows an unassigned schedule booking in Waiting until it is assigned', () => {
        const scheduled = {...mockReservation, id: 'scheduled', bookingType: 'service', bookingSource: 'schedule',
            tableId: null, status: 'waiting', serviceDate: today, startsAt: `${today}T12:00:00Z`, endsAt: `${today}T13:00:00Z`};
        const assigned = {...scheduled, id: 'assigned', tableId: 'table-1', status: 'confirmed'};
        const checked = {...assigned, id: 'checked', status: 'checked_in'};

        mockUseCurrentEvents.mockReturnValue(queryResult({data: []}));
        mockUseServiceReservations.mockReturnValue(queryResult({data: [scheduled, assigned, checked]}));
        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        expect(result.current.stats.waitList).toBe(1);
        act(() => result.current.setActiveTab('waiting'));
        expect(result.current.searchedData.map((item) => item.id)).toEqual(['scheduled']);
        act(() => result.current.setActiveTab('upcoming'));
        expect(result.current.searchedData.map((item) => item.id)).toEqual(['assigned']);
        act(() => result.current.setActiveTab('checked_in'));
        expect(result.current.searchedData.map((item) => item.id)).toEqual(['checked']);
    });

    test('j. tab filtering and search over reservations', () => {
        const confirmed = {...mockReservation, id: 'r-confirmed', status: 'confirmed', guestId: 'g-1'};
        const checkedIn = {...mockReservation, id: 'r-checked', status: 'checked_in', guestId: 'g-2'};
        const waiting = {...mockReservation, id: 'r-waiting', status: 'waiting', guestId: 'g-3'};
        mockUseCurrentEvents.mockReturnValue(queryResult({data: []}));
        mockUseServiceReservations.mockReturnValue(queryResult({data: [confirmed, checkedIn, waiting]}));
        mockUseBookingGuests.mockReturnValue(
            queryResult({data: [{id: 'g-1', firstName: 'Alpha', lastName: 'One', phoneNumber: '111', email: 'a', tags: []}, {id: 'g-2', firstName: 'Beta', lastName: 'Two', phoneNumber: '222', email: 'b', tags: []}, {id: 'g-3', firstName: 'Gamma', lastName: 'Three', phoneNumber: '333', email: 'c', tags: []}]})
        );

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        // default Pending card (upcoming) + empty search shows pending-family statuses
        expect(result.current.activeTab).toBe('upcoming');
        expect(result.current.searchedData.map((r) => r.id)).toEqual(['r-confirmed']);

        // checked_in tab
        act(() => result.current.setActiveTab('checked_in'));
        expect(result.current.searchedData.map((r) => r.id)).toEqual(['r-checked']);

        // waiting tab
        act(() => result.current.setActiveTab('waiting'));
        expect(result.current.searchedData.map((r) => r.id)).toEqual(['r-waiting']);

        // history tab shows all
        act(() => result.current.setActiveTab('history'));
        expect(result.current.searchedData.length).toBe(3);

        // search filter by guest name
        act(() => result.current.setActiveTab('upcoming'));
        act(() => result.current.setSearchQuery('Alpha'));
        expect(result.current.searchedData.map((r) => r.id)).toEqual(['r-confirmed']);

        // Returning to Pending restores its matching rows.
        act(() => result.current.setSearchQuery(''));
        act(() => result.current.setActiveTab('upcoming'));
        expect(result.current.activeTab).toBe('upcoming');
        expect(result.current.searchedData.map((r) => r.id)).toEqual(['r-confirmed']);
    });

    test('j2. search across all tabs, not just active tab', () => {
        const confirmed = {...mockReservation, id: 'r-confirmed', status: 'confirmed', guestId: 'g-1'};
        const checkedIn = {...mockReservation, id: 'r-checked', status: 'checked_in', guestId: 'g-2'};
        const waiting = {...mockReservation, id: 'r-waiting', status: 'waiting', guestId: 'g-3'};
        mockUseCurrentEvents.mockReturnValue(queryResult({data: []}));
        mockUseServiceReservations.mockReturnValue(queryResult({data: [confirmed, checkedIn, waiting]}));
        mockUseBookingGuests.mockReturnValue(
            queryResult({data: [{id: 'g-1', firstName: 'Alpha', lastName: 'One', phoneNumber: '111', email: 'a', tags: []}, {id: 'g-2', firstName: 'Beta', lastName: 'Two', phoneNumber: '222', email: 'b', tags: []}, {id: 'g-3', firstName: 'Gamma', lastName: 'Three', phoneNumber: '333', email: 'c', tags: []}]})
        );

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        // Beta is checked_in, not upcoming — search must still find it
        act(() => result.current.setActiveTab('upcoming'));
        act(() => result.current.setSearchQuery('Beta'));
        expect(result.current.searchedData.map((r) => r.id)).toEqual(['r-checked']);

        // search results must not change when switching tabs
        act(() => result.current.setActiveTab('waiting'));
        expect(result.current.searchedData.map((r) => r.id)).toEqual(['r-checked']);

        // clear search → tab filter works again
        act(() => result.current.setSearchQuery(''));
        expect(result.current.searchedData.map((r) => r.id)).toEqual(['r-waiting']);
    });

    test('k. handleRefetch calls both refetchers', () => {
        const refetchEvents = vi.fn();
        const refetchVenueRes = vi.fn();
        const refetchEventRes = vi.fn();
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [], refetch: refetchEvents}));
        mockUseServiceReservations.mockReturnValue(queryResult({data: [], refetch: refetchVenueRes}));
        mockUseReservationsByEvent.mockReturnValue(queryResult({data: [], refetch: refetchEventRes}));

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        act(() => result.current.handleRefetch());

        expect(refetchEvents).toHaveBeenCalledTimes(1);
        // in general mode refetchReservations is the venue refetcher
        expect(refetchVenueRes).toHaveBeenCalledTimes(1);
    });

    test('p. selection resets when its event is deleted mid-session', () => {
        // Start with an explicitly selected event.
        mockUseCurrentEvents.mockReturnValue(
            queryResult({data: [makeEvent({id: 'e1', name: 'My Event', ...eventTimes()})]})
        );
        const {result, rerender} = renderHook(() => useReservationsPage(), {wrapper: eventWrapper('e1')});
        expect(result.current.selectedEventId).toBe('e1');
        expect(result.current.isGeneralMode).toBe(false);

        // the selected event disappears from the full events list after a refetch
        mockUseCurrentEvents.mockReturnValue(
            queryResult({data: [makeEvent({id: 'evt-other', name: 'Other', startDate: future})]})
        );
        rerender();

        expect(result.current.selectedEventId).toBeNull();
        expect(result.current.isGeneralMode).toBe(true);
    });

    test('q. user-chosen non-active event survives when an active event exists', () => {
        const futureActive = makeEvent({id: 'evt-active', name: 'Active', ...eventTimes()});
        const futureInactive = makeEvent({id: 'evt-inactive', name: 'Inactive', startDate: future});
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [futureActive, futureInactive]}));

        const {result, rerender} = renderHook(() => useReservationsPage(), {wrapper});

        expect(result.current.selectedEventId).toBe('evt-active');

        // user manually picks the non-active event
        act(() => {
            result.current.setSelectedEventId('evt-inactive');
        });
        rerender();

        // manual choice survives — NOT clobbered back to the active event
        expect(result.current.selectedEventId).toBe('evt-inactive');
        expect(result.current.activeEvent).toEqual(futureActive);
        expect(result.current.hasActiveEvent).toBe(true);
    });

    test('l. warns in dev when orgId unavailable but venue is loaded', () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        // A venue resolved, but it carries no `organizationId` (legacy/partial
        // venue doc) → every org-scoped read below is disabled, so guest names
        // degrade to "Unknown".
        mockUseActiveVenue.mockReturnValue({
            id: 'venue-1',
            name: 'Test Venue',
            organizationId: undefined,
            isLoading: false,
            venuesError: false,
            venuesResolved: true,
            refetchVenues: mockRefetchVenues,
            venues: [{id: 'venue-1', name: 'Test Venue'}],
        });

        renderHook(() => useReservationsPage(), {wrapper});

        expect(warnSpy).toHaveBeenCalled();
        warnSpy.mockRestore();
    });

    test('m. handles null events and null reservations gracefully', () => {
        mockUseCurrentEvents.mockReturnValue(queryResult({data: null}));
        mockUseServiceReservations.mockReturnValue(queryResult({data: null}));
        mockUseReservationsByEvent.mockReturnValue(queryResult({data: null}));

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        expect(result.current.events).toBeNull();
        expect(result.current.showEventFilter).toBe(false);
        expect(result.current.hasActiveEvent).toBe(false);
        expect(result.current.allDisplayData).toEqual([]);
        expect(result.current.stats.todayReservations).toBe(0);
    });

    test('n. user without a name falls back to email in the lookup', () => {
        mockUseCurrentEvents.mockReturnValue(queryResult({data: []}));
        mockUseServiceReservations.mockReturnValue(queryResult({data: [{...mockReservation, createdBy: 'creator-1'}]}));
        mockUseUsersByIds.mockReturnValue(
            queryResult({data: [{id: 'creator-1', firstName: '', lastName: '', email: 'no-name@x.com'}]})
        );

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        expect(result.current.allDisplayData[0]?.creatorName).toBe('no-name@x.com');
    });

    test('o. search matches by reservation id when name does not match', () => {
        const confirmed = {...mockReservation, id: 'res-wait-7', status: 'confirmed', guestId: 'g-1'};
        mockUseCurrentEvents.mockReturnValue(queryResult({data: []}));
        mockUseServiceReservations.mockReturnValue(queryResult({data: [confirmed]}));
        mockUseBookingGuests.mockReturnValue(
            queryResult({data: [{id: 'g-1', firstName: 'Alpha', lastName: 'One', phoneNumber: '111', email: 'a', tags: []}]})
        );

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        act(() => result.current.setSearchQuery('wait-7'));
        expect(result.current.searchedData.map((r) => r.id)).toEqual(['res-wait-7']);
    });

    test('r. a confirmed event without a date is never the current one', () => {
        const datelessActive = makeEvent({id: 'evt-dateless', name: 'Dateless Active', startDate: ''});
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [datelessActive]}));

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        expect(result.current.activeEvent).toBeNull();
    });

    // ── Active-venue read outcome ──
    //
    // `useActiveVenue` reports two DIFFERENT things: `venuesError` (a FAILED read)
    // and `venuesResolved` (settled successfully, which includes the legitimate
    // "zero venues" answer). Every org-scoped query here is
    // `enabled: !!venueId && !!orgId`, and a DISABLED v5 query reports BOTH
    // `isLoading === false` and `isError === false` — so keying only off those
    // two flags turned the org-resolution window into an empty page.

    test('s. while the org has not resolved, isLoading is true so the page shows a loader, not an empty list', () => {
        mockUseActiveVenue.mockReturnValue({
            id: 'venue-1',
            name: 'Test Venue',
            organizationId: undefined,
            isLoading: false,
            venuesError: false,
            venuesResolved: false,
            refetchVenues: mockRefetchVenues,
            venues: [],
        });

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        expect(result.current.isLoading).toBe(true);
        expect(result.current.venuesError).toBe(false);
    });

    test('t. a FAILED venue read is settled — not a loader, and exposed for a retryable state', () => {
        // `venuesError` short-circuits `isOrgPending`: a denied read has already
        // answered, so spinning on it would strand the user with no escape.
        mockUseActiveVenue.mockReturnValue({
            id: undefined,
            name: undefined,
            organizationId: undefined,
            isLoading: false,
            venuesError: true,
            venuesResolved: false,
            refetchVenues: mockRefetchVenues,
            venues: [],
        });

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        expect(result.current.isLoading).toBe(false);
        expect(result.current.venuesError).toBe(true);
    });

    test('u. handleRefetch re-reads the VENUE list when the venue read failed', () => {
        // Refetching the org-scoped queries would be a no-op — they are disabled
        // while the org is unknown — leaving the user stuck on the error state.
        mockUseActiveVenue.mockReturnValue({
            id: undefined,
            name: undefined,
            organizationId: undefined,
            isLoading: false,
            venuesError: true,
            venuesResolved: false,
            refetchVenues: mockRefetchVenues,
            venues: [],
        });
        const refetchEvents = vi.fn();
        const refetchVenueRes = vi.fn();
        mockUseCurrentEvents.mockReturnValue(queryResult({data: [], refetch: refetchEvents}));
        mockUseServiceReservations.mockReturnValue(queryResult({data: [], refetch: refetchVenueRes}));

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        act(() => result.current.handleRefetch());

        expect(mockRefetchVenues).toHaveBeenCalledTimes(1);
        expect(refetchEvents).not.toHaveBeenCalled();
        expect(refetchVenueRes).not.toHaveBeenCalled();
    });

    test('v. a resolved-but-EMPTY venue list is neither an error nor a loader', () => {
        // The counterpart to (s): settled-with-nothing is a legitimate answer, so
        // the page must be free to render its empty state.
        mockUseActiveVenue.mockReturnValue({
            id: undefined,
            name: undefined,
            organizationId: undefined,
            isLoading: false,
            venuesError: false,
            venuesResolved: true,
            refetchVenues: mockRefetchVenues,
            venues: [],
        });

        const {result} = renderHook(() => useReservationsPage(), {wrapper});

        expect(result.current.isLoading).toBe(false);
        expect(result.current.venuesError).toBe(false);
    });
});
