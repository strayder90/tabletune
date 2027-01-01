import {deleteApp, getApps} from 'firebase/app';
import {browserLocalPersistence, browserSessionPersistence, indexedDBLocalPersistence} from 'firebase/auth';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';

const {initializeAuth, connectAuthEmulator, connectFirestoreEmulator, getFirestore} = vi.hoisted(() => ({
    initializeAuth: vi.fn(() => ({})),
    connectAuthEmulator: vi.fn(),
    connectFirestoreEmulator: vi.fn(),
    getFirestore: vi.fn(() => ({})),
}));

vi.unmock('@/firebase/firebase');
vi.mock('firebase/auth', async (importOriginal) => ({...await importOriginal<object>(), initializeAuth, connectAuthEmulator}));
vi.mock('firebase/firestore', async (importOriginal) => ({...await importOriginal<object>(), getFirestore, connectFirestoreEmulator}));

beforeEach(async () => {
    await Promise.all(getApps().map(deleteApp));
    vi.resetModules();
    vi.clearAllMocks();
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

test('looks for the session where earlier versions of the app stored it, so an update logs nobody out', async () => {
    vi.stubEnv('VITE_USE_FIREBASE_EMULATORS', 'false');
    await import('@/firebase/firebase');

    expect(connectAuthEmulator).not.toHaveBeenCalled();
    expect(connectFirestoreEmulator).not.toHaveBeenCalled();
    expect(initializeAuth).toHaveBeenCalledWith(expect.anything(), {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
    });
});

test('with emulators both the login and the data stay on this computer', async () => {
    vi.stubEnv('VITE_USE_FIREBASE_EMULATORS', 'true');
    vi.stubEnv('DEV', true);
    const {auth, db} = await import('@/firebase/firebase');

    expect(connectAuthEmulator).toHaveBeenCalledExactlyOnceWith(auth, 'http://127.0.0.1:9099', expect.anything());
    expect(connectFirestoreEmulator).toHaveBeenCalledExactlyOnceWith(db, expect.stringMatching(/\.localhost$/), 8080);
});

test('refuses emulators at an address other people can open, before anything connects', async () => {
    vi.stubEnv('VITE_USE_FIREBASE_EMULATORS', 'true');
    vi.stubEnv('DEV', true);
    vi.stubGlobal('window', {location: {hostname: 'app.example.com'}});

    await expect(import('@/firebase/firebase')).rejects.toThrow('localhost');
    expect(initializeAuth).not.toHaveBeenCalled();
});
