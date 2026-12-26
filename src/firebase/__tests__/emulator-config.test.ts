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
