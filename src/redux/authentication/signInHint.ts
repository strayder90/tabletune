/** The name redux-persist once gave it, so that whoever was signed in then still counts. The user stood there too and is overwritten. */
const KEY = 'persist:authentication';

/**
 * Whether somebody was signed in on this browser before. Only decides which code to fetch and what to show first:
 * Firebase alone decides who gets in. `index.html` reads it as well.
 */
export function readSignInHint(): boolean {
    try {
        const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}') as {isAuthenticated?: string};

        return stored.isAuthenticated === 'true';
    } catch {
        // Without access to the storage everybody starts as a guest.
        return false;
    }
}

/** Only for an answer from Firebase. */
export function saveSignInHint(isSignedIn: boolean): void {
    try {
        localStorage.setItem(KEY, JSON.stringify({isAuthenticated: String(isSignedIn)}));
    } catch {
        // The next start shows the login form for a moment.
    }
}

/** The hint of the visit before this one. */
export const wasSignedIn = readSignInHint();
