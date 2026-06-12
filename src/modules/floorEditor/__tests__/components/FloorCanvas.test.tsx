import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

// Mock react-konva with component mocks that render props as data attributes
vi.mock('react-konva', () => ({
    Stage: ({children, ...props}: Record<string, unknown>) =>
        React.createElement('stage', {'data-testid': 'konva-stage', ...props, children}),
    Layer: ({children, ...props}: Record<string, unknown>) =>
        React.createElement('layer', {...props, children}),
    Shape: (props: Record<string, unknown>) => React.createElement('shape', props),
    useStrictMode: vi.fn(),
}));

// Mock the hooks
const mockUseCanvasZoom = vi.fn();
const mockUseContainerSize = vi.fn();

vi.mock('@modules/floorEditor/hooks/useCanvasZoom', () => ({
    useCanvasZoom: (...args: unknown[]) => mockUseCanvasZoom(...args),
}));

vi.mock('@modules/floorEditor/hooks/useContainerSize', () => ({
    useContainerSize: (...args: unknown[]) => mockUseContainerSize(...args),
}));

// Mock TableLayer as a component so we can verify it renders
vi.mock('@modules/floorEditor/components/TableLayer', () => ({
    default: function MockTableLayer({
        floorMapId,
        gridStep,
        selectedTableId,
        onTableClick,
    }: {
        floorMapId: string;
        gridStep: number;
        selectedTableId?: string;
        // eslint-disable-next-line no-unused-vars
        onTableClick?: (tableId: string) => void;
    }) {
        return React.createElement('layer', {
            'data-testid': 'table-layer',
            'data-floor-map-id': floorMapId,
            'data-grid-step': String(gridStep),
            'data-selected-table-id': selectedTableId ?? '',
            'data-has-click-handler': String(!!onTableClick),
        });
    },
}));

import FloorCanvas from '@modules/floorEditor/components/FloorCanvas';

function createViewportRef(): React.RefObject<{scale: number; position: {x: number; y: number}; containerSize: {width: number; height: number}}> {
    return {current: {scale: 1, position: {x: 0, y: 0}, containerSize: {width: 800, height: 600}}};
}

