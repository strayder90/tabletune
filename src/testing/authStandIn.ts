interface Account {
    uid: string;
    password: string;
    /** Why Firebase refuses this login, whatever the password. */
    refusal?: string;
}

interface SignedIn {
    uid: string;
    email: string;
    displayName: null;
}

type Listener = (user: SignedIn | null) => void;

const refuse = (code: string) => Object.assign(new Error(code), {code});

/**
 * Firebase's logins in memory: who has one, who is signed in on this browser and who listens. Like the real one, it remembers
 * who was signed in when the app opens again, and tells every listener about it a moment later. `auth` is the one the app asks.
 */
export function createAuthStandIn(auth: object) {
    const accounts = new Map<string, Account>();
    const listeners = new Set<Listener>();
    let isHeld = false;
    let signOutRefusal: string | null = null;

    let signedIn: SignedIn | null = null;

    const current = () => signedIn;
    const tell = () => { for (const listener of [...listeners]) listener(current()); };

    function become(email: string | null) {
        const account = email && accounts.get(email);

        signedIn = account ? {uid: account.uid, email, displayName: null} : null;
        Object.assign(auth, {currentUser: signedIn});
        tell();
    }

    function check(email: string, password: string) {
        const account = accounts.get(email);

        if (!account) throw refuse('auth/user-not-found');

        if (account.refusal) throw refuse(account.refusal);

        if (account.password !== password) throw refuse('auth/wrong-password');

        return account;
    }

    Object.assign(auth, {currentUser: null});

    return {
        /** What `firebase/auth` offers to the app. */
        sdk: {
            onAuthStateChanged: (_auth: unknown, listener: Listener) => {
                listeners.add(listener);
                queueMicrotask(() => { if (!isHeld && listeners.has(listener)) listener(current()); });

                return () => { listeners.delete(listener); };
            },
            signInWithEmailAndPassword: async (_auth: unknown, email: string, password: string) => {
                check(email, password);
                become(email);

                return {user: current()};
            },
            signOut: async () => {
                if (signOutRefusal) throw refuse(signOutRefusal);

                become(null);
            },
            reauthenticateWithCredential: async (_user: unknown, {email, password}: {email: string; password: string}) => { check(email, password); },
            updatePassword: async ({email}: {email: string}, password: string) => { accounts.get(email)!.password = password; },
        },
        opensWith: (email: string, password: string) => accounts.get(email)?.password === password,
        addLogin: (email: string, account: Account) => { accounts.set(email, account); },
        /** Signed in on this browser from an earlier visit, or another account that takes over. Without an address the session has ended. */
        remember: become,
        /** Firebase does not say who is signed in until `answer`. */
        hold: () => { isHeld = true; },
        answer: () => {
            isHeld = false;
            tell();
        },
        refuseSignOut: (code: string | null) => { signOutRefusal = code; },
    };
}

export type AuthStandIn = ReturnType<typeof createAuthStandIn>;

/** What `vi.mock('firebase/auth')` gives back: every call goes to the logins that the test has at that moment. */
export function standInForAuth(world: {logins: unknown}) {
    const names = ['onAuthStateChanged', 'signInWithEmailAndPassword', 'signOut', 'reauthenticateWithCredential', 'updatePassword'] as const;

    return {
        ...Object.fromEntries(names.map((name) =>
            [name, (...args: unknown[]) => ((world.logins as AuthStandIn).sdk[name] as (...all: unknown[]) => unknown)(...args)])),
        EmailAuthProvider: {credential: (email: string, password: string) => ({email, password})},
    };
}
