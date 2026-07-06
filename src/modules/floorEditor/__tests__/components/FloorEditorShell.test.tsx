/* eslint-disable no-unused-vars */
import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

// ── Mock child components ──

vi.mock('@modules/floorEditor/components/FloorCanvas', () => ({
    default: function MockFloorCanvas({
        eventId,
        floorMapId,
        gridStep,
        showGrid,
        previewMode,
        scale,
        selectedTableId,
    }: {
        eventId: string;
        floorMapId?: string | null;
        gridStep: number;
        showGrid?: boolean;
        previewMode?: boolean;
        scale: number;
        selectedTableId?: string;
    }) {
        return (
            <div
                data-testid='mock-floor-canvas'
                data-event-id={eventId}
                data-floor-map-id={floorMapId ?? ''}
                data-grid-step={String(gridStep)}
                data-show-grid={String(!!showGrid)}
                data-preview-mode={String(!!previewMode)}
                data-scale={String(scale)}
                data-selected-table-id={selectedTableId ?? ''}
            />
        );
    },
}));

vi.mock('@modules/floorEditor/components/LibrarySidebar', () => ({
    default: function MockLibrarySidebar({
        floorMapId,
        onPlaceTable,
    }: {
        floorMapId: string | undefined;
        onPlaceTable: (arg0: {shape: string; capacity: number; width: number; height: number}) => void;
    }) {
        return (
            <div data-testid='mock-library-sidebar' data-floor-map-id={floorMapId ?? ''}>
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
            <div data-testid='mock-properties-panel' data-table-id={tableId ?? ''} data-grid-step={String(gridStep)}>
                <button data-testid='mock-close-panel' onClick={onClose}>
                    Close
                </button>
            </div>
        );
    },
}));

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
                <button data-testid='mock-grid-toggle' onClick={onGridToggle}>
                    Grid
                </button>
                <button data-testid='mock-preview-toggle' onClick={onPreviewToggle}>
                    Preview
                </button>
                <button data-testid='mock-zoom-in' onClick={onZoomIn}>
                    Zoom In
                </button>
                <button data-testid='mock-zoom-out' onClick={onZoomOut}>
                    Zoom Out
                </button>
                <button data-testid='mock-fit-screen' onClick={onFitToScreen}>
                    Fit
                </button>
                <button data-testid='mock-save' onClick={onSave}>
                    Save
                </button>
            </div>
        );
    },
}));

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

// ── Mock hooks used by FloorEditorShell ──

const mockUseSelection = vi.fn();
const mockUseCanvasZoom = vi.fn();
const mockUseContainerSize = vi.fn();
const mockUseTablesByFloorMap = vi.fn();
const mockUseCreateTable = vi.fn();
const mockUseUpdateFloorMap = vi.fn();
const mockInvalidateQueries = vi.fn();

vi.mock('@modules/floorEditor/hooks/useSelection', () => ({
    useSelection: (...args: unknown[]) => mockUseSelection(...args),
}));

vi.mock('@modules/floorEditor/hooks/useCanvasZoom', () => ({
    useCanvasZoom: (...args: unknown[]) => mockUseCanvasZoom(...args),
}));

vi.mock('@modules/floorEditor/hooks/useContainerSize', () => ({
    useContainerSize: (...args: unknown[]) => mockUseContainerSize(...args),
}));

vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByFloorMap: (...args: unknown[]) => mockUseTablesByFloorMap(...args),
    useCreateTable: (...args: unknown[]) => mockUseCreateTable(...args),
}));

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useUpdateFloorMap: (...args: unknown[]) => mockUseUpdateFloorMap(...args),
}));

vi.mock('@tanstack/react-query', () => ({
    useQueryClient: () => ({
        invalidateQueries: mockInvalidateQueries,
    }),
}));

import FloorEditorShell from '@modules/floorEditor/components/FloorEditorShell';

