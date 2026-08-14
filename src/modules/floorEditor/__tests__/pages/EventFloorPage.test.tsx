import React from 'react';
import {act} from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';

// ── Mocks ──

const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockNavigate = vi.hoisted(() => vi.fn());
const mockToggleDrawer = vi.hoisted(() => vi.fn());

vi.mock('@/redux/hooks', () => ({
    useAppSelector: mockUseAppSelector,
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

const mockUseResolveFloorMapId = vi.fn();

vi.mock('@modules/floorEditor/hooks/useResolveFloorMapId', () => ({
    useResolveFloorMapId: (...args: unknown[]) => mockUseResolveFloorMapId(...args),
}));

const mockUseAutoCreateFloorMap = vi.fn();

vi.mock('@modules/floorEditor/hooks/useAutoCreateFloorMap', () => ({
    useAutoCreateFloorMap: (...args: unknown[]) => mockUseAutoCreateFloorMap(...args),
}));

const mockUseEvent = vi.fn();

vi.mock('@/hooks/events.hooks', () => ({
    useEvent: (...args: unknown[]) => mockUseEvent(...args),
}));

const mockUseReservationsByEvent = vi.fn();
const mockUpdateReservationMutate = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/reservations.hooks', () => ({
    useReservationsByEvent: (...args: unknown[]) => mockUseReservationsByEvent(...args),
    useCreateReservationWithTableAssignment: () => ({mutateAsync: vi.fn().mockResolvedValue('res-001')}),
    useUpdateReservation: () => ({
        mutate: mockUpdateReservationMutate,
        mutateAsync: vi.fn().mockResolvedValue(undefined),
        isPending: false,
    }),
    useDeleteReservation: () => ({mutateAsync: vi.fn().mockResolvedValue(undefined)}),
}));

const mockUseGuestsByOrganization = vi.fn();

vi.mock('@/hooks/guests.hooks', () => ({
    useFindOrCreateGuest: () => ({mutateAsync: vi.fn().mockResolvedValue('guest-001')}),
    useGuest: () => ({data: null}),
    useUpdateGuest: () => ({mutateAsync: vi.fn(), isPending: false}),
    useGuestsByOrganization: (...args: unknown[]) => mockUseGuestsByOrganization(...args),
}));

const mockUseUsersByOrganization = vi.fn();

