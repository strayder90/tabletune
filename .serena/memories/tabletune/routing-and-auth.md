# Table Tune Routing & Auth

## Provider Hierarchy (actual from main.tsx)
```
StrictMode
  → Provider (Redux store)
    → QueryProvider (TanStack Query + devtools)
      → ThemeProvider (MUI dark theme + CssBaseline)
        → BrowserRouter
          → AuthStateBootstrap  ← renders null, fires onAuthStateChanged immediately
          → PersistGate         ← blocks until redux-persist rehydrates
            → LocalizationProvider (dayjs)
              → App → TabletuneRouter → useRoutes(RoutesConfig)
```

Key: AuthStateBootstrap is OUTSIDE PersistGate (sibling, not wrapper) so Firebase auth listener starts before rehydration completes. Prevents flash-of-redirect.

## Route Tree
```
/                                    ← AuthorizationLayout
  / (index)                          ← AuthorizationPage (login/signup)

<AuthorizationGuard redirectTo='/'>  ← checks authInitialized + isAuthenticated
  /venues                            ← VenuesPage
  /floor-maps                        ← FloorMapsPage
  /floor-maps/floors/:floorMapId/edit ← VenueFloorEditorPage

  <DashboardGuard>                   ← checks selectedVenueId
    <DashboardLayout>                ← DrawerContext + DashboardViewContext providers
      /dashboard                     ← Dashboard (home)
      /events/:eventId/floor         ← EventFloorPage
      /operations/events             ← EventsPage
      /operations/tables             ← TablesPage
      /operations/tables/events/:eventId/manage ← EventAllTablesPage
      /operations/reservations       ← ReservationsPage
      /admin/staff                   ← StaffPage
      /admin/roles                   ← PlaceholderPage (phase 4)
      /admin/settings                ← SettingsPage (ungated hub; per-card gating)
      /admin/venue                   ← Navigate to /admin/settings (replace)

* ← Navigate to /
```

No lazy loading. All static imports.

## Auth Flow
1. **Startup**: AuthStateBootstrap dispatches initializeAuthState() → subscribeToAuthState() → onAuthStateChanged callback
2. **User found**: dispatch(login(mappedUser)) + dispatch(setAuthInitialized(true))
3. **No user**: dispatch(logout()) + dispatch(setAuthInitialized(true))
4. **Guard check**: AuthorizationGuard reads authInitialized first (null if false), then isAuthenticated
5. **Login**: signInWithEmailAndPassword → onAuthStateChanged listener catches it → Redux updated → redirect to dashboard
6. **Logout**: signOut → onAuthStateChanged fires with null → Redux cleared → redirect to /

## Redux State
- **authentication**: { user (uid/email/name), isAuthenticated, authInitialized } — persisted
- **venue**: { selectedVenueId, hasVenues, completedSteps[] } — persisted
- All server data (venues, events, tables, reservations, etc.) → TanStack Query only

## Guard Logic
- AuthorizationGuard: !authInitialized → null. !isAuthenticated → Navigate to '/'. Else → Outlet.
- DashboardGuard: !selectedVenueId → Navigate to '/venues'. Else → Outlet.
