# Architectural Decisions

## ADR-001: AuthStateBootstrap outside PersistGate

**Context**: Firebase `onAuthStateChanged` is async. If rendered inside `PersistGate`, the auth state may not resolve before route guards evaluate, causing a flash redirect to login.

**Decision**: `AuthStateBootstrap` is rendered as a sibling before `PersistGate` in `main.tsx`. The effect dispatches `initializeAuthState` immediately, which subscribes to Firebase auth state. Once persisted state rehydrates, the Redux store already has the live auth state.

**Trade-off**: Auth listener is set up before the app renders, meaning a tiny window where the listener is active but `PersistGate` hasn't rendered. Acceptable because the listener only dispatches to Redux (no UI effects).

## ADR-002: Manual Zod Validation (no zodResolver)

**Context**: Standard React Hook Form + Zod pattern uses `zodResolver` to auto-validate on change/submit. However, this couples the resolver to the form hook's internal logic.

**Decision**: The form hook returns a raw `useForm<LoginFormValues>({mode: 'onBlur'})` without a resolver. Validation is done explicitly in the `onSubmit` handler via `loginSchema.safeParse(values)`.

**Rationale**: Keeps the form hook simple and testable. Validation logic is transparent in the component, not hidden in resolver internals. Allows server errors to be set via `setError` alongside validation errors.

## ADR-003: Thunks in Separate File from Slice

**Context**: Redux Toolkit often places async thunks in the same file as the slice.

**Decision**: Thunks (`authenticationActions.ts`) are in a separate file from the slice (`AuthenticationSlice.ts`).

**Rationale**: The slice remains pure (sync reducers only). Thunks import from services and the slice. Clean separation of sync state mutations from async orchestration.

## ADR-004: Module-Level `__tests__/` Directory

**Context**: Tests can be colocated next to source files or in a central `__tests__/` dir.

**Decision**: Tests live in `__tests__/` at the top level of each module, mirroring the module's internal structure.

```
authorization/__tests__/
  services/authService.test.ts
  hooks/useLogin.test.ts
  components/AuthorizationGuard.test.tsx
```

**Rationale**: Clear separation of test and source files. Easy to exclude in `tsconfig.app.json` without glob patterns matching individual test files.

## ADR-005: Persisted Auth State + Firebase Listener

**Context**: Auth state could come from `redux-persist` rehydration or from Firebase listener.

**Decision**: Both sources are used. `redux-persist` restores previous auth state immediately (good for UX — no flash). The Firebase listener then overrides with live state when it fires.

**Risk**: Brief window where stale persisted state is shown. Mitigated by `authInitialized` flag — guards wait for Firebase response before allowing access.
