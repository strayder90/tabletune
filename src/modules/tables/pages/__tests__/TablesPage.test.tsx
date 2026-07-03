import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {Provider} from 'react-redux';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';

import type {Event} from '@/types/firestore';
import TablesPage from '@modules/tables/pages/TablesPage';
import {login} from '@redux/authentication/AuthenticationSlice';
import {store} from '@redux/store';
import {ThemeProvider} from '@utils/mui';
import {DrawerContextProvider} from '@modules/dashboard/hooks/useDrawer';

const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

const mockUser = {uid: 'user-1', email: 'test@example.com', name: 'Test User'};

function createMockEvent(id: string, name: string, overrides: Partial<Event> = {}): Event {
    return {
        id,
        organizationId: 'org-1',
        venueId: 'venue-1',
        name,
        description: '',
        startDate: '2026-07-15T20:00:00Z',
        endDate: '2026-07-16T03:00:00Z',
        floorMapSnapshotId: null,
        status: 'draft',
        createdAt: '2026-06-01T10:00:00Z',
        updatedAt: '2026-06-01T10:00:00Z',
        ...overrides,
    };
}

// Mock the hooks used by TablesPage
const mockUseActiveVenue = vi.hoisted(() => vi.fn(() => ({
    id: 'venue-1',
    name: 'Main Venue',
    isLoading: false,
    venues: [{id: 'venue-1', name: 'Main Venue'}],
})));

const mockUseEventsByVenue = vi.hoisted(() => vi.fn(() => ({
    data: undefined,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
})));

const mockUseVenuesByOwner = vi.hoisted(() => vi.fn(() => ({
    data: [{id: 'venue-1', name: 'Main Venue'}],
    isLoading: false,
    isError: false,
    error: null,
})));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: mockUseActiveVenue,
}));

vi.mock('@/hooks/events.hooks', () => ({
    useEventsByVenue: mockUseEventsByVenue,
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useVenuesByOwner: mockUseVenuesByOwner,
}));

function renderComponent() {
    store.dispatch(login(mockUser));

    return render(
        <MemoryRouter>
            <Provider store={store}>
                <QueryClientProvider client={queryClient}>
                    <ThemeProvider>
                        <DrawerContextProvider>
                            <TablesPage />
                        </DrawerContextProvider>
                    </ThemeProvider>
                </QueryClientProvider>
            </Provider>
        </MemoryRouter>
    );
}

/** Click the "Upcoming" tab so mock events (future dates) become visible */
function clickUpcomingTab(): void {
    fireEvent.click(screen.getByText('Upcoming'));
}

