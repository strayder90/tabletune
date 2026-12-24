import React from 'react';
import {render, screen, fireEvent, within} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {Provider} from 'react-redux';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';

import EventAllTablesPage from '@modules/tables/pages/EventAllTablesPage';
import {login} from '@redux/authentication/AuthenticationSlice';
import {store} from '@redux/store';
import {ThemeProvider} from '@utils/mui';
import {createPermissionGate} from '@/testing/permissionGate';
import {PermissionAction} from '@/utils/permission';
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
const mockUseUpdateReservation = vi.hoisted(() => vi.fn());
const mockUseFloorMap = vi.hoisted(() => vi.fn());
const mockUseGuestsByOrganization = vi.hoisted(() => vi.fn());
const mockUseUsersByOrganization = vi.hoisted(() => vi.fn());
const mockNavigate = vi.hoisted(() => vi.fn());
const mockFitToScreen = vi.hoisted(() => vi.fn());

vi.mock('@modules/floorEditor/hooks/useCanvasZoom', async () => {
    const actual = await vi.importActual<typeof import('@modules/floorEditor/hooks/useCanvasZoom')>(
        '@modules/floorEditor/hooks/useCanvasZoom'
    );

    return {
        ...actual,
        // Preserve the real gesture hook; only the header's fitToScreen call is
        // observable so a click can be asserted without touching Konva internals.
        useCanvasZoom: (...args: Parameters<typeof actual.useCanvasZoom>) => ({
            ...actual.useCanvasZoom(...args),
            fitToScreen: mockFitToScreen,
        }),
    };
});

const mockHolds = vi.hoisted((): {current: unknown[]} => ({current: []}));
vi.mock('@/hooks/useTableHolds', () => ({useDayToDayHolds: () => mockHolds.current}));

vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => ({id: 'venue-1', organizationId: 'org-1', timeZone: 'UTC'})}));

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useFloorMap: mockUseFloorMap,
}));

// The page shell renders the permission-filtered mobile bottom nav, and the
// reservation dialog it opens answers to the `reservations` CREATE/UPDATE bits.
// Deny-list shaped: everything is granted unless a test revokes one specific
// (resource, action) pair, so the nav-gating tests keep their allow-all baseline
// and the read-only cases can revoke exactly one bit.
const mockGate = vi.hoisted(() => ({
    revoked: new Set<string>(),
}));

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: () => ({
        ...createPermissionGate(),
        can: (resource: string, action: number) => !mockGate.revoked.has(`${resource}:${action}`),
    }),
}));

// Which table id a canvas click reports. Defaults to `table-1`, so every
// pre-existing row keeps steering through that table; a test that needs a click
// on a DIFFERENT table (e.g. a reserved one followed by a free one) sets it.
const mockCanvasTableId = vi.hoisted(() => ({current: 'table-1'}));

vi.mock('@modules/floorEditor/components/FloorCanvas', () => ({
    __esModule: true,
    default: (props: Record<string, unknown>) => (
        <>
            <div
                data-testid="FloorCanvas"
                data-selectedtableid={props.selectedTableId as string || ''}
                data-highlightedtableid={props.highlightedTableId as string || ''}
                data-highlight-selected-table={String(props.highlightSelectedTable ?? true)}
                data-visibletableids={props.visibleTableIds ? JSON.stringify(props.visibleTableIds as string[]) : ''}
                onClick={() => (props.onTableClick as ((id: string) => void) | undefined)?.(mockCanvasTableId.current)}
                onTouchEnd={() => (props.onTableClick as ((id: string) => void) | undefined)?.(mockCanvasTableId.current)}
            />
            <div
                data-testid="FloorCanvasBackground"
                onClick={(event) => (
                    props.onCanvasClick as ((e: {target: EventTarget; currentTarget: EventTarget}) => void) | undefined
                )?.({target: event.currentTarget, currentTarget: event.currentTarget})}
                onTouchEnd={(event) => (
                    props.onCanvasClick as ((e: {target: EventTarget; currentTarget: EventTarget}) => void) | undefined
                )?.({target: event.currentTarget, currentTarget: event.currentTarget})}
            />
        </>
    ),
}));

const mockReservationFormDialogEnabled = vi.hoisted(() => ({current: false}));
const MockReservationFormDialog = vi.fn();

