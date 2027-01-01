import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {useLayoutEffect} from 'react';
import {renderHook, act, waitFor} from '@testing-library/react';
import type Konva from 'konva';

import {useCanvasZoom} from '@modules/floorEditor/hooks/useCanvasZoom';
import {MIN_ZOOM, MAX_ZOOM} from '@modules/floorEditor/utils/gridUtils';
import type {KonvaDragEvent, PanBoundsConfig} from '@modules/floorEditor/types';

/**
 * Mock requestAnimationFrame to advance time past any animation duration.
 * Ensures animated methods (zoomIn, zoomOut, setZoom, fitToScreen)
 * complete synchronously for testing.
 */
function mockRafImmediate(): void {
    const startTime = performance.now();
    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => {
        cb(startTime + 1000); // 1000ms > any animation duration
        return 1;
    });
}

function restoreRaf(): void {
    vi.restoreAllMocks();
}

function createMockStage(overrides?: {
    pointerPosition?: {x: number; y: number};
}): Konva.Stage {
    return {
        getPointerPosition: vi.fn(() => overrides?.pointerPosition ?? {x: 400, y: 300}),
        x: vi.fn(),
        y: vi.fn(),
        scaleX: vi.fn(),
        scaleY: vi.fn(), setAttrs: vi.fn(), getLayers: () => [],
        batchDraw: vi.fn(),
        width: vi.fn(),
        height: vi.fn(),
    } as unknown as Konva.Stage;
}

const DEFAULT_PAN_BOUNDS: PanBoundsConfig = {
    roomWidth: 1200,
    roomHeight: 800,
    padding: 50,
};

const DEFAULT_CONTAINER_SIZE = {width: 1200, height: 900};

