import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {act, render as renderComponent, screen, fireEvent, waitFor, within} from '@testing-library/react';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';
import {MemoryRouter} from 'react-router-dom';
import {Provider} from 'react-redux';
import {configureStore} from '@reduxjs/toolkit';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {ThemeProvider, theme as appTheme} from '@utils/mui';
import ReservationsPage from '@modules/reservations/pages/ReservationsPage';
import {DrawerContextProvider} from '@modules/dashboard/hooks/useDrawer';
import venueReducer from '@/redux/venue/VenueSlice';
import type {ReservationDisplayData, StatsData} from '@modules/reservations/types';
import type {Event, Reservation} from '@/types/firestore';

function render(element: React.ReactElement) {
    return renderComponent(element, {wrapper: ({children}) => <LocalizationProvider dateAdapter={AdapterDayjs}>{children}</LocalizationProvider>});
}

// ── Mocks ──
const mockNavigate = vi.fn();
const mockToggleDrawer = vi.fn();
const mockUpdateMutate = vi.fn();
const mockDeleteMutate = vi.fn();
const mockUpdateAsync = vi.fn();
const mockTables = vi.hoisted(() => ({data: [] as Array<{id: string; floorMapId: string}>}));
const mockFloor = vi.hoisted(() => ({data: null as {id: string} | null}));
const mockUseParams = vi.fn().mockReturnValue({});
const mockUseLocation = vi.fn().mockReturnValue({pathname: '/', search: '', hash: '', state: null, key: 'default'});

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');

    return {
        ...actual,
        useNavigate: () => mockNavigate,
        useParams: () => mockUseParams(),
        useLocation: () => mockUseLocation(),
    };
});

// Mock MobileBottomNav to avoid complex dependencies
vi.mock('@modules/dashboard/components/MobileBottomNav', () => ({
    default: function MockMobileBottomNav(props: {
        value: string;
        onChange: (section: string) => void;
    }) {
        return (
            <div data-testid='mock-bottom-nav'>
                <button
                    data-testid='mock-overview-btn'
                    onClick={() => props.onChange('overview')}
                >
                    Overview
                </button>
                <button
                    data-testid='mock-menu-btn'
                    onClick={() => props.onChange('menu')}
                >
                    Menu
                </button>
                <button
                    data-testid='mock-events-btn'
                    onClick={() => props.onChange('events')}
                >
                    Events
                </button>
                <button
                    data-testid='mock-reservations-btn'
                    onClick={() => props.onChange('reservations')}
                >
                    Reservations
                </button>
            </div>
        );
    },
}));

// Mock ReservationFormDialog to avoid complex dependencies
vi.mock('@modules/reservations/schedule/components/RestaurantBookingDialog', () => ({
    default: ({reservation, onClose}: {reservation?: {id: string}; onClose: () => void}) => (
        <div data-testid='restaurant-booking-dialog'>
            {reservation?.id ?? 'New restaurant booking'}
            <button onClick={onClose}>Close restaurant booking</button>
        </div>
    ),
}));

vi.mock('@modules/floorEditor/components/ReservationFormDialog', () => ({
    default: function MockReservationFormDialog(props: {
        open: boolean;
        onClose: () => void;
        existingReservation?: unknown;
        enableEventSelection?: boolean;
        eventId?: string;
    }) {
        if (!props.open) return null;

        return (
            <div
                data-testid='mock-form-dialog'
                data-enable-event-selection={String(props.enableEventSelection ?? false)}
                data-event-id={props.eventId ?? ''}
            >
                <span data-testid='mock-form-mode'>{props.existingReservation ? 'edit' : 'add'}</span>
                <button data-testid='mock-form-close' onClick={props.onClose}>Close</button>
            </div>
        );
    },
}));

const mockUseReservationsPage = vi.fn();

vi.mock('@modules/reservations/hooks/useReservationsPage', () => ({
    useReservationsPage: () => mockUseReservationsPage(),
}));

// Mock hooks used directly by ReservationsPage
vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({id: 'venue-1', organizationId: 'org-1', name: 'Test Venue', isLoading: false, venues: []}),
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useVenue: () => ({data: {timeZone: 'UTC'}}),
    useVenuesByOwner: () => ({data: [{id: 'venue-1', organizationId: 'org-1'}]}),
}));

// Phase 2 RBAC — the page hides every mutating affordance behind these bits.
// Mutable so individual tests can flip a single bit (see the "hides … without"
// cases); granted by default so the pre-existing behaviour tests are unchanged.
const mockGate = vi.hoisted(() => ({
    resources: new Set<string>(['reservations']),
    actions: new Set<number>([1, 2, 4, 8]),
    hasCapability: () => true,
}));

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: () => ({
        isReady: true,
        isBypass: false,
        can: (resource: string, action: number) =>
            mockGate.resources.has(resource) && mockGate.actions.has(action),
        hasCapability: mockGate.hasCapability,
    }),
}));

vi.mock('@/hooks/reservations.hooks', () => ({
    useUpdateReservation: () => ({
        mutate: mockUpdateMutate,
        mutateAsync: mockUpdateAsync,
        isPending: false,
    }),
    useDeleteReservation: () => ({
        mutate: mockDeleteMutate,
        isPending: false,
    }),
}));

vi.mock('@/hooks/tables.hooks', () => ({useTablesByVenue: () => mockTables}));
vi.mock('@/hooks/floorMaps.hooks', () => ({useActiveFloorMap: () => mockFloor}));

vi.mock('@/hooks/events.hooks', () => ({
    useEvent: () => ({data: null}),
}));

// Mock event label util to avoid date dependency issues
vi.mock('@modules/reservations/utils/eventLabels', () => ({
    getEventRelativeLabel: () => 'Today',
}));

function createStore() {
    return configureStore({
        reducer: {
            authentication: () => ({
                user: {uid: 'org-1', email: 'test@test.com', name: 'Test'},
                isAuthenticated: true,
                authInitialized: true,
            }),
            venue: venueReducer,
        },
    });
}

const mockReservation: Reservation = {
    id: 'res-1',
    guestId: 'guest-1',
    eventId: 'event-1',
    venueId: 'venue-1',
    tableId: 'table-1',
    status: 'confirmed',
    guestsCount: 4,
    date: '2026-08-26',
    time: '19:00',
    notes: '',
    organizationId: 'org-1',
    deposit: 0,
    depositCurrency: 'USD',
    tag: null,
    reservedBy: 'user-1',
    createdBy: 'user-1',
    createdAt: {seconds: 0, nanoseconds: 0} as never,
    updatedAt: {seconds: 0, nanoseconds: 0} as never,
};

const defaultMockData = {
    navigate: mockNavigate,
    isMobile: false,
    toggleDrawer: mockToggleDrawer,
    events: [],
    activeEvent: null,
    hasActiveEvent: false,
    showEventFilter: true,
    isActiveEventPast: false,
    showPassedEventBanner: false,
    selectedEventId: null,
    setSelectedEventId: vi.fn(),
    isGeneralMode: false,
    reservations: [mockReservation],
    searchedData: [mockReservation] as unknown as ReservationDisplayData[],
    allDisplayData: [mockReservation] as unknown as ReservationDisplayData[],
    stats: {todayReservations: 1, checkedIn: 0, pending: 1, waitList: 0, history: 0} as StatsData,
    activeTab: 'upcoming' as const,
    setActiveTab: vi.fn(),
    searchQuery: '',
    setSearchQuery: vi.fn(),
    isLoading: false,
    isError: false,
    // Settled successfully with no venues — NOT a failure. The venue-error rows
    // below flip this to prove the two are rendered differently.
    venuesError: false,
    errorMessage: '',
    handleRefetch: vi.fn(),
};

function pageElement(initialEntries?: string[]): React.ReactElement {
    const queryClient = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: Infinity}},
    });

    return (
        <Provider store={createStore()}>
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={initialEntries ?? ['/']}>
                    <DrawerContextProvider>
                        <ThemeProvider>
                            <ReservationsPage />
                        </ThemeProvider>
                    </DrawerContextProvider>
                </MemoryRouter>
            </QueryClientProvider>
        </Provider>
    );
}

function renderReservationsPage(
    {initialEntries, params, pathname}: {
        initialEntries?: string[];
        params?: Record<string, string | undefined>;
        pathname?: string;
    } = {}
) {
    if (params) mockUseParams.mockReturnValue(params);
    if (pathname) mockUseLocation.mockReturnValue({pathname, search: '', hash: '', state: null, key: 'default'});

    return render(pageElement(initialEntries));
}