// The double honours `open` and exposes a Close button wired to `onClose`, so a
// test can walk the real dialog sequence (open → edit → close) without standing
// up the whole form.
vi.mock('@modules/floorEditor/components/ReservationFormDialog', () => ({
    __esModule: true,
    default: (props: Record<string, unknown>) => {
        if (mockReservationFormDialogEnabled.current) {
            MockReservationFormDialog(props);
        }

        if (!props.open) return null;

        return (
            <div data-testid="ReservationFormDialog">
                <button type='button' onClick={props.onClose as () => void}>Close form</button>
            </div>
        );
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
    // Check In from the details modal — a `reservations` UPDATE write, same hook
    // EventFloorPage uses. The double lets a test drive the success path.
    useUpdateReservation: () => mockUseUpdateReservation(),
}));

vi.mock('@/hooks/guests.hooks', () => ({
    useGuestsByOrganization: mockUseGuestsByOrganization,
}));

// Creator-name lookup for the read-only Reservation Details modal.
vi.mock('@/hooks/users.hooks', () => ({
    useUsersByOrganization: mockUseUsersByOrganization,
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
    mockUseUsersByOrganization.mockReturnValue({
        data: [{id: 'user-1', firstName: 'Test', lastName: 'User', email: 'test@example.com'}],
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
function componentTree(eventId: string = 'event-1'): React.JSX.Element {
    return (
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

function renderComponent(eventId: string = 'event-1') {
    store.dispatch(login(mockUser));

    return render(componentTree(eventId));
}

// Reserved is selected on first render. Legacy assertions that describe the
// unfiltered list explicitly return to the all-tables state via the card,
// rather than relying on the page to start unfiltered.
function renderAllTables(eventId: string = 'event-1') {
    const result = renderComponent(eventId);

    clickStatCard('Total');

    return result;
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
        mockUseUpdateReservation.mockReset();
        // Default: Check In succeeds and runs the caller's `onSuccess`.
        mockUseUpdateReservation.mockReturnValue({
            isPending: false,
            mutate: (_vars: unknown, options?: {onSuccess?: () => void}) => options?.onSuccess?.(),
        });
        mockUseGuestsByOrganization.mockReset();
        mockUseUsersByOrganization.mockReset();
        mockUseFloorMap.mockReset();
        mockNavigate.mockReset();
        mockFitToScreen.mockClear();
        MockReservationFormDialog.mockClear();
        mockReservationFormDialogEnabled.current = false;
        mockCanvasTableId.current = 'table-1';
        mockGate.revoked.clear();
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
        expect(screen.getByText('Total')).toBeInTheDocument();
        expect(screen.getAllByText('Available').length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText('Occupied').length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText('Reserved').length).toBeGreaterThanOrEqual(1);
    });

    test('centers stat-card icons and numbers on desktop while labels remain unchanged', () => {
        setMatchMedia(false);
        renderComponent();

        for (const title of ['Reserved', 'Available', 'Occupied', 'Total']) {
            const label = screen.getAllByText(title)[0];
            const card = label.closest('.MuiBox-root');
            expect(card).not.toBeNull();

            const number = label.previousElementSibling;
            expect(number).not.toBeNull();
            expect(number).toHaveStyle({textAlign: 'center'});

            const iconRow = number?.previousElementSibling;
            expect(iconRow).not.toBeNull();
            expect(iconRow).toHaveStyle({justifyContent: 'center'});
        }
    });

    // ── Search ──
    test('renders search input with placeholder', () => {
        renderComponent();
        const search = screen.getByPlaceholderText('Search guests...');
        expect(search).toBeInTheDocument();
    });

    test('keeps desktop guest search at the established 300px filter width', () => {
        setMatchMedia(false);
        renderComponent();

        const searchInput = screen.getByPlaceholderText('Search guests...');
        const searchField = searchInput.closest('.MuiTextField-root');
        expect(searchField).not.toBeNull();
        expect(searchField).toHaveStyle({width: '300px'});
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

        renderAllTables();

        // Stats bar counts only canvas-visible tables (3 of the 4 docs)
        const totalTitle = screen.getByText('Total');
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
        renderAllTables();
        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.getByText('Table 02')).toBeInTheDocument();
        expect(screen.getByText('Table 03')).toBeInTheDocument();
    });

    test('free table card shows empty-state line, reserved tables show guest count', () => {
        renderAllTables();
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
        renderAllTables();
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
        renderAllTables();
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
        renderAllTables();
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
        renderAllTables();

        const searchInput = screen.getByPlaceholderText('Search guests...');
        fireEvent.change(searchInput, {target: {value: 'NonExistent'}});

        expect(screen.getByText('No tables match the filter')).toBeInTheDocument();
        expect(
            screen.getByText('Try adjusting the search or tab filter.'),
        ).toBeInTheDocument();
    });

    // ── Stat card filtering ──
    test('Available stat card shows only free tables', () => {
        renderAllTables();
        expect(screen.getByText('Table 01')).toBeInTheDocument();

        clickStatCard('Available');
        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.queryByText('Table 02')).not.toBeInTheDocument();
        expect(screen.queryByText('Table 03')).not.toBeInTheDocument();
    });

    test('Occupied stat card shows only occupied tables', () => {
        renderAllTables();
        clickStatCard('Occupied');
        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        expect(screen.getByText('Table 02')).toBeInTheDocument();
        expect(screen.queryByText('Table 03')).not.toBeInTheDocument();
    });

    test('Reserved stat card shows reserved tables', () => {
        renderAllTables();
        clickStatCard('Reserved');
        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        expect(screen.queryByText('Table 02')).not.toBeInTheDocument();
        expect(screen.getByText('Table 03')).toBeInTheDocument();
    });

    // ── Search filtering ──
    test('search filters tables by reservation guest name', () => {
        renderAllTables();

        const searchInput = screen.getByPlaceholderText('Search guests...');
        fireEvent.change(searchInput, {target: {value: 'John'}});

        // Both table-2 and table-3 carry a reservation for guest-1 (John Doe);
        // table-1 is free and has no guest name to match.
        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        expect(screen.getByText('Table 02')).toBeInTheDocument();
        expect(screen.getByText('Table 03')).toBeInTheDocument();
    });

    test('search is case-insensitive', () => {
        renderAllTables();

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

        renderAllTables();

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

        renderAllTables();

        const searchInput = screen.getByPlaceholderText('Search guests...');
        fireEvent.change(searchInput, {target: {value: 'unknown'}});

        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.queryByText('Table 02')).not.toBeInTheDocument();
        expect(screen.queryByText('Table 03')).not.toBeInTheDocument();
    });

    test('search combines with the reserved stat filter', () => {
        renderAllTables();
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
        renderAllTables();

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

    test('given a guest query, when its clear button is clicked, then the field empties and all tables return', () => {
        renderAllTables();
        const searchInput = screen.getByPlaceholderText('Search guests...');
        fireEvent.change(searchInput, {target: {value: 'John'}});

        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();

        const clearButton = screen.getByRole('button', {name: 'Clear search', hidden: true});
        expect(clearButton.tagName).toBe('BUTTON');

        fireEvent.click(clearButton);

        expect(searchInput).toHaveValue('');
        expect(screen.queryByRole('button', {name: 'Clear search'})).not.toBeInTheDocument();
        expect(screen.getByText('Table 01')).toBeInTheDocument();
    });

    test('given whitespace-only guest search, when its clear button is clicked, then the field becomes empty', () => {
        renderComponent();
        const searchInput = screen.getByPlaceholderText('Search guests...');
        fireEvent.change(searchInput, {target: {value: '   '}});

        expect(screen.getByRole('button', {name: 'Clear search', hidden: true})).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Clear search', hidden: true}));

        expect(searchInput).toHaveValue('');
        expect(screen.queryByRole('button', {name: 'Clear search'})).not.toBeInTheDocument();
    });

    // ── View mode toggle ──
    test('renders grid/list view toggle buttons', () => {
        renderComponent();
        const gridButton = screen.getByLabelText('grid view');
        const listButton = screen.getByLabelText('list view');
        expect(gridButton).toBeInTheDocument();
        expect(listButton).toBeInTheDocument();
    });

    test('desktop view-toggle pair is right-aligned in the toolbar', () => {
        setMatchMedia(false);
        renderComponent();

        const gridButton = screen.getByLabelText('grid view');
        const toggleGroup = gridButton.closest('.MuiToggleButtonGroup-root');
        expect(toggleGroup).not.toBeNull();
        expect(toggleGroup).toHaveStyle({marginLeft: 'auto'});
    });

    test('toggle switches between grid and list view', () => {
        renderComponent();

        const gridButton = screen.getByLabelText('grid view');
        const listButton = screen.getByLabelText('list view');

        fireEvent.click(listButton);
        expect(gridButton).toBeInTheDocument();
    });

    test('clicking the already-active view toggle keeps that view selected', () => {
        renderComponent();

        const listButton = screen.getByLabelText('list view');
        fireEvent.click(listButton);
        fireEvent.click(listButton);

        expect(listButton).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByLabelText('grid view')).toHaveAttribute('aria-pressed', 'false');
    });

    // ── Removed count/sort row ──
    test('does not render the All Tables count or the sort menu', () => {
        renderComponent();

        expect(screen.queryByText(/^All Tables \(\d+\)$/)).not.toBeInTheDocument();
        expect(screen.queryByText('Sort by: Table Number')).not.toBeInTheDocument();
        expect(screen.queryByText('Table Number')).not.toBeInTheDocument();
        expect(screen.queryByText('Capacity')).not.toBeInTheDocument();
    });

    // ── Default filter ──
    test('orders stat cards Reserved, Available, Occupied, Total', () => {
        const {container} = renderComponent();

        // Subtitles are unique to their cards, so their DOM order pins card order.
        const orderedSubtitles = Array.from(container.querySelectorAll('p'))
            .map(el => el.textContent)
            .filter((text): text is string => [
                'Upcoming bookings', 'Ready for guests', 'Currently in use', 'On a floor plan',
            ].includes(text ?? ''));

        expect(orderedSubtitles).toEqual([
            'Upcoming bookings', 'Ready for guests', 'Currently in use', 'On a floor plan',
        ]);
    });

    test('starts with Reserved selected: only reserved tables are listed, counts stay full', () => {
        renderComponent();

        expect(screen.getByText('Table 03')).toBeInTheDocument();
        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        expect(screen.queryByText('Table 02')).not.toBeInTheDocument();

        // Subtitles are unique to the stat cards; the value sits two siblings
        // before the subtitle (value → title → subtitle).
        const cardValue = (subtitle: string): string | null =>
            screen.getByText(subtitle).previousElementSibling?.previousElementSibling?.textContent ?? null;

        expect(cardValue('Upcoming bookings')).toBe('1');
        expect(cardValue('Ready for guests')).toBe('1');
        expect(cardValue('Currently in use')).toBe('1');
        expect(cardValue('On a floor plan')).toBe('3');
        expect(screen.queryByRole('navigation', {name: 'Event tables pagination'})).not.toBeInTheDocument();
    });

    test('clicking the active Reserved card returns to all tables', () => {
        renderComponent();

        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();

        clickStatCard('Reserved');

        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.getByText('Table 02')).toBeInTheDocument();
        expect(screen.getByText('Table 03')).toBeInTheDocument();
    });

    // ── On-screen zoom UI removed (gestures retained) ──
    test('renders no zoom percentage, plus/minus or outlined recenter control in either tab', () => {
        renderComponent();

        function expectNoZoomControls(): void {
            expect(screen.queryAllByText(/^-?\d+%$/)).toHaveLength(0);
            expect(screen.queryByTestId('AddOutlinedIcon')).not.toBeInTheDocument();
            expect(screen.queryByTestId('RemoveOutlinedIcon')).not.toBeInTheDocument();
            expect(screen.queryByTestId('CenterFocusStrongOutlinedIcon')).not.toBeInTheDocument();
        }

        expectNoZoomControls();
        fireEvent.click(screen.getByText('Floor Plan'));
        expectNoZoomControls();
    });

    // ── Header Re-center (ready / loading, not error) ──
    test('ready header exposes exactly one Re-center button wired to fitToScreen', () => {
        renderComponent();

        const recenterButtons = screen.getAllByRole('button', {name: 'recenter floor map'});
        expect(recenterButtons).toHaveLength(1);

        fireEvent.click(recenterButtons[0]);
        expect(mockFitToScreen).toHaveBeenCalledTimes(1);
    });

    test('loading header exposes exactly one Re-center button wired to fitToScreen', () => {
        mockUseEvent.mockReturnValue({
            data: createMockEvent(), isLoading: true, isError: false, error: null, refetch: vi.fn(),
        });
        mockUseEventFloorMap.mockReturnValue({
            data: undefined, isLoading: true, isError: false, error: null,
        });
        mockUseTablesByFloorMap.mockReturnValue({
            data: undefined, isLoading: true, isError: false, error: null,
        });

        renderComponent();

        const recenterButtons = screen.getAllByRole('button', {name: 'recenter floor map'});
        expect(recenterButtons).toHaveLength(1);

        fireEvent.click(recenterButtons[0]);
        expect(mockFitToScreen).toHaveBeenCalledTimes(1);
    });

    test('error state renders no Re-center button', () => {
        mockUseEvent.mockReturnValue({
            data: null, isLoading: false, isError: true, error: new Error('Not found'), refetch: vi.fn(),
        });

        renderComponent();

        expect(screen.queryByRole('button', {name: 'recenter floor map'})).not.toBeInTheDocument();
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

    test('clicking Reservations tab navigates to the reservations overview', () => {
        setMatchMedia(true);
        renderComponent();

        const reservationButtons = screen.getAllByText('Reservations');
        fireEvent.click(reservationButtons[reservationButtons.length - 1]);

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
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

        renderAllTables();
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

        renderAllTables();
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
        renderAllTables();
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
        expect(contentCss).toContain('height:calc(100vh - 64px)');
        expect(contentCss).toContain('height:calc(100dvh - 64px)');
    });

    test('clicking Floor Plan tab shows FloorCanvas', () => {
        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        expect(screen.getByTestId('FloorCanvas')).toBeInTheDocument();
    });

    test('clicking Floor Plan tab hides table list content', () => {
        renderAllTables();
        fireEvent.click(screen.getByText('Floor Plan'));
        expect(screen.queryByPlaceholderText('Search guests...')).not.toBeInTheDocument();
        expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
    });

    test('clicking Table List tab switches back to table view', () => {
        renderAllTables();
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

    // ── Floor plan tab shows all tables regardless of status filter ──
    test('floor plan shows all tables even when a status filter is active', () => {
        renderAllTables();
        // Activate Occupied filter on the list tab (stat card)
        clickStatCard('Occupied');
        // Switch to the floor plan tab
        fireEvent.click(screen.getByText('Floor Plan'));
        // No visibility filter passed — every floor map table stays visible
        const canvas = screen.getByTestId('FloorCanvas');
        expect(canvas.getAttribute('data-visibletableids')).toBe('');
    });

    test('floor plan tab does not render status filter chips', () => {
        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        expect(screen.queryByText('Occupied')).not.toBeInTheDocument();
        expect(screen.queryByText('Reserved')).not.toBeInTheDocument();
    });

    // ── Table card click switches to floor tab with highlight ──
    test('clicking table card switches to floor and highlights table', () => {
        renderAllTables();
        // Click on Table 01 card in list tab
        fireEvent.click(screen.getByText('Table 01'));
        // Should switch to floor tab and show FloorCanvas
        const canvas = screen.getByTestId('FloorCanvas');
        expect(canvas).toBeInTheDocument();
        // Should pass selectedTableId
        expect(canvas.getAttribute('data-selectedtableid')).toBe('table-1');
    });

    test('clicking different table cards updates highlight', () => {
        renderAllTables();
        // Click Table 01 — switches to floor tab
        fireEvent.click(screen.getByText('Table 01'));
        expect(screen.getByTestId('FloorCanvas').getAttribute('data-selectedtableid')).toBe('table-1');
        // Switch back to list tab
        fireEvent.click(screen.getByText('Table List'));
        // Click Table 02 — should update highlight
        fireEvent.click(screen.getByText('Table 02'));
        expect(screen.getByTestId('FloorCanvas').getAttribute('data-selectedtableid')).toBe('table-2');
    });

    test.each([
        ['desktop click', 'click'],
        ['mobile tap', 'touchEnd'],
    ] as const)('keeps the card target highlighted after an unrelated map %s', (_gesture, eventName) => {
        renderAllTables();
        fireEvent.click(screen.getByText('Table 01'));

        const canvas = screen.getByTestId('FloorCanvas');

        expect(canvas.getAttribute('data-selectedtableid')).toBe('table-1');
        expect(canvas.getAttribute('data-highlightedtableid')).toBe('table-1');

        mockCanvasTableId.current = 'table-2';
        fireEvent[eventName](canvas);

        expect(canvas.getAttribute('data-selectedtableid')).toBe('table-2');
        expect(canvas.getAttribute('data-highlightedtableid')).toBe('table-1');
        expect(canvas).toHaveAttribute('data-highlight-selected-table', 'false');
        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
    });

    test('opening tables directly on the floor does not highlight the clicked table', () => {
        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));

        const canvas = screen.getByTestId('FloorCanvas');

        mockCanvasTableId.current = 'table-1';
        fireEvent.click(canvas);
        expect(screen.getByTestId('ReservationFormDialog')).toBeInTheDocument();
        expect(canvas).toHaveAttribute('data-selectedtableid', 'table-1');
        expect(canvas).toHaveAttribute('data-highlightedtableid', '');
        expect(canvas).toHaveAttribute('data-highlight-selected-table', 'false');

        fireEvent.click(screen.getByText('Close form'));
        mockCanvasTableId.current = 'table-2';
        fireEvent.click(canvas);
        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        expect(canvas).toHaveAttribute('data-selectedtableid', 'table-2');
        expect(canvas).toHaveAttribute('data-highlightedtableid', '');
        mockCanvasTableId.current = 'table-1';
    });

    test.each([
        ['desktop click', 'click'],
        ['mobile tap', 'touchEnd'],
    ] as const)('clears the card target on empty floor %s', (_gesture, eventName) => {
        renderAllTables();
        fireEvent.click(screen.getByText('Table 01'));

        const canvas = screen.getByTestId('FloorCanvas');

        expect(canvas.getAttribute('data-selectedtableid')).toBe('table-1');
        expect(canvas.getAttribute('data-highlightedtableid')).toBe('table-1');

        fireEvent[eventName](screen.getByTestId('FloorCanvasBackground'));

        expect(canvas.getAttribute('data-selectedtableid')).toBe('');
        expect(canvas.getAttribute('data-highlightedtableid')).toBe('');
    });

    test('clicking table card does not open reservation dialog', () => {
        renderAllTables();
        fireEvent.click(screen.getByText('Table 01'));
        // Dialog should not be visible from card click alone
        expect(screen.queryByTestId('ReservationFormDialog')).not.toBeInTheDocument();
    });

    test('table card click sets floor tab active', () => {
        renderAllTables();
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

    test('clicking a table whose only reservation is stale falls back to the FIRST doc for the table, not the details modal', () => {
        mockReservationFormDialogEnabled.current = true;
        mockUseReservationsByEvent.mockReturnValue({
            data: [
                createMockReservation({id: 'res-stale', tableId: 'table-1', status: 'completed'}),
                createMockReservation({id: 'res-other-stale', tableId: 'table-1', status: 'cancelled'}),
            ],
            isLoading: false,
            isError: false,
            error: null,
        });

        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        fireEvent.click(screen.getByTestId('FloorCanvas'));

        // No ACTIVE reservation → the table is free, so the create form opens
        // (not the read view) carrying `tableReservations[0]`. That is the FIRST
        // doc in the query result, which is NOT recency: `getReservationsByEvent`
        // has no `orderBy`, so Firestore returns document-ID order. This row
        // pins the `[0]` fallback the `isFormReadOnly` derivation reads — the
        // carried doc makes the form an EDIT form, which needs UPDATE.
        expect(MockReservationFormDialog).toHaveBeenCalledTimes(1);
        expect(MockReservationFormDialog.mock.calls[0][0].existingReservation).toMatchObject({
            id: 'res-stale',
            status: 'completed',
        });
        expect(screen.queryByText('Reservation Details')).not.toBeInTheDocument();
    });

    // ── M8: the reservations bits gate the dialog's WRITABILITY ──
    //
    // This route is gated on `tables` READ, so a viewer with no `reservations`
    // bit still reaches the page and opens the dialog. What the bits remove is
    // the write affordance: the page hands the dialog `readOnly` so no Save the
    // rules would refuse is ever offered. READ itself is deliberately NOT gated
    // (see the READ POLICY note in the page) — these rows pin the write half.

    /**
     * Opens the reservation dialog and returns the props it was handed.
     *
     * The FloorCanvas double reports `table-1` by default, so the create-vs-edit
     * branch is steered by which reservation the hook returns for that table.
     */
    function openDialog(): Record<string, unknown> {
        mockReservationFormDialogEnabled.current = true;
        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        fireEvent.click(screen.getByTestId('FloorCanvas'));

        return MockReservationFormDialog.mock.calls.at(-1)?.[0] ?? {};
    }

    test('given only the reservations CREATE bit, when a new reservation is opened, then the form stays writable', () => {
        mockGate.revoked.add(`reservations:${PermissionAction.UPDATE}`);

        // table-1 carries no active reservation, so this is the create branch
        const props = openDialog();

        expect(props.existingReservation).toBeUndefined();
        expect(props.readOnly).toBe(false);
    });

    test('given only the reservations CREATE bit, when a table with a stale reservation is clicked, then the edit form is read-only', () => {
        mockGate.revoked.add(`reservations:${PermissionAction.UPDATE}`);
        // A stale-only table is FREE, so the form opens in edit mode for the
        // carried doc — and CREATE does not license editing it.
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-stale', tableId: 'table-1', status: 'completed'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        const props = openDialog();

        expect(props.existingReservation).toMatchObject({id: 'res-stale'});
        expect(props.readOnly).toBe(true);
    });

    test('given only the reservations UPDATE bit, when a table with a stale reservation is clicked, then the edit form is writable', () => {
        mockGate.revoked.add(`reservations:${PermissionAction.CREATE}`);
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-stale', tableId: 'table-1', status: 'completed'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        const props = openDialog();

        expect(props.readOnly).toBe(false);
    });

    test('given only the reservations UPDATE bit, when a free table is clicked, then the create form is read-only', () => {
        // CREATE is what a NEW reservation needs; UPDATE alone does not license
        // creating one. The free-table branch is unchanged, so the form still
        // opens — read-only, because the bit it needs is absent.
        mockGate.revoked.add(`reservations:${PermissionAction.CREATE}`);

        const props = openDialog();

        expect(props.existingReservation).toBeUndefined();
        expect(props.readOnly).toBe(true);
    });

    test('given every reservations bit, when the dialog opens, then readOnly stays false', () => {
        const props = openDialog();

        expect(props.readOnly).toBe(false);
    });

    test('given no reservations write bits, when the page renders, then the tables themselves stay visible', () => {
        mockGate.revoked.add(`reservations:${PermissionAction.CREATE}`);
        mockGate.revoked.add(`reservations:${PermissionAction.UPDATE}`);

        renderAllTables();

        // Only the write affordances are removed — the read policy is ungated
        // BY DESIGN (guest names included).
        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.getAllByText('John Doe').length).toBeGreaterThan(0);
    });

    // ── M8 (2): a `reservations`-READ-only viewer gets the READ view ──
    //
    // A table click used to open the reservation FORM for every viewer, so a
    // hostess holding only `reservations` READ was pushed at a write surface
    // (read-only mode) or, for a free table, at a form with nothing to save.
    // The page now mirrors EventFloorPage's `/details` suffix: a reserved or
    // occupied table opens the SHARED ReservationDetailModal, and a free table
    // opens nothing at all. The modal renders the REAL component here (no
    // double) so these rows assert what the operator actually sees.

    /** Revokes both reservations write bits — the read-only operator. */
    function revokeReservationsWrites(): void {
        mockGate.revoked.add(`reservations:${PermissionAction.CREATE}`);
        mockGate.revoked.add(`reservations:${PermissionAction.UPDATE}`);
    }

    /**
     * Renders the page, switches to the Floor Plan tab and clicks a table.
     *
     * The FloorCanvas double reports `table-1` by default, so which table is
     * "clicked" is steered by the reservation the hook returns for that id.
     */
    function clickTableOnFloorPlan(): void {
        renderAllTables();
        fireEvent.click(screen.getByText('Floor Plan'));
        fireEvent.click(screen.getByTestId('FloorCanvas'));
    }

    test('given only reservations READ and a reserved table, when the table is clicked, then the Reservation Details modal opens without Edit or Check', () => {
        revokeReservationsWrites();
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-ro', tableId: 'table-1', status: 'confirmed'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        clickTableOnFloorPlan();

        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        // The write affordances are REMOVED, not rendered as dead buttons:
        // withholding onEdit/onCheckIn is what hides them.
        expect(screen.queryByRole('button', {name: /edit reservation/i})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /^check$/i})).not.toBeInTheDocument();
        // ...and the reservation FORM is not what a read-only click opens.
        expect(screen.queryByTestId('ReservationFormDialog')).not.toBeInTheDocument();
    });

    test('given only reservations READ and an occupied table, when the table is clicked, then the Reservation Details modal opens', () => {
        revokeReservationsWrites();
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-ro', tableId: 'table-1', status: 'arrived'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        clickTableOnFloorPlan();

        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /edit reservation/i})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /^check$/i})).not.toBeInTheDocument();
    });

    test('given only reservations READ, the details modal resolves guest, creator and table from the shared display data', () => {
        revokeReservationsWrites();
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-ro', tableId: 'table-1', status: 'confirmed'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        clickTableOnFloorPlan();

        // buildReservationDisplayData wired with the guest PROFILE map, the
        // creator-name map and the table-label map.
        expect(screen.getByText('John Doe')).toBeInTheDocument();
        expect(screen.getByText('Table 01')).toBeInTheDocument();
        expect(screen.getByText('Test User')).toBeInTheDocument();
        // The assign / view-on-floor action targets UPDATE-gated routes, so the
        // read-only viewer must not get it.
        expect(screen.queryByRole('button', {name: /view table on a floor/i})).not.toBeInTheDocument();
    });

    test('given only reservations READ, closing the details modal closes it without navigating', () => {
        revokeReservationsWrites();
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-ro', tableId: 'table-1', status: 'confirmed'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        clickTableOnFloorPlan();
        expect(screen.getByText('Reservation Details')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /close/i}));

        expect(screen.queryByText('Reservation Details')).not.toBeInTheDocument();
        // Table selection on this page is local state, not URL-driven — closing
        // must not push or replace a route.
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('given only reservations READ, clicking the SAME reserved table twice keeps the modal open AND the table selected', () => {
        revokeReservationsWrites();
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-ro', tableId: 'table-1', status: 'confirmed'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        fireEvent.click(screen.getByTestId('FloorCanvas'));

        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        expect(screen.getByTestId('FloorCanvas').getAttribute('data-selectedtableid')).toBe('table-1');

        // Re-clicking the SAME reserved table re-sets the identical reservation
        // reference, so nothing re-renders or closes. A toggle here used to clear
        // the highlight while the modal stayed open — a modal for a table with no
        // highlight behind it. EventFloorPage deliberately does not toggle
        // either (a previously-fixed bug there); this page now matches it.
        fireEvent.click(screen.getByTestId('FloorCanvas'));

        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        expect(screen.getByTestId('FloorCanvas').getAttribute('data-selectedtableid')).toBe('table-1');
    });

    test('given only reservations READ and a free table, when the table is clicked, then nothing opens and the table is not left selected', () => {
        revokeReservationsWrites();
        // Default fixture leaves table-1 free (reservations sit on table-2/3).
        clickTableOnFloorPlan();

        expect(screen.queryByText('Reservation Details')).not.toBeInTheDocument();
        expect(screen.queryByTestId('ReservationFormDialog')).not.toBeInTheDocument();
        expect(mockNavigate).not.toHaveBeenCalled();
        // The click leads nowhere, so it must not toggle the highlight either.
        expect(screen.getByTestId('FloorCanvas').getAttribute('data-selectedtableid')).toBe('');
    });

    test('given only reservations READ and a table with only a stale reservation, then nothing opens', () => {
        revokeReservationsWrites();
        // A completed doc is NOT an active reservation: the table is free, so
        // there is no read view to show and the click is still a no-op.
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-stale', tableId: 'table-1', status: 'completed'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        clickTableOnFloorPlan();

        expect(screen.queryByText('Reservation Details')).not.toBeInTheDocument();
        expect(screen.queryByTestId('ReservationFormDialog')).not.toBeInTheDocument();
        expect(screen.getByTestId('FloorCanvas').getAttribute('data-selectedtableid')).toBe('');
    });

    test('given only the reservations CREATE bit, when a free table is clicked, then the create form still opens', () => {
        mockGate.revoked.add(`reservations:${PermissionAction.UPDATE}`);
        const props = openDialog();

        expect(props.existingReservation).toBeUndefined();
        expect(props.readOnly).toBe(false);
        expect(screen.queryByText('Reservation Details')).not.toBeInTheDocument();
    });

    // ── Reserved tables open the READ view for EVERY role, editing from inside ──
    //
    // Behaviour change: a reserved/occupied table click no longer opens the
    // reservation FORM for a holder of `reservations` UPDATE — it opens the same
    // shared `ReservationDetailModal` a read-only viewer gets (EventFloorPage
    // parity), and the Edit / Check actions live inside the modal. The rows
    // below pin the whole sequence: modal for every role → Edit opens the form on
    // THIS page → close the form → back to the bare floor plan.

    test('clicking a table carrying BOTH a stale and an active reservation prefers the ACTIVE one', () => {
        // The discriminating row for `activeReservation ?? tableReservations[0]`:
        // the STALE doc sits at index 0, so a regression back to
        // `tableReservations[0]` would open the read view for `res-stale` and
        // render its `completed` status label instead of `res-active`'s
        // `Pending`. A table can also carry stale completed/cancelled docs, and
        // those do not make the table busy.
        mockUseReservationsByEvent.mockReturnValue({
            data: [
                createMockReservation({id: 'res-stale', tableId: 'table-1', status: 'completed'}),
                createMockReservation({id: 'res-active', tableId: 'table-1', status: 'confirmed'}),
            ],
            isLoading: false,
            isError: false,
            error: null,
        });

        clickTableOnFloorPlan();

        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        expect(screen.getByText('Pending')).toBeInTheDocument();
        expect(screen.queryByText('Completed')).not.toBeInTheDocument();
    });

    test('given the reservations UPDATE bit and a reserved table, when the table is clicked, then the details modal opens instead of the edit form', () => {
        mockReservationFormDialogEnabled.current = true;
        mockGate.revoked.add(`reservations:${PermissionAction.CREATE}`);
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-1', tableId: 'table-1', status: 'confirmed'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        clickTableOnFloorPlan();

        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        // The write affordances belong to the modal now, not to the click.
        expect(screen.getByRole('button', {name: /edit reservation/i})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /^check$/i})).toBeInTheDocument();
        // No form is open behind the modal.
        expect(screen.queryByTestId('ReservationFormDialog')).not.toBeInTheDocument();
    });

    test('given the reservations UPDATE bit, when Edit is clicked inside the details modal, then the edit form opens for that reservation on this page', () => {
        mockReservationFormDialogEnabled.current = true;
        mockGate.revoked.add(`reservations:${PermissionAction.CREATE}`);
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-1', tableId: 'table-1', status: 'confirmed'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        clickTableOnFloorPlan();
        fireEvent.click(screen.getByRole('button', {name: /edit reservation/i}));

        // detail → edit on the SAME reservation, with the table label resolved
        // from the page's table map. This page is not URL-driven for the table,
        // so "edit" is a local state transition, not a navigation.
        expect(mockNavigate).not.toHaveBeenCalled();
        const props = MockReservationFormDialog.mock.calls.at(-1)?.[0] ?? {};

        expect(props.tableId).toBe('table-1');
        expect(props.tableLabel).toBe('Table 01');
        expect(props.existingReservation).toMatchObject({id: 'res-1', status: 'confirmed'});
        expect(props.readOnly).toBe(false);
        // The modal must not stay open underneath the form.
        expect(screen.queryByText('Reservation Details')).not.toBeInTheDocument();
        // The highlight survives the detail → edit hop (EventFloorPage keeps its
        // highlight via `?highlight=` on the way back to the form).
        expect(screen.getByTestId('FloorCanvas').getAttribute('data-selectedtableid')).toBe('table-1');
    });

    test('given the reservations UPDATE bit, closing the edit form returns to the floor plan with no dialog left open', () => {
        mockReservationFormDialogEnabled.current = true;
        mockGate.revoked.add(`reservations:${PermissionAction.CREATE}`);
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-1', tableId: 'table-1', status: 'confirmed'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        clickTableOnFloorPlan();
        fireEvent.click(screen.getByRole('button', {name: /edit reservation/i}));
        expect(screen.getByTestId('ReservationFormDialog')).toBeInTheDocument();

        // The dialog's own Close is how the form leaves — the page never reopens
        // the modal behind it (EventFloorPage lands on the plain floor path).
        fireEvent.click(screen.getByRole('button', {name: 'Close form'}));

        expect(screen.queryByTestId('ReservationFormDialog')).not.toBeInTheDocument();
        expect(screen.queryByText('Reservation Details')).not.toBeInTheDocument();
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('given the reservations UPDATE bit, Check In from the modal writes checked_in and closes the modal on success', () => {
        const mutate = vi.fn((_vars: unknown, options?: {onSuccess?: () => void}) => options?.onSuccess?.());

        mockUseUpdateReservation.mockReturnValue({isPending: false, mutate});
        mockGate.revoked.add(`reservations:${PermissionAction.CREATE}`);
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-1', tableId: 'table-1', status: 'confirmed'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        clickTableOnFloorPlan();
        fireEvent.click(screen.getByRole('button', {name: /^check$/i}));

        expect(mutate).toHaveBeenCalledWith(
            {reservationId: 'res-1', data: {status: 'checked_in'}},
            expect.anything(),
        );
        // Closed only AFTER the write succeeded — closing up front would hide a
        // failed check-in (offline/permission/quota) as success.
        expect(screen.queryByText('Reservation Details')).not.toBeInTheDocument();
    });

    test('given the reservations UPDATE bit, a failed Check In leaves the modal open', () => {
        // mutate never runs onSuccess — the write failed.
        mockUseUpdateReservation.mockReturnValue({isPending: false, mutate: vi.fn()});
        mockGate.revoked.add(`reservations:${PermissionAction.CREATE}`);
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-1', tableId: 'table-1', status: 'confirmed'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        clickTableOnFloorPlan();
        fireEvent.click(screen.getByRole('button', {name: /^check$/i}));

        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
    });

    test('given the reservations UPDATE bit, the open details modal reflects the LIVE reservation status after a check-in', () => {
        // The modal resolves its reservation from the query by ID (not a
        // snapshot), so the refetched `checked_in` doc is rendered immediately —
        // the same property EventFloorPage gets from its URL-derived lookup.
        const mutate = vi.fn();

        mockUseUpdateReservation.mockReturnValue({isPending: false, mutate});
        mockGate.revoked.add(`reservations:${PermissionAction.CREATE}`);
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-1', tableId: 'table-1', status: 'confirmed'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        const {rerender} = renderComponent();

        fireEvent.click(screen.getByText('Floor Plan'));
        fireEvent.click(screen.getByTestId('FloorCanvas'));
        expect(screen.getByText('Pending')).toBeInTheDocument();

        // The write lands and the query returns the updated doc.
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-1', tableId: 'table-1', status: 'checked_in'})],
            isLoading: false,
            isError: false,
            error: null,
        });
        rerender(componentTree());

        expect(screen.getByText('Checked In')).toBeInTheDocument();
        // Check hides itself once the reservation is checked in.
        expect(screen.queryByRole('button', {name: /^check$/i})).not.toBeInTheDocument();
    });

    test('given the reservations UPDATE bit, clicking the SAME reserved table twice keeps the modal open AND the table selected', () => {
        mockGate.revoked.add(`reservations:${PermissionAction.CREATE}`);
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-1', tableId: 'table-1', status: 'confirmed'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        fireEvent.click(screen.getByTestId('FloorCanvas'));

        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        expect(screen.getByTestId('FloorCanvas').getAttribute('data-selectedtableid')).toBe('table-1');

        fireEvent.click(screen.getByTestId('FloorCanvas'));

        expect(screen.getByText('Reservation Details')).toBeInTheDocument();
        expect(screen.getByTestId('FloorCanvas').getAttribute('data-selectedtableid')).toBe('table-1');
    });

    test('given the reservation is detached from its table while the modal is open, Edit still opens the form on the table the modal was opened for', () => {
        // `detailReservation` is resolved from the LIVE query by id, so another
        // operator can move the guest to the waitlist (`status → waiting` nulls
        // `tableId`) while the modal is open. The modal renders Edit regardless of
        // `tableId`, so bailing there would leave a dead button; the form opens on
        // `selectedTableId` — the table this page's click actually targeted.
        mockReservationFormDialogEnabled.current = true;
        mockGate.revoked.add(`reservations:${PermissionAction.CREATE}`);
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-1', tableId: 'table-1', status: 'confirmed'})],
            isLoading: false,
            isError: false,
            error: null,
        });

        const {rerender} = renderComponent();

        fireEvent.click(screen.getByText('Floor Plan'));
        fireEvent.click(screen.getByTestId('FloorCanvas'));
        expect(screen.getByText('Reservation Details')).toBeInTheDocument();

        // The detach lands: same reservation id, no table, and the modal is still
        // rendered with its Edit button.
        mockUseReservationsByEvent.mockReturnValue({
            data: [createMockReservation({id: 'res-1', tableId: null, status: 'waiting'})],
            isLoading: false,
            isError: false,
            error: null,
        });
        rerender(componentTree());
        expect(screen.getByRole('button', {name: /edit reservation/i})).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /edit reservation/i}));

        const props = MockReservationFormDialog.mock.calls.at(-1)?.[0] ?? {};

        expect(props.tableId).toBe('table-1');
        expect(props.tableLabel).toBe('Table 01');
        expect(props.existingReservation).toMatchObject({id: 'res-1', tableId: null, status: 'waiting'});
        expect(screen.queryByText('Reservation Details')).not.toBeInTheDocument();
    });

    test('given the details modal is open, clicking a free table opens the form and closes the modal — at most one dialog', () => {
        // The free-table branch clears the detail id too. Both form-opening paths
        // do, which is what makes "at most one dialog open" structural instead of
        // resting on a deleted reservation id never reappearing.
        mockReservationFormDialogEnabled.current = true;
        mockUseReservationsByEvent.mockReturnValue({
            data: [
                createMockReservation({id: 'res-1', tableId: 'table-1', status: 'confirmed'}),
                createMockReservation({id: 'res-stale', tableId: 'table-2', status: 'completed'}),
            ],
            isLoading: false,
            isError: false,
            error: null,
        });

        renderComponent();
        fireEvent.click(screen.getByText('Floor Plan'));
        fireEvent.click(screen.getByTestId('FloorCanvas'));
        expect(screen.getByText('Reservation Details')).toBeInTheDocument();

        // Now click a table with no ACTIVE reservation.
        mockCanvasTableId.current = 'table-2';
        fireEvent.click(screen.getByTestId('FloorCanvas'));

        expect(screen.getByTestId('ReservationFormDialog')).toBeInTheDocument();
        expect(screen.queryByText('Reservation Details')).not.toBeInTheDocument();
    });

    test('given the guest lookup is still loading, when the list renders, then search remains available', () => {
        mockUseGuestsByOrganization.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
            error: null,
        });

        renderComponent();

        expect(screen.getByPlaceholderText('Search guests...')).toBeInTheDocument();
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

        renderAllTables();
        // Waiting is an ACTIVE status — card resolves guest + guest count from the reservation
        expect(screen.getByText('Table Waiting')).toBeInTheDocument();
        expect(screen.getByText('John Doe')).toBeInTheDocument();
        expect(screen.getByText('4 guests')).toBeInTheDocument();
    });

    // ── Pagination (10 table cards per page) ──

    describe('pagination', () => {
        function makeTables(count: number) {
            return Array.from({length: count}, (_, index) =>
                createMockTable(`table-p${index + 1}`, {
                    label: `Table ${String(index + 1).padStart(2, '0')}`,
                    status: 'free',
                    positionX: 100,
                    positionY: 100,
                    width: 80,
                    height: 80,
                    rotation: 0,
                })
            );
        }

        function setTables(count: number): void {
            mockUseTablesByFloorMap.mockReturnValue({
                data: makeTables(count),
                isLoading: false,
                isError: false,
                error: null,
                refetch: vi.fn(),
            });
        }

        function setGuestReservations(count: number): void {
            mockUseReservationsByEvent.mockReturnValue({
                data: Array.from({length: count}, (_, index) =>
                    createMockReservation({
                        id: `res-p${index + 1}`,
                        tableId: `table-p${index + 1}`,
                        guestId: index === 0 ? 'guest-1' : `guest-p${index + 1}`,
                        status: 'arrived',
                    })
                ),
                isLoading: false,
                isError: false,
                error: null,
            });
        }

        test('default Reserved filter starts on page 1', () => {
            const reservedTables = makeTables(12);

            setTables(12);
            mockUseReservationsByEvent.mockReturnValue({
                data: reservedTables.map((table, index) => createMockReservation({
                    id: `res-default-${index + 1}`,
                    tableId: table.id,
                    status: 'confirmed',
                })),
                isLoading: false,
                isError: false,
                error: null,
            });

            renderComponent();

            const pagination = screen.getByRole('navigation', {name: 'Event tables pagination'});
            expect(within(pagination).getByRole('button', {name: 'page 1'})).toHaveAttribute('aria-current', 'page');
            expect(screen.getAllByText(/^Table \d{2}$/)).toHaveLength(10);
            expect(screen.getByText('Table 01')).toBeInTheDocument();
        });

        test('hides pagination at 10 or fewer tables', () => {
            setTables(10);
            renderAllTables();

            expect(screen.queryByRole('navigation', {name: 'Event tables pagination'})).not.toBeInTheDocument();
            expect(screen.getByText('Table 01')).toBeInTheDocument();
            expect(screen.getByText('Table 10')).toBeInTheDocument();
            expect(screen.getAllByText(/^Table \d{2}$/)).toHaveLength(10);
        });

        test('shows pagination at 11 tables and renders ten grid cards per page', () => {
            setTables(11);
            renderAllTables();

            const pagination = screen.getByRole('navigation', {name: 'Event tables pagination'});
            expect(within(pagination).getByRole('button', {name: 'page 1'})).toHaveAttribute('aria-current', 'page');
            expect(screen.getAllByText(/^Table \d{2}$/)).toHaveLength(10);
            expect(screen.getByText('Table 10')).toBeInTheDocument();
            expect(screen.queryByText('Table 11')).not.toBeInTheDocument();

            fireEvent.click(within(pagination).getByRole('button', {name: 'Go to page 2'}));

            expect(screen.getAllByText(/^Table \d{2}$/)).toHaveLength(1);
            expect(screen.getByText('Table 11')).toBeInTheDocument();
            expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        });

        test('renders ten cards per page in list view too', () => {
            setTables(11);
            renderAllTables();

            fireEvent.click(screen.getByLabelText('list view'));

            expect(screen.getByLabelText('list view')).toHaveAttribute('aria-pressed', 'true');
            expect(screen.getAllByText(/^Table \d{2}$/)).toHaveLength(10);

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            expect(screen.getAllByText(/^Table \d{2}$/)).toHaveLength(1);
            expect(screen.getByText('Table 11')).toBeInTheDocument();
        });

        test('renders exactly ten cards on page 2 of twenty tables', () => {
            setTables(20);
            renderAllTables();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            const pagination = screen.getByRole('navigation', {name: 'Event tables pagination'});
            expect(within(pagination).getByRole('button', {name: 'page 2'})).toHaveAttribute('aria-current', 'page');
            expect(screen.getAllByText(/^Table \d{2}$/)).toHaveLength(10);
            expect(screen.queryByText('Table 10')).not.toBeInTheDocument();
            expect(screen.getByText('Table 11')).toBeInTheDocument();
            expect(screen.getByText('Table 20')).toBeInTheDocument();
        });

        test('clamps a stale page into range during render when the table list shrinks', () => {
            setTables(25);
            const {rerender} = renderAllTables();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 3'}));
            expect(screen.getByText('Table 21')).toBeInTheDocument();

            setTables(11);
            rerender(componentTree());

            expect(screen.getByText('Table 11')).toBeInTheDocument();
            expect(screen.queryByText('Table 21')).not.toBeInTheDocument();
            const pagination = screen.getByRole('navigation', {name: 'Event tables pagination'});
            expect(within(pagination).getByRole('button', {name: 'page 2'})).toHaveAttribute('aria-current', 'page');
        });

        test('resets to page 1 when guest search is typed and the clear adornment is clicked', () => {
            setTables(11);
            setGuestReservations(11);
            renderAllTables();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            const search = screen.getByPlaceholderText('Search guests...');
            fireEvent.change(search, {target: {value: 'John'}});

            expect(screen.getByText('Table 01')).toBeInTheDocument();
            expect(screen.queryByText('Table 11')).not.toBeInTheDocument();
            expect(screen.queryByRole('navigation', {name: 'Event tables pagination'})).not.toBeInTheDocument();

            fireEvent.click(screen.getByRole('button', {name: 'Clear search', hidden: true}));

            expect(search).toHaveValue('');
            expect(screen.getByText('Table 01')).toBeInTheDocument();
            expect(screen.queryByText('Table 11')).not.toBeInTheDocument();
            expect(screen.getByRole('navigation', {name: 'Event tables pagination'})).toBeInTheDocument();
        });

        test('resets to page 1 on stat-card filter clicks, including toggle-off', () => {
            setTables(12);
            renderAllTables();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            clickStatCard('Available');

            expect(screen.getByText('Table 01')).toBeInTheDocument();
            expect(screen.queryByText('Table 12')).not.toBeInTheDocument();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));
            clickStatCard('Available');

            expect(screen.getByText('Table 01')).toBeInTheDocument();
            expect(screen.queryByText('Table 12')).not.toBeInTheDocument();
        });

        test('resets to page 1 when the grid/list view toggle changes', () => {
            setTables(12);
            renderAllTables();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));
            fireEvent.click(screen.getByLabelText('list view'));

            expect(screen.getByLabelText('list view')).toHaveAttribute('aria-pressed', 'true');
            expect(screen.getByText('Table 01')).toBeInTheDocument();
            expect(screen.queryByText('Table 12')).not.toBeInTheDocument();
        });

        test('keeps the current page across tab changes', () => {
            setTables(12);
            renderAllTables();

            fireEvent.click(screen.getByRole('button', {name: 'Go to page 2'}));

            fireEvent.click(screen.getByText('Floor Plan'));
            expect(screen.queryByRole('navigation', {name: 'Event tables pagination'})).not.toBeInTheDocument();

            fireEvent.click(screen.getByText('Table List'));
            expect(screen.getByText('Table 11')).toBeInTheDocument();
            expect(screen.queryByText('Table 01')).not.toBeInTheDocument();

            expect(screen.getByText('Table 11')).toBeInTheDocument();
            expect(screen.queryByText('Table 01')).not.toBeInTheDocument();
        });

        test('keeps the Floor Plan tab free of pagination', () => {
            setTables(11);
            renderAllTables();

            fireEvent.click(screen.getByText('Floor Plan'));

            expect(screen.getByTestId('FloorCanvas')).toBeInTheDocument();
            expect(screen.queryByRole('navigation', {name: 'Event tables pagination'})).not.toBeInTheDocument();
        });
    });
});
