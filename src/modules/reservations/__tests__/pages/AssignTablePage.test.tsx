import React from 'react';
import {act} from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';

import {FirestoreServiceError} from '@/services/errors';
import {ThemeProvider} from '@utils/mui';
import AssignTablePage from '@modules/reservations/pages/AssignTablePage';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';
import type {MobileSection} from '@modules/dashboard/types';

// ── Mocks ──

const mockUseReservation = vi.hoisted(() => vi.fn());
const mockUseReservationsByEvent = vi.hoisted(() => vi.fn());
const mockUpdateReservationMutateAsync = vi.hoisted(() => vi.fn());
const mutationState = vi.hoisted(() => ({isPending: false}));
const mockUseEvent = vi.hoisted(() => vi.fn());
const mockUseActiveVenue = vi.hoisted(() => vi.fn());
const mockUseEventFloorMap = vi.hoisted(() => vi.fn());
const mockUseFloorMap = vi.hoisted(() => vi.fn());
const mockUseTablesByFloorMap = vi.hoisted(() => vi.fn());
const mockUseTableStatusMap = vi.hoisted(() => vi.fn());
const mockUseGuest = vi.hoisted(() => vi.fn());
const mockNavigate = vi.hoisted(() => vi.fn());
const mockUseParams = vi.hoisted(() => vi.fn());
const locationState = vi.hoisted((): {current: unknown} => ({current: null}));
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

vi.mock('@/hooks/reservations.hooks', () => ({
    useReservation: (...args: unknown[]) => mockUseReservation(...args),
    useReservationsByEvent: (...args: unknown[]) => mockUseReservationsByEvent(...args),
    useUpdateReservation: () => ({
        mutateAsync: mockUpdateReservationMutateAsync,
        mutate: vi.fn(),
        isPending: mutationState.isPending,
    }),
}));

const mockHolds = vi.hoisted((): {current: unknown[]} => ({current: []}));
vi.mock('@/hooks/useTableHolds', async (importOriginal) => ({
    ...await importOriginal<typeof import('@/hooks/useTableHolds')>(), useDayToDayHolds: () => mockHolds.current,
}));

vi.mock('@/hooks/events.hooks', () => ({
    useEvent: (...args: unknown[]) => mockUseEvent(...args),
}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: (...args: unknown[]) => mockUseActiveVenue(...args),
}));

vi.mock('@/hooks/eventFloorMaps.hooks', () => ({
    useEventFloorMap: (...args: unknown[]) => mockUseEventFloorMap(...args),
}));

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useFloorMap: (...args: unknown[]) => mockUseFloorMap(...args),
}));

vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByFloorMap: (...args: unknown[]) => mockUseTablesByFloorMap(...args),
}));

vi.mock('@/hooks/useTableStatusMap', () => ({
    useTableStatusMap: (...args: unknown[]) => mockUseTableStatusMap(...args),
}));

vi.mock('@/hooks/guests.hooks', () => ({
    useGuest: (...args: unknown[]) => mockUseGuest(...args),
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
    useLocation: () => ({pathname: '/', search: '', hash: '', state: locationState.current}),
    useParams: (...args: unknown[]) => mockUseParams(...args),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
}));

// ── Fixtures ──

const mockReservation = {
    id: 'res-12345678',
    organizationId: 'org-1',
    venueId: 'venue-1',
    eventId: 'event-1',
    guestId: 'guest-1',
    tableId: null,
    status: 'pending',
    guestsCount: 4,
    deposit: 0,
    depositCurrency: 'USD',
    notes: '',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    createdBy: 'user-1',
};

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
                <AssignTablePage />
            </DrawerContextProvider>
        </ThemeProvider>
    );
}

/** Matches the assign-confirmation body paragraph: "Assign <name> to table <label>?" */
function assignDialogBody(): HTMLElement {
    return screen.getByText((content: string, element: Element | null) =>
        element?.tagName === 'P' && content.includes('Assign') && content.includes('to table')
    );
}

