import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen} from '@testing-library/react';

// Mock the floorMapId resolver hook
const mockUseResolveFloorMapId = vi.fn();

vi.mock('@modules/floorEditor/hooks/useResolveFloorMapId', () => ({
    useResolveFloorMapId: (...args: unknown[]) => mockUseResolveFloorMapId(...args),
}));

// Mock FloorCanvas with floorMapId support
vi.mock('@modules/floorEditor/components/FloorCanvas', () => ({
    default: function MockFloorCanvas({
        eventId,
        floorMapId,
    }: {
        eventId: string;
        floorMapId?: string | null;
    }) {
        return (
            <div
                data-testid='mock-floor-canvas'
                data-event-id={eventId}
                data-floor-map-id={floorMapId ?? ''}
            />
        );
    },
}));

const mockUseParams = vi.fn();

vi.mock('react-router-dom', () => ({
    useParams: () => mockUseParams(),
}));

import FloorEditorPage from '@modules/floorEditor/pages/FloorEditorPage';

describe('FloorEditorPage', () => {
    beforeEach(() => {
        mockUseResolveFloorMapId.mockReturnValue({
            data: null,
            isLoading: false,
            isError: false,
            error: null,
        });
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test('renders FloorCanvas when eventId is present and data loaded', () => {
        mockUseParams.mockReturnValue({eventId: 'test-event-123'});

        render(<FloorEditorPage />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        expect(canvas).toBeInTheDocument();
        expect(canvas).toHaveAttribute('data-event-id', 'test-event-123');
    });

    test('passes floorMapId from active map to FloorCanvas', () => {
        mockUseParams.mockReturnValue({eventId: 'test-event-123'});
        mockUseResolveFloorMapId.mockReturnValue({
            data: {id: 'active-map-001', name: 'Main Floor'},
            isLoading: false,
            isError: false,
            error: null,
        });

        render(<FloorEditorPage />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        expect(canvas).toHaveAttribute('data-floor-map-id', 'active-map-001');
    });

    test('passes undefined floorMapId when no active map exists', () => {
        mockUseParams.mockReturnValue({eventId: 'test-event-123'});
        mockUseResolveFloorMapId.mockReturnValue({
            data: null,
            isLoading: false,
            isError: false,
            error: null,
        });

        render(<FloorEditorPage />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        // floorMapId should be undefined (activeMap is null → activeMap?.id is undefined)
        expect(canvas).toHaveAttribute('data-floor-map-id', '');
    });

    test('calls useResolveFloorMapId with eventId', () => {
        mockUseParams.mockReturnValue({eventId: 'test-event-123'});

        render(<FloorEditorPage />);

        expect(mockUseResolveFloorMapId).toHaveBeenCalledWith('test-event-123');
    });

    test('renders loading spinner when floor map is loading', () => {
        mockUseParams.mockReturnValue({eventId: 'test-event-123'});
        mockUseResolveFloorMapId.mockReturnValue({
            data: null,
            isLoading: true,
            isError: false,
            error: null,
        });

        render(<FloorEditorPage />);

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByTestId('mock-floor-canvas')).not.toBeInTheDocument();
    });

    test('renders error message when floor map loading fails', () => {
        mockUseParams.mockReturnValue({eventId: 'test-event-123'});
        mockUseResolveFloorMapId.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
            error: new Error('Failed to fetch'),
        });

        render(<FloorEditorPage />);

        expect(screen.getByText('Failed to load floor plan')).toBeInTheDocument();
        expect(screen.queryByTestId('mock-floor-canvas')).not.toBeInTheDocument();
    });

    test('renders error message when eventId is undefined', () => {
        mockUseParams.mockReturnValue({eventId: undefined});

        render(<FloorEditorPage />);

        expect(screen.getByText('Event ID is missing')).toBeInTheDocument();
        expect(screen.queryByTestId('mock-floor-canvas')).not.toBeInTheDocument();
    });

    test('renders error message when eventId is empty string', () => {
        mockUseParams.mockReturnValue({eventId: ''});

        render(<FloorEditorPage />);

        expect(screen.getByText('Event ID is missing')).toBeInTheDocument();
    });
});
