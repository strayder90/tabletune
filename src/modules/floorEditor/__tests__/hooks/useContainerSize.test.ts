import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';

import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';

describe('useContainerSize', () => {
    let mockObserve: ReturnType<typeof vi.fn>;
    let mockDisconnect: ReturnType<typeof vi.fn>;
    let mockUnobserve: ReturnType<typeof vi.fn>;
    let resizeObserverCallback: ResizeObserverCallback;

    beforeEach(() => {
        mockObserve = vi.fn();
        mockDisconnect = vi.fn();
        mockUnobserve = vi.fn();
        resizeObserverCallback = vi.fn() as unknown as ResizeObserverCallback;

        class MockResizeObserver {
            public observe: ReturnType<typeof vi.fn>;
            public disconnect: ReturnType<typeof vi.fn>;
            public unobserve: ReturnType<typeof vi.fn>;

            public constructor(callback: ResizeObserverCallback) {
                resizeObserverCallback = callback;
                this.observe = mockObserve;
                this.disconnect = mockDisconnect;
                this.unobserve = mockUnobserve;
            }
        }

        vi.stubGlobal('ResizeObserver', MockResizeObserver);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    test('returns {width: 0, height: 0} and a ref callback initially', () => {
        const {result} = renderHook(() => useContainerSize());

        expect(result.current.width).toBe(0);
        expect(result.current.height).toBe(0);
        expect(typeof result.current.ref).toBe('function');
    });

    test('keeps canvas measurements stable through unrelated renders and publishes actual resizes', () => {
        const {result, rerender} = renderHook(() => useContainerSize());
        const element = document.createElement('div');
        const resize = (width: number) => act(() => resizeObserverCallback(
            [{contentRect: {width, height: 600}} as ResizeObserverEntry], null as unknown as ResizeObserver));

        act(() => result.current.ref(element));
        resize(900);
        const before = result.current;

        rerender();
        resize(900);
        expect(result.current).toBe(before);
        resize(700);
        expect(result.current.width).toBe(700);
    });

    test('creates ResizeObserver and observes element when ref callback is called with element', () => {
        const element = document.createElement('div');
        const {result} = renderHook(() => useContainerSize());

        act(() => {
            result.current.ref(element);
        });

        expect(mockObserve).toHaveBeenCalledWith(element);
    });

    test('knows the size at once, without the padding, so nothing is drawn into an empty place first', () => {
        const element = document.createElement('div');

        element.style.padding = '10px 20px';
        vi.spyOn(element, 'clientWidth', 'get').mockReturnValue(390);
        vi.spyOn(element, 'clientHeight', 'get').mockReturnValue(600);
        document.body.append(element);
        const {result} = renderHook(() => useContainerSize());

        act(() => {
            result.current.ref(element);
        });
        element.remove();

        expect(result.current).toMatchObject({width: 350, height: 580});
    });

    test('observer callback updates dimensions when resize occurs', () => {
        const element = document.createElement('div');
        const {result} = renderHook(() => useContainerSize());

        act(() => {
            result.current.ref(element);
        });

        act(() => {
            resizeObserverCallback(
                [{contentRect: {width: 1024, height: 768}} as ResizeObserverEntry],
                null as unknown as ResizeObserver
            );
        });

        expect(result.current.width).toBe(1024);
        expect(result.current.height).toBe(768);
    });

    test.each([
        ['growing', 1100, 1100],
        ['shrinking', 700, 900],
    ])('changes size once while a side panel moves and the canvas is %s', (_, target, during) => {
        vi.useFakeTimers();
        const element = document.createElement('div');
        const resize = (width: number) => act(() => resizeObserverCallback(
            [{contentRect: {width, height: 600}} as ResizeObserverEntry], null as unknown as ResizeObserver));
        const {result} = renderHook(() => useContainerSize());

        element.getBoundingClientRect = () => ({width: target}) as DOMRect;
        act(() => result.current.ref(element));
        resize(900);
        act(() => result.current.holdWidth(target, 220));
        expect(result.current).toMatchObject({width: during, held: true});
        resize(850);
        expect(result.current.width).toBe(during);
        act(() => {vi.runAllTimers();});
        expect(result.current).toMatchObject({width: target, held: false});
        vi.useRealTimers();
    });

    test('disconnects observer on unmount', () => {
        const element = document.createElement('div');
        const {result, unmount} = renderHook(() => useContainerSize());

        act(() => {
            result.current.ref(element);
        });

        unmount();

        expect(mockDisconnect).toHaveBeenCalledTimes(1);
    });

    test('disconnects observer when ref callback is called with null', () => {
        const element = document.createElement('div');
        const {result} = renderHook(() => useContainerSize());

        act(() => {
            result.current.ref(element);
        });

        act(() => {
            result.current.ref(null);
        });

        expect(mockDisconnect).toHaveBeenCalledTimes(1);
    });

    test('re-observes when ref callback is called with a new element', () => {
        const element1 = document.createElement('div');
        const element2 = document.createElement('div');
        const {result} = renderHook(() => useContainerSize());

        act(() => {
            result.current.ref(element1);
        });

        act(() => {
            result.current.ref(element2);
        });

        // Should disconnect from first element
        expect(mockDisconnect).toHaveBeenCalledTimes(1);
        // Should observe the new element
        expect(mockObserve).toHaveBeenLastCalledWith(element2);
    });

    test('does not create ResizeObserver when ref callback is never called', () => {
        renderHook(() => useContainerSize());

        expect(mockObserve).not.toHaveBeenCalled();
    });

    test('ignores observer callback when entry is undefined', () => {
        const element = document.createElement('div');
        const {result} = renderHook(() => useContainerSize());

        act(() => {
            result.current.ref(element);
        });

        act(() => {
            resizeObserverCallback(
                [],
                null as unknown as ResizeObserver
            );
        });

        // Size should remain 0x0 since no entry was provided
        expect(result.current.width).toBe(0);
        expect(result.current.height).toBe(0);
    });

    test('avoids unnecessary re-renders when size has not changed', () => {
        const element = document.createElement('div');
        const {result} = renderHook(() => useContainerSize());

        act(() => {
            result.current.ref(element);
        });

        // Set initial size
        act(() => {
            resizeObserverCallback(
                [{contentRect: {width: 800, height: 600}} as ResizeObserverEntry],
                null as unknown as ResizeObserver
            );
        });

        expect(result.current.width).toBe(800);
        expect(result.current.height).toBe(600);

        // Notify with the same size — should not trigger a re-render that changes values
        act(() => {
            resizeObserverCallback(
                [{contentRect: {width: 800, height: 600}} as ResizeObserverEntry],
                null as unknown as ResizeObserver
            );
        });

        expect(result.current.width).toBe(800);
        expect(result.current.height).toBe(600);
    });

    test('a second move of the panel takes over from the first, and none goes on after the canvas is gone', () => {
        vi.useFakeTimers();
        const element = document.createElement('div');
        const {result, unmount} = renderHook(() => useContainerSize());

        act(() => result.current.ref(element));
        act(() => resizeObserverCallback([{contentRect: {width: 900, height: 600}} as ResizeObserverEntry], null as unknown as ResizeObserver));
        act(() => result.current.holdWidth(1000, 200));
        act(() => {vi.advanceTimersByTime(150);});
        act(() => result.current.holdWidth(1100, 200));
        act(() => {vi.advanceTimersByTime(150);});
        expect(result.current).toMatchObject({width: 1100, held: true});
        act(() => {vi.advanceTimersByTime(100);});
        // The element has no size of its own here, so the last known width stays.
        expect(result.current).toMatchObject({width: 1100, held: false});
        act(() => result.current.holdWidth(1200, 200));
        unmount();
        expect(vi.getTimerCount()).toBe(0);
        vi.useRealTimers();
    });
});
