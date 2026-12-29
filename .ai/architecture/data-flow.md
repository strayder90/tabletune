# Data Flow

> Last verified: 2026-08-24

## 1. Authentication Flow

### Startup (Auth State Sync)
```
App boots
  → main.tsx renders <Provider store={store}>
      → <QueryProvider>
          → <ThemeProvider>
              → <BrowserRouter> → <RouteHistoryProvider>
                  → <AuthStateBootstrap />            ← renders null, just the effect
                      → useEffect: dispatch(initializeAuthState())
                          → createAsyncThunk calls subscribeToAuthState()
                              → onAuthStateChanged(firebase, callback)
                                  → callback fires with FirebaseUser | null
                                      → dispatch(login(firebaseUser))     ← maps to app User type
                                      → dispatch(setAuthInitialized(true))
                      → cleanup: teardownAuthStateListener()              ← on unmount
                  → <RoleSeedBootstrap />
                  → <PersistGate>
                      → <App>
```

### Login Flow
```
User submits login form
  → AuthorizationPage.tsx: form.handleSubmit(onSubmit)
      → loginSchema.safeParse(values)          ← Zod validation
      → useLoginActions: submitLogin(values)
          → dispatch(loginWithEmailThunk({email, password}))
              → authService.loginUser(email, password)
                  → signInWithEmailAndPassword(auth, email, password)
              → maps FirebaseUser → app User type
              → dispatch(login(mappedUser))     ← updates Redux
          → on success: navigate(fromPath ?? '/dashboard')
              → authed-user effect in AuthorizationPage converges:
                  isOnboardingComplete ? '/venues' : '/onboarding'   ← effect wins over the initial navigate
```

### Route Guard Flow

`/venues` — AuthorizationGuard → OnboardingGuard (pathless group around `/venues` only):

```
User navigates to /venues
  → AuthorizationGuard renders
      → selectAuthInitialized (from Redux)
          → false: return null (or loading)
      → selectIsAuthenticated (from Redux)
          → false: <Navigate to="/" replace />
          → true: <Outlet /> → OnboardingGuard renders
              → selectIsOnboardingComplete (from Redux)
                  → false: <Navigate to="/onboarding" replace state={{from}} />
                  → true: <Outlet /> → VenuesPage renders
```

Dashboard subtree — AuthorizationGuard → DashboardGuard:

```
User navigates to /dashboard
  → AuthorizationGuard renders
      → selectAuthInitialized (from Redux)
          → false: return null (or loading)
      → selectIsAuthenticated (from Redux)
          → false: <Navigate to="/" replace />
          → true: <Outlet /> → DashboardGuard renders
              → no venue && !isOnboardingComplete: <Navigate to="/onboarding" />
              → no venue && isOnboardingComplete:  <Navigate to="/venues" />
              → venue selected: <Outlet /> → DashboardLayout renders
```

### Logout Flow
```
User clicks "Log Out"
  → Dashboard.tsx: handleLogout()
      → useDashboardActions: handleLogout()
          → dispatch(logoutThunk())
              → authService.logoutUser()
                  → signOut(auth)
              → dispatch(logout())              ← clears Redux
          → navigate('/', {replace: true})
```

## 2. Form Data Flow

```
User fills form fields
  → React Hook Form manages field state (no Redux)
  → Submit:
      → zodResolver(schema)                    ← Zod validates
          → failure: message per field, nothing sent
          → success: mutation hook → service
  (Login differs: it validates on blur and dispatches a thunk)
```

Form state lives in React Hook Form, NOT in Redux.

## 3. Redux Data Flow

```
Firebase SDK (external)
  → authService (abstraction layer)
      → authenticationActions (thunks)
          → AuthenticationSlice (reducer)
              → Redux Store (persisted)
                  → authenticationSelectors (memoized)
                      → useAppSelector in components
```

### Persistence Chain
```
Redux Store
  → redux-persist (PersistGate)
      → localStorage (storage engine)
          → whitelist: ['user', 'isAuthenticated', 'authInitialized']
              → on rehydrate: auth state restored immediately
                  → Firebase listener overrides if stale
```

## 4. Error Flow

```
Firebase SDK error
  → authService: mapToAuthorizationServiceError()
      → AuthorizationServiceError(code, humanMessage)
          → thunk: catch & rejectWithValue(message)
              → hook: setServerError(message)
                  → component: <Alert severity="error">
```

## 5. Server Data Flow (TanStack Query + Firestore)

### Query Flow
```
Component/Page reads Firestore data
  → Custom Hook (e.g., useVenues)
    → useQuery from @tanstack/react-query
      → Service function calling Firestore SDK (getDocs, getDoc, addDoc, updateDoc, deleteDoc)
        → TanStack Query cache (auto-deduplicated, stale-while-revalidate)
          → Component renders cached/updated data
```

### Mutation Flow
```
User triggers write
  → Custom Hook (e.g., useUpdateVenue)
    → useMutation from @tanstack/react-query
      → Service function calling Firestore SDK (addDoc, setDoc, updateDoc, deleteDoc)
    → onSuccess: queryClient.invalidateQueries({ queryKey: ['venues'] })
      → TanStack Query refetches matching queries
        → Components re-render with fresh data
```