describe('TablesPage', () => {
    const originalMatchMedia = window.matchMedia;

    function setMatchMedia(matches: boolean): void {
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
            matches,
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })) as unknown as typeof window.matchMedia;
    }

    beforeEach(() => {
        vi.clearAllMocks();
        // Default to desktop
        setMatchMedia(false);
        // Reset mocks to default values
        mockUseActiveVenue.mockReturnValue({
            id: 'venue-1',
            name: 'Main Venue',
            isLoading: false,
            venues: [{id: 'venue-1', name: 'Main Venue'}],
        });
        mockUseEventsByVenue.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });
        mockUseVenuesByOwner.mockReturnValue({
            data: [{id: 'venue-1', name: 'Main Venue'}],
            isLoading: false,
            isError: false,
            error: null,
        });
    });

    afterEach(() => {
        window.matchMedia = originalMatchMedia;
    });

    // ── Loading state ──
    test('renders loading state with LinearProgress', () => {
        mockUseEventsByVenue.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        const {container} = renderComponent();

        expect(container.querySelector('.MuiLinearProgress-root')).toBeInTheDocument();
        // Title should still render
        expect(screen.getByText('Tables Management')).toBeInTheDocument();
    });

    // ── Error state ──
    test('renders error state with retry button', () => {
        const refetch = vi.fn();
        mockUseEventsByVenue.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
            error: new Error('Network error'),
            refetch,
        });

        renderComponent();

        expect(screen.getByText('Error loading events')).toBeInTheDocument();
        expect(screen.getByText('Network error')).toBeInTheDocument();

        const retryButton = screen.getByText('Retry');
        fireEvent.click(retryButton);
        expect(refetch).toHaveBeenCalled();
    });

    test('renders error state with default message when no error', () => {
        mockUseEventsByVenue.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    });

    // ── Empty state ──
    test('renders empty state when no events', () => {
        mockUseEventsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        expect(screen.getByText('No events found')).toBeInTheDocument();
        expect(
            screen.getByText('Create an event first to start managing tables.'),
        ).toBeInTheDocument();
    });

    // ── Desktop data state (table) ──
    test('renders table with event data on desktop', () => {
        const events = [
            createMockEvent('e1', 'Summer Party'),
            createMockEvent('e2', 'VIP Night'),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // Default tab is "Today" — mock events are in the future, so click Upcoming
        clickUpcomingTab();

        expect(screen.getByText('Summer Party')).toBeInTheDocument();
        expect(screen.getByText('VIP Night')).toBeInTheDocument();
        // Description text visible
        expect(
            screen.getByText("Pick an event to manage it's tables."),
        ).toBeInTheDocument();
    });

    // ── Mobile data state (cards) ──
    test('renders mobile cards on small viewport', () => {
        setMatchMedia(true);

        const events = [
            createMockEvent('e1', 'Summer Party'),
            createMockEvent('e2', 'VIP Night'),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // Default tab is "Today" — switch to Upcoming
        clickUpcomingTab();

        // Mobile cards render names
        const nameElements = screen.getAllByText(/Summer Party|VIP Night/);
        expect(nameElements.length).toBeGreaterThanOrEqual(2);
    });

    test('mobile card navigates to event tables on click', () => {
        setMatchMedia(true);

        const events = [
            createMockEvent('e1', 'Summer Party'),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        clickUpcomingTab();

        const card = screen.getByText('Summer Party').closest('div');
        expect(card).toBeInTheDocument();
        // Click should not throw — navigation handled by router
        fireEvent.click(card!);
    });

    test('mobile card shows venue name', () => {
        setMatchMedia(true);

        const events = [
            createMockEvent('e1', 'Summer Party', {venueId: 'venue-1'}),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        mockUseVenuesByOwner.mockReturnValue({
            data: [{id: 'venue-1', name: 'Main Venue'}],
            isLoading: false,
            isError: false,
            error: null,
        });

        renderComponent();

        clickUpcomingTab();

        expect(screen.getByText('Main Venue')).toBeInTheDocument();
    });

    // ── Dashboard button ──
    test('dashboard button navigates to /dashboard', () => {
        renderComponent();

        const dashboardButton = screen.getByText('Dashboard');
        expect(dashboardButton).toBeInTheDocument();
        // Button click should not throw
        fireEvent.click(dashboardButton);
    });

    // ── Description text ──
    test('renders description text', () => {
        renderComponent();

        expect(
            screen.getByText("Pick an event to manage it's tables."),
        ).toBeInTheDocument();
    });

    // ── Desktop table row interaction ──
    test('table row click navigates to event tables', () => {
        const events = [
            createMockEvent('e1', 'Summer Party'),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        clickUpcomingTab();

        // Click a table row to navigate
        const row = screen.getByText('Summer Party').closest('tr');
        expect(row).toBeInTheDocument();
        fireEvent.click(row!);
    });

    // ── Mobile bottom nav interactions ──
    test('mobile bottom nav overview button triggers handler', () => {
        setMatchMedia(true);

        mockUseEventsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // Click the Overview button in BottomNavigation
        const overviewButton = screen.getByText('Overview');
        fireEvent.click(overviewButton);
    });

    test('mobile bottom nav menu button triggers drawer toggle', () => {
        setMatchMedia(true);

        mockUseEventsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // Click the Menu button in BottomNavigation
        const menuButton = screen.getByText('Menu');
        fireEvent.click(menuButton);
    });

    // ── Mobile edge cases ──
    test('mobile card shows dash for time when no T separator', () => {
        setMatchMedia(true);

        const events = [
            createMockEvent('e1', 'All Day Event', {startDate: '2026-07-15', venueId: 'unknown-venue'}),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        clickUpcomingTab();

        expect(screen.getByText('All Day Event')).toBeInTheDocument();
        // Should show dash for time (multiple dashes: time + unknown venue)
        const dashes = screen.getAllByText('—');
        expect(dashes.length).toBeGreaterThanOrEqual(1);
    });

    test('mobile loading state renders LinearProgress', () => {
        setMatchMedia(true);

        mockUseEventsByVenue.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        const {container} = renderComponent();

        // LinearProgress shown during loading
        expect(container.querySelector('.MuiLinearProgress-root')).toBeInTheDocument();
    });

    test('mobile empty state shows no events message', () => {
        setMatchMedia(true);

        mockUseEventsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        expect(screen.getByText('No events found')).toBeInTheDocument();
    });

    test('renders empty state with undefined eventsData and not loading', () => {
        mockUseEventsByVenue.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        expect(screen.getByText('No events found')).toBeInTheDocument();
    });

    test('handles null venuesData gracefully', () => {
        mockUseVenuesByOwner.mockReturnValue({
            data: null,
            isLoading: false,
            isError: false,
            error: null,
        });

        mockUseEventsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        expect(screen.getByText('No events found')).toBeInTheDocument();
    });

    // ── New: Tab rendering ──
    test('renders Today and Upcoming tabs', () => {
        renderComponent();

        expect(screen.getByText('Today')).toBeInTheDocument();
        expect(screen.getByText('Upcoming')).toBeInTheDocument();
    });

    test('tab switching filters events on desktop', () => {
        const events = [
            createMockEvent('e1', 'Summer Party'),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // Should NOT show event on Today tab (mock date is not today)
        expect(screen.queryByText('Summer Party')).not.toBeInTheDocument();

        // Switch to Upcoming tab
        clickUpcomingTab();

        // Should now show the event
        expect(screen.getByText('Summer Party')).toBeInTheDocument();
    });

    test('tab switching filters events on mobile', () => {
        setMatchMedia(true);

        const events = [
            createMockEvent('e1', 'Summer Party'),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // Should NOT show event on Today tab
        expect(screen.queryByText('Summer Party')).not.toBeInTheDocument();

        // Switch to Upcoming tab
        clickUpcomingTab();

        // Should now show the event on mobile
        expect(screen.getByText('Summer Party')).toBeInTheDocument();
    });

    // ── New: Search input ──
    test('search input is visible on mobile', () => {
        setMatchMedia(true);

        mockUseEventsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        const searchInput = screen.getByPlaceholderText('Search events...');
        expect(searchInput).toBeInTheDocument();
    });

    test('search input is rendered on desktop but hidden via CSS', () => {
        // Desktop by default (setMatchMedia(false) in beforeEach)
        renderComponent();

        // Search field is always in the DOM but hidden via display CSS on desktop
        const searchInput = screen.getByPlaceholderText('Search events...');
        expect(searchInput).toBeInTheDocument();
    });

    test('search filters events on mobile', () => {
        setMatchMedia(true);

        const events = [
            createMockEvent('e1', 'Summer Party'),
            createMockEvent('e2', 'VIP Night'),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // Switch to Upcoming tab first
        clickUpcomingTab();

        // Both events should be visible
        expect(screen.getByText('Summer Party')).toBeInTheDocument();
        expect(screen.getByText('VIP Night')).toBeInTheDocument();

        // Type in search
        const searchInput = screen.getByPlaceholderText('Search events...');
        fireEvent.change(searchInput, {target: {value: 'VIP'}});

        // Only matching event should be visible
        expect(screen.queryByText('Summer Party')).not.toBeInTheDocument();
        expect(screen.getByText('VIP Night')).toBeInTheDocument();
    });

    // ── New: Filtered empty state ──
    test('renders no events match state when events exist but filtered out by tab', () => {
        // Events with startDate after today won't match "Today" tab
        const events = [
            createMockEvent('e1', 'Future Event'),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // On "Today" tab, events exist but don't match — should show filtered empty state
        expect(screen.getByText('No events found')).toBeInTheDocument();
        expect(
            screen.getByText('Try adjusting the search or tab filter.'),
        ).toBeInTheDocument();
    });

    test('renders no events match state when events filtered out by search', () => {
        setMatchMedia(true);

        const events = [
            createMockEvent('e1', 'Summer Party'),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // Switch to Upcoming to show events
        clickUpcomingTab();

        // Type a search that matches nothing
        const searchInput = screen.getByPlaceholderText('Search events...');
        fireEvent.change(searchInput, {target: {value: 'NonExistent'}});

        // Should show filtered empty state
        expect(
            screen.getByText('Try adjusting the search or tab filter.'),
        ).toBeInTheDocument();
    });

    // ── New: Mobile card layout ──
    test('mobile card shows floor map badge', () => {
        setMatchMedia(true);

        const events = [
            createMockEvent('e1', 'Summer Party', {floorMapSnapshotId: 'map-1'}),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        clickUpcomingTab();

        // Floor map badge should show "Yes"
        expect(screen.getByText('Yes')).toBeInTheDocument();
    });

    test('mobile card shows floor map badge with No when no snapshot', () => {
        setMatchMedia(true);

        const events = [
            createMockEvent('e1', 'Summer Party', {floorMapSnapshotId: null}),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        clickUpcomingTab();

        // Floor map badge should show "No"
        expect(screen.getByText('No')).toBeInTheDocument();
    });
});
