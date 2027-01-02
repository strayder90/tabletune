import {expect, test} from 'vitest';

test('removes all action parameters from browser history and hands them off only once', async () => {
    history.replaceState(null, '', '/auth/action/?oobCode=example#discard');
    const {takeEmailAction} = await import('@/emailActionEntry');

    expect(location.href).toBe(location.origin + '/auth/action');
    expect(takeEmailAction()).toBe('?oobCode=example');
    expect(takeEmailAction()).toBe('');
    history.replaceState(null, '', '/');
});
