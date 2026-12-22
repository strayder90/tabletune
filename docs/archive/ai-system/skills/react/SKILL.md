# React Skill

> React 19 patterns and conventions for this project.

## Component Definition

Use function declarations — NOT arrow functions, NOT `React.FC`:

```tsx
function LoginPage() {
    return <div />;
}
export default LoginPage;
```

## Rules of Hooks

- Call hooks at the **top level** — never inside loops, conditions, or nested functions.
- Only call hooks from React function components or custom hooks.

```tsx
// GOOD
function Component() {
    const [state, setState] = useState(null);
    useEffect(() => { /* ... */ }, []);
    return <div />;
}

// BAD — conditional hook
function Component(props) {
    if (props.cond) {
        const [state, setState] = useState(null); // VIOLATION
    }
}
```

## Hooks Patterns

- Prefix custom hooks with `use`.
- Name with clear verb/domain: `useLoginActions`, `useDashboardActions`.
- Never suffix with `Hook`: use `useLogin` not `useLoginHook`.
- Dependencies are injected via React context (Redux Provider, BrowserRouter).

```tsx
function useLoginActions() {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    // ...
}
```

## Event Handlers

Prefix with `handle`: `handleSubmit`, `handleLogout`, `handleTogglePassword`.

## Component Bounds

- Max **300 lines** per file. Refactor if exceeded.
- Max **3 levels** of JSX nesting before extracting a subcomponent.
- Extract repeated JSX into reusable components.

## Props Pattern

- Define as `<ComponentName>Props` interface.
- Never inline or use `Record<string, unknown>`.
- Defaults via destructuring, never `defaultProps`.

## Error Boundaries

- Must be class components (no hook-based alternative exists).
- Wrap lazy-loaded routes with per-route boundaries.

```tsx
class RouteErrorBoundary extends React.Component<PropsWithChildren, { hasError: boolean }> {
    state = { hasError: false };
    static getDerivedStateFromError() { return { hasError: true }; }
    render() {
        return this.state.hasError ? <ErrorFallback /> : this.props.children;
    }
}
```

## Forms

- Use React Hook Form + Zod together. Never `useState` for form fields.
- `mode: 'onBlur'` for validation timing.
- Disable submit button during `isSubmitting`.
- Server errors in top-level `<Alert>`, not field `helperText`.

## What This Project Uses

- React 19 with strict TypeScript
- Function components only (no class components except error boundaries)
- Hooks for everything (no lifecycle methods)
- No `React.FC` anywhere
- Manual Zod validation in `onSubmit` (no `zodResolver`)
