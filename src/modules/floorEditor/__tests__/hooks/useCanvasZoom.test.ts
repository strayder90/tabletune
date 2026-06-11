import {describe, expect, test, vi, beforeEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';
import type Konva from 'konva';

import {useCanvasZoom} from '@modules/floorEditor/hooks/useCanvasZoom';
import {MIN_ZOOM, MAX_ZOOM} from '@modules/floorEditor/utils/gridUtils';

function createMockStage(overrides?: {
    pointerPosition?: {x: number; y: number};
}): Konva.Stage {
    return {
        getPointerPosition: vi.fn(() => overrides?.pointerPosition ?? {x: 400, y: 300}),
    } as unknown as Konva.Stage;
}

describe('useCanvasZoom', () => {
    let stageRef: React.RefObject<Konva.Stage | null>;

    beforeEach(() => {
        stageRef = {current: createMockStage()};
    });

    test('initial state — scale is 1, position is {x: 0, y: 0}, isDragging is false', () => {
        const {result} = renderHook(() => useCanvasZoom(stageRef));

        expect(result.current.scale).toBe(1);
        expect(result.current.position).toEqual({x: 0, y: 0});
        expect(result.current.isDragging).toBe(false);
    });

    test('handleWheel with deltaY < 0 (scroll up) zooms in — scale increases', () => {
        const {result} = renderHook(() => useCanvasZoom(stageRef));

        act(() => {
            result.current.handleWheel({
                evt: new WheelEvent('wheel', {deltaY: -100}),
                target: {} as Konva.Node,
                currentTarget: {} as Konva.Node,
            });
        });

        // scale should increase from 1 (1 / 0.9 ≈ 1.111...)
        expect(result.current.scale).toBeGreaterThan(1);
    });

    test('handleWheel with deltaY > 0 (scroll down) zooms out — scale decreases', () => {
        const {result} = renderHook(() => useCanvasZoom(stageRef));

        act(() => {
            result.current.handleWheel({
                evt: new WheelEvent('wheel', {deltaY: 100}),
                target: {} as Konva.Node,
                currentTarget: {} as Konva.Node,
            });
        });

        // scale should decrease from 1 (1 * 0.9 = 0.9)
        expect(result.current.scale).toBeLessThan(1);
    });

    test('zoom out clamping — scale does not go below MIN_ZOOM', () => {
        const {result} = renderHook(() => useCanvasZoom(stageRef));

        // Zoom out many times to hit the minimum
        for (let i = 0; i < 50; i++) {
            act(() => {
                result.current.handleWheel({
                    evt: new WheelEvent('wheel', {deltaY: 100}),
                    target: {} as Konva.Node,
                    currentTarget: {} as Konva.Node,
                });
            });
        }

        expect(result.current.scale).toBeGreaterThanOrEqual(MIN_ZOOM);
        expect(result.current.scale).toBeCloseTo(MIN_ZOOM, 1);
    });

    test('zoom in clamping — scale does not go above MAX_ZOOM', () => {
        const {result} = renderHook(() => useCanvasZoom(stageRef));

        // Zoom in many times to hit the maximum
        for (let i = 0; i < 50; i++) {
            act(() => {
                result.current.handleWheel({
                    evt: new WheelEvent('wheel', {deltaY: -100}),
                    target: {} as Konva.Node,
                    currentTarget: {} as Konva.Node,
                });
            });
        }

        expect(result.current.scale).toBeLessThanOrEqual(MAX_ZOOM);
        expect(result.current.scale).toBeCloseTo(MAX_ZOOM, 1);
    });

    test('handleWheel updates position (pointer-anchored zoom)', () => {
        const {result} = renderHook(() => useCanvasZoom(stageRef));

        act(() => {
            result.current.handleWheel({
                evt: new WheelEvent('wheel', {deltaY: -100}),
                target: {} as Konva.Node,
                currentTarget: {} as Konva.Node,
            });
        });

        // Position should have changed due to pointer-anchored zoom
        expect(result.current.position.x).not.toBe(0);
        expect(result.current.position.y).not.toBe(0);
    });

    test('handleDragStart sets isDragging to true', () => {
        const {result} = renderHook(() => useCanvasZoom(stageRef));

        act(() => {
            result.current.handleDragStart();
        });

        expect(result.current.isDragging).toBe(true);
    });

    test('handleDragEnd updates position from event target and sets isDragging to false', () => {
        const {result} = renderHook(() => useCanvasZoom(stageRef));

        // First start dragging
        act(() => {
            result.current.handleDragStart();
        });

        expect(result.current.isDragging).toBe(true);

        // Then end dragging with new position
        act(() => {
            result.current.handleDragEnd({
                target: {x: () => 150, y: () => 200} as unknown as Konva.Node,
                currentTarget: {} as Konva.Node,
            });
        });

        expect(result.current.position).toEqual({x: 150, y: 200});
        expect(result.current.isDragging).toBe(false);
    });

    test('handleDragEnd without prior dragStart sets position but isDragging remains false', () => {
        const {result} = renderHook(() => useCanvasZoom(stageRef));

        act(() => {
            result.current.handleDragEnd({
                target: {x: () => 300, y: () => 100} as unknown as Konva.Node,
                currentTarget: {} as Konva.Node,
            });
        });

        expect(result.current.position).toEqual({x: 300, y: 100});
        expect(result.current.isDragging).toBe(false);
    });

    test('handleWheel does nothing when stageRef is null', () => {
        const nullRef = {current: null};
        const {result} = renderHook(() => useCanvasZoom(nullRef));

        act(() => {
            result.current.handleWheel({
                evt: new WheelEvent('wheel', {deltaY: -100}),
                target: {} as Konva.Node,
                currentTarget: {} as Konva.Node,
            });
        });

        // Scale and position should remain unchanged
        expect(result.current.scale).toBe(1);
        expect(result.current.position).toEqual({x: 0, y: 0});
    });
});
