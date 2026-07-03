import React from 'react';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {Provider} from 'react-redux';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';

import EventAllTablesPage from '@modules/tables/pages/EventAllTablesPage';
import {login} from '@redux/authentication/AuthenticationSlice';
import {store} from '@redux/store';
import {ThemeProvider} from '@utils/mui';
import {DrawerContextProvider} from '@modules/dashboard/hooks/useDrawer';

import type {Table} from '@/types/firestore';

const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

const mockUser = {uid: 'user-1', email: 'test@example.com', name: 'Test User'};

// ── Mock hooks ──
const mockUseEvent = vi.hoisted(() => vi.fn());
const mockUseTablesByFloorMap = vi.hoisted(() => vi.fn());
const mockUseVenuesByOwner = vi.hoisted(() => vi.fn());
const mockUseEventFloorMap = vi.hoisted(() => vi.fn());
const mockUseReservationsByEvent = vi.hoisted(() => vi.fn());
const mockNavigate = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/events.hooks', () => ({
    useEvent: mockUseEvent,
}));

vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByFloorMap: mockUseTablesByFloorMap,
    useDeleteTable: () => ({mutate: vi.fn(), isLoading: false}),
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useVenuesByOwner: mockUseVenuesByOwner,
}));

vi.mock('@/hooks/eventFloorMaps.hooks', () => ({
    useEventFloorMap: mockUseEventFloorMap,
}));

vi.mock('@/hooks/reservations.hooks', () => ({
    useReservationsByEvent: mockUseReservationsByEvent,
}));

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

// ── Helpers ──
function createMockEvent(overrides: Record<string, unknown> = {}) {
    return {
        id: 'event-1',
        organizationId: 'org-1',
        venueId: 'venue-1',
        name: 'Summer Party',
        description: '',
        startDate: '2026-07-15T20:00:00Z',
        endDate: '2026-07-16T03:00:00Z',
        floorMapSnapshotId: 'snap-1',
        status: 'confirmed',
        createdAt: '2026-06-01T10:00:00Z',
        updatedAt: '2026-06-01T10:00:00Z',
        ...overrides,
    };
}

function createMockTable(id: string, overrides: Partial<Table> = {}): Table {
    return {
        id,
        venueId: 'venue-1',
        floorMapId: null,
        label: `Table ${id.slice(-1)}`,
        capacity: 4,
        shape: 'round',
        status: 'free',
        currentReservationId: null,
        eventFloorMapId: 'snap-1',
        positionX: null,
        positionY: null,
        width: null,
        height: null,
        rotation: null,
        createdAt: '2026-06-01T10:00:00Z',
        updatedAt: '2026-06-01T10:00:00Z',
        ...overrides,
    };
}

function createMockEventFloorMap(overrides: Record<string, unknown> = {}) {
    return {
        id: 'snap-1',
        eventId: 'event-1',
        venueId: 'venue-1',
        organizationId: 'org-1',
        originalFloorMapId: 'fm-1',
        originalFloorMapVersion: 1,
        canvasData: '{}',
        createdAt: '2026-06-01T10:00:00Z',
        ...overrides,
    };
}

function getTabElements(): HTMLElement[] {
    return screen.getAllByRole('tab');
}

function getTabByText(text: string): HTMLElement | undefined {
    return getTabElements().find(tab => tab.textContent === text);
}

function clickTab(text: string): void {
    const tab = getTabByText(text);
    if (tab) fireEvent.click(tab);
}

