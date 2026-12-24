export const useFirebaseEmulators = import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';

if (useFirebaseEmulators && !import.meta.env.DEV) {
    throw new Error('Firebase emulators are available only in the local development server.');
}

/**
 * A browser opens at most six connections to one address over plain HTTP, and the emulator speaks nothing else. Firestore
 * keeps one open per page, also for tabs in the background and for pages kept for the Back button, so after a few of them
 * the next read would wait forever. Every page therefore gets an address of its own; browsers send `*.localhost` to this
 * computer. The live Firestore uses HTTP/2, which has no such limit.
 */
export function createFirestoreEmulatorHost(): string {
    return `page-${crypto.randomUUID()}.localhost`;
}

export function assertLocalEmulatorBrowser(): void {
    if (typeof window === 'undefined' || !['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) {
        throw new Error('Open the local emulator application through localhost.');
    }
}
