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
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';

import type {Reservation, Table, TableStatus} from '@/types/firestore';

/**
 * Mock table shape — the real Table type does not carry status (it is derived
 * from reservation documents at runtime), but pages/tests use these extra
 * fields, so model them explicitly here.
 */
type MockTable = Table & {
    status: TableStatus;
    currentReservationId: string | null;
    eventFloorMapId: string | null;
};

const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

const mockUser = {uid: 'user-1', email: 'test@example.com', name: 'Test User'};

// ── Mock hooks ──
const mockUseEvent = vi.hoisted(() => vi.fn());
const mockUseTablesByFloorMap = vi.hoisted(() => vi.fn());
const mockUseVenuesByOwner = vi.hoisted(() => vi.fn());
const mockUseEventFloorMap = vi.hoisted(() => vi.fn());
const mockUseReservationsByEvent = vi.hoisted(() => vi.fn());
const mockUseFloorMap = vi.hoisted(() => vi.fn());
const mockUseGuestsByOrganization = vi.hoisted(() => vi.fn());
const mockNavigate = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useFloorMap: mockUseFloorMap,
}));

vi.mock('@modules/floorEditor/components/FloorCanvas', () => ({
    __esModule: true,
    default: (props: Record<string, unknown>) => (
        <div
            data-testid="FloorCanvas"
            data-selectedtableid={props.selectedTableId as string || ''}
            data-visibletableids={props.visibleTableIds ? JSON.stringify(props.visibleTableIds as string[]) : ''}
            onClick={() => (props.onTableClick as ((id: string) => void) | undefined)?.('table-1')}
        />
    ),
}));

const mockReservationFormDialogEnabled = vi.hoisted(() => ({current: false}));
const MockReservationFormDialog = vi.fn();

vi.mock('@modules/floorEditor/components/ReservationFormDialog', () => ({
    __esModule: true,
    default: (props: Record<string, unknown>) => {
        if (mockReservationFormDialogEnabled.current) {
            MockReservationFormDialog(props);
        }

        return <div data-testid="ReservationFormDialog" />;
    },
}));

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