// ── Default mock returns for data state ──
function setDefaultDataState(): void {
    mockUseEvent.mockReturnValue({
        data: createMockEvent(),
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
    });
    mockUseTablesByFloorMap.mockReturnValue({
        data: [
            createMockTable('table-1', {label: 'Table 01', status: 'free', capacity: 4}),
            createMockTable('table-2', {label: 'Table 02', status: 'occupied', capacity: 6}),
            createMockTable('table-3', {label: 'Table 03', status: 'reserved', capacity: 2}),
        ],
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
    mockUseEventFloorMap.mockReturnValue({
        data: createMockEventFloorMap(),
        isLoading: false,
        isError: false,
        error: null,
    });
    mockUseReservationsByEvent.mockReturnValue({
        data: [],
        isLoading: false,
        isError: false,
        error: null,
    });
}

// ── Render helper ──
function renderComponent(eventId: string = 'event-1') {
    store.dispatch(login(mockUser));
    return render(
        <MemoryRouter initialEntries={[`/operations/tables/events/${eventId}/manage`]}>
            <Provider store={store}>
                <QueryClientProvider client={queryClient}>
                    <ThemeProvider>
                        <DrawerContextProvider>
                            <Routes>
                                <Route path="/operations/tables/events/:eventId/manage" element={<EventAllTablesPage />} />
                            </Routes>
                        </DrawerContextProvider>
                    </ThemeProvider>
                </QueryClientProvider>
            </Provider>
        </MemoryRouter>
    );
}

describe('EventAllTablesPage', () => {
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
        mockUseEvent.mockReset();
        mockUseTablesByFloorMap.mockReset();
        mockUseVenuesByOwner.mockReset();
        mockUseEventFloorMap.mockReset();
        mockUseReservationsByEvent.mockReset();
        mockNavigate.mockReset();
        setMatchMedia(false);
        setDefaultDataState();
    });

    afterEach(() => {
        window.matchMedia = originalMatchMedia;
    });

    afterEach(() => {
        window.matchMedia = originalMatchMedia;
    });

    // ── Header ──
    test('renders Tables Management header', () => {
        renderComponent();
        expect(screen.getByText('Tables Management')).toBeInTheDocument();
    });

    test('renders subtitle', () => {
        renderComponent();
        expect(
            screen.getByText('View, manage and organize all your restaurant tables.'),
        ).toBeInTheDocument();
    });

    test('renders Dashboard button', () => {
        renderComponent();
        expect(screen.getByText('Dashboard')).toBeInTheDocument();
    });

    test('Dashboard button navigates to /dashboard', () => {
        renderComponent();
        fireEvent.click(screen.getByText('Dashboard'));
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    test('back arrow not visible on desktop', () => {
        renderComponent();
        expect(screen.queryByTestId('ArrowBackRoundedIcon')).not.toBeInTheDocument();
    });

    test('back arrow visible on mobile', () => {
        setMatchMedia(true);
        renderComponent();
        expect(screen.getByTestId('ArrowBackRoundedIcon')).toBeInTheDocument();
    });

    test('renders divider', () => {
        renderComponent();
        expect(document.querySelector('.MuiDivider-root')).toBeInTheDocument();
    });

    // ── Tabs ──
    test('renders all status tabs with correct labels', () => {
        renderComponent();
        const tabs = getTabElements();
        const labels = tabs.map(t => t.textContent);
        expect(labels).toContain('All Tables');
        expect(labels).toContain('Available');
        expect(labels).toContain('Occupied');
        expect(labels).toContain('Reserved');
        expect(labels).toContain('Out of Service');
        expect(tabs.length).toBe(5);
    });

    // ── Search ──
    test('renders search input with placeholder', () => {
        renderComponent();
        const search = screen.getByPlaceholderText('Search tables...');
        expect(search).toBeInTheDocument();
    });

    // ── Loading state ──
    test('shows loading state with LinearProgress', () => {
        mockUseEvent.mockReturnValue({
            data: createMockEvent(), isLoading: true, isError: false, error: null, refetch: vi.fn(),
        });
        mockUseEventFloorMap.mockReturnValue({
            data: undefined, isLoading: true, isError: false, error: null,
        });
        mockUseTablesByFloorMap.mockReturnValue({
            data: undefined, isLoading: true, isError: false, error: null,
        });

        const {container} = renderComponent();
        expect(container.querySelector('.MuiLinearProgress-root')).toBeInTheDocument();
        expect(screen.getByText('Tables Management')).toBeInTheDocument();
    });

    // ── Error state ──
    test('shows error state when event fails with "Event not found"', () => {
        mockUseEvent.mockReturnValue({
            data: null, isLoading: false, isError: true, error: new Error('Not found'), refetch: vi.fn(),
        });

        renderComponent();
        expect(screen.getByText('Event not found')).toBeInTheDocument();
        expect(
            screen.getByText("This event may have been deleted or you don't have access."),
        ).toBeInTheDocument();
    });

    test('error state shows Back to Events button', () => {
        mockUseEvent.mockReturnValue({
            data: null, isLoading: false, isError: true, error: new Error('Not found'), refetch: vi.fn(),
        });

        renderComponent();
        expect(screen.getByText('Back to Events')).toBeInTheDocument();
    });

    test('error state back button navigates to /operations/tables', () => {
        mockUseEvent.mockReturnValue({
            data: null, isLoading: false, isError: true, error: new Error('Not found'), refetch: vi.fn(),
        });

        renderComponent();
        fireEvent.click(screen.getByText('Back to Events'));
        expect(mockNavigate).toHaveBeenCalledWith('/operations/tables');
    });

    // ── No floor map state ──
    test('shows "No Floor Map Assigned" when event has no floorMapSnapshotId', () => {
        mockUseEvent.mockReturnValue({
            data: createMockEvent({floorMapSnapshotId: null}),
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });
        mockUseEventFloorMap.mockReturnValue({
            data: null,
            isLoading: false,
            isError: false,
            error: null,
        });

        renderComponent();
        expect(screen.getByText('No Floor Map Assigned')).toBeInTheDocument();
        expect(
            screen.getByText(/doesn't have a floor map yet/),
        ).toBeInTheDocument();
    });

    // ── No tables on floor map state ──
    test('shows "No Tables Found" when tables array is empty', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderComponent();
        expect(screen.getByText('No Tables Found')).toBeInTheDocument();
        expect(
            screen.getByText(/No tables were added/),
        ).toBeInTheDocument();
    });

    // ── Stats cards ──
    test('renders stat cards subtitles when tables exist', () => {
        renderComponent();
        expect(screen.getByText('All tables')).toBeInTheDocument();
        expect(screen.getByText('Ready for guests')).toBeInTheDocument();
        expect(screen.getByText('Currently in use')).toBeInTheDocument();
        expect(screen.getByText('Upcoming bookings')).toBeInTheDocument();
        expect(screen.getByText('Unavailable')).toBeInTheDocument();
    });

    test('renders 5 stat cards', () => {
        renderComponent();
        // 5 stat card subtitles = 5 cards
        const subtitles = ['All tables', 'Ready for guests', 'Currently in use', 'Upcoming bookings', 'Unavailable'];
        subtitles.forEach(s => expect(screen.getByText(s)).toBeInTheDocument());
    });

    // ── Table cards ──
    test('renders table cards when tables data loaded', () => {
        renderComponent();
        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.getByText('Table 02')).toBeInTheDocument();
        expect(screen.getByText('Table 03')).toBeInTheDocument();
    });

    test('table card shows capacity text', () => {
        renderComponent();
        expect(screen.getByText('4 guests')).toBeInTheDocument();
        expect(screen.getByText('6 guests')).toBeInTheDocument();
        expect(screen.getByText('2 guests')).toBeInTheDocument();
    });

    test('table card shows venue name', () => {
        renderComponent();
        const venueTexts = screen.getAllByText('Main Venue');
        expect(venueTexts.length).toBeGreaterThanOrEqual(1);
    });

    test('table card shows status labels', () => {
        renderComponent();
        // Table 01 = free → Available, Table 02 = occupied → Occupied, Table 03 = reserved → Reserved
        // Status labels also appear in tab text and stat card titles
        const availableElements = screen.getAllByText('Available');
        expect(availableElements.length).toBeGreaterThanOrEqual(1);
        const occupiedElements = screen.getAllByText('Occupied');
        expect(occupiedElements.length).toBeGreaterThanOrEqual(1);
        const reservedElements = screen.getAllByText('Reserved');
        expect(reservedElements.length).toBeGreaterThanOrEqual(1);
    });

    test('table card shows plural guests label', () => {
        renderComponent();
        expect(screen.getByText('4 guests')).toBeInTheDocument();
    });

    test('table card shows singular guest label', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: [createMockTable('t-single', {label: 'Table Solo', capacity: 1, status: 'free'})],
            isLoading: false, isError: false, error: null, refetch: vi.fn(),
        });
        renderComponent();
        expect(screen.getByText('1 guest')).toBeInTheDocument();
    });

    // ── Three-dot menu ──
    test('three-dot menu is not visible before click', () => {
        renderComponent();
        expect(screen.queryByText('Edit')).not.toBeInTheDocument();
    });

    test('three-dot menu opens on button click', async () => {
        renderComponent();
        const moreButtons = screen.getAllByRole('button').filter(b =>
            b.querySelector('[data-testid="MoreVertOutlinedIcon"]')
        );
        expect(moreButtons.length).toBeGreaterThanOrEqual(1);

        fireEvent.click(moreButtons[0]);

        expect(screen.getByText('Edit')).toBeInTheDocument();
        expect(screen.getByText('Reserve')).toBeInTheDocument();
        expect(screen.getByText('Mark Out of Service')).toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeInTheDocument();
        expect(screen.queryByText('Duplicate')).not.toBeInTheDocument();

        const editItem = screen.getByText('Edit');
        fireEvent.click(editItem);
        await waitFor(() => {
            expect(screen.queryByText('Edit')).not.toBeInTheDocument();
        });
    });

    // ── Empty filtered state ──
    test('shows filtered empty state when tab has no matches', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: [createMockTable('t-free', {label: 'Table Free', status: 'free'})],
            isLoading: false, isError: false, error: null, refetch: vi.fn(),
        });

        renderComponent();
        clickTab('Occupied');

        expect(screen.getByText('No tables match the filter')).toBeInTheDocument();
        expect(
            screen.getByText('Try adjusting the search or tab filter.'),
        ).toBeInTheDocument();
    });

    test('shows filtered empty state when search has no matches', () => {
        renderComponent();

        const searchInput = screen.getByPlaceholderText('Search tables...');
        fireEvent.change(searchInput, {target: {value: 'NonExistent'}});

        expect(screen.getByText('No tables match the filter')).toBeInTheDocument();
        expect(
            screen.getByText('Try adjusting the search or tab filter.'),
        ).toBeInTheDocument();
    });

    // ── Tab filtering ──
    test('Available tab shows only free tables', () => {
        renderComponent();
        expect(screen.getByText('Table 01')).toBeInTheDocument();

        clickTab('Available');
        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.queryByText('Table 02')).not.toBeInTheDocument();
        expect(screen.queryByText('Table 03')).not.toBeInTheDocument();
    });

    test('Occupied tab shows only occupied tables', () => {
        renderComponent();
        clickTab('Occupied');
        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        expect(screen.getByText('Table 02')).toBeInTheDocument();
        expect(screen.queryByText('Table 03')).not.toBeInTheDocument();
    });

    test('Reserved tab shows reserved tables', () => {
        renderComponent();
        clickTab('Reserved');
        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        expect(screen.queryByText('Table 02')).not.toBeInTheDocument();
        expect(screen.getByText('Table 03')).toBeInTheDocument();
    });

    test('Out of Service tab shows no tables', () => {
        renderComponent();
        clickTab('Out of Service');
        expect(screen.getByText('No tables match the filter')).toBeInTheDocument();
    });

    // ── Search filtering ──
    test('search filters tables by label', () => {
        renderComponent();

        const searchInput = screen.getByPlaceholderText('Search tables...');
        fireEvent.change(searchInput, {target: {value: 'Table 01'}});

        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.queryByText('Table 02')).not.toBeInTheDocument();
        expect(screen.queryByText('Table 03')).not.toBeInTheDocument();
    });

    test('search is case-insensitive', () => {
        renderComponent();

        const searchInput = screen.getByPlaceholderText('Search tables...');
        fireEvent.change(searchInput, {target: {value: 'table 02'}});

        expect(screen.getByText('Table 02')).toBeInTheDocument();
    });

    // ── View mode toggle ──
    test('renders grid/list view toggle buttons', () => {
        renderComponent();
        const gridButton = screen.getByLabelText('grid view');
        const listButton = screen.getByLabelText('list view');
        expect(gridButton).toBeInTheDocument();
        expect(listButton).toBeInTheDocument();
    });

    test('toggle switches between grid and list view', () => {
        renderComponent();

        const gridButton = screen.getByLabelText('grid view');
        const listButton = screen.getByLabelText('list view');

        fireEvent.click(listButton);
        expect(gridButton).toBeInTheDocument();
    });

    // ── Sort menu ──
    test('sort button shows menu and can close', async () => {
        renderComponent();
        const sortButton = screen.getByText('Sort by: Table Number');
        fireEvent.click(sortButton);

        expect(screen.getByText('Table Number')).toBeInTheDocument();
        const statusElements = screen.getAllByText('Status');
        expect(statusElements.length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText('Capacity')).toBeInTheDocument();

        // Close sort menu by clicking an option
        fireEvent.click(screen.getByText('Capacity'));
        await waitFor(() => {
            expect(screen.queryByText('Table Number')).not.toBeInTheDocument();
        });
    });

    // ── Filter button NOT present ──
    test('filter button is NOT rendered', () => {
        renderComponent();
        expect(screen.queryByText('Filter')).not.toBeInTheDocument();
    });

    // ── Add New Table button NOT present ──
    test('Add New Table button is NOT rendered', () => {
        renderComponent();
        expect(screen.queryByText('Add New Table')).not.toBeInTheDocument();
    });

    // ── Mobile state ──
    test('mobile bottom nav renders on mobile viewport', () => {
        setMatchMedia(true);
        renderComponent();
        const overviewElements = screen.getAllByText('Overview');
        expect(overviewElements.length).toBeGreaterThanOrEqual(1);
        const menuInNav = screen.getAllByText('Menu');
        expect(menuInNav.length).toBeGreaterThanOrEqual(1);
    });

    test('mobile bottom nav overview button triggers navigation', () => {
        setMatchMedia(true);
        renderComponent();
        const overviewButtons = screen.getAllByText('Overview');
        fireEvent.click(overviewButtons[overviewButtons.length - 1]);
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    test('mobile bottom nav menu button triggers drawer toggle', () => {
        setMatchMedia(true);
        renderComponent();
        const menuButtons = screen.getAllByText('Menu');
        fireEvent.click(menuButtons[menuButtons.length - 1]);
    });

    // ── Event not found on mobile ──
    test('mobile error state shows bottom nav', () => {
        setMatchMedia(true);

        mockUseEvent.mockReturnValue({
            data: null, isLoading: false, isError: true, error: new Error('Broken'), refetch: vi.fn(),
        });

        renderComponent();
        expect(screen.getByText('Event not found')).toBeInTheDocument();

        const overviewElements = screen.getAllByText('Overview');
        expect(overviewElements.length).toBeGreaterThanOrEqual(1);
    });

    test('mobile error state back button navigates correctly', () => {
        setMatchMedia(true);

        mockUseEvent.mockReturnValue({
            data: null, isLoading: false, isError: true, error: new Error('Broken'), refetch: vi.fn(),
        });

        renderComponent();
        fireEvent.click(screen.getByText('Back to Events'));
        expect(mockNavigate).toHaveBeenCalledWith('/operations/tables');
    });

    // ── Stats cards not rendering in error state ──
    test('stats cards not rendering in error state', () => {
        mockUseEvent.mockReturnValue({
            data: null, isLoading: false, isError: true, error: new Error('Broken'), refetch: vi.fn(),
        });

        renderComponent();
        expect(screen.queryByText('All tables')).not.toBeInTheDocument();
        expect(screen.queryByText('Ready for guests')).not.toBeInTheDocument();
    });

    // ── Edge: Tables fetch error does not block page render ──
    test('tables fetch error does not block page render', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: undefined, isLoading: false, isError: true, error: new Error('Tables broken'), refetch: vi.fn(),
        });
        renderComponent();
        expect(screen.getByText('Tables Management')).toBeInTheDocument();
        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
    });

    // ── Edge: null venuesData ──
    test('handles null venuesData gracefully', () => {
        mockUseVenuesByOwner.mockReturnValue({
            data: null, isLoading: false, isError: false, error: null,
        });

        renderComponent();
        expect(screen.getByText('Tables Management')).toBeInTheDocument();
        expect(screen.getByText('Table 01')).toBeInTheDocument();
    });

    // ── Desktop does not show back arrow ──
    test('desktop does not show back button', () => {
        renderComponent();
        expect(screen.queryByTestId('ArrowBackRoundedIcon')).not.toBeInTheDocument();
    });

    // ── Edge: Null reservations data ──
    test('handles null reservations data gracefully', () => {
        mockUseReservationsByEvent.mockReturnValue({
            data: null,
            isLoading: false,
            isError: false,
            error: null,
        });

        renderComponent();
        // Tables should still render since status comes from Table objects, not reservations
        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.getByText('Table 02')).toBeInTheDocument();
        expect(screen.getByText('Table 03')).toBeInTheDocument();
    });
});