describe('ReservationsPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockTables.data = [];
        mockFloor.data = null;
        mockUseReservationsPage.mockReturnValue({...defaultMockData});
        mockUseParams.mockReturnValue({});
        mockUseLocation.mockReturnValue({pathname: '/', search: '', hash: '', state: null, key: 'default'});
        // Every reservations bit granted unless a test narrows it.
        mockGate.resources = new Set<string>(['reservations']);
        mockGate.actions = new Set<number>([1, 2, 4, 8]);
    });

    test('opens the assigned restaurant floor and confirms check-in from details', async () => {
        const display = {...mockReservation, bookingType: 'service' as const, guestName: 'Alex Smith', guestPhone: '—', guestEmail: '—',
            guestTags: [], tableLabel: 'T1', creatorName: 'Operator', partySize: 4, reservationNumber: 'res-1', createdAt: '2026-08-26T12:00:00Z'};
        mockTables.data = [{id: 'table-1', floorMapId: 'floor-1'}];
        mockUpdateAsync.mockResolvedValue(undefined);
        mockUseReservationsPage.mockReturnValue({...defaultMockData, isGeneralMode: true,
            searchedData: [display], allDisplayData: [display], serviceReservations: [{...mockReservation, bookingType: 'service', serviceDate: '2026-08-26'}]});
        renderReservationsPage({params: {reservationId: 'res-1'}, pathname: '/operations/reservations/res-1/details'});
        expect(screen.queryByRole('button', {name: 'Edit reservation'})).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'View table on floor'}));
        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations/floor/floor-1?date=2026-08-26&highlight=table-1',
            {state: {fromRestaurantList: true, restaurantCheckInReservationId: 'res-1', replacedPreviousPage: true}});
        fireEvent.click(screen.getByRole('button', {name: 'Check'}));
        expect(screen.getByText('Check in Reservation')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Check'}));
        await waitFor(() => expect(mockUpdateAsync).toHaveBeenCalledWith({reservationId: 'res-1', data: {status: 'checked_in'}}));
    });

    test('opens the existing assignment flow for an unassigned waiting restaurant reservation', () => {
        const display = {...mockReservation, bookingType: 'service' as const, tableId: undefined, status: 'waiting',
            guestName: 'Alex Smith', guestPhone: '—', guestEmail: '—', guestTags: [], tableLabel: '—',
            creatorName: 'Operator', partySize: 4, reservationNumber: 'res-1', createdAt: '2026-08-26T12:00:00Z'};
        mockFloor.data = {id: 'floor-1'};
        mockUseReservationsPage.mockReturnValue({...defaultMockData, isGeneralMode: true, searchedData: [display],
            allDisplayData: [display], serviceReservations: [{...mockReservation, bookingType: 'service',
                tableId: null, status: 'waiting', serviceDate: '2026-08-26'}]});
        renderReservationsPage({params: {reservationId: 'res-1'}, pathname: '/operations/reservations/res-1/details'});
        expect(screen.queryByRole('button', {name: 'Check'})).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Assign table'}));
        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations/floor/floor-1?date=2026-08-26', {state: {
            replacedPreviousPage: true, fromRestaurantList: true, restaurantExistingAssignment: {reservationId: 'res-1', organizationId: 'org-1',
                venueId: 'venue-1', floorId: 'floor-1', date: '2026-08-26', originalTableId: null},
        }});
    });

    test('renders header', () => {
        renderReservationsPage();

        expect(screen.getByText('Reservations')).toBeInTheDocument();
    });

    test('renders subtitle', () => {
        renderReservationsPage();

        expect(
            screen.getByText('Manage restaurant and event reservations.'),
        ).toBeInTheDocument();
    });

    test('renders loading spinner', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            isLoading: true,
        });

        renderReservationsPage();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText('No events found')).not.toBeInTheDocument();
    });

    test('shows only header and spinner during loading — no tools, EventSelector, tabs, or stat cards', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            isLoading: true,
        });

        renderReservationsPage();

        expect(screen.getByText('Reservations')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText('Select event')).not.toBeInTheDocument();
        expect(screen.queryByText("Total")).not.toBeInTheDocument();
        expect(screen.queryByText('No Active Event')).not.toBeInTheDocument();
    });

    test('renders error state with retry button', () => {
        const handleRefetch = vi.fn();
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            isError: true,
            isLoading: false,
            errorMessage: 'Failed to load',
            handleRefetch,
        });

        renderReservationsPage();

        expect(screen.getByText('Error loading reservations')).toBeInTheDocument();
        expect(screen.getByText('Failed to load')).toBeInTheDocument();
        const retryButton = screen.getByText('Retry');
        expect(retryButton).toBeInTheDocument();

        fireEvent.click(retryButton);
        expect(handleRefetch).toHaveBeenCalledTimes(1);
    });

    test('renders mobile bottom navigation', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            isMobile: true,
        });

        renderReservationsPage();

        expect(screen.getByTestId('mock-bottom-nav')).toBeInTheDocument();
    });

    test('renders event selector and stat cards when not loading', () => {
        renderReservationsPage();

        expect(screen.getByText('Select event')).toBeInTheDocument();
        expect(screen.getByText("Total")).toBeInTheDocument();
        expect(screen.getAllByText('CHECKED').length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText('Pending').length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText('Waiting').length).toBeGreaterThanOrEqual(1);
    });

    test('shows restaurant bookings without requiring an active event', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData, isGeneralMode: true, searchedData: [], allDisplayData: [],
        });
        renderReservationsPage();
        expect(screen.getByText('No restaurant reservations yet.')).toBeInTheDocument();
        expect(screen.queryByText('No Active Event')).not.toBeInTheDocument();
    });

    test('opens the restaurant editor on the add route without an event', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData, isGeneralMode: true, searchedData: [], allDisplayData: [],
        });
        renderReservationsPage({pathname: '/operations/reservations/add'});
        expect(screen.getByText('New restaurant booking')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Close restaurant booking'));
        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
    });

    test('allows restaurant service when no event is active', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            events: [{id: 'e1', name: 'Event One', isActive: false}] as Event[],
            selectedEventId: null,
            isGeneralMode: true,
            searchedData: [],
            allDisplayData: [],
            isLoading: false,
        });

        renderReservationsPage();

        expect(screen.getByText('No restaurant reservations yet.')).toBeInTheDocument();
    });

    test('does not flash no-events empty state when an active event exists but auto-select has not run yet', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            events: [{id: 'e1', name: 'Active One', isActive: true}] as Event[],
            hasActiveEvent: true,
            selectedEventId: null,
            isLoading: false,
        });

        renderReservationsPage();

        expect(screen.queryByText('No events found')).not.toBeInTheDocument();
    });

    test('hides empty state when an active event is selected', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            events: [{id: 'e1', name: 'Active One', isActive: true}] as Event[],
            selectedEventId: 'e1',
            searchedData: [],
            allDisplayData: [],
            isLoading: false,
        });

        renderReservationsPage();

        expect(screen.queryByText('No events found')).not.toBeInTheDocument();
        expect(screen.getByText('No reservations found')).toBeInTheDocument();
    });

    test('hides empty state when user manually picks an event from dropdown', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            events: [{id: 'e1', name: 'Inactive One', isActive: false}] as Event[],
            selectedEventId: 'e1',
            searchedData: [],
            allDisplayData: [],
            isLoading: false,
        });

        renderReservationsPage();

        expect(screen.queryByText('No events found')).not.toBeInTheDocument();
    });

    test('hides EventSelector when no selectable events (no active, no upcoming)', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            showEventFilter: false,
            events: [],
        });

        renderReservationsPage();

        expect(screen.queryByText('Select event')).not.toBeInTheDocument();
        // Add Reservation button still present
        expect(screen.getByText('Add Reservation')).toBeInTheDocument();
    });

    test('prefills and lists reservations for a past-active event', () => {
        const displayData: ReservationDisplayData = {
            id: 'res-1',
            eventId: 'past-1',
            tableId: 'table-1',
            time: '19:00',
            guestName: 'Guest One',
            guestPhone: '—',
            guestEmail: '—',
            guestTags: [],
            tableLabel: '—',
            tag: null,
            creatorName: '—',
            partySize: 4,
            status: 'confirmed',
            notes: '',
            createdAt: '',
            guestsCount: 4,
            date: 'Aug 26, 2026',
            reservationNumber: 'res-1',
        };
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            activeEvent: {id: 'past-1', name: 'Past Active', isActive: true, startDate: '2020-01-01'},
            hasActiveEvent: true,
            showEventFilter: true,
            selectedEventId: 'past-1',
            isGeneralMode: false,
            events: [],
            searchedData: [displayData],
            allDisplayData: [displayData],
            reservations: [mockReservation],
        });

        renderReservationsPage();

        // EventSelector renders the prefilled active event value
        expect(screen.getByText('Past Active')).toBeInTheDocument();
        // reservation row visible
        expect(screen.getByText('Guest One')).toBeInTheDocument();
        // event-scoped empty state not shown
        expect(screen.queryByText('No reservations found')).not.toBeInTheDocument();
    });

    test('suppresses No Active Event banner when past-active auto-selected', () => {
        const displayData: ReservationDisplayData = {
            id: 'res-1',
            eventId: 'past-1',
            tableId: 'table-1',
            time: '19:00',
            guestName: 'Guest One',
            guestPhone: '—',
            guestEmail: '—',
            guestTags: [],
            tableLabel: '—',
            tag: null,
            creatorName: '—',
            partySize: 4,
            status: 'confirmed',
            notes: '',
            createdAt: '',
            guestsCount: 4,
            date: 'Aug 26, 2026',
            reservationNumber: 'res-1',
        };
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            activeEvent: {id: 'past-1', name: 'Past Active', isActive: true, startDate: '2020-01-01'},
            hasActiveEvent: true,
            showEventFilter: true,
            selectedEventId: 'past-1',
            isGeneralMode: false,
            events: [],
            searchedData: [displayData],
            allDisplayData: [displayData],
            reservations: [mockReservation],
        });

        renderReservationsPage();

        expect(screen.queryByText('No Active Event')).not.toBeInTheDocument();
    });

    test('shows passed-event banner when the selected event is past-active', () => {
        const pastActive = {id: 'past-1', name: 'Past Active', isActive: true, startDate: '2020-01-01'};
        const displayData: ReservationDisplayData = {
            id: 'res-1',
            eventId: 'past-1',
            tableId: 'table-1',
            time: '19:00',
            guestName: 'Guest One',
            guestPhone: '—',
            guestEmail: '—',
            guestTags: [],
            tableLabel: '—',
            tag: null,
            creatorName: '—',
            partySize: 4,
            status: 'confirmed',
            notes: '',
            createdAt: '',
            guestsCount: 4,
            date: 'Aug 26, 2026',
            reservationNumber: 'res-1',
        };
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            activeEvent: pastActive,
            hasActiveEvent: true,
            showEventFilter: true,
            isActiveEventPast: true,
            showPassedEventBanner: true,
            selectedEventId: 'past-1',
            isGeneralMode: false,
            events: [],
            searchedData: [displayData],
            allDisplayData: [displayData],
            reservations: [mockReservation],
        });

        renderReservationsPage();

        expect(screen.getByText('The current event has already passed.')).toBeInTheDocument();
        expect(
            screen.getByText(/adjust the event date or choose a different one/),
        ).toBeInTheDocument();
        // The "No Active Event" banner must NOT be present in this state
        expect(screen.queryByText('No Active Event')).not.toBeInTheDocument();
    });

    test('hides passed-event banner when user picks a different upcoming event while a past-active exists', () => {
        const pastActive = {id: 'past-1', name: 'Past Active', isActive: true, startDate: '2020-01-01'};
        const upcomingEvent = {id: 'upcoming-1', name: 'Upcoming', isActive: false, startDate: '2099-01-01'};
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            activeEvent: pastActive,
            hasActiveEvent: true,
            showEventFilter: true,
            isActiveEventPast: true,
            showPassedEventBanner: false,
            selectedEventId: 'upcoming-1',
            isGeneralMode: false,
            events: [upcomingEvent],
            searchedData: [],
            allDisplayData: [],
        });

        renderReservationsPage();

        // selected event is NOT the past-active one → banner hidden
        expect(screen.queryByText('The current event has already passed.')).not.toBeInTheDocument();
        expect(
            screen.queryByText(/adjust the event date or choose a different one/),
        ).not.toBeInTheDocument();
    });

    test('hides passed-event banner when the selected event is future-active', () => {
        const futureActive = {id: 'future-1', name: 'Future Active', isActive: true, startDate: '2099-01-01'};
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            activeEvent: futureActive,
            hasActiveEvent: true,
            showEventFilter: true,
            isActiveEventPast: false,
            showPassedEventBanner: false,
            selectedEventId: 'future-1',
            isGeneralMode: false,
            events: [futureActive],
            searchedData: [],
            allDisplayData: [],
        });

        renderReservationsPage();

        expect(screen.queryByText('The current event has already passed.')).not.toBeInTheDocument();
    });

    test('shows EventSelector for an explicitly selected upcoming event', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            hasActiveEvent: false,
            showEventFilter: true,
            selectedEventId: 'e2',
            searchedData: [], allDisplayData: [],
            events: [{id: 'e2', name: 'Upcoming', isActive: false}] as Event[],
        });

        renderReservationsPage();

        expect(screen.getByText('Upcoming')).toBeInTheDocument();
        expect(screen.queryByText('No Active Event')).not.toBeInTheDocument();
    });

    test('hides event selection in restaurant mode while keeping work date and search', () => {
        mockUseReservationsPage.mockReturnValue({...defaultMockData, isGeneralMode: true, showEventFilter: true,
            workDate: '2026-06-10', setWorkDate: vi.fn(), searchedData: [], allDisplayData: []});
        renderReservationsPage();
        expect(screen.queryByText('Restaurant service')).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Next work day'})).toBeInTheDocument();
        expect(screen.getAllByPlaceholderText('Search reservations...').length).toBeGreaterThan(0);
    });
});

