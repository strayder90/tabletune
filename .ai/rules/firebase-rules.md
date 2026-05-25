# Firebase Rules

## Abstraction
- NEVER import Firebase SDK (`firebase/auth`, `firebase/firestore`) directly in components or pages.
- ALWAYS go through a service layer under `modules/<feature>/services/`.

## Service Layer Pattern
```
Component → Hook → Thunk → Service → Firebase SDK
```

- Services map Firebase types to app types before returning. Never leak Firebase types to Redux or components.
- Services throw typed errors (`AuthorizationServiceError`) with human-readable messages.
- Wrapping: `onAuthStateChanged`, `signInWithEmailAndPassword`, `signOut`, `createUserWithEmailAndPassword`.

## Initialization
- Firebase app + auth + firestore are initialized once in `src/firebase/firebase.ts`.
- Config comes from environment variables via `src/firebase/config.ts`.
- Auth listener starts once at app startup via `AuthStateBootstrap` → `initializeAuthState` thunk.
- Return the unsubscribe function from `onAuthStateChanged` and call it on teardown.

## Environment Variables
Firebase config variables are prefixed with `VITE_FIREBASE_` and read from `import.meta.env`.
