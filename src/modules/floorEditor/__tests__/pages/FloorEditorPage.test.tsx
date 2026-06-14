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

// Mock useCanvasZoom
const mockUseCanvasZoom = vi.fn();

vi.mock('@modules/floorEditor/hooks/useCanvasZoom', () => ({
    useCanvasZoom: (...args: unknown[]) => mockUseCanvasZoom(...args),
}));

// Mock useContainerSize
const mockUseContainerSize = vi.fn();

vi.mock('@modules/floorEditor/hooks/useContainerSize', () => ({
    useContainerSize: (...args: unknown[]) => mockUseContainerSize(...args),
}));

// Mock tables hooks
const mockUseTablesByFloorMap = vi.fn();
const mockUseCreateTable = vi.fn();

vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByFloorMap: (...args: unknown[]) => mockUseTablesByFloorMap(...args),
    useCreateTable: (...args: unknown[]) => mockUseCreateTable(...args),
}));

// Mock floorMaps hooks
const mockUseUpdateFloorMap = vi.fn();

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useUpdateFloorMap: (...args: unknown[]) => mockUseUpdateFloorMap(...args),
}));

// Mock useQueryClient
const mockInvalidateQueries = vi.fn();

vi.mock('@tanstack/react-query', () => ({
    useQueryClient: () => ({
        invalidateQueries: mockInvalidateQueries,
    }),
}));

