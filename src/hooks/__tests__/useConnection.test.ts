import {act, renderHook} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {LOST_AFTER_MS, useConnection} from '@/hooks/useConnection';

let isOnline = true;

function setOnline(next: boolean) {
    isOnline = next;
    act(() => { window.dispatchEvent(new Event(next ? 'online' : 'offline')); });
}

describe('useConnection', () => {
    beforeEach(() => {
        isOnline = true;
        vi.useFakeTimers();
        vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => isOnline);
    });
    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    test('a loss of a moment is not worth a word, and the next one is counted anew', () => {
        const {result} = renderHook(() => useConnection());

        setOnline(false);
        act(() => { vi.advanceTimersByTime(LOST_AFTER_MS - 1); });
        setOnline(true);
        setOnline(false);
        act(() => { vi.advanceTimersByTime(LOST_AFTER_MS - 1); });
        expect(result.current).toBe('ok');

        act(() => { vi.advanceTimersByTime(1); });
        expect(result.current).toBe('offline');
    });

    test('is over as soon as the device is back', () => {
        const {result} = renderHook(() => useConnection());

        setOnline(false);
        act(() => { vi.advanceTimersByTime(LOST_AFTER_MS); });
        setOnline(true);
        expect(result.current).toBe('ok');
    });
});
