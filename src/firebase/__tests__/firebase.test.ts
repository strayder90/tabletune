import {browserLocalPersistence, browserSessionPersistence, indexedDBLocalPersistence} from 'firebase/auth';
import {afterEach, expect, test, vi} from 'vitest';

const initializeAuth = vi.hoisted(() => vi.fn(() => ({})));

vi.unmock('@/firebase/firebase');
vi.mock('firebase/auth', async (importOriginal) => ({...await importOriginal<object>(), initializeAuth}));

afterEach(() => {
    vi.unstubAllEnvs();
});

test('looks for the session where earlier versions of the app stored it, so an update logs nobody out', async () => {
    vi.stubEnv('VITE_USE_FIREBASE_EMULATORS', 'false');
    await import('@/firebase/firebase');

    expect(initializeAuth).toHaveBeenCalledWith(expect.anything(), {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
    });
});
