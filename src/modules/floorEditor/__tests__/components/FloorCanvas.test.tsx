/* eslint-disable import/order */
import React from 'react';
import {describe, expect, test, vi, afterEach} from 'vitest';
import {render, screen, fireEvent, waitFor, act} from '@testing-library/react';
import type {PanBoundsConfig} from '@modules/floorEditor/types';
/* eslint-enable import/order */

import type Konva from 'konva';
const DEFAULT_PAN_BOUNDS: PanBoundsConfig = {
    roomWidth: 900,
    roomHeight: 1305,
    padding: 50,
};

const tableLayerHandlerMocks = vi.hoisted(() => ({
    onTableDragStart: undefined as ((tableId: string) => void) | undefined,
    onTableDragEnd: undefined as ((tableId: string) => void) | undefined,
}));

// Mock react-konva with component mocks that render props as data attributes
vi.mock('react-konva', () => ({
    Stage: ({children, ...props}: {children?: React.ReactNode; [key: string]: unknown}) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars, no-unused-vars
        const {ref: _ref, onTap, ...rest} = props;
        const tapHandler = onTap as ((e: React.SyntheticEvent) => void) | undefined;

        return React.createElement('stage', Object.assign({'data-testid': 'konva-stage', onTouchEnd: tapHandler}, rest) as React.DOMAttributes<HTMLElement>, children);
    },
    Layer: ({children, ...props}: {children?: React.ReactNode; [key: string]: unknown}) =>
        React.createElement('layer', Object.assign({}, props) as React.DOMAttributes<HTMLElement>, children),
    Shape: (props: Record<string, unknown>) => React.createElement('shape', props as React.DOMAttributes<HTMLElement>),
    Rect: (props: Record<string, unknown>) => React.createElement('rect', props as React.DOMAttributes<HTMLElement>),
    useStrictMode: vi.fn(),
}));

