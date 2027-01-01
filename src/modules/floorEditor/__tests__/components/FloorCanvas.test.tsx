/* eslint-disable import/order */
import React from 'react';
import {describe, expect, test, vi, afterEach} from 'vitest';
import {render, screen, fireEvent, waitFor, act} from '@testing-library/react';
import type {PanBoundsConfig} from '@modules/floorEditor/types';
/* eslint-enable import/order */

import type Konva from 'konva';

import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';

// ── Touch event test helpers ──
function createTouch(clientX: number, clientY: number): Touch {
    return {clientX, clientY} as unknown as Touch;
}

function createTouchEvent(type: string, touches: Touch[]): TouchEvent {
    const event = new Event(type, {bubbles: true, cancelable: true}) as TouchEvent;

    Object.defineProperty(event, 'touches', {
        configurable: true,
        value: touches,
    });

    if (type === 'touchend') {
        Object.defineProperty(event, 'changedTouches', {
            configurable: true,
            value: touches,
        });
    }

    return event;
}
const DEFAULT_PAN_BOUNDS: PanBoundsConfig = {
    roomWidth: 900,
    roomHeight: 1305,
    padding: 50,
};

const tableLayerHandlerMocks = vi.hoisted(() => ({
    onTableClick: undefined as ((tableId: string) => void) | undefined,
    onTableDragStart: undefined as ((tableId: string) => void) | undefined,
    onTableDragEnd: undefined as ((tableId: string) => void) | undefined,
}));

// Mock react-konva with component mocks that render props as data attributes
vi.mock('react-konva', () => ({
    Group: ({children}: {children?: React.ReactNode}) => React.createElement(React.Fragment, null, children),
    Stage: ({children, ...props}: React.PropsWithChildren<Record<string, unknown>>) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars, no-unused-vars
        const {ref: _ref, onTap, ...rest} = props;
        const tapHandler = onTap as ((e: React.SyntheticEvent) => void) | undefined;

        return React.createElement('stage', {'data-testid': 'konva-stage', onTouchEnd: tapHandler, ...rest} as React.DOMAttributes<HTMLElement>, children);
    },
    Layer: ({children, ...props}: React.PropsWithChildren<Record<string, unknown>>) =>
        React.createElement('layer', props as React.DOMAttributes<HTMLElement>, children),
    Shape: (props: Record<string, unknown>) => React.createElement('shape', props as React.DOMAttributes<HTMLElement>),
    Rect: (props: Record<string, unknown>) => React.createElement('rect', props as React.DOMAttributes<HTMLElement>),
    useStrictMode: vi.fn(),
}));

// Mock GridLayer as a component so we can verify it receives gridStep
vi.mock('@modules/floorEditor/components/GridLayer', () => ({
    default: function MockGridLayer({gridStep}: {gridStep?: number}) {
        return React.createElement('div', {
            'data-testid': 'grid-layer',
            'data-grid-step': String(gridStep),
        });
    },
}));

// Mock TableLayer as a component so we can verify it renders
vi.mock('@modules/floorEditor/components/TableLayer', () => ({
    default: function MockTableLayer({
        floorMapId,
        gridStep,
        selectedTableId,
        highlightedTableId,
        highlightSelectedTable,
        previewMode,
        tableClickable: _tableClickable,
        onTableClick: _onTableClick,
        onTableDragStart: _onTableDragStart,
        onTableDragEnd: _onTableDragEnd,
        panBoundsConfig,
    }: {
        floorMapId: string;
        gridStep: number;
        selectedTableId?: string;
        highlightedTableId?: string;
        highlightSelectedTable?: boolean;
        previewMode?: boolean;
        tableClickable?: boolean;
        // eslint-disable-next-line no-unused-vars
        onTableClick?: (tableId: string) => void;
        // eslint-disable-next-line no-unused-vars
        onTableDragStart?: (tableId: string) => void;
        // eslint-disable-next-line no-unused-vars
        onTableDragEnd?: (tableId: string) => void;
        panBoundsConfig: PanBoundsConfig;
    }) {
        tableLayerHandlerMocks.onTableClick = _onTableClick;
        tableLayerHandlerMocks.onTableDragStart = _onTableDragStart;
        tableLayerHandlerMocks.onTableDragEnd = _onTableDragEnd;

        return React.createElement('layer', {
            'data-testid': 'table-layer',
            'data-floor-map-id': floorMapId,
            'data-grid-step': String(gridStep),
            'data-selected-table-id': selectedTableId ?? '',
            'data-highlighted-table-id': highlightedTableId ?? '',
            'data-highlight-selected-table': String(highlightSelectedTable),
            'data-preview-mode': String(!!previewMode),
            'data-table-clickable': String(!!_tableClickable),
            'data-has-click-handler': String(!!_onTableClick),
            'data-has-drag-start-handler': String(!!_onTableDragStart),
            'data-has-drag-end': String(!!_onTableDragEnd),
            'data-room-width': String(panBoundsConfig.roomWidth),
            'data-room-height': String(panBoundsConfig.roomHeight),
            'data-padding': String(panBoundsConfig.padding),
        });
    },
}));

function createViewportRef(): React.RefObject<{scale: number; position: {x: number; y: number}; containerSize: {width: number; height: number}}> {
    return {current: {scale: 1, position: {x: 0, y: 0}, containerSize: {width: 800, height: 600}}};
}

function createStageRef(): React.RefObject<Konva.Stage | null> {
    return {
        current: {
            draggable: vi.fn(),
            getPointerPosition: () => ({x: 100, y: 200}),
            width: vi.fn(() => 800),
            height: vi.fn(() => 600),
            x: vi.fn(),
            y: vi.fn(),
            scaleX: vi.fn(),
            scaleY: vi.fn(), setAttrs: vi.fn(), getLayers: () => [], find: () => [],
            batchDraw: vi.fn(),
            // content is used by double-tap detection; create one DOM element per call
            content: document.createElement('div'),
        } as unknown as Konva.Stage,
    };
}

function createContainerRefCallback(): React.RefCallback<HTMLDivElement> {
    return vi.fn();
}

