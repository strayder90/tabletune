import React from 'react';
import {act} from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import ReservationFloorPlanPage from '@modules/reservations/pages/ReservationFloorPlanPage';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';
import type {MobileSection} from '@modules/dashboard/types';

// ── Mocks ──

const mockUseEvent = vi.hoisted(() => vi.fn());
const mockUseEventFloorMap = vi.hoisted(() => vi.fn());
const mockUseFloorMap = vi.hoisted(() => vi.fn());
const mockUseGuest = vi.hoisted(() => vi.fn());
const mockUseReservationsByEvent = vi.hoisted(() => vi.fn());
const mockUpdateReservationMutate = vi.hoisted(() => vi.fn());
const mutationState = vi.hoisted(() => ({isPending: false}));
const mockUseTablesByFloorMap = vi.hoisted(() => vi.fn());
const mockUseTableStatusMap = vi.hoisted(() => vi.fn());
const mockNavigate = vi.hoisted(() => vi.fn());
const mockUseParams = vi.hoisted(() => vi.fn());
const mockFitToScreen = vi.hoisted(() => vi.fn());

vi.mock('@modules/floorEditor/hooks/useCanvasZoom', async () => {
    const actual = await vi.importActual<typeof import('@modules/floorEditor/hooks/useCanvasZoom')>(
        '@modules/floorEditor/hooks/useCanvasZoom'
    );

    return {
        ...actual,
        // Keep the real gesture hook (canvas props stay intact) and observe only
        // the header's fitToScreen call at the hook boundary.
        useCanvasZoom: (...args: Parameters<typeof actual.useCanvasZoom>) => ({
            ...actual.useCanvasZoom(...args),
            fitToScreen: mockFitToScreen,
        }),
    };
});

vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => ({id: 'venue-1', organizationId: 'org-1', timeZone: 'UTC'})}));

const mockHolds = vi.hoisted((): {current: unknown[]} => ({current: []}));
vi.mock('@/hooks/useTableHolds', async (importOriginal) => ({
    ...await importOriginal<typeof import('@/hooks/useTableHolds')>(), useDayToDayHolds: () => mockHolds.current,
}));

vi.mock('@/hooks/events.hooks', () => ({
    useEvent: (...args: unknown[]) => mockUseEvent(...args),
}));

vi.mock('@/hooks/eventFloorMaps.hooks', () => ({
    useEventFloorMap: (...args: unknown[]) => mockUseEventFloorMap(...args),
}));

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useFloorMap: (...args: unknown[]) => mockUseFloorMap(...args),
}));

vi.mock('@/hooks/guests.hooks', () => ({
    useGuest: (...args: unknown[]) => mockUseGuest(...args),
}));

vi.mock('@/hooks/reservations.hooks', () => ({
    useReservationsByEvent: (...args: unknown[]) => mockUseReservationsByEvent(...args),
    useUpdateReservation: () => ({
        mutate: mockUpdateReservationMutate,
        mutateAsync: vi.fn(),
        isPending: mutationState.isPending,
        reset: vi.fn(),
    }),
}));

vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByFloorMap: (...args: unknown[]) => mockUseTablesByFloorMap(...args),
}));

vi.mock('@/hooks/useTableStatusMap', () => ({
    useTableStatusMap: (...args: unknown[]) => mockUseTableStatusMap(...args),
}));

const MockFloorCanvas = vi.fn();

vi.mock('@modules/floorEditor/components/FloorCanvas', () => ({
    default: (...args: unknown[]) => MockFloorCanvas(...args),
}));

vi.mock('@modules/dashboard/components/MobileBottomNav', () => ({
    default: function MockMobileBottomNav(props: {
        value: MobileSection;
        isMenuActive: boolean;
        onChange: (section: MobileSection) => void;
    }) {
        return (
            <div data-testid='mock-bottom-nav' data-value={props.value} data-menu-active={String(props.isMenuActive)}>
                {(['overview', 'events', 'reservations', 'menu'] as MobileSection[]).map((section) => (
                    <button key={section} data-testid={`nav-${section}`} onClick={() => props.onChange(section)}>
                        {section}
                    </button>
                ))}
            </div>
        );
    },
}));

vi.mock('react-router-dom', () => ({
    useInRouterContext: () => false,
    useNavigate: () => mockNavigate,
    useLocation: () => ({pathname: '/', search: '', hash: '', state: null}),
    useParams: (...args: unknown[]) => mockUseParams(...args),
}));

