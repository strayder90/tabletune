# Page: Login

> Last verified: 2026-09-14

## Purpose

Provides email/password authentication for staff and administrators. Authenticated users are redirected to `/venues`
(has venues) or `/onboarding` (no venues). Unauthenticated users see the login form. Also serves as a
catch-all redirect for unknown routes.

**Route configuration:** `src/modules/routes.tsx:32-35`

## Route

- **URL:** `/`
- **Layout:** `AuthorizationLayout` — centered layout with venue logo
- **Guard:** None (public)
- **Redirect:** Authenticated users are redirected via the authed-user `useEffect` in `AuthorizationPage.tsx:32-48`,
  gated by `useOnboardingGate` (`selectHasVenues`) plus `selectIsAuthenticated`. While the gate query is in flight
  (`hasVenues === null` or `hasVenues && venues === undefined`) the page renders `<LoadingSpinner />` and never
  navigates; the spinner keeps rendering until the redirect effect fires and navigation unmounts the component (no
  blank/logo-only frame). Then `navigate('/venues', {replace: true})` when `hasVenues === true` or
  `navigate('/onboarding', {replace: true})` when `false`. A failed gate query (`isError` with `hasVenues === null`,
  or persisted `hasVenues === true` + `venues === undefined`) renders `ErrorState` with `onRetry={refetch}`.

## User

Staff and administrators. There is no sign-up: TableTune creates owner accounts ([Administration](administration.md)), and owners and managers
create team accounts.

## Data Flow

### Inputs
- **Form fields:** email, password (React Hook Form local state, no Redux)
- **Redux selector:** `selectIsAuthenticated` — gates the authed-user redirect effect
- **Venue gate hook:** `useOnboardingGate` — composes `useVenuesQuery` (mounts the venues query so its effect
  dispatches `setHasVenues`, which auto-completes onboarding steps for existing owners) and reads `selectHasVenues`
  from Redux; `null` → renders `<LoadingSpinner />` while the gate resolves, `false` → `/onboarding`,
  `true` → `/venues`
- **URL param:** `location.state.from.pathname` — post-login redirect path (e.g., from route guard)

### Outputs
- **Redux action:** `loginWithEmailThunk` → dispatches `login()` on success
- **Navigation:** `navigate(fromPath, {replace: true})` from `useLoginActions` — `location.state.from` or
  `/dashboard` by default; the venue gate then converges the landing to `/venues` (`hasVenues === true`) or
  `/onboarding` (`false`), absorbing the race between the submit navigation and the migration dispatch with the
  `<LoadingSpinner />` render while the gate query is in flight; the spinner persists until the redirect effect
  navigates (no blank/logo-only frame)

### Dependencies
- `authService.loginUser()` — wraps `signInWithEmailAndPassword`. An address like `maria@retro.org` can be a team login or the
  real email of an owner, so it tries the team login first (see [Staff](staff.md), rule 6) and then the address as typed
- `loginSchema` — Zod 4 validation
- `useLoginForm` — React Hook Form with `onBlur` validation mode
- `useLoginActions` — orchestrates dispatch + error handling + navigation
- `useOnboardingGate` — venue-existence gate (`selectHasVenues` + `useVenuesQuery` mount) that delays the authed-user
  redirect until the venues query resolves

## UI Sections

### Logo
- `AuthorizationLayout` shows `AppLogo` (`app/components/AppLogo.tsx`) centered above the form. Use it wherever the logo stands
- It has two drawings: `/tabletune-logo.svg` with white letters and a glow, and `/tabletune-logo-light.svg` with dark letters for the light theme
- The browser tab and the installed app have the same logo on a dark ground: `favicon.svg`, `favicon.ico` and `icon-*.png` in `public/`
- Responsive: 200px desktop, 140px mobile

### Login Form (`AuthorizationPage`)
- **Email field:** `type="email"`, `autoComplete="email"`, required
- **Password field:** `type="password"` (togglable via visibility icon), `autoComplete="current-password"`, required
- **Show/Hide password toggle:** `IconButton` with `Visibility`/`VisibilityOff` icons, `aria-label` for accessibility
- **Submit button:** "Log In", `variant="contained"`, disabled while `isSubmitting`, stylized with asymmetric border radius (50px bottom-left, 50px top-right)
- **Server error alert:** `AppBanner` with `severity="error"` shown above form fields when login fails

