import React from 'react';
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

    test('returns {width: 0, height: 0} initially when ref is null', () => {
        const ref = {current: null};
        const {result} = renderHook(() => useContainerSize(ref));

        expect(result.current).toEqual({width: 0, height: 0});
    });

    test('creates ResizeObserver and observes the element on mount', () => {
        const element = document.createElement('div');
        const ref = {current: element};

        renderHook(() => useContainerSize(ref));

        expect(mockObserve).toHaveBeenCalledWith(element);
    });

    test('observer callback updates dimensions when resize occurs', () => {
        const element = document.createElement('div');
        const ref = {current: element};

        const {result} = renderHook(() => useContainerSize(ref));

        act(() => {
            resizeObserverCallback(
                [{contentRect: {width: 1024, height: 768}} as ResizeObserverEntry],
                null as unknown as ResizeObserver
            );
        });

        expect(result.current).toEqual({width: 1024, height: 768});
    });

    test('disconnects observer on unmount', () => {
        const element = document.createElement('div');
        const ref = {current: element};

        const {unmount} = renderHook(() => useContainerSize(ref));

        unmount();

        expect(mockDisconnect).toHaveBeenCalledTimes(1);
    });

    test('does not create ResizeObserver when ref is null', () => {
        const ref = {current: null};

        renderHook(() => useContainerSize(ref));

        expect(mockObserve).not.toHaveBeenCalled();
    });

    test('does not create ResizeObserver when ref.current is null after mount', () => {
        const ref = React.createRef<HTMLDivElement>();

        renderHook(() => useContainerSize(ref));

        expect(mockObserve).not.toHaveBeenCalled();
    });

    test('ignores observer callback when entry is undefined', () => {
        const element = document.createElement('div');
        const ref = {current: element};

        const {result} = renderHook(() => useContainerSize(ref));

        act(() => {
            resizeObserverCallback(
                [],
                null as unknown as ResizeObserver
            );
        });

        // Size should remain 0x0 since no entry was provided
        expect(result.current).toEqual({width: 0, height: 0});
    });
});