// Mock FloorCanvas
vi.mock('@modules/floorEditor/components/FloorCanvas', () => ({
    default: function MockFloorCanvas({
        eventId,
        floorMapId,
        gridStep,
        selectedTableId,
        panBoundsConfig,
        showGrid,
        previewMode,
        scale,
    }: {
        eventId: string;
        floorMapId?: string | null;
        gridStep: number;
        selectedTableId?: string;
        showGrid?: boolean;
        previewMode?: boolean;
        // eslint-disable-next-line no-unused-vars
        onTableClick?: (tableId: string) => void;
        onCanvasClick?: () => void;
        onMouseMove?: () => void;
        panBoundsConfig: {roomWidth: number; roomHeight: number; padding: number};
        scale: number;
    }) {
        return (
            <div
                data-testid='mock-floor-canvas'
                data-event-id={eventId}
                data-floor-map-id={floorMapId ?? ''}
                data-grid-step={String(gridStep)}
                data-selected-table-id={selectedTableId ?? ''}
                data-show-grid={String(!!showGrid)}
                data-preview-mode={String(!!previewMode)}
                data-room-width={String(panBoundsConfig?.roomWidth ?? '')}
                data-room-height={String(panBoundsConfig?.roomHeight ?? '')}
                data-padding={String(panBoundsConfig?.padding ?? '')}
                data-scale={String(scale)}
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
        // eslint-disable-next-line no-unused-vars
        onPlaceTable: (params: { shape: string; capacity: number; width: number; height: number }) => void;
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
        tableId?: string;
        gridStep: number;
        onClose: () => void;
    }) {
        return (
            <div
                data-testid='mock-properties-panel'
                data-table-id={tableId ?? ''}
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

// Mock FloorEditorTopBar
vi.mock('@modules/floorEditor/components/FloorEditorTopBar', () => ({
    default: function MockFloorEditorTopBar({
        floorMapId,
        floorName,
        isGridVisible,
        isPreviewMode,
        zoomLevel,
        saveState,
        onGridToggle,
        onPreviewToggle,
        onZoomIn,
        onZoomOut,
        onFitToScreen,
        onSave,
    }: {
        floorMapId: string | undefined;
        floorName: string;
        isGridVisible: boolean;
        isPreviewMode: boolean;
        zoomLevel: number;
        saveState: string;
        onGridToggle: () => void;
        onPreviewToggle: () => void;
        onZoomIn: () => void;
        onZoomOut: () => void;
        onFitToScreen: () => void;
        onSave: () => void;
    }) {
        return (
            <div
                data-testid='mock-topbar'
                data-floor-map-id={floorMapId ?? ''}
                data-floor-name={floorName}
                data-grid-visible={String(isGridVisible)}
                data-preview-mode={String(isPreviewMode)}
                data-zoom-level={String(zoomLevel)}
                data-save-state={saveState}
            >
                <button data-testid='mock-grid-toggle' onClick={onGridToggle}>Grid</button>
                <button data-testid='mock-preview-toggle' onClick={onPreviewToggle}>Preview</button>
                <button data-testid='mock-zoom-in' onClick={onZoomIn}>Zoom In</button>
                <button data-testid='mock-zoom-out' onClick={onZoomOut}>Zoom Out</button>
                <button data-testid='mock-fit-screen' onClick={onFitToScreen}>Fit</button>
                <button data-testid='mock-save' onClick={onSave}>Save</button>
            </div>
        );
    },
}));

// Mock StatusBar
vi.mock('@modules/floorEditor/components/StatusBar', () => ({
    default: function MockStatusBar({
        cursorPosition,
        zoomPercent,
    }: {
        cursorPosition: {x: number; y: number} | null;
        zoomPercent: number;
    }) {
        return (
            <div
                data-testid='mock-statusbar'
                data-has-cursor={String(!!cursorPosition)}
                data-zoom-percent={String(zoomPercent)}
            />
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
        mockInvalidateQueries.mockClear();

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

        mockUseCanvasZoom.mockReturnValue({
            scale: 1,
            position: {x: 0, y: 0},
            zoomIn: vi.fn(),
            zoomOut: vi.fn(),
            fitToScreen: vi.fn(),
            handleWheel: vi.fn(),
            handleDragEnd: vi.fn(),
            handleDragStart: vi.fn(),
            isDragging: false,
            relativeZoom: 0,
        });

        mockUseContainerSize.mockReturnValue({width: 800, height: 600, ref: vi.fn()});

        mockUseTablesByFloorMap.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
        });

        mockUseCreateTable.mockReturnValue({
            mutate: mockCreateMutate,
            isPending: false,
        });

        mockUseUpdateFloorMap.mockReturnValue({
            mutate: vi.fn(),
            isPending: false,
        });
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test('renders top bar, sidebar, canvas, properties panel, and status bar when ready', () => {
        render(<FloorEditorPage />);

        expect(screen.getByTestId('mock-topbar')).toBeInTheDocument();
        expect(screen.getByTestId('mock-library-sidebar')).toBeInTheDocument();
        expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
        expect(screen.getByTestId('mock-properties-panel')).toBeInTheDocument();
        expect(screen.getByTestId('mock-statusbar')).toBeInTheDocument();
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

    test('hides sidebar and properties panel in preview mode', () => {
        render(<FloorEditorPage />);

        // Initially sidebar and panel should be visible
        expect(screen.getByTestId('mock-library-sidebar')).toBeInTheDocument();
        expect(screen.getByTestId('mock-properties-panel')).toBeInTheDocument();

        // Click preview toggle
        fireEvent.click(screen.getByTestId('mock-preview-toggle'));

        // In preview mode, sidebar and panel should be hidden
        expect(screen.queryByTestId('mock-library-sidebar')).not.toBeInTheDocument();
        expect(screen.queryByTestId('mock-properties-panel')).not.toBeInTheDocument();
        // Canvas should still be visible
        expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
    });

    test('passes showGrid to FloorCanvas when grid toggle changes', () => {
        render(<FloorEditorPage />);

        // Initially grid visible
        expect(screen.getByTestId('mock-floor-canvas')).toHaveAttribute('data-show-grid', 'true');

        // Toggle grid
        fireEvent.click(screen.getByTestId('mock-grid-toggle'));

        // Now grid should be hidden
        expect(screen.getByTestId('mock-floor-canvas')).toHaveAttribute('data-show-grid', 'false');
    });

    test('passes preview mode to FloorCanvas', () => {
        render(<FloorEditorPage />);

        // Initially not in preview mode
        expect(screen.getByTestId('mock-floor-canvas')).toHaveAttribute('data-preview-mode', 'false');

        // Toggle preview
        fireEvent.click(screen.getByTestId('mock-preview-toggle'));

        // Now in preview mode
        expect(screen.getByTestId('mock-floor-canvas')).toHaveAttribute('data-preview-mode', 'true');
    });

    test('passes panBoundsConfig to FloorCanvas', () => {
        render(<FloorEditorPage />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        expect(canvas).toHaveAttribute('data-room-width', '900');
        expect(canvas).toHaveAttribute('data-room-height', '1305');
        expect(canvas).toHaveAttribute('data-padding', '50');
    });

    test('passes zoom level from useCanvasZoom to topbar', () => {
        mockUseCanvasZoom.mockReturnValue({
            scale: 0.75,
            position: {x: 100, y: 200},
            zoomIn: vi.fn(),
            zoomOut: vi.fn(),
            fitToScreen: vi.fn(),
            handleWheel: vi.fn(),
            handleDragEnd: vi.fn(),
            handleDragStart: vi.fn(),
            isDragging: false,
            relativeZoom: 0,
        });

        render(<FloorEditorPage />);

        const topbar = screen.getByTestId('mock-topbar');

        expect(topbar).toHaveAttribute('data-zoom-level', '0.75');
    });

    test('zoom in button calls zoomIn from useCanvasZoom', () => {
        const zoomIn = vi.fn();

        mockUseCanvasZoom.mockReturnValue({
            scale: 1,
            position: {x: 0, y: 0},
            zoomIn,
            zoomOut: vi.fn(),
            fitToScreen: vi.fn(),
            handleWheel: vi.fn(),
            handleDragEnd: vi.fn(),
            handleDragStart: vi.fn(),
            isDragging: false,
            relativeZoom: 0,
        });

        render(<FloorEditorPage />);

        fireEvent.click(screen.getByTestId('mock-zoom-in'));

        expect(zoomIn).toHaveBeenCalledTimes(1);
    });

    test('zoom out button calls zoomOut from useCanvasZoom', () => {
        const zoomOut = vi.fn();

        mockUseCanvasZoom.mockReturnValue({
            scale: 1,
            position: {x: 0, y: 0},
            zoomIn: vi.fn(),
            zoomOut,
            fitToScreen: vi.fn(),
            handleWheel: vi.fn(),
            handleDragEnd: vi.fn(),
            handleDragStart: vi.fn(),
            isDragging: false,
            relativeZoom: 0,
        });

        render(<FloorEditorPage />);

        fireEvent.click(screen.getByTestId('mock-zoom-out'));

        expect(zoomOut).toHaveBeenCalledTimes(1);
    });

    test('fit to screen button calls fitToScreen from useCanvasZoom', () => {
        const fitToScreen = vi.fn();

        mockUseCanvasZoom.mockReturnValue({
            scale: 1,
            position: {x: 0, y: 0},
            zoomIn: vi.fn(),
            zoomOut: vi.fn(),
            fitToScreen,
            handleWheel: vi.fn(),
            handleDragEnd: vi.fn(),
            handleDragStart: vi.fn(),
            isDragging: false,
            relativeZoom: 0,
        });

        render(<FloorEditorPage />);

        fireEvent.click(screen.getByTestId('mock-fit-screen'));

        expect(fitToScreen).toHaveBeenCalledTimes(1);
    });

    test('passes scale to FloorCanvas', () => {
        mockUseCanvasZoom.mockReturnValue({
            scale: 0.5,
            position: {x: 50, y: 50},
            zoomIn: vi.fn(),
            zoomOut: vi.fn(),
            fitToScreen: vi.fn(),
            handleWheel: vi.fn(),
            handleDragEnd: vi.fn(),
            handleDragStart: vi.fn(),
            isDragging: false,
            relativeZoom: 0,
        });

        render(<FloorEditorPage />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        expect(canvas).toHaveAttribute('data-scale', '0.5');
    });

    // ── H1: Save handler ──

    test('onSave invalidates queries and updates save state (H1)', async () => {
        render(<FloorEditorPage />);

        const saveBtn = screen.getByTestId('mock-save');

        fireEvent.click(saveBtn);

        // Should show 'saving' state
        const topbar = screen.getByTestId('mock-topbar');

        expect(topbar).toHaveAttribute('data-save-state', 'saving');
        expect(mockInvalidateQueries).toHaveBeenCalledWith({queryKey: ['floorMaps']});

        // Wait for the setTimeout to resolve
        await new Promise((r) => setTimeout(r, 350));

        expect(topbar).toHaveAttribute('data-save-state', 'saved');
    });

    describe('selection and properties panel', () => {
        test('renders PropertiesPanel even when no table is selected (now always visible)', () => {
            mockUseSelection.mockReturnValue({
                selectedTableId: null,
                selectTable: vi.fn(),
                deselect: vi.fn(),
                handleCanvasClick: vi.fn(),
            });

            render(<FloorEditorPage />);

            expect(screen.getByTestId('mock-properties-panel')).toBeInTheDocument();
        });

        test('passes selectedTableId to PropertiesPanel when table is selected', () => {
            mockUseSelection.mockReturnValue({
                selectedTableId: 'table-1',
                selectTable: vi.fn(),
                deselect: vi.fn(),
                handleCanvasClick: vi.fn(),
            });

            render(<FloorEditorPage />);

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
    });
});
