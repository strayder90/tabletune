import React from 'react';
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

vi.mock('@/hooks/reservations.hooks', () => ({
    useReservationsByEvent: (...args: unknown[]) => mockUseReservationsByEvent(...args),
    useCreateReservationWithTableAssignment: () => ({mutateAsync: vi.fn().mockResolvedValue('res-001')}),
    useUpdateReservation: () => ({mutateAsync: vi.fn().mockResolvedValue(undefined)}),
    useDeleteReservation: () => ({mutateAsync: vi.fn().mockResolvedValue(undefined)}),
}));

vi.mock('@/hooks/guests.hooks', () => ({
    useFindOrCreateGuest: () => ({mutateAsync: vi.fn().mockResolvedValue('guest-001')}),
    useGuest: () => ({data: null}),
    useUpdateGuest: () => ({mutateAsync: vi.fn(), isPending: false}),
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

vi.mock('react-router-dom', () => ({
    useParams: () => ({eventId: 'test-event-123'}),
    useNavigate: () => mockNavigate,
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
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

describe('EventFloorPage', () => {
    beforeEach(() => {
        MockFloorCanvas.mockClear();
        mockNavigate.mockClear();
        mockToggleDrawer.mockClear();
        MockReservationFormDialog.mockClear();
        mockReservationFormDialogEnabled.current = false;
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
            status: 'confirmed' as const,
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
            status: 'confirmed' as const,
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
            status: 'confirmed',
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
});
