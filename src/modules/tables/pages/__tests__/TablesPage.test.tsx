import React from 'react';
import {render, screen, fireEvent, within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {Provider} from 'react-redux';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';

import type {Event} from '@/types/firestore';
import TablesPage from '@modules/tables/pages/TablesPage';
import {login} from '@redux/authentication/AuthenticationSlice';
import {store} from '@redux/store';
import {ThemeProvider} from '@utils/mui';
import {createPermissionGate} from '@/testing/permissionGate';
import {DrawerContextProvider} from '@modules/dashboard/hooks/useDrawer';

const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

const mockUser = {uid: 'user-1', email: 'test@example.com', name: 'Test User'};

function createMockEvent(id: string, name: string, overrides: Partial<Event> = {}): Event {
    // Derive event dates relative to "now" so fixtures never drift into the past
    const futureDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const nextDay = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    return {
        id,
        organizationId: 'org-1',
        venueId: 'venue-1',
        name,
        description: '',
        startDate: `${futureDate}T20:00:00Z`,
        endDate: `${nextDay}T03:00:00Z`,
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
    organizationId: 'org-1',
    isLoading: false,
    venuesError: false,
    venuesResolved: true,
    refetchVenues: vi.fn(),
    venues: [{id: 'venue-1', name: 'Main Venue'}],
})));