// ── Fixtures ──

const mockEvent = {
    id: 'event-1',
    organizationId: 'org-1',
    venueId: 'venue-1',
    name: 'Summer Party',
    floorMapSnapshotId: 'snap-1',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
};

const mockEventFloorMap = {
    id: 'snap-1',
    eventId: 'event-1',
    venueId: 'venue-1',
    organizationId: 'org-1',
    originalFloorMapId: 'fm-1',
    originalFloorMapVersion: 1,
    canvasData: '{}',
    createdAt: '2026-01-01T00:00:00Z',
};

const mockFloorMap = {
    id: 'fm-1',
    venueId: 'venue-1',
    organizationId: 'org-1',
    name: 'Main Floor',
    activeMap: true,
    canvasWidth: 900,
    canvasHeight: 1305,
    gridStep: 24,
    backgroundColor: '#333333',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
};

const mockTables = [
    {
        id: 'table-1',
        venueId: 'venue-1',
        floorMapId: 'fm-1',
        label: 'T-01',
        capacity: 4,
        shape: 'round',
        positionX: 100,
        positionY: 100,
        width: 80,
        height: 80,
        rotation: 0,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
    },
    {
        id: 'table-2',
        venueId: 'venue-1',
        floorMapId: 'fm-1',
        label: 'T-02',
        capacity: 6,
        shape: 'round',
        positionX: 300,
        positionY: 100,
        width: 80,
        height: 80,
        rotation: 0,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
    },
];

const mockGuest = {
    id: 'guest-1',
    organizationId: 'org-1',
    firstName: 'John',
    lastName: 'Doe',
    phoneNumber: '+1000',
    email: 'john@example.com',
    notes: '',
    tags: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
};

function makeReservation(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        id: 'res-1',
        organizationId: 'org-1',
        venueId: 'venue-1',
        eventId: 'event-1',
        guestId: 'guest-1',
        tableId: 'table-2',
        status: 'pending',
        guestsCount: 4,
        deposit: 0,
        depositCurrency: 'USD',
        notes: '',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        createdBy: 'user-1',
        ...overrides,
    };
}

// ── Helpers ──

function DrawerStateProbe(): React.JSX.Element {
    const {isDrawerOpen} = useDrawer();

    return <div data-testid='drawer-state'>{String(isDrawerOpen)}</div>;
}

function setMobileViewport(isMobile: boolean): void {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: isMobile,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
    })) as unknown as typeof window.matchMedia;
}

function renderPage() {
    return render(
        <ThemeProvider>
            <DrawerContextProvider>
                <DrawerStateProbe />
                <ReservationFloorPlanPage />
            </DrawerContextProvider>
        </ThemeProvider>
    );
}

function checkInDialogBody(): HTMLElement {
    return screen.getByText((content: string, element: Element | null) =>
        element?.tagName === 'P' && content.includes('Check in') && content.includes('at the table')
    );
}

function setHighlightedReservation(status: string): void {
    mockUseParams.mockReturnValue({eventId: 'event-1', floorId: 'fm-1', tableId: 'table-1'});
    mockUseReservationsByEvent.mockReturnValue({
        data: [makeReservation({id: 'res-1', tableId: 'table-1', status, guestId: 'guest-1'})],
        isLoading: false,
    });
}

