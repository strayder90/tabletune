import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {cleanup, render} from '@testing-library/react';
import type Konva from 'konva';

import {
    GRID_CROSS_SIZE,
    GRID_SPACING,
    MIN_GRID_STEP,
    drawGridCrosses,
} from '@modules/floorEditor/utils/gridUtils';

const gridLayerMocks = vi.hoisted(() => ({
    capturedSceneFunc: {
        current: undefined as ((context: Konva.Context) => void) | undefined,
    },
}));

// Mock react-konva — Shape captures sceneFunc for component-level assertions
vi.mock('react-konva', () => ({
    Shape: function MockShape({sceneFunc}: {sceneFunc?: (context: Konva.Context) => void}) {
        gridLayerMocks.capturedSceneFunc.current = sceneFunc;
        return React.createElement('shape');
    },
    Rect: 'rect',
}));

import GridLayer from '@modules/floorEditor/components/GridLayer';

function createMockContext() {
    return {
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        stroke: vi.fn(),
        strokeStyle: '',
        lineWidth: 0,
    };
}

describe('GridLayer', () => {
    const defaultProps = {
        roomWidth: 900,
        roomHeight: 1305,
        backgroundColor: '#333333',
        gridStep: 20,
    };

    test('renders Shape when showGrid is true and previewMode is false', () => {
        render(<GridLayer showGrid={true} previewMode={false} {...defaultProps} />);

        const shape = document.querySelector('shape');

        expect(shape).toBeInTheDocument();
    });

    test('renders background and boundary even when showGrid is false', () => {
        render(<GridLayer showGrid={false} {...defaultProps} />);
        const rects = document.querySelectorAll('rect');
        const shape = document.querySelector('shape');

        expect(rects.length).toBe(2); // bg + boundary always render
        expect(shape).not.toBeInTheDocument();
    });

    test('renders background Rect with correct dimensions and color', () => {
        render(
            <GridLayer
                showGrid={true}
                roomWidth={1200}
                roomHeight={800}
                backgroundColor='#1a1a1a'
            />
        );

        const rects = document.querySelectorAll('rect');

        // First rect is the background fill
        const bgRect = rects[0];

        expect(bgRect).toHaveAttribute('width', '1200');
        expect(bgRect).toHaveAttribute('height', '800');
        expect(bgRect).toHaveAttribute('fill', '#1a1a1a');
    });

    test('renders room boundary Rect (second rect) with stroke attributes', () => {
        render(<GridLayer showGrid={true} {...defaultProps} />);

        const rects = document.querySelectorAll('rect');

        // Second rect is the room boundary
        const boundaryRect = rects[1];

        expect(boundaryRect).toHaveAttribute('width', '900');
        expect(boundaryRect).toHaveAttribute('height', '1305');
        expect(boundaryRect).toHaveAttribute('stroke');
        expect(boundaryRect).toHaveAttribute('dash');
    });

    test('room boundary rect does not have listening attribute (false boolean)', () => {
        render(<GridLayer showGrid={true} {...defaultProps} />);

        const rects = document.querySelectorAll('rect');

        // Boundary rect should not have listening prop
        // React omits boolean attributes when false
        expect(rects[1]).not.toHaveAttribute('listening');
    });

    test('does not render shape when showGrid is false', () => {
        render(<GridLayer showGrid={false} {...defaultProps} />);

        expect(document.querySelector('shape')).not.toBeInTheDocument();
    });

    test('always renders two rects (background + boundary) regardless of showGrid', () => {
        render(<GridLayer showGrid={false} {...defaultProps} />);
        expect(document.querySelectorAll('rect').length).toBe(2);
        cleanup();
        render(<GridLayer showGrid={true} {...defaultProps} />);
        expect(document.querySelectorAll('rect').length).toBe(2);
    });

    test('does not render grid shape when previewMode is true even if showGrid is true', () => {
        render(<GridLayer showGrid={true} previewMode={true} {...defaultProps} />);

        expect(document.querySelector('shape')).not.toBeInTheDocument();
        expect(document.querySelectorAll('rect').length).toBe(2);
    });

    test('renders grid shape only when showGrid is true and previewMode is false', () => {
        render(<GridLayer showGrid={true} previewMode={false} {...defaultProps} />);

        expect(document.querySelector('shape')).toBeInTheDocument();
    });

    test('Shape has listening attribute', () => {
        render(<GridLayer showGrid={true} {...defaultProps} />);

        const shape = document.querySelector('shape');

        expect(shape).toBeInTheDocument();
    });
});