describe('useCanvasZoom', () => {
    let stageRef: React.RefObject<Konva.Stage | null>;

    beforeEach(() => {
        stageRef = {current: createMockStage()};
    });

    test('fits a different sized upstairs canvas without retaining the downstairs pan', () => {
        const {result, rerender} = renderHook((level: number) => useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS,
            DEFAULT_CONTAINER_SIZE, level === 1 ? 1200 : 600, 450, false, level), {initialProps: 1});

        expect(result.current.scale).toBeCloseTo(0.9);
        rerender(2);
        expect(result.current.scale).toBeCloseTo(1.8);
        expect(result.current.position).toEqual({x: 60, y: 45});
    });

    describe('without pan bounds', () => {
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
            expect(result.current.transformRef.current.scale).toBeGreaterThan(1);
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
            expect(result.current.transformRef.current.scale).toBeLessThan(1);
        });

        test('zoom out clamping — scale does not go below MIN_ZOOM', async () => {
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

            // The canvas is already there. The toolbar follows a moment later.
            expect(result.current.transformRef.current.scale).toBeCloseTo(MIN_ZOOM, 1);
            await waitFor(() => expect(result.current.scale).toBe(result.current.transformRef.current.scale));
            expect(result.current.scale).toBeGreaterThanOrEqual(MIN_ZOOM);
        });

        test('zoom in clamping — scale does not go above MAX_ZOOM', async () => {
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

            expect(result.current.transformRef.current.scale).toBeCloseTo(MAX_ZOOM, 1);
            await waitFor(() => expect(result.current.scale).toBe(result.current.transformRef.current.scale));
            expect(result.current.scale).toBeLessThanOrEqual(MAX_ZOOM);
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
            expect(result.current.transformRef.current.x).not.toBe(0);
            expect(result.current.transformRef.current.y).not.toBe(0);
        });

        test('a press ends a wheel gesture, so it finds what is under the pointer at the new zoom', () => {
            let listening = true;
            const layer = {listening: (next = listening) => (listening = next), drawHit: vi.fn()};
            const onZoom = vi.fn();

            stageRef = {current: {...createMockStage(), getLayers: () => [layer]} as unknown as Konva.Stage};
            const {result} = renderHook(() => useCanvasZoom(stageRef, undefined, undefined, undefined, undefined, false, 1, onZoom));

            act(() => {
                result.current.handleWheel({evt: new WheelEvent('wheel', {deltaY: -100}), target: {} as Konva.Node, currentTarget: {} as Konva.Node});
            });
            expect(onZoom).toHaveBeenLastCalledWith(11);
            expect(listening).toBe(false);
            expect(result.current.scale).toBe(1);

            act(() => {window.dispatchEvent(new Event('pointerdown'));});
            expect(listening).toBe(true);
            expect(layer.drawHit).toHaveBeenCalledOnce();
            expect(result.current.scale).toBeCloseTo(1 / 0.9);
        });

        test('handleDragStart sets isDragging to true', () => {
            const {result} = renderHook(() => useCanvasZoom(stageRef));

            const mockNode = {} as Konva.Node;

            act(() => {
                result.current.handleDragStart({
                    target: mockNode,
                    currentTarget: mockNode,
                } as KonvaDragEvent);
            });

            expect(result.current.isDragging).toBe(true);
        });

        test('handleDragEnd updates position from event target and sets isDragging to false', () => {
            const {result} = renderHook(() => useCanvasZoom(stageRef));

            const stageNode = {} as Konva.Node;

            // First start dragging
            act(() => {
                result.current.handleDragStart({
                    target: stageNode,
                    currentTarget: stageNode,
                } as KonvaDragEvent);
            });

            expect(result.current.isDragging).toBe(true);

            // Then end dragging with new position
            const dragTarget = {x: () => 150, y: () => 200} as unknown as Konva.Node;

            act(() => {
                result.current.handleDragEnd({
                    target: dragTarget,
                    currentTarget: dragTarget,
                });
            });

            expect(result.current.position).toEqual({x: 150, y: 200});
            expect(result.current.isDragging).toBe(false);
        });

        test('handleDragEnd without prior dragStart sets position but isDragging remains false', () => {
            const {result} = renderHook(() => useCanvasZoom(stageRef));

            const dragTarget = {x: () => 300, y: () => 100} as unknown as Konva.Node;

            act(() => {
                result.current.handleDragEnd({
                    target: dragTarget,
                    currentTarget: dragTarget,
                });
            });

            expect(result.current.position).toEqual({x: 300, y: 100});
            expect(result.current.isDragging).toBe(false);
        });

        test('handleDragEnd ignores bubbled event from child (e.target !== e.currentTarget)', () => {
            const {result} = renderHook(() => useCanvasZoom(stageRef));

            const initialPos = result.current.position;

            act(() => {
                result.current.handleDragEnd({
                    target: {x: () => 999, y: () => 888} as unknown as Konva.Node,
                    currentTarget: {} as Konva.Node,
                });
            });

            // Position should NOT change because the event was bubbled from a child
            expect(result.current.position).toEqual(initialPos);
        });

        test('handleDragStart ignores bubbled event from child', () => {
            const {result} = renderHook(() => useCanvasZoom(stageRef));

            act(() => {
                result.current.handleDragStart({
                    target: {} as Konva.Node,
                    currentTarget: {} as Konva.Node,
                });
            });

            // isDragging should remain false because the event was bubbled from a child
            expect(result.current.isDragging).toBe(false);
        });

        test('handleWheel does nothing when getPointerPosition returns null', () => {
            // Create a stage mock whose getPointerPosition returns null
            const nullPointerRef = {
                current: {
                    getPointerPosition: vi.fn(() => null),
                } as unknown as Konva.Stage,
            };

            const {result} = renderHook(() => useCanvasZoom(nullPointerRef));

            act(() => {
                result.current.handleWheel({
                    evt: new WheelEvent('wheel', {deltaY: -100}),
                    target: {} as Konva.Node,
                    currentTarget: {} as Konva.Node,
                });
            });

            // Scale and position should remain unchanged since pointer is null
            expect(result.current.scale).toBe(1);
            expect(result.current.position).toEqual({x: 0, y: 0});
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

    describe('with pan bounds', () => {
        test('when panBoundsConfig not provided, behavior is unchanged', () => {
            const {result} = renderHook(() => useCanvasZoom(stageRef));

            const dragTarget = {x: () => 150, y: () => 200} as unknown as Konva.Node;

            act(() => {
                result.current.handleDragEnd({
                    target: dragTarget,
                    currentTarget: dragTarget,
                });
            });

            expect(result.current.position).toEqual({x: 150, y: 200});
        });

        test('when position is within bounds, drag end keeps position unchanged', () => {
            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, DEFAULT_CONTAINER_SIZE)
            );

            const dragTarget = {x: () => 150, y: () => 200} as unknown as Konva.Node;

            act(() => {
                result.current.handleDragEnd({
                    target: dragTarget,
                    currentTarget: dragTarget,
                });
            });

            // 150 is within [50-1200=-1150, 1200-50=1150] → stays 150
            expect(result.current.position.x).toBe(150);
            expect(result.current.position.y).toBe(200);
        });

        test('when drag end goes too far left, position is clamped to minX', () => {
            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, DEFAULT_CONTAINER_SIZE)
            );

            const dragTarget = {x: () => -2000, y: () => -2000} as unknown as Konva.Node;

            act(() => {
                result.current.handleDragEnd({
                    target: dragTarget,
                    currentTarget: dragTarget,
                });
            });

            // minX = 50 - 1200 = -1150
            expect(result.current.position.x).toBe(-1150);
            expect(result.current.position.y).toBe(-750);
        });

        test('when drag end goes too far right, position is clamped to maxX', () => {
            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, DEFAULT_CONTAINER_SIZE)
            );

            const dragTarget = {x: () => 2000, y: () => 2000} as unknown as Konva.Node;

            act(() => {
                result.current.handleDragEnd({
                    target: dragTarget,
                    currentTarget: dragTarget,
                });
            });

            // maxX = 1200 - 50 = 1150
            expect(result.current.position.x).toBe(1150);
            // maxY = 900 - 50 = 850
            expect(result.current.position.y).toBe(850);
        });

        test('pan bounds respects different padding value', () => {
            const boundsWithLargePadding: PanBoundsConfig = {
                roomWidth: 1200,
                roomHeight: 800,
                padding: 100,
            };

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, boundsWithLargePadding, DEFAULT_CONTAINER_SIZE)
            );

            const dragTarget = {x: () => 2000, y: () => 2000} as unknown as Konva.Node;

            act(() => {
                result.current.handleDragEnd({
                    target: dragTarget,
                    currentTarget: dragTarget,
                });
            });

            // maxX = 1200 - 100 = 1100
            expect(result.current.position.x).toBe(1100);
            // maxY = 900 - 100 = 800
            expect(result.current.position.y).toBe(800);
        });

        test('clamping works during wheel zoom', () => {
            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, DEFAULT_CONTAINER_SIZE)
            );

            // First zoom in a bit
            for (let i = 0; i < 5; i++) {
                act(() => {
                    result.current.handleWheel({
                        evt: new WheelEvent('wheel', {deltaY: -100}),
                        target: {} as Konva.Node,
                        currentTarget: {} as Konva.Node,
                    });
                });
            }

            // Position should still be within pan bounds
            const {scale, ...position} = result.current.transformRef.current;
            const minX = 50 - 1200 * scale;
            const maxX = 1200 - 50;
            const minY = 50 - 800 * scale;
            const maxY = 900 - 50;

            expect(position.x).toBeGreaterThanOrEqual(Math.ceil(minX - 1)); // allow float rounding
            expect(position.x).toBeLessThanOrEqual(maxX);
            expect(position.y).toBeGreaterThanOrEqual(Math.ceil(minY - 1));
            expect(position.y).toBeLessThanOrEqual(maxY);
        });

        test('clamping during wheel zoom respects bounds at different scales', () => {
            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, DEFAULT_CONTAINER_SIZE)
            );

            // Zoom out significantly to make the room visible at small scale
            for (let i = 0; i < 10; i++) {
                act(() => {
                    result.current.handleWheel({
                        evt: new WheelEvent('wheel', {deltaY: 100}),
                        target: {} as Konva.Node,
                        currentTarget: {} as Konva.Node,
                    });
                });
            }

            const {scale, position} = result.current;
            const minX = 50 - 1200 * scale;
            const maxX = 1200 - 50;
            const minY = 50 - 800 * scale;
            const maxY = 900 - 50;

            expect(position.x).toBeGreaterThanOrEqual(Math.ceil(minX - 1));
            expect(position.x).toBeLessThanOrEqual(maxX);
            expect(position.y).toBeGreaterThanOrEqual(Math.ceil(minY - 1));
            expect(position.y).toBeLessThanOrEqual(maxY);
        });

        test('handleWheel does nothing when panBoundsConfig is provided but stageRef is null', () => {
            const nullRef = {current: null};
            const {result} = renderHook(() =>
                useCanvasZoom(nullRef, DEFAULT_PAN_BOUNDS, DEFAULT_CONTAINER_SIZE)
            );

            act(() => {
                result.current.handleWheel({
                    evt: new WheelEvent('wheel', {deltaY: -100}),
                    target: {} as Konva.Node,
                    currentTarget: {} as Konva.Node,
                });
            });

            expect(result.current.scale).toBe(1);
            expect(result.current.position).toEqual({x: 0, y: 0});
        });
    });

    // ── New zoom controls ──

    describe('zoomIn', () => {
        beforeEach(() => {
            mockRafImmediate();
        });

        afterEach(() => {
            restoreRaf();
        });

        test('increases scale on zoomIn', () => {
            const {result} = renderHook(() => useCanvasZoom(stageRef));

            act(() => {
                result.current.zoomIn();
            });

            // scale should increase (1 / 0.9 ≈ 1.111)
            expect(result.current.scale).toBeGreaterThan(1);
        });

        test('zoomIn clamps to MAX_ZOOM', () => {
            const {result} = renderHook(() => useCanvasZoom(stageRef));

            // Zoom in many times
            for (let i = 0; i < 50; i++) {
                act(() => {
                    result.current.zoomIn();
                });
            }

            expect(result.current.scale).toBeLessThanOrEqual(MAX_ZOOM);
        });

        test('zoomIn with containerSize and panBounds clamps position', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, containerSize, 900, 1305)
            );

            // Zoom in many times — position should stay within bounds
            for (let i = 0; i < 10; i++) {
                act(() => {
                    result.current.zoomIn();
                });
            }

            expect(result.current.scale).toBeGreaterThan(1);
            // Position should exist (not NaN)
            expect(result.current.position.x).not.toBeNaN();
            expect(result.current.position.y).not.toBeNaN();
        });

        test('zoomIn with containerSize but no panBoundsConfig does not clamp', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, undefined, containerSize, 900, 1305)
            );

            for (let i = 0; i < 5; i++) {
                act(() => {
                    result.current.zoomIn();
                });
            }

            expect(result.current.scale).toBeGreaterThan(1);
            expect(result.current.position.x).not.toBeNaN();
            expect(result.current.position.y).not.toBeNaN();
        });
    });

    describe('zoomOut', () => {
        beforeEach(() => {
            mockRafImmediate();
        });

        afterEach(() => {
            restoreRaf();
        });

        test('decreases scale on zoomOut', () => {
            const {result} = renderHook(() => useCanvasZoom(stageRef));

            act(() => {
                result.current.zoomOut();
            });

            // scale should decrease (1 * 0.9 = 0.9)
            expect(result.current.scale).toBeLessThan(1);
        });

        test('zoomOut clamps to MIN_ZOOM', () => {
            const {result} = renderHook(() => useCanvasZoom(stageRef));

            // Zoom out many times
            for (let i = 0; i < 50; i++) {
                act(() => {
                    result.current.zoomOut();
                });
            }

            expect(result.current.scale).toBeGreaterThanOrEqual(MIN_ZOOM);
        });

        test('zoomOut with containerSize and panBounds clamps position', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, containerSize, 900, 1305)
            );

            // Zoom out many times — position should stay within bounds
            for (let i = 0; i < 10; i++) {
                act(() => {
                    result.current.zoomOut();
                });
            }

            expect(result.current.scale).toBeLessThan(1);
            // Position should exist (not NaN)
            expect(result.current.position.x).not.toBeNaN();
            expect(result.current.position.y).not.toBeNaN();
        });

        test('zoomOut with containerSize but no panBoundsConfig does not clamp', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, undefined, containerSize, 900, 1305)
            );

            for (let i = 0; i < 5; i++) {
                act(() => {
                    result.current.zoomOut();
                });
            }

            expect(result.current.scale).toBeLessThan(1);
            expect(result.current.position.x).not.toBeNaN();
            expect(result.current.position.y).not.toBeNaN();
        });
    });

    describe('setZoom', () => {
        beforeEach(() => {
            mockRafImmediate();
        });

        afterEach(() => {
            restoreRaf();
        });

        test('setZoom sets exact scale', () => {
            const {result} = renderHook(() => useCanvasZoom(stageRef));

            act(() => {
                result.current.setZoom(2);
            });

            expect(result.current.scale).toBe(2);
        });

        test('setZoom clamps to MIN_ZOOM', () => {
            const {result} = renderHook(() => useCanvasZoom(stageRef));

            act(() => {
                result.current.setZoom(0);
            });

            expect(result.current.scale).toBe(MIN_ZOOM);
        });

        test('setZoom clamps to MAX_ZOOM', () => {
            const {result} = renderHook(() => useCanvasZoom(stageRef));

            act(() => {
                result.current.setZoom(10);
            });

            expect(result.current.scale).toBe(MAX_ZOOM);
        });

        test('setZoom with stageRef and containerSize calculates new position', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, containerSize, 900, 1305)
            );

            act(() => {
                result.current.setZoom(0.8);
            });

            // Scale should be set
            expect(result.current.scale).toBe(0.8);
            // Position should be updated from center-anchored zoom calculation
            expect(result.current.position.x).not.toBe(0);
            expect(result.current.position.y).not.toBe(0);
        });

        test('setZoom with containerSize but no panBoundsConfig does not clamp position', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, undefined, containerSize, 900, 1305)
            );

            act(() => {
                result.current.setZoom(1.5);
            });

            expect(result.current.scale).toBe(1.5);
            // Without panBoundsConfig, position is not clamped
            expect(result.current.position.x).not.toBeNaN();
            expect(result.current.position.y).not.toBeNaN();
        });

        test('setZoom with stageRef and containerSize clamps position', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, containerSize, 900, 1305)
            );

            act(() => {
                result.current.setZoom(1.5);
            });

            expect(result.current.scale).toBe(1.5);
            // Position should be valid
            expect(result.current.position.x).not.toBeNaN();
            expect(result.current.position.y).not.toBeNaN();
        });
    });

    describe('fitToScreen', () => {
        beforeEach(() => {
            mockRafImmediate();
        });

        afterEach(() => {
            restoreRaf();
        });

        test('fitToScreen does nothing when containerSize is undefined', () => {
            const {result} = renderHook(() => useCanvasZoom(stageRef));

            act(() => {
                result.current.fitToScreen();
            });

            // No container size = no change
            expect(result.current.scale).toBe(1);
        });

        test('fitToScreen calculates scale from container and room dimensions', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, containerSize, 900, 1305)
            );

            act(() => {
                result.current.fitToScreen();
            });

            // fitToScreen calculates: min(1200/900, 900/1305) * 0.9
            // = min(1.333..., 0.689...) * 0.9
            // = 0.689... * 0.9 = 0.621...
            const expected = Math.min(1200 / 900, 900 / 1305) * 0.9;
            const roundedExpected = Math.round(expected * 1000) / 1000;

            expect(Math.round(result.current.scale * 1000) / 1000).toBe(roundedExpected);
        });

        test('fitToScreen uses panBoundsConfig fallback when roomWidth/roomHeight are not provided', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, containerSize)
            );

            act(() => {
                result.current.fitToScreen();
            });

            // No explicit roomWidth/roomHeight — falls back to panBoundsConfig (1200x800)
            const expected = Math.min(1200 / 1200, 900 / 800) * 0.9;
            const roundedExpected = Math.round(expected * 1000) / 1000;
            expect(Math.round(result.current.scale * 1000) / 1000).toBe(roundedExpected);
        });

        test('fitToScreen uses hardcoded defaults when neither room dimensions nor panBoundsConfig are provided', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, undefined, containerSize)
            );

            act(() => {
                result.current.fitToScreen();
            });

            // No roomWidth, no panBoundsConfig — falls back to 900x1305
            const expected = Math.min(1200 / 900, 900 / 1305) * 0.9;
            const roundedExpected = Math.round(expected * 1000) / 1000;
            expect(Math.round(result.current.scale * 1000) / 1000).toBe(roundedExpected);
        });

        test('fitToScreen centers the room in the viewport', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, containerSize, 900, 1305)
            );

            act(() => {
                result.current.fitToScreen();
            });

            // Position should center the room:
            // x = (1200 - 900 * scale) / 2
            // y = (900 - 1305 * scale) / 2
            const scale = result.current.scale;
            const expectedX = (1200 - 900 * scale) / 2;
            const expectedY = (900 - 1305 * scale) / 2;

            expect(result.current.position.x).toBeCloseTo(expectedX, 0);
            expect(result.current.position.y).toBeCloseTo(expectedY, 0);
        });
    });

    describe('autoFit', () => {
        test('auto-fit fires on mount when containerSize and room dimensions are provided', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, undefined, containerSize, 900, 1305)
            );

            // Auto-fit should have fired and set the scale to fit the room
            const expectedScale = Math.min(1200 / 900, 900 / 1305) * 0.9;
            expect(result.current.scale).toBeCloseTo(expectedScale, 2);
            expect(result.current.position.x).not.toBe(0);
            expect(result.current.position.y).not.toBe(0);
        });

        test('a floor is never drawn before it fits, not even for one render', () => {
            const scales: number[] = [];

            renderHook(() => {
                const zoom = useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, DEFAULT_CONTAINER_SIZE, 2400, 1800);

                // What the canvas would get. Drawing a large floor at full size takes a phone longer than the rest of the page.
                useLayoutEffect(() => { scales.push(zoom.scale); });
            });

            expect(new Set(scales)).toEqual(new Set([0.45]));
        });

        test('auto-fit does NOT fire when containerSize is undefined', () => {
            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, undefined, undefined, 900, 1305)
            );

            // No container = no auto-fit
            expect(result.current.scale).toBe(1);
            expect(result.current.position).toEqual({x: 0, y: 0});
        });

        test('auto-fit does NOT fire when containerSize is zero-width', () => {
            const containerSize = {width: 0, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, undefined, containerSize, 900, 1305)
            );

            expect(result.current.scale).toBe(1);
        });

        test('auto-fit does NOT fire when roomWidth is undefined', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, undefined, containerSize, undefined, 1305)
            );

            expect(result.current.scale).toBe(1);
        });

        test('auto-fit does NOT fire when roomHeight is undefined', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, undefined, containerSize, 900, undefined)
            );

            expect(result.current.scale).toBe(1);
        });

        test('auto-fit sets relativeZoom to 0 (baseline)', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, undefined, containerSize, 900, 1305)
            );

            // After auto-fit, relativeZoom should be 0 (fittedScale / fittedScale - 1 = 0)
            expect(result.current.relativeZoom).toBe(0);
        });

        test('relativeZoom updates after zoom operations', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, undefined, containerSize, 900, 1305)
            );

            // After auto-fit, relativeZoom is 0
            expect(result.current.relativeZoom).toBe(0);

            mockRafImmediate();

            // Zoom in once
            act(() => {
                result.current.zoomIn();
            });

            // Scale should be larger than fitted scale, so relativeZoom > 0
            expect(result.current.relativeZoom).toBeGreaterThan(0);

            restoreRaf();
        });

        test('relativeZoom is negative when zoomed out from fitted baseline', () => {
            const containerSize = {width: 1200, height: 900};

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, undefined, containerSize, 900, 1305)
            );

            // After auto-fit, relativeZoom is 0
            expect(result.current.relativeZoom).toBe(0);

            mockRafImmediate();

            // Zoom out once
            act(() => {
                result.current.zoomOut();
            });

            // Scale should be smaller than fitted scale, so relativeZoom < 0
            expect(result.current.relativeZoom).toBeLessThan(0);

            restoreRaf();
        });

        test('relativeZoom resets to 0 after fitToScreen', () => {
            const containerSize = {width: 1200, height: 900};

            mockRafImmediate();

            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, containerSize, 900, 1305)
            );

            // Zoom in a few times
            for (let i = 0; i < 5; i++) {
                act(() => {
                    result.current.zoomIn();
                });
            }

            // Should be zoomed in
            expect(result.current.relativeZoom).toBeGreaterThan(0);

            // Fit to screen resets relativeZoom to 0
            act(() => {
                result.current.fitToScreen();
            });

            expect(result.current.relativeZoom).toBe(0);

            restoreRaf();
        });

        test('auto-fit fires only once despite re-renders', () => {
            const containerSize = {width: 1200, height: 900};

            const {result, rerender} = renderHook(
                (props: {cs?: {width: number; height: number}; rw?: number; rh?: number}) =>
                    useCanvasZoom(stageRef, undefined, props.cs, props.rw, props.rh),
                {initialProps: {cs: containerSize, rw: 900, rh: 1305}}
            );

            // Auto-fit fired on mount
            const scaleAfterMount = result.current.scale;
            expect(scaleAfterMount).not.toBe(1);

            // Re-render — auto-fit should NOT fire again
            rerender({cs: containerSize, rw: 900, rh: 1305});
            expect(result.current.scale).toBe(scaleAfterMount);
        });
    });

    describe('preview mode', () => {
        test('preserves the viewport center as the preview container changes size', () => {
            const initialContainer = {width: 1200, height: 900};

            const {result, rerender} = renderHook(
                (props: {cs?: {width: number; height: number}; pm?: boolean}) =>
                    useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, props.cs, 900, 1305, props.pm),
                {initialProps: {cs: initialContainer, pm: false}}
            );

            // Auto-fit should have fired on mount
            expect(result.current.scale).not.toBe(1);

            // Get the auto-fitted scale
            const autoScale = result.current.scale;

            // Change container size AND toggle preview mode — triggers centered position
            const newContainer = {width: 1400, height: 1000};
            rerender({cs: newContainer, pm: true});

            // In preview mode, position should be directly centered for the new container
            const expectedX = (1400 - 900 * autoScale) / 2;
            const expectedY = (1000 - 1305 * autoScale) / 2;

            expect(result.current.position.x).toBeCloseTo(expectedX, 0);
            expect(result.current.position.y).toBeCloseTo(expectedY, 0);

            rerender({cs: {...newContainer}, pm: true});
            expect(result.current.position.x).toBeCloseTo(expectedX, 0);
            expect(result.current.transformRef.current.x).toBeCloseTo(expectedX, 0);
            expect(result.current.transformRef.current.y).toBeCloseTo(expectedY, 0);
        });

        test('centering works without pan bounds config in preview mode', () => {
            const initialContainer = {width: 1200, height: 900};

            const {result, rerender} = renderHook(
                (props: {cs?: {width: number; height: number}; pm?: boolean}) =>
                    useCanvasZoom(stageRef, undefined, props.cs, 900, 1305, props.pm),
                {initialProps: {cs: initialContainer, pm: false}}
            );

            expect(result.current.scale).not.toBe(1);

            const autoScale = result.current.scale;

            const newContainer = {width: 1400, height: 1000};
            rerender({cs: newContainer, pm: true});

            // Without pan bounds, centering still happens directly
            const expectedX = (1400 - 900 * autoScale) / 2;
            const expectedY = (1000 - 1305 * autoScale) / 2;

            expect(result.current.position.x).toBeCloseTo(expectedX, 0);
            expect(result.current.position.y).toBeCloseTo(expectedY, 0);
        });

        test('exiting preview mode does not crash and keeps valid position', () => {
            const containerSize = {width: 1200, height: 900};

            const {result, rerender} = renderHook(
                (props: {cs?: {width: number; height: number}; pm?: boolean}) =>
                    useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, props.cs, 900, 1305, props.pm),
                {initialProps: {cs: containerSize, pm: true}}
            );

            // Exit preview mode
            rerender({cs: containerSize, pm: false});

            // Should still have a valid position (not NaN)
            expect(result.current.position.x).not.toBeNaN();
            expect(result.current.position.y).not.toBeNaN();
        });

        test('preserves the viewed point in preview without room dimensions', () => {
            const initialContainer = {width: 1200, height: 900};

            // No roomWidth/roomHeight or panBoundsConfig — falls back to 900x1305 defaults
            const {result, rerender} = renderHook(
                (props: {cs?: {width: number; height: number}; pm?: boolean}) =>
                    useCanvasZoom(stageRef, undefined, props.cs, undefined, undefined, props.pm),
                {initialProps: {cs: initialContainer, pm: false}}
            );

            // Auto-fit doesn't fire without room dimensions
            expect(result.current.scale).toBe(1);
            act(() => result.current.updatePanBy(25, -10));
            const previous = result.current.position;

            const newContainer = {width: 1400, height: 1000};
            rerender({cs: newContainer, pm: true});

            const expectedX = previous.x + 100;
            const expectedY = previous.y + 50;

            expect(result.current.position.x).toBeCloseTo(expectedX, 0);
            expect(result.current.position.y).toBeCloseTo(expectedY, 0);
        });
    });

    describe('updatePanBy', () => {
        test('applies delta without changing scale', () => {
            const {result} = renderHook(() => useCanvasZoom(stageRef));

            mockRafImmediate();

            act(() => {
                result.current.setZoom(1.5);
            });

            act(() => {
                result.current.updatePanBy(25, -10);
            });

            expect(result.current.scale).toBe(1.5);
            expect(result.current.position).toEqual({x: 25, y: -10});

            restoreRaf();
        });

        test('clamps panned position when bounds and container size are valid', () => {
            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, DEFAULT_CONTAINER_SIZE)
            );

            act(() => {
                result.current.updatePanBy(5000, 5000);
            });

            expect(result.current.scale).toBe(1);
            expect(result.current.position).toEqual({x: 1150, y: 850});
        });

        test('does not clamp when container size is invalid', () => {
            const {result} = renderHook(() =>
                useCanvasZoom(stageRef, DEFAULT_PAN_BOUNDS, {width: 0, height: 900})
            );

            act(() => {
                result.current.updatePanBy(5000, 5000);
            });

            expect(result.current.position).toEqual({x: 5000, y: 5000});
        });
    });
});

test('a booking that arrives while somebody scrolls does not jump back to the old zoom', () => {
    const stage = {current: createMockStage()};
    const {result, rerender, unmount} = renderHook(() => useCanvasZoom(stage));

    act(() => result.current.handleWheel({evt: new WheelEvent('wheel', {deltaY: -100}), target: {} as Konva.Node, currentTarget: {} as Konva.Node}));
    const zoomed = result.current.transformRef.current.scale;

    vi.mocked(stage.current.setAttrs).mockClear();
    rerender();
    expect(stage.current.setAttrs).toHaveBeenCalledWith(expect.objectContaining({scaleX: zoomed}));
    unmount();
});
