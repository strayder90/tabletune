# Key Patterns

## 1. Firebase Auth → Redux Sync

A single `onAuthStateChanged` listener initializes at app startup (via `AuthStateBootstrap`), syncs Firebase auth state into Redux, and sets `authInitialized = true` once the first callback fires. This prevents route guards from flashing a redirect before auth resolves.

```
AuthStateBootstrap → initializeAuthState thunk → onAuthStateChanged → dispatch(login/logout) → dispatch(setAuthInitialized)
```

## 2. Service Layer Abstraction

Firebase SDK is never imported in components. All calls go through `modules/<feature>/services/`:

```
Component/Page → Hook → Thunk → Service → Firebase SDK
```

Services map Firebase types to app types before returning. Errors are converted to typed `AuthorizationServiceError` with human-readable messages.

## 3. Zod Validation + React Hook Form

Forms use RHF for field state and Zod for validation. The schema defines the type, the form hook creates the RHF instance, and the component wires validation manually via `safeParse` in `onSubmit`.

```
loginSchema.ts → LoginFormValues type + schema
useLoginForm.ts → useForm<LoginFormValues>({mode: 'onBlur'})
Login.tsx → handleSubmit(onSubmit) → schema.safeParse(values) → dispatch
```

## 4. Memoized Selectors

Redux selectors use `createSelector` for memoization and are exported as named functions. Never access `state.authentication.user` directly in components.

```
Raw state → selectAuthenticationState (base selector)
         → createSelector → selectUser, selectIsAuthenticated, selectAuthInitialized
```

## 5. Auth Guard with `authInitialized`

Route guards check both `isAuthenticated` and `authInitialized` to distinguish "not yet checked" from "not authenticated". The original destination URL is preserved via `location.state.from` for post-login redirect.

```tsx
if (!authInitialized) return null;
if (!isAuthenticated) return <Navigate to={redirectTo} replace state={{from: location}} />;
return <Outlet />;
```

## 6. TanStack Query for Firestore Server State

Server state (Firestore data) uses TanStack Query instead of Redux.

### Query Pattern
```
Component/Page → Custom Hook → useDocumentQuery / useCollectionQuery → Firestore
```

### Mutation Pattern
```
Component/Page → Custom Hook → useSetDocumentMutation → Firestore
                                 → onSuccess: invalidateQueries(['queryKey'])
```

### Auth-Dependent Query Pattern
```
Component/Page → Custom Hook → useAppSelector(selectUser) for auth
                                → useQuery({ queryKey, queryFn, enabled: !!user })
```

### Key Rules
- Firestore references (`doc()`, `collection()`) created inside hooks, never in components
- Query keys follow hierarchical pattern: `['collection']`, `['collection', id]`
- Mutations always call `queryClient.invalidateQueries()` on success
- Auth state from Redux can enable/disable queries via the `enabled` option

See `.ai/skills/tanstack-query/SKILL.md` for full patterns and examples.