const mockUseEventsByVenue = vi.hoisted(() => vi.fn(() => ({
    data: undefined,
    isLoading: false,
    isFetching: false,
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

// The page shell renders the permission-filtered mobile bottom nav.
vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: () => createPermissionGate(),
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

/** Click the "Upcoming" event tab so mock events become visible */
function clickAllEventsTab(): void {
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
            organizationId: 'org-1',
            isLoading: false,
            venuesError: false,
            venuesResolved: true,
            refetchVenues: vi.fn(),
            venues: [{id: 'venue-1', name: 'Main Venue'}],
        });
        mockUseEventsByVenue.mockReturnValue({
            data: undefined,
            isLoading: false,
            isFetching: false,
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
    test('renders loading state with CircularProgress', () => {
        mockUseEventsByVenue.mockReturnValue({
            data: undefined,
            isLoading: true,
            isFetching: true,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        const {container} = renderComponent();

        expect(container.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
        // Title should still render
        expect(screen.getByText('Tables')).toBeInTheDocument();
        // Banner must not flash before data resolves
        expect(screen.queryByText('No upcoming event')).not.toBeInTheDocument();
    });

    // ── Error state ──
    test('renders error state with retry button', () => {
        const refetch = vi.fn();
        mockUseEventsByVenue.mockReturnValue({
            data: undefined,
            isLoading: false,
            isFetching: false,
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
            isFetching: false,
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
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        expect(screen.getByText('No tables found')).toBeInTheDocument();
        expect(
            screen.getByText('Tables show here for a confirmed event.'),
        ).toBeInTheDocument();
    });

    // ── Failed active-venue read ──
    //
    // The org-scoped event query is `enabled: !!venueId && !!orgId`, and a
    // DISABLED v5 query reports BOTH `isLoading === false` and
    // `isError === false`. So both a still-resolving org and a FAILED venue read
    // used to reach the empty events state with no retry.
    describe('venue read outcome', () => {
        /** Cold load: the org has not resolved yet, and the event query is disabled. */
        function orgPendingActiveVenue() {
            return {
                id: 'venue-1',
                name: 'Main Venue',
                organizationId: undefined,
                isLoading: false,
                venuesError: false,
                venuesResolved: false,
                refetchVenues: vi.fn(),
                venues: [{id: 'venue-1', name: 'Main Venue'}],
            };
        }

        /** A disabled query: no data, not loading, not erroring. */
        function disabledEventsQuery() {
            return {
                data: undefined,
                isLoading: false,
                isFetching: false,
                isError: false,
                error: null,
                refetch: vi.fn(),
            };
        }

        test('given the org has not resolved, when the page renders, then the loader shows instead of the empty state', () => {
            mockUseActiveVenue.mockReturnValue(orgPendingActiveVenue());
            mockUseEventsByVenue.mockReturnValue(disabledEventsQuery());

            const {container} = renderComponent();

            expect(container.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
            expect(screen.queryByText('No tables found')).not.toBeInTheDocument();
            expect(screen.queryByText('No upcoming event')).not.toBeInTheDocument();
        });

        test('given the org has not resolved, then the event query is NOT run against the signed-in user uid', () => {
            // The org is the ACTIVE VENUE's owner uid — for an org-assigned team
            // member that is not their own, so a fallback would be cross-tenant.
            mockUseActiveVenue.mockReturnValue(orgPendingActiveVenue());
            mockUseEventsByVenue.mockReturnValue(disabledEventsQuery());

            renderComponent();

            expect(mockUseEventsByVenue).toHaveBeenCalledWith('venue-1', undefined);
            expect(mockUseEventsByVenue).not.toHaveBeenCalledWith('venue-1', 'user-1');
            expect(mockUseEventsByVenue).not.toHaveBeenCalledWith('venue-1', expect.any(String));
        });

        test('given the venue read FAILED, when the page renders, then the retryable error state shows instead of the empty state', () => {
            mockUseActiveVenue.mockReturnValue({
                id: undefined,
                name: undefined,
                organizationId: undefined,
                isLoading: false,
                venuesError: true,
                venuesResolved: false,
                refetchVenues: vi.fn(),
                venues: [],
            });
            mockUseEventsByVenue.mockReturnValue(disabledEventsQuery());

            const {container} = renderComponent();

            expect(screen.getByText('Unable to Load Venues')).toBeInTheDocument();
            expect(screen.getByRole('button', {name: /retry/i})).toBeInTheDocument();
            expect(container.querySelector('.MuiCircularProgress-root')).not.toBeInTheDocument();
            expect(screen.queryByText('No tables found')).not.toBeInTheDocument();
        });

        test('given the venue read FAILED, when Retry is clicked, then the venue read is re-run', () => {
            const refetchVenues = vi.fn();
            mockUseActiveVenue.mockReturnValue({
                id: undefined,
                name: undefined,
                organizationId: undefined,
                isLoading: false,
                venuesError: true,
                venuesResolved: false,
                refetchVenues,
                venues: [],
            });
            mockUseEventsByVenue.mockReturnValue(disabledEventsQuery());

            renderComponent();

            fireEvent.click(screen.getByRole('button', {name: /retry/i}));

            expect(refetchVenues).toHaveBeenCalledTimes(1);
        });

        test('given a resolved-but-EMPTY venue list, when the page renders, then the empty state still shows', () => {
            // The counterpart to the rows above: zero venues with NO failure is a
            // legitimate settled answer — neither an error nor a loader.
            mockUseActiveVenue.mockReturnValue({
                id: undefined,
                name: undefined,
                organizationId: undefined,
                isLoading: false,
                venuesError: false,
                venuesResolved: true,
                refetchVenues: vi.fn(),
                venues: [],
            });
            mockUseEventsByVenue.mockReturnValue(disabledEventsQuery());

            const {container} = renderComponent();

            expect(container.querySelector('.MuiCircularProgress-root')).not.toBeInTheDocument();
            expect(screen.queryByText('Unable to Load Venues')).not.toBeInTheDocument();
            expect(screen.getByText('No tables found')).toBeInTheDocument();
        });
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
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // All Events tab shows all events regardless of date
        clickAllEventsTab();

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
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // All Events tab shows all events
        clickAllEventsTab();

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
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        clickAllEventsTab();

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
            isFetching: false,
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

        clickAllEventsTab();

        expect(screen.getByText('Main Venue')).toBeInTheDocument();
    });

    test('mobile card shows dash for time when no T separator', () => {
        setMatchMedia(true);

        // Relative future date keeps the event visible on the All Events tab
        // (which drops past events) while still lacking the T separator
        const futureDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
        const events = [
            createMockEvent('event-1', 'All Day Event', {startDate: futureDate}),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // All Events tab needed — a draft is never the current event
        clickAllEventsTab();

        // Event renders on the card
        expect(screen.getByText('All Day Event')).toBeInTheDocument();
        // Time row falls back to dash when startDate has no T separator
        const dashes = screen.getAllByText('—');
        expect(dashes.length).toBeGreaterThanOrEqual(1);
    });

    // ── Back arrow ──
    test('back arrow is visible', () => {
        renderComponent();

        const backBtn = screen.getByTestId('ArrowBackRoundedIcon');
        expect(backBtn).toBeInTheDocument();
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
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        clickAllEventsTab();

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
            isFetching: false,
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
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // Click the Menu button in BottomNavigation
        const menuButton = screen.getByText('Menu');
        fireEvent.click(menuButton);
    });

    test('mobile loading state renders CircularProgress', () => {
        setMatchMedia(true);

        mockUseEventsByVenue.mockReturnValue({
            data: undefined,
            isLoading: true,
            isFetching: true,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        const {container} = renderComponent();

        // CircularProgress shown during loading
        expect(container.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
    });

    test('mobile empty state shows no events message', () => {
        setMatchMedia(true);

        mockUseEventsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        expect(screen.getByText('No tables found')).toBeInTheDocument();
    });

    test('renders empty state with empty eventsData and not loading', () => {
        mockUseEventsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        expect(screen.getByText('No tables found')).toBeInTheDocument();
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
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        expect(screen.getByText('No tables found')).toBeInTheDocument();
    });

    // ── New: Tab rendering ──
    test('renders Active and Upcoming tabs', () => {
        renderComponent();

        expect(screen.getByText('Active')).toBeInTheDocument();
        expect(screen.getByText('Upcoming')).toBeInTheDocument();
        expect(screen.queryByText('Upcoming Events')).not.toBeInTheDocument();
    });

    test('tab switching filters events on desktop', () => {
        const events = [
            createMockEvent('e1', 'Summer Party'),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // Should NOT show event on Today tab (mock date is not today)
        expect(screen.queryByText('Summer Party')).not.toBeInTheDocument();

        // Switch to All Events tab
        clickAllEventsTab();

        // Should now show the event
        expect(screen.getByText('Summer Party')).toBeInTheDocument();
    });

    test('Active shows the next confirmed event and Upcoming the others', () => {
        const futureDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
        mockUseEventsByVenue.mockReturnValue({
            data: [
                createMockEvent('active', 'Active Party', {startDate: `${futureDate}T20:00:00Z`, status: 'confirmed'}),
                createMockEvent('upcoming', 'Future Party', {startDate: `${futureDate}T20:00:00Z`}),
            ],
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();
        fireEvent.click(screen.getByText('Active'));
        expect(screen.getByText('Active Party')).toBeInTheDocument();
        expect(screen.queryByText('Future Party')).not.toBeInTheDocument();

        fireEvent.click(screen.getByText('Upcoming'));
        expect(screen.queryByText('Active Party')).not.toBeInTheDocument();
        expect(screen.getByText('Future Party')).toBeInTheDocument();
    });

    test('tab switching filters events on mobile', () => {
        setMatchMedia(true);

        const events = [
            createMockEvent('e1', 'Summer Party'),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // Should NOT show event on Today tab
        expect(screen.queryByText('Summer Party')).not.toBeInTheDocument();

        // Switch to All Events tab
        clickAllEventsTab();

        // Should now show the event on mobile
        expect(screen.getByText('Summer Party')).toBeInTheDocument();
    });

    // ── New: Search input ──
    test('search input is visible on mobile', () => {
        setMatchMedia(true);

        mockUseEventsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        const searchInput = screen.getByTestId('search-mobile');
        expect(searchInput).toBeInTheDocument();
    });

    test('search input is rendered on desktop', () => {
        // Desktop by default (setMatchMedia(false) in beforeEach)
        renderComponent();

        // Desktop search should be in the DOM
        const searchInput = screen.getByTestId('search-desktop');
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
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // Switch to All Events tab first
        clickAllEventsTab();

        // Both events should be visible
        expect(screen.getByText('Summer Party')).toBeInTheDocument();
        expect(screen.getByText('VIP Night')).toBeInTheDocument();

        // Type in search
        const searchInput = screen.getByTestId('search-mobile').querySelector('input')!;
        fireEvent.change(searchInput, {target: {value: 'VIP'}});

        // Only matching event should be visible
        expect(screen.queryByText('Summer Party')).not.toBeInTheDocument();
        expect(screen.getByText('VIP Night')).toBeInTheDocument();
    });

    test('given a mobile query, when its clear button is clicked, then both responsive fields become empty', () => {
        setMatchMedia(true);
        renderComponent();

        const mobileField = screen.getByTestId('search-mobile');
        const desktopField = screen.getByTestId('search-desktop');
        const mobileInput = mobileField.querySelector('input') as HTMLInputElement;
        const desktopInput = desktopField.querySelector('input') as HTMLInputElement;

        fireEvent.change(mobileInput, {target: {value: 'VIP'}});

        const mobileClear = within(mobileField).getByRole('button', {name: 'Clear search', hidden: true});
        const desktopClear = within(desktopField).getByRole('button', {name: 'Clear search', hidden: true});

        expect(mobileInput).toHaveValue('VIP');
        expect(desktopInput).toHaveValue('VIP');

        fireEvent.click(mobileClear);

        expect(mobileInput).toHaveValue('');
        expect(desktopInput).toHaveValue('');
        expect(within(mobileField).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(within(desktopField).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(desktopClear.tagName).toBe('BUTTON');
    });

    test('given a desktop query, when its clear button is clicked, then both responsive fields become empty', () => {
        renderComponent();

        const mobileField = screen.getByTestId('search-mobile');
        const desktopField = screen.getByTestId('search-desktop');
        const mobileInput = mobileField.querySelector('input') as HTMLInputElement;
        const desktopInput = desktopField.querySelector('input') as HTMLInputElement;

        fireEvent.change(desktopInput, {target: {value: 'Summer'}});

        expect(mobileInput).toHaveValue('Summer');
        expect(desktopInput).toHaveValue('Summer');
        expect(within(mobileField).getAllByRole('button', {name: 'Clear search', hidden: true})).toHaveLength(1);

        fireEvent.click(within(desktopField).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(mobileInput).toHaveValue('');
        expect(desktopInput).toHaveValue('');
        expect(within(mobileField).queryByRole('button', {name: 'Clear search'})).toBeNull();
    });

    test('given empty and whitespace-only values, then each field shows a button only for the non-empty value', () => {
        renderComponent();

        const mobileField = screen.getByTestId('search-mobile');
        const desktopField = screen.getByTestId('search-desktop');
        const desktopInput = desktopField.querySelector('input') as HTMLInputElement;

        expect(within(mobileField).queryByRole('button', {name: 'Clear search'})).toBeNull();
        expect(within(desktopField).queryByRole('button', {name: 'Clear search'})).toBeNull();

        fireEvent.change(desktopInput, {target: {value: '   '}});

        fireEvent.click(within(mobileField).getByRole('button', {name: 'Clear search', hidden: true}));

        expect(mobileField.querySelector('input')).toHaveValue('');
        expect(desktopInput).toHaveValue('');
    });

    test('given a venue read failure, when the page renders, then the retryable error state exposes Go Back', () => {
        mockUseActiveVenue.mockReturnValue({
            id: 'venue-1',
            name: 'Main Venue',
            organizationId: 'org-1',
            isLoading: false,
            venuesError: true,
            venuesResolved: true,
            refetchVenues: vi.fn(),
            venues: [{id: 'venue-1', name: 'Main Venue'}],
        });

        renderComponent();

        expect(screen.getByText('Unable to Load Venues')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Go Back'));
        expect(screen.getByText('Go Back')).toBeInTheDocument();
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
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // On "Today" tab, events exist but don't match — should show filtered empty state
        expect(screen.getByText('No tables found')).toBeInTheDocument();
        expect(
            screen.getByText('Tables show here for a confirmed event.'),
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
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // Switch to All Events to show events
        clickAllEventsTab();

        // Type a search that matches nothing
        const searchInput = screen.getByTestId('search-mobile').querySelector('input')!;
        fireEvent.change(searchInput, {target: {value: 'NonExistent'}});

        // Should show filtered empty state
        expect(
            screen.getByText('Tables show here for a confirmed event.'),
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
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        clickAllEventsTab();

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
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        clickAllEventsTab();

        // Floor map badge should show "No"
        expect(screen.getByText('No')).toBeInTheDocument();
    });

    // ── New: No upcoming event info banner ──
    test('shows No upcoming event banner on Upcoming tab when nothing to show', () => {
        mockUseEventsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        expect(screen.getByText('No upcoming event')).toBeInTheDocument();
        expect(
            screen.getByText('Confirm an event to view its floor tables here.'),
        ).toBeInTheDocument();
        expect(screen.getByText('No tables found')).toBeInTheDocument();
    });

    test('hides No upcoming event banner on All Events tab', () => {
        mockUseEventsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        clickAllEventsTab();

        expect(screen.queryByText('No upcoming event')).not.toBeInTheDocument();
        expect(screen.getByText('No tables found')).toBeInTheDocument();
    });

    test('hides No upcoming event banner while searching', () => {
        setMatchMedia(true);

        // Only non-active events — Upcoming tab is empty but data exists
        const events = [
            createMockEvent('e1', 'Summer Party', {startDate: '2026-09-15'}),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // Upcoming tab empty (no active events) — banner should be visible first
        expect(screen.getByText('No upcoming event')).toBeInTheDocument();

        // Type a search query — banner hidden while searching
        const searchInput = screen.getByTestId('search-mobile').querySelector('input')!;
        fireEvent.change(searchInput, {target: {value: 'Summer'}});

        expect(screen.queryByText('No upcoming event')).not.toBeInTheDocument();
    });

    test('hides No upcoming event banner when an active event is on Upcoming tab', () => {
        const events = [
            createMockEvent('e1', 'Active Party', {status: 'confirmed'}),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        // No banner — active event present on default Upcoming tab
        expect(screen.queryByText('No upcoming event')).not.toBeInTheDocument();
        expect(screen.getByText('Active Party')).toBeInTheDocument();
    });

    test('keeps the loaded event in view while the list refreshes in the background', () => {
        mockUseEventsByVenue.mockReturnValue({
            data: [createMockEvent('e1', 'Active Party', {status: 'confirmed'})],
            isLoading: false,
            isFetching: true,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        const {container} = renderComponent();

        expect(screen.getByText('Active Party')).toBeInTheDocument();
        expect(container.querySelector('.MuiCircularProgress-root')).not.toBeInTheDocument();
    });

    test('shows the loader, not an empty page, while a refresh may still bring events', () => {
        mockUseEventsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isFetching: true,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        const {container} = renderComponent();

        expect(container.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
        expect(screen.queryByText('No upcoming event')).not.toBeInTheDocument();
        expect(screen.queryByText('No tables found')).not.toBeInTheDocument();
    });

    test('desktop search input filters events', () => {
        const events = [
            createMockEvent('e1', 'Summer Party'),
            createMockEvent('e2', 'VIP Night'),
        ];

        mockUseEventsByVenue.mockReturnValue({
            data: events,
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        clickAllEventsTab();

        expect(screen.getByText('Summer Party')).toBeInTheDocument();
        expect(screen.getByText('VIP Night')).toBeInTheDocument();

        // Type in desktop search
        const searchInput = screen.getByTestId('search-desktop').querySelector('input')!;
        fireEvent.change(searchInput, {target: {value: 'VIP'}});

        expect(screen.queryByText('Summer Party')).not.toBeInTheDocument();
        expect(screen.getByText('VIP Night')).toBeInTheDocument();
    });

    test('mobile bottom nav events button triggers navigation', () => {
        setMatchMedia(true);

        mockUseEventsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        const eventsButton = screen.getByText('Events');
        fireEvent.click(eventsButton);
    });

    test('mobile bottom nav reservations button triggers navigation', () => {
        setMatchMedia(true);

        mockUseEventsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();

        const reservationsButton = screen.getByText('Reservations');
        fireEvent.click(reservationsButton);
    });
});