## Business Rules

1. **Email validation:** Valid email format via `z.email()` (Zod 4 top-level validator), piped after `z.string().trim().min(1, 'Email is required')`
2. **Password minimum:** At least 8 characters via `z.string().min(8)` (plus `min(1, 'Password is required')` for empty check)
3. **Validation mode:** `onBlur` — fields validate when focus leaves each field
4. **Manual Zod validation:** `loginSchema.safeParse()` called inside `onSubmit` (not using `zodResolver`)
5. **Field errors:** Zod field errors are mapped to RHF `setError` per field
6. **Server errors:** Firebase auth errors are translated to human-readable messages via `AuthorizationServiceError`
7. **Empty fields:** Form submission with empty values does not call `submitLogin` (Zod blocks it)
8. **Post-login redirect:** `useLoginActions` navigates to the path stored in `location.state.from` (set by
   `AuthorizationGuard`), or `/dashboard` by default; the authed-user effect immediately re-routes — gated by
   `useOnboardingGate` so no navigation happens until `hasVenues` resolves (`null` → renders `<LoadingSpinner />`)
9. **Already authenticated:** Redirects via `useEffect` watching `isAuthenticated` + `hasVenues` — `/venues` when the
   user has venues, otherwise `/onboarding`. While `hasVenues === null` (query pending) the page renders
   `<LoadingSpinner />` and never navigates; it keeps rendering `<LoadingSpinner />` until the redirect effect
   navigates and unmounts the component (no blank/logo-only frame). A failed gate query (`isError` when
   `hasVenues === null` or persisted `hasVenues === true` with `venues === undefined`) shows `ErrorState` with Retry

## Edge Cases

- **Loading:** Submit button shows "Log In" text; disabled and unclickable while `isSubmitting` is true
- **Empty:** No empty state — the form always renders
- **Error (field):** Zod validation errors appear as `helperText` below each field
- **Error (server):** Firebase errors (wrong password, user not found, too many requests) appear as an `ErrorBanner` above the form
- **Error (venue gate):** authenticated + `useOnboardingGate.isError` + unresolved gate (`hasVenues === null`, or
  persisted `hasVenues === true` with `venues === undefined`) → page-level `ErrorState` with `onRetry={refetch}`
  (Retry re-runs the venues query before any redirect)
- **Auth — already logged in:** `useEffect` checks `isAuthenticated` on mount and redirects immediately — `/venues`
  or `/onboarding` per `hasVenues` state
- **Auth — stale persisted state:** an old login on disk is only a hint for which code to load. Firebase decides, and nothing redirects before it has
- **Unknown route (`*`):** Caught at `src/modules/routes.tsx:119-122` and redirected to `/`

## Dependencies

| Type         | File                            | Purpose                              |
|--------------|---------------------------------|--------------------------------------|
| Layout       | `AuthorizationLayout.tsx`       | Centered shell with logo + Outlet    |
| Page         | `AuthorizationPage.tsx`         | Decides where a signed-in person goes, shows the form to everybody else |
| Form         | `LoginForm.tsx`                 | Fields, validation, submit. Loaded on its own (`lazyLoginForm.ts`), so signed-in people never fetch it |
| Form hook    | `useLoginForm.ts`               | RHF form instance                    |
| Schema       | `loginSchema.ts`                | Zod validation rules                 |
| Actions hook | `useLoginActions.ts`            | Login dispatch + error + navigation  |
| Gate hook    | `useOnboardingGate.ts`          | Venue-existence gate for authed-user redirect (page renders `<LoadingSpinner />` until the redirect effect navigates — no blank/logo-only frame) |
| Auth service | `authService.ts`                | Firebase auth abstraction            |
| Redux slice  | `AuthenticationSlice.ts`        | Auth state management                |
| Redux thunks | `authenticationActions.ts`      | `loginWithEmailThunk`                |
| Selectors    | `authenticationSelectors.ts`    | `selectIsAuthenticated`              |
| Styles       | `AuthorizationLayout.styles.ts` | LayoutRoot, Logo, Content components |
| Styles       | `AuthorizationPage.styles.ts`   | Form, SubmitButton                   |