vi.mock('@/hooks/users.hooks', () => ({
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

const mockUseParams = vi.fn();
const mockUseSearchParams = vi.fn();

vi.mock('react-router-dom', () => ({
    useParams: (...args: unknown[]) => mockUseParams(...args),
    useNavigate: () => mockNavigate,
    useSearchParams: (...args: unknown[]) => mockUseSearchParams(...args),
}));

vi.mock('@modules/dashboard/hooks/useDrawer', () => ({
    useDrawer: () => ({
        isDrawerOpen: false,
        openDrawer: vi.fn(),
        closeDrawer: vi.fn(),
        toggleDrawer: mockToggleDrawer,
    }),
}));

import EventFloorPage from '@modules/floorEditor/pages/EventFloorPage';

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

function getMobileNavButton(label: RegExp): HTMLButtonElement {
    const labelElement = screen.getByText(label);
    const button = labelElement.closest('button');

    if (!(button instanceof HTMLButtonElement)) {
        throw new Error(`Mobile nav button not found for ${String(label)}`);
    }

    return button;
}

import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';
import {ThemeProvider} from '@utils/mui';

// ── Helpers ──

function renderPage() {
    return render(
        <ThemeProvider>
            <LocalizationProvider dateAdapter={AdapterDayjs}>
                <EventFloorPage />
            </LocalizationProvider>
        </ThemeProvider>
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
    status: 'pending' | 'confirmed' | 'arrived' | 'checked_in' | 'waiting',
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

        mockUseGuestsByOrganization.mockReturnValue({
            data: [],
            isLoading: false,
        });

        mockUseUsersByOrganization.mockReturnValue({
            data: [{id: 'staff-001', firstName: 'Staff', lastName: 'User', venueIds: ['venue-001'], isActive: true}],
            isLoading: false,
        });

        mockUseAppSelector.mockReturnValue({uid: 'current-user'});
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

        renderPage();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByTestId('mock-floor-canvas')).not.toBeInTheDocument();
    });

    test('renders loading spinner while auto-creating floor map', () => {
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: true,
            isCreateError: false,
        });

        renderPage();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('renders fallback when floorMapId is undefined', () => {
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: false,
            isCreateError: false,
        });

        renderPage();

        expect(screen.getByText('No dedicated floors found')).toBeInTheDocument();
        expect(screen.getByText('Please create and assign a floor to this event.')).toBeInTheDocument();
    });

    // ── Error states ──

    test('renders error when query has error', () => {
        mockUseResolveFloorMapId.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
            error: new Error('Failed to fetch'),
        });

        renderPage();

        expect(screen.getByText('Failed to load floor plan')).toBeInTheDocument();
    });

    test('renders error when auto-create has error', () => {
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: false,
            isCreateError: true,
        });

        renderPage();

        expect(screen.getByText('Failed to load floor plan')).toBeInTheDocument();
    });

    // ── Data state ──

    test('renders FloorCanvas when data is ready', () => {
        mockUseResolveFloorMapId.mockReturnValue({
            data: mockMap,
            isLoading: false,
            isError: false,
            error: null,
        });
        // Hook returns floorMapId from queryResult.data when map exists
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: mockMap.id,
            isCreating: false,
            isCreateError: false,
        });

        renderPage();

        expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
    });

    test('shows header with event name and back arrow', () => {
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

        renderPage();

        expect(screen.getByText('Summer Party')).toBeInTheDocument();
        expect(screen.getByTestId('ArrowBackRoundedIcon')).toBeInTheDocument();
    });

    test('back arrow navigates back', () => {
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

        renderPage();

        fireEvent.click(screen.getByTestId('ArrowBackRoundedIcon').closest('button')!);

        expect(mockNavigate).toHaveBeenCalledWith(-1);
    });

    test('passes correct props to FloorCanvas', () => {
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

        renderPage();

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

    test('renders MobileBottomNav while loading', () => {
        mockUseResolveFloorMapId.mockReturnValue({
            data: null,
            isLoading: true,
            isError: false,
            error: null,
        });

        renderPage();

        expect(screen.getByText('Overview')).toBeInTheDocument();
        expect(screen.getByText('Events')).toBeInTheDocument();
        expect(screen.getByText('Menu')).toBeInTheDocument();
    });

    test('renders MobileBottomNav in canvas state', () => {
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

        renderPage();

        expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
        expect(screen.getByText('Overview')).toBeInTheDocument();
        expect(screen.getByText('Events')).toBeInTheDocument();
        expect(screen.getByText('Menu')).toBeInTheDocument();
    });

    test('mobile Overview action navigates to dashboard', () => {
        renderPage();

        fireEvent.click(getMobileNavButton(/overview/i));

        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    test('mobile Events action navigates to operations events', () => {
        renderPage();

        fireEvent.click(getMobileNavButton(/events/i));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');
    });

    test('mobile Menu action toggles drawer', () => {
        renderPage();

        fireEvent.click(getMobileNavButton(/menu/i));

        expect(mockToggleDrawer).toHaveBeenCalledTimes(1);
    });

    test('mobile Reservations action navigates to operations reservations', () => {
        renderPage();

        fireEvent.click(getMobileNavButton(/reservations/i));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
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

        renderPage();

        expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
    });

    test('renders canvas and form dialog with empty eventId fallback when route param missing', async () => {
        mockUseParams.mockReturnValue({});

        mockFloorMapReady();

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
        expect(callArg.eventId).toBe('');

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        expect(screen.getByText('New Reservation')).toBeInTheDocument();
    });

    test('clears highlight when highlighted table is clicked', async () => {
        mockUseSearchParams.mockReturnValue([new URLSearchParams('highlight=table-001'), vi.fn()]);

        mockFloorMapReady();

        renderPage();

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

        renderPage();

        expect(screen.getByText('No dedicated floors found')).toBeInTheDocument();
        expect(screen.queryByTestId('mock-floor-canvas')).not.toBeInTheDocument();
    });

    test('fallback Go Back button navigates back', () => {
        renderPage();

        fireEvent.click(screen.getByRole('button', {name: /go back/i}));

        expect(mockNavigate).toHaveBeenCalledWith(-1);
    });

    // ── Table click opens reservation dialog ──

    test('opens reservation dialog in create mode when table is clicked', async () => {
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

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        // Simulate a table click
        expect(callArg.onTableClick).toBeInstanceOf(Function);
        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        // Dialog should render with create mode title
        expect(screen.getByText('New Reservation')).toBeInTheDocument();
    });

    test('closes reservation dialog when Cancel is clicked', async () => {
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

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        expect(screen.getByText('New Reservation')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /cancel/i}));

        expect(screen.queryByText('New Reservation')).not.toBeInTheDocument();
    });

    test('opens reservation dialog in edit mode when table already has reservation', async () => {
        const existingReservation = {
            id: 'res-001',
            tableId: 'table-001',
            guestsCount: 4,
            status: 'arrived' as const,
            notes: 'VIP',
            organizationId: 'org-001',
            venueId: 'venue-001',
            eventId: 'test-event-123',
            guestId: 'guest-001',
            deposit: 0,
            depositCurrency: 'USD',
            createdAt: '2026-06-01',
            updatedAt: '2026-06-01',
            createdBy: 'user-001',
        };

        mockUseReservationsByEvent.mockReturnValue({
            data: [existingReservation],
            isLoading: false,
            isError: false,
        });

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

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        // Dialog should render with edit mode title
        expect(screen.getByText('Edit Reservation')).toBeInTheDocument();
    });

    test('passes active reservation when table has stale completed reservation', async () => {
        mockReservationFormDialogEnabled.current = true;

        const staleReservation = {
            id: 'res-stale',
            tableId: 'table-001',
            guestsCount: 2,
            status: 'completed' as const,
            notes: 'Stale booking',
            organizationId: 'org-001',
            venueId: 'venue-001',
            eventId: 'test-event-123',
            guestId: 'guest-001',
            deposit: 0,
            depositCurrency: 'USD',
            createdAt: '2026-05-01',
            updatedAt: '2026-05-01',
            createdBy: 'user-001',
        };

        const activeReservation = {
            id: 'res-active',
            tableId: 'table-001',
            guestsCount: 4,
            status: 'arrived' as const,
            notes: 'VIP',
            organizationId: 'org-001',
            venueId: 'venue-001',
            eventId: 'test-event-123',
            guestId: 'guest-002',
            deposit: 0,
            depositCurrency: 'USD',
            createdAt: '2026-06-01',
            updatedAt: '2026-06-01',
            createdBy: 'user-001',
        };

        mockUseReservationsByEvent.mockReturnValue({
            data: [staleReservation, activeReservation],
            isLoading: false,
            isError: false,
        });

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

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        expect(MockReservationFormDialog).toHaveBeenCalledTimes(1);
        expect(MockReservationFormDialog.mock.calls[0][0].existingReservation).toMatchObject({
            id: 'res-active',
            status: 'arrived',
        });
    });

    test('falls back to completed reservation when no active reservation exists', async () => {
        mockReservationFormDialogEnabled.current = true;

        const staleReservation = {
            id: 'res-stale',
            tableId: 'table-001',
            guestsCount: 2,
            status: 'completed' as const,
            notes: 'Stale booking',
            organizationId: 'org-001',
            venueId: 'venue-001',
            eventId: 'test-event-123',
            guestId: 'guest-001',
            deposit: 0,
            depositCurrency: 'USD',
            createdAt: '2026-05-01',
            updatedAt: '2026-05-01',
            createdBy: 'user-001',
        };

        mockUseReservationsByEvent.mockReturnValue({
            data: [staleReservation],
            isLoading: false,
            isError: false,
        });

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

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        expect(MockReservationFormDialog).toHaveBeenCalledTimes(1);
        expect(MockReservationFormDialog.mock.calls[0][0].existingReservation).toMatchObject({
            id: 'res-stale',
            status: 'completed',
        });
    });

    // ── Reserved table opens ReservationDetailModal ──

    test('opens ReservationDetailModal when reserved table is clicked', async () => {
        mockReservationDetailModalEnabled.current = true;

        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-pending', 'pending')],
            isLoading: false,
            isError: false,
        });

        // Populated lookups — exercises the guest/table map builders and the
        // table label lookup inside handleTableClick
        mockUseGuestsByOrganization.mockReturnValue({
            data: [{
                id: 'guest-001',
                organizationId: 'org-001',
                firstName: 'John',
                lastName: 'Doe',
                phone: '+1000',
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

        mockFloorMapReady();

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        const openProps = MockReservationDetailModal.mock.calls.find((call) => call[0].open === true)?.[0];

        expect(openProps).toBeDefined();
        expect(openProps).toMatchObject({
            open: true,
            hideFloorPlanAction: true,
        });
        expect(openProps.reservation.id).toBe('res-pending');
        expect(openProps.reservation.guestName).toBe('John Doe');
        expect(openProps.reservation.tableLabel).toBe('T-01');
        expect(screen.queryByText('New Reservation')).not.toBeInTheDocument();
        expect(screen.queryByText('Edit Reservation')).not.toBeInTheDocument();
    });

    test('opens ReservationDetailModal for confirmed reservation (derived reserved)', async () => {
        mockReservationDetailModalEnabled.current = true;

        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-confirmed', 'confirmed')],
            isLoading: false,
            isError: false,
        });

        mockFloorMapReady();

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        const openProps = MockReservationDetailModal.mock.calls.find((call) => call[0].open === true)?.[0];

        expect(openProps).toBeDefined();
        expect(openProps.reservation.id).toBe('res-confirmed');
        expect(openProps.hideFloorPlanAction).toBe(true);
        expect(MockReservationFormDialog).not.toHaveBeenCalled();
    });

    test('free table click opens create form dialog, not detail modal', async () => {
        mockReservationDetailModalEnabled.current = true;
        mockReservationFormDialogEnabled.current = true;

        mockFloorMapReady();

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        expect(MockReservationFormDialog).toHaveBeenCalledTimes(1);
        expect(MockReservationFormDialog.mock.calls[0][0].existingReservation).toBeUndefined();
        expect(MockReservationDetailModal.mock.calls.some((call) => call[0].open === true)).toBe(false);
    });

    test('occupied table click opens edit form dialog, not detail modal', async () => {
        mockReservationDetailModalEnabled.current = true;
        mockReservationFormDialogEnabled.current = true;

        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-arrived', 'arrived')],
            isLoading: false,
            isError: false,
        });

        mockFloorMapReady();

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        expect(MockReservationFormDialog).toHaveBeenCalledTimes(1);
        expect(MockReservationFormDialog.mock.calls[0][0].existingReservation).toMatchObject({
            id: 'res-arrived',
            status: 'arrived',
        });
        expect(MockReservationDetailModal.mock.calls.some((call) => call[0].open === true)).toBe(false);
    });

    test('occupied (checked_in) table click opens edit form dialog, not detail modal', async () => {
        mockReservationDetailModalEnabled.current = true;
        mockReservationFormDialogEnabled.current = true;

        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-checked-in', 'checked_in')],
            isLoading: false,
            isError: false,
        });

        mockFloorMapReady();

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        expect(MockReservationFormDialog).toHaveBeenCalledTimes(1);
        expect(MockReservationFormDialog.mock.calls[0][0].existingReservation).toMatchObject({
            id: 'res-checked-in',
            status: 'checked_in',
        });
        expect(MockReservationDetailModal.mock.calls.some((call) => call[0].open === true)).toBe(false);
    });

    // ── Mutual exclusion between detail modal and form dialog ──

    test('clicking a free table after a reserved table closes the detail modal and opens the form dialog', async () => {
        mockReservationDetailModalEnabled.current = true;
        mockReservationFormDialogEnabled.current = true;

        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-pending', 'pending', 'table-001')],
            isLoading: false,
            isError: false,
        });

        mockFloorMapReady();

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        expect(MockReservationDetailModal.mock.calls.some((call) => call[0].open === true)).toBe(true);

        await waitFor(() => {
            callArg.onTableClick('table-002');
        });

        // Form dialog open in create mode (no reservation on table-002)
        expect(MockReservationFormDialog.mock.calls.at(-1)?.[0]).toMatchObject({open: true});
        expect(MockReservationFormDialog.mock.calls.at(-1)?.[0].existingReservation).toBeUndefined();
        // Detail modal closed
        expect(MockReservationDetailModal.mock.calls.at(-1)?.[0].open).toBe(false);
    });

    test('clicking a reserved table after a free table closes the form dialog and opens the detail modal', async () => {
        mockReservationDetailModalEnabled.current = true;
        mockReservationFormDialogEnabled.current = true;

        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-pending', 'pending', 'table-001')],
            isLoading: false,
            isError: false,
        });

        mockFloorMapReady();

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        // Free table first — form dialog opens in create mode
        await waitFor(() => {
            callArg.onTableClick('table-002');
        });

        expect(MockReservationFormDialog).toHaveBeenCalledTimes(1);
        expect(MockReservationFormDialog.mock.calls.at(-1)?.[0]).toMatchObject({open: true});

        // Reserved table second — detail modal opens, form dialog closes
        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        const openProps = MockReservationDetailModal.mock.calls.find((call) => call[0].open === true)?.[0];

        expect(openProps).toBeDefined();
        expect(openProps.reservation.id).toBe('res-pending');
        expect(openProps.hideFloorPlanAction).toBe(true);

        // Form dialog was rendered only for the free-table click (open: true)
        // and is unmounted after the reserved click — no further renders
        expect(MockReservationFormDialog.mock.calls).toHaveLength(1);
        expect(MockReservationFormDialog.mock.calls[0][0]).toMatchObject({open: true});
    });

    // ── Display data degradation ──

    test('detail modal degrades guest display to Unknown when guests are empty', async () => {
        mockReservationDetailModalEnabled.current = true;

        // beforeEach already returns empty guests — no override needed
        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-pending', 'pending')],
            isLoading: false,
            isError: false,
        });

        mockFloorMapReady();

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        const openProps = MockReservationDetailModal.mock.calls.find((call) => call[0].open === true)?.[0];

        expect(openProps).toBeDefined();
        expect(openProps.reservation.guestName).toBe('Unknown');
        expect(openProps.reservation.guestPhone).toBe('—');
        expect(openProps.reservation.guestEmail).toBe('—');
    });

    // ── Waiting reservation with tableId ──

    test('opens ReservationDetailModal for waiting reservation with tableId (derived reserved)', async () => {
        mockReservationDetailModalEnabled.current = true;

        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-waiting', 'waiting')],
            isLoading: false,
            isError: false,
        });

        mockFloorMapReady();

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        const openProps = MockReservationDetailModal.mock.calls.find((call) => call[0].open === true)?.[0];

        expect(openProps).toBeDefined();
        expect(openProps.reservation.id).toBe('res-waiting');
        expect(openProps.hideFloorPlanAction).toBe(true);
    });

    test('check-in from detail modal calls mutate with checked_in and closes modal on success', async () => {
        mockReservationDetailModalEnabled.current = true;

        // Simulate a successful write: mutate invokes its onSuccess callback
        mockUpdateReservationMutate.mockImplementation((_payload, options) => {
            options?.onSuccess?.();
        });

        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-pending', 'pending')],
            isLoading: false,
            isError: false,
        });

        mockFloorMapReady();

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        const openProps = MockReservationDetailModal.mock.calls.find((call) => call[0].open === true)?.[0];

        expect(openProps).toBeDefined();

        act(() => {
            openProps.onCheckIn('res-pending');
        });

        expect(mockUpdateReservationMutate).toHaveBeenCalledWith(
            {
                reservationId: 'res-pending',
                data: {status: 'checked_in'},
            },
            expect.objectContaining({onSuccess: expect.any(Function)})
        );
        expect(MockReservationDetailModal.mock.calls.at(-1)?.[0].open).toBe(false);
    });

    test('failed check-in keeps detail modal open', async () => {
        mockReservationDetailModalEnabled.current = true;

        // Default mock does NOT invoke onSuccess — simulates a failed write
        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-pending', 'pending')],
            isLoading: false,
            isError: false,
        });

        mockFloorMapReady();

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        const openProps = MockReservationDetailModal.mock.calls.find((call) => call[0].open === true)?.[0];

        expect(openProps).toBeDefined();

        act(() => {
            openProps.onCheckIn('res-pending');
        });

        expect(mockUpdateReservationMutate).toHaveBeenCalledTimes(1);

        // Modal stays open — no onSuccess means no state change, so the last
        // recorded props are still the open=true render
        expect(MockReservationDetailModal.mock.calls.at(-1)?.[0].open).toBe(true);
    });

    test('closing detail modal without check-in does not mutate', async () => {
        mockReservationDetailModalEnabled.current = true;

        mockUseReservationsByEvent.mockReturnValue({
            data: [makeReservation('res-pending', 'pending')],
            isLoading: false,
            isError: false,
        });

        mockFloorMapReady();

        renderPage();

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        const openProps = MockReservationDetailModal.mock.calls.find((call) => call[0].open === true)?.[0];

        expect(openProps).toBeDefined();

        act(() => {
            openProps.onClose();
        });

        expect(MockReservationDetailModal.mock.calls.at(-1)?.[0].open).toBe(false);
        expect(mockUpdateReservationMutate).not.toHaveBeenCalled();

        // Check In after close (no selected reservation) is a no-op guard
        act(() => {
            MockReservationDetailModal.mock.calls.at(-1)?.[0].onCheckIn('res-pending');
        });

        expect(mockUpdateReservationMutate).not.toHaveBeenCalled();
    });
});