// Mock TableLayer as a component so we can verify it renders
vi.mock('@modules/floorEditor/components/TableLayer', () => ({
    default: function MockTableLayer({
        floorMapId,
        gridStep,
        selectedTableId,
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
        tableLayerHandlerMocks.onTableDragStart = _onTableDragStart;
        tableLayerHandlerMocks.onTableDragEnd = _onTableDragEnd;

        return React.createElement('layer', {
            'data-testid': 'table-layer',
            'data-floor-map-id': floorMapId,
            'data-grid-step': String(gridStep),
            'data-selected-table-id': selectedTableId ?? '',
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

import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';

function createViewportRef(): React.RefObject<{scale: number; position: {x: number; y: number}; containerSize: {width: number; height: number}}> {
    return {current: {scale: 1, position: {x: 0, y: 0}, containerSize: {width: 800, height: 600}}};
}

function createStageRef(): React.RefObject<Konva.Stage | null> {
    return {
        current: {
            draggable: vi.fn(),
            getPointerPosition: () => ({x: 100, y: 200}),
            width: vi.fn(),
            height: vi.fn(),
            x: vi.fn(),
            y: vi.fn(),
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
    };
}

function createTouch(clientX: number, clientY: number): Touch {
    return {clientX, clientY} as unknown as Touch;
}

function createTouchEvent(type: string, touches: Touch[]): TouchEvent {
    const event = new Event(type, {bubbles: true, cancelable: true}) as TouchEvent;

    Object.defineProperty(event, 'touches', {
        configurable: true,
        value: touches,
    });

    return event;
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

        const stage = document.querySelector('stage');

        expect(stage).toBeInTheDocument();
    });

    test('Stage has draggable=true attribute when no table is dragging', () => {
        render(
            <FloorCanvas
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

        const stage = document.querySelector('stage');

        expect(stage).toHaveAttribute('draggable');
    });

    test('Stage sets correct width and height from container size', () => {
        render(
            <FloorCanvas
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

        const stage = document.querySelector('stage');

        expect(stage).toHaveAttribute('width');
        expect(stage).toHaveAttribute('height');
    });

    test('renders empty Box when container size is zero', () => {
        render(
            <FloorCanvas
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

        const stage = document.querySelector('stage');

        expect(stage).not.toBeInTheDocument();
    });

    test('renders TableLayer when floorMapId is provided', () => {
        render(
            <FloorCanvas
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

    test('passes gridStep to TableLayer', () => {
        render(
            <FloorCanvas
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

    test('passes previewMode to TableLayer', () => {
        render(
            <FloorCanvas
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
                previewMode={true}
            />
        );

        const tableLayer = screen.getByTestId('table-layer');

        expect(tableLayer).toHaveAttribute('data-preview-mode', 'true');
    });

    test('passes tableClickable to TableLayer', () => {
        render(
            <FloorCanvas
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
                tableClickable={true}
            />
        );

        const tableLayer = screen.getByTestId('table-layer');

        expect(tableLayer).toHaveAttribute('data-table-clickable', 'true');
    });

    test('passes tableClickable=false to TableLayer by default', () => {
        render(
            <FloorCanvas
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

    test('renders both grid and table layers when floorMapId is provided', () => {
        render(
            <FloorCanvas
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

        const stage = document.querySelector('stage');
        const layers = stage?.querySelectorAll('layer');

        expect(layers?.length).toBe(2);
    });

    test('renders only grid layer when floorMapId is not provided', () => {
        render(
            <FloorCanvas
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

        const stage = document.querySelector('stage');
        const layers = stage?.querySelectorAll('layer');

        expect(layers?.length).toBe(1);
    });

    test('stage has onMouseMove handler when onMouseMove is provided', () => {
        const onMouseMove = vi.fn();

        render(
            <FloorCanvas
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
        const stage = document.querySelector('stage');

        expect(stage).toBeInTheDocument();
    });

    test('stage mouse move reports rounded canvas coordinates', () => {
        const onMouseMove = vi.fn();

        render(
            <FloorCanvas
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
                previewMode={true}
            />
        );

        const stage = document.querySelector('stage');

        // In preview mode, stage should have draggable=false
        expect(stage).toHaveAttribute('draggable', 'false');
    });

    test('calls onCanvasClick when stage is clicked', () => {
        const onCanvasClick = vi.fn();

        render(
            <FloorCanvas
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

        const stage = document.querySelector('stage');

        fireEvent.click(stage!);

        expect(onCanvasClick).toHaveBeenCalledTimes(1);
    });

    test('does not throw when onCanvasClick is undefined and stage is clicked', () => {
        render(
            <FloorCanvas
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

        const stage = document.querySelector('stage');

        expect(() => {
            fireEvent.click(stage!);
        }).not.toThrow();
    });

    test('stage has onTap handler which calls onCanvasClick', () => {
        const onCanvasClick = vi.fn();

        render(
            <FloorCanvas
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

        const stage = document.querySelector('stage');

        fireEvent.touchEnd(stage!);

        expect(onCanvasClick).toHaveBeenCalledTimes(1);
    });

    test('uses default background color when backgroundColor is undefined', () => {
        render(
            <FloorCanvas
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

        const stage = document.querySelector('stage');

        expect(stage).toBeInTheDocument();
    });

    test('passes panBoundsConfig to TableLayer', () => {
        render(
            <FloorCanvas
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

        expect(stageRef.current.draggable).toHaveBeenCalledWith(false);

        await waitFor(() => {
            expect(screen.getByTestId('konva-stage')).toHaveStyle({cursor: 'default'});
        });

        act(() => {
            tableLayerHandlerMocks.onTableDragEnd?.('table-001');
        });

        expect(stageRef.current.draggable).toHaveBeenCalledWith(true);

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
            expect(stageRef.current.width).toHaveBeenCalledWith(1200);
            expect(stageRef.current.height).toHaveBeenCalledWith(700);
            expect(stageRef.current.x).not.toHaveBeenCalled();
            expect(stageRef.current.y).not.toHaveBeenCalled();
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
            expect(stageRef.current.width).not.toHaveBeenCalled();
            expect(stageRef.current.height).not.toHaveBeenCalled();
            expect(stageRef.current.x).not.toHaveBeenCalled();
            expect(stageRef.current.y).not.toHaveBeenCalled();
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
                    previewMode={true}
                />
            );

            // The useLayoutEffect corrects width/height only, not position.
            // Position centering is handled by useCanvasZoom's useMemo.
            expect(stageRef.current.width).toHaveBeenCalledWith(1200);
            expect(stageRef.current.height).toHaveBeenCalledWith(700);
            expect(stageRef.current.x).not.toHaveBeenCalled();
            expect(stageRef.current.y).not.toHaveBeenCalled();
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

    test('right-click drag calls updatePanBy and shows grabbing cursor', async () => {
        const updatePanBy = vi.fn();

        render(
            <FloorCanvas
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
                updatePanBy={updatePanBy}
            />
        );

        const container = screen.getByTestId('floor-canvas-container');
        const stage = document.querySelector('stage');

        fireEvent.mouseDown(container, {button: 2, clientX: 100, clientY: 100});
        fireEvent.mouseMove(container, {clientX: 125, clientY: 80});

        expect(updatePanBy).toHaveBeenCalledWith(25, -20);

        await waitFor(() => {
            expect(stage).toHaveStyle({cursor: 'grabbing'});
        });

        fireEvent.mouseUp(window);
    });

    test('context menu is suppressed inside canvas container', () => {
        render(
            <FloorCanvas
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

        const event = new MouseEvent('contextmenu', {bubbles: true, cancelable: true});

        screen.getByTestId('floor-canvas-container').dispatchEvent(event);

        expect(event.defaultPrevented).toBe(true);
    });

    test('one-finger touch pan calls updatePanBy and prevents default browser gesture', () => {
        const updatePanBy = vi.fn();

        render(
            <FloorCanvas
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
                updatePanBy={updatePanBy}
            />
        );

        const container = screen.getByTestId('floor-canvas-container');

        container.dispatchEvent(createTouchEvent('touchstart', [createTouch(50, 60)]));
        const moveEvent = createTouchEvent('touchmove', [createTouch(70, 45)]);
        container.dispatchEvent(moveEvent);

        expect(updatePanBy).toHaveBeenCalledWith(20, -15);
        expect(moveEvent.defaultPrevented).toBe(true);
    });

    test('two-finger pinch calls setZoom with clamped scaled value', () => {
        const setZoom = vi.fn();

        render(
            <FloorCanvas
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
                setZoom={setZoom}
            />
        );

        const container = screen.getByTestId('floor-canvas-container');

        container.dispatchEvent(createTouchEvent('touchstart', [createTouch(0, 0), createTouch(100, 0)]));
        const moveEvent = createTouchEvent('touchmove', [createTouch(0, 0), createTouch(150, 0)]);
        container.dispatchEvent(moveEvent);

        expect(setZoom).toHaveBeenCalledWith(1.5);
        expect(moveEvent.defaultPrevented).toBe(true);
    });

    test('double tap calls onDoubleTap and zoomIn once', () => {
        const onDoubleTap = vi.fn();
        const zoomIn = vi.fn();
        const stageContent = document.createElement('div');
        const stageRef = {
            current: {
                ...createStageRef().current,
                content: stageContent,
            },
        } as unknown as React.RefObject<Konva.Stage | null>;
        const elementFromPointSpy = vi.spyOn(document, 'elementFromPoint').mockReturnValue(stageContent);

        try {
            render(
                <FloorCanvas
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
                    onDoubleTap={onDoubleTap}
                    zoomIn={zoomIn}
                />
            );

            const container = screen.getByTestId('floor-canvas-container');

            container.dispatchEvent(createTouchEvent('touchstart', [createTouch(20, 20)]));
            container.dispatchEvent(createTouchEvent('touchend', []));
            container.dispatchEvent(createTouchEvent('touchstart', [createTouch(20, 20)]));

            expect(onDoubleTap).toHaveBeenCalledTimes(1);
            expect(zoomIn).toHaveBeenCalledTimes(1);
        } finally {
            elementFromPointSpy.mockRestore();
        }
    });
});