describe('FloorEditorShell', () => {
    const mockCreateMutate = vi.fn();

    const baseMockMap = {
        id: 'map-1',
        name: 'Main Floor',
        venueId: 'dev-venue-001',
        organizationId: 'dev-venue-001',
        activeMap: true,
        canvasWidth: 1200,
        canvasHeight: 800,
        gridStep: 24,
        backgroundColor: '#444444',
        createdAt: '20.06.2026',
        updatedAt: '20.06.2026',
    };

    beforeEach(() => {
        mockCreateMutate.mockClear();
        mockInvalidateQueries.mockClear();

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
            relativeZoom: 50,
            transformRef: {current: {x: 0, y: 0, scale: 1}},
            commitTransform: vi.fn(),
        });

        mockUseContainerSize.mockReturnValue({
            width: 800,
            height: 600,
            ref: vi.fn(),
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

        mockUseUpdateFloorMap.mockReturnValue({
            mutate: vi.fn(),
            isPending: false,
        });
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    // ── Basic rendering ──

    test('renders all editor components', () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        expect(screen.getByTestId('mock-topbar')).toBeInTheDocument();
        expect(screen.getByTestId('mock-library-sidebar')).toBeInTheDocument();
        expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
        expect(screen.getByTestId('mock-properties-panel')).toBeInTheDocument();
        expect(screen.getByTestId('mock-statusbar')).toBeInTheDocument();
    });

    test('passes floorMapId to FloorCanvas', () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        expect(canvas).toHaveAttribute('data-floor-map-id', 'map-1');
    });

    test('passes eventId to FloorCanvas', () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} eventId='event-456' />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        expect(canvas).toHaveAttribute('data-event-id', 'event-456');
    });

    test('passes empty string as eventId when eventId is not provided', () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        expect(canvas).toHaveAttribute('data-event-id', '');
    });

    test('uses gridStep from activeMap', () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        expect(canvas).toHaveAttribute('data-grid-step', '24');
    });

    test('uses default gridStep when activeMap is null', () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={null} />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        expect(canvas).toHaveAttribute('data-grid-step', '8');
    });

    test('passes floor name to topbar', () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        const topbar = screen.getByTestId('mock-topbar');

        expect(topbar).toHaveAttribute('data-floor-name', 'Main Floor');
    });

    test('passes zoom level to topbar', () => {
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
            relativeZoom: 75,
            transformRef: {current: {x: 0, y: 0, scale: 1}},
            commitTransform: vi.fn(),
        });

        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        const topbar = screen.getByTestId('mock-topbar');

        expect(topbar).toHaveAttribute('data-zoom-level', '0.75');
    });

    // ── Interactive behavior ──

    test('toggles grid visibility on grid toggle', () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        // Initially grid visible
        expect(canvas).toHaveAttribute('data-show-grid', 'true');

        // Toggle grid
        fireEvent.click(screen.getByTestId('mock-grid-toggle'));

        // Grid should now be hidden
        expect(canvas).toHaveAttribute('data-show-grid', 'false');
    });

    test('toggles preview mode on preview toggle', () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        // Initially not in preview mode
        expect(canvas).toHaveAttribute('data-preview-mode', 'false');
        expect(screen.getByTestId('mock-library-sidebar')).toBeInTheDocument();
        expect(screen.getByTestId('mock-properties-panel')).toBeInTheDocument();

        // Toggle preview
        fireEvent.click(screen.getByTestId('mock-preview-toggle'));

        // In preview mode
        expect(canvas).toHaveAttribute('data-preview-mode', 'true');
        expect(screen.queryByTestId('mock-library-sidebar')).not.toBeInTheDocument();
        expect(screen.queryByTestId('mock-properties-panel')).not.toBeInTheDocument();
    });

    test('hides sidebar and properties panel in preview mode', () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        // Initially sidebar and panel visible
        expect(screen.getByTestId('mock-library-sidebar')).toBeInTheDocument();
        expect(screen.getByTestId('mock-properties-panel')).toBeInTheDocument();

        // Toggle preview
        fireEvent.click(screen.getByTestId('mock-preview-toggle'));

        // Sidebar and panel should be hidden
        expect(screen.queryByTestId('mock-library-sidebar')).not.toBeInTheDocument();
        expect(screen.queryByTestId('mock-properties-panel')).not.toBeInTheDocument();
        // Canvas should still be visible
        expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
    });

    test('calls zoomIn from useCanvasZoom when zoom in button clicked', () => {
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
            relativeZoom: 50,
            transformRef: {current: {x: 0, y: 0, scale: 1}},
            commitTransform: vi.fn(),
        });

        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        fireEvent.click(screen.getByTestId('mock-zoom-in'));

        expect(zoomIn).toHaveBeenCalledTimes(1);
    });

    test('calls zoomOut from useCanvasZoom when zoom out button clicked', () => {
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
            relativeZoom: 50,
            transformRef: {current: {x: 0, y: 0, scale: 1}},
            commitTransform: vi.fn(),
        });

        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        fireEvent.click(screen.getByTestId('mock-zoom-out'));

        expect(zoomOut).toHaveBeenCalledTimes(1);
    });

    test('calls fitToScreen from useCanvasZoom when fit button clicked', () => {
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
            relativeZoom: 50,
            transformRef: {current: {x: 0, y: 0, scale: 1}},
            commitTransform: vi.fn(),
        });

        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        fireEvent.click(screen.getByTestId('mock-fit-screen'));

        expect(fitToScreen).toHaveBeenCalledTimes(1);
    });

    // ── Save handler (H1) ──

    test('onSave invalidates queries and updates save state (H1)', async () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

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

    // ── Table placement ──

    test('calls createTable.mutate when a table is placed via sidebar', () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        const placeBtn = screen.getByTestId('place-table-btn');

        fireEvent.click(placeBtn);

        expect(mockCreateMutate).toHaveBeenCalledTimes(1);
        const callArg = mockCreateMutate.mock.calls[0][0];

        expect(callArg).toMatchObject({
            venueId: 'dev-venue-001',
            floorMapId: 'map-1',
            shape: 'round',
            capacity: 4,
            width: 80,
            height: 80,
            positionX: expect.any(Number),
            positionY: expect.any(Number),
        });
    });

    // ── Selection and properties panel ──

    test('renders PropertiesPanel even when no table is selected', () => {
        mockUseSelection.mockReturnValue({
            selectedTableId: null,
            selectTable: vi.fn(),
            deselect: vi.fn(),
            handleCanvasClick: vi.fn(),
        });

        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        expect(screen.getByTestId('mock-properties-panel')).toBeInTheDocument();
    });

    test('passes selectedTableId to PropertiesPanel when table is selected', () => {
        mockUseSelection.mockReturnValue({
            selectedTableId: 'table-1',
            selectTable: vi.fn(),
            deselect: vi.fn(),
            handleCanvasClick: vi.fn(),
        });

        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        expect(screen.getByTestId('mock-properties-panel')).toHaveAttribute('data-table-id', 'table-1');
    });

    test('passes selectedTableId to FloorCanvas', () => {
        mockUseSelection.mockReturnValue({
            selectedTableId: 'table-1',
            selectTable: vi.fn(),
            deselect: vi.fn(),
            handleCanvasClick: vi.fn(),
        });

        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        expect(canvas).toHaveAttribute('data-selected-table-id', 'table-1');
    });

    test('passes gridStep to PropertiesPanel', () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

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

        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        fireEvent.click(screen.getByTestId('mock-close-panel'));

        expect(deselect).toHaveBeenCalledTimes(1);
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
            relativeZoom: 50,
            transformRef: {current: {x: 0, y: 0, scale: 1}},
            commitTransform: vi.fn(),
        });

        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        const canvas = screen.getByTestId('mock-floor-canvas');

        expect(canvas).toHaveAttribute('data-scale', '0.5');
    });
});