### Venue-Filtered Mutation Flow

```
EventsPage creates event
  → useVenuesByOwner(user?.uid) fetches venues owned by current user
    → useActiveVenue() provides selectedVenueId for pre-selection
      → venueOptions filters allVenues to those matching user's venues
        → EventFormDialog venue dropdown shows filtered list
          → On submit: createEvent() with selected venueId
```

Non-admin users see only their assigned venues in the event creation form.

### Real-time Subscription Flow

```
useLiveQuery (src/hooks/liveQuery.ts)
  → watch(): one shared Firestore listener per query key (src/services/liveReads.ts)
      → the first answer and every change go into the query cache → every page with that key shows them
  → read(): only when the listener is refused or silent, with a time limit and a Retry
```

Live: reservations, tables, floor maps, events. Everything else is read with `useQuery`.

### Auth-Dependent Query Flow
```
Component mounts
  → Custom Hook reads Redux auth state (useAppSelector)
    → useQuery({ queryKey, queryFn, enabled: !!user })
      → enabled=false until auth resolves
        → When auth resolves, Firestore query executes
```

### Cache Invalidation Flow
```
Mutation succeeds (setDoc, updateDoc, deleteDoc)
  → onSuccess / onSettled callback fires
    → queryClient.invalidateQueries({ queryKey: ['venues'] })
      → TanStack Query marks ['venues'] and all sub-keys as stale
        → Active queries refetch in background
          → UI updates automatically
```

## 6. Derived Table Status Flow (Per-Event)

### Architectural Principle
Table operational status (free/reserved/occupied) is NEVER stored on reusable table documents. It is derived from reservation documents per event. This prevents cross-event contamination where Event A's reservation would mark a table as "reserved" for Event B.

### Data Flow
```
User opens /operations/events/:eventId/floors/:floorId
  → EventFloorPage renders
    → useTablesByFloorMap(floorMapId)              ← fetches table layout data
    → useReservationsByEvent(eventId)               ← fetches reservations for this event only
      → useTableStatusMap(reservations)              ← shared hook
        → deriveTableStatusMap(reservations)         ← utility
          → Map<tableId, TableStatus>                ← O(1) per-table lookup
            → TableShape: statusOverride={map[table.id]}
              → Stroke color: free=gray/reserved=blue/occupied=orange
```

### Reservation Mutation Flow (asynchronous invalidation)
```
User creates/updates/deletes reservation
  → ReservationFormDialog calls mutation hook
    → createReservation / updateReservation / deleteReservation (services)
      → Firestore SDK (write to reservations/ collection only)
    → onSuccess: queryClient.invalidateQueries({ queryKey: reservationKeys.byEvent(eventId) })
      → useReservationsByEvent refetches
        → useTableStatusMap re-derives
          → TableShape, TableCard, stat cards update
```

### Consistency Guarantee
All event-scoped pages use the same hook (`useTableStatusMap`) for status derivation:
- `/operations/events/:eventId/floors/:floorId` — floor canvas table colors
- `/operations/tables/events/:eventId/manage` — filters, stats, cards
- Both pages reflect the same status because they derive from the same `reservations where eventId == currentEventId`

### Data Separation Diagram

```
┌──────────────────────────────────────────────────┐
│                   APPLICATION                     │
├─────────────────────────┬────────────────────────┤
│    REDUX (client)       │   TANSTACK QUERY (server)│
│                         │                         │
│  ┌───────────────────┐  │  ┌────────────────────┐ │
│  │  Auth State       │  │  │  Venues Collection │ │
│  │  Venue Selection  │  │  │  Staff Collection  │ │
│  │  UI State         │  │  │  Events            │ │
│  │  Theme            │  │  │  Reservations      │ │
│  └───────────────────┘  │  │  Analytics Data    │ │
│                         │  └────────────────────┘ │
│  Redux Persist          │                         │
│  (localStorage)         │  Auto-cached, dedup'd   │
│                         │  No persistence needed  │
└─────────────────────────┴────────────────────────┘
```

### Duplicate Reservation Validation

When creating a reservation with a table assignment, the service validates no duplicate active reservation exists:

```
createReservationWithTableAssignment(data)
  → if data.tableId: validateNoDuplicateReservation(data.eventId, data.tableId)
    → Query: reservations where eventId==X AND tableId==Y AND status IN ['pending','confirmed','arrived','checked_in','waiting']
    → If found: throw FirestoreServiceError('reservation/duplicate-table')
  → createReservation(data) ← only writes to reservations/ collection
```

Active statuses: `pending | confirmed | arrived | checked_in | waiting` (exported as `ACTIVE_RESERVATION_STATUSES` from `src/services/reservations.ts:31`, mirrored by `src/modules/dashboard/utils/dashboardOverview.ts:15`; the duplicate-table validation query uses the exact same 5-status set)
Inactive: `cancelled | no_show | completed`

This validation is structured for future multi-table reservation support.

### Event Creation — No Table Writes

createEventWithSnapshot() no longer writes to table documents:
- Creates Event doc
- Creates EventFloorMap snapshot (canvas data only)
- Updates Event.floorMapSnapshotId
- **Does NOT update tables** — eventFloorMapId removed from Table schema