describe('ReservationsPage — failed venue read', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseReservationsPage.mockReturnValue({...defaultMockData});
        mockUseParams.mockReturnValue({});
        mockUseLocation.mockReturnValue({pathname: '/', search: '', hash: '', state: null, key: 'default'});
    });

    test('given the venue read FAILED, when the page renders, then the retryable error state shows instead of the empty state', () => {
        mockUseReservationsPage.mockReturnValue({...defaultMockData, venuesError: true});

        renderReservationsPage();

        expect(screen.getByText('Unable to Load Venues')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /retry/i})).toBeInTheDocument();
        // NOT "this account has no reservations": the org-scoped reads are
        // disabled while the org is unknown, so they carry no data AND no error.
        expect(screen.queryByText('No reservations found')).not.toBeInTheDocument();
        expect(screen.queryByText('No Active Event')).not.toBeInTheDocument();
    });

    test('given the venue read FAILED, when the page renders, then the Add Reservation CTA is NOT offered', () => {
        // The org scope is unresolved, so the write would land in a tenant we
        // failed to read.
        mockUseReservationsPage.mockReturnValue({...defaultMockData, venuesError: true});

        renderReservationsPage();

        expect(screen.queryByText('Add Reservation')).not.toBeInTheDocument();
        expect(screen.getByText('Unable to Load Venues')).toBeInTheDocument();
    });

    test('given the venue read FAILED, when Retry is clicked, then the retry re-reads the venues', () => {
        const handleRefetch = vi.fn();
        mockUseReservationsPage.mockReturnValue({...defaultMockData, venuesError: true, handleRefetch});

        renderReservationsPage();

        fireEvent.click(screen.getByRole('button', {name: /retry/i}));

        expect(handleRefetch).toHaveBeenCalledTimes(1);
    });

    test('given the venue read FAILED, when the page renders, then no spinner is shown', () => {
        // A FAILED read is SETTLED — it must not read as "still resolving".
        mockUseReservationsPage.mockReturnValue({...defaultMockData, venuesError: true, isLoading: false});

        renderReservationsPage();

        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        expect(screen.getByText('Unable to Load Venues')).toBeInTheDocument();
    });

    test('given a resolved-but-EMPTY venue list, when the page renders, then the normal empty state still shows', () => {
        // The counterpart to the rows above: zero venues with NO failure is a
        // legitimate settled answer — not an error, not a loader.
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            venuesError: false,
            isGeneralMode: true,
            searchedData: [],
            allDisplayData: [],
        });

        renderReservationsPage();

        expect(screen.queryByText('Unable to Load Venues')).not.toBeInTheDocument();
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        expect(screen.queryByText('No Active Event')).not.toBeInTheDocument();
        expect(screen.getByText('No reservations found')).toBeInTheDocument();
    });
});

describe('ReservationsPage — URL-derived modal state', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseReservationsPage.mockReturnValue({...defaultMockData});
        mockUseParams.mockReturnValue({});
        mockUseLocation.mockReturnValue({pathname: '/', search: '', hash: '', state: null, key: 'default'});
    });

    test('does not open dialog on base route', () => {
        renderReservationsPage({
            pathname: '/operations/reservations',
        });

        expect(screen.queryByTestId('mock-form-dialog')).not.toBeInTheDocument();
    });

    test('opens add dialog when route ends with /add', () => {
        renderReservationsPage({
            pathname: '/operations/reservations/add',
        });

        const dialog = screen.getByTestId('mock-form-dialog');
        expect(dialog).toBeInTheDocument();
        expect(screen.getByTestId('mock-form-mode')).toHaveTextContent('add');
    });

    test('opens edit dialog when route is /operations/reservations/:reservationId/edit', () => {
        renderReservationsPage({
            params: {reservationId: 'res-1'},
            pathname: '/operations/reservations/res-1/edit',
        });

        const dialog = screen.getByTestId('mock-form-dialog');
        expect(dialog).toBeInTheDocument();
        expect(screen.getByTestId('mock-form-mode')).toHaveTextContent('edit');
    });

    test('passes enableEventSelection=true only on the add route', () => {
        renderReservationsPage({pathname: '/operations/reservations/add'});

        expect(screen.getByTestId('mock-form-dialog')).toHaveAttribute('data-enable-event-selection', 'true');
        expect(screen.getByTestId('mock-form-mode')).toHaveTextContent('add');
    });

    test('passes enableEventSelection=false on the edit route', () => {
        renderReservationsPage({
            params: {reservationId: 'res-1'},
            pathname: '/operations/reservations/res-1/edit',
        });

        expect(screen.getByTestId('mock-form-dialog')).toHaveAttribute('data-enable-event-selection', 'false');
        expect(screen.getByTestId('mock-form-mode')).toHaveTextContent('edit');
    });

    test('passes the selected event to the create dialog', () => {
        const setSelectedEventId = vi.fn();
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            selectedEventId: 'filter-event',
            setSelectedEventId,
            searchedData: [] as unknown as ReservationDisplayData[],
            allDisplayData: [] as unknown as ReservationDisplayData[],
        });

        renderReservationsPage({pathname: '/operations/reservations/add'});

        const dialog = screen.getByTestId('mock-form-dialog');
        expect(dialog).toHaveAttribute('data-enable-event-selection', 'true');
        // The prop-derived value is still passed for gated-off modes; the enabled
        // form overrides it at submit (covered in the dialog component tests).
        expect(dialog).toHaveAttribute('data-event-id', 'filter-event');
        expect(setSelectedEventId).not.toHaveBeenCalled();
    });

    test('closes dialog navigates to base reservations route', () => {
        renderReservationsPage({
            pathname: '/operations/reservations/add',
        });

        const closeButton = screen.getByTestId('mock-form-close');
        fireEvent.click(closeButton);

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
    });

    test('add button navigates to /operations/reservations/add', () => {
        renderReservationsPage({
            pathname: '/operations/reservations',
        });

        const addButton = screen.getByText('Add Reservation');
        fireEvent.click(addButton);

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations/add');
    });

    test('opens the event form with the active event for a legacy restaurant add URL', () => {
        mockUseReservationsPage.mockReturnValue({...defaultMockData, selectedEventId: 'active-event', isGeneralMode: false, searchedData: [], allDisplayData: [], reservations: []});
        mockUseLocation.mockReturnValue({pathname: '/operations/reservations/add', search: '?mode=restaurant', hash: '', state: null, key: 'add'});
        renderReservationsPage();
        expect(screen.getByTestId('mock-form-dialog')).toHaveAttribute('data-event-id', 'active-event');
        expect(screen.queryByTestId('restaurant-booking-dialog')).not.toBeInTheDocument();
    });

    test('keeps the selected event when opening and closing Add', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData, selectedEventId: 'other-event', reservations: [], searchedData: [], allDisplayData: [],
        });
        renderReservationsPage({pathname: '/operations/reservations'});
        fireEvent.click(screen.getByText('Add Reservation'));
        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations/add?eventId=other-event');

        mockUseLocation.mockReturnValue({
            pathname: '/operations/reservations/add', search: '?eventId=other-event', hash: '', state: null, key: 'add',
        });
        renderReservationsPage();
        fireEvent.click(screen.getByTestId('mock-form-close'));
        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations?eventId=other-event');
    });

    test('redirects to base route when reservationId does not match any reservation', () => {
        renderReservationsPage({
            params: {reservationId: 'nonexistent-id'},
            pathname: '/operations/reservations/nonexistent-id/edit',
        });

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations', {replace: true});
    });

    test('does not open edit dialog during loading even if reservationId is in URL', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            isLoading: true,
        });

        renderReservationsPage({
            params: {reservationId: 'res-1'},
            pathname: '/operations/reservations/res-1/edit',
        });

        expect(screen.queryByTestId('mock-form-dialog')).not.toBeInTheDocument();
    });
});

