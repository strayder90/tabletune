import {act, renderHook} from '@testing-library/react';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';

import {useNow} from '@/hooks/useNow';

const minute = 60_000;
const quarterPast = Math.ceil(Date.now() / (15 * minute)) * 15 * minute;

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

test('ticks exactly on the minute, whenever the page was opened', () => {
    vi.setSystemTime(quarterPast - 17_300);
    const {result} = renderHook(() => useNow());

    act(() => vi.advanceTimersByTime(17_299));
    expect(result.current).toBeLessThan(quarterPast);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(quarterPast);
    act(() => vi.advanceTimersByTime(30_000));
    expect(result.current).toBe(quarterPast + 30_000);
});

test('catches up at once when the page becomes visible again', () => {
    vi.setSystemTime(quarterPast - 10 * minute);
    const {result} = renderHook(() => useNow());

    vi.setSystemTime(quarterPast);
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(result.current).toBe(quarterPast);
});

test('does not wake up a page that was put away', () => {
    vi.setSystemTime(quarterPast - 10 * minute);
    const {result} = renderHook(() => useNow());
    const before = result.current;
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);

    vi.setSystemTime(quarterPast);
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(result.current).toBe(before);
    hidden.mockRestore();
});
