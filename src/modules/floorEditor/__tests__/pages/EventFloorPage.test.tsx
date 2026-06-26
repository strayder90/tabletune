import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen} from '@testing-library/react';

// ── Mocks ──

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

vi.mock('react-router-dom', () => ({
    useParams: () => ({eventId: 'test-event-123'}),
    useNavigate: () => vi.fn(),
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

describe('EventFloorPage', () => {
    beforeEach(() => {
        MockFloorCanvas.mockClear();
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
            backgroundColor: '#333333',
            roomWidth: 1200,
            roomHeight: 800,
        });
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
});
