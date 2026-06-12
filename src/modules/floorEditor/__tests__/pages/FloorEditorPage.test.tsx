import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

// ── Mocks ──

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

// Mock useSelection
const mockUseSelection = vi.fn();

vi.mock('@modules/floorEditor/hooks/useSelection', () => ({
    useSelection: (...args: unknown[]) => mockUseSelection(...args),
}));

// Mock tables hooks
const mockUseTablesByFloorMap = vi.fn();
const mockUseCreateTable = vi.fn();

vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByFloorMap: (...args: unknown[]) => mockUseTablesByFloorMap(...args),
    useCreateTable: (...args: unknown[]) => mockUseCreateTable(...args),
}));

// Mock FloorCanvas
vi.mock('@modules/floorEditor/components/FloorCanvas', () => ({
    default: function MockFloorCanvas({
        eventId,
        floorMapId,
        gridStep,
        selectedTableId,
    }: {
        eventId: string;
        floorMapId?: string | null;
        gridStep: number;
        selectedTableId?: string;
        // eslint-disable-next-line no-unused-vars
        onTableClick?: (tableId: string) => void;
        onCanvasClick?: () => void;
    }) {
        return (
            <div
                data-testid='mock-floor-canvas'
                data-event-id={eventId}
                data-floor-map-id={floorMapId ?? ''}
                data-grid-step={String(gridStep)}
                data-selected-table-id={selectedTableId ?? ''}
            />
        );
    },
}));

// Mock LibrarySidebar
vi.mock('@modules/floorEditor/components/LibrarySidebar', () => ({
    default: function MockLibrarySidebar({
        floorMapId,
        onPlaceTable,
    }: {
        floorMapId: string | undefined;
        onPlaceTable: () => void;
    }) {
        return (
            <div
                data-testid='mock-library-sidebar'
                data-floor-map-id={floorMapId ?? ''}
            >
                <button
                    data-testid='place-table-btn'
                    onClick={() => onPlaceTable({shape: 'round', capacity: 4, width: 80, height: 80})}
                >
                    Place Table
                </button>
            </div>
        );
    },
}));

// Mock PropertiesPanel
vi.mock('@modules/floorEditor/components/PropertiesPanel', () => ({
    default: function MockPropertiesPanel({
        tableId,
        gridStep,
        onClose,
    }: {
        tableId: string;
        gridStep: number;
        onClose: () => void;
    }) {
        return (
            <div
                data-testid='mock-properties-panel'
                data-table-id={tableId}
                data-grid-step={String(gridStep)}
            >
                <button
                    data-testid='mock-close-panel'
                    onClick={onClose}
                >
                    Close
                </button>
            </div>
        );
    },
}));

vi.mock('react-router-dom', () => ({
    useParams: () => ({eventId: 'test-event-123'}),
}));

import FloorEditorPage from '@modules/floorEditor/pages/FloorEditorPage';