describe('ReservationsPage — route-based detail modal', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseReservationsPage.mockReturnValue({...defaultMockData});
        mockUseParams.mockReturnValue({});
        mockUseLocation.mockReturnValue({pathname: '/', search: '', hash: '', state: null, key: 'default'});
    });

    test('opens detail modal when URL ends with /details and reservationId matches', () => {
        renderReservationsPage({
            params: {reservationId: 'res-1'},
            pathname: '/operations/reservations/res-1/details',
        });

        expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    test('does not open detail modal when reservationId does not match', () => {
        renderReservationsPage({
            params: {reservationId: 'nonexistent'},
            pathname: '/operations/reservations/nonexistent/details',
        });

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    test('detail modal close navigates to /operations/reservations', () => {
        renderReservationsPage({
            params: {reservationId: 'res-1'},
            pathname: '/operations/reservations/res-1/details',
        });

        const closeButton = screen.getByRole('button', {name: 'Close'});
        fireEvent.click(closeButton);

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
    });

    test('does not open edit dialog in details mode', () => {
        renderReservationsPage({
            params: {reservationId: 'res-1'},
            pathname: '/operations/reservations/res-1/details',
        });

        expect(screen.queryByTestId('mock-form-dialog')).not.toBeInTheDocument();
    });

    test('handleCheckIn navigates back to /operations/reservations', () => {
        renderReservationsPage({
            params: {reservationId: 'res-1'},
            pathname: '/operations/reservations/res-1/details',
        });

        const checkInButton = screen.getByRole('button', {name: 'Check'});
        fireEvent.click(checkInButton);

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
    });

    test('detail modal resolves floor map for a past-active event appended to selector events', () => {
        // Past-active event is filtered out of `events` (dropdown), so the floor-map
        // lookup must fall back to the appended activeEvent — even when `events` is empty.
        const pastActive = {
            id: 'past-1',
            name: 'Past Active',
            isActive: true,
            startDate: '2020-01-01',
            floorMapSnapshotId: 'fm-1',
        };
        const detailReservation: ReservationDisplayData = {
            id: 'res-past',
            eventId: 'past-1',
            tableId: 'table-1',
            time: '19:00',
            guestName: 'Past Guest',
            guestPhone: '—',
            guestEmail: '—',
            guestTags: [],
            tableLabel: 'T1',
            tag: null,
            creatorName: '—',
            partySize: 4,
            status: 'confirmed',
            notes: '',
            createdAt: '',
            guestsCount: 4,
            date: 'Aug 26, 2026',
            reservationNumber: 'res-past',
        };
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            activeEvent: pastActive,
            hasActiveEvent: true,
            showEventFilter: true,
            selectedEventId: 'past-1',
            isGeneralMode: false,
            events: [],
            searchedData: [detailReservation],
            allDisplayData: [detailReservation],
            reservations: [mockReservation],
        });

        renderReservationsPage({
            params: {reservationId: 'res-past'},
            pathname: '/operations/reservations/res-past/details',
        });

        // floorMapId resolved from the appended activeEvent → floor-plan action renders
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /view table on a floor/i})).toBeInTheDocument();
    });
});

describe('ReservationsPage — interactions', () => {
    function displayRes(id: string, guestName: string): ReservationDisplayData {
        return {
            id,
            eventId: 'evt-1',
            tableId: 'table-1',
            time: '19:00',
            guestName,
            guestPhone: '—',
            guestEmail: '—',
            guestTags: [],
            tableLabel: 'T1',
            tag: null,
            creatorName: '—',
            partySize: 4,
            status: 'confirmed',
            notes: '',
            createdAt: '',
            guestsCount: 4,
            date: 'Aug 26, 2026',
            reservationNumber: id,
        };
    }

    function renderWithData(
        id: string,
        guestName: string,
        extra: Record<string, unknown> = {}
    ) {
        const data = displayRes(id, guestName);
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            events: [{id: 'evt-1', name: 'Event One', isActive: false}] as Event[],
            selectedEventId: 'evt-1',
            isGeneralMode: false,
            searchedData: [data],
            allDisplayData: [data],
            reservations: [mockReservation],
            ...extra,
        });
        renderReservationsPage();
        return data;
    }

    beforeEach(() => {
        vi.clearAllMocks();
        mockUseReservationsPage.mockReturnValue({...defaultMockData});
        mockUseParams.mockReturnValue({});
        mockUseLocation.mockReturnValue({pathname: '/', search: '', hash: '', state: null, key: 'default'});
        // Every reservations bit granted — the RBAC cases in this describe
        // narrow it, and the reset keeps that narrowing from leaking onwards.
        mockGate.actions = new Set<number>([1, 2, 4, 8]);
    });

    test('back button navigates back', () => {
        renderReservationsPage();

        fireEvent.click(screen.getByLabelText('Go back'));

        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    test('back button navigates back during loading state', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            isLoading: true,
        });

        renderReservationsPage();

        fireEvent.click(screen.getByLabelText('Go back'));

        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    test('clicking a desktop table row navigates to details', () => {
        const data = renderWithData('res-1', 'Guest One');

        fireEvent.click(screen.getByText('Guest One'));

        expect(mockNavigate).toHaveBeenCalledWith(`/operations/reservations/${data.id}/details`);
    });

    test.each(['waiting', 'checked_in'] as const)('preserves %s and the event when opening and closing edit', (tab) => {
        const search = '?eventId=evt-1';
        mockUseLocation.mockReturnValue({pathname: '/operations/reservations', search, hash: '', state: null, key: 'list'});
        renderWithData('res-1', 'Guest One', {activeTab: tab});

        fireEvent.click(screen.getByLabelText('Actions for Guest One'));
        fireEvent.click(screen.getByText('Edit'));
        expect(mockNavigate).toHaveBeenCalledWith(`/operations/reservations/res-1/edit${search}`);

        mockUseLocation.mockReturnValue({pathname: '/operations/reservations/res-1/edit', search, hash: '', state: null, key: 'edit'});
        renderReservationsPage({params: {reservationId: 'res-1'}});
        fireEvent.click(screen.getByTestId('mock-form-close'));
        expect(mockNavigate).toHaveBeenCalledWith(`/operations/reservations${search}`);
    });

    test('edit action navigates to the reservation edit route', () => {
        renderWithData('res-1', 'Guest One');

        fireEvent.click(screen.getByLabelText('Actions for Guest One'));
        fireEvent.click(screen.getByText('Edit'));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations/res-1/edit');
    });

    // ── Phase 2 RBAC: hidden, not disabled ──

    // Given only the reservations READ bit
    // When the page renders with data
    // Then the Add button is absent and the row write menu never appears
    test('hides Add, Edit and Delete without the reservations write bits', () => {
        mockGate.actions = new Set<number>([1]); // READ only
        renderWithData('res-1', 'Guest One');

        expect(screen.queryByText('Add Reservation')).not.toBeInTheDocument();

        // The row menu is the only carrier of Edit/Delete, and it holds nothing
        // else — so it is withheld outright rather than opening empty
        expect(screen.queryByLabelText('Actions for Guest One')).not.toBeInTheDocument();
        expect(screen.queryByText('Edit')).not.toBeInTheDocument();
        expect(screen.queryByRole('menuitem', {name: 'Delete'})).not.toBeInTheDocument();
    });

    // Given the reservations UPDATE bit but not DELETE
    // When the row action menu opens
    // Then Edit is present and Delete is absent
    test('keeps Edit but hides Delete when only the UPDATE bit is granted', () => {
        mockGate.actions = new Set<number>([1, 2, 4]); // READ + CREATE + UPDATE
        renderWithData('res-1', 'Guest One');

        fireEvent.click(screen.getByLabelText('Actions for Guest One'));

        expect(screen.getByText('Edit')).toBeInTheDocument();
        expect(screen.queryByRole('menuitem', {name: 'Delete'})).not.toBeInTheDocument();
    });

    // Given the reservations DELETE bit but not UPDATE
    // When the row action menu opens
    // Then Delete is present and Edit is absent
    test('keeps Delete but hides Edit when only the DELETE bit is granted', () => {
        mockGate.actions = new Set<number>([1, 2, 8]); // READ + CREATE + DELETE
        renderWithData('res-1', 'Guest One');

        fireEvent.click(screen.getByLabelText('Actions for Guest One'));

        expect(screen.getByRole('menuitem', {name: 'Delete'})).toBeInTheDocument();
        expect(screen.queryByText('Edit')).not.toBeInTheDocument();
    });

    // The row is a whole-cell tap target for the READ view, so losing the
    // write menu must not cost the viewer their way into the details.
    test('given no write bits, when the row is clicked, then it still opens the details view', () => {
        mockGate.actions = new Set<number>([1]); // READ only
        renderWithData('res-1', 'Guest One');

        fireEvent.click(screen.getByText('Guest One'));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations/res-1/details');
    });

    // FIX-3: the detail modal's "View floor plan" action navigates to the floor
    // editor, where the reservation's table is placed. It was ungated, so a
    // READ-only reservations role was handed that surface. The page now wires
    // its existing `canUpdateReservation` bit down to the modal.
    test('hides the floor-plan action in the detail modal without the reservations UPDATE bit', () => {
        mockGate.actions = new Set<number>([1]); // READ only

        // The fixture mirrors the "resolves floor map" case above: a past-active
        // event carrying the floor-map snapshot plus a `res-past` reservation
        // with a tableId. `defaultMockData` only knows `res-1`, so without this
        // override the modal would have no reservation to render at all. With it,
        // the modal WOULD show "view table on a floor" if the UPDATE bit were
        // granted — the gate is exactly what hides it.
        const pastActive = {
            id: 'past-1',
            name: 'Past Active',
            isActive: true,
            startDate: '2020-01-01',
            floorMapSnapshotId: 'fm-1',
        };
        const pastReservation: ReservationDisplayData = {
            id: 'res-past',
            eventId: 'past-1',
            tableId: 'table-1',
            time: '19:00',
            guestName: 'Past Guest',
            guestPhone: '—',
            guestEmail: '—',
            guestTags: [],
            tableLabel: 'T1',
            tag: null,
            creatorName: '—',
            partySize: 4,
            status: 'confirmed',
            notes: '',
            createdAt: '',
            guestsCount: 4,
            date: 'Aug 26, 2026',
            reservationNumber: 'res-past',
        };
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            activeEvent: pastActive,
            hasActiveEvent: true,
            selectedEventId: 'past-1',
            isGeneralMode: false,
            events: [],
            searchedData: [pastReservation],
            allDisplayData: [pastReservation],
        });

        renderReservationsPage({
            params: {reservationId: 'res-past'},
            pathname: '/operations/reservations/res-past/details',
        });

        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(
            screen.queryByRole('button', {name: /view table on a floor/i})
        ).not.toBeInTheDocument();
    });

    // Given the reservations CREATE bit is absent
    // When the page renders
    // Then the Add button is absent but the search box still works
    test('hides the Add button without the reservations CREATE bit', () => {
        mockGate.actions = new Set<number>([1, 4, 8]); // READ + UPDATE + DELETE
        renderWithData('res-1', 'Guest One');

        expect(screen.queryByText('Add Reservation')).not.toBeInTheDocument();
        // The read affordances are untouched by the missing CREATE bit
        expect(screen.getAllByPlaceholderText('Search reservations...').length).toBeGreaterThan(0);
    });

    // The card list is a separate render path from the table, so the write
    // affordances must be withheld on both.
    test('hides the card action menu on mobile without the reservations write bits', () => {
        mockGate.actions = new Set<number>([1]); // READ only
        renderWithData('res-1', 'Guest One', {isMobile: true});

        // The card menu is the only carrier of Edit/Delete, and it holds nothing
        // else — so it is withheld outright rather than opening empty
        expect(screen.queryByLabelText('Actions for Guest One')).not.toBeInTheDocument();
        expect(screen.queryByText('Edit')).not.toBeInTheDocument();
        expect(screen.queryByRole('menuitem', {name: 'Delete'})).not.toBeInTheDocument();
        // And the card still carries the read content
        expect(screen.getByText('Guest One')).toBeInTheDocument();
    });

    test('keeps the card action menu on mobile with the reservations write bits', () => {
        renderWithData('res-1', 'Guest One', {isMobile: true});

        fireEvent.click(screen.getByLabelText('Actions for Guest One'));

        expect(screen.getByText('Edit')).toBeInTheDocument();
        expect(screen.getByRole('menuitem', {name: 'Delete'})).toBeInTheDocument();
    });

    test('keeps Edit but hides Delete in the mobile card menu when only UPDATE is granted', () => {
        mockGate.actions = new Set<number>([1, 2, 4]); // READ + CREATE + UPDATE
        renderWithData('res-1', 'Guest One', {isMobile: true});

        fireEvent.click(screen.getByLabelText('Actions for Guest One'));

        expect(screen.getByText('Edit')).toBeInTheDocument();
        expect(screen.queryByRole('menuitem', {name: 'Delete'})).not.toBeInTheDocument();
    });

    test('keeps Delete but hides Edit in the mobile card menu when only DELETE is granted', () => {
        mockGate.actions = new Set<number>([1, 2, 8]); // READ + CREATE + DELETE
        renderWithData('res-1', 'Guest One', {isMobile: true});

        fireEvent.click(screen.getByLabelText('Actions for Guest One'));

        expect(screen.getByRole('menuitem', {name: 'Delete'})).toBeInTheDocument();
        expect(screen.queryByText('Edit')).not.toBeInTheDocument();
    });

    test('delete action opens confirm dialog and confirms', () => {
        renderWithData('res-1', 'Guest One');

        fireEvent.click(screen.getByLabelText('Actions for Guest One'));
        fireEvent.click(screen.getByRole('menuitem', {name: 'Delete'}));

        expect(screen.getByText('Delete Reservation?')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));

        expect(mockDeleteMutate).toHaveBeenCalledWith('res-1');
    });

    test('delete confirm dialog cancel dismisses without deleting', () => {
        renderWithData('res-1', 'Guest One');

        fireEvent.click(screen.getByLabelText('Actions for Guest One'));
        fireEvent.click(screen.getByRole('menuitem', {name: 'Delete'}));

        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

        expect(mockDeleteMutate).not.toHaveBeenCalled();
    });

    test('delete dialog closes on escape without deleting', () => {
        renderWithData('res-1', 'Guest One');

        fireEvent.click(screen.getByLabelText('Actions for Guest One'));
        fireEvent.click(screen.getByRole('menuitem', {name: 'Delete'}));

        const dialog = screen.getByText('Delete Reservation?').closest('[role="presentation"], [role="dialog"]');
        expect(dialog).not.toBeNull();
        fireEvent.keyDown(dialog as Element, {key: 'Escape', code: 'Escape'});

        // onClose cleared the pending reservation id, so confirming does nothing
        fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
        expect(mockDeleteMutate).not.toHaveBeenCalled();
    });

    test('mobile renders reservation cards and card edits navigate', () => {
        renderWithData('res-1', 'Guest One', {isMobile: true});

        expect(screen.getByText('Guest One')).toBeInTheDocument();

        fireEvent.click(screen.getByLabelText('Actions for Guest One'));
        fireEvent.click(screen.getByText('Edit'));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations/res-1/edit');
    });

    test('mobile card click navigates to details', () => {
        const data = renderWithData('res-1', 'Guest One', {isMobile: true});

        fireEvent.click(screen.getByText('Guest One'));

        expect(mockNavigate).toHaveBeenCalledWith(`/operations/reservations/${data.id}/details`);
    });

    test('mobile bottom nav overview navigates to dashboard', () => {
        renderWithData('res-1', 'Guest One', {isMobile: true});

        fireEvent.click(screen.getByTestId('mock-overview-btn'));

        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    test('mobile bottom nav events navigates to events page', () => {
        renderWithData('res-1', 'Guest One', {isMobile: true});

        fireEvent.click(screen.getByTestId('mock-events-btn'));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');
    });

    test('mobile bottom nav reservations navigates to reservations page', () => {
        renderWithData('res-1', 'Guest One', {isMobile: true});

        fireEvent.click(screen.getByTestId('mock-reservations-btn'));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
    });

    test('mobile bottom nav menu toggles drawer', () => {
        renderWithData('res-1', 'Guest One', {isMobile: true});

        fireEvent.click(screen.getByTestId('mock-menu-btn'));

        expect(mockToggleDrawer).toHaveBeenCalledTimes(1);
    });

    test('empty event reservations shows no-reservations empty state', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            selectedEventId: 'evt-1',
            isGeneralMode: false,
            searchedData: [],
            allDisplayData: [],
        });

        renderReservationsPage();

        expect(screen.getByText('No reservations found')).toBeInTheDocument();
        expect(screen.getByText('No reservations for this event yet.')).toBeInTheDocument();
    });

    test('no-results status filter empty copy says status filter', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            selectedEventId: 'evt-1',
            isGeneralMode: false,
            searchedData: [],
            allDisplayData: [mockReservation] as unknown as ReservationDisplayData[],
            searchQuery: '',
        });

        renderReservationsPage();

        expect(screen.getByText('No reservations found')).toBeInTheDocument();
        expect(screen.getByText('Try adjusting the status filter.')).toBeInTheDocument();
        expect(screen.queryByText('Try adjusting the tab filter.')).not.toBeInTheDocument();
    });
});