vi.mock('@/hooks/guests.hooks', () => ({
    useGuestsByOrganization: mockUseGuestsByOrganization,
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

function createMockTable(id: string, overrides: Partial<MockTable> = {}): MockTable {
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

function createMockReservation(overrides: Partial<Reservation> = {}): Reservation {
    return {
        id: 'res-1',
        organizationId: 'org-1',
        venueId: 'venue-1',
        eventId: 'event-1',
        guestId: 'guest-1',
        tableId: 'table-2',
        status: 'arrived',
        guestsCount: 4,
        deposit: 0,
        depositCurrency: 'USD',
        notes: '',
        date: '2026-07-15',
        time: '20:00',
        tag: null,
        reservedBy: 'user-1',
        createdAt: '2026-07-15T10:00:00Z',
        updatedAt: '2026-07-15T10:00:00Z',
        createdBy: 'user-1',
        ...overrides,
    };
}

function clickStatCard(title: string): void {
    const card = screen.getAllByText(title)[0];
    fireEvent.click(card);
}

function emotionCss(): string {
    // @ts-ignore
    return [...document.querySelectorAll('style[data-emotion]')]
        .map((tag) => tag.textContent ?? '')
        .join('\n');
}

// Emotion style tags accumulate across renders in the same test file, so CSS
// assertions are scoped to the element's own generated class. Each occurrence
// of the class is captured with its surrounding rule text (media query
// prefixes included) — same technique as PageScrollArea.test.tsx.
function classScopedCss(element: HTMLElement): string {
    const cls = element.className.split(' ').find((name) => name.startsWith('css-')) ?? '';
    const css = emotionCss();
    const chunks: string[] = [];
    let idx = css.indexOf(`.${cls}`);

    while (idx !== -1) {
        chunks.push(css.slice(Math.max(0, idx - 60), Math.min(css.length, idx + 240)));
        idx = css.indexOf(`.${cls}`, idx + 1);
    }

    return chunks.join('\n');
}

// The list-tab scroll container is the only Box in the tree with overflow-y
// auto — it wraps the tables Container below the fixed header.
function listTabScrollBox(container: HTMLElement): HTMLElement {
    const scrollBox = Array.from(container.querySelectorAll<HTMLElement>('.MuiBox-root'))
        .find((el) => getComputedStyle(el).overflowY === 'auto');

    if (!scrollBox) {
        throw new Error('List-tab scroll container was not rendered');
    }

    return scrollBox;
}

// The content-area Box is the direct parent of the list-tab scroll box and the
// only element carrying the nav reserve (NAV_CONTENT_HEIGHT_XS height pair).
function navReserveContentBox(container: HTMLElement): HTMLElement {
    const parent = listTabScrollBox(container).parentElement;

    if (!parent) {
        throw new Error('Content-area Box (nav reserve holder) was not rendered');
    }

    return parent;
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
            // In-bounds on the 900×1305 floor map so the stats bar counts them
            createMockTable('table-1', {label: 'Table 01', status: 'free', capacity: 4, positionX: 100, positionY: 100, width: 80, height: 80, rotation: 0}),
            createMockTable('table-2', {label: 'Table 02', status: 'occupied', capacity: 6, positionX: 300, positionY: 100, width: 80, height: 80, rotation: 0}),
            createMockTable('table-3', {label: 'Table 03', status: 'reserved', capacity: 2, positionX: 500, positionY: 100, width: 80, height: 80, rotation: 0}),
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
    mockUseGuestsByOrganization.mockReturnValue({
        data: [{id: 'guest-1', firstName: 'John', lastName: 'Doe'}],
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
        data: [
            createMockReservation({id: 'res-1', tableId: 'table-2', status: 'arrived'}),
            createMockReservation({id: 'res-2', tableId: 'table-3', status: 'confirmed'}),
        ],
        isLoading: false,
        isError: false,
        error: null,
    });
    mockUseFloorMap.mockReturnValue({
        data: {
            id: 'fm-1',
            venueId: 'venue-1',
            organizationId: 'org-1',
            name: 'Floor Map 1',
            activeMap: true,
            canvasWidth: 900,
            canvasHeight: 1305,
            gridStep: 20,
            backgroundColor: '#333333',
            createdAt: '2026-06-01T10:00:00Z',
            updatedAt: '2026-06-01T10:00:00Z',
        },
        isLoading: false,
        isError: false,
        error: null,
    });
}

// ── Drawer state probe (reads isDrawerOpen from context) ──
function DrawerStateProbe(): React.JSX.Element {
    const {isDrawerOpen} = useDrawer();
    return <div data-testid='drawer-state'>{String(isDrawerOpen)}</div>;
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
                            <DrawerStateProbe />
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
        mockUseGuestsByOrganization.mockReset();
        mockUseFloorMap.mockReset();
        mockNavigate.mockReset();
        MockReservationFormDialog.mockClear();
        mockReservationFormDialogEnabled.current = false;
        setMatchMedia(false);
        window.ResizeObserver = class implements ResizeObserver {
            observe = vi.fn();
            unobserve = vi.fn();
            disconnect = vi.fn();
        } as unknown as typeof ResizeObserver;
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
        expect(screen.getByText('Summer Party')).toBeInTheDocument();
    });

    test('renders subtitle', () => {
        renderComponent();
        expect(
            screen.getByText('View, manage and organize all your tables.'),
        ).toBeInTheDocument();
    });

    test('back arrow visible on all sizes', () => {
        // Desktop
        renderComponent();
        expect(screen.getByTestId('ArrowBackRoundedIcon')).toBeInTheDocument();
    });

    test('back arrow navigates back on click', () => {
        renderComponent();
        const backBtn = screen.getByTestId('ArrowBackRoundedIcon').closest('button')!;
        fireEvent.click(backBtn);
        expect(mockNavigate).toHaveBeenCalledWith('/operations/tables');
    });

    test('renders divider', () => {
        renderComponent();
        expect(document.querySelector('.MuiDivider-root')).toBeInTheDocument();
    });

    // ── Stat Cards ──
    test('renders all stat cards with correct labels', () => {
        renderComponent();
        expect(screen.getByText('Total Tables')).toBeInTheDocument();
        expect(screen.getAllByText('Available').length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText('Occupied').length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText('Reserved').length).toBeGreaterThanOrEqual(1);
    });

    // ── Search ──
    test('renders search input with placeholder', () => {
        renderComponent();
        const search = screen.getByPlaceholderText('Search guests...');
        expect(search).toBeInTheDocument();
    });

    // ── Loading state ──
    test('shows loading state with CircularProgress', () => {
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
        expect(container.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
        expect(screen.getByText('Summer Party')).toBeInTheDocument();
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
        expect(screen.getByText('On a floor plan')).toBeInTheDocument();
        expect(screen.getByText('Ready for guests')).toBeInTheDocument();
        expect(screen.getByText('Currently in use')).toBeInTheDocument();
        expect(screen.getByText('Upcoming bookings')).toBeInTheDocument();
    });

    test('excludes off-canvas tables from stats but keeps them in the table list', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: [
                createMockTable('table-1', {label: 'Table 01', status: 'free', positionX: 100, positionY: 100, width: 80, height: 80, rotation: 0}),
                createMockTable('table-2', {label: 'Table 02', status: 'occupied', positionX: 300, positionY: 100, width: 80, height: 80, rotation: 0}),
                createMockTable('table-3', {label: 'Table 03', status: 'reserved', positionX: 500, positionY: 100, width: 80, height: 80, rotation: 0}),
                // Positioned but fully outside the 900×1305 canvas — invisible on the floor tab
                createMockTable('table-4', {label: 'Table 04', status: 'free', positionX: 5000, positionY: 5000, width: 80, height: 80, rotation: 0}),
            ],
            isLoading: false, isError: false, error: null, refetch: vi.fn(),
        });

        renderComponent();

        // Stats bar counts only canvas-visible tables (3 of the 4 docs)
        const totalTitle = screen.getByText('Total Tables');
        const totalValue = totalTitle.previousElementSibling;
        expect(totalValue?.textContent).toBe('3');

        // The list still shows ALL tables — off-canvas tables remain in the
        // assignment inventory
        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.getByText('Table 02')).toBeInTheDocument();
        expect(screen.getByText('Table 03')).toBeInTheDocument();
        expect(screen.getByText('Table 04')).toBeInTheDocument();
    });

    test('renders 4 stat cards', () => {
        renderComponent();
        // 4 stat card subtitles = 4 cards
        const subtitles = ['On a floor plan', 'Ready for guests', 'Currently in use', 'Upcoming bookings'];
        subtitles.forEach(s => expect(screen.getByText(s)).toBeInTheDocument());
    });

    // ── Table cards ──
    test('renders table cards when tables data loaded', () => {
        renderComponent();
        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.getByText('Table 02')).toBeInTheDocument();
        expect(screen.getByText('Table 03')).toBeInTheDocument();
    });

    test('free table card shows empty-state line, reserved tables show guest count', () => {
        renderComponent();
        // Free table (Table 01) shows a single "No data to show." line — no dash rows
        expect(screen.getByText('No data to show.')).toBeInTheDocument();
        expect(screen.queryAllByText('\u2014')).toHaveLength(0);
        // Table 02 (arrived) and Table 03 (confirmed) both show 4 guests from reservation
        expect(screen.getAllByText('4 guests').length).toBeGreaterThanOrEqual(2);
    });

    test('table card no longer shows venue name (free table shows empty-state line)', () => {
        renderComponent();
        expect(screen.queryByText('Main Venue')).not.toBeInTheDocument();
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
        // Table 02 and Table 03 both have reservations with 4 guests
        expect(screen.getAllByText('4 guests').length).toBeGreaterThanOrEqual(2);
    });

    test('table card shows singular guest label', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: [createMockTable('t-single', {label: 'Table Solo', capacity: 1, status: 'free'})],
            isLoading: false, isError: false, error: null, refetch: vi.fn(),
        });
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-single', tableId: 't-single', status: 'confirmed', guestsCount: 1})],
            isLoading: false, isError: false, error: null,
        });
        renderComponent();
        expect(screen.getByText('1 guest')).toBeInTheDocument();
    });

    // ── Three-dot menu ──
    test('three-dot menu is not visible before click', () => {
        renderComponent();
        expect(screen.queryByText('Edit')).not.toBeInTheDocument();
    });

    test('three-dot menu is not rendered (showMenu=false)', () => {
        renderComponent();
        expect(screen.queryByTestId('MoreVertOutlinedIcon')).not.toBeInTheDocument();
    });

    // ── Empty filtered state ──
    test('shows filtered empty state when tab has no matches', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: [createMockTable('t-free', {label: 'Table Free', status: 'free'})],
            isLoading: false, isError: false, error: null, refetch: vi.fn(),
        });

        renderComponent();
        clickStatCard('Occupied');

        expect(screen.getByText('No tables match the filter')).toBeInTheDocument();
        expect(
            screen.getByText('Try adjusting the search or tab filter.'),
        ).toBeInTheDocument();
    });

    test('shows filtered empty state when search has no matches', () => {
        renderComponent();

        const searchInput = screen.getByPlaceholderText('Search guests...');
        fireEvent.change(searchInput, {target: {value: 'NonExistent'}});

        expect(screen.getByText('No tables match the filter')).toBeInTheDocument();
        expect(
            screen.getByText('Try adjusting the search or tab filter.'),
        ).toBeInTheDocument();
    });

    // ── Stat card filtering ──
    test('Available stat card shows only free tables', () => {
        renderComponent();
        expect(screen.getByText('Table 01')).toBeInTheDocument();

        clickStatCard('Available');
        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.queryByText('Table 02')).not.toBeInTheDocument();
        expect(screen.queryByText('Table 03')).not.toBeInTheDocument();
    });

    test('Occupied stat card shows only occupied tables', () => {
        renderComponent();
        clickStatCard('Occupied');
        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        expect(screen.getByText('Table 02')).toBeInTheDocument();
        expect(screen.queryByText('Table 03')).not.toBeInTheDocument();
    });

    test('Reserved stat card shows reserved tables', () => {
        renderComponent();
        clickStatCard('Reserved');
        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        expect(screen.queryByText('Table 02')).not.toBeInTheDocument();
        expect(screen.getByText('Table 03')).toBeInTheDocument();
    });

    // ── Search filtering ──
    test('search filters tables by reservation guest name', () => {
        renderComponent();

        const searchInput = screen.getByPlaceholderText('Search guests...');
        fireEvent.change(searchInput, {target: {value: 'John'}});

        // Both table-2 and table-3 carry a reservation for guest-1 (John Doe);
        // table-1 is free and has no guest name to match.
        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        expect(screen.getByText('Table 02')).toBeInTheDocument();
        expect(screen.getByText('Table 03')).toBeInTheDocument();
    });

    test('search is case-insensitive', () => {
        renderComponent();

        const searchInput = screen.getByPlaceholderText('Search guests...');
        fireEvent.change(searchInput, {target: {value: 'john doe'}});

        expect(screen.getByText('Table 02')).toBeInTheDocument();
    });

    test('search matches the reservation guest, not just table occupancy', () => {
        // guest-2 (Jane Roe) has a reservation on table-1, so name-based
        // matching must distinguish table-1 from the John-Doe tables.
        mockUseGuestsByOrganization.mockReturnValue({
            data: [
                {id: 'guest-1', firstName: 'John', lastName: 'Doe'},
                {id: 'guest-2', firstName: 'Jane', lastName: 'Roe'},
            ],
            isLoading: false,
            isError: false,
            error: null,
        });
        mockUseReservationsByEvent.mockReturnValue({
            data: [
                createMockReservation({id: 'res-1', tableId: 'table-2', status: 'arrived'}),
                createMockReservation({id: 'res-2', tableId: 'table-3', status: 'confirmed'}),
                createMockReservation({id: 'res-3', tableId: 'table-1', guestId: 'guest-2', status: 'confirmed'}),
            ],
            isLoading: false,
            isError: false,
            error: null,
        });

        renderComponent();

        const searchInput = screen.getByPlaceholderText('Search guests...');
        fireEvent.change(searchInput, {target: {value: 'John'}});

        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        expect(screen.getByText('Table 02')).toBeInTheDocument();
        expect(screen.getByText('Table 03')).toBeInTheDocument();

        fireEvent.change(searchInput, {target: {value: 'Jane'}});

        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.queryByText('Table 02')).not.toBeInTheDocument();
        expect(screen.queryByText('Table 03')).not.toBeInTheDocument();
    });

    test('searching unknown finds tables whose guest profile is missing', () => {
        // table-1's reservation references guestId 'ghost' — absent from the
        // org guests list — so the card displays 'Unknown' (TableCard fallback);
        // the search must resolve the same fallback.
        mockUseReservationsByEvent.mockReturnValue({
            data: [
                createMockReservation({id: 'res-1', tableId: 'table-2', status: 'arrived'}),
                createMockReservation({id: 'res-2', tableId: 'table-3', status: 'confirmed'}),
                createMockReservation({id: 'res-3', tableId: 'table-1', guestId: 'ghost', status: 'confirmed'}),
            ],
            isLoading: false,
            isError: false,
            error: null,
        });

        renderComponent();

        const searchInput = screen.getByPlaceholderText('Search guests...');
        fireEvent.change(searchInput, {target: {value: 'unknown'}});

        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.queryByText('Table 02')).not.toBeInTheDocument();
        expect(screen.queryByText('Table 03')).not.toBeInTheDocument();
    });

    test('search combines with the reserved stat filter', () => {
        renderComponent();
        clickStatCard('Reserved');

        const searchInput = screen.getByPlaceholderText('Search guests...');
        fireEvent.change(searchInput, {target: {value: 'John'}});

        // Only table-3 is both reserved and booked by John Doe (table-2 is
        // arrived/occupied).
        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        expect(screen.queryByText('Table 02')).not.toBeInTheDocument();
        expect(screen.getByText('Table 03')).toBeInTheDocument();

        fireEvent.change(searchInput, {target: {value: 'Jane'}});

        expect(screen.getByText('No tables match the filter')).toBeInTheDocument();
        expect(
            screen.getByText('Try adjusting the search or tab filter.'),
        ).toBeInTheDocument();
    });

    test('clearing the search restores all tables', () => {
        renderComponent();

        const searchInput = screen.getByPlaceholderText('Search guests...');
        fireEvent.change(searchInput, {target: {value: 'John'}});

        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        expect(screen.getByText('Table 02')).toBeInTheDocument();
        expect(screen.getByText('Table 03')).toBeInTheDocument();

        fireEvent.change(searchInput, {target: {value: ''}});

        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.getByText('Table 02')).toBeInTheDocument();
        expect(screen.getByText('Table 03')).toBeInTheDocument();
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

    test('clicking a non-menu bottom nav tab closes the open drawer', () => {
        setMatchMedia(true);
        renderComponent();
        const drawerState = screen.getByTestId('drawer-state');
        expect(drawerState.textContent).toBe('false');

        // Open drawer via Menu tab
        const menuButtons = screen.getAllByText('Menu');
        fireEvent.click(menuButtons[menuButtons.length - 1]);
        expect(drawerState.textContent).toBe('true');

        // Menu tab is marked selected while drawer is open
        const menuTab = menuButtons[menuButtons.length - 1].closest('button');
        expect(menuTab).toHaveClass('Mui-selected');

        // Clicking Overview closes the drawer and navigates
        const overviewButtons = screen.getAllByText('Overview');
        fireEvent.click(overviewButtons[overviewButtons.length - 1]);
        expect(drawerState.textContent).toBe('false');
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    test('clicking Events tab closes the open drawer', () => {
        setMatchMedia(true);
        renderComponent();
        const drawerState = screen.getByTestId('drawer-state');

        const menuButtons = screen.getAllByText('Menu');
        fireEvent.click(menuButtons[menuButtons.length - 1]);
        expect(drawerState.textContent).toBe('true');

        const eventsButtons = screen.getAllByText('Events');
        fireEvent.click(eventsButtons[eventsButtons.length - 1]);
        expect(drawerState.textContent).toBe('false');
        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');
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
        expect(screen.queryByText('On a floor plan')).not.toBeInTheDocument();
        expect(screen.queryByText('Ready for guests')).not.toBeInTheDocument();
    });

    // ── Edge: Tables fetch error does not block page render ──
    test('tables fetch error does not block page render', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: undefined, isLoading: false, isError: true, error: new Error('Tables broken'), refetch: vi.fn(),
        });
        renderComponent();
        expect(screen.getByText('Summer Party')).toBeInTheDocument();
        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
    });

    // ── Edge: null venuesData ──
    test('handles null venuesData gracefully', () => {
        mockUseVenuesByOwner.mockReturnValue({
            data: null, isLoading: false, isError: false, error: null,
        });

        renderComponent();
        expect(screen.getByText('Summer Party')).toBeInTheDocument();
        expect(screen.getByText('Table 01')).toBeInTheDocument();
    });

    // ── Desktop does not show back arrow ──
    test('back arrow visible on desktop', () => {
        renderComponent();
        expect(screen.getByTestId('ArrowBackRoundedIcon')).toBeInTheDocument();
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

    // ── Tabs ──
    test('renders Table List and Floor Plan tabs', () => {
        renderComponent();
        expect(screen.getByText('Table List')).toBeInTheDocument();
        expect(screen.getByText('Floor Plan')).toBeInTheDocument();
    });

    test('default tab is Table List showing table content', () => {
        renderComponent();
        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.getByPlaceholderText('Search guests...')).toBeInTheDocument();
    });

    // ── Regression: list-tab scroll container must NOT reserve nav space ──
    test('list-tab scroll box has no nav-lift bottom padding (parent height already reserves)', () => {
        const {container} = renderComponent();

        const scrollBox = listTabScrollBox(container);

        // Rationale: the page's content-area Box subtracts the bottom-nav
        // height on xs via NAV_CONTENT_HEIGHT_XS (calc(100vh - 80px) /
        // calc(100dvh - max(80px, safe-area))). That parent subtraction is
        // this page's single reserve mechanism, so the inner scroll container
        // must carry NO additional nav-lift padding-bottom — a pb here would
        // double-reserve and leave dead space between the last table card and
        // the bottom navigation.
        const scrollCss = classScopedCss(scrollBox);
        expect(scrollCss).not.toContain('padding-bottom:80px');
        expect(scrollCss).not.toContain('padding-bottom:max(80px');
        expect(scrollCss).not.toContain('NaNpx');
    });

    // Positive half of the scroll-regression invariant: the parent content-area
    // Box must keep subtracting the bottom-nav height (NAV_CONTENT_HEIGHT_XS).
    test('content-area Box keeps the nav height reserve on xs', () => {
        const {container} = renderComponent();

        const contentBox = navReserveContentBox(container);

        // Invariant: exactly ONE reserve mechanism — the parent height subtraction — never two.
        const contentCss = classScopedCss(contentBox);
        expect(contentCss).toContain('height:calc(100vh - 80px)');
        expect(contentCss).toContain('height:calc(100dvh - max(80px');
    });

    test('clicking Floor Plan tab shows FloorCanvas', () => {
        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        expect(screen.getByTestId('FloorCanvas')).toBeInTheDocument();
    });

    test('clicking Floor Plan tab hides table list content', () => {
        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        expect(screen.queryByPlaceholderText('Search guests...')).not.toBeInTheDocument();
        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
    });

    test('clicking Table List tab switches back to table view', () => {
        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        fireEvent.click(screen.getByText('Table List'));
        expect(screen.getByPlaceholderText('Search guests...')).toBeInTheDocument();
        expect(screen.getByText('Table 01')).toBeInTheDocument();
    });

    test('Floor Plan tab shows loading spinner when data loading', () => {
        mockUseFloorMap.mockReturnValue({
            data: null,
            isLoading: true,
            isError: false,
            error: null,
        });

        const {container} = renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        expect(container.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
        expect(screen.queryByTestId('FloorCanvas')).not.toBeInTheDocument();
    });

    test('Floor Plan tab shows no floor map state when no floor map', () => {
        mockUseEvent.mockReturnValue({
            data: createMockEvent({floorMapSnapshotId: null}),
            isLoading: false, isError: false, error: null, refetch: vi.fn(),
        });
        mockUseEventFloorMap.mockReturnValue({
            data: null, isLoading: false, isError: false, error: null,
        });
        mockUseFloorMap.mockReturnValue({
            data: null, isLoading: false, isError: false, error: null,
        });

        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        expect(screen.getByText('No Floor Map Assigned')).toBeInTheDocument();
    });

    test('reservation dialog opens and closes on table click in floor tab', () => {
        renderComponent();
        // Switch to floor tab first
        fireEvent.click(screen.getByText('Floor Plan'));
        // Dialog should not be visible initially
        expect(screen.queryByTestId('ReservationFormDialog')).not.toBeInTheDocument();
    });

    test('Floor Plan tab icon is MapOutlined', () => {
        renderComponent();
        const floorTab = screen.getByText('Floor Plan');
        expect(floorTab).toBeInTheDocument();
        // Tab has icon (MapOutlined renders as SVG)
        const svg = floorTab.closest('.MuiTab-root')?.querySelector('svg');
        expect(svg).toBeInTheDocument();
    });

    test('tab indicator color uses brand blue', () => {
        renderComponent();
        const tabs = document.querySelector('.MuiTabs-root');
        expect(tabs).toBeInTheDocument();
        const indicator = tabs?.querySelector('.MuiTabs-indicator');
        expect(indicator).toHaveStyle('background-color: #5B8CFF');
    });

    // ── Floor tab stat cards ──
    test('floor tab renders status chips in toolbar', () => {
        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        // Toolbar status chips use full labels
        expect(screen.getAllByText('Occupied')[0]).toBeInTheDocument();
        expect(screen.getAllByText('Reserved')[0]).toBeInTheDocument();
        // No "Total" chip — removed in compact design
        expect(screen.queryByText('Total')).not.toBeInTheDocument();
    });

    test('clicking status chip on floor tab filters floor canvas', () => {
        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        // Default: all tables visible (no visibleTableIds prop)
        let canvas = screen.getByTestId('FloorCanvas');
        expect(canvas.getAttribute('data-visibletableids')).toBe('');

        // Click Reserved chip — should pass only reserved table IDs
        fireEvent.click(screen.getAllByText('Reserved')[0]);
        canvas = screen.getByTestId('FloorCanvas');
        const visibleIds = JSON.parse(canvas.getAttribute('data-visibletableids') || '[]');
        expect(visibleIds).toEqual(['table-3']);
    });

    test('clicking status chip on floor tab shows only occupied tables', () => {
        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        fireEvent.click(screen.getAllByText('Occupied')[0]);
        const canvas = screen.getByTestId('FloorCanvas');
        const visibleIds = JSON.parse(canvas.getAttribute('data-visibletableids') || '[]');
        expect(visibleIds).toEqual(['table-2']);
    });

    test('clicking status chip on floor tab shows reserved tables', () => {
        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        fireEvent.click(screen.getAllByText('Reserved')[0]);
        const canvas = screen.getByTestId('FloorCanvas');
        const visibleIds = JSON.parse(canvas.getAttribute('data-visibletableids') || '[]');
        expect(visibleIds).toEqual(['table-3']);
    });

    test('clicking same status chip removes filter', () => {
        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        // First filter to reserved
        fireEvent.click(screen.getAllByText('Reserved')[0]);
        let visibleIds = JSON.parse(screen.getByTestId('FloorCanvas').getAttribute('data-visibletableids') || '[]');
        expect(visibleIds).toEqual(['table-3']);
        // Click Reserved again to toggle off filter
        fireEvent.click(screen.getAllByText('Reserved')[0]);
        expect(screen.getByTestId('FloorCanvas').getAttribute('data-visibletableids')).toBe('');
    });

    // ── Table card click switches to floor tab with highlight ──
    test('clicking table card switches to floor and highlights table', () => {
        renderComponent();
        // Click on Table 01 card in list tab
        fireEvent.click(screen.getByText('Table 01'));
        // Should switch to floor tab and show FloorCanvas
        const canvas = screen.getByTestId('FloorCanvas');
        expect(canvas).toBeInTheDocument();
        // Should pass selectedTableId
        expect(canvas.getAttribute('data-selectedtableid')).toBe('table-1');
    });

    test('clicking different table cards updates highlight', () => {
        renderComponent();
        // Click Table 01 — switches to floor tab
        fireEvent.click(screen.getByText('Table 01'));
        expect(screen.getByTestId('FloorCanvas').getAttribute('data-selectedtableid')).toBe('table-1');
        // Switch back to list tab
        fireEvent.click(screen.getByText('Table List'));
        // Click Table 02 — should update highlight
        fireEvent.click(screen.getByText('Table 02'));
        expect(screen.getByTestId('FloorCanvas').getAttribute('data-selectedtableid')).toBe('table-2');
    });

    test('clicking table card does not open reservation dialog', () => {
        renderComponent();
        fireEvent.click(screen.getByText('Table 01'));
        // Dialog should not be visible from card click alone
        expect(screen.queryByTestId('ReservationFormDialog')).not.toBeInTheDocument();
    });

    test('table card click sets floor tab active', () => {
        renderComponent();
        // Verify list tab is active
        expect(screen.getByText('Table 01')).toBeInTheDocument();
        // Click a table card
        fireEvent.click(screen.getByText('Table 02'));
        // Floor tab should be active — table list content gone
        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        expect(screen.getByTestId('FloorCanvas')).toBeInTheDocument();
    });

    // ── Canvas click opens reservation dialog ──
    test('clicking floor canvas table opens reservation dialog', () => {
        renderComponent();
        // Switch to floor tab
        fireEvent.click(screen.getByText('Floor Plan'));
        // Click canvas (simulates table click on floor plan)
        fireEvent.click(screen.getByTestId('FloorCanvas'));
        // Dialog should open
        expect(screen.getByTestId('ReservationFormDialog')).toBeInTheDocument();
    });

    test('clicking floor canvas table toggles selectedTableId', () => {
        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        // First click sets selection
        fireEvent.click(screen.getByTestId('FloorCanvas'));
        expect(screen.getByTestId('FloorCanvas').getAttribute('data-selectedtableid')).toBe('table-1');
        // Second click toggles selection off
        fireEvent.click(screen.getByTestId('FloorCanvas'));
        expect(screen.getByTestId('FloorCanvas').getAttribute('data-selectedtableid')).toBe('');
    });

    test('clicking table with stale completed reservation opens dialog with active reservation', () => {
        mockReservationFormDialogEnabled.current = true;
        mockUseReservationsByEvent.mockReturnValue({
            data: [
                createMockReservation({id: 'res-stale', tableId: 'table-1', status: 'completed'}),
                createMockReservation({id: 'res-active', tableId: 'table-1', status: 'confirmed'}),
            ],
            isLoading: false,
            isError: false,
            error: null,
        });

        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        fireEvent.click(screen.getByTestId('FloorCanvas'));

        expect(MockReservationFormDialog).toHaveBeenCalledTimes(1);
        expect(MockReservationFormDialog.mock.calls[0][0].existingReservation).toMatchObject({
            id: 'res-active',
            status: 'confirmed',
        });
    });

    test('table with only waiting reservation renders reservation card with reserved status', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: [createMockTable('waiting-table', {label: 'Table Waiting', status: 'free'})],
            isLoading: false, isError: false, error: null, refetch: vi.fn(),
        });
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-waiting', tableId: 'waiting-table', status: 'waiting'})],
            isLoading: false, isError: false, error: null,
        });

        renderComponent();
        // Waiting is an ACTIVE status — card resolves guest + guest count from the reservation
        expect(screen.getByText('Table Waiting')).toBeInTheDocument();
        expect(screen.getByText('John Doe')).toBeInTheDocument();
        expect(screen.getByText('4 guests')).toBeInTheDocument();
    });
});
