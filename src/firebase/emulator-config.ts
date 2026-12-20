export const useFirebaseEmulators = import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';

if (useFirebaseEmulators && !import.meta.env.DEV) {
    throw new Error('Firebase emulators are available only in the local development server.');
}

export function assertLocalEmulatorBrowser(): void {
    if (typeof window === 'undefined' || !['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) {
        throw new Error('Open the local emulator application through localhost.');
    }
}