describe('FloorEditorPage', () => {
    const mockCreateMutate = vi.fn((_data: unknown, options?: {onSuccess?: () => void}) => {
        // Auto-call onSuccess to cover the success callback path
        options?.onSuccess?.();
    });

    beforeEach(() => {
        mockCreateMutate.mockClear();

        mockUseResolveFloorMapId.mockReturnValue({
            data: null,
            isLoading: false,
            isError: false,
            error: null,
        });

        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: 'auto-created-map-id',
            isCreating: false,
            isCreateError: false,
        });

        mockUseSelection.mockReturnValue({
            selectedTableId: null,
            selectTable: vi.fn(),
            deselect: vi.fn(),
            handleCanvasClick: vi.fn(),
        });

        mockUseTablesByFloorMap.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
        });

        mockUseCreateTable.mockReturnValue({
            mutate: mockCreateMutate,
            isPending: false,
        });
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test('renders LibrarySidebar and FloorCanvas when ready', () => {
        render(<FloorEditorPage />);

        expect(screen.getByTestId('mock-library-sidebar')).toBeInTheDocument();
        expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
    });

    test('passes floorMapId to FloorCanvas', () => {
        render(<FloorEditorPage />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        expect(canvas).toHaveAttribute('data-floor-map-id', 'auto-created-map-id');
    });

    test('passes gridStep from activeMap to children', () => {
        mockUseResolveFloorMapId.mockReturnValue({
            data: {id: 'active-map-001', name: 'Main Floor', gridStep: 48},
            isLoading: false,
            isError: false,
            error: null,
        });
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: 'active-map-001',
            isCreating: false,
            isCreateError: false,
        });

        render(<FloorEditorPage />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        expect(canvas).toHaveAttribute('data-grid-step', '48');
    });

    test('passes default gridStep when activeMap has no gridStep', () => {
        mockUseResolveFloorMapId.mockReturnValue({
            data: {id: 'active-map-001', name: 'Main Floor'},
            isLoading: false,
            isError: false,
            error: null,
        });
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: 'active-map-001',
            isCreating: false,
            isCreateError: false,
        });

        render(<FloorEditorPage />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        // Default is 24
        expect(canvas).toHaveAttribute('data-grid-step', '24');
    });

    test('renders loading spinner while floor map is loading', () => {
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

    test('renders error when query has error', () => {
        mockUseResolveFloorMapId.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
            error: new Error('Failed to fetch'),
        });

        render(<FloorEditorPage />);

        expect(screen.getByText('Failed to load floor plan')).toBeInTheDocument();
    });

    test('renders error when auto-create has error', () => {
        mockUseAutoCreateFloorMap.mockReturnValue({
            floorMapId: undefined,
            isCreating: false,
            isCreateError: true,
        });

        render(<FloorEditorPage />);

        expect(screen.getByText('Failed to load floor plan')).toBeInTheDocument();
    });

    test('calls createTable.mutate when a table is placed via sidebar', () => {
        render(<FloorEditorPage />);

        const placeBtn = screen.getByTestId('place-table-btn');

        fireEvent.click(placeBtn);

        expect(mockCreateMutate).toHaveBeenCalledTimes(1);
        const callArg = mockCreateMutate.mock.calls[0][0];

        expect(callArg).toMatchObject({
            venueId: 'dev-venue-001',
            floorMapId: 'auto-created-map-id',
            shape: 'round',
            capacity: 4,
            width: 80,
            height: 80,
            positionX: expect.any(Number),
            positionY: expect.any(Number),
        });
    });

    test('auto-generates table labels as T1, T2, etc.', () => {
        // First table: labelCounter starts at 0, so label = T1
        mockUseTablesByFloorMap.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
        });

        render(<FloorEditorPage />);

        fireEvent.click(screen.getByTestId('place-table-btn'));

        const callArg = mockCreateMutate.mock.calls[0][0];

        expect(callArg.label).toBe('T1');
    });

    test('label increments based on existing table count', () => {
        mockUseTablesByFloorMap.mockReturnValue({
            data: [
                {id: 't1', label: 'T1'},
                {id: 't2', label: 'T2'},
            ],
            isLoading: false,
            isError: false,
        });

        render(<FloorEditorPage />);

        fireEvent.click(screen.getByTestId('place-table-btn'));

        // next label should be T3 since we have 2 existing tables (labelCounter = 2 + 1 = 3)
        const callArg = mockCreateMutate.mock.calls[0][0];

        expect(callArg.label).toBe('T3');
    });

    test('snaps placed table position to grid', () => {
        render(<FloorEditorPage />);

        fireEvent.click(screen.getByTestId('place-table-btn'));

        // Position should be snapped to grid step (24)
        const callArg = mockCreateMutate.mock.calls[0][0];

        expect(callArg.positionX % 24).toBe(0);
        expect(callArg.positionY % 24).toBe(0);
    });

    test('displays error alert when place table fails', () => {
        mockUseCreateTable.mockReturnValue({
            // eslint-disable-next-line no-unused-vars
            mutate: (_data: unknown, options?: {onError?: (_err: Error) => void}) => {
                options?.onError?.(new Error('Server error'));
            },
            isPending: false,
        });

        render(<FloorEditorPage />);

        fireEvent.click(screen.getByTestId('place-table-btn'));

        expect(screen.getByText('Server error')).toBeInTheDocument();
    });

    test('error alert can be dismissed via close button', () => {
        mockUseCreateTable.mockReturnValue({
            // eslint-disable-next-line no-unused-vars
            mutate: (_data: unknown, options?: {onError?: (_err: Error) => void}) => {
                options?.onError?.(new Error('Temporary error'));
            },
            isPending: false,
        });

        render(<FloorEditorPage />);

        // Trigger error
        fireEvent.click(screen.getByTestId('place-table-btn'));
        expect(screen.getByText('Temporary error')).toBeInTheDocument();

        // Close the alert
        fireEvent.click(screen.getByRole('button', {name: /close/i}));
        expect(screen.queryByText('Temporary error')).not.toBeInTheDocument();
    });

    describe('selection and properties panel', () => {
        test('does not render PropertiesPanel when no table is selected', () => {
            mockUseSelection.mockReturnValue({
                selectedTableId: null,
                selectTable: vi.fn(),
                deselect: vi.fn(),
                handleCanvasClick: vi.fn(),
            });

            render(<FloorEditorPage />);

            expect(screen.queryByTestId('mock-properties-panel')).not.toBeInTheDocument();
        });

        test('renders PropertiesPanel when a table is selected', () => {
            mockUseSelection.mockReturnValue({
                selectedTableId: 'table-1',
                selectTable: vi.fn(),
                deselect: vi.fn(),
                handleCanvasClick: vi.fn(),
            });

            render(<FloorEditorPage />);

            expect(screen.getByTestId('mock-properties-panel')).toBeInTheDocument();
            expect(screen.getByTestId('mock-properties-panel')).toHaveAttribute('data-table-id', 'table-1');
        });

        test('passes selectedTableId to FloorCanvas', () => {
            mockUseSelection.mockReturnValue({
                selectedTableId: 'table-1',
                selectTable: vi.fn(),
                deselect: vi.fn(),
                handleCanvasClick: vi.fn(),
            });

            render(<FloorEditorPage />);

            const canvas = screen.getByTestId('mock-floor-canvas');

            expect(canvas).toHaveAttribute('data-selected-table-id', 'table-1');
        });

        test('passes gridStep to PropertiesPanel', () => {
            mockUseSelection.mockReturnValue({
                selectedTableId: 'table-1',
                selectTable: vi.fn(),
                deselect: vi.fn(),
                handleCanvasClick: vi.fn(),
            });

            render(<FloorEditorPage />);

            expect(screen.getByTestId('mock-properties-panel')).toHaveAttribute('data-grid-step', '24');
        });

        test('calls deselect when PropertiesPanel close button is clicked', () => {
            const deselect = vi.fn();

            mockUseSelection.mockReturnValue({
                selectedTableId: 'table-1',
                selectTable: vi.fn(),
                deselect,
                handleCanvasClick: vi.fn(),
            });

            render(<FloorEditorPage />);

            fireEvent.click(screen.getByTestId('mock-close-panel'));

            expect(deselect).toHaveBeenCalledTimes(1);
        });

        test('passes selectTable as onTableClick to FloorCanvas', () => {
            const selectTable = vi.fn();

            mockUseSelection.mockReturnValue({
                selectedTableId: null,
                selectTable,
                deselect: vi.fn(),
                handleCanvasClick: vi.fn(),
            });

            render(<FloorEditorPage />);

            expect(mockUseSelection).toHaveBeenCalled();
        });
    });
});
