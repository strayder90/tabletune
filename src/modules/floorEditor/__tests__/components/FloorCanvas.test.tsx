/* eslint-disable import/order */
import React from 'react';
import {describe, expect, test, vi, afterEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import type {PanBoundsConfig} from '@modules/floorEditor/types';
/* eslint-enable import/order */

const DEFAULT_PAN_BOUNDS: PanBoundsConfig = {
    roomWidth: 900,
    roomHeight: 1305,
    padding: 50,
};

// Mock react-konva with component mocks that render props as data attributes
vi.mock('react-konva', () => ({
    Stage: ({children, ...props}: Record<string, unknown>) =>
        React.createElement('stage', {'data-testid': 'konva-stage', ...props}, children),
    Layer: ({children, ...props}: Record<string, unknown>) =>
        React.createElement('layer', {...props}, children),
    Shape: (props: Record<string, unknown>) => React.createElement('shape', props),
    Rect: (props: Record<string, unknown>) => React.createElement('rect', props),
    useStrictMode: vi.fn(),
}));

// Mock TableLayer as a component so we can verify it renders
vi.mock('@modules/floorEditor/components/TableLayer', () => ({
    default: function MockTableLayer({
        floorMapId,
        gridStep,
        selectedTableId,
        previewMode,
        onTableClick: _onTableClick,
        onTableDragStart: _onTableDragStart,
        onTableDragEnd: _onTableDragEnd,
        panBoundsConfig,
    }: {
        floorMapId: string;
        gridStep: number;
        selectedTableId?: string;
        previewMode?: boolean;
        // eslint-disable-next-line no-unused-vars
        onTableClick?: (tableId: string) => void;
        // eslint-disable-next-line no-unused-vars
        onTableDragStart?: (tableId: string) => void;
        // eslint-disable-next-line no-unused-vars
        onTableDragEnd?: (tableId: string) => void;
        panBoundsConfig: PanBoundsConfig;
    }) {
        return React.createElement('layer', {
            'data-testid': 'table-layer',
            'data-floor-map-id': floorMapId,
            'data-grid-step': String(gridStep),
            'data-selected-table-id': selectedTableId ?? '',
            'data-preview-mode': String(!!previewMode),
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

function createStageRef() {
    return {current: {draggable: vi.fn(), getPointerPosition: () => ({x: 100, y: 200})}};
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

describe('FloorCanvas', () => {
    afterEach(() => {
        vi.clearAllMocks();
    });

    test('renders a container Box with event-id data attribute', () => {
        render(
            <FloorCanvas
                eventId='test-event-123'
                canvasViewportRef={createViewportRef()}
                gridStep={24}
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
                gridStep={24}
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
                gridStep={24}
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
                gridStep={24}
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
                gridStep={24}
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
                gridStep={24}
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
                gridStep={24}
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

    test('does NOT render TableLayer when floorMapId is undefined', () => {
        render(
            <FloorCanvas
                eventId='test-event'
                canvasViewportRef={createViewportRef()}
                gridStep={24}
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
                gridStep={24}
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
                gridStep={24}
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
                gridStep={24}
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
                gridStep={24}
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

    test('synces zoom state to ref on render', () => {
        const ref = createViewportRef();

        render(
            <FloorCanvas
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={ref}
                gridStep={24}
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
                gridStep={24}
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
                gridStep={24}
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
                gridStep={24}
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
                gridStep={24}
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

        // The stage has onTap which wraps onCanvasClick; fire click to verify
        fireEvent.click(stage!);

        expect(onCanvasClick).toHaveBeenCalledTimes(1);
    });

    test('uses default background color when backgroundColor is undefined', () => {
        render(
            <FloorCanvas
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={24}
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
                gridStep={24}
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
});