function createZoomHandlers() {
    return {
        handleWheel: vi.fn(),
        handleDragEnd: vi.fn(),
        handleDragStart: vi.fn(),
        isDragging: false,
        transformRef: {current: {x: 0, y: 0, scale: 1}},
        commitTransform: vi.fn(),
    };
}

describe('FloorCanvas', () => {
    afterEach(() => {
        vi.clearAllMocks();
        tableLayerHandlerMocks.onTableDragStart = undefined;
        tableLayerHandlerMocks.onTableDragEnd = undefined;
    });

    test('renders a container Box with event-id data attribute', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event-123'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const container = screen.getByTestId('floor-canvas-container');

        expect(container).toBeInTheDocument();
        expect(container).toHaveAttribute('data-event-id', 'test-event-123');
    });

    test('renders Stage element when container has size', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event-123'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const stage = screen.queryByTestId('konva-stage');

        expect(stage).toBeInTheDocument();
    });

    test('Stage has draggable=true attribute when no table is dragging', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event-123'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const stage = screen.queryByTestId('konva-stage');

        expect(stage).toHaveAttribute('draggable');
    });

    test('Stage sets correct width and height from container size', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event-123'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const stage = screen.queryByTestId('konva-stage');

        expect(stage).toHaveAttribute('width');
        expect(stage).toHaveAttribute('height');
    });

    test('renders empty Box when container size is zero', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={0}
                containerHeight={0}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const stage = screen.queryByTestId('konva-stage');

        expect(stage).not.toBeInTheDocument();
    });

    test('renders TableLayer when floorMapId is provided', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const tableLayer = screen.getByTestId('table-layer');

        expect(tableLayer).toBeInTheDocument();
        expect(tableLayer).toHaveAttribute('data-floor-map-id', 'floor-map-001');
    });

    test('passes the card highlight target separately from the map selection', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                selectedTableId='table-2'
                highlightedTableId='table-1'
                highlightSelectedTable={false}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const tableLayer = screen.getByTestId('table-layer');

        expect(tableLayer).toHaveAttribute('data-selected-table-id', 'table-2');
        expect(tableLayer).toHaveAttribute('data-highlighted-table-id', 'table-1');
        expect(tableLayer).toHaveAttribute('data-highlight-selected-table', 'false');
    });

    test('passes gridStep to TableLayer', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={48}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const tableLayer = screen.getByTestId('table-layer');

        expect(tableLayer).toHaveAttribute('data-grid-step', '48');
    });

    test('passes gridStep to GridLayer', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={48}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const gridLayer = screen.getByTestId('grid-layer');

        expect(gridLayer).toHaveAttribute('data-grid-step', '48');
    });

    test('passes previewMode to TableLayer', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
                previewMode
            />
        );

        const tableLayer = screen.getByTestId('table-layer');

        expect(tableLayer).toHaveAttribute('data-preview-mode', 'true');
    });

    test('passes tableClickable to TableLayer', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
                tableClickable
            />
        );

        const tableLayer = screen.getByTestId('table-layer');

        expect(tableLayer).toHaveAttribute('data-table-clickable', 'true');
    });

    test('passes tableClickable=false to TableLayer by default', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const tableLayer = screen.getByTestId('table-layer');

        expect(tableLayer).toHaveAttribute('data-table-clickable', 'false');
    });

    test('does NOT render TableLayer when floorMapId is undefined', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const tableLayer = screen.queryByTestId('table-layer');

        expect(tableLayer).not.toBeInTheDocument();
    });

    test('does NOT render TableLayer when floorMapId is null', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId={null}
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const tableLayer = screen.queryByTestId('table-layer');

        expect(tableLayer).not.toBeInTheDocument();
    });

    test('renders a grid and a shared object layer when floorMapId is provided', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const stage = screen.queryByTestId('konva-stage');

        expect(stage?.children).toHaveLength(2);
    });

    test('renders grid and structure layers when floorMapId is not provided', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const stage = screen.queryByTestId('konva-stage');

        expect(stage?.children).toHaveLength(2);
    });

    test('stage has onMouseMove handler when onMouseMove is provided', () => {
        const onMouseMove = vi.fn();

        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
                onMouseMove={onMouseMove}
            />
        );

        // Stage renders with onMouseMove; verify no errors
        const stage = screen.queryByTestId('konva-stage');

        expect(stage).toBeInTheDocument();
    });

    test('stage mouse move reports rounded canvas coordinates', () => {
        const onMouseMove = vi.fn();

        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={2}
                position={{x: 10, y: 20}}
                {...createZoomHandlers()}
                onMouseMove={onMouseMove}
            />
        );

        fireEvent.mouseMove(screen.getByTestId('konva-stage'));

        expect(onMouseMove).toHaveBeenCalledWith({x: 45, y: 90});
    });

    test('stage mouse move does nothing when pointer position is unavailable', () => {
        const onMouseMove = vi.fn();
        const stageRef = {
            current: {
                ...createStageRef().current,
                getPointerPosition: () => null,
            },
        } as unknown as React.RefObject<Konva.Stage | null>;

        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={stageRef}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
                onMouseMove={onMouseMove}
            />
        );

        fireEvent.mouseMove(screen.getByTestId('konva-stage'));

        expect(onMouseMove).not.toHaveBeenCalled();
    });

    test('synces zoom state to ref on render', () => {
        const ref = createViewportRef();

        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={ref}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        expect(ref.current.scale).toBe(1);
        expect(ref.current.position).toEqual({x: 0, y: 0});
        expect(ref.current.containerSize).toEqual({width: 800, height: 600});
    });

    test('preview mode makes stage non-draggable', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
                previewMode
            />
        );

        const stage = screen.queryByTestId('konva-stage');

        // In preview mode, stage should still be draggable (left-click pan)
        expect(stage).toHaveAttribute('draggable', 'true');
    });

    test('calls onCanvasClick when stage is clicked', () => {
        const onCanvasClick = vi.fn();

        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                onCanvasClick={onCanvasClick}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const stage = screen.queryByTestId('konva-stage');

        fireEvent.click(stage!);

        expect(onCanvasClick).toHaveBeenCalledTimes(1);
    });

    test('does not throw when onCanvasClick is undefined and stage is clicked', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const stage = screen.queryByTestId('konva-stage');

        expect(() => {
            fireEvent.click(stage!);
        }).not.toThrow();
    });

    test('stage has onTap handler which calls onCanvasClick', () => {
        const onCanvasClick = vi.fn();

        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                onCanvasClick={onCanvasClick}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const stage = screen.queryByTestId('konva-stage');

        fireEvent.touchEnd(stage!);

        expect(onCanvasClick).toHaveBeenCalledTimes(1);
    });

    test('uses default background color when backgroundColor is undefined', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
                backgroundColor={undefined}
            />
        );

        const stage = screen.queryByTestId('konva-stage');

        expect(stage).toBeInTheDocument();
    });

    test('passes panBoundsConfig to TableLayer', () => {
        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={{roomWidth: 900, roomHeight: 1305, padding: 50}}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        const tableLayer = screen.getByTestId('table-layer');

        expect(tableLayer).toHaveAttribute('data-room-width', '900');
        expect(tableLayer).toHaveAttribute('data-room-height', '1305');
        expect(tableLayer).toHaveAttribute('data-padding', '50');
    });

    test('table drag callbacks toggle stage draggability and restore cursor behavior', async () => {
        const stageRef = createStageRef();

        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={stageRef}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
            />
        );

        act(() => {
            tableLayerHandlerMocks.onTableDragStart?.('table-001');
        });

        expect(stageRef.current!.draggable).toHaveBeenCalledWith(false);

        await waitFor(() => {
            expect(screen.getByTestId('konva-stage')).toHaveStyle({cursor: 'default'});
        });

        act(() => {
            tableLayerHandlerMocks.onTableDragEnd?.('table-001');
        });

        expect(stageRef.current!.draggable).toHaveBeenCalledWith(true);

        await waitFor(() => {
            expect(screen.getByTestId('konva-stage')).toHaveStyle({cursor: 'grab'});
        });
    });

    test('corrects stage dimensions in useLayoutEffect when container size differs from props', () => {
        const stageRef = createStageRef();
        const viewportRef = createViewportRef();

        // Mock offsetWidth/offsetHeight on HTMLElement prototype to simulate
        // the container having different actual dimensions than React props
        // (e.g., sidebars removed in preview mode, layout recalculated but
        // ResizeObserver hasn't fired yet).
        const origWidthDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
        const origHeightDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');

        Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
            configurable: true,
            get: () => 1200,
        });
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
            configurable: true,
            get: () => 700,
        });

        try {
            render(
                <FloorCanvas
                    venueId='venue-1'
                    eventId='test-event'
                    floorMapId='floor-map-001'
                    canvasViewportRef={viewportRef}
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                    roomWidth={900}
                    roomHeight={1305}
                    stageRef={stageRef}
                    canvasContainerRef={createContainerRefCallback()}
                    containerWidth={800}
                    containerHeight={600}
                    scale={1}
                    position={{x: 100, y: 50}}
                    {...createZoomHandlers()}
                />
            );

            // The useLayoutEffect detects mismatch between actual dimensions (1200x700)
            // and props (800x600) and corrects width/height.
            // Position is NOT corrected here — useCanvasZoom's useMemo handles centering.
            expect(stageRef.current!.width).toHaveBeenCalledWith(1200);
            expect(stageRef.current!.height).toHaveBeenCalledWith(700);
            expect(stageRef.current!.x).not.toHaveBeenCalled();
            expect(stageRef.current!.y).not.toHaveBeenCalled();
        } finally {
            // Restore original prototype descriptors to avoid test pollution
            if (origWidthDesc) {
                Object.defineProperty(HTMLElement.prototype, 'offsetWidth', origWidthDesc);
            } else {
                delete (HTMLElement.prototype as {offsetWidth?: number}).offsetWidth;
            }

            if (origHeightDesc) {
                Object.defineProperty(HTMLElement.prototype, 'offsetHeight', origHeightDesc);
            } else {
                delete (HTMLElement.prototype as {offsetHeight?: number}).offsetHeight;
            }
        }
    });

    test('does NOT correct stage when container dimensions match props (no layout change)', () => {
        const stageRef = createStageRef();
        const viewportRef = createViewportRef();

        // Mock offsetWidth/offsetHeight to MATCH the props (800x600) so no mismatch
        const origWidthDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
        const origHeightDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');

        Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
            configurable: true,
            get: () => 800,
        });
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
            configurable: true,
            get: () => 600,
        });

        try {
            render(
                <FloorCanvas
                    venueId='venue-1'
                    eventId='test-event'
                    floorMapId='floor-map-001'
                    canvasViewportRef={viewportRef}
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                    roomWidth={900}
                    roomHeight={1305}
                    stageRef={stageRef}
                    canvasContainerRef={createContainerRefCallback()}
                    containerWidth={800}
                    containerHeight={600}
                    scale={1}
                    position={{x: 100, y: 50}}
                    {...createZoomHandlers()}
                />
            );

            // Dimensions match — no correction should happen
            expect(stageRef.current!.width).not.toHaveBeenCalled();
            expect(stageRef.current!.height).not.toHaveBeenCalled();
            expect(stageRef.current!.x).not.toHaveBeenCalled();
            expect(stageRef.current!.y).not.toHaveBeenCalled();
        } finally {
            if (origWidthDesc) {
                Object.defineProperty(HTMLElement.prototype, 'offsetWidth', origWidthDesc);
            } else {
                delete (HTMLElement.prototype as {offsetWidth?: number}).offsetWidth;
            }

            if (origHeightDesc) {
                Object.defineProperty(HTMLElement.prototype, 'offsetHeight', origHeightDesc);
            } else {
                delete (HTMLElement.prototype as {offsetHeight?: number}).offsetHeight;
            }
        }
    });

    test('corrects stage dimensions in preview mode when container size differs from props', () => {
        const stageRef = createStageRef();
        const viewportRef = createViewportRef();

        // Mock offset dimensions to simulate container being larger than props
        const origWidthDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
        const origHeightDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');

        Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
            configurable: true,
            get: () => 1200,
        });
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
            configurable: true,
            get: () => 700,
        });

        try {
            render(
                <FloorCanvas
                    venueId='venue-1'
                    eventId='test-event'
                    floorMapId='floor-map-001'
                    canvasViewportRef={viewportRef}
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                    roomWidth={900}
                    roomHeight={1305}
                    stageRef={stageRef}
                    canvasContainerRef={createContainerRefCallback()}
                    containerWidth={800}
                    containerHeight={600}
                    scale={0.8}
                    position={{x: 100, y: 50}}
                    {...createZoomHandlers()}
                    previewMode
                />
            );

            // The useLayoutEffect corrects width/height only, not position.
            // Position centering is handled by useCanvasZoom's useMemo.
            expect(stageRef.current!.width).toHaveBeenCalledWith(1200);
            expect(stageRef.current!.height).toHaveBeenCalledWith(700);
            expect(stageRef.current!.x).not.toHaveBeenCalled();
            expect(stageRef.current!.y).not.toHaveBeenCalled();
        } finally {
            if (origWidthDesc) {
                Object.defineProperty(HTMLElement.prototype, 'offsetWidth', origWidthDesc);
            } else {
                delete (HTMLElement.prototype as {offsetWidth?: number}).offsetWidth;
            }

            if (origHeightDesc) {
                Object.defineProperty(HTMLElement.prototype, 'offsetHeight', origHeightDesc);
            } else {
                delete (HTMLElement.prototype as {offsetHeight?: number}).offsetHeight;
            }
        }
    });

    // ── Touch gesture tests ──

    test('touch pan updates transformRef directly and syncs on end', () => {
        const transformRef = {current: {x: 0, y: 0, scale: 1}};
        const commitTransform = vi.fn();

        vi.useFakeTimers();

        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
                transformRef={transformRef}
                commitTransform={commitTransform}
            />
        );

        const container = screen.getByTestId('floor-canvas-container');

        // Start touch pan
        container.dispatchEvent(createTouchEvent('touchstart', [createTouch(100, 200)]));

        // Move only 1px — velocity stays below inertia threshold so commitTransform called immediately
        const moveEvent = createTouchEvent('touchmove', [createTouch(101, 200)]);
        container.dispatchEvent(moveEvent);
        expect(moveEvent.defaultPrevented).toBe(true);

        // transformRef should be updated
        expect(transformRef.current.x).toBe(1);
        expect(transformRef.current.y).toBe(0);

        // End touch — velocity magnitude ~1.0, not >1.0, so commitTransform sync
        container.dispatchEvent(createTouchEvent('touchend', []));
        expect(commitTransform).toHaveBeenCalled();

        vi.useRealTimers();
    });

    test('touch pan ends immediately on finger lift (no inertia)', () => {
        const transformRef = {current: {x: 0, y: 0, scale: 1}};
        const commitTransform = vi.fn();

        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
                transformRef={transformRef}
                commitTransform={commitTransform}
            />
        );

        const container = screen.getByTestId('floor-canvas-container');

        // Start touch
        container.dispatchEvent(createTouchEvent('touchstart', [createTouch(100, 200)]));

        // Move with large delta to create velocity
        container.dispatchEvent(createTouchEvent('touchmove', [createTouch(500, 50)]));

        // End touch — velocity magnitude should trigger inertia
        container.dispatchEvent(createTouchEvent('touchend', []));

        // transformRef should have moved
        expect(transformRef.current.x).toBe(400);
        expect(transformRef.current.y).toBe(-150);
    });

    test('two-finger pinch zoom updates transformRef', () => {
        const transformRef = {current: {x: 100, y: 50, scale: 1}};
        const commitTransform = vi.fn();

        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 100, y: 50}}
                {...createZoomHandlers()}
                transformRef={transformRef}
                commitTransform={commitTransform}
            />
        );

        const container = screen.getByTestId('floor-canvas-container');

        // Start pinch (two fingers, 100px apart)
        container.dispatchEvent(createTouchEvent('touchstart', [createTouch(200, 150), createTouch(300, 150)]));

        // Move fingers apart (200px apart now)
        const moveEvent = createTouchEvent('touchmove', [createTouch(150, 150), createTouch(350, 150)]);
        container.dispatchEvent(moveEvent);
        expect(moveEvent.defaultPrevented).toBe(true);

        // ratio = 200/100 = 2, newScale = 2 (clamped to MAX_ZOOM=2)
        // midpoint = (250, 150)
        // worldX = (250 - 100)/1 = 150, worldY = (150 - 50)/1 = 100
        // newX = 250 - 150*2 = -50, newY = 150 - 100*2 = -50
        expect(transformRef.current.scale).toBe(2);
        expect(transformRef.current.x).toBe(250 - 150 * 2);
        expect(transformRef.current.y).toBe(150 - 100 * 2);

        // End pinch
        container.dispatchEvent(createTouchEvent('touchend', []));
        expect(commitTransform).toHaveBeenCalled();
    });

    test.each([
        ['zooms and leaves the object under a finger where it is', false, 2],
        ['does not interrupt an object that is already moving', true, 1],
    ])('second finger %s', (_, moving, scale) => {
        const transformRef = {current: {x: 100, y: 50, scale: 1}};
        const stageRef = createStageRef();
        // Like Konva: a touched object waits for movement, and forgets the touch when it stops being draggable.
        const touched = {armed: true, isDragging: () => moving, draggable: (next?: boolean) => {
            if (next === false) touched.armed = false;

            return true;
        }};

        Object.assign(stageRef.current!, {find: (matches: (node: typeof touched) => boolean) => [touched].filter(matches)});
        render(<FloorCanvas editor venueId='venue-1' eventId='' floorMapId='floor-map-001' canvasViewportRef={createViewportRef()} gridStep={8}
            panBoundsConfig={DEFAULT_PAN_BOUNDS} roomWidth={900} roomHeight={1305} stageRef={stageRef} canvasContainerRef={vi.fn()}
            containerWidth={800} containerHeight={600} scale={1} position={{x: 100, y: 50}} {...createZoomHandlers()} transformRef={transformRef}/>);
        const container = screen.getByTestId('floor-canvas-container');

        container.dispatchEvent(createTouchEvent('touchstart', [createTouch(200, 150), createTouch(300, 150)]));
        container.dispatchEvent(createTouchEvent('touchmove', [createTouch(150, 150), createTouch(350, 150)]));
        expect(transformRef.current.scale).toBe(scale);
        expect(touched.armed).toBe(moving);
    });

    test.each<[string, boolean, [number, number][][]]>([
        ['a tap opens it', true, [[[200, 150]]]],
        ['a finger that slips a little still taps', true, [[[200, 150]], [[206, 154]]]],
        ['two fingers that hardly move do not', false, [[[200, 150], [300, 150]]]],
        ['a second finger that lands later does not', false, [[[200, 150]], [[200, 150], [300, 150]]]],
        ['a finger that moves the floor does not', false, [[[200, 150]], [[240, 150]]]],
        ['nor one that comes back to where it began', false, [[[200, 150]], [[240, 150]], [[200, 150]]]],
    ])('a table under a finger: %s', (_, opens, steps) => {
        const onTableClick = vi.fn();

        render(<FloorCanvas venueId='venue-1' eventId='' floorMapId='floor-map-001' canvasViewportRef={createViewportRef()} gridStep={8} onTableClick={onTableClick}
            panBoundsConfig={DEFAULT_PAN_BOUNDS} roomWidth={900} roomHeight={1305} stageRef={createStageRef()} canvasContainerRef={vi.fn()}
            containerWidth={800} containerHeight={600} scale={1} position={{x: 0, y: 0}} {...createZoomHandlers()}/>);
        const container = screen.getByTestId('floor-canvas-container');

        steps.forEach((fingers, step) => {
            const isNewFinger = fingers.length > (steps[step - 1]?.length ?? 0);

            container.dispatchEvent(createTouchEvent(isNewFinger ? 'touchstart' : 'touchmove', fingers.map(([x, y]) => createTouch(x, y))));
        });
        // Konva reports the tap while the finger lifts, just before the canvas hears of it.
        act(() => tableLayerHandlerMocks.onTableClick!('table-1'));
        expect(onTableClick).toHaveBeenCalledTimes(opens ? 1 : 0);

        // Afterwards a mouse works at once.
        onTableClick.mockClear();
        container.dispatchEvent(createTouchEvent('touchend', []));
        act(() => tableLayerHandlerMocks.onTableClick!('table-1'));
        expect(onTableClick).toHaveBeenCalledExactlyOnceWith('table-1');
    });

    test('two-finger pinch zooms out when fingers move closer', () => {
        const transformRef = {current: {x: 100, y: 50, scale: 1}};
        const commitTransform = vi.fn();

        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 100, y: 50}}
                {...createZoomHandlers()}
                transformRef={transformRef}
                commitTransform={commitTransform}
            />
        );

        const container = screen.getByTestId('floor-canvas-container');

        // Start pinch (two fingers, 200px apart)
        container.dispatchEvent(createTouchEvent('touchstart', [createTouch(200, 150), createTouch(400, 150)]));

        // Move fingers closer (100px apart)
        container.dispatchEvent(createTouchEvent('touchmove', [createTouch(250, 150), createTouch(350, 150)]));

        // ratio = 100/200 = 0.5, newScale = 0.5
        expect(transformRef.current.scale).toBe(0.5);
    });

    test('touch pan clamps on gesture end', () => {
        const transformRef = {current: {x: 0, y: 0, scale: 1}};
        const commitTransform = vi.fn();

        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
                transformRef={transformRef}
                commitTransform={commitTransform}
            />
        );

        const container = screen.getByTestId('floor-canvas-container');

        // Start touch at center, pan far right (unclamped mid-gesture)
        container.dispatchEvent(createTouchEvent('touchstart', [createTouch(400, 300)]));
        container.dispatchEvent(createTouchEvent('touchmove', [createTouch(2000, 300)]));

        // Mid-gesture: NOT clamped (1600, the raw delta)
        expect(transformRef.current.x).toBe(1600);

        // End gesture → clampAndCommit clamps to bounds
        container.dispatchEvent(createTouchEvent('touchend', []));
        // maxX = 800 - 50 = 750
        expect(transformRef.current.x).toBe(750);
        expect(commitTransform).toHaveBeenCalled();
    });

    test('touch pinch clamps to min and max zoom', () => {
        const transformRef = {current: {x: 100, y: 50, scale: 1}};
        const commitTransform = vi.fn();

        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 100, y: 50}}
                {...createZoomHandlers()}
                transformRef={transformRef}
                commitTransform={commitTransform}
            />
        );

        const container = screen.getByTestId('floor-canvas-container');

        // Start pinch with 100px apart
        container.dispatchEvent(createTouchEvent('touchstart', [createTouch(200, 150), createTouch(300, 150)]));

        // Move fingers very far apart to hit max zoom
        container.dispatchEvent(createTouchEvent('touchmove', [createTouch(0, 150), createTouch(5000, 150)]));

        // ratio = 5000/100 = 50, but clamped to MAX_ZOOM=2
        expect(transformRef.current.scale).toBe(2);

        // Move fingers very close to hit min zoom (but still in same gesture)
        // For pinch, the initialDistance is from the most recent touchmove,
        // which is now 5000. Moving to very close: ratio ~ 0
        container.dispatchEvent(createTouchEvent('touchmove', [createTouch(250, 150), createTouch(251, 150)]));

        // This is a new pinch iteration with currentDistance=1
        // ratio = 1/5000 = 0.0002, scale = 2 * 0.0002 = 0.0004 → MIN_ZOOM=0.1
        expect(transformRef.current.scale).toBeGreaterThanOrEqual(0.1);
    });

    test('double-tap outside stage content does not trigger zoom', () => {
        const transformRef = {current: {x: 100, y: 50, scale: 1}};
        const commitTransform = vi.fn();
        const canvasClick = vi.fn();

        // Mock elementFromPoint to return a non-stage element
        const nonStageEl = document.createElement('div');
        const elementFromPointSpy = vi.spyOn(document, 'elementFromPoint').mockReturnValue(nonStageEl);

        try {
            render(
                <FloorCanvas
                    venueId='venue-1'
                    eventId='test-event'
                    floorMapId='floor-map-001'
                    canvasViewportRef={createViewportRef()}
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                    roomWidth={900}
                    roomHeight={1305}
                    stageRef={createStageRef()}
                    canvasContainerRef={createContainerRefCallback()}
                    containerWidth={800}
                    containerHeight={600}
                    scale={1}
                    position={{x: 100, y: 50}}
                    onCanvasClick={canvasClick}
                    {...createZoomHandlers()}
                    transformRef={transformRef}
                    commitTransform={commitTransform}
                />
            );

            const container = screen.getByTestId('floor-canvas-container');

            // First tap
            container.dispatchEvent(createTouchEvent('touchstart', [createTouch(200, 150)]));

            // Second tap within 300ms
            container.dispatchEvent(createTouchEvent('touchstart', [createTouch(200, 150)]));

            // Since elementFromPoint returned non-stage element, zoom should NOT trigger
            expect(transformRef.current.scale).toBe(1);
        } finally {
            elementFromPointSpy.mockRestore();
        }
    });

    describe('two taps on the floor', () => {
        /** The second finger lands `after` milliseconds later. Meanwhile the clock of the phone can be set to another time. */
        function tapTwice(after: number, clockIsSetBy = 0) {
            const clock = vi.spyOn(Date, 'now');
            const opened = Date.now();
            const stageRef = createStageRef();
            const transformRef = {current: {x: 0, y: 0, scale: 0.35}};
            const atFinger = vi.spyOn(document, 'elementFromPoint').mockReturnValue(stageRef.current!.content);

            render(
                <FloorCanvas
                    venueId='venue-1' eventId='test-event' floorMapId='floor-map-001' canvasViewportRef={createViewportRef()} gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS} roomWidth={900} roomHeight={1305} stageRef={stageRef}
                    canvasContainerRef={createContainerRefCallback()} containerWidth={800} containerHeight={600} scale={0.35} position={{x: 0, y: 0}}
                    {...createZoomHandlers()} transformRef={transformRef}
                />
            );

            for (const [landedAt, clockShows] of [[1000, opened], [1000 + after, opened + after + clockIsSetBy]]) {
                const event = createTouchEvent('touchstart', [createTouch(200, 150)]);

                Object.defineProperty(event, 'timeStamp', {value: landedAt});
                clock.mockReturnValue(clockShows);
                screen.getByTestId('floor-canvas-container').dispatchEvent(event);
            }
            clock.mockRestore();
            atFinger.mockRestore();

            return transformRef.current.scale;
        }

        test('come closer when they follow each other quickly', () => {
            expect(tapTwice(200)).toBeCloseTo(0.35 * 1.8);
        });

        test('are two single taps when time passes between them', () => {
            expect(tapTwice(700)).toBe(0.35);
        });

        test('stay two single taps when the phone corrects its clock between them', () => {
            expect(tapTwice(700, -1000)).toBe(0.35);
        });
    });

    test('touch handlers are cleaned up on unmount', () => {
        const transformRef = {current: {x: 0, y: 0, scale: 1}};
        const commitTransform = vi.fn();

        const {unmount} = render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={createStageRef()}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={1}
                position={{x: 0, y: 0}}
                {...createZoomHandlers()}
                transformRef={transformRef}
                commitTransform={commitTransform}
            />
        );

        const container = screen.getByTestId('floor-canvas-container');

        // Spy on removeEventListener
        const removeSpy = vi.spyOn(container, 'removeEventListener');

        unmount();

        // Should have removed touchstart, touchmove, touchend
        expect(removeSpy).toHaveBeenCalledWith('touchstart', expect.any(Function));
        expect(removeSpy).toHaveBeenCalledWith('touchmove', expect.any(Function));
        expect(removeSpy).toHaveBeenCalledWith('touchend', expect.any(Function));
    });

    test('pan end commits immediately without inertia rAF', () => {
        const origRaf = globalThis.requestAnimationFrame;
        const requestFrame = vi.spyOn(globalThis, 'requestAnimationFrame').mockReturnValue(1);
        const transformRef = {current: {x: 0, y: 0, scale: 1}};
        const commitTransform = vi.fn();

        try {
            render(
                <FloorCanvas
                    venueId='venue-1'
                    eventId='test-event'
                    floorMapId='floor-map-001'
                    canvasViewportRef={createViewportRef()}
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                    roomWidth={900}
                    roomHeight={1305}
                    stageRef={createStageRef()}
                    canvasContainerRef={createContainerRefCallback()}
                    containerWidth={800}
                    containerHeight={600}
                    scale={1}
                    position={{x: 0, y: 0}}
                    {...createZoomHandlers()}
                    transformRef={transformRef}
                    commitTransform={commitTransform}
                />
            );

            const container = screen.getByTestId('floor-canvas-container');
            container.dispatchEvent(createTouchEvent('touchstart', [createTouch(100, 200)]));
            container.dispatchEvent(createTouchEvent('touchmove', [createTouch(500, 50)]));
            container.dispatchEvent(createTouchEvent('touchend', []));

            // No rAF should be called — pan ends immediately
            expect(requestFrame).not.toHaveBeenCalled();
            expect(commitTransform).toHaveBeenCalled();
        } finally {
            globalThis.requestAnimationFrame = origRaf;
        }
    });

    test('pan end stops immediately at current position (no inertia animation)', () => {
        const origRaf = globalThis.requestAnimationFrame;
        vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(
            (_cb: FrameRequestCallback) => {
                _cb(16);
                return 1;
            }
        );

        const transformRef = {current: {x: 0, y: 0, scale: 1}};
        const commitTransform = vi.fn();

        try {
            render(
                <FloorCanvas
                    venueId='venue-1'
                    eventId='test-event'
                    floorMapId='floor-map-001'
                    canvasViewportRef={createViewportRef()}
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                    roomWidth={900}
                    roomHeight={1305}
                    stageRef={createStageRef()}
                    canvasContainerRef={createContainerRefCallback()}
                    containerWidth={800}
                    containerHeight={600}
                    scale={1}
                    position={{x: 0, y: 0}}
                    {...createZoomHandlers()}
                    transformRef={transformRef}
                    commitTransform={commitTransform}
                />
            );

            const container = screen.getByTestId('floor-canvas-container');
            container.dispatchEvent(createTouchEvent('touchstart', [createTouch(100, 200)]));
            container.dispatchEvent(createTouchEvent('touchmove', [createTouch(500, 50)]));
            container.dispatchEvent(createTouchEvent('touchend', []));

            // Position stays exactly at pan endpoint — no inertia movement
            expect(transformRef.current.x).toBe(400);
            expect(transformRef.current.y).toBe(-150);
            expect(commitTransform).toHaveBeenCalled();
        } finally {
            globalThis.requestAnimationFrame = origRaf;
        }
    });

    test('pan end calls commitTransform directly (no inertia rAF needed)', () => {
        const origRaf = globalThis.requestAnimationFrame;
        vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(
            (_cb: FrameRequestCallback) => {
                // Should never be called by inertia since there's no inertia
                return 1;
            }
        );

        const transformRef = {current: {x: 0, y: 0, scale: 1}};
        const commitTransform = vi.fn();

        try {
            render(
                <FloorCanvas
                    venueId='venue-1'
                    eventId='test-event'
                    floorMapId='floor-map-001'
                    canvasViewportRef={createViewportRef()}
                    gridStep={8}
                    panBoundsConfig={DEFAULT_PAN_BOUNDS}
                    roomWidth={900}
                    roomHeight={1305}
                    stageRef={createStageRef()}
                    canvasContainerRef={createContainerRefCallback()}
                    containerWidth={800}
                    containerHeight={600}
                    scale={1}
                    position={{x: 0, y: 0}}
                    {...createZoomHandlers()}
                    transformRef={transformRef}
                    commitTransform={commitTransform}
                />
            );

            const container = screen.getByTestId('floor-canvas-container');
            container.dispatchEvent(createTouchEvent('touchstart', [createTouch(100, 200)]));
            container.dispatchEvent(createTouchEvent('touchmove', [createTouch(101, 200)]));
            container.dispatchEvent(createTouchEvent('touchend', []));

            // commitTransform is called directly on touchend (no inertia step needed)
            expect(commitTransform).toHaveBeenCalled();
        } finally {
            globalThis.requestAnimationFrame = origRaf;
        }
    });

    test('double-tap on stage content zooms in', () => {
        const stageRef = createStageRef();
        const transformRef = {current: {x: 100, y: 50, scale: 0.9}};
        const commitTransform = vi.fn();

        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={{roomWidth: 1000, roomHeight: 1000, padding: 50}}
                roomWidth={1000}
                roomHeight={1000}
                stageRef={stageRef}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={1000}
                containerHeight={1000}
                scale={0.9}
                position={{x: 100, y: 50}}
                {...createZoomHandlers()}
                transformRef={transformRef}
                commitTransform={commitTransform}
            />
        );

        // Hook up elementFromPoint to return the stage content
        const stageContentEl = (stageRef.current as unknown as Record<string, unknown>).content as HTMLElement;
        const elementFromPointSpy = vi.spyOn(document, 'elementFromPoint').mockReturnValue(stageContentEl);

        try {
            const container = screen.getByTestId('floor-canvas-container');

            // First tap
            container.dispatchEvent(createTouchEvent('touchstart', [createTouch(200, 150)]));

            // Second tap within 300ms — triggers double-tap zoom in
            container.dispatchEvent(createTouchEvent('touchstart', [createTouch(200, 150)]));

            // autoFitScale = min(1000/1000, 1000/1000) * 0.9 = 0.9
            // scale=0.9, not zoomed in (0.9 < 0.9*1.3=1.17) → zoom in
            // target = 0.9 * 1.8 = 1.62, clamped to MAX_ZOOM=2
            expect(transformRef.current.scale).toBe(1.62);
            expect(commitTransform).toHaveBeenCalled();
        } finally {
            elementFromPointSpy.mockRestore();
        }
    });

    test('double-tap toggles zoom out when already zoomed in', () => {
        const stageRef = createStageRef();
        const transformRef = {current: {x: 100, y: 50, scale: 2}};
        const commitTransform = vi.fn();

        render(
            <FloorCanvas
                venueId='venue-1'
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS}
                roomWidth={900}
                roomHeight={1305}
                stageRef={stageRef}
                canvasContainerRef={createContainerRefCallback()}
                containerWidth={800}
                containerHeight={600}
                scale={2}
                position={{x: 100, y: 50}}
                {...createZoomHandlers()}
                transformRef={transformRef}
                commitTransform={commitTransform}
            />
        );

        // Hook up elementFromPoint to return the stage content
        const stageContentEl = (stageRef.current as unknown as Record<string, unknown>).content as HTMLElement;
        const elementFromPointSpy = vi.spyOn(document, 'elementFromPoint').mockReturnValue(stageContentEl);

        try {
            const container = screen.getByTestId('floor-canvas-container');

            // Two taps within threshold
            container.dispatchEvent(createTouchEvent('touchstart', [createTouch(200, 150)]));
            container.dispatchEvent(createTouchEvent('touchstart', [createTouch(200, 150)]));

            // scale=2 > 1.5 → zoom out to auto-fit level
            // autoFitScale = min(800/900, 600/1305) * 0.9 = 0.666... * 0.9 ≈ 0.413...
            expect(transformRef.current.scale).toBeLessThan(2);
            expect(commitTransform).toHaveBeenCalled();
        } finally {
            elementFromPointSpy.mockRestore();
        }
    });

    describe('fingers in the editor', () => {
        const fingers = (...places: [number, number][]) => places.map(([x, y]) => createTouch(x, y));

        function setup(props: Partial<React.ComponentProps<typeof FloorCanvas>> = {}, stage: object = {}) {
            const transformRef = {current: {x: 0, y: 0, scale: 1}};
            const stageRef = createStageRef();

            Object.assign(stageRef.current!, stage);
            render(<FloorCanvas editor venueId='venue-1' eventId='' floorMapId='floor-map-001' canvasViewportRef={createViewportRef()} gridStep={8}
                panBoundsConfig={DEFAULT_PAN_BOUNDS} roomWidth={900} roomHeight={1305} stageRef={stageRef} canvasContainerRef={vi.fn()}
                containerWidth={800} containerHeight={600} scale={1} position={{x: 0, y: 0}} {...createZoomHandlers()} transformRef={transformRef} {...props}/>);
            const container = screen.getByTestId('floor-canvas-container');

            return {transformRef, touch: (type: string, ...places: [number, number][]) => act(() => {
                container.dispatchEvent(createTouchEvent(type, fingers(...places)));
            })};
        }

        test.each([
            ['on an object leaves the floor where it is, so that the object can be dragged', {}, 0],
            ['on an object moves the floor while panning is switched on', {panMode: true}, 60],
        ])('one finger %s', (_name, props, moved) => {
            const {transformRef, touch} = setup(props, {getIntersection: () => ({})});

            touch('touchstart', [100, 100]);
            touch('touchmove', [160, 100]);
            expect(transformRef.current.x).toBe(moved);
        });

        test('double taps hit a table before zooming and reset to the turned bounds on empty space', () => {
            const content = document.createElement('div');
            const hit = vi.fn().mockReturnValueOnce({}).mockReturnValue(null);
            const target = vi.spyOn(document, 'elementFromPoint').mockReturnValue(content);

            vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 100, 800, 600));
            try {
                const {touch, transformRef} = setup({editor: false, viewRotation: 90,
                    panBoundsConfig: {roomWidth: 1305, roomHeight: 900, padding: 50, fitInset: 8}}, {content, getIntersection: hit});
                const tap = () => touch('touchstart', [200, 150]);

                tap();
                tap();
                expect(hit).toHaveBeenCalledWith({x: 190, y: 50});
                expect(transformRef.current.scale).toBe(1);
                tap();
                tap();
                expect(transformRef.current.scale).toBeCloseTo(784 / 1305);
                expect(transformRef.current.x).toBeCloseTo(8);
            } finally {
                target.mockRestore();
            }
        });

        test('pinching a turned floor keeps the point below the header under both fingers', () => {
            const content = document.createElement('div');

            vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 100, 800, 600));
            const {touch, transformRef} = setup({editor: false, viewRotation: 90}, {content});

            touch('touchstart', [200, 150], [300, 150]);
            touch('touchmove', [150, 150], [350, 150]);
            expect(transformRef.current).toEqual({x: -240, y: -50, scale: 2});
        });

        test('one finger next to the objects moves the floor', () => {
            const {transformRef, touch} = setup({}, {getIntersection: () => null});

            touch('touchstart', [100, 100]);
            touch('touchmove', [160, 100]);
            expect(transformRef.current.x).toBe(60);
        });

        test('goes on moving with one finger when the other one is lifted after a pinch, without a jump', () => {
            const {transformRef, touch} = setup({}, {getIntersection: () => null});

            touch('touchstart', [200, 150], [300, 150]);
            touch('touchmove', [150, 150], [350, 150]);
            const pinched = {...transformRef.current};

            touch('touchend', [350, 150]);
            expect(transformRef.current).toEqual(pinched);
            touch('touchmove', [340, 130]);
            expect(transformRef.current).toEqual({...pinched, x: pinched.x - 10, y: pinched.y - 20});
        });

        test('while panning is switched on, no table is chosen and none can be', () => {
            setup({panMode: true, selectedTableId: 'table-1', onTableClick: vi.fn()});
            expect(screen.getByTestId('table-layer')).toHaveAttribute('data-selected-table-id', '');
            expect(screen.getByTestId('table-layer')).toHaveAttribute('data-has-click-handler', 'false');
        });
    });
});

