# React Rules

## Components
- Use function declarations, NOT arrow functions, for components.
- NEVER use `React.FC` — it adds implicit `children` and provides no benefit.
- Use named function declarations with `export default`:

  ```tsx
  function LoginPage() {
      return <div />;
  }
  export default LoginPage;
  ```

- Max 300 lines per component. Refactor if exceeded.
- Max 3 levels of JSX nesting before extracting a subcomponent.

## Props
- Define props as an interface named `<ComponentName>Props`.
- Never use inline prop types or `Record<string, unknown>`.
- Provide defaults via destructuring, not `defaultProps`.

## Hooks
- Prefix custom hooks with `use`.
- Name hooks with a clear verb or domain: `useLoginActions`, `useDashboardForm`.
- Never suffix with `Hook` (e.g. `useLoginHook` → `useLogin`).

## Event Handlers
- Prefix with `handle`: `handleSubmit`, `handleLogout`, `handleTogglePassword`.

## Forms
- Use React Hook Form + Zod together. Never use `useState` for form fields.
- Define Zod schema in `forms/<feature>Schema.ts`.
- Define form hook in `forms/use<FormName>Form.ts`.
- Use `mode: 'onBlur'` for validation timing.
- Disable submit button during submission (`isSubmitting` from RHF).
- Display server errors via a top-level `Alert`, not inside field `helperText`.

## Error Boundaries
- Implement as class components (React does not support hook-based boundaries).
- Wrap lazy-loaded routes with per-route error boundaries.