describe('FloorCanvas', () => {
    beforeEach(() => {
        mockUseCanvasZoom.mockReturnValue({
            scale: 1,
            position: {x: 0, y: 0},
            handleWheel: vi.fn(),
            handleDragEnd: vi.fn(),
            handleDragStart: vi.fn(),
            isDragging: false,
        });

        mockUseContainerSize.mockReturnValue({width: 800, height: 600});
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test('renders a container Box with event-id data attribute', () => {
        render(
            <FloorCanvas
                eventId='test-event-123'
                canvasViewportRef={createViewportRef()}
                gridStep={24}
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
            />
        );

        const stage = document.querySelector('stage');

        expect(stage).toBeInTheDocument();
    });

    test('Stage has draggable=true attribute', () => {
        render(
            <FloorCanvas
                eventId='test-event-123'
                canvasViewportRef={createViewportRef()}
                gridStep={24}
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
            />
        );

        const stage = document.querySelector('stage');

        expect(stage).toHaveAttribute('width');
        expect(stage).toHaveAttribute('height');
    });

    test('passes eventId prop correctly', () => {
        render(
            <FloorCanvas
                eventId='special-event-456'
                canvasViewportRef={createViewportRef()}
                gridStep={24}
            />
        );

        const container = screen.getByTestId('floor-canvas-container');

        expect(container).toHaveAttribute('data-event-id', 'special-event-456');
    });

    test('renders empty Box when container size is zero', () => {
        mockUseContainerSize.mockReturnValue({width: 0, height: 0});

        render(
            <FloorCanvas
                eventId='test-event'
                canvasViewportRef={createViewportRef()}
                gridStep={24}
            />
        );

        const stage = document.querySelector('stage');

        expect(stage).not.toBeInTheDocument();
    });

    test('renders grid layer inside stage', () => {
        render(
            <FloorCanvas
                eventId='test-event'
                canvasViewportRef={createViewportRef()}
                gridStep={24}
            />
        );

        const stage = document.querySelector('stage');
        const layers = stage?.querySelectorAll('layer');

        expect(layers?.length).toBeGreaterThanOrEqual(1);
    });

    test('renders TableLayer when floorMapId is provided', () => {
        render(
            <FloorCanvas
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={createViewportRef()}
                gridStep={24}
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
            />
        );

        const tableLayer = screen.getByTestId('table-layer');

        expect(tableLayer).toHaveAttribute('data-grid-step', '48');
    });

    test('does NOT render TableLayer when floorMapId is undefined', () => {
        render(
            <FloorCanvas
                eventId='test-event'
                canvasViewportRef={createViewportRef()}
                gridStep={24}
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
            />
        );

        const stage = document.querySelector('stage');
        const layers = stage?.querySelectorAll('layer');

        // Grid layer + TableLayer mock (which renders its own layer)
        expect(layers?.length).toBe(2);
    });

    test('renders only grid layer when floorMapId is not provided', () => {
        render(
            <FloorCanvas
                eventId='test-event'
                canvasViewportRef={createViewportRef()}
                gridStep={24}
            />
        );

        const stage = document.querySelector('stage');
        const layers = stage?.querySelectorAll('layer');

        expect(layers?.length).toBe(1);
    });

    test('stage style uses grab cursor when not dragging', () => {
        mockUseCanvasZoom.mockReturnValue({
            scale: 1,
            position: {x: 0, y: 0},
            handleWheel: vi.fn(),
            handleDragEnd: vi.fn(),
            handleDragStart: vi.fn(),
            isDragging: false,
        });

        render(
            <FloorCanvas
                eventId='test-event'
                canvasViewportRef={createViewportRef()}
                gridStep={24}
            />
        );

        const stage = document.querySelector('stage');

        expect(stage).toHaveAttribute('style');
        const style = stage?.getAttribute('style') ?? '';

        expect(style).toContain('grab');
    });

    test('stage style uses grabbing cursor when dragging', () => {
        mockUseCanvasZoom.mockReturnValue({
            scale: 1,
            position: {x: 0, y: 0},
            handleWheel: vi.fn(),
            handleDragEnd: vi.fn(),
            handleDragStart: vi.fn(),
            isDragging: true,
        });

        render(
            <FloorCanvas
                eventId='test-event'
                canvasViewportRef={createViewportRef()}
                gridStep={24}
            />
        );

        const stage = document.querySelector('stage');
        const style = stage?.getAttribute('style') ?? '';

        expect(style).toContain('grabbing');
    });

    test('syncs zoom state to ref on render', () => {
        const ref = createViewportRef();

        render(
            <FloorCanvas
                eventId='test-event'
                floorMapId='floor-map-001'
                canvasViewportRef={ref}
                gridStep={24}
            />
        );

        // After render, the ref should be updated by the sync effect
        expect(ref.current.scale).toBe(1);
        expect(ref.current.position).toEqual({x: 0, y: 0});
        expect(ref.current.containerSize).toEqual({width: 800, height: 600});
    });

    describe('selection passthrough', () => {
        test('passes selectedTableId to TableLayer', () => {
            render(
                <FloorCanvas
                    eventId='test-event'
                    floorMapId='floor-map-001'
                    canvasViewportRef={createViewportRef()}
                    gridStep={24}
                    selectedTableId='table-1'
                    onTableClick={vi.fn()}
                />
            );

            const tableLayer = screen.getByTestId('table-layer');

            expect(tableLayer).toHaveAttribute('data-selected-table-id', 'table-1');
        });

        test('passes empty selectedTableId when none provided', () => {
            render(
                <FloorCanvas
                    eventId='test-event'
                    floorMapId='floor-map-001'
                    canvasViewportRef={createViewportRef()}
                    gridStep={24}
                />
            );

            const tableLayer = screen.getByTestId('table-layer');

            expect(tableLayer).toHaveAttribute('data-selected-table-id', '');
        });

        test('passes onTableClick handler to TableLayer', () => {
            const onTableClick = vi.fn();

            render(
                <FloorCanvas
                    eventId='test-event'
                    floorMapId='floor-map-001'
                    canvasViewportRef={createViewportRef()}
                    gridStep={24}
                    onTableClick={onTableClick}
                />
            );

            const tableLayer = screen.getByTestId('table-layer');

            expect(tableLayer).toHaveAttribute('data-has-click-handler', 'true');
        });

        test('does not pass click handler when onTableClick is undefined', () => {
            render(
                <FloorCanvas
                    eventId='test-event'
                    floorMapId='floor-map-001'
                    canvasViewportRef={createViewportRef()}
                    gridStep={24}
                />
            );

            const tableLayer = screen.getByTestId('table-layer');

            expect(tableLayer).toHaveAttribute('data-has-click-handler', 'false');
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
                />
            );

            const stage = document.querySelector('stage');

            expect(() => {
                fireEvent.click(stage!);
            }).not.toThrow();
        });
    });
});
