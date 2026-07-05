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
    useCreateReservation: () => ({mutateAsync: vi.fn().mockResolvedValue('res-001')}),
    useUpdateReservation: () => ({mutateAsync: vi.fn().mockResolvedValue(undefined)}),
    useDeleteReservation: () => ({mutateAsync: vi.fn().mockResolvedValue(undefined)}),
}));

vi.mock('@/hooks/guests.hooks', () => ({
    useFindOrCreateGuest: () => ({mutateAsync: vi.fn().mockResolvedValue('guest-001')}),
}));

const mockUseEventFloorMap = vi.fn();

vi.mock('@/hooks/eventFloorMaps.hooks', () => ({
    useEventFloorMap: (...args: unknown[]) => mockUseEventFloorMap(...args),
}));

const mockUseFloorMap = vi.fn();

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useFloorMap: (...args: unknown[]) => mockUseFloorMap(...args),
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

describe('EventFloorPage', () => {
    beforeEach(() => {
        MockFloorCanvas.mockClear();
        mockNavigate.mockClear();
        mockToggleDrawer.mockClear();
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
            data: {organizationId: 'org-001', venueId: 'venue-001'},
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

        render(<EventFloorPage />);

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByTestId('mock-floor-canvas')).not.toBeInTheDocument();
    });

    test('renders loading spinner while auto-creating floor map', () => {
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: true,
            isCreateError: false,
        });

        render(<EventFloorPage />);

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('renders fallback when floorMapId is undefined', () => {
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: false,
            isCreateError: false,
        });

        render(<EventFloorPage />);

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

        render(<EventFloorPage />);

        expect(screen.getByText('Failed to load floor plan')).toBeInTheDocument();
    });

    test('renders error when auto-create has error', () => {
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: false,
            isCreateError: true,
        });

        render(<EventFloorPage />);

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

        render(<EventFloorPage />);

        expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
    });

    test('shows desktop header with Floor Plan title and Dashboard button on desktop', () => {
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

        render(<EventFloorPage />);

        expect(screen.getByTestId('event-floor-header')).toBeInTheDocument();
        expect(screen.getByText('Floor Plan')).toBeInTheDocument();
        expect(screen.getByText('Back to events')).toBeInTheDocument();
    });

    test('Dashboard button navigates to /dashboard', () => {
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

        render(<EventFloorPage />);

        fireEvent.click(screen.getByText('Back to events'));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');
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

        render(<EventFloorPage />);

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
        expect(callArg.updatePanBy).toBeInstanceOf(Function);
        expect(callArg.zoomIn).toBeInstanceOf(Function);
        expect(callArg.setZoom).toBeInstanceOf(Function);
    });

    test('renders MobileBottomNav while loading', () => {
        mockUseResolveFloorMapId.mockReturnValue({
            data: null,
            isLoading: true,
            isError: false,
            error: null,
        });

        render(<EventFloorPage />);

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

        render(<EventFloorPage />);

        expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
        expect(screen.getByText('Overview')).toBeInTheDocument();
        expect(screen.getByText('Events')).toBeInTheDocument();
        expect(screen.getByText('Menu')).toBeInTheDocument();
    });

    test('mobile Overview action navigates to dashboard', () => {
        render(<EventFloorPage />);

        fireEvent.click(getMobileNavButton(/overview/i));

        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    test('mobile Events action navigates to operations events', () => {
        render(<EventFloorPage />);

        fireEvent.click(getMobileNavButton(/events/i));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');
    });

    test('mobile Menu action toggles drawer', () => {
        render(<EventFloorPage />);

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

        render(<EventFloorPage />);

        expect(screen.getByText('No dedicated floors found')).toBeInTheDocument();
        expect(screen.queryByTestId('mock-floor-canvas')).not.toBeInTheDocument();
    });

    test('fallback Go Back button navigates back', () => {
        render(<EventFloorPage />);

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

        render(<EventFloorPage />);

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

        render(<EventFloorPage />);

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

        render(<EventFloorPage />);

        const callArg = MockFloorCanvas.mock.calls[0][0];

        await waitFor(() => {
            callArg.onTableClick('table-001');
        });

        // Dialog should render with edit mode title
        expect(screen.getByText('Edit Reservation')).toBeInTheDocument();
    });
});