describe('ReservationsPage — mobile filters sheet', () => {
    const sheetReservation: ReservationDisplayData = {
        id: 'res-1',
        eventId: 'event-1',
        tableId: 'table-1',
        time: '20:00',
        guestName: 'Maria Schmidt',
        guestPhone: '+43 1 234 5678',
        guestEmail: 'maria@example.com',
        guestTags: [],
        tableLabel: 'Table 1',
        tag: null,
        creatorName: 'Test User',
        partySize: 2,
        status: 'confirmed',
        notes: '',
        createdAt: '',
        guestsCount: 2,
        date: 'Dec 1, 2026',
        reservationNumber: 'res-1',
    };

    // MUI keeps the exited Drawer paper mounted through its transition in jsdom,
    // so "dismissed" is asserted via the Modal's aria-hidden state (as in the
    // existing close-control test) rather than DOM removal.
    function expectSheetDismissed(): void {
        const sheets = screen.queryAllByTestId('reservations-filters-sheet');

        expect(sheets.every((sheet) => sheet.closest('[role="presentation"]')?.getAttribute('aria-hidden') === 'true')).toBe(true);
    }

    async function findOpenSheet(): Promise<HTMLElement> {
        const sheets = await screen.findAllByTestId('reservations-filters-sheet');
        const openSheet = sheets.find((sheet) => sheet.closest('[role="presentation"]')?.getAttribute('aria-hidden') !== 'true');

        expect(openSheet).toBeDefined();

        return openSheet as HTMLElement;
    }

    async function openSheet(): Promise<HTMLElement> {
        fireEvent.click(screen.getByTestId('reservations-filters-open'));

        return findOpenSheet();
    }

    async function expectSheetResetAfterEarlyReturn(
        earlyReturn: Record<string, unknown>,
        {recovery = {}, onEarly}: {recovery?: Record<string, unknown>; onEarly?: () => void} = {}
    ): Promise<void> {
        const carried = {
            ...defaultMockData,
            isMobile: true,
            searchQuery: 'Maria',
            selectedEventId: 'event-1',
            events: [{id: 'event-1', name: 'Event One', isActive: false}] as Event[],
            searchedData: [sheetReservation],
            allDisplayData: [sheetReservation],
        };
        mockUseReservationsPage.mockReturnValue(carried);
        const view = renderReservationsPage();

        await openSheet();
        expect(screen.getByTestId('reservations-filters-open')).toHaveAttribute('aria-expanded', 'true');

        mockUseReservationsPage.mockReturnValue({...carried, ...earlyReturn});
        act(() => view.rerender(pageElement()));
        await waitFor(expectSheetDismissed);
        expect(screen.queryByTestId('reservations-filters-open')).not.toBeInTheDocument();
        onEarly?.();

        mockUseReservationsPage.mockReturnValue({...carried, ...recovery});
        act(() => view.rerender(pageElement()));
        expect(screen.getByTestId('reservations-filters-open')).toHaveAttribute('aria-expanded', 'false');
        expectSheetDismissed();

        const sheet = await openSheet();
        expect(within(within(sheet).getByTestId('reservations-sheet-search')).getByRole('textbox')).toHaveValue('Maria');
        expect(within(sheet).getByTestId('reservations-event-filter')).toHaveValue('event-1');
        view.unmount();
    }

    beforeEach(() => {
        vi.clearAllMocks();
        mockUseReservationsPage.mockReturnValue({...defaultMockData});
        mockUseParams.mockReturnValue({});
        mockUseLocation.mockReturnValue({pathname: '/', search: '', hash: '', state: null, key: 'default'});
        mockGate.resources = new Set<string>(['reservations']);
        mockGate.actions = new Set<number>([1, 2, 4, 8]);
    });

    test('given a mobile viewport, when the page renders, then a left-aligned 44px Filters trigger sits beside the icon-and-label Add button', () => {
        mockUseReservationsPage.mockReturnValue({...defaultMockData, isMobile: true});

        renderReservationsPage();

        const trigger = screen.getByTestId('reservations-filters-open');
        const label = within(trigger).getByText('Filters');
        const labelBox = label.parentElement as HTMLElement;
        const addButton = screen.getByText('Add Reservation').closest('button') as HTMLElement;

        expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
        expect(trigger).toHaveAttribute('aria-expanded', 'false');
        expect(trigger).toHaveStyle({height: '44px', borderRadius: '16px', justifyContent: 'space-between'});
        expect(labelBox).toHaveStyle({textAlign: 'left', minWidth: 0});
        expect(within(trigger).queryByText('•')).not.toBeInTheDocument();
        expect(within(trigger).queryByText('Search and Event')).not.toBeInTheDocument();
        expect(trigger.querySelectorAll('svg')).toHaveLength(2);
        expect(trigger.parentElement).toContainElement(addButton);
        expect(addButton).toHaveTextContent('Add Reservation');
        expect(addButton.querySelectorAll('svg')).toHaveLength(1);
        expect(screen.queryByTestId('search-mobile')).not.toBeInTheDocument();
        expect(screen.queryByTestId('search-desktop')).not.toBeInTheDocument();
    });

    test('given an sm+ viewport, when the page renders, then the legacy desktop tools stay unchanged with no trigger or sheet', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            events: [{id: 'event-1', name: 'Event One', isActive: false}] as Event[],
        });
        renderReservationsPage();

        expect(screen.getByTestId('search-mobile')).toBeInTheDocument();
        expect(screen.getByTestId('search-desktop')).toBeInTheDocument();
        expect(screen.queryByTestId('reservations-filters-open')).not.toBeInTheDocument();
        expect(screen.queryByTestId('reservations-filters-sheet')).not.toBeInTheDocument();
        expect(document.querySelectorAll('select')).toHaveLength(0);

        fireEvent.mouseDown(screen.getByRole('combobox'));
        expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    test('given CREATE is revoked, when both viewports render, then Add is hidden from the header on each', async () => {
        mockGate.actions = new Set<number>([1]); // READ only
        mockUseReservationsPage.mockReturnValue({...defaultMockData, isMobile: true});
        const view = renderReservationsPage();

        expect(screen.queryByText('Add Reservation')).not.toBeInTheDocument();
        expect(screen.getByTestId('reservations-filters-open')).toBeInTheDocument();

        mockUseReservationsPage.mockReturnValue({...defaultMockData, isMobile: false});
        act(() => view.rerender(pageElement()));

        expect(screen.queryByText('Add Reservation')).not.toBeInTheDocument();
        expect(screen.queryByTestId('reservations-filters-open')).not.toBeInTheDocument();
        await waitFor(() => expect(screen.queryByTestId('reservations-filters-sheet')).not.toBeInTheDocument());
    });

    test('given a mobile viewport, when Filters is tapped, then a labelled dialog with sheet chrome opens', async () => {
        mockUseReservationsPage.mockReturnValue({...defaultMockData, isMobile: true});

        renderReservationsPage();
        const sheet = await openSheet();
        const heading = within(sheet).getByRole('heading', {name: 'Reservation Filters'});
        const handle = sheet.querySelector('[aria-hidden="true"]') as HTMLElement;

        expect(screen.getByTestId('reservations-filters-open')).toHaveAttribute('aria-expanded', 'true');
        expect(sheet).toHaveAttribute('role', 'dialog');
        expect(sheet).toHaveAccessibleName('Reservation Filters');
        expect(sheet).toHaveAttribute('aria-labelledby', 'reservations-filters-title');
        expect(heading).toHaveAttribute('id', 'reservations-filters-title');
        expect(within(sheet).getByRole('button', {name: 'Close filters'})).toBeInTheDocument();
        expect(handle).toHaveStyle({width: '48px', height: '5px', borderRadius: '8px', marginBottom: '12px'});

        // jsdom does not expose emotion CSS injected into a portal's paper slot
        // through getComputedStyle, so verify the emitted declaration directly.
        const emotionClass = Array.from(sheet.classList).find((className) => className.startsWith('css-'));
        const paperCss = Array.from(document.querySelectorAll('style'))
            .map((node) => node.textContent ?? '')
            .find((css) => emotionClass && css.includes(`.${emotionClass}{`)) ?? '';

        expect(paperCss).toContain(`background-color:${appTheme.palette.backgroundApp}`);
        expect(paperCss).toContain('border-top:1px solid');
        expect(paperCss).toContain(`border-color:${appTheme.palette.divider}`);
        expect(paperCss).toContain(appTheme.shadows[24]);
        expect(paperCss).toContain('border-top-left-radius:20px');
        expect(paperCss).toContain('border-top-right-radius:20px');
        expect(paperCss).toContain('max-height:min(92dvh, calc(100dvh - 12px))');
        expect(sheet).toHaveStyle({display: 'flex', overflow: 'hidden'});
    });

    test('given an open sheet, then Search owns its line above a row holding only the native Event picker', async () => {
        mockUseReservationsPage.mockReturnValue({...defaultMockData, isMobile: true});

        renderReservationsPage();
        const sheet = await openSheet();
        const searchField = within(sheet).getByTestId('reservations-sheet-search');
        const row = within(sheet).getByTestId('reservations-filter-row');
        const content = searchField.parentElement as HTMLElement;
        const order = Array.from(sheet.querySelectorAll(
            '[data-testid="reservations-sheet-search"], [data-testid="reservations-filter-row"]'
        )).map((element) => element.getAttribute('data-testid'));
        const select = within(row).getByTestId('reservations-event-filter');

        expect(order).toEqual(['reservations-sheet-search', 'reservations-filter-row']);
        expect(content).toHaveStyle({display: 'flex', gap: '12px'});

        // jsdom does not resolve env()/max(), so assert the emitted fallback-pair order.
        const contentClass = Array.from(content.classList).find((className) => className.startsWith('css-'));
        const contentCss = Array.from(document.querySelectorAll('style'))
            .map((node) => node.textContent ?? '')
            .find((css) => contentClass && css.includes(`.${contentClass}{`)) ?? '';
        const fallbackIndex = contentCss.indexOf('padding-bottom:80px');
        const liftIndex = contentCss.indexOf('padding-bottom:max(80px, calc(64px + env(safe-area-inset-bottom)))');

        expect(contentCss).toContain('padding:16px');
        expect(contentCss).toContain('flex-direction:column');
        expect(fallbackIndex).toBeGreaterThanOrEqual(0);
        expect(liftIndex).toBeGreaterThan(fallbackIndex);
        expect(contentCss).not.toContain('margin-bottom:');
        expect(row).toHaveStyle({display: 'flex', flexDirection: 'row', gap: '12px', width: '100%', minWidth: 0});
        expect(within(row).getAllByRole('combobox')).toEqual([select]);
        expect(select.tagName).toBe('SELECT');
        expect(within(row).queryByRole('textbox')).not.toBeInTheDocument();
        expect(within(row).queryByRole('button')).not.toBeInTheDocument();
        expect(within(row).queryByText(/Apply|Reset|•/)).not.toBeInTheDocument();
        expect(row.contains(within(searchField).getByRole('textbox'))).toBe(false);
        expect(within(sheet).queryByRole('listbox')).not.toBeInTheDocument();
        expect(sheet.querySelector('.MuiSelect-icon')).toBeNull();
        expect(sheet.querySelector('[style*="backdrop-filter"], [style*="backdropFilter"]')).toBeNull();
    });

    test('given an open sheet, when the close control, backdrop or Escape is used, then the sheet closes', async () => {
        mockUseReservationsPage.mockReturnValue({...defaultMockData, isMobile: true});

        renderReservationsPage();
        const trigger = screen.getByTestId('reservations-filters-open');
        let sheet = await openSheet();

        fireEvent.click(within(sheet).getByRole('button', {name: 'Close filters'}));
        await waitFor(() => expect(sheet.closest('[role="presentation"]')).toHaveAttribute('aria-hidden', 'true'));
        expect(trigger).toHaveAttribute('aria-expanded', 'false');

        sheet = await openSheet();
        const backdrop = sheet.parentElement?.querySelector('.MuiBackdrop-root') ?? document.querySelector('.MuiBackdrop-root');
        expect(backdrop).not.toBeNull();
        fireEvent.click(backdrop as Element);
        await waitFor(() => expect(sheet.closest('[role="presentation"]')).toHaveAttribute('aria-hidden', 'true'));
        expect(trigger).toHaveAttribute('aria-expanded', 'false');

        sheet = await openSheet();
        fireEvent.keyDown(sheet, {key: 'Escape'});
        await waitFor(() => expect(sheet.closest('[role="presentation"]')).toHaveAttribute('aria-hidden', 'true'));
        expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    test('given an open sheet, when the viewport crosses sm and returns, then state resets without clearing filter values', async () => {
        const carried = {
            ...defaultMockData,
            isMobile: true,
            searchQuery: 'Maria',
            selectedEventId: 'event-1',
            events: [{id: 'event-1', name: 'Event One', isActive: false}] as Event[],
            searchedData: [sheetReservation],
            allDisplayData: [sheetReservation],
        };
        mockUseReservationsPage.mockReturnValue(carried);
        const view = renderReservationsPage();

        await openSheet();
        expect(screen.getByTestId('reservations-filters-open')).toHaveAttribute('aria-expanded', 'true');

        mockUseReservationsPage.mockReturnValue({...carried, isMobile: false});
        act(() => view.rerender(pageElement()));

        expect(screen.queryByTestId('reservations-filters-open')).not.toBeInTheDocument();
        await waitFor(() => expect(screen.queryByTestId('reservations-filters-sheet')).not.toBeInTheDocument());
        expect(screen.getByTestId('search-mobile')).toBeInTheDocument();
        expect(document.querySelectorAll('select')).toHaveLength(0);

        mockUseReservationsPage.mockReturnValue(carried);
        act(() => view.rerender(pageElement()));

        expect(screen.getByTestId('reservations-filters-open')).toHaveAttribute('aria-expanded', 'false');
        const sheet = await openSheet();

        expect(within(within(sheet).getByTestId('reservations-sheet-search')).getByRole('textbox')).toHaveValue('Maria');
        expect(within(sheet).getByTestId('reservations-event-filter')).toHaveValue('event-1');
    });

    test('given showEventFilter false, when both viewports render, then no Event selector appears but search and Add remain', async () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            isMobile: true,
            showEventFilter: false,
        });
        const view = renderReservationsPage();
        const sheet = await openSheet();

        expect(within(sheet).queryByTestId('reservations-event-filter')).not.toBeInTheDocument();
        expect(within(sheet).queryByTestId('reservations-filter-row')).not.toBeInTheDocument();
        expect(within(sheet).getByTestId('reservations-sheet-search')).toBeInTheDocument();
        expect(screen.getByTestId('reservations-filters-open')).toBeInTheDocument();
        expect(screen.getByText('Add Reservation')).toBeInTheDocument();

        mockUseReservationsPage.mockReturnValue({...defaultMockData, showEventFilter: false});
        act(() => view.rerender(pageElement()));
        await waitFor(() => expect(screen.queryByTestId('reservations-filters-sheet')).not.toBeInTheDocument());

        expect(screen.queryByTestId('reservations-filters-open')).not.toBeInTheDocument();
        expect(screen.queryByText('Select event')).not.toBeInTheDocument();
        expect(screen.getByTestId('search-mobile')).toBeInTheDocument();
        expect(screen.getByTestId('search-desktop')).toBeInTheDocument();
        expect(screen.getByText('Add Reservation')).toBeInTheDocument();
    });

    test('given an open sheet, when search or native Event changes, then page setters receive the values immediately', async () => {
        const setSearchQuery = vi.fn();
        const setSelectedEventId = vi.fn();
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            isMobile: true,
            events: [{id: 'event-9', name: 'Event Nine', startDate: '2099-01-01'}] as Event[],
            setSearchQuery,
            setSelectedEventId,
        });

        renderReservationsPage();
        const sheet = await openSheet();
        const searchInput = within(within(sheet).getByTestId('reservations-sheet-search')).getByRole('textbox');
        const select = within(sheet).getByTestId('reservations-event-filter');

        fireEvent.change(searchInput, {target: {value: 'Maria'}});
        expect(setSearchQuery).toHaveBeenCalledWith('Maria');

        fireEvent.change(select, {target: {value: 'event-9'}});
        expect(setSelectedEventId).toHaveBeenCalledWith('event-9');

        fireEvent.change(select, {target: {value: ''}});
        expect(setSelectedEventId).toHaveBeenCalledTimes(1);
        expect(within(sheet).queryByRole('button', {name: /apply|reset/i})).not.toBeInTheDocument();
    });

    test('given a past-active event absent from the filtered list, when the native picker renders, then it is appended', async () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            isMobile: true,
            activeEvent: {
                id: 'past-1',
                name: 'Past Active',
                startDate: '2020-01-01',
                isActive: true,
            },
            hasActiveEvent: true,
            showEventFilter: true,
            selectedEventId: 'past-1',
            events: [],
            searchedData: [],
            allDisplayData: [],
        });

        renderReservationsPage();
        const sheet = await openSheet();
        const options = within(within(sheet).getByTestId('reservations-event-filter')).getAllByRole('option');

        expect(options.map((option) => option.textContent)).toEqual([
            'Select event',
            'Past Active — Today',
        ]);
        expect(options[1]).toHaveValue('past-1');
    });

    test('given a status-card filter, then cards stay outside the sheet and follow hook state on both viewports', async () => {
        const setActiveTab = vi.fn();
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            isMobile: true,
            activeTab: 'upcoming',
            setActiveTab,
        });
        const view = renderReservationsPage();
        const sheet = await openSheet();

        expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
        expect(screen.queryByRole('tab', {name: /Upcoming/})).not.toBeInTheDocument();
        expect(screen.queryByRole('tab', {name: /All/})).not.toBeInTheDocument();
        expect(within(sheet).queryByRole('button', {name: /Waiting/})).not.toBeInTheDocument();
        expect(screen.getByText('Pending')).toBeInTheDocument();
        expect(screen.getByText('Total')).toBeInTheDocument();

        const pendingCard = screen.getByText('Pending').closest('button') as HTMLElement;
        const totalCard = screen.getByText('Total').closest('button') as HTMLElement;
        expect(pendingCard).toHaveAttribute('aria-pressed', 'true');
        expect(totalCard).toHaveAttribute('aria-pressed', 'false');

        fireEvent.click(within(sheet).getByRole('button', {name: 'Close filters'}));
        await waitFor(() => expect(sheet.closest('[role="presentation"]')).toHaveAttribute('aria-hidden', 'true'));

        fireEvent.click(screen.getByRole('button', {name: /CHECKED/}));
        expect(setActiveTab).toHaveBeenCalledWith('checked_in');

        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            activeTab: 'checked_in',
            setActiveTab,
        });
        act(() => view.rerender(pageElement()));
        await waitFor(() => expect(screen.queryByTestId('reservations-filters-sheet')).not.toBeInTheDocument());

        expect(screen.getByRole('button', {name: /CHECKED/})).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', {name: /Total/})).toHaveAttribute('aria-pressed', 'false');

        fireEvent.click(screen.getByRole('button', {name: /Waiting/}));
        expect(setActiveTab).toHaveBeenLastCalledWith('waiting');
    });

    test('given loading, error or venue-error on mobile, then no trigger or sheet is rendered', () => {
        const earlyReturns = [
            {isLoading: true},
            {isError: true, errorMessage: 'Failed to load'},
            {venuesError: true},
        ];

        for (const earlyReturn of earlyReturns) {
            mockUseReservationsPage.mockReturnValue({
                ...defaultMockData,
                isMobile: true,
                ...earlyReturn,
            });
            const view = renderReservationsPage();

            expect(screen.queryByTestId('reservations-filters-open')).not.toBeInTheDocument();
            expect(screen.queryByTestId('reservations-filters-sheet')).not.toBeInTheDocument();
            expect(screen.queryByTestId('reservations-sheet-search')).not.toBeInTheDocument();

            view.unmount();
        }
    });

    test('given an open sheet, when loading replaces the success view and then resolves, then the sheet stays closed and filters survive', async () => {
        await expectSheetResetAfterEarlyReturn({isLoading: true});
    });

    test('given an open sheet, when the reservations query errors and then recovers, then the sheet stays closed and filters survive', async () => {
        await expectSheetResetAfterEarlyReturn({isError: true, errorMessage: 'Failed to load'});
    });

    test('given an open sheet, when the venue read fails and then recovers, then the sheet stays closed and filters survive', async () => {
        await expectSheetResetAfterEarlyReturn({venuesError: true});
    });

    test('given an open sheet, when Retry succeeds after a venue error, then the sheet stays closed and filters survive', async () => {
        const handleRefetch = vi.fn();

        await expectSheetResetAfterEarlyReturn(
            {venuesError: true, handleRefetch},
            {
                onEarly: () => {
                    fireEvent.click(screen.getByRole('button', {name: /retry/i}));
                    expect(handleRefetch).toHaveBeenCalledTimes(1);
                },
            }
        );
    });

    test('given an open sheet, when an add dialog route opens and closes, then the sheet state is reset without clearing filters', async () => {
        const carried = {
            ...defaultMockData,
            isMobile: true,
            searchQuery: 'Maria',
            selectedEventId: 'event-1',
            events: [{id: 'event-1', name: 'Event One', isActive: false}] as Event[],
            searchedData: [sheetReservation],
            allDisplayData: [sheetReservation],
        };
        mockUseReservationsPage.mockReturnValue(carried);
        const view = renderReservationsPage();

        await openSheet();
        expect(screen.getByTestId('reservations-filters-open')).toHaveAttribute('aria-expanded', 'true');

        mockUseLocation.mockReturnValue({pathname: '/operations/reservations/add', search: '', hash: '', state: null, key: 'add'});
        act(() => view.rerender(pageElement()));
        expect(screen.getByTestId('mock-form-dialog')).toBeInTheDocument();
        expect(screen.getByTestId('reservations-filters-open')).toHaveAttribute('aria-expanded', 'false');
        await waitFor(expectSheetDismissed);

        mockUseLocation.mockReturnValue({pathname: '/', search: '', hash: '', state: null, key: 'default'});
        act(() => view.rerender(pageElement()));
        expect(screen.getByTestId('reservations-filters-open')).toHaveAttribute('aria-expanded', 'false');
        expectSheetDismissed();
        const sheet = await openSheet();
        expect(within(within(sheet).getByTestId('reservations-sheet-search')).getByRole('textbox')).toHaveValue('Maria');
        expect(within(sheet).getByTestId('reservations-event-filter')).toHaveValue('event-1');
        view.unmount();
    });
});

