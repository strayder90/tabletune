import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';

import FloorEditorPage from '@modules/floorEditor/pages/FloorEditorPage';

// ── Mocks ──

// Dynamic mock for useMediaQuery
const mockUseMediaQuery = vi.fn().mockReturnValue(false);

vi.mock('@mui/material', async () => {
    const actual = await vi.importActual<typeof import('@mui/material')>('@mui/material');

    return {
        ...actual,
        useMediaQuery: (...args: unknown[]) => mockUseMediaQuery(...args),
    };
});

// Mock FloorEditorShell
const MockFloorEditorShell = vi.fn();

vi.mock('@modules/floorEditor/components/FloorEditorShell', () => ({
    default: (...args: unknown[]) => MockFloorEditorShell(...args),
}));

// Mock useResolveFloorMapId
const mockUseResolveFloorMapId = vi.fn();

vi.mock('@modules/floorEditor/hooks/useResolveFloorMapId', () => ({
    useResolveFloorMapId: (...args: unknown[]) => mockUseResolveFloorMapId(...args),
}));

// Mock useAutoCreateFloorMap
const mockUseAutoCreateFloorMap = vi.fn();

vi.mock('@modules/floorEditor/hooks/useAutoCreateFloorMap', () => ({
    useAutoCreateFloorMap: (...args: unknown[]) => mockUseAutoCreateFloorMap(...args),
}));

const mockNavigate = vi.fn();

vi.mock('react-router-dom', () => ({
    useNavigate: () => mockNavigate,
    useParams: () => ({eventId: 'test-event-123'}),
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

describe('FloorEditorPage', () => {
    beforeEach(() => {
        MockFloorEditorShell.mockClear();
        MockFloorEditorShell.mockReturnValue(<div data-testid='floor-editor-shell'>FloorEditorShell</div>);

        mockUseMediaQuery.mockReturnValue(false);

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
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    // ── Mobile state ──

    test('shows mobile unavailable screen on mobile viewport', () => {
        mockUseMediaQuery.mockReturnValue(true);
        mockUseResolveFloorMapId.mockReturnValue({
            data: null,
            isLoading: false,
            isError: false,
            error: null,
        });
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: false,
            isCreateError: false,
        });

        render(<FloorEditorPage />);

        expect(screen.getByText('Floor Plan Editor Unavailable')).toBeInTheDocument();
        expect(screen.getByText('Back to Floor Maps')).toBeInTheDocument();
        expect(screen.queryByTestId('floor-editor-shell')).not.toBeInTheDocument();
    });

    // ── Loading states ──

    test('renders loading spinner while floor map is loading', () => {
        mockUseResolveFloorMapId.mockReturnValue({
            data: null,
            isLoading: true,
            isError: false,
            error: null,
        });

        render(<FloorEditorPage />);

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByTestId('floor-editor-shell')).not.toBeInTheDocument();
    });

    test('renders loading spinner while auto-creating floor map', () => {
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: true,
            isCreateError: false,
        });

        render(<FloorEditorPage />);

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('renders loading spinner when floorMapId is undefined', () => {
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: false,
            isCreateError: false,
        });

        render(<FloorEditorPage />);

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    // ── Error states ──

    test('a floor that cannot be read offers another try and a way back', () => {
        const refetch = vi.fn();

        mockUseResolveFloorMapId.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
            error: new Error('Failed to fetch'),
            refetch,
        });

        render(<FloorEditorPage />);

        expect(screen.getByText('Unable to load the floor')).toBeInTheDocument();
        expect(screen.queryByText('Failed to fetch')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
        expect(refetch).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByRole('button', {name: 'Back to Floor Maps'}));
        expect(mockNavigate).toHaveBeenLastCalledWith('/floor-maps');
    });

    test('renders error when auto-create has error', () => {
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: false,
            isCreateError: true,
        });

        render(<FloorEditorPage />);

        expect(screen.getByText('Unable to load the floor')).toBeInTheDocument();
    });

    // ── Data state ──

    test('renders FloorEditorShell when data is ready', () => {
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

        render(<FloorEditorPage />);

        expect(screen.getByTestId('floor-editor-shell')).toBeInTheDocument();
    });

    test('passes correct props to FloorEditorShell', () => {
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

        render(<FloorEditorPage />);

        const callArg = MockFloorEditorShell.mock.calls[0][0];

        expect(callArg).toMatchObject({
            floorMapId: mockMap.id,
            activeMap: mockMap,
            eventId: 'test-event-123',
        });
    });

    test('shows loading spinner when no map exists (auto-create disabled)', () => {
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

        render(<FloorEditorPage />);

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByTestId('floor-editor-shell')).not.toBeInTheDocument();
    });

    test('leaves to the list of floor maps, and opens a floor that was imported', () => {
        mockUseResolveFloorMapId.mockReturnValue({data: mockMap, isLoading: false, isError: false, error: null});
        mockUseAutoCreateFloorMap.mockReturnValue({floorMapId: mockMap.id, isCreating: false, isCreateError: false});
        render(<FloorEditorPage />);
        const {onExit, onImported} = MockFloorEditorShell.mock.calls[0]![0] as {onExit: () => void; onImported: (id: string) => void};

        onExit();
        expect(mockNavigate).toHaveBeenLastCalledWith('/floor-maps');
        onImported('copy');
        expect(mockNavigate).toHaveBeenLastCalledWith('/floor-maps/floors/copy/edit');
    });

    test('leads from the phone screen to the list of floor maps', () => {
        const place = {href: ''};

        mockUseMediaQuery.mockReturnValue(true);
        vi.stubGlobal('location', place);

        try {
            render(<FloorEditorPage />);
            fireEvent.click(screen.getByRole('button', {name: 'Back to Floor Maps'}));
            expect(place.href).toBe('/floor-maps');
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