describe('AssignTablePage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockFitToScreen.mockClear();
        mutationState.isPending = false;
        mockUpdateReservationMutateAsync.mockReset();
        mockUpdateReservationMutateAsync.mockResolvedValue(undefined);
        MockFloorCanvas.mockReturnValue(<div data-testid='mock-floor-canvas' />);
        mockUseParams.mockReturnValue({reservationId: 'res-12345678'});
        setMobileViewport(false);
        window.ResizeObserver = class implements ResizeObserver {
            observe = vi.fn();
            unobserve = vi.fn();
            disconnect = vi.fn();
        } as unknown as typeof ResizeObserver;

        mockUseReservation.mockReturnValue({data: mockReservation, isLoading: false, isError: false});
        mockUseEvent.mockReturnValue({data: mockEvent, isLoading: false});
        mockUseEventFloorMap.mockReturnValue({data: mockEventFloorMap, isLoading: false});
        mockUseFloorMap.mockReturnValue({data: mockFloorMap, isLoading: false});
        mockUseTablesByFloorMap.mockReturnValue({data: mockTables, isLoading: false});
        mockUseReservationsByEvent.mockReturnValue({data: [], isLoading: false});
        mockUseTableStatusMap.mockReturnValue({});
        mockUseGuest.mockReturnValue({data: null});
        mockUseActiveVenue.mockReturnValue({id: 'venue-1', name: 'Main Venue', isLoading: false, venues: []});
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    // ── Header ──

    test('renders one header recenter control between title and burger, with no legend or zoom controls', () => {
        renderPage();

        const title = screen.getByText('Summer Party');
        const recenterButtons = screen.getAllByRole('button', {name: 'recenter floor map'});
        const burger = screen.getByTestId('MenuOutlinedIcon').closest('button')!;

        expect(screen.getByText('Select a free table to assign this reservation.')).toBeInTheDocument();
        expect(screen.getByTestId('ArrowBackRoundedIcon')).toBeInTheDocument();
        expect(screen.queryByText('Reserved')).not.toBeInTheDocument();
        expect(screen.queryByText('Occupied')).not.toBeInTheDocument();
        expect(screen.queryByText(/%$/)).not.toBeInTheDocument();
        expect(screen.queryByTestId('AddOutlinedIcon')).not.toBeInTheDocument();
        expect(screen.queryByTestId('RemoveOutlinedIcon')).not.toBeInTheDocument();
        expect(recenterButtons).toHaveLength(1);
        expect(title.compareDocumentPosition(recenterButtons[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeGreaterThan(0);
        expect(recenterButtons[0].compareDocumentPosition(burger) & Node.DOCUMENT_POSITION_FOLLOWING).toBeGreaterThan(0);
        fireEvent.click(recenterButtons[0]);
        expect(mockFitToScreen).toHaveBeenCalledTimes(1);
    });

    test('renders exactly one recenter control in the loading header', () => {
        mockUseEvent.mockReturnValue({data: undefined, isLoading: true});

        renderPage();

        expect(screen.getByText('Assign Table')).toBeInTheDocument();
        expect(screen.getAllByRole('button', {name: 'recenter floor map'})).toHaveLength(1);
    });

    test('returns to the scheduler and its date when opened from there', async () => {
        locationState.current = {fromScheduleDate: '2030-01-02'};
        try {
            renderPage();
            fireEvent.click(screen.getByTestId('ArrowBackRoundedIcon').closest('button')!);
            expect(mockNavigate).toHaveBeenLastCalledWith('/operations/schedule', {state: {restaurantScheduleDate: '2030-01-02'}});

            act(() => {
                MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
            });
            fireEvent.click(screen.getByRole('button', {name: 'Assign'}));

            await waitFor(() => expect(mockNavigate).toHaveBeenLastCalledWith('/operations/schedule',
                {state: {restaurantScheduleDate: '2030-01-02', assignmentSuccess: true}}));
        } finally {
            locationState.current = null;
        }
    });

    test('back arrow navigates to reservations list', () => {
        renderPage();

        fireEvent.click(screen.getByTestId('ArrowBackRoundedIcon').closest('button')!);

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
    });

    // ── Loading states ──

    test('shows loading spinner while reservation loads', () => {
        mockUseReservation.mockReturnValue({data: undefined, isLoading: true, isError: false});

        renderPage();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByTestId('mock-floor-canvas')).not.toBeInTheDocument();
    });

    test('shows loading spinner while event loads', () => {
        mockUseEvent.mockReturnValue({data: undefined, isLoading: true});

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

    test('renders reservation-not-found error state with back action', () => {
        mockUseReservation.mockReturnValue({data: null, isLoading: false, isError: true});

        renderPage();

        expect(screen.getByText('Reservation not found')).toBeInTheDocument();
        expect(
            screen.getByText(/This reservation may have been deleted or you don't have access\./)
        ).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'recenter floor map'})).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Back to Reservations'}));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
    });

    test('error state renders mobile bottom nav on mobile viewports', () => {
        setMobileViewport(true);
        mockUseReservation.mockReturnValue({data: null, isLoading: false, isError: true});

        renderPage();

        expect(screen.getByTestId('mock-bottom-nav')).toBeInTheDocument();
    });

    // ── Empty state ──

    test('renders no-floor-map empty state when event lacks a snapshot', () => {
        mockUseEvent.mockReturnValue({data: {...mockEvent, floorMapSnapshotId: null}, isLoading: false});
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
        expect(callArg.handleWheel).toBeInstanceOf(Function);
        expect(callArg.handleDragEnd).toBeInstanceOf(Function);
        expect(callArg.handleDragStart).toBeInstanceOf(Function);
        expect(callArg.isDragging).toBe(false);
        expect(callArg.transformRef).toBeDefined();
        expect(callArg.commitTransform).toBeInstanceOf(Function);
        expect(screen.queryByText(/%$/)).not.toBeInTheDocument();
    });

    test('falls back to snapshot id for floor map when event floor map record is missing', () => {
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

    // ── Table selection + assign dialog ──

    test('opens assign dialog for a free table with guest name', () => {
        mockUseGuest.mockReturnValue({data: mockGuest});

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        expect(screen.getByText('Assign Table')).toBeInTheDocument();
        expect(assignDialogBody()).toHaveTextContent('Assign John Doe to table T-01');
    });

    test('falls back to reservation id for guest name when guest profile is missing', () => {
        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        expect(assignDialogBody()).toHaveTextContent('Assign Reservation #res-1234 to table T-01');
    });

    test('falls back to raw table id for label when table record is missing', () => {
        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-9');
        });

        expect(assignDialogBody()).toHaveTextContent('Assign Reservation #res-1234 to table table-9');
    });

    test('reserved table click shows reserved snackbar instead of dialog', () => {
        mockUseTableStatusMap.mockReturnValue({'table-1': 'reserved'});

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        expect(screen.getByText('Table T-01 is currently reserved')).toBeInTheDocument();
        expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
    });

    test('occupied table click shows occupied snackbar instead of dialog', () => {
        mockUseTableStatusMap.mockReturnValue({'table-1': 'occupied'});

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        expect(screen.getByText('Table T-01 is currently occupied')).toBeInTheDocument();
        expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
    });

    test('distinguishes the reservation’s own table from another booking', () => {
        mockUseTableStatusMap.mockReturnValue({'table-1': 'reserved'});
        mockUseReservationsByEvent.mockReturnValue({data: [{...mockReservation, tableId: 'table-1'}], isLoading: false});

        renderPage();
        act(() => { MockFloorCanvas.mock.calls[0][0].onTableClick('table-1'); });
        expect(screen.getByText('Table already has this reservation assigned.')).toBeInTheDocument();
        expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
    });

    test('reports another booking even when the reservation also uses the table', () => {
        mockUseTableStatusMap.mockReturnValue({'table-1': 'occupied'});
        mockUseReservationsByEvent.mockReturnValue({data: [
            {...mockReservation, tableId: 'table-1'},
            {...mockReservation, id: 'other', tableId: 'table-1', status: 'checked_in'},
        ], isLoading: false});

        renderPage();
        act(() => { MockFloorCanvas.mock.calls[0][0].onTableClick('table-1'); });
        expect(screen.getByText('Table T-01 is currently occupied')).toBeInTheDocument();
        expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
    });

    test('canvas click clears the snackbar', () => {
        mockUseTableStatusMap.mockReturnValue({'table-1': 'reserved'});

        renderPage();

        const canvas = MockFloorCanvas.mock.calls[0][0];

        act(() => {
            canvas.onTableClick('table-1');
        });
        expect(screen.getByText('Table T-01 is currently reserved')).toBeInTheDocument();

        act(() => {
            canvas.onCanvasClick();
        });
        expect(screen.queryByText('Table T-01 is currently reserved')).not.toBeInTheDocument();
    });

    // ── Assign confirm flow ──

    test('confirm assign calls mutation with table assignment and navigates on success', async () => {
        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        fireEvent.click(screen.getByRole('button', {name: 'Assign'}));

        await waitFor(() => {
            expect(mockUpdateReservationMutateAsync).toHaveBeenCalledWith({
                reservationId: 'res-12345678',
                data: {tableId: 'table-1', status: 'confirmed'},
            });
        });
        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
        });
        await waitFor(() => {
            expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
        });
    });

    test('says why a table was refused and until when a restaurant booking keeps one', async () => {
        mockUpdateReservationMutateAsync.mockRejectedValue(
            new FirestoreServiceError('reservation/table-conflict', 'This table is already reserved during that time.'));
        const {unmount} = renderPage();
        act(() => MockFloorCanvas.mock.calls[0][0].onTableClick('table-1'));
        fireEvent.click(screen.getByRole('button', {name: 'Assign'}));
        expect(await screen.findByText('This table is already reserved during that time.')).toBeInTheDocument();
        unmount();

        mockHolds.current = [{id: 'dinner', tableId: 'table-1', startsAt: '2026-06-10T18:00:00Z', endsAt: null}];
        mockUseActiveVenue.mockReturnValue({id: 'venue-1', organizationId: 'org-1', timeZone: 'UTC'});
        mockUseTableStatusMap.mockReturnValue({'table-1': 'occupied'});
        MockFloorCanvas.mockClear();
        renderPage();
        act(() => MockFloorCanvas.mock.calls[0][0].onTableClick('table-1'));
        expect(screen.getByText(/is reserved in day to day for 18:00\./)).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Assign'})).not.toBeInTheDocument();
        mockHolds.current = [];
    });

    test('failed assign shows error snackbar and closes dialog', async () => {
        mockUpdateReservationMutateAsync.mockRejectedValue(new Error('boom'));

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        fireEvent.click(screen.getByRole('button', {name: 'Assign'}));

        await waitFor(() => {
            expect(screen.getByText('Failed to assign table. Please try again.')).toBeInTheDocument();
        });
        await waitFor(() => {
            expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
        });
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('does not call mutation when reservationId is missing', () => {
        mockUseParams.mockReturnValue({});

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        fireEvent.click(screen.getByRole('button', {name: 'Assign'}));

        expect(mockUpdateReservationMutateAsync).not.toHaveBeenCalled();
    });

    test('cancel closes assign dialog without mutating', async () => {
        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

        await waitFor(() => {
            expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
        });
        expect(mockUpdateReservationMutateAsync).not.toHaveBeenCalled();
    });

    test('dialog close icon closes assign dialog', async () => {
        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        fireEvent.click(screen.getByTestId('CloseIcon'));

        await waitFor(() => {
            expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
        });
        expect(mockUpdateReservationMutateAsync).not.toHaveBeenCalled();
    });

    test('shows the empty floor-map state when the reservation has no event', () => {
        mockUseReservation.mockReturnValue({data: null, isLoading: false, isError: false});
        mockUseEvent.mockReturnValue({data: undefined, isLoading: false});

        renderPage();

        expect(mockUseEvent).toHaveBeenCalledWith(undefined);
        expect(screen.getByText('No Floor Map Assigned')).toBeInTheDocument();
        expect(MockFloorCanvas).not.toHaveBeenCalled();
    });

    test('escape key closes the assign dialog via its onClose', async () => {
        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });
        expect(screen.getByText('Assign Table')).toBeInTheDocument();

        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});

        await waitFor(() => {
            expect(screen.queryByText('Assign Table')).not.toBeInTheDocument();
        });
        expect(mockUpdateReservationMutateAsync).not.toHaveBeenCalled();
    });

    test('snackbar close button clears the snackbar', async () => {
        mockUseTableStatusMap.mockReturnValue({'table-1': 'reserved'});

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

    test('disables dialog actions and shows Assigning... while mutation pending', () => {
        mutationState.isPending = true;

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        expect(screen.getByRole('button', {name: 'Assigning...'})).toBeDisabled();
        expect(screen.getByRole('button', {name: 'Cancel'})).toBeDisabled();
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
        mockUseTableStatusMap.mockReturnValue({'table-1': 'occupied'});

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });

        expect(screen.getByRole('alert')).toHaveTextContent('Table T-01 is currently occupied');
    });

    test('auto-dismisses mobile snackbar after 3 seconds', async () => {
        setMobileViewport(true);
        mockUseTableStatusMap.mockReturnValue({'table-1': 'reserved'});

        renderPage();

        act(() => {
            MockFloorCanvas.mock.calls[0][0].onTableClick('table-1');
        });
        expect(screen.getByRole('alert')).toBeInTheDocument();

        await waitFor(() => {
            expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        }, {timeout: 5000});
    });

    test('auto-hides desktop snackbar after 3 seconds', async () => {
        mockUseTableStatusMap.mockReturnValue({'table-1': 'reserved'});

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
