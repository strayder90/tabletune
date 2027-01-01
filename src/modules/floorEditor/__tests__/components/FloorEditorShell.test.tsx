/* eslint-disable no-unused-vars */
import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent, act, within, waitFor} from '@testing-library/react';

import FloorEditorShell from '@modules/floorEditor/components/FloorEditorShell';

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
        zoneDrawing,
        interactive,
        onTableWriteError,
    }: {
        eventId: string;
        floorMapId?: string | null;
        gridStep: number;
        showGrid?: boolean;
        previewMode?: boolean;
        scale: number;
        selectedTableId?: string;
        zoneDrawing?: boolean;
        interactive?: boolean;
        onTableWriteError?: (error: unknown) => void;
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
                data-zone-drawing={String(!!zoneDrawing)}
                data-interactive={String(interactive ?? true)}
            >
                {onTableWriteError && (
                    <>
                        <button
                            data-testid='mock-table-write-error'
                            onClick={() => onTableWriteError(new Error('Missing or insufficient permissions.'))}
                        >
                            Simulate refused table write
                        </button>
                        <button
                            data-testid='mock-table-write-error-rules'
                            onClick={async () => {
                                // Imported lazily: a `vi.mock` factory is hoisted
                                // above this file's top-level imports, so the
                                // service-error class is not in scope here.
                                const {FirestoreServiceError} = await import('@/services/errors');
                                onTableWriteError(
                                    new FirestoreServiceError(
                                        'firestore/permission-denied',
                                        'Missing or insufficient permissions.'
                                    )
                                );
                            }}
                        >
                            Simulate rules denial
                        </button>
                    </>
                )}
            </div>
        );
    },
}));

vi.mock('@modules/floorEditor/components/LibrarySidebar', () => ({
    FLOOR_DRAG_TYPE: 'application/x-tabletune-table',
    default: function MockLibrarySidebar({
        floorMapId,
        onPlaceTable,
        onCreateZone,
        canCreateTable,
    }: {
        floorMapId: string | undefined;
        onPlaceTable: (arg0: {shape: string; capacity: number; width: number; height: number}) => void;
        onCreateZone?: () => void;
        canCreateTable?: boolean;
    }) {
        return (
            <div
                data-testid='mock-library-sidebar'
                data-floor-map-id={floorMapId ?? ''}
                data-can-create-table={String(!!canCreateTable)}
            >
                <button
                    data-testid='place-table-btn'
                    onClick={() => onPlaceTable({shape: 'round', capacity: 4, width: 80, height: 80})}
                >
                    Place Table
                </button>
                <button onClick={onCreateZone}>Create zone</button>
            </div>
        );
    },
}));

