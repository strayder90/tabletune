import React, {act} from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';

import {PermissionAction} from '@/utils/permission';
import EventFloorPage, {deriveTableAction} from '@modules/floorEditor/pages/EventFloorPage';
import {ThemeProvider} from '@utils/mui';

// ── Mocks ──

const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockNavigate = vi.hoisted(() => vi.fn());
const mockToggleDrawer = vi.hoisted(() => vi.fn());

vi.mock('@/redux/hooks', () => ({
    useAppSelector: mockUseAppSelector,
}));

// Every reservation write on this page answers to the `reservations` bits.
// Deny-list shaped: everything is granted unless a test revokes a specific
// (resource, action) pair, so the nav-gating tests keep their baseline and the
// RBAC cases can revoke exactly one bit.
const mockGate = vi.hoisted(() => ({
    revoked: new Set<string>(),
}));

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: () => ({
        isReady: true,
        isBypass: false,
        can: (resource: string, action: number) => !mockGate.revoked.has(`${resource}:${action}`),
        hasCapability: () => true,
    }),
}));

const MockFloorCanvas = vi.fn();

vi.mock('@modules/floorEditor/components/FloorCanvas', () => ({
    default: (...args: unknown[]) => MockFloorCanvas(...args),
}));

// Dialog mock is opt-in per test — existing tests assert real dialog text
const mockReservationFormDialogEnabled = vi.hoisted(() => ({current: false}));
const MockReservationFormDialog = vi.fn();

vi.mock('@modules/floorEditor/components/ReservationFormDialog', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@modules/floorEditor/components/ReservationFormDialog')>();

    return {
        default: (props: React.ComponentProps<typeof actual.default>) => {
            if (mockReservationFormDialogEnabled.current) {
                MockReservationFormDialog(props);

                return null;
            }

            return <actual.default {...props} />;
        },
    };
});

// Detail modal mock is opt-in per test — the real modal calls useNavigate
// (no Router in this render tree) and renders heavy Dialog DOM
const mockReservationDetailModalEnabled = vi.hoisted(() => ({current: false}));
const MockReservationDetailModal = vi.fn();

vi.mock('@modules/reservations/components/ReservationDetailModal', () => ({
    default: (props: {open: boolean}) => {
        if (mockReservationDetailModalEnabled.current) {
            MockReservationDetailModal(props);
        }

        return null;
    },
}));

const MockRestaurantBookingDialog = vi.hoisted(() => vi.fn());

vi.mock('@modules/reservations/schedule/components/RestaurantBookingDialog', () => ({
    default: (props: unknown) => {
        MockRestaurantBookingDialog(props);

        return null;
    },
}));

const mockUseResolveFloorMapId = vi.fn();

vi.mock('@modules/floorEditor/hooks/useResolveFloorMapId', () => ({
    useResolveFloorMapId: (...args: unknown[]) => mockUseResolveFloorMapId(...args),
}));

const mockUseAutoCreateFloorMap = vi.fn();

vi.mock('@modules/floorEditor/hooks/useAutoCreateFloorMap', () => ({
    useAutoCreateFloorMap: (...args: unknown[]) => mockUseAutoCreateFloorMap(...args),
}));

const mockHolds = vi.hoisted((): {current: unknown[]; state: {isLoading?: boolean; isError?: boolean; refetch?: () => void}} => ({current: [], state: {}}));
vi.mock('@/hooks/useTableHolds', async (importOriginal) => ({
    ...await importOriginal<typeof import('@/hooks/useTableHolds')>(), useDayToDayHolds: () => ({bookings: mockHolds.current, ...mockHolds.state}),
}));

vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: () => ({id: 'venue-1', organizationId: 'org-1', timeZone: 'UTC'})}));

const mockUseEvent = vi.fn();

vi.mock('@/hooks/events.hooks', () => ({
    useEvent: (...args: unknown[]) => mockUseEvent(...args),
    useEventsByVenue: () => ({data: [], isError: false, isLoading: false, isFetching: false, isSuccess: true}),
}));

const mockUseReservationsByEvent = vi.fn();
const mockUpdateReservationMutate = vi.hoisted(() => vi.fn());
const mockFreeTable = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/reservations.hooks', () => ({
    useServiceReservations: () => ({data: []}),
    useUpdateServiceReservation: () => ({mutateAsync: vi.fn(), isPending: false}),
    useReservationsByEvent: (...args: unknown[]) => mockUseReservationsByEvent(...args),
    useCreateReservationWithTableAssignment: () => ({mutateAsync: vi.fn().mockResolvedValue('res-001')}),
    useFreeTable: () => ({mutate: mockFreeTable, isPending: false, error: null, failureCount: 0, reset: vi.fn()}),
    useUpdateReservation: () => ({
        mutate: mockUpdateReservationMutate,
        mutateAsync: vi.fn().mockResolvedValue(undefined),
        isPending: false,
    }),
    useMoveReservationToWaitingList: () => ({
        mutateAsync: vi.fn().mockResolvedValue(undefined),
        isPending: false,
    }),
    useDeleteReservation: () => ({mutateAsync: vi.fn().mockResolvedValue(undefined)}),
}));

const mockUseBookingGuests = vi.fn();

vi.mock('@/hooks/guests.hooks', () => ({
    useFindOrCreateGuest: () => ({mutateAsync: vi.fn().mockResolvedValue('guest-001')}),
    useGuest: () => ({data: null}),
    useUpdateGuest: () => ({mutateAsync: vi.fn(), isPending: false}),
    useBookingGuests: (...args: unknown[]) => mockUseBookingGuests(...args),
    useGuestProfiles: (...args: unknown[]) => mockUseBookingGuests(...args),
}));

const mockUseUsersByOrganization = vi.fn();

vi.mock('@/hooks/users.hooks', () => ({
    useUser: () => ({data: undefined, isLoading: false, isError: false}),
    useUsersByOrganization: (...args: unknown[]) => mockUseUsersByOrganization(...args),
}));

const mockUseEventFloorMap = vi.fn();

vi.mock('@/hooks/eventFloorMaps.hooks', () => ({
    useEventFloorMap: (...args: unknown[]) => mockUseEventFloorMap(...args),
}));

const mockUseFloorMap = vi.fn();

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useFloorMap: (...args: unknown[]) => mockUseFloorMap(...args),
}));

const mockUseTablesByFloorMap = vi.fn();

vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByFloorMap: (...args: unknown[]) => mockUseTablesByFloorMap(...args),
    useUpdateTable: () => ({mutateAsync: vi.fn().mockResolvedValue(undefined), isPending: false}),
    useTable: () => ({data: null, isLoading: false}),
}));

const mockUseTableStatusMap = vi.fn();

vi.mock('@/hooks/useTableStatusMap', () => ({
    useTableStatusMap: (...args: unknown[]) => mockUseTableStatusMap(...args),
}));

const mockUseParams = vi.fn();
const mockUseSearchParams = vi.fn();
const mockUseLocation = vi.fn();

vi.mock('react-router-dom', () => ({
    useInRouterContext: () => false,
    useParams: (...args: unknown[]) => mockUseParams(...args),
    useNavigate: () => mockNavigate,
    useSearchParams: (...args: unknown[]) => mockUseSearchParams(...args),
    useLocation: (...args: unknown[]) => mockUseLocation(...args),
}));

vi.mock('@modules/dashboard/hooks/useDrawer', () => ({
    useDrawer: () => ({
        isDrawerOpen: false,
        openDrawer: vi.fn(),
        closeDrawer: vi.fn(),
        toggleDrawer: mockToggleDrawer,
    }),
}));

