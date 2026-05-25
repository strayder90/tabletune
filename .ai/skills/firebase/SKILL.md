# Firebase Skill

> Firebase 12 Auth + Firestore patterns for this project.

## Core Rule

**NEVER** import Firebase SDK directly in components or pages. Always go through the service layer.

```
Component → Hook → Thunk (Redux) → Service → Firebase SDK
```

## Firebase Initialization

Only in `src/firebase/firebase.ts`:

```ts
import {initializeApp} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import {getFirestore} from 'firebase/firestore';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export {app, auth, db};
```

Config comes from environment variables via `src/firebase/config.ts` (`VITE_FIREBASE_*`).

## Service Layer Pattern

Services live in `modules/<feature>/services/`:

```ts
import {signInWithEmailAndPassword} from 'firebase/auth';
import {auth} from '@/firebase/firebase';
import type {User as AuthUser} from '@redux/types';

export class AuthorizationServiceError extends Error {
    public readonly code: string;
    constructor(code: string, message: string) {
        super(message);
        this.name = 'AuthorizationServiceError';
        this.code = code;
    }
}

export async function loginUser(email: string, password: string): Promise<UserCredential> {
    try {
        return await signInWithEmailAndPassword(auth, email, password);
    } catch (error: unknown) {
        throw mapToAuthorizationServiceError(error);
    }
}
```

Key rules:
- Map Firebase types to app types before returning (never leak SDK types).
- Throw typed errors (`AuthorizationServiceError`) with human-readable messages.
- Import `auth`/`db` from `@/firebase/firebase`, not from `firebase/` modules directly.

## Auth State Listener

Single listener at app startup via `AuthStateBootstrap`:

```ts
// modules/authorization/components/AuthStateBootstrap.tsx
useEffect(() => {
    void dispatch(initializeAuthState());
    return () => { teardownAuthStateListener(); };
}, [dispatch]);
```

The thunk wraps `onAuthStateChanged` and dispatches `login`/`logout` to Redux.

## Error Code Mapping

Known Firebase auth errors mapped to readable messages:

| Firebase Code               | Message                          |
|-----------------------------|----------------------------------|
| `auth/email-already-in-use` | This email is already registered |
| `auth/wrong-password`       | Incorrect password               |
| `auth/user-not-found`       | No account exists                |
| `auth/invalid-email`        | The email format is invalid      |
| `auth/invalid-credential`   | Invalid email or password        |
| `auth/too-many-requests`    | Too many attempts, wait          |

## Firestore

Currently used for user profile creation on registration:

```ts
await setDoc(doc(db, 'users', user.uid), {
    uid: user.uid,
    email: user.email,
    createdAt: serverTimestamp(),
});
```
