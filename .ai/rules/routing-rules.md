# Routing Rules

## Route Definition
- Define routes in `@modules/routes.tsx` as `RouteObject[]`.
- Use `useRoutes()` in `TabletuneRouter.tsx`.
- Add a catch-all 404 route: `{path: '*', element: <Navigate to="/" replace />}`.
- Use `React.lazy()` + `Suspense` for route-level code splitting: a new page gets a `lazy(() => import(…))` line in `routes.tsx`, guards and layouts don't.

## Auth Guards
- Read auth state inside the guard component via `useAppSelector` — never at module load time.
- Always check `authInitialized` before `isAuthenticated`:

  ```tsx
  if (!authInitialized) return null;
  if (!isAuthenticated) return <Navigate to={redirectTo} replace state={{from: location}} />;
  return <Outlet />;
  ```

- Preserve the original destination URL using `useLocation()` and pass it via `location.state.from` so `LoginPage` can redirect back after login.

## Route Structure
- Group public routes under a layout (e.g. `AuthorizationLayout`).
- Group protected routes under `AuthorizationGuard`.
- Never define routes outside `routes.tsx`.
