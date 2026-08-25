# Page: Login

> Last verified: 2026-08-24

## Purpose

Provides email/password authentication for staff and administrators. Authenticated users are redirected to `/venues`
(onboarding complete) or `/onboarding` (incomplete). Unauthenticated users see the login form. Also serves as a
catch-all redirect for unknown routes.

**Route configuration:** `src/modules/routes.tsx:32-35`

## Route

- **URL:** `/`
- **Layout:** `AuthorizationLayout` — centered layout with venue logo
- **Guard:** None (public)
- **Redirect:** Authenticated users are programmatically redirected to `/venues` or `/onboarding` via the authed-user
  `useEffect` in `AuthorizationPage.tsx:30-34` (`navigate(isOnboardingComplete ? '/venues' : '/onboarding', {replace: true})`)

## User

Staff and administrators. No registration flow is exposed in the UI (registration exists in the service layer but has no page component).

## Data Flow

### Inputs
- **Form fields:** email, password (React Hook Form local state, no Redux)
- **Redux selector:** `selectIsAuthenticated` and `selectIsOnboardingComplete` — drive the authed-user redirect
- **URL param:** `location.state.from.pathname` — post-login redirect path (e.g., from route guard)

### Outputs
- **Redux action:** `loginWithEmailThunk` → dispatches `login()` on success
- **Navigation:** `navigate(fromPath, {replace: true})` from `useLoginActions` — `location.state.from` or
  `/dashboard` by default; the authed-user effect then converges the landing to `/venues` (onboarding complete) or
  `/onboarding` (incomplete)

### Dependencies
- `authService.loginUser()` — wraps `signInWithEmailAndPassword`
- `loginSchema` — Zod 4 validation
- `useLoginForm` — React Hook Form with `onBlur` validation mode
- `useLoginActions` — orchestrates dispatch + error handling + navigation

## UI Sections

### Logo
- `AuthorizationLayout` renders a square logo image (`/tabletune-logo.png`) centered above the form
- Responsive: 200px desktop, 140px mobile

### Login Form (`AuthorizationPage`)
- **Email field:** `type="email"`, `autoComplete="email"`, required
- **Password field:** `type="password"` (togglable via visibility icon), `autoComplete="current-password"`, required
- **Show/Hide password toggle:** `IconButton` with `Visibility`/`VisibilityOff` icons, `aria-label` for accessibility
- **Submit button:** "Log In", `variant="contained"`, disabled while `isSubmitting`, stylized with asymmetric border radius (50px bottom-left, 50px top-right)
- **Server error alert:** MUI `Alert` with `severity="error"` shown above form fields when login fails

## Business Rules

1. **Email validation:** Valid email format via `z.email()` (Zod 4 top-level validator), piped after `z.string().trim().min(1, 'Email is required')`
2. **Password minimum:** At least 8 characters via `z.string().min(8)` (plus `min(1, 'Password is required')` for empty check)
3. **Validation mode:** `onBlur` — fields validate when focus leaves each field
4. **Manual Zod validation:** `loginSchema.safeParse()` called inside `onSubmit` (not using `zodResolver`)
5. **Field errors:** Zod field errors are mapped to RHF `setError` per field
6. **Server errors:** Firebase auth errors are translated to human-readable messages via `AuthorizationServiceError`
7. **Empty fields:** Form submission with empty values does not call `submitLogin` (Zod blocks it)
8. **Post-login redirect:** `useLoginActions` navigates to the path stored in `location.state.from` (set by
   `AuthorizationGuard`), or `/dashboard` by default; the authed-user effect immediately re-routes to `/venues`
   (onboarding complete) or `/onboarding` (incomplete)
9. **Already authenticated:** Redirects via `useEffect` watching `isAuthenticated` + `isOnboardingComplete` —
   `/venues` when all four onboarding steps are done, otherwise `/onboarding`

## Edge Cases

- **Loading:** Submit button shows "Log In" text; disabled and unclickable while `isSubmitting` is true
- **Empty:** No empty state — the form always renders
- **Error (field):** Zod validation errors appear as `helperText` below each field
- **Error (server):** Firebase errors (wrong password, user not found, too many requests) appear as a MUI Alert above the form
- **Auth — already logged in:** `useEffect` checks `isAuthenticated` on mount and redirects immediately — `/venues`
  or `/onboarding` per onboarding state
- **Auth — stale persisted state:** Redux Persist restores auth state from localStorage; Firebase `onAuthStateChanged` in `AuthStateBootstrap` overrides stale state before the redirect
- **Unknown route (`*`):** Caught at `src/modules/routes.tsx:81-84` and redirected to `/`

## Dependencies

| Type         | File                            | Purpose                              |
|--------------|---------------------------------|--------------------------------------|
| Layout       | `AuthorizationLayout.tsx`       | Centered shell with logo + Outlet    |
| Page         | `AuthorizationPage.tsx`         | Form rendering, validation, submit   |
| Form hook    | `useLoginForm.ts`               | RHF form instance                    |
| Schema       | `loginSchema.ts`                | Zod validation rules                 |
| Actions hook | `useLoginActions.ts`            | Login dispatch + error + navigation  |
| Auth service | `authService.ts`                | Firebase auth abstraction            |
| Redux slice  | `AuthenticationSlice.ts`        | Auth state management                |
| Redux thunks | `authenticationActions.ts`      | `loginWithEmailThunk`                |
| Selectors    | `authenticationSelectors.ts`    | `selectIsAuthenticated`              |
| Styles       | `AuthorizationLayout.styles.ts` | LayoutRoot, Logo, Content components |
| Styles       | `AuthorizationPage.styles.ts`   | Form, StyledTextField, SubmitButton  |
