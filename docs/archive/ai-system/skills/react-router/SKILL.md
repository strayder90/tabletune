# React Router Skill

> React Router DOM 7 patterns for this project.

## Route Configuration

Routes are defined in `@modules/routes.tsx` as `RouteObject[]`:

```tsx
import type {RouteObject} from 'react-router-dom';

export const RoutesConfig: RouteObject[] = [
    {
        path: '/',
        element: <AuthorizationLayout />,
        children: [
            {
                index: true,
                element: <LoginPage />,
            },
        ],
    },
    {
        element: <AuthorizationGuard redirectTo="/" />,
        children: [
            {
                path: '/dashboard',
                element: <Dashboard />,
            },
        ],
    },
    {
        path: '*',
        element: <Navigate to="/" replace />,
    },
];
```

## Router Rendering

`TabletuneRouter.tsx` uses `useRoutes()` — the declarative hook form:

```ts
import {useRoutes} from 'react-router-dom';
import {RoutesConfig} from '@modules/routes';

function TabletuneRouter() {
    return useRoutes(RoutesConfig);
}
export default TabletuneRouter;
```

## Auth Guard Pattern

Route guard components check Redux auth state — never localStorage:

```tsx
function AuthorizationGuard({redirectTo = '/'}: AuthorizationGuardProps) {
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const authInitialized = useAppSelector(selectAuthInitialized);
    const location = useLocation();

    if (!authInitialized) return null;                    // loading
    if (!isAuthenticated) {
        return <Navigate to={redirectTo} replace state={{from: location}} />;
    }
    return <Outlet />;
}
```

## Post-Login Redirect

The original destination is preserved in `location.state.from`:

```tsx
function LoginPage() {
    const navigate = useNavigate();
    const location = useLocation();

    async function onSubmit(values: LoginFormValues) {
        await submitLogin(values);
        const from = (location.state as {from?: Location})?.from?.pathname ?? '/dashboard';
        navigate(from, {replace: true});
    }
}
```

## Key APIs

| API                             | Purpose                            |
|---------------------------------|------------------------------------|
| `useRoutes(routes)`             | Render route config declaratively  |
| `useNavigate()`                 | Programmatic navigation            |
| `useLocation()`                 | Access current location + state    |
| `useParams()`                   | Read URL parameters                |
| `<Navigate to={...} replace />` | Declarative redirect               |
| `<Outlet />`                    | Render matched child route         |
| `<Outlet context={...} />`      | Pass data to child routes          |
| `useOutletContext()`            | Consume outlet context in children |

## Route Structure Rules

- Public routes under a layout (e.g., `AuthorizationLayout`).
- Protected routes under `AuthorizationGuard`.
- Catch-all route: `{path: '*', element: <Navigate to="/" replace />}`.
- Never define routes outside `routes.tsx`.
- Use `React.lazy()` + `Suspense` for code splitting (not yet implemented).