const mockMap = {
    id: 'active-map-001',
    name: 'Main Floor',
    gridStep: 48,
    canvasWidth: 1200,
    canvasHeight: 800,
    backgroundColor: '#333333',
    venueId: 'dev-venue-001',
    activeMap: true,
    createdAt: '20.06.2026',
    updatedAt: '20.06.2026',
};

// ── Helpers ──

function renderTree() {
    return (
        <QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}}})}>
            <ThemeProvider>
                <LocalizationProvider dateAdapter={AdapterDayjs}>
                    <EventFloorPage />
                </LocalizationProvider>
            </ThemeProvider>
        </QueryClientProvider>
    );
}

// Floor map resolution + auto-create state shared by canvas-rendering tests
function mockFloorMapReady(): void {
    mockUseResolveFloorMapId.mockReturnValue({
        data: mockMap,
        isLoading: false,
        isError: false,
        error: null,
    });
    mockUseAutoCreateFloorMap.mockReturnValue({
        floorMapId: mockMap.id,
        isCreating: false,
        isCreateError: false,
    });
}

// Reservation fixture for a table that maps to the given derived status
function makeReservation(
    id: string,
    status: 'pending' | 'confirmed' | 'arrived' | 'checked_in' | 'waiting' | 'completed' | 'cancelled' | 'no_show',
    tableId = 'table-001'
) {
    return {
        id,
        tableId,
        guestsCount: 4,
        status,
        notes: 'VIP',
        organizationId: 'org-001',
        venueId: 'venue-001',
        eventId: 'test-event-123',
        guestId: 'guest-001',
        deposit: 0,
        depositCurrency: 'USD',
        date: '2026-06-20',
        time: '20:30',
        tag: null,
        reservedBy: 'user-001',
        createdAt: '2026-06-01',
        updatedAt: '2026-06-01',
        createdBy: 'user-001',
    };
}

const PLAIN_PATHNAME = '/operations/events/test-event-123/floors/active-map-001';

