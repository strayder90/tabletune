# Performance Skill

> Performance patterns for this React + Vite project.

## Code Splitting

- Use `React.lazy()` + `Suspense` for route-level code splitting.
- **Current gap**: routes are eagerly loaded. Add lazy loading:

```tsx
const Dashboard = React.lazy(() => import('@modules/dashboard/pages/Dashboard'));
```

```tsx
// In routes.tsx
{
    path: '/dashboard',
    element: (
        <Suspense fallback={<LoadingSpinner />}>
            <Dashboard />
        </Suspense>
    ),
}
```

## Memoization

- Use `createSelector` for Redux selectors (always memoized).
- Use `React.memo()` on presentational components — but only when profiling shows it helps. Do not wrap everything; `React.memo` adds overhead on every render check.
- Use `useCallback` for event handlers passed to memoized children.
- Use `useMemo` for expensive computations in render.

```tsx
const sortedItems = useMemo(() => {
    return items.sort((a, b) => a.name.localeCompare(b.name));
}, [items]);
```

## Inline Objects/Arrays

Never create objects or arrays inline in JSX props — define outside or memoize:

```tsx
// BAD
<Box sx={{color: 'primary.main', mt: 2}}>...</Box>

// GOOD — if repeated
const styles = {color: 'primary.main', mt: 2};
<Box sx={styles}>...</Box>
```

## Firebase Listeners

Always clean up in `useEffect` return:

```tsx
useEffect(() => {
    const unsubscribe = subscribeToAuthState(handleAuthChange);
    return () => unsubscribe();
}, []);
```

## SASS Performance

- Never use `transition: all` — specify exact properties.
- Never use `!important` — it defeats the cascade and complicates overrides.
- Avoid deep MUI class targeting in SASS — use `sx` or `styled()` instead.

## Bundle Size

- Tree-shake MUI imports (import from subpaths, not barrel).
- Use dynamic imports for heavy components.
- Monitor bundle with `vite build --report` or source-map-explorer.