describe('ReservationsPage — pagination', () => {
    function makeReservations(count: number): ReservationDisplayData[] {
        return Array.from({length: count}, (_, index) => ({
            id: `res-${index + 1}`,
            eventId: 'event-1',
            tableId: 'table-1',
            time: '19:00',
            guestName: `Guest ${index + 1}`,
            guestPhone: '—',
            guestEmail: '—',
            guestTags: [],
            tableLabel: 'T1',
            tag: null,
            creatorName: '—',
            partySize: 4,
            status: 'confirmed',
            notes: '',
            createdAt: '',
            guestsCount: 4,
            date: 'Aug 26, 2026',
            reservationNumber: `res-${index + 1}`,
        }));
    }

    function setReservations(count: number, extra: Record<string, unknown> = {}): ReservationDisplayData[] {
        const data = makeReservations(count);

        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            events: [
                {id: 'event-1', name: 'Event One', isActive: false},
                {id: 'event-2', name: 'Event Two', isActive: false},
            ] as Event[],
            selectedEventId: 'event-1',
            isGeneralMode: false,
            searchedData: data,
            allDisplayData: data,
            reservations: data.map((reservation) => ({...mockReservation, id: reservation.id})),
            ...extra,
        });

        return data;
    }

    function expectCurrentPage(pageNumber: number, hidden = false): void {
        const pagination = screen.getByRole('navigation', {name: 'Reservation pagination', hidden});

        expect(within(pagination).getByRole('button', {name: `page ${pageNumber}`, hidden: true}))
            .toHaveAttribute('aria-current', 'page');
    }

    async function openSheet(): Promise<HTMLElement> {
        fireEvent.click(screen.getByTestId('reservations-filters-open'));
        const sheets = await screen.findAllByTestId('reservations-filters-sheet');
        const openSheetElement = sheets.find(
            (sheet) => sheet.closest('[role="presentation"]')?.getAttribute('aria-hidden') !== 'true'
        );

        expect(openSheetElement).toBeDefined();

        return openSheetElement as HTMLElement;
    }

    /** Emotion rules generated for the pagination root, including media-query prefixes. */
    function paginationCss(pagination: HTMLElement): string {
        const emotionClass = Array.from(pagination.classList).find((name) => name.startsWith('css-'));

        if (!emotionClass) return '';

        const lines = Array.from(document.querySelectorAll('style[data-emotion]'))
            .map((tag) => tag.textContent ?? '')
            .join('\n')
            .replace(/}/g, '}\n')
            .split('\n');
        const chunks: string[] = [];
        let mediaPrefix = '';

        for (const line of lines) {
            const isMediaRule = line.trimStart().startsWith('@media');

            if (isMediaRule) mediaPrefix = line.slice(0, line.indexOf('{') + 1);

            if (line.includes(`.${emotionClass}`)) {
                chunks.push(`${isMediaRule ? '' : mediaPrefix}${line}}`);
            }
        }

        return chunks.join('\n');
    }

    beforeEach(() => {
        vi.clearAllMocks();
        mockUseReservationsPage.mockReturnValue({...defaultMockData});
        mockUseParams.mockReturnValue({});
        mockUseLocation.mockReturnValue({pathname: '/', search: '', hash: '', state: null, key: 'default'});
        mockGate.resources = new Set<string>(['reservations']);
        mockGate.actions = new Set<number>([1, 2, 4, 8]);
    });

    test('given ten reservations, when the page renders, then no pagination shows and all ten desktop rows remain', () => {
        setReservations(10);

        renderReservationsPage();

        expect(screen.queryByRole('navigation', {name: 'Reservation pagination'})).not.toBeInTheDocument();
        expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(11);
        expect(screen.getByText('Guest 1')).toBeInTheDocument();
        expect(screen.getByText('Guest 10')).toBeInTheDocument();
    });

    test('given eleven reservations, when page 2 is opened, then the eleventh result is the only row', () => {
        setReservations(11);

        renderReservationsPage();

        const pagination = screen.getByRole('navigation', {name: 'Reservation pagination'});
        expect(within(pagination).getByRole('button', {name: 'page 1'})).toHaveAttribute('aria-current', 'page');
        expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(11);
        expect(screen.queryByText('Guest 11')).not.toBeInTheDocument();

        fireEvent.click(within(pagination).getByRole('button', {name: 'Go to page 2'}));

        expect(screen.queryByText('Guest 1')).not.toBeInTheDocument();
        expect(screen.getByText('Guest 11')).toBeInTheDocument();
        expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
        expectCurrentPage(2);
    });

    test('given twenty-five reservations, when page 2 is opened, then exactly ten desktop rows show', () => {
        setReservations(25);

        renderReservationsPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

        expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(11);
        expect(screen.queryByText('Guest 10')).not.toBeInTheDocument();
        expect(screen.getByText('Guest 11')).toBeInTheDocument();
        expect(screen.getByText('Guest 20')).toBeInTheDocument();
        expect(screen.queryByText('Guest 21')).not.toBeInTheDocument();
    });

    test('given eleven reservations on mobile, when the pages are switched, then ten cards show per page and no table renders', () => {
        setReservations(11, {isMobile: true});

        renderReservationsPage();

        expect(screen.queryByRole('table')).not.toBeInTheDocument();
        expect(screen.getAllByText(/^Guest \d+$/)).toHaveLength(10);
        expect(screen.queryByText('Guest 11')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

        expect(screen.getAllByText(/^Guest \d+$/)).toHaveLength(1);
        expect(screen.getByText('Guest 11')).toBeInTheDocument();
        expectCurrentPage(2);
    });

    test('given page 3 of 25 reservations, when the list shrinks to 11, then render clamps to page 2 without an effect', () => {
        setReservations(25);
        const view = renderReservationsPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
        expect(screen.getByText('Guest 21')).toBeInTheDocument();

        setReservations(11);
        act(() => view.rerender(pageElement()));

        expect(screen.getByText('Guest 11')).toBeInTheDocument();
        expect(screen.queryByText('Guest 21')).not.toBeInTheDocument();
        expectCurrentPage(2);
    });

    test('given page 3 of 25 reservations, when the desktop search is typed and cleared, then both changes reset to page 1', () => {
        const setSearchQuery = vi.fn();
        setReservations(25, {searchQuery: 'Guest', setSearchQuery});
        renderReservationsPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
        expectCurrentPage(3);

        const search = within(screen.getByTestId('search-desktop')).getByRole('textbox');
        fireEvent.change(search, {target: {value: 'Guest 1'}});

        expect(setSearchQuery).toHaveBeenCalledWith('Guest 1');
        expectCurrentPage(1);

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
        fireEvent.click(within(screen.getByTestId('search-desktop')).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(setSearchQuery).toHaveBeenCalledWith('');
        expectCurrentPage(1);
    });

    test('given page 3 of 25 reservations on mobile, when the sheet search is typed and cleared, then both changes reset to page 1', async () => {
        const setSearchQuery = vi.fn();
        setReservations(25, {isMobile: true, searchQuery: 'Guest', setSearchQuery});
        renderReservationsPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
        const sheet = await openSheet();
        const search = within(within(sheet).getByTestId('reservations-sheet-search')).getByRole('textbox');

        fireEvent.change(search, {target: {value: 'Guest 1'}});

        expect(setSearchQuery).toHaveBeenCalledWith('Guest 1');
        expectCurrentPage(1, true);

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3', hidden: true}));
        fireEvent.click(within(within(sheet).getByTestId('reservations-sheet-search'))
            .getByRole('button', {name: 'Clear search', hidden: true}));

        expect(setSearchQuery).toHaveBeenCalledWith('');
        expectCurrentPage(1, true);
    });

    test('given page 3 of 30 reservations, when a status card is chosen and matches remain, then the page resets to 1', () => {
        const setActiveTab = vi.fn();
        setReservations(30, {setActiveTab});

        renderReservationsPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
        expectCurrentPage(3);

        fireEvent.click(screen.getByRole('button', {name: /CHECKED/}));

        expect(setActiveTab).toHaveBeenCalledWith('checked_in');
        expectCurrentPage(1);
        expect(screen.getByText('Guest 1')).toBeInTheDocument();
        expect(screen.queryByText('Guest 21')).not.toBeInTheDocument();
    });

    test('given page 3 of 25 reservations, when the desktop event picker changes, then the page resets to 1', () => {
        const setSelectedEventId = vi.fn();
        setReservations(25, {setSelectedEventId});

        renderReservationsPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
        fireEvent.mouseDown(screen.getByRole('combobox'));
        fireEvent.click(within(screen.getByRole('listbox')).getByText('Event Two'));

        expect(setSelectedEventId).toHaveBeenCalledWith('event-2');
        expectCurrentPage(1);
    });

    test('given page 3 of 25 reservations on mobile, when the sheet event picker changes, then the page resets to 1', async () => {
        const setSelectedEventId = vi.fn();
        setReservations(25, {isMobile: true, setSelectedEventId});
        renderReservationsPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
        const sheet = await openSheet();
        fireEvent.change(within(sheet).getByTestId('reservations-event-filter'), {target: {value: 'event-2'}});

        expect(setSelectedEventId).toHaveBeenCalledWith('event-2');
        expectCurrentPage(1, true);
    });

    test('given page 3 of 25 reservations, when the add dialog opens and closes, then the page is preserved', () => {
        setReservations(25);
        const view = renderReservationsPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));

        mockUseLocation.mockReturnValue({pathname: '/operations/reservations/add', search: '', hash: '', state: null, key: 'add'});
        act(() => view.rerender(pageElement()));
        expect(screen.getByTestId('mock-form-dialog')).toBeInTheDocument();
        expectCurrentPage(3);

        fireEvent.click(screen.getByTestId('mock-form-close'));
        mockUseLocation.mockReturnValue({pathname: '/operations/reservations', search: '', hash: '', state: null, key: 'default'});
        act(() => view.rerender(pageElement()));

        expect(screen.queryByTestId('mock-form-dialog')).not.toBeInTheDocument();
        expectCurrentPage(3);
        expect(screen.getByText('Guest 21')).toBeInTheDocument();
    });

    test('given page 3 of 25 reservations on mobile, when the filter sheet opens and closes, then the page is preserved', async () => {
        setReservations(25, {isMobile: true});
        renderReservationsPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
        const sheet = await openSheet();
        expectCurrentPage(3, true);

        fireEvent.click(within(sheet).getByRole('button', {name: 'Close filters'}));
        await waitFor(() => expect(sheet.closest('[role="presentation"]')).toHaveAttribute('aria-hidden', 'true'));
        expectCurrentPage(3);
    });

    test('given page 3 of 25 reservations, when the hook changes the selected event without a user pick, then the page is preserved', () => {
        setReservations(25);
        const view = renderReservationsPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));

        setReservations(25, {selectedEventId: 'event-2'});
        act(() => view.rerender(pageElement()));

        expectCurrentPage(3);
        expect(screen.getByText('Guest 21')).toBeInTheDocument();
    });

    test('given an off-page reservation id in details route, when page 3 is displayed, then the modal still resolves it from the full searched array', () => {
        setReservations(25);
        renderReservationsPage({
            params: {reservationId: 'res-1'},
            pathname: '/operations/reservations/res-1/details',
        });

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3', hidden: true}));

        const dialog = screen.getByRole('dialog');
        expect(within(dialog).getByText('Name')).toBeInTheDocument();
        expect(within(dialog).getByText('Guest 1')).toBeInTheDocument();
        expectCurrentPage(3, true);
    });

    test('given 25 reservations with custom stats, when page 3 is displayed, then stat counts still describe the full result set', () => {
        setReservations(25, {
            stats: {todayReservations: 25, checkedIn: 7, pending: 9, waitList: 4, history: 25},
        });

        renderReservationsPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));

        expect(screen.getByRole('button', {name: /Total/})).toHaveTextContent('25');
        expect(screen.getByRole('button', {name: /Pending/})).toHaveTextContent('9');
        expect(screen.getByRole('button', {name: /CHECKED/})).toHaveTextContent('7');
        expect(screen.getByRole('button', {name: /Waiting/})).toHaveTextContent('4');
        expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(6);
    });

    test('given an empty searched result, when page 3 was previously selected, then the empty gate and no pagination remain', () => {
        setReservations(25);
        const view = renderReservationsPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));

        setReservations(0, {allDisplayData: makeReservations(25), searchQuery: 'no match'});
        act(() => view.rerender(pageElement()));

        expect(screen.queryByRole('navigation', {name: 'Reservation pagination'})).not.toBeInTheDocument();
        expect(screen.getByText('No reservations found')).toBeInTheDocument();
        expect(screen.getByText('Try adjusting your search query.')).toBeInTheDocument();
    });

    test('given a shrunk result of ten, when page 3 was previously selected, then pagination disappears with all ten rows shown', () => {
        setReservations(25);
        const view = renderReservationsPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));

        setReservations(10);
        act(() => view.rerender(pageElement()));

        expect(screen.queryByRole('navigation', {name: 'Reservation pagination'})).not.toBeInTheDocument();
        expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(11);
        expect(screen.getByText('Guest 10')).toBeInTheDocument();
    });

    test('given the pagination control, then it has an accessible name and only the two approved responsive touch selectors', () => {
        setReservations(11);

        renderReservationsPage();

        const pagination = screen.getByRole('navigation', {name: 'Reservation pagination'});
        const css = paginationCss(pagination);

        expect(css).toContain('.MuiPaginationItem-page');
        expect(css).toContain('.MuiPaginationItem-previousNext');
        expect(css).toContain('min-width:44px');
        expect(css).toContain('min-height:44px');
        expect(css).toContain('@media (min-width:600px)');
        expect(css).toContain('min-width:26px');
        expect(css).toContain('min-height:auto');
        expect(css).not.toContain('.MuiPaginationItem-ellipsis');
        expect(Array.from(new Set(css.match(/\.MuiPaginationItem-[\w-]+/g) ?? [])).sort())
            .toEqual(['.MuiPaginationItem-page', '.MuiPaginationItem-previousNext']);
    });
});
