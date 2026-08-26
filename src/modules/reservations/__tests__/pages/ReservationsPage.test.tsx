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
import type {Event} from '@/types/firestore';

// ── Mocks ──
const mockNavigate = vi.fn();
const mockToggleDrawer = vi.fn();

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');

    return {
        ...actual,
        useNavigate: () => mockNavigate,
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

const defaultMockData = {
    navigate: mockNavigate,
    isMobile: false,
    toggleDrawer: mockToggleDrawer,
    events: [],
    selectedEventId: null,
    setSelectedEventId: vi.fn(),
    isGeneralMode: true,
    reservations: [],
    searchedData: [] as ReservationDisplayData[],
    allDisplayData: [] as ReservationDisplayData[],
    stats: {todayReservations: 0, checkedIn: 0, pending: 0, waitList: 0, history: 0} as StatsData,
    activeTab: 'upcoming' as const,
    setActiveTab: vi.fn(),
    searchQuery: '',
    setSearchQuery: vi.fn(),
    selectedReservationId: null,
    setSelectedReservationId: vi.fn(),
    isLoading: false,
    isError: false,
    errorMessage: '',
    handleRefetch: vi.fn(),
};

function renderReservationsPage() {
    const queryClient = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: Infinity}},
    });

    return render(
        <Provider store={createStore()}>
            <QueryClientProvider client={queryClient}>
                <MemoryRouter>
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

        // Header is visible
        expect(screen.getByText('Reservations')).toBeInTheDocument();
        // Spinner is visible
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        // Tools absent — EventSelector, stat cards, tabs not rendered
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

        // Event selector renders with "Select event" placeholder when no event selected
        expect(screen.getByText('Select event')).toBeInTheDocument();
        // Stat cards render with zeros (tab buttons share same labels — use getAllByText)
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
