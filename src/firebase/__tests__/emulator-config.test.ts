import {afterEach, describe, expect, test, vi} from 'vitest';

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
});

describe('local Firebase emulator configuration', () => {
    test('uses the fixed demo project only when explicitly enabled', async () => {
        vi.stubEnv('VITE_USE_FIREBASE_EMULATORS', 'true');
        vi.stubEnv('DEV', true);
        const {firebaseConfig} = await import('../config');

        expect(firebaseConfig.projectId).toBe('demo-tabletune');
    });

    test.each([['is missing', undefined], ['holds only spaces', '   ']])('a build whose API key %s stops and names the variable', async (_, value) => {
        vi.stubEnv('VITE_USE_FIREBASE_EMULATORS', 'false');
        vi.stubEnv('VITE_FIREBASE_API_KEY', value);

        await expect(import('../config')).rejects.toThrow('Missing required Firebase environment variable: VITE_FIREBASE_API_KEY');
    });

    test('a released app talks to the project named in its own settings', async () => {
        vi.stubEnv('VITE_USE_FIREBASE_EMULATORS', 'false');
        vi.stubEnv('VITE_FIREBASE_PROJECT_ID', ' my-project ');
        const {firebaseConfig} = await import('../config');

        expect(firebaseConfig.projectId).toBe('my-project');
    });

    test('rejects emulator mode in production builds', async () => {
        vi.stubEnv('VITE_USE_FIREBASE_EMULATORS', 'true');
        vi.stubEnv('DEV', false);

        await expect(import('../emulator-config')).rejects.toThrow('local development server');
    });

    test('gives every page its own Firestore address, so open pages cannot use up its connections', async () => {
        const {createFirestoreEmulatorHost} = await import('../emulator-config');
        const hosts = [createFirestoreEmulatorHost(), createFirestoreEmulatorHost()];

        expect(new Set(hosts).size).toBe(2);
        expect(hosts.every((host) => host.endsWith('.localhost'))).toBe(true);
    });

    test('only accepts loopback browser addresses', async () => {
        const {assertLocalEmulatorBrowser} = await import('../emulator-config');

        for (const hostname of ['localhost', '127.0.0.1', '[::1]']) {
            vi.stubGlobal('window', {location: {hostname}});
            expect(() => assertLocalEmulatorBrowser()).not.toThrow();
        }
        vi.stubGlobal('window', {location: {hostname: 'example.com'}});
        expect(() => assertLocalEmulatorBrowser()).toThrow('localhost');
    });
});
