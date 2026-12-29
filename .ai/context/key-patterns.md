# Key Patterns

> Last verified: 2026-08-11

## 1. Firebase Auth → Redux Sync

A single `onAuthStateChanged` listener initializes at app startup (`startSession` in `src/session.ts`, before React), syncs Firebase auth state into Redux, and sets `authInitialized = true` once the first callback fires. This prevents route guards from flashing a redirect before auth resolves.

```
startSession → initializeAuthState thunk → onAuthStateChanged → dispatch(login/logout) → dispatch(setAuthInitialized)
```

## 2. Service Layer Abstraction

Firebase SDK is never imported in components. All calls go through the service layer. Firestore services live top-level in `src/services/` (12 files); the only module-scoped service is the auth service (`src/modules/authorization/services/authService.ts`).

```
Auth Flow (Redux): Component/Page → Hook → Thunk → authService → Firebase SDK

Server Data Flow (TanStack Query): Component/Page → Custom Hook → useQuery/useMutation → Service → Firebase SDK
    Note: Thunks are auth-only. All Firestore data uses TanStack Query, not Redux thunks.
```

Services map Firebase types to app types before returning. Errors are converted to typed `AuthorizationServiceError` with human-readable messages.

## 3. Zod Validation + React Hook Form

Forms use RHF for field state and Zod for validation. The schema defines the type, the form hook creates the RHF instance, and the component wires validation manually via `safeParse` in `onSubmit`.

```
loginSchema.ts → LoginFormValues type + schema
useLoginForm.ts → useForm<LoginFormValues>({mode: 'onBlur'})
AuthorizationPage.tsx → handleSubmit(onSubmit) → schema.safeParse(values) → dispatch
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
Component/Page → Custom Hook (src/hooks/*.hooks.ts) → useQuery → Service (src/services/*) → Firestore
```

### Mutation Pattern
```
Component/Page → Custom Hook → useMutation → Service (src/services/*) → Firestore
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

See `.ai/skills/data-firestore/SKILL.md` for full patterns and examples.

### Live data

Events, floor maps, reservations and tables are live through `useLiveQuery` (`src/hooks/liveQuery.ts`): a change by anybody shows at once. Nothing polls. Dashboard contract: `.ai/context/dashboard-data-contract.md`.

## 7. Edit Dialog State Management

Edit dialogs have two bugs that are easy to introduce. Follow these rules to avoid them.

### 7a. Create-form flash during close animation

MUI Dialog keeps content visible during exit transition. If `editTarget` is cleared when closing, `isEditMode` flips to false while the dialog is still on screen — title/button flash to "Create".

**Rule**: use separate states for `open` and values. Clear values only on successful mutation or create-open:

```
closeForm → setIsFormOpen(false)
            // NOT setEditTarget(null) — keeps isEditMode alive during exit animation

openEdit → setEditTarget(entity) + setIsFormOpen(true)
openCreate → setEditTarget(null) + setIsFormOpen(true)  // reset before create
onSuccess → setEditTarget(null) + setIsFormOpen(false)   // cleanup after save
```

### 7b. Save button disabled until change in edit mode

In edit mode, Save should stay disabled until user changes any field:

- RHF: `formState: {isDirty}` → `disabled={isSubmitting || (isEditMode && !isDirty)}`
- Manual state: compute `hasChanges` comparing current form vs original values

Create mode: always allow submit (fields start empty).

### 7c. Number field state

Do NOT use `number` state with `type='number'` inputs and `parseInt` in onChange. Clearing the field produces `parseInt('') → NaN → 0`, locking the field to 0.

**Rule**: use `string` state, parse to number at submit time.

### 7d. Validate only on submit

No `onBlur` validation — it fires immediately on autoFocus→blur. Add `noValidate` to `<form>`. Validate in `handleSubmit` via Zod `safeParse`.

### 7e. Use `useLayoutEffect` for form reset on dialog open

Prevents user seeing default values before edit values populate. `useLayoutEffect` fires synchronously before paint, so the wrong values are never visible.
