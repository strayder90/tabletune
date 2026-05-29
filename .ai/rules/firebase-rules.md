# Firebase Rules

## Abstraction
- NEVER import Firebase SDK (`firebase/auth`, `firebase/firestore`) directly in components or pages.
- ALWAYS go through a service layer under `modules/<feature>/services/` or through TanStack Query hooks.

## Service Layer Pattern

### Auth (Redux Thunk pattern)
```
Component → Hook → Thunk → Service → Firebase SDK
```

### Firestore (TanStack Query pattern)
```
Component → Hook → useQuery/useMutation → Firebase SDK (Firestore)
```

The hook IS the boundary. Components never touch Firebase SDK directly.

## Firestore Rules for TanStack Query

1. Create custom hooks in `@modules/<feature>/hooks/` that wrap TanStack Query hooks
2. Firestore reference creation (`doc()`, `collection()`, `query()`) belongs in the hook, not in components
3. Use `queryClient.invalidateQueries()` in mutation `onSuccess`/`onSettled` callbacks
4. Never import Firebase SDK in components — the hook is the boundary
5. Cache invalidation follows hierarchical query key pattern: `['collection']`, `['collection', id]`

## Firebase Rules (Auth)
- Same as before but Auth stays on Redux thunks.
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
