# Firebase Integration

## Initialization

Firebase is initialized in `src/firebase/` and only there.

### firebase.ts
```ts
import {initializeApp} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import {getFirestore} from 'firebase/firestore';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export {app, auth, db};
```

### config.ts
Reads env vars via `import.meta.env` using a `getRequiredEnvVar` helper that throws if a variable is missing.

Required variables: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`.

## Service Layer (src/modules/authorization/services/authService.ts)

Firebase SDK is **never** imported directly in components or pages. All Firebase interactions go through this service layer.

### Exported Functions

| Function                          | Purpose                               |
|-----------------------------------|---------------------------------------|
| `registerUser(email, password)`   | Creates auth user + Firestore profile |
| `loginUser(email, password)`      | Signs in with email/password          |
| `logoutUser()`                    | Signs out current user                |
| `getCurrentUser()`                | Returns current FirebaseUser or null  |
| `subscribeToAuthState(callback)`  | Wraps `onAuthStateChanged` listener   |
| `mapFirebaseUserToAuthUser(user)` | Maps FirebaseUser → app User type     |

### Error Handling

Firebase auth errors are mapped to human-readable messages:

```ts
class AuthorizationServiceError extends Error {
    code: string;
}
```

Error codes mapped: `auth/email-already-in-use`, `auth/wrong-password`, `auth/user-not-found`, `auth/invalid-email`, `auth/invalid-credential`, `auth/too-many-requests`.

Unrecognized errors fall back to: `"Authentication failed. Please try again."`

### Type Mapping

```ts
// Firebase SDK types used in service ONLY
import type {User, UserCredential} from 'firebase/auth';

// App types used everywhere else
import type {User as AuthUser} from '@redux/types';

// Mapping function
function mapFirebaseUserToAuthUser(user: User): AuthUser {
    return {
        uid: user.uid,
        email: user.email,
        name: user.displayName,
    };
}
```

## Auth State Listener

A single `onAuthStateChanged` listener is set up at app startup in `AuthStateBootstrap.tsx` and syncs to Redux:

```
AuthStateBootstrap (mount)
  → dispatch(initializeAuthState())
      → subscribeToAuthState(callback)
          → onAuthStateChanged fires
              → user exists: dispatch(login(mappedUser))
              → user is null: dispatch(logout())
          → dispatch(setAuthInitialized(true))
AuthStateBootstrap (unmount)
  → teardownAuthStateListener()
      → unsubscribe()
```

## Data Flow Diagram

```
Components ←→ Redux ←→ Thunks ←→ authService ←→ Firebase SDK
                     ↑                    ↓
               Persisted Store    AuthorizationServiceError
```

## Firestore

Currently used for:
- User profile creation on registration (`setDoc` to `users/{uid}`)

### Firestore + TanStack Query Pattern

Firestore read/write operations now go through **TanStack Query** instead of Redux thunks.

**Before (Redux thunk pattern):**
```
Component → Hook → Thunk → Service → Firebase
```

**After (TanStack Query pattern):**
```
Component → Hook → useCollectionQuery/useDocumentQuery → Firebase
                   or raw useQuery / useMutation
```

See `.ai/skills/tanstack-query/SKILL.md` for patterns.
See `.ai/architecture/tanstack-query-integration.md` for architecture.

### Firestore Rules for TanStack Query

1. Create custom hooks in `@modules/<feature>/hooks/` that wrap TanStack Query hooks
2. Firestore reference creation (`doc()`, `collection()`, `query()`) belongs in the hook, not in components
3. Use `queryClient.invalidateQueries()` in mutation `onSuccess`/`onSettled` callbacks
4. Never import Firebase SDK in components — the hook is the boundary
5. Cache invalidation follows the hierarchical query key pattern

## Environment Variables

All Firebase config is loaded from environment variables. The `ImportMetaEnv` interface is declared in `src/firebase/types.ts` (should be moved to `src/types/env.d.ts` per conventions).