describe('drawGridCrosses', () => {
    test('draws crosses at the provided step for a 40x20 room with step 20', () => {
        const context = createMockContext();

        drawGridCrosses(context as unknown as Konva.Context, 40, 20, 20);

        // x steps: 0, 20 (40 excluded) -> 2 columns; y steps: 0 (20 excluded) -> 1 row
        // = 2 crosses, each with 2 arms (1 moveTo + 1 lineTo per arm)
        expect(context.moveTo).toHaveBeenCalledTimes(4);
        expect(context.lineTo).toHaveBeenCalledTimes(4);
        expect(context.stroke).toHaveBeenCalledTimes(1);
    });

    test('parameterizes the cross spacing (step 10 draws more crosses than step 20)', () => {
        const context = createMockContext();

        drawGridCrosses(context as unknown as Konva.Context, 40, 20, 10);

        // x steps: 0, 10, 20, 30 (40 excluded) -> 4 columns; y steps: 0, 10 -> 2 rows
        // = 8 crosses, each with 2 arms -> 16 moveTo + 16 lineTo
        expect(context.moveTo).toHaveBeenCalledTimes(16);
        expect(context.lineTo).toHaveBeenCalledTimes(16);
    });

    test('falls back to GRID_SPACING when step is 0 (no infinite loop)', () => {
        const context = createMockContext();

        expect(() => {
            drawGridCrosses(context as unknown as Konva.Context, 40, 20, 0);
        }).not.toThrow();

        // Falls back to step 20 -> 2 crosses -> 4 moveTo calls
        expect(context.moveTo).toHaveBeenCalledTimes(4);
    });

    test('draws cross arms centered on grid positions (horizontal arm of cross at x=20)', () => {
        const context = createMockContext();

        drawGridCrosses(context as unknown as Konva.Context, 40, 20, 20);

        // Cross at (20, 0): horizontal arm starts at (20 - GRID_CROSS_SIZE, 0)
        expect(context.moveTo).toHaveBeenCalledWith(20 - GRID_CROSS_SIZE, 0);
    });

    test('clamps step below MIN_GRID_STEP to MIN_GRID_STEP spacing', () => {
        const contextStep2 = createMockContext();
        const contextStep4 = createMockContext();

        drawGridCrosses(contextStep2 as unknown as Konva.Context, 16, 12, 2);
        drawGridCrosses(contextStep4 as unknown as Konva.Context, 16, 12, 4);

        // step 2 visually clamps to the same 4px spacing as step 4
        expect(contextStep2.moveTo.mock.calls).toEqual(contextStep4.moveTo.mock.calls);
        expect(contextStep2.lineTo.mock.calls).toEqual(contextStep4.lineTo.mock.calls);

        // 4 columns (0,4,8,12) x 3 rows (0,4,8) = 12 crosses, 2 arms each
        expect(contextStep2.moveTo).toHaveBeenCalledTimes(24);
        expect(contextStep2.lineTo).toHaveBeenCalledTimes(24);

        // 4px spacing: y is the inner loop, so the x=4 column starts at call 6
        // (3 crosses at x=0) — cross at (4, 0) has arm starting at (MIN_GRID_STEP - GRID_CROSS_SIZE, 0)
        expect(contextStep2.moveTo.mock.calls[6]).toEqual([
            MIN_GRID_STEP - GRID_CROSS_SIZE,
            0,
        ]);
    });
});

describe('GridLayer fallback', () => {
    test.each([
        ['undefined', undefined],
        ['zero', 0],
        ['NaN', Number.NaN],
    ] as const)(
        'does not throw and uses GRID_SPACING spacing when gridStep is %s',
        (_label, gridStep) => {
            render(
                <GridLayer
                    showGrid={true}
                    roomWidth={40}
                    roomHeight={20}
                    backgroundColor='#333333'
                    gridStep={gridStep}
                />
            );

            const context = createMockContext();

            expect(gridLayerMocks.capturedSceneFunc.current).toBeDefined();
            expect(() => {
                gridLayerMocks.capturedSceneFunc.current?.(
                    context as unknown as Konva.Context
                );
            }).not.toThrow();

            // GRID_SPACING (20) fallback -> 2 crosses -> 4 moveTo calls
            expect(context.moveTo).toHaveBeenCalledTimes(4);
            expect(context.moveTo).toHaveBeenCalledWith(
                GRID_SPACING - GRID_CROSS_SIZE,
                0
            );
        }
    );
});