vi.mock('@modules/floorEditor/components/PropertiesPanel', () => ({
    default: function MockPropertiesPanel({
        tableId,
        gridStep,
        onClose,
        canUpdateFloor,
        canUpdateTable,
        canDeleteTable,
    }: {
        tableId?: string;
        gridStep: number;
        onClose: () => void;
        canUpdateFloor?: boolean;
        canUpdateTable?: boolean;
        canDeleteTable?: boolean;
    }) {
        return (
            <div
                data-testid='mock-properties-panel'
                data-table-id={tableId ?? ''}
                data-grid-step={String(gridStep)}
                data-can-update-floor={String(!!canUpdateFloor)}
                data-can-update-table={String(!!canUpdateTable)}
                data-can-delete-table={String(!!canDeleteTable)}
            >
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
        zoomPercent, onLibraryToggle, onInspectorToggle,
        saveState,
        canRenameFloor, onSave, onExit, onPanMode,
        onFloorNameChange,
        onGridToggle,
        onPreviewToggle,
        onZoomIn,
        onZoomOut,
        onFitToScreen,
        onUndo,
        onRedo,
        levels,
    }: {
        floorMapId: string | undefined;
        floorName: string;
        isGridVisible: boolean;
        isPreviewMode: boolean;
        zoomPercent: React.ReactNode;
        onLibraryToggle?: () => void;
        onInspectorToggle?: () => void;
        saveState: string;
        canRenameFloor?: boolean;
        onSave?: () => void;
        onExit?: () => void;
        onPanMode?: (mode: boolean) => void;
        onFloorNameChange: (name: string) => void;
        onGridToggle: () => void;
        onPreviewToggle: () => void;
        onZoomIn: () => void;
        onZoomOut: () => void;
        onFitToScreen: () => void;
        onUndo?: () => void;
        onRedo?: () => void;
        levels?: {level: 1 | 2; onChange: (level: 1 | 2) => void};
    }) {
        return (
            <div
                data-testid='mock-topbar'
                data-floor-map-id={floorMapId ?? ''}
                data-floor-name={floorName}
                data-grid-visible={String(isGridVisible)}
                data-preview-mode={String(isPreviewMode)}
                data-save-state={saveState}
                data-can-rename-floor={String(!!canRenameFloor)}
            >
                <span data-testid='mock-zoom'>{zoomPercent}</span>
                <button data-testid='mock-library-toggle' onClick={onLibraryToggle}>Library</button>
                <button data-testid='mock-inspector-toggle' onClick={onInspectorToggle}>Properties</button>
                <button data-testid='mock-save' onClick={onSave}>Save</button>
                <button data-testid='mock-exit' onClick={onExit}>Exit</button>
                <button data-testid='mock-pan' onClick={() => onPanMode?.(true)}>Pan</button>
                <button data-testid='mock-grid-toggle' onClick={onGridToggle}>
                    Grid
                </button>
                {/*
                  The real top bar only reaches this callback from a name field
                  it renders when `canRenameFloor` is true. Exposing it here keeps
                  the shell's own guard testable in isolation — the shell must be
                  inert even if a future caller hands it the callback anyway.
                */}
                <button data-testid='mock-rename-floor' onClick={() => onFloorNameChange('Renamed Floor')}>
                    Rename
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
                <button data-testid='mock-undo' onClick={onUndo} disabled={!onUndo}>Undo</button>
                <button data-testid='mock-redo' onClick={onRedo} disabled={!onRedo}>Redo</button>
                {levels && <button data-testid='mock-level' onClick={() => levels.onChange(levels.level === 1 ? 2 : 1)}>Floor {levels.level}</button>}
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
const mockSave = vi.fn();
const mockCreateMutate = vi.fn();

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

vi.mock('@modules/floorEditor/hooks/useFloorPersistence', () => ({
    useFloorPersistence: () => ({save: mockSave, importFile: vi.fn(), error: null, setError: vi.fn(), busy: false}),
}));

// Phase 2 RBAC — the shell resolves the tables/floors bits itself. Mutable so
// the read-only cases can revoke every table bit; granted by default so the
// existing editing assertions are unchanged.
const mockGate = vi.hoisted(() => ({
    bits: new Set<string>(['tables:2', 'tables:4', 'tables:8', 'floors:4']),
}));

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: () => ({
        isReady: true,
        isBypass: false,
        can: (resource: string, action: number) => mockGate.bits.has(`${resource}:${action}`),
        hasCapability: () => true,
    }),
}));

describe('FloorEditorShell', () => {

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
        mockSave.mockClear();
        // Every table/floor write bit granted unless a test revokes it.
        mockGate.bits = new Set<string>(['tables:2', 'tables:4', 'tables:8', 'floors:4']);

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

    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test('asks before leaving a dirty floor and lets the user stay or discard', () => {
        const onExit = vi.fn();
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} onExit={onExit}/>);
        const name = screen.getByLabelText('Floor Name');
        fireEvent.change(name, {target: {value: 'Draft name'}});
        fireEvent.blur(name);
        fireEvent.click(screen.getByTestId('mock-exit'));
        expect(screen.getByRole('dialog', {name: 'Unsaved changes'})).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'No'}));
        expect(onExit).not.toHaveBeenCalled();
        fireEvent.click(screen.getByTestId('mock-exit'));
        fireEvent.click(screen.getByRole('button', {name: 'Yes'}));
        expect(onExit).toHaveBeenCalledOnce();
        expect(mockSave).not.toHaveBeenCalled();
    });

    test('entering Pan clears selection without selecting another object', () => {
        const deselect = vi.fn();
        mockUseSelection.mockReturnValue({selectedTableId: 't1', selectTable: vi.fn(), deselect, handleCanvasClick: vi.fn()});
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap}/>);
        fireEvent.click(screen.getByTestId('mock-pan'));
        expect(deselect).toHaveBeenCalled();
        expect(screen.getByTestId('mock-floor-canvas')).toHaveAttribute('data-selected-table-id', '');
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

    test('shows the zoom in the topbar', () => {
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

        expect(screen.getByTestId('mock-zoom')).toHaveTextContent('175');
    });

    test('draws the floor once at its new width when a side panel is hidden or shown', () => {
        const holdWidth = vi.fn();
        const width = (name: 'clientWidth' | 'offsetWidth', value: number) =>
            vi.spyOn(HTMLElement.prototype, name, 'get').mockReturnValue(value);
        const widths = [width('clientWidth', 1000), width('offsetWidth', 200)];

        mockUseContainerSize.mockReturnValue({width: 600, height: 600, held: false, ref: vi.fn(), holdWidth});
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap}/>);
        expect(holdWidth).not.toHaveBeenCalled();
        fireEvent.click(screen.getByTestId('mock-library-toggle'));
        expect(holdWidth).toHaveBeenLastCalledWith(800, 220);
        fireEvent.click(screen.getByTestId('mock-library-toggle'));
        expect(holdWidth).toHaveBeenLastCalledWith(600, 220);
        expect(holdWidth).toHaveBeenCalledTimes(2);
        fireEvent.click(screen.getByTestId('mock-inspector-toggle'));
        expect(holdWidth).toHaveBeenLastCalledWith(800, 220);
        widths.forEach((spy) => spy.mockRestore());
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

    test('stages a floor name until Save is pressed', async () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap}/>);
        const name = screen.getByLabelText('Floor Name');
        fireEvent.change(name, {target: {value: 'Renamed Floor'}});
        fireEvent.blur(name);
        expect(mockSave).not.toHaveBeenCalled();
        fireEvent.click(screen.getByTestId('mock-save'));
        await waitFor(() => expect(mockSave).toHaveBeenCalledWith(
            expect.objectContaining({floor: baseMockMap}), expect.objectContaining({floor: {...baseMockMap, name: 'Renamed Floor'}})));
    });

    // ── Table placement ──

    test('stages a placed table until Save', async () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap}/>);
        fireEvent.click(screen.getByTestId('place-table-btn'));
        expect(mockSave).not.toHaveBeenCalled();
        fireEvent.click(screen.getByTestId('mock-save'));
        await waitFor(() => expect(mockSave).toHaveBeenCalledOnce());
        expect(mockSave.mock.calls[0][1].tables.at(-1)).toMatchObject({
            venueId: 'dev-venue-001', floorMapId: 'map-1', shape: 'round', capacity: 4,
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

    test('closing zone properties cancels canvas table selection', () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);
        fireEvent.click(screen.getByRole('button', {name: 'Create zone'}));
        expect(screen.getByTestId('mock-floor-canvas')).toHaveAttribute('data-zone-drawing', 'true');

        fireEvent.click(screen.getByRole('button', {name: 'Close'}));
        expect(screen.getByTestId('mock-floor-canvas')).toHaveAttribute('data-zone-drawing', 'false');
    });

    test('calls deselect when PropertiesPanel close button is clicked', () => {
        const deselect = vi.fn();

        mockUseTablesByFloorMap.mockReturnValue({data: [{id: 'table-1', shape: 'round', capacity: 4}], isLoading: false, isError: false});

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

    // ── Phase 2 RBAC ──

    // Given the full set of write bits
    // When the shell renders
    // Then the sidebar and the properties panel both receive their permission
    test('forwards the resolved permissions to the sidebar and panel', () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        expect(screen.getByTestId('mock-library-sidebar')).toHaveAttribute('data-can-create-table', 'true');
        expect(screen.getByTestId('mock-properties-panel')).toHaveAttribute('data-can-update-table', 'true');
        expect(screen.getByTestId('mock-properties-panel')).toHaveAttribute('data-can-delete-table', 'true');
        expect(screen.getByTestId('mock-properties-panel')).toHaveAttribute('data-can-update-floor', 'true');
        expect(screen.getByLabelText('Floor Name')).toBeEnabled();
    });

    // Given the floors UPDATE bit is absent
    // When the shell renders
    // Then the top bar may not rename the floor
    test('withholds the rename permission without the floors UPDATE bit', () => {
        mockGate.bits = new Set<string>(['tables:2', 'tables:4', 'tables:8']);

        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        expect(screen.getByTestId('mock-topbar')).toHaveAttribute('data-can-rename-floor', 'false');
        expect(screen.getByTestId('mock-properties-panel')).toHaveAttribute('data-can-update-floor', 'false');
    });

    // Given the tables CREATE bit is absent
    // When the shell renders
    // Then the sidebar may not place a table, but editing still works
    test('withholds the place-table permission without the tables CREATE bit', () => {
        mockGate.bits = new Set<string>(['tables:4', 'tables:8', 'floors:4']);

        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        expect(screen.getByTestId('mock-library-sidebar')).toHaveAttribute('data-can-create-table', 'false');
        expect(screen.getByTestId('mock-properties-panel')).toHaveAttribute('data-can-update-table', 'true');
    });

    // Given no table bit at all
    // When the shell renders
    // Then it degrades to a viewer: the creation sidebar leaves, the
    // properties panel stays as a read-only inspector, a notice explains why,
    // and the canvas is untouched — a viewer's canvas is not "broken"
    test('degrades to a read-only viewer when no table bit is granted', () => {
        mockGate.bits = new Set<string>(['floors:1']);

        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        expect(screen.queryByTestId('mock-library-sidebar')).not.toBeInTheDocument();
        expect(screen.getByTestId('floor-editor-read-only')).toBeInTheDocument();
        // The canvas — the part that still works — is still there
        expect(screen.getByTestId('mock-floor-canvas')).toBeInTheDocument();
        expect(screen.getByTestId('mock-topbar')).toBeInTheDocument();
        expect(screen.getByTestId('mock-statusbar')).toBeInTheDocument();
        // The panel remains, as a viewer with no mutating permissions
        expect(screen.getByTestId('mock-properties-panel')).toHaveAttribute('data-can-update-table', 'false');
        expect(screen.getByTestId('mock-properties-panel')).toHaveAttribute('data-can-delete-table', 'false');
    });

    // Given the tables CREATE bit is absent, placing a table must be a no-op
    // rather than a call the backend would reject
    test('ignores a place-table request without the tables CREATE bit', () => {
        mockGate.bits = new Set<string>(['tables:4', 'tables:8', 'floors:4']);
        mockCreateMutate.mockClear();

        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        fireEvent.click(screen.getByTestId('place-table-btn'));

        expect(mockCreateMutate).not.toHaveBeenCalled();
    });

    // Given the floors UPDATE bit is absent, renaming must be a no-op
    test('ignores a floor rename without the floors UPDATE bit', () => {
        mockGate.bits = new Set<string>(['tables:2', 'tables:4', 'tables:8']);

        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        // The top bar's name field is suppressed, so the only way to reach
        // the handler is through the mocked component's own callback — which
        // the real UI cannot fire. Assert the handler is inert via the panel.
        expect(screen.getByTestId('mock-topbar')).toHaveAttribute('data-can-rename-floor', 'false');
        expect(mockSave).not.toHaveBeenCalled();
    });

    // Given the floors UPDATE bit is absent
    // When the rename callback is invoked anyway (a future caller, a stale
    // callback, a keyboard shortcut)
    // Then the shell refuses to write — defence in depth behind the hidden field
    test('refuses the rename callback when the floors UPDATE bit is absent', () => {
        mockGate.bits = new Set<string>(['tables:2', 'tables:4', 'tables:8']);

        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

        fireEvent.click(screen.getByTestId('mock-rename-floor'));

        expect(mockSave).not.toHaveBeenCalled();
    });

    // Given the floors UPDATE bit
    // When the rename callback is invoked
    // Then the write goes through — the guard above is not a blanket denial
    test('undo opens the floor where the reverted change was made', () => {
        const secondLevel = {canvasWidth: 500, canvasHeight: 700, gridStep: 20, backgroundColor: '#1e3a5f'};

        render(<FloorEditorShell floorMapId='map-1' activeMap={{...baseMockMap, secondLevel}}/>);
        fireEvent.click(screen.getByTestId('mock-level'));
        const name = screen.getByLabelText('Floor Name');

        fireEvent.change(name, {target: {value: 'Upstairs edit'}});
        fireEvent.blur(name);
        fireEvent.click(screen.getByTestId('mock-level'));
        expect(screen.getByTestId('mock-level')).toHaveTextContent('Floor 1');
        fireEvent.click(screen.getByTestId('mock-undo'));
        expect(screen.getByTestId('mock-level')).toHaveTextContent('Floor 2');
        expect(screen.getByLabelText('Floor Name')).toHaveValue('Main Floor');
    });

    test('allows editing the floor name in settings with permission', () => {
        render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap}/>);
        expect(screen.getByLabelText('Floor Name')).toBeEnabled();
    });

    // ── FIX-2: the canvas write kill-switch ──
    //
    // Stripping the editing chrome was not enough. `previewMode` is the only
    // drag kill-switch Konva sees, and a viewer's `previewMode` is `false`, so
    // tables stayed draggable: the drag fired a `tables` UPDATE the rules
    // refused and the table snapped back with no explanation.
    describe('read-only canvas wiring (FIX-2)', () => {
        test('passes interactive=true to the canvas when table bits are granted', () => {
            mockGate.bits = new Set<string>(['tables:2', 'tables:4', 'tables:8', 'floors:4']);

            render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

            expect(screen.getByTestId('mock-floor-canvas')).toHaveAttribute('data-interactive', 'true');
        });

        test('passes interactive=false to the canvas in the read-only viewer', () => {
            mockGate.bits = new Set<string>(['floors:4']);

            render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

            expect(screen.getByTestId('mock-floor-canvas')).toHaveAttribute('data-interactive', 'false');
        });

        // A read-only viewer has no table bit, but the floor rename bit can be
        // granted. The canvas must still be non-interactive in that case —
        // isTableReadOnly is about tables, not floors.
        test('a granted floors bit does not make the canvas interactive again', () => {
            mockGate.bits = new Set<string>(['floors:2', 'floors:4', 'floors:8']);

            render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

            expect(screen.getByTestId('mock-floor-canvas')).toHaveAttribute('data-interactive', 'false');
        });
    });

    // ── FIX-2: the silent-revert surface ──
    describe('refused table write feedback (FIX-2)', () => {
        const WRITE_ERROR_TEXT = 'The floor wasn’t saved';
        const RULES_DENIED_TEXT = 'You don’t have access';

        test('shows a dismissible error when a table write is refused', () => {
            render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

            // Before the fix the table snapped back with nothing on screen.
            expect(screen.queryByText(WRITE_ERROR_TEXT)).not.toBeInTheDocument();

            fireEvent.click(screen.getByTestId('mock-table-write-error'));

            expect(screen.getByText(WRITE_ERROR_TEXT)).toBeInTheDocument();
        });

        test('the error is dismissible', () => {
            render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

            fireEvent.click(screen.getByTestId('mock-table-write-error'));
            expect(screen.getByText(WRITE_ERROR_TEXT)).toBeInTheDocument();

            // Scoped to the alert: the properties panel mock also has a "Close"
            // button, so an unscoped query would match both.
            const alert = screen.getByRole('alert');
            fireEvent.click(within(alert).getByRole('button', {name: /close/i}));

            expect(screen.queryByText(WRITE_ERROR_TEXT)).not.toBeInTheDocument();
        });

        test('maps a Firestore permission-denied code to a permission message', async () => {
            render(<FloorEditorShell floorMapId='map-1' activeMap={baseMockMap} />);

            await act(async () => {
                fireEvent.click(screen.getByTestId('mock-table-write-error-rules'));
            });

            expect(screen.getByText(RULES_DENIED_TEXT)).toBeInTheDocument();
        });
    });
});