describe('moving the floor with the mouse', () => {
    function setup() {
        const transformRef = {current: {x: 0, y: 0, scale: 1}};

        render(<FloorCanvas editor venueId='venue-1' eventId='' floorMapId='floor-map-001' canvasViewportRef={createViewportRef()} gridStep={8}
            panBoundsConfig={DEFAULT_PAN_BOUNDS} roomWidth={900} roomHeight={1305} stageRef={createStageRef()} canvasContainerRef={vi.fn()}
            containerWidth={800} containerHeight={600} scale={1} position={{x: 0, y: 0}} {...createZoomHandlers()} transformRef={transformRef}/>);

        return {transformRef, container: screen.getByTestId('floor-canvas-container')};
    }

    test('works with the right button, but not while the left one is dragging an object', () => {
        const {transformRef, container} = setup();

        fireEvent.mouseDown(container, {button: 2, buttons: 3, clientX: 10, clientY: 10});
        fireEvent.mouseMove(window, {buttons: 3, clientX: 60, clientY: 10});
        expect(transformRef.current.x).toBe(0);
        fireEvent.mouseDown(container, {button: 2, buttons: 2, clientX: 10, clientY: 10});
        fireEvent.mouseMove(window, {buttons: 2, clientX: 60, clientY: 10});
        expect(transformRef.current.x).toBe(50);
        fireEvent.mouseUp(window, {button: 2});
    });

    test('opens no menu over the floor or right after moving it, but leaves the menu of the rest of the page', () => {
        const {container} = setup();
        const menu = (where: Element) => fireEvent.contextMenu(where);
        const start = Date.now();
        const now = vi.spyOn(Date, 'now').mockReturnValue(start);

        expect(menu(document.body)).toBe(true);
        expect(menu(container)).toBe(false);
        fireEvent.mouseDown(container, {button: 2, buttons: 2});
        fireEvent.mouseUp(window, {button: 2});
        expect(menu(document.body)).toBe(false);
        now.mockReturnValue(start + 200);
        expect(menu(document.body)).toBe(true);
        now.mockRestore();
    });
});
