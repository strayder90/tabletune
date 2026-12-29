import {afterEach, describe, expect, test, vi} from 'vitest';

import {whenIdle} from '@utils/idle';

describe('whenIdle', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    test('waits until the browser has time', async () => {
        const idle = vi.fn((callback: () => void) => { callback(); });

        vi.stubGlobal('requestIdleCallback', idle);
        await whenIdle();
        expect(idle).toHaveBeenCalledTimes(1);
    });

    test('goes on after a short pause on an iPhone, which cannot tell', async () => {
        vi.useFakeTimers();
        vi.stubGlobal('requestIdleCallback', undefined);
        Reflect.deleteProperty(window, 'requestIdleCallback');
        const done = vi.fn();

        void whenIdle().then(done);
        await vi.advanceTimersByTimeAsync(100);
        expect(done).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(200);
        expect(done).toHaveBeenCalled();
    });
});