describe('ReservationFloorPlanPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockFitToScreen.mockClear();
        mutationState.isPending = false;
        mockUpdateReservationMutate.mockReset();
        MockFloorCanvas.mockReturnValue(<div data-testid='mock-floor-canvas' />);
        mockUseParams.mockReturnValue({eventId: 'event-1', floorId: 'fm-1', tableId: undefined});
        setMobileViewport(false);
        window.ResizeObserver = class implements ResizeObserver {
            observe = vi.fn();
            unobserve = vi.fn();
            disconnect = vi.fn();
        } as unknown as typeof ResizeObserver;

        mockUseEvent.mockReturnValue({data: mockEvent, isLoading: false, isError: false});
        mockUseEventFloorMap.mockReturnValue({data: mockEventFloorMap, isLoading: false});
        mockUseFloorMap.mockReturnValue({data: mockFloorMap, isLoading: false});
        mockUseTablesByFloorMap.mockReturnValue({data: mockTables, isLoading: false});
        mockUseReservationsByEvent.mockReturnValue({data: [], isLoading: false});
        mockUseTableStatusMap.mockReturnValue({});
        mockUseGuest.mockReturnValue({data: null});
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    // ── Header ──

    test('renders header with event name, subtitle, and a Re-center control, with no status legend', () => {
        renderPage();

        expect(screen.getByText('Summer Party')).toBeInTheDocument();
        expect(screen.getByText('View, manage and organize all your tables.')).toBeInTheDocument();
        expect(screen.getByTestId('ArrowBackRoundedIcon')).toBeInTheDocument();
        expect(screen.queryByText('Reserved')).not.toBeInTheDocument();
        expect(screen.queryByText('Occupied')).not.toBeInTheDocument();

        const recenterButtons = screen.getAllByRole('button', {name: 'recenter floor map'});
        expect(recenterButtons).toHaveLength(1);
        fireEvent.click(recenterButtons[0]);
        expect(mockFitToScreen).toHaveBeenCalledTimes(1);
    });

    test('falls back to generic header while event data is loading', () => {
        mockUseEvent.mockReturnValue({data: undefined, isLoading: true, isError: false});

        renderPage();

        expect(screen.getByText('Tables Management')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'recenter floor map'})).toBeInTheDocument();
    });

    test('back arrow navigates to reservations list', () => {
        renderPage();

        fireEvent.click(screen.getByTestId('ArrowBackRoundedIcon').closest('button')!);

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
    });

    // ── Loading states ──

    test('shows loading spinner while event loads', () => {
        mockUseEvent.mockReturnValue({data: undefined, isLoading: true, isError: false});

        renderPage();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByTestId('mock-floor-canvas')).not.toBeInTheDocument();
    });

    test('shows loading spinner while event floor map loads', () => {
        mockUseEventFloorMap.mockReturnValue({data: undefined, isLoading: true});

        renderPage();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('shows loading spinner while tables load', () => {
        mockUseTablesByFloorMap.mockReturnValue({data: undefined, isLoading: true});

        renderPage();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('shows loading spinner while floor map data loads', () => {
        mockUseFloorMap.mockReturnValue({data: null, isLoading: true});

        renderPage();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    // ── Error state ──

    test('renders event-not-found error state with back action', () => {
        mockUseEvent.mockReturnValue({data: null, isLoading: false, isError: true});

        renderPage();

        expect(screen.getByText('Event not found')).toBeInTheDocument();
        expect(
            screen.getByText(/This event may have been deleted or you don't have access\./)
        ).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Back to Reservations'}));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
    });

    test('error state renders mobile bottom nav on mobile viewports', () => {
        setMobileViewport(true);
        mockUseEvent.mockReturnValue({data: null, isLoading: false, isError: true});

        renderPage();

        expect(screen.getByTestId('mock-bottom-nav')).toBeInTheDocument();
    });

    // ── Empty state ──

    test('renders no-floor-map empty state when event lacks a snapshot', () => {
        mockUseParams.mockReturnValue({eventId: 'event-1', tableId: undefined});
        mockUseEvent.mockReturnValue({data: {...mockEvent, floorMapSnapshotId: null}, isLoading: false, isError: false});
        mockUseEventFloorMap.mockReturnValue({data: undefined, isLoading: false});
        mockUseFloorMap.mockReturnValue({data: null, isLoading: false});
        mockUseTablesByFloorMap.mockReturnValue({data: undefined, isLoading: false});

        renderPage();

        expect(screen.getByText('No Floor Map Assigned')).toBeInTheDocument();
        expect(screen.getByText(/doesn't have a floor map yet/)).toBeInTheDocument();
        expect(screen.queryByTestId('mock-floor-canvas')).not.toBeInTheDocument();
    });

    // ── Floor canvas ──

    test('renders floor canvas with preview props and room geometry', () => {
        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        expect(callArg).toMatchObject({
            eventId: 'event-1',
            floorMapId: 'fm-1',
            showGrid: false,
            previewMode: true,
            tableClickable: true,
            backgroundColor: '#333333',
            roomWidth: 900,
            roomHeight: 1305,
            gridStep: 24,
            tableStatusOverride: {},
        });
        expect(callArg.selectedTableId).toBeUndefined();
        expect(callArg.onTableClick).toBeInstanceOf(Function);
        expect(callArg.transformRef).toBeDefined();
        expect(callArg.commitTransform).toBeInstanceOf(Function);
        expect(screen.queryAllByText(/^-?\d+%$/)).toHaveLength(0);
        expect(screen.queryByTestId('AddOutlinedIcon')).not.toBeInTheDocument();
        expect(screen.queryByTestId('RemoveOutlinedIcon')).not.toBeInTheDocument();
        expect(screen.queryByTestId('CenterFocusStrongOutlinedIcon')).not.toBeInTheDocument();
    });

    test('falls back to snapshot id for floor map when event floor map record is missing', () => {
        mockUseParams.mockReturnValue({eventId: 'event-1', tableId: undefined});
        mockUseEventFloorMap.mockReturnValue({data: undefined, isLoading: false});

        renderPage();

        expect(MockFloorCanvas.mock.calls[0][0].floorMapId).toBe('snap-1');
    });

    test('applies default room geometry when floor map data is missing', () => {
        mockUseFloorMap.mockReturnValue({data: null, isLoading: false});

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        expect(callArg.backgroundColor).toBe('#333333');
        expect(callArg.gridStep).toBeGreaterThan(0);
        expect(callArg.roomWidth).toBeGreaterThan(0);
        expect(callArg.roomHeight).toBeGreaterThan(0);
    });

    // ── Highlight query param ──

    test('initializes selected table from tableId route param', () => {
        mockUseParams.mockReturnValue({eventId: 'event-1', floorId: 'fm-1', tableId: 'table-1'});

        renderPage();

        expect(MockFloorCanvas.mock.calls[0][0].selectedTableId).toBe('table-1');
    });

    test('canvas click keeps table selection', () => {
        mockUseParams.mockReturnValue({eventId: 'event-1', floorId: 'fm-1', tableId: 'table-1'});

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onCanvasClick();
        });

        expect(MockFloorCanvas.mock.calls.at(-1)?.[0].selectedTableId).toBe('table-1');
    });

    test('keeps the route table highlighted while selecting another table', () => {
        mockUseParams.mockReturnValue({eventId: 'event-1', floorId: 'fm-1', tableId: 'table-1'});
        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls.at(-1)?.[0].onTableClick('table-2');
        });

        const selected = MockFloorCanvas.mock.calls.at(-1)?.[0];
        expect(selected.selectedTableId).toBe('table-2');
        expect(selected.highlightedTableId).toBe('table-1');

        act(() => {
            selected.onCanvasClick();
        });

        const afterCanvasClick = MockFloorCanvas.mock.calls.at(-1)?.[0];
        expect(afterCanvasClick.selectedTableId).toBe('table-1');
        expect(afterCanvasClick.highlightedTableId).toBe('table-1');
    });

    // ── Table selection / snackbars ──

    test('free table click shows check-in hint and highlights table', () => {
        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        expect(screen.getByText('Please check in reservation to already assigned table.')).toBeInTheDocument();
        expect(MockFloorCanvas.mock.calls.at(-1)?.[0].selectedTableId).toBe('table-1');
    });

    test('clicking the selected table again clears selection', () => {
        renderPage();

        const canvas = MockFloorCanvas.mock.calls[0][0];

        act(() => {
            canvas.onTableClick('table-1');
        });
        act(() => {
            canvas.onTableClick('table-1');
        });

        expect(MockFloorCanvas.mock.calls.at(-1)?.[0].selectedTableId).toBeUndefined();
    });

    test('table with a different reservation shows assigned snackbar', () => {
        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation({id: 'res-1', tableId: 'table-2'})],
            isLoading: false,
        });

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-2');
        });

        expect(screen.getByText('Table has a different reservation assigned.')).toBeInTheDocument();
        expect(screen.queryByRole('heading', {level: 2, name: 'Check in Reservation'})).not.toBeInTheDocument();
    });

    test('highlighted table with arrived reservation shows checked-in snackbar', () => {
        setHighlightedReservation('arrived');

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        expect(screen.getByText('Table has checked in reservation.')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Check'})).not.toBeInTheDocument();
    });

    test('highlighted checked-in table is read-only', () => {
        setHighlightedReservation('checked_in');

        renderPage();

        expect(MockFloorCanvas.mock.calls[0][0].selectedTableId).toBe('table-1');

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        expect(screen.queryByRole('heading', {level: 2, name: 'Check in Reservation'})).not.toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(MockFloorCanvas.mock.calls.at(-1)?.[0].selectedTableId).toBe('table-1');
    });

    // ── Check-in dialog ──

    test('opens check-in dialog for highlighted pending reservation with guest name', () => {
        setHighlightedReservation('pending');
        mockUseGuest.mockReturnValue({data: mockGuest});

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        expect(screen.getByRole('heading', {level: 2, name: 'Check in Reservation'})).toBeInTheDocument();
        expect(checkInDialogBody()).toHaveTextContent('Check in John Doe at the table T-01');
    });

    test('uses raw table id for label when table record is missing', () => {
        mockUseParams.mockReturnValue({eventId: 'event-1', floorId: 'fm-1', tableId: 'table-9'});
        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation({id: 'res-9', tableId: 'table-9', status: 'pending'})],
            isLoading: false,
        });

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-9');
        });

        expect(checkInDialogBody()).toHaveTextContent('Check in ... at the table table-9');
    });

    test('check-in dialog footer buttons render sentence-case labels without uppercase transform', () => {
        // Given a pending reservation whose check-in dialog is open
        setHighlightedReservation('pending');

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        // Then both footer actions read sentence-case...
        const cancelButton = screen.getByRole('button', {name: 'Cancel'});
        const checkButton = screen.getByRole('button', {name: 'Check'});

        // ...and neither relies on MUI's uppercase default for its casing.
        expect(cancelButton).toHaveStyle({textTransform: 'none'});
        expect(checkButton).toHaveStyle({textTransform: 'none'});
    });

    test('cancel closes check-in dialog without mutating', async () => {
        setHighlightedReservation('pending');

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

        await waitFor(() => {
            expect(screen.queryByRole('heading', {level: 2, name: 'Check in Reservation'})).not.toBeInTheDocument();
        });
        expect(mockUpdateReservationMutate).not.toHaveBeenCalled();
    });

    test('close icon closes check-in dialog', async () => {
        setHighlightedReservation('pending');

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        fireEvent.click(screen.getByTestId('CloseIcon'));

        await waitFor(() => {
            expect(screen.queryByRole('heading', {level: 2, name: 'Check in Reservation'})).not.toBeInTheDocument();
        });
        expect(mockUpdateReservationMutate).not.toHaveBeenCalled();
    });

    test('confirm check-in calls mutation and closes dialog on success', async () => {
        mockUpdateReservationMutate.mockImplementation((_payload: unknown, options?: {onSuccess?: () => void}) => {
            options?.onSuccess?.();
        });
        setHighlightedReservation('pending');

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        fireEvent.click(screen.getByRole('button', {name: 'Check'}));

        expect(mockUpdateReservationMutate).toHaveBeenCalledWith(
            {reservationId: 'res-1', data: {status: 'checked_in'}},
            expect.objectContaining({onSuccess: expect.any(Function)})
        );
        await waitFor(() => {
            expect(screen.queryByRole('heading', {level: 2, name: 'Check in Reservation'})).not.toBeInTheDocument();
        });
    });

    test('falls back to empty event id when route param is missing', () => {
        mockUseParams.mockReturnValue({});

        renderPage();

        expect(MockFloorCanvas.mock.calls[0][0].eventId).toBe('');
    });

    test('escape key closes the check-in dialog via its onClose', async () => {
        setHighlightedReservation('pending');

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });
        expect(screen.getByRole('heading', {level: 2, name: 'Check in Reservation'})).toBeInTheDocument();

        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});

        await waitFor(() => {
            expect(screen.queryByRole('heading', {level: 2, name: 'Check in Reservation'})).not.toBeInTheDocument();
        });
        expect(mockUpdateReservationMutate).not.toHaveBeenCalled();
    });

    test('escape key cannot close the check-in dialog while mutation pending, closes when done', async () => {
        setHighlightedReservation('pending');

        const renderTree = (
            <ThemeProvider>
                <DrawerContextProvider>
                    <DrawerStateProbe />
                    <ReservationFloorPlanPage />
                </DrawerContextProvider>
            </ThemeProvider>
        );

        const {rerender} = render(renderTree);

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });
        expect(screen.getByRole('heading', {level: 2, name: 'Check in Reservation'})).toBeInTheDocument();

        // While pending, Escape/backdrop must NOT close the dialog
        mutationState.isPending = true;
        rerender(renderTree);
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(screen.getByRole('heading', {level: 2, name: 'Check in Reservation'})).toBeInTheDocument();

        // When no longer pending, Escape closes the dialog
        mutationState.isPending = false;
        rerender(renderTree);
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});

        await waitFor(() => {
            expect(screen.queryByRole('heading', {level: 2, name: 'Check in Reservation'})).not.toBeInTheDocument();
        });
        expect(mockUpdateReservationMutate).not.toHaveBeenCalled();
    });

    test('snackbar close button clears the snackbar', async () => {
        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });
        expect(screen.getByRole('alert')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Close'}));

        await waitFor(() => {
            expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        });
    });

    test('disables dialog actions and shows Checking... while pending', () => {
        mutationState.isPending = true;
        setHighlightedReservation('pending');

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        expect(screen.getByRole('button', {name: 'Checking...'})).toBeDisabled();
        expect(screen.getByRole('button', {name: 'Cancel'})).toBeDisabled();
    });

    test('renders linear progress inside check-in dialog while pending and absent when not', () => {
        setHighlightedReservation('pending');

        const {rerender} = render(
            <ThemeProvider>
                <DrawerContextProvider>
                    <DrawerStateProbe />
                    <ReservationFloorPlanPage />
                </DrawerContextProvider>
            </ThemeProvider>
        );

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });
        expect(screen.getByRole('heading', {level: 2, name: 'Check in Reservation'})).toBeInTheDocument();
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

        mutationState.isPending = true;
        rerender(
            <ThemeProvider>
                <DrawerContextProvider>
                    <DrawerStateProbe />
                    <ReservationFloorPlanPage />
                </DrawerContextProvider>
            </ThemeProvider>
        );

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('disables close icon while pending and re-enables when not', () => {
        setHighlightedReservation('pending');

        const {rerender} = render(
            <ThemeProvider>
                <DrawerContextProvider>
                    <DrawerStateProbe />
                    <ReservationFloorPlanPage />
                </DrawerContextProvider>
            </ThemeProvider>
        );

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });
        expect(screen.getByTestId('CloseIcon').closest('button')).not.toBeDisabled();

        mutationState.isPending = true;
        rerender(
            <ThemeProvider>
                <DrawerContextProvider>
                    <DrawerStateProbe />
                    <ReservationFloorPlanPage />
                </DrawerContextProvider>
            </ThemeProvider>
        );

        expect(screen.getByTestId('CloseIcon').closest('button')).toBeDisabled();
    });

    // ── Drawer + mobile nav ──

    test('desktop menu button toggles drawer', () => {
        renderPage();

        fireEvent.click(screen.getByTestId('MenuOutlinedIcon'));

        expect(screen.getByTestId('drawer-state')).toHaveTextContent('true');
    });

    test('renders bottom nav on mobile with reservations value', () => {
        setMobileViewport(true);

        renderPage();

        expect(screen.getByTestId('mock-bottom-nav')).toHaveAttribute('data-value', 'reservations');
    });

    test('mobile menu nav action toggles drawer', () => {
        setMobileViewport(true);

        renderPage();

        fireEvent.click(screen.getByTestId('nav-menu'));

        expect(screen.getByTestId('drawer-state')).toHaveTextContent('true');
        expect(screen.getByTestId('mock-bottom-nav')).toHaveAttribute('data-menu-active', 'true');
    });

    test('mobile events nav action navigates to operations events', () => {
        setMobileViewport(true);

        renderPage();

        fireEvent.click(screen.getByTestId('nav-events'));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');
    });

    test('mobile reservations nav action navigates to operations reservations', () => {
        setMobileViewport(true);

        renderPage();

        fireEvent.click(screen.getByTestId('nav-reservations'));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
    });

    test('mobile overview nav action navigates to dashboard', () => {
        setMobileViewport(true);

        renderPage();

        fireEvent.click(screen.getByTestId('nav-overview'));

        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    // ── Mobile snackbar ──

    test('renders floating snackbar over canvas on mobile', () => {
        setMobileViewport(true);

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        expect(screen.getByRole('alert')).toHaveTextContent(
            'Please check in reservation to already assigned table.'
        );
    });

    test('auto-dismisses snackbar after 3 seconds', async () => {
        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });
        expect(screen.getByRole('alert')).toBeInTheDocument();

        await waitFor(() => {
            expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        }, {timeout: 5000});
    });
});
