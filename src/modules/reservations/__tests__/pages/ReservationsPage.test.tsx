import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {Provider} from 'react-redux';
import {configureStore} from '@reduxjs/toolkit';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {ThemeProvider} from '@utils/mui';
import ReservationsPage from '@modules/reservations/pages/ReservationsPage';
import {DrawerContextProvider} from '@modules/dashboard/hooks/useDrawer';
import venueReducer from '@/redux/venue/VenueSlice';
import type {ReservationDisplayData, StatsData} from '@modules/reservations/types';
import type {Event, Reservation} from '@/types/firestore';

// ── Mocks ──
const mockNavigate = vi.fn();
const mockToggleDrawer = vi.fn();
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
            </div>
        );
    },
}));

// Mock ReservationFormDialog to avoid complex dependencies
vi.mock('@modules/floorEditor/components/ReservationFormDialog', () => ({
    default: function MockReservationFormDialog(props: {open: boolean; onClose: () => void; existingReservation?: unknown}) {
        if (!props.open) return null;

        return (
            <div data-testid='mock-form-dialog'>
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
    useActiveVenue: () => ({id: 'venue-1', name: 'Test Venue', isLoading: false, venues: []}),
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useVenuesByOwner: () => ({data: []}),
}));

vi.mock('@/hooks/reservations.hooks', () => ({
    useUpdateReservation: () => ({
        mutate: vi.fn(),
        isPending: false,
    }),
    useDeleteReservation: () => ({
        mutate: vi.fn(),
        isPending: false,
    }),
}));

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
    guests: 4,
    date: '2026-08-26',
    time: '19:00',
    notes: '',
    createdAt: {seconds: 0, nanoseconds: 0} as never,
    updatedAt: {seconds: 0, nanoseconds: 0} as never,
};

const defaultMockData = {
    navigate: mockNavigate,
    isMobile: false,
    toggleDrawer: mockToggleDrawer,
    events: [],
    selectedEventId: null,
    setSelectedEventId: vi.fn(),
    isGeneralMode: true,
    reservations: [mockReservation],
    searchedData: [mockReservation] as ReservationDisplayData[],
    allDisplayData: [mockReservation] as ReservationDisplayData[],
    stats: {todayReservations: 1, checkedIn: 0, pending: 1, waitList: 0, history: 0} as StatsData,
    activeTab: 'upcoming' as const,
    setActiveTab: vi.fn(),
    searchQuery: '',
    setSearchQuery: vi.fn(),
    isLoading: false,
    isError: false,
    errorMessage: '',
    handleRefetch: vi.fn(),
};

function renderReservationsPage(
    {initialEntries, params, pathname}: {
        initialEntries?: string[];
        params?: Record<string, string | undefined>;
        pathname?: string;
    } = {}
) {
    const queryClient = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: Infinity}},
    });

    if (params) mockUseParams.mockReturnValue(params);
    if (pathname) mockUseLocation.mockReturnValue({pathname, search: '', hash: '', state: null, key: 'default'});

    return render(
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
        </Provider>,
    );
}

describe('ReservationsPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseReservationsPage.mockReturnValue({...defaultMockData});
        mockUseParams.mockReturnValue({});
        mockUseLocation.mockReturnValue({pathname: '/', search: '', hash: '', state: null, key: 'default'});
    });

    test('renders header', () => {
        renderReservationsPage();

        expect(screen.getByText('Reservations')).toBeInTheDocument();
    });

    test('renders subtitle', () => {
        renderReservationsPage();

        expect(
            screen.getByText('Manage reservations for the selected event.'),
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
        expect(screen.queryByText("Today's")).not.toBeInTheDocument();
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
        expect(screen.getByText("Today's")).toBeInTheDocument();
        expect(screen.getAllByText('Checked In').length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText('Pending').length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText('Waiting').length).toBeGreaterThanOrEqual(1);
    });

    test('renders info banner with no active events message when there are no events', () => {
        renderReservationsPage();
        expect(screen.getByText('No Active Event')).toBeInTheDocument();
        expect(
            screen.getByText('Activate the event or select an event from the dropdown above to view and manage its reservations.')
        ).toBeInTheDocument();
    });

    test('renders info banner when events exist but none is active', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            events: [{id: 'e1', name: 'Event One', isActive: false}] as Event[],
            selectedEventId: null,
            isLoading: false,
        });

        renderReservationsPage();

        expect(screen.getByText('No Active Event')).toBeInTheDocument();
        expect(
            screen.getByText('Activate the event or select an event from the dropdown above to view and manage its reservations.')
        ).toBeInTheDocument();
    });

    test('does not flash no-events empty state when an active event exists but auto-select has not run yet', () => {
        mockUseReservationsPage.mockReturnValue({
            ...defaultMockData,
            events: [{id: 'e1', name: 'Active One', isActive: true}] as Event[],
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

    test('opens edit dialog with correct reservation when route has reservationId', () => {
        renderReservationsPage({
            params: {reservationId: 'res-1'},
            pathname: '/operations/reservations/res-1',
        });

        const dialog = screen.getByTestId('mock-form-dialog');
        expect(dialog).toBeInTheDocument();
        expect(screen.getByTestId('mock-form-mode')).toHaveTextContent('edit');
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

    test('redirects to base route when reservationId does not match any reservation', () => {
        renderReservationsPage({
            params: {reservationId: 'nonexistent-id'},
            pathname: '/operations/reservations/nonexistent-id',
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
            pathname: '/operations/reservations/res-1',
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

        const checkInButton = screen.getByText('Check In');
        fireEvent.click(checkInButton);

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
    });
});
