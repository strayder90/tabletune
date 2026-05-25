# Data Flow

## 1. Authentication Flow

### Startup (Auth State Sync)
```
App boots
  → main.tsx renders <Provider store={store}>
      → <BrowserRouter>
          → <AuthStateBootstrap />            ← renders null, just the effect
              → useEffect: dispatch(initializeAuthState())
                  → createAsyncThunk calls subscribeToAuthState()
                      → onAuthStateChanged(firebase, callback)
                          → callback fires with FirebaseUser | null
                              → dispatch(login(firebaseUser))     ← maps to app User type
                              → dispatch(setAuthInitialized(true))
              → cleanup: teardownAuthStateListener()              ← on unmount
          → <PersistGate>
              → <App>
```

### Login Flow
```
User submits login form
  → Login.tsx: form.handleSubmit(onSubmit)
      → loginSchema.safeParse(values)          ← Zod validation
      → useLoginActions: submitLogin(values)
          → dispatch(loginWithEmailThunk({email, password}))
              → authService.loginUser(email, password)
                  → signInWithEmailAndPassword(auth, email, password)
              → maps FirebaseUser → app User type
              → dispatch(login(mappedUser))     ← updates Redux
          → on success: navigate('/dashboard', {replace: true})
```

### Route Guard Flow
```
User navigates to /dashboard
  → AuthorizationGuard renders
      → selectAuthInitialized (from Redux)
          → false: return null (or loading)
      → selectIsAuthenticated (from Redux)
          → false: <Navigate to="/" replace />
          → true: <Outlet /> → Dashboard renders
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
  → mode: 'onBlur' triggers validation
  → Submit:
      → loginSchema.safeParse(values)          ← Zod validates
          → failure: setError per field (RHF)
          → success: dispatch thunk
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
