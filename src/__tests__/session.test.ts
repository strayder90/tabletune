import {expect, test, vi} from 'vitest';

const {startSession} = vi.hoisted(() => ({startSession: vi.fn()}));

vi.mock('@modules/authorization/services/startSession', () => ({startSession}));

test('one session watches the same store and data cache that the pages use, however often it is asked for', async () => {
    await import('../session');
    await import('../session');
    const {store} = await import('@redux/store');
    const {queryClient} = await import('@utils/react-query/queryClient');

    expect(startSession).toHaveBeenCalledOnce();
    expect(startSession.mock.lastCall![0]).toBe(store);
    expect(startSession.mock.lastCall![1]).toBe(queryClient);
});
