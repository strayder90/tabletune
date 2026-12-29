import {renderHook} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

let now = 0;

/** Shows a loader at one moment and takes it away at another. Tells whether it was there at once. */
async function showLoader(from: number, until: number): Promise<boolean> {
    const {useLoaderEntrance} = await import('@modules/app/hooks/useLoaderEntrance');

    now = from;
    const {result, unmount} = renderHook(() => useLoaderEntrance());

    now = until;
    unmount();

    return !('animation' in result.current);
}

describe('useLoaderEntrance', () => {
    beforeEach(() => {
        // Every test is a new start of the app.
        vi.resetModules();
        vi.spyOn(performance, 'now').mockImplementation(() => now);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    test('takes over from the loader of index.html without a gap', async () => {
        expect(await showLoader(900, 950)).toBe(true);
    });

    test('stays away during a short wait, also when several follow each other', async () => {
        await showLoader(900, 1000);

        expect(await showLoader(5000, 5200)).toBe(false);
        expect(await showLoader(5210, 5400)).toBe(false);
    });

    test('is there at once when it carries on a wait that already shows one', async () => {
        await showLoader(900, 1000);

        expect(await showLoader(5000, 5600)).toBe(false);
        expect(await showLoader(5610, 5650)).toBe(true);
        expect(await showLoader(5660, 6000)).toBe(true);
        expect(await showLoader(9000, 9100)).toBe(false);
    });

    test('is there at once when React draws it before it takes the last one away', async () => {
        await showLoader(900, 1000);
        const {useLoaderEntrance} = await import('@modules/app/hooks/useLoaderEntrance');

        now = 5000;
        const first = renderHook(() => useLoaderEntrance());

        now = 5600;
        const second = renderHook(() => useLoaderEntrance());

        first.unmount();
        expect(first.result.current).toHaveProperty('animation');
        expect(second.result.current).not.toHaveProperty('animation');
        second.unmount();
    });
});