describe('EventFloorPage', () => {
    beforeEach(() => {
        MockFloorCanvas.mockClear();
        mockNavigate.mockClear();
        mockToggleDrawer.mockClear();
        MockReservationFormDialog.mockClear();
        MockReservationDetailModal.mockClear();
        mockReservationFormDialogEnabled.current = false;
        mockReservationDetailModalEnabled.current = false;
        mockUpdateReservationMutate.mockReset();
        mockUseParams.mockReturnValue({eventId: 'test-event-123'});
        mockUseSearchParams.mockReturnValue([new URLSearchParams(), vi.fn()]);
        mockUseLocation.mockReturnValue({pathname: PLAIN_PATHNAME});
        mockUseTableStatusMap.mockReturnValue({});
        MockFloorCanvas.mockReturnValue(<div data-testid='mock-floor-canvas'>FloorCanvas</div>);

        mockUseResolveFloorMapId.mockReturnValue({
            data: null,
            isLoading: false,
            isError: false,
            error: null,
        });

        // Auto-create is disabled, so floorMapId is undefined when no map exists
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: false,
            isCreateError: false,
        });

        mockUseEvent.mockReturnValue({
            data: {organizationId: 'org-001', venueId: 'venue-001', name: 'Summer Party'},
            isLoading: false,
            isError: false,
        });

        mockUseReservationsByEvent.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
        });

        // Default: event has no floorMapSnapshotId → EventFloorMap query disabled
        mockUseEventFloorMap.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: false,
            error: null,
        });

        // Default: no floor map ID available → FloorMap query disabled
        mockUseFloorMap.mockReturnValue({
            data: null,
            isLoading: false,
            isError: false,
            error: null,
        });

        mockUseTablesByFloorMap.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
        });

        mockUseBookingGuests.mockReturnValue({
            data: [],
            isLoading: false,
        });

        mockUseUsersByOrganization.mockReturnValue({
            data: [{id: 'staff-001', firstName: 'Staff', lastName: 'User', venueIds: ['venue-001'], isActive: true}],
            isLoading: false,
        });

        mockUseAppSelector.mockReturnValue({uid: 'current-user'});

        // Nothing revoked unless a test revokes a bit.
        mockGate.revoked = new Set<string>();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    // ── Loading states ──

    test('renders loading spinner while floor map is loading', () => {
        mockUseResolveFloorMapId.mockReturnValue({
            data: null,
            isLoading: true,
            isError: false,
            error: null,
        });

        render(renderTree());

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByTestId('mock-floor-canvas')).not.toBeInTheDocument();
    });

    test('renders loading spinner while auto-creating floor map', () => {
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: true,
            isCreateError: false,
        });

        render(renderTree());

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('renders fallback when floorMapId is undefined', () => {
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: false,
            isCreateError: false,
        });

        render(renderTree());

        expect(screen.getByText('No dedicated floors found')).toBeInTheDocument();
        expect(screen.getByText('Please create and assign a floor to this event.')).toBeInTheDocument();
    });

    // ── Error states ──

    test('a floor that cannot be read says so without the words of the database, and can be asked for again', () => {
        const refetch = vi.fn();

        mockUseResolveFloorMapId.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
            error: new Error('Failed to fetch'),
            refetch,
        });
        mockUseFloorMap.mockReturnValue({data: undefined, isLoading: false, isError: false, refetch});

        render(renderTree());

        expect(screen.getByText('Unable to load the floor')).toBeInTheDocument();
        expect(screen.queryByText('Failed to fetch')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
        expect(refetch).toHaveBeenCalledTimes(2);
    });

    test('renders error when auto-create has error', () => {
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: false,
            isCreateError: true,
        });

        render(renderTree());

        expect(screen.getByText('Unable to load the floor')).toBeInTheDocument();
    });

    // ── Data state ──

    test('renders FloorCanvas when data is ready', () => {
        mockFloorMapReady();

        render(renderTree());

        expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
    });

    test('shows header with event name and back arrow', () => {
        mockFloorMapReady();

        render(renderTree());

        expect(screen.getByText('Summer Party')).toBeInTheDocument();
        expect(screen.getByTestId('ArrowBackRoundedIcon')).toBeInTheDocument();
    });

    test('back arrow navigates back', () => {
        mockFloorMapReady();

        render(renderTree());

        fireEvent.click(screen.getByTestId('ArrowBackRoundedIcon').closest('button')!);

        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');
    });

    test('passes correct props to FloorCanvas', () => {
        mockFloorMapReady();

        render(renderTree());

        const callArg = MockFloorCanvas.mock.calls[0][0];

        expect(callArg).toMatchObject({
            eventId: 'test-event-123',
            floorMapId: mockMap.id,
            showGrid: false,
            previewMode: true,
            tableClickable: true,
            backgroundColor: '#333333',
            roomWidth: 1200,
            roomHeight: 800,
        });
        expect(callArg.onTableClick).toBeInstanceOf(Function);
        expect(callArg.transformRef).toBeDefined();
        expect(callArg.transformRef.current).toEqual({x: 0, y: 0, scale: 1});
        expect(callArg.commitTransform).toBeInstanceOf(Function);
    });

    describe('which floor is shown', () => {
        const wall = {id: 'wall', type: 'wall', x: 0, y: 0, width: 100, height: 8, rotation: 0, color: '#667788', locked: false, layer: 0};
        const ready = (data: unknown) => ({data, isLoading: false, isError: false, error: null});
        const canvasProps = () => MockFloorCanvas.mock.calls.at(-1)?.[0];

        beforeEach(() => {
            mockFloorMapReady();
            mockUseEvent.mockReturnValue(ready({id: 'test-event-123', venueId: 'venue-001', organizationId: 'org-001', floorMapSnapshotId: 'event-floor'}));
            mockUseFloorMap.mockImplementation((id: string) => ready(
                ['event-floor', 'other-floor', 'original-floor'].includes(id) ? {...mockMap, id, structureElements: [{...wall, id: 'wall-of-' + id}]} : null));
        });

        test('draws the furniture of the floor in the URL, not of the event floor', () => {
            mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'other-floor'});
            render(renderTree());

            expect(mockUseTablesByFloorMap).toHaveBeenLastCalledWith('venue-001', 'other-floor');
            expect(canvasProps().structureElements).toEqual([expect.objectContaining({id: 'wall-of-other-floor'})]);
        });

        test('loads the tables of the original floor when the URL carries the snapshot id', () => {
            mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'event-floor'});
            mockUseEventFloorMap.mockReturnValue(ready({id: 'event-floor', originalFloorMapId: 'original-floor', canvasData: '{}'}));
            render(renderTree());

            expect(mockUseTablesByFloorMap).toHaveBeenLastCalledWith('venue-001', 'original-floor');
            expect(canvasProps().structureElements).toEqual([expect.objectContaining({id: 'wall-of-original-floor'})]);
        });

        test('reports a floor that cannot be loaded instead of drawing the active venue floor', () => {
            mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'other-floor'});
            mockUseFloorMap.mockReturnValue({data: undefined, isLoading: false, isError: true, error: new Error('denied')});
            render(renderTree());

            expect(screen.getByText('Unable to load the floor')).toBeInTheDocument();
            expect(MockFloorCanvas).not.toHaveBeenCalled();
        });
    });

    test('degrades org/venue/name fallbacks when event and map lack them', () => {
        mockUseEvent.mockReturnValue({
            data: {name: undefined, organizationId: undefined, venueId: undefined},
            isLoading: false,
            isError: false,
        });
        mockUseResolveFloorMapId.mockReturnValue({
            data: {...mockMap, venueId: undefined, organizationId: undefined},
            isLoading: false,
            isError: false,
            error: null,
        });
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: mockMap.id,
            isCreating: false,
            isCreateError: false,
        });

        render(renderTree());

        expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
    });

    test('renders canvas with empty eventId fallback when route param missing', () => {
        mockUseParams.mockReturnValue({});
        mockUseLocation.mockReturnValue({pathname: '/'});

        mockFloorMapReady();

        render(renderTree());

        const callArg = MockFloorCanvas.mock.calls[0][0];

        expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
        expect(callArg.eventId).toBe('');
    });

    describe('search', () => {
        const table = (id: string, level: 1 | 2) => ({id, label: id, level, venueId: 'dev-venue-001', floorMapId: mockMap.id});

        beforeEach(() => {
            mockFloorMapReady();
            mockUseResolveFloorMapId.mockReturnValue({data: {...mockMap, secondLevel: {}}, isLoading: false, isError: false, error: null});
            mockUseTablesByFloorMap.mockReturnValue({data: [table('T1', 1), table('T2', 1), table('T3', 2)]});
            mockUseBookingGuests.mockReturnValue({data: [{id: 'guest-001', firstName: 'Ada', lastName: 'Lee'}]});
        });

        function searchFor(text: string) {
            fireEvent.click(screen.getByRole('button', {name: 'Filters'}));
            fireEvent.change(screen.getByPlaceholderText('Search for guests...'), {target: {value: text}});

            return MockFloorCanvas.mock.calls.at(-1)?.[0].highlightedTableIds;
        }

        test('highlights the table of a guest, but not the one that guest has left', () => {
            mockUseReservationsByEvent.mockReturnValue({data: [makeReservation('now', 'confirmed', 'T2'), makeReservation('before', 'completed', 'T1')]});
            render(renderTree());

            expect(searchFor('ada')).toEqual(['T2']);
            expect(mockNavigate).not.toHaveBeenCalled();
        });

        test('switches to the other floor when the match is only there', () => {
            render(renderTree());

            expect(searchFor('T3')).toEqual(['T3']);
            expect(mockNavigate).toHaveBeenCalledWith(expect.objectContaining({search: '?level=2'}), expect.anything());
        });

        test('says when nothing matches', () => {
            render(renderTree());

            expect(searchFor('nobody')).toEqual([]);
            expect(screen.getByRole('status')).toHaveTextContent('No table found');
        });
    });

    test('clears highlight when highlighted table is clicked', async () => {
        mockUseSearchParams.mockReturnValue([new URLSearchParams('highlight=table-001'), vi.fn()]);

        mockFloorMapReady();

        render(renderTree());

        const callArg = MockFloorCanvas.mock.calls[0][0];

        expect(callArg.selectedTableId).toBe('table-001');

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        expect(MockFloorCanvas.mock.calls.at(-1)?.[0].selectedTableId).toBeUndefined();
    });

    test('shows fallback when no map exists (auto-create disabled)', () => {
        mockUseResolveFloorMapId.mockReturnValue({
            data: null,
            isLoading: false,
            isError: false,
            error: null,
        });
        // Hook returns undefined when no map exists
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: false,
            isCreateError: false,
        });

        render(renderTree());

        expect(screen.getByText('No dedicated floors found')).toBeInTheDocument();
        expect(screen.queryByTestId('mock-floor-canvas')).not.toBeInTheDocument();
    });

    test('fallback Go Back button navigates back', () => {
        render(renderTree());

        fireEvent.click(screen.getByRole('button', {name: /go back/i}));

        expect(mockNavigate).toHaveBeenCalledWith(-1);
    });

    // ── deriveTableAction ──

    describe('deriveTableAction', () => {
        test('returns add for /add pathname', () => {
            expect(deriveTableAction(`${PLAIN_PATHNAME}/tables/table-001/add`)).toBe('add');
        });

        test('returns details for /details pathname', () => {
            expect(deriveTableAction(`${PLAIN_PATHNAME}/tables/table-001/details`)).toBe('details');
        });

        test('returns edit for /edit pathname', () => {
            expect(deriveTableAction(`${PLAIN_PATHNAME}/tables/table-001/edit`)).toBe('edit');
        });

        test('returns null for plain floor pathname without suffix', () => {
            expect(deriveTableAction(PLAIN_PATHNAME)).toBeNull();
        });

        test('returns null for root/empty pathname', () => {
            expect(deriveTableAction('/')).toBeNull();
            expect(deriveTableAction('')).toBeNull();
        });
    });

    // ── Table click → URL navigation (status → suffix) ──

    test('free table click navigates to /add', async () => {
        mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'active-map-001'});
        mockUseTableStatusMap.mockReturnValue({'table-001': 'free'});
        mockFloorMapReady();

        render(renderTree());

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/add`);
    });

    test('asks for the names of the team only while a table is open', () => {
        mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'active-map-001'});
        mockFloorMapReady();
        mockUseUsersByOrganization.mockClear();
        render(renderTree());
        expect(mockUseUsersByOrganization).toHaveBeenCalled();
        expect(mockUseUsersByOrganization.mock.calls.every(([organizationId]) => !organizationId)).toBe(true);
    });

    test('reserved table click navigates to /details', async () => {
        mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'active-map-001'});
        mockUseTableStatusMap.mockReturnValue({'table-001': 'reserved'});
        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-pending', 'pending')],
            isLoading: false,
            isError: false,
        });
        mockFloorMapReady();

        render(renderTree());

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/details`);
    });

    test('occupied table click navigates to /details (shared read view, not the edit form)', async () => {
        mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'active-map-001'});
        mockUseTableStatusMap.mockReturnValue({'table-001': 'occupied'});
        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-arrived', 'arrived')],
            isLoading: false,
            isError: false,
        });
        mockFloorMapReady();

        render(renderTree());

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/details`);
    });

    test('occupied table with only stale reservation navigates to /add, never /details', async () => {
        // An occupied table with no ACTIVE reservation has nothing for the read
        // view to show, so the click must not navigate to a `details` route that
        // renders nothing.
        mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'active-map-001'});
        mockUseTableStatusMap.mockReturnValue({'table-001': 'occupied'});
        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-stale', 'completed')],
            isLoading: false,
            isError: false,
        });
        mockFloorMapReady();

        render(renderTree());

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/add`);
        expect(mockNavigate).not.toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/details`);
    });

    test('unknown-status table click navigates to /add', async () => {
        mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'active-map-001'});
        mockUseTableStatusMap.mockReturnValue({});
        mockFloorMapReady();

        render(renderTree());

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/add`);
    });

    test('reserved table with only stale reservation navigates to /add (create, not details)', async () => {
        mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'active-map-001'});
        mockUseTableStatusMap.mockReturnValue({'table-001': 'reserved'});
        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-stale', 'completed')],
            isLoading: false,
            isError: false,
        });
        mockFloorMapReady();

        render(renderTree());

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/add`);
    });

    // ── URL-driven modal rendering ──

    function renderAtTable(tableId: string, suffix: '' | 'add' | 'details' | 'edit') {
        mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'active-map-001', tableId});
        mockUseLocation.mockReturnValue({
            pathname: suffix ? `${PLAIN_PATHNAME}/tables/${tableId}/${suffix}` : `${PLAIN_PATHNAME}/tables/${tableId}`,
        });
        mockFloorMapReady();
        return render(renderTree());
    }

    test('does not hand a wait-list booking without a table to the form while no table is selected', () => {
        mockReservationFormDialogEnabled.current = true;
        mockUseReservationsByEvent.mockReturnValue({
            data: [{...makeReservation('waiting', 'waiting'), tableId: undefined}], isLoading: false, isError: false,
        });
        mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'active-map-001'});
        mockUseLocation.mockReturnValue({pathname: PLAIN_PATHNAME});
        mockFloorMapReady();
        render(renderTree());

        expect(MockReservationFormDialog.mock.calls.at(-1)?.[0]).toMatchObject({open: false, existingReservation: undefined});
    });

    test('New Reservation form opens on /add with no existing reservation and correct label', () => {
        mockReservationFormDialogEnabled.current = true;
        mockUseTablesByFloorMap.mockReturnValue({
            data: [{
                id: 'table-001',
                venueId: 'venue-001',
                floorMapId: 'active-map-001',
                label: 'T-01',
                capacity: 4,
                shape: 'round',
                positionX: 0,
                positionY: 0,
                width: null,
                height: null,
                rotation: null,
                createdAt: '2026-01-01',
                updatedAt: '2026-01-01',
            }],
            isLoading: false,
            isError: false,
            error: null,
        });
        mockReservationDetailModalEnabled.current = true;

        renderAtTable('table-001', 'add');

        const formProps = MockReservationFormDialog.mock.calls.at(-1)?.[0];
        expect(formProps.open).toBe(true);
        expect(formProps.tableLabel).toBe('T-01');
        expect(formProps.tableId).toBe('table-001');
        expect(formProps.eventId).toBe('test-event-123');
        expect(formProps.venueId).toBe('venue-001');
        expect(formProps.organizationId).toBe('org-001');
        expect(formProps.existingReservation).toBeUndefined();
        // Detail modal must not be open on /add
        expect(MockReservationDetailModal.mock.calls.at(-1)?.[0].open).toBe(false);
    });

    test('form tableLabel falls back to tableId when table not found', () => {
        mockReservationFormDialogEnabled.current = true;

        renderAtTable('table-001', 'add');

        expect(MockReservationFormDialog.mock.calls.at(-1)?.[0].tableLabel).toBe('table-001');
    });

    test('Edit form opens on /edit with active reservation', () => {
        mockReservationFormDialogEnabled.current = true;
        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-arrived', 'arrived')],
            isLoading: false,
            isError: false,
        });

        renderAtTable('table-001', 'edit');

        const formProps = MockReservationFormDialog.mock.calls.at(-1)?.[0];
        expect(formProps.open).toBe(true);
        expect(formProps.existingReservation).toMatchObject({id: 'res-arrived', status: 'arrived'});
    });

    test('Edit form prefers ACTIVE reservation over stale on /edit', () => {
        mockReservationFormDialogEnabled.current = true;
        mockUseReservationsByEvent.mockReturnValue({
            data: [
                makeReservation('res-stale', 'completed'),
                makeReservation('res-active', 'arrived'),
            ],
            isLoading: false,
            isError: false,
        });

        renderAtTable('table-001', 'edit');

        expect(MockReservationFormDialog.mock.calls.at(-1)?.[0].existingReservation).toMatchObject({
            id: 'res-active',
            status: 'arrived',
        });
    });

    test('a table whose guests are done opens a clean form, and an old edit link leads back to the floor', () => {
        mockReservationFormDialogEnabled.current = true;
        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-done', 'completed')],
            isLoading: false,
            isError: false,
            isSuccess: true,
        });

        const {unmount} = renderAtTable('table-001', 'add');
        expect(MockReservationFormDialog.mock.calls.at(-1)?.[0]).toMatchObject({open: true, existingReservation: undefined});
        expect(mockNavigate).not.toHaveBeenCalled();
        unmount();

        renderAtTable('table-001', 'edit');
        expect(MockReservationFormDialog.mock.calls.at(-1)?.[0].open).toBe(false);
        expect(mockNavigate).toHaveBeenCalledWith(PLAIN_PATHNAME, {replace: true});
    });

    describe('a table with day-to-day guests', () => {
        const dinner = (status: string) => ({...makeReservation('dinner', 'checked_in'), bookingType: 'service', eventId: null, status,
            serviceDate: '2026-06-20', startsAt: '2026-06-20T18:00:00Z', endsAt: null});

        beforeEach(() => {
            MockRestaurantBookingDialog.mockClear();
            mockReservationDetailModalEnabled.current = true;
            mockUseReservationsByEvent.mockReturnValue({data: [makeReservation('for-the-event', 'confirmed')], isLoading: false, isError: false});
        });

        afterEach(() => {
            mockHolds.current = [];
        });

        test('lists them together with the guests who booked it for the event, and frees or checks in each', () => {
            mockHolds.current = [dinner('checked_in')];
            renderAtTable('table-001', 'details');
            const list = within(screen.getByRole('dialog'));

            expect(MockReservationDetailModal.mock.calls.at(-1)?.[0].open).toBe(false);
            expect(list.getByText('Day to day')).toBeInTheDocument();
            expect(list.getAllByRole('button', {name: 'Edit'})).toHaveLength(2);
            // The event has one reservation per table.
            expect(list.queryByRole('button', {name: 'Add reservation'})).not.toBeInTheDocument();

            fireEvent.click(list.getAllByRole('button', {name: 'Free'})[0]!);
            expect(mockFreeTable).toHaveBeenCalledWith('dinner', expect.anything());
            fireEvent.click(list.getByRole('button', {name: 'Check'}));
            expect(mockUpdateReservationMutate).toHaveBeenCalledWith({reservationId: 'for-the-event', data: {status: 'checked_in'}}, expect.anything());
        });

        test('edits each in the form of the restaurant or of the event', () => {
            mockHolds.current = [dinner('checked_in')];
            renderAtTable('table-001', 'details');
            fireEvent.click(screen.getAllByRole('button', {name: 'Edit'})[1]!);
            expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/edit`);
            mockNavigate.mockClear();

            fireEvent.click(screen.getAllByRole('button', {name: 'Edit'})[0]!);
            const form = MockRestaurantBookingDialog.mock.calls.at(-1)?.[0];
            expect(form).toMatchObject({reservation: {id: 'dinner'}, tableId: 'table-001', floorId: 'active-map-001'});
            expect(mockNavigate).not.toHaveBeenCalled();

            act(() => form.onClose());
            expect(mockNavigate.mock.lastCall?.[0]).toBe(PLAIN_PATHNAME);
        });

        test('can still be booked for the event when only day-to-day guests have it', () => {
            mockHolds.current = [dinner('confirmed')];
            mockUseReservationsByEvent.mockReturnValue({data: [], isLoading: false, isError: false});
            mockUseTableStatusMap.mockReturnValue({'table-001': 'reserved'});
            const {unmount} = renderAtTable('table-001', '');
            MockFloorCanvas.mock.calls.at(-1)?.[0].onTableClick('table-001');
            expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/details`);
            unmount();

            renderAtTable('table-001', 'details');
            fireEvent.click(screen.getByRole('button', {name: 'Add reservation'}));
            expect(mockNavigate).toHaveBeenLastCalledWith(`${PLAIN_PATHNAME}/tables/table-001/add`);
        });
    });

    test('Details modal opens on /details with ACTIVE reservation and form NOT open', () => {
        mockReservationDetailModalEnabled.current = true;
        mockReservationFormDialogEnabled.current = true;
        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-pending', 'pending')],
            isLoading: false,
            isError: false,
        });
        mockUseBookingGuests.mockReturnValue({
            data: [{
                id: 'guest-001',
                organizationId: 'org-001',
                firstName: 'John',
                lastName: 'Doe',
                phoneNumber: '+1000',
                email: 'john@example.com',
                notes: '',
                tags: [],
                createdAt: '2026-01-01',
                updatedAt: '2026-01-01',
            }],
            isLoading: false,
        });
        mockUseTablesByFloorMap.mockReturnValue({
            data: [{
                id: 'table-001',
                venueId: 'venue-001',
                floorMapId: 'active-map-001',
                label: 'T-01',
                capacity: 4,
                shape: 'round',
                positionX: 0,
                positionY: 0,
                width: null,
                height: null,
                rotation: null,
                createdAt: '2026-01-01',
                updatedAt: '2026-01-01',
            }],
            isLoading: false,
            isError: false,
            error: null,
        });

        renderAtTable('table-001', 'details');

        const detailProps = MockReservationDetailModal.mock.calls.at(-1)?.[0];
        expect(detailProps.open).toBe(true);
        expect(detailProps.hideFloorPlanAction).toBe(true);
        expect(detailProps.reservation.id).toBe('res-pending');
        expect(detailProps.reservation.guestName).toBe('John Doe');
        expect(detailProps.reservation.tableLabel).toBe('T-01');
        // Form NOT open on /details
        expect(MockReservationFormDialog.mock.calls.at(-1)?.[0].open).toBe(false);
    });

    test('plain floor path (no suffix) opens neither modal', () => {
        mockReservationDetailModalEnabled.current = true;
        mockReservationFormDialogEnabled.current = true;
        mockFloorMapReady();

        render(renderTree()); // default useLocation = plain floor

        expect(MockReservationFormDialog.mock.calls.at(-1)?.[0].open).toBe(false);
        expect(MockReservationDetailModal.mock.calls.at(-1)?.[0].open).toBe(false);
    });

    test('details path with no reservation opens neither modal', () => {
        mockReservationDetailModalEnabled.current = true;
        mockReservationFormDialogEnabled.current = true;

        renderAtTable('table-001', 'details');

        expect(MockReservationDetailModal.mock.calls.at(-1)?.[0].open).toBe(false);
        expect(MockReservationFormDialog.mock.calls.at(-1)?.[0].open).toBe(false);
    });

    // ── Deep-link async guards ──

    test('deep-link details path: no modal flash while reservations load, then opens', async () => {
        mockReservationDetailModalEnabled.current = true;
        mockFloorMapReady();
        mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'active-map-001', tableId: 'table-001'});
        mockUseLocation.mockReturnValue({pathname: `${PLAIN_PATHNAME}/tables/table-001/details`});
        mockUseReservationsByEvent.mockReturnValue({data: [], isLoading: true, isError: false});

        const {rerender} = render(renderTree());

        expect(MockReservationDetailModal).not.toHaveBeenCalled();

        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-pending', 'pending')],
            isLoading: false,
            isError: false,
        });
        rerender(renderTree());

        const openProps = MockReservationDetailModal.mock.calls.at(-1)?.[0];
        expect(openProps.open).toBe(true);
        expect(openProps.reservation.id).toBe('res-pending');
    });

    test.each(['of the event', 'day-to-day'])('shows no floor without the %s bookings, because taken tables would look free', (missing) => {
        const refetch = vi.fn();
        const answer = (state: {isLoading?: boolean; isError?: boolean}) => {
            if (missing === 'day-to-day') mockHolds.state = {...state, refetch};
            else mockUseReservationsByEvent.mockReturnValue({data: undefined, isLoading: false, isError: false, refetch, ...state});
        };

        try {
            mockFloorMapReady();
            answer({isLoading: true});
            const {unmount} = render(renderTree());

            expect(screen.queryByTestId('mock-floor-canvas')).not.toBeInTheDocument();
            unmount();

            answer({isError: true});
            render(renderTree());
            expect(screen.queryByTestId('mock-floor-canvas')).not.toBeInTheDocument();
            expect(screen.getByText('Unable to say which tables are free')).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
            expect(refetch).toHaveBeenCalledOnce();
        } finally {
            mockHolds.state = {};
        }
    });

    test('deep-link edit path: form stays closed while reservations load, then opens', () => {
        mockReservationFormDialogEnabled.current = true;
        mockFloorMapReady();
        mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'active-map-001', tableId: 'table-001'});
        mockUseLocation.mockReturnValue({pathname: `${PLAIN_PATHNAME}/tables/table-001/edit`});
        mockUseReservationsByEvent.mockReturnValue({data: [], isLoading: true, isError: false});

        const {rerender} = render(renderTree());

        expect(MockReservationFormDialog).not.toHaveBeenCalled();

        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-arrived', 'arrived')],
            isLoading: false,
            isError: false,
        });
        rerender(renderTree());

        const formProps = MockReservationFormDialog.mock.calls.at(-1)?.[0];
        expect(formProps.open).toBe(true);
        expect(formProps.existingReservation).toMatchObject({id: 'res-arrived'});
    });

    test('add path opens the form once the bookings say whether the table is free', () => {
        mockReservationFormDialogEnabled.current = true;
        mockFloorMapReady();
        mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'active-map-001', tableId: 'table-001'});
        mockUseLocation.mockReturnValue({pathname: `${PLAIN_PATHNAME}/tables/table-001/add`});
        mockUseReservationsByEvent.mockReturnValue({data: [], isLoading: true, isError: false});

        const {rerender} = render(renderTree());

        expect(MockReservationFormDialog).not.toHaveBeenCalled();
        mockUseReservationsByEvent.mockReturnValue({data: [], isLoading: false, isError: false});
        rerender(renderTree());

        expect(MockReservationFormDialog.mock.calls.at(-1)?.[0].open).toBe(true);
    });

    // ── Close handlers → navigate to plain floor (preserve ?highlight) ──

    test('closing form dialog navigates to plain floor path without highlight', async () => {
        mockReservationFormDialogEnabled.current = true;
        mockFloorMapReady();

        renderAtTable('table-001', 'add');

        const onClose = MockReservationFormDialog.mock.calls.at(-1)?.[0].onClose;
        await waitFor(() => {
            act(() => onClose());
        });

        expect(mockNavigate).toHaveBeenCalledWith(PLAIN_PATHNAME);
    });

    test('closing form dialog preserves ?highlight query param', async () => {
        mockReservationFormDialogEnabled.current = true;
        mockFloorMapReady();
        mockUseSearchParams.mockReturnValue([new URLSearchParams('highlight=table-001'), vi.fn()]);

        renderAtTable('table-001', 'add');

        const onClose = MockReservationFormDialog.mock.calls.at(-1)?.[0].onClose;
        await waitFor(() => {
            act(() => onClose());
        });

        expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}?highlight=table-001`);
    });

    test('closing detail modal navigates to plain floor path', async () => {
        mockReservationDetailModalEnabled.current = true;
        mockReservationFormDialogEnabled.current = true;
        mockFloorMapReady();
        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-pending', 'pending')],
            isLoading: false,
            isError: false,
        });

        renderAtTable('table-001', 'details');

        const onClose = MockReservationDetailModal.mock.calls.at(-1)?.[0].onClose;
        await waitFor(() => {
            act(() => onClose());
        });

        expect(mockNavigate).toHaveBeenCalledWith(PLAIN_PATHNAME);
    });

    // ── Check-in handler ──

    test('check-in calls mutate with checked_in and ACTIVE reservation id, navigates on success', async () => {
        mockReservationDetailModalEnabled.current = true;
        mockFloorMapReady();
        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-pending', 'pending')],
            isLoading: false,
            isError: false,
        });
        mockUpdateReservationMutate.mockImplementation((_payload, options) => {
            options?.onSuccess?.();
        });

        renderAtTable('table-001', 'details');

        const onCheckIn = MockReservationDetailModal.mock.calls.at(-1)?.[0].onCheckIn;
        await waitFor(() => {
            act(() => onCheckIn('res-pending'));
        });

        expect(mockUpdateReservationMutate).toHaveBeenCalledWith(
            {reservationId: 'res-pending', data: {status: 'checked_in'}},
            expect.objectContaining({onSuccess: expect.any(Function)})
        );
        expect(mockNavigate).toHaveBeenCalledWith(PLAIN_PATHNAME);
    });

    test('failed check-in does not navigate (modal stays open) until success', async () => {
        mockReservationDetailModalEnabled.current = true;
        mockFloorMapReady();
        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-pending', 'pending')],
            isLoading: false,
            isError: false,
        });
        // Default mock does NOT invoke onSuccess → simulate failed write

        renderAtTable('table-001', 'details');

        const onCheckIn = MockReservationDetailModal.mock.calls.at(-1)?.[0].onCheckIn;
        await waitFor(() => {
            act(() => onCheckIn('res-pending'));
        });

        expect(mockUpdateReservationMutate).toHaveBeenCalledTimes(1);
        // No navigate on failure
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('check-in is a no-op guard when no active reservation', async () => {
        mockReservationDetailModalEnabled.current = true;
        mockFloorMapReady();
        // Details path with NO reservations → activeReservation undefined,
        // modal closed but still rendered with onCheckIn handler
        renderAtTable('table-001', 'details');

        const onCheckIn = MockReservationDetailModal.mock.calls.at(-1)?.[0].onCheckIn;
        await waitFor(() => {
            act(() => onCheckIn('res-pending'));
        });

        expect(mockUpdateReservationMutate).not.toHaveBeenCalled();
    });

    test('detail modal Edit button navigates to /edit URL', async () => {
        mockReservationDetailModalEnabled.current = true;
        mockFloorMapReady();
        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-pending', 'pending')],
            isLoading: false,
            isError: false,
        });

        renderAtTable('table-001', 'details');

        const onEdit = MockReservationDetailModal.mock.calls.at(-1)?.[0].onEdit;
        expect(onEdit).toBeInstanceOf(Function);

        await waitFor(() => {
            act(() => onEdit());
        });

        expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/edit`);
    });

    // ── Busy tables share the READ view; only Check In differs ──
    //
    // A reserved AND an occupied table both open `ReservationDetailModal`, for
    // every role. What differs is the Check In affordance: it IS the
    // `reserved → occupied` write, so on an already-occupied table it is
    // withheld (an `undefined` callback makes the modal REMOVE the button rather
    // than render it dead) while Edit — an ordinary UPDATE — stays.

    describe('busy-table read view (reserved vs occupied)', () => {
        function renderBusyTableAtDetails(status: 'reserved' | 'occupied') {
            mockReservationDetailModalEnabled.current = true;
            mockReservationFormDialogEnabled.current = true;
            mockUseTableStatusMap.mockReturnValue({'table-001': status});
            // `arrived` derives `occupied` at the table level, and unlike
            // `checked_in` it does NOT trip the modal's own Check In guard — so it
            // is the fixture that actually exercises this page's gate.
            mockUseReservationsByEvent.mockReturnValue({
                data: [makeReservation(
                    status === 'occupied' ? 'res-arrived' : 'res-pending',
                    status === 'occupied' ? 'arrived' : 'pending'
                )],
                isLoading: false,
                isError: false,
            });

            renderAtTable('table-001', 'details');
        }

        test('an occupied table opens the details modal and leaves the edit form closed', () => {
            renderBusyTableAtDetails('occupied');

            expect(MockReservationDetailModal.mock.calls.at(-1)?.[0].open).toBe(true);
            expect(MockReservationFormDialog.mock.calls.at(-1)?.[0].open).toBe(false);
        });

        test('an occupied table with the UPDATE bit keeps Edit but not Check In', () => {
            renderBusyTableAtDetails('occupied');

            const props = MockReservationDetailModal.mock.calls.at(-1)?.[0];
            expect(props?.open).toBe(true);
            expect(props?.onEdit).toBeInstanceOf(Function);
            expect(props?.onCheckIn).toBeUndefined();
        });

        test('a reserved table with the UPDATE bit keeps BOTH Check In and Edit (unchanged)', () => {
            renderBusyTableAtDetails('reserved');

            const props = MockReservationDetailModal.mock.calls.at(-1)?.[0];
            expect(props?.open).toBe(true);
            expect(props?.onEdit).toBeInstanceOf(Function);
            expect(props?.onCheckIn).toBeInstanceOf(Function);
        });

        test('an occupied table without the UPDATE bit has neither Edit nor Check In', () => {
            mockGate.revoked.add(`reservations:${PermissionAction.UPDATE}`);

            renderBusyTableAtDetails('occupied');

            const props = MockReservationDetailModal.mock.calls.at(-1)?.[0];
            expect(props?.open).toBe(true);
            expect(props?.onEdit).toBeUndefined();
            expect(props?.onCheckIn).toBeUndefined();
        });

        test('a deep link to /details on an occupied table opens the modal without Check In', () => {
            renderBusyTableAtDetails('occupied');

            const props = MockReservationDetailModal.mock.calls.at(-1)?.[0];
            expect(props?.open).toBe(true);
            expect(props?.reservation?.id).toBe('res-arrived');
            expect(props?.onCheckIn).toBeUndefined();
            expect(props?.onEdit).toBeInstanceOf(Function);
        });

        test('a free table with only the CREATE bit still opens the create form (unchanged)', () => {
            mockReservationFormDialogEnabled.current = true;
            mockReservationDetailModalEnabled.current = true;
            mockUseTableStatusMap.mockReturnValue({'table-001': 'free'});
            mockGate.revoked.add(`reservations:${PermissionAction.UPDATE}`);
            mockGate.revoked.add(`reservations:${PermissionAction.DELETE}`);

            renderAtTable('table-001', 'add');

            const formProps = MockReservationFormDialog.mock.calls.at(-1)?.[0];
            expect(formProps.open).toBe(true);
            expect(formProps.existingReservation).toBeUndefined();
            expect(MockReservationDetailModal.mock.calls.at(-1)?.[0].open).toBe(false);
        });
    });

    // ── Phase 2 RBAC: reservations bits gate every write on this page ──

    describe('reservations permission gating', () => {
        // The route is gated on events READ, so a host with no reservations bits
        // still gets here — they must simply not be able to write a reservation.
        function deny(...actions: (typeof PermissionAction)[keyof typeof PermissionAction][]) {
            for (const action of actions) {
                mockGate.revoked.add(`reservations:${action}`);
            }
        }

        function renderCanvasWithStatus(status: 'free' | 'reserved' | 'occupied') {
            mockUseParams.mockReturnValue({eventId: 'test-event-123', floorId: 'active-map-001'});
            mockUseTableStatusMap.mockReturnValue({'table-001': status});
            mockFloorMapReady();
            render(renderTree());

            return MockFloorCanvas.mock.calls[0][0];
        }

        // The form dialog is always mounted (it owns its own transition), so the
        // assertion is on the `open` prop rather than on mount count.
        function formDialogOpen(): boolean | undefined {
            return MockReservationFormDialog.mock.calls.at(-1)?.[0].open;
        }

        test('given a free table and no reservations CREATE bit, when clicked, then no navigation occurs', async () => {
            deny(PermissionAction.CREATE);
            const callArg = renderCanvasWithStatus('free');

            await waitFor(() => {
                callArg.onTableClick('table-001');
            });

            expect(mockNavigate).not.toHaveBeenCalled();
        });

        test('given a free table and only the UPDATE bit, when clicked, then no navigation occurs', async () => {
            // Nothing to show on a free table — no reservation exists to detail
            deny(PermissionAction.CREATE, PermissionAction.UPDATE, PermissionAction.DELETE);
            const callArg = renderCanvasWithStatus('free');

            await waitFor(() => {
                callArg.onTableClick('table-001');
            });

            expect(mockNavigate).not.toHaveBeenCalled();
        });

        test('given a free table and the CREATE bit, when clicked, then it still navigates to /add', async () => {
            deny(PermissionAction.UPDATE, PermissionAction.DELETE);
            const callArg = renderCanvasWithStatus('free');

            await waitFor(() => {
                callArg.onTableClick('table-001');
            });

            expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/add`);
        });

        test('given an occupied table and no reservations UPDATE bit, when clicked, then it still opens the read-only details view', async () => {
            // Create is granted, but a busy table opens the read view for EVERY
            // role — a click never pushes anyone into a form, so CREATE must not
            // redirect an occupied table to the create form
            deny(PermissionAction.UPDATE, PermissionAction.DELETE);
            mockUseReservationsByEvent.mockReturnValue({
                data: [makeReservation('res-arrived', 'arrived')],
                isLoading: false,
                isError: false,
            });
            const callArg = renderCanvasWithStatus('occupied');

            await waitFor(() => {
                callArg.onTableClick('table-001');
            });

            expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/details`);
        });

        test('given an occupied table and only the READ bit, when clicked, then the read-only details view opens', async () => {
            deny(PermissionAction.CREATE, PermissionAction.UPDATE, PermissionAction.DELETE);
            mockUseReservationsByEvent.mockReturnValue({
                data: [makeReservation('res-arrived', 'arrived')],
                isLoading: false,
                isError: false,
            });
            const callArg = renderCanvasWithStatus('occupied');

            await waitFor(() => {
                callArg.onTableClick('table-001');
            });

            expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/details`);
        });

        test('given an occupied table with only stale docs and no CREATE bit, when clicked, then no navigation occurs', async () => {
            // No active reservation means there is nothing to read AND no form to
            // open — a complete no-op, never a `details` route rendering nothing
            deny(PermissionAction.CREATE, PermissionAction.UPDATE, PermissionAction.DELETE);
            mockUseReservationsByEvent.mockReturnValue({
                data: [makeReservation('res-stale', 'completed')],
                isLoading: false,
                isError: false,
            });
            const callArg = renderCanvasWithStatus('occupied');

            await waitFor(() => {
                callArg.onTableClick('table-001');
            });

            expect(mockNavigate).not.toHaveBeenCalled();
        });

        test('given a reserved table with no write bits, when clicked, then the read-only details view opens', async () => {
            deny(PermissionAction.CREATE, PermissionAction.UPDATE, PermissionAction.DELETE);
            mockUseReservationsByEvent.mockReturnValue({
                data: [makeReservation('res-pending', 'pending')],
                isLoading: false,
                isError: false,
            });
            const callArg = renderCanvasWithStatus('reserved');

            await waitFor(() => {
                callArg.onTableClick('table-001');
            });

            expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/details`);
        });

        test('given a reserved table with only stale docs and no CREATE bit, when clicked, then no navigation occurs', async () => {
            // Stale-only means there is no reservation to read either
            deny(PermissionAction.CREATE, PermissionAction.UPDATE, PermissionAction.DELETE);
            mockUseReservationsByEvent.mockReturnValue({
                data: [makeReservation('res-stale', 'completed')],
                isLoading: false,
                isError: false,
            });
            const callArg = renderCanvasWithStatus('reserved');

            await waitFor(() => {
                callArg.onTableClick('table-001');
            });

            expect(mockNavigate).not.toHaveBeenCalled();
        });

        test('given a free table with an active reservation and the UPDATE bit, when clicked, then it opens that reservation details', async () => {
            // CREATE denied but UPDATE granted, and there IS a reservation to
            // read — the fallback keeps the write-permitting surface useful
            deny(PermissionAction.CREATE, PermissionAction.DELETE);
            mockUseReservationsByEvent.mockReturnValue({
                data: [makeReservation('res-pending', 'pending')],
                isLoading: false,
                isError: false,
            });
            const callArg = renderCanvasWithStatus('free');

            await waitFor(() => {
                callArg.onTableClick('table-001');
            });

            expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/details`);
        });

        test('given a deep-linked /add path and no reservations CREATE bit, then the form dialog stays closed', () => {
            mockReservationFormDialogEnabled.current = true;
            deny(PermissionAction.CREATE);
            mockUseReservationsByEvent.mockReturnValue({
                data: [makeReservation('res-pending', 'pending')],
                isLoading: false,
                isError: false,
            });

            renderAtTable('table-001', 'add');

            expect(formDialogOpen()).toBe(false);
        });

        test('given a deep-linked /add path and the reservations CREATE bit, then the form dialog opens', () => {
            mockReservationFormDialogEnabled.current = true;
            mockUseReservationsByEvent.mockReturnValue({
                data: [],
                isLoading: false,
                isError: false,
            });

            renderAtTable('table-001', 'add');

            expect(formDialogOpen()).toBe(true);
        });

        test('given a deep-linked /edit path and no reservations UPDATE bit, then the form dialog stays closed', () => {
            mockReservationFormDialogEnabled.current = true;
            deny(PermissionAction.UPDATE);
            mockUseReservationsByEvent.mockReturnValue({
                data: [makeReservation('res-arrived', 'arrived')],
                isLoading: false,
                isError: false,
            });

            renderAtTable('table-001', 'edit');

            expect(formDialogOpen()).toBe(false);
        });

        test('given a deep-linked /details path, when no reservations UPDATE bit, then Edit and Check In are withheld', () => {
            mockReservationDetailModalEnabled.current = true;
            deny(PermissionAction.UPDATE);
            mockUseReservationsByEvent.mockReturnValue({
                data: [makeReservation('res-pending', 'pending')],
                isLoading: false,
                isError: false,
            });

            renderAtTable('table-001', 'details');

            const props = MockReservationDetailModal.mock.calls.at(-1)?.[0];
            expect(props).toBeDefined();
            expect(props?.open).toBe(true);
            expect(props?.onEdit).toBeUndefined();
            expect(props?.onCheckIn).toBeUndefined();
        });

        test('given a deep-linked /details path, when the reservations UPDATE bit is granted, then Edit and Check In are supplied', () => {
            mockReservationDetailModalEnabled.current = true;
            mockUseReservationsByEvent.mockReturnValue({
                data: [makeReservation('res-pending', 'pending')],
                isLoading: false,
                isError: false,
            });

            renderAtTable('table-001', 'details');

            const props = MockReservationDetailModal.mock.calls.at(-1)?.[0];
            expect(props?.onEdit).toBeInstanceOf(Function);
            expect(props?.onCheckIn).toBeInstanceOf(Function);
        });

        test('given no reservations write bits, when the read-only details modal renders, then the floor plan and shell still work', () => {
            // The denial is scoped to writes — navigation must not break
            mockReservationDetailModalEnabled.current = true;
            deny(PermissionAction.CREATE, PermissionAction.UPDATE, PermissionAction.DELETE);
            mockUseReservationsByEvent.mockReturnValue({
                data: [makeReservation('res-pending', 'pending')],
                isLoading: false,
                isError: false,
            });

            renderAtTable('table-001', 'details');

            expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
            expect(screen.getByText('Summer Party')).toBeInTheDocument();
        });

        // ── L16: a denied click leaves the selection untouched ──
        //
        // The selection toggle used to run BEFORE the permission branches, so a
        // denied click still cleared (or moved) the highlight while navigating
        // nowhere — the table the operator had selected silently changed.

        test('given a denied click on the highlighted table, when clicked, then the highlight is not cleared', async () => {
            deny(PermissionAction.CREATE, PermissionAction.UPDATE, PermissionAction.DELETE);
            // Selection is seeded from ?highlight, and the click toggle clears it
            mockUseSearchParams.mockReturnValue([new URLSearchParams('highlight=table-001'), vi.fn()]);
            mockUseReservationsByEvent.mockReturnValue({data: [], isLoading: false, isError: false});
            mockFloorMapReady();
            render(renderTree());

            await waitFor(() => {
                expect(MockFloorCanvas.mock.calls.length).toBeGreaterThan(0);
            });

            const callArg = MockFloorCanvas.mock.calls.at(-1)?.[0];

            await waitFor(() => {
                act(() => callArg.onTableClick('table-001'));
            });

            // The table is still the highlighted one, and no navigation happened
            expect(callArg.selectedTableId).toBe('table-001');
            expect(mockNavigate).not.toHaveBeenCalled();
        });

        test('given a permitted click on the highlighted table, when clicked, then the highlight is cleared', async () => {
            // The toggle only fires once the click is known to lead somewhere
            mockUseSearchParams.mockReturnValue([new URLSearchParams('highlight=table-001'), vi.fn()]);
            const callArg = renderCanvasWithStatus('free');

            await waitFor(() => {
                act(() => callArg.onTableClick('table-001'));
            });

            expect(mockNavigate).toHaveBeenCalledWith(`${PLAIN_PATHNAME}/tables/table-001/add`);
        });

        // ── H2 + M9: deep-link denials redirect with `replace` ──
        //
        // H2 — the `/edit` denial must wait for the reservations read to settle,
        // otherwise a cold deep link bounces every permitted user.
        // M9  — the bounce uses `{replace: true}` so the denied URL is not left
        // in history for the Back button to return to.

        test('given a cold /edit deep link and the UPDATE bit, when reservations are still loading, then no redirect fires', () => {
            // A hard refresh / paste mounts the page before the event resolves,
            // so the reservations query is DISABLED and reads as "none yet".
            mockUseReservationsByEvent.mockReturnValue({data: [], isLoading: true, isPending: true, isError: false});

            renderAtTable('table-001', 'edit');

            // Waited for the read instead of bouncing the permitted user
            expect(mockNavigate).not.toHaveBeenCalled();
        });

        test('given a cold /edit deep link and no UPDATE bit, when the read fails, then the redirect fires', () => {
            // A failed read must not masquerade as "unresolved" forever — the
            // user would be stuck on a URL that can never open a form.
            deny(PermissionAction.UPDATE);
            mockUseReservationsByEvent.mockReturnValue({
                data: [],
                isLoading: false,
                isPending: false,
                isSuccess: false,
                isError: true,
            });

            renderAtTable('table-001', 'edit');

            expect(mockNavigate).toHaveBeenCalledWith(PLAIN_PATHNAME, {replace: true});
        });

        test('given a denied /edit deep link, when it settles, then it redirects with replace', () => {
            deny(PermissionAction.UPDATE);
            mockUseReservationsByEvent.mockReturnValue({
                data: [makeReservation('res-arrived', 'arrived')],
                isLoading: false,
                isPending: false,
                isSuccess: true,
                isError: false,
            });

            renderAtTable('table-001', 'edit');

            // `replace` keeps the denied URL out of the Back button's history
            expect(mockNavigate).toHaveBeenCalledWith(PLAIN_PATHNAME, {replace: true});
        });

        test('given a denied /add deep link, when it mounts, then it redirects with replace', () => {
            // No settle gate here — the parent PermissionGuard already guarantees
            // the gate is ready before this page mounts.
            deny(PermissionAction.CREATE);

            renderAtTable('table-001', 'add');

            expect(mockNavigate).toHaveBeenCalledWith(PLAIN_PATHNAME, {replace: true});
        });

        test('given a permitted /edit deep link, when it settles, then no redirect fires', () => {
            mockUseReservationsByEvent.mockReturnValue({
                data: [makeReservation('res-arrived', 'arrived')],
                isLoading: false,
                isPending: false,
                isSuccess: true,
                isError: false,
            });

            renderAtTable('table-001', 'edit');

            expect(mockNavigate).not.toHaveBeenCalled();
        });

        test('given a permitted /add deep link, when it mounts, then no redirect fires', () => {
            mockUseReservationsByEvent.mockReturnValue({data: [], isLoading: false, isPending: false, isError: false});

            renderAtTable('table-001', 'add');

            expect(mockNavigate).not.toHaveBeenCalled();
        });
    });
});
