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
  - Exception: pages may exceed 300 lines for complex views with embedded dialogs. Target ≤300 lines for new components. Known exceptions: TablesPage (482), EventsPage (555), StaffPage (396), FloorMapsPage (359), CreateStaffDialog (513).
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
- Validate on submit: leave `mode` out and use `zodResolver` from `@utils/zodResolver`. See the `forms` skill.
- Disable submit button during submission (`isSubmitting` from RHF).
- Display server errors in a top-level `ErrorBanner` (never MUI's `Alert`), not inside field `helperText`.

## Edit Dialogs

### Prevent form flash during close animation
MUI Dialog keeps content visible during exit transition. If you clear `editTarget` on close, `isEditMode` turns false while dialog is still visible — title/button flash to "Create".

**Rule**: use **two separate states** — one for `open`, one for values:

```tsx
const [isFormOpen, setIsFormOpen] = useState(false);
const [editTarget, setEditTarget] = useState<Entity | null>(null);

const closeForm = useCallback(() => {
    setIsFormOpen(false);
    // DON'T clear editTarget — keeps isEditMode=true during exit animation
    setError(null);
}, []);

const openCreateForm = useCallback(() => {
    setEditTarget(null);  // reset before create
    setIsFormOpen(true);
}, []);

const openEditForm = useCallback((entity: Entity) => {
    setEditTarget(entity);
    setIsFormOpen(true);
}, []);
```

Cleanup: clear `editTarget` on successful mutation or when opening create form.

### Save disabled until change (dirty check) in edit mode
- **RHF forms**: use `formState: {isDirty}` — `disabled={isSubmitting || (isEditMode && !isDirty)}`
- **Manual state forms**: compute `hasChanges` by comparing current form values against original edit values
- In both cases: create mode always allows submit (fields start empty)

### Use `useLayoutEffect` (not `useEffect`) for form reset on dialog open
Prevents flash of default values before edit values populate:

```tsx
useLayoutEffect(() => {
    if (open) {
        reset(editTarget ? getValues(editTarget) : DEFAULT_VALUES);
    }
}, [open, editTarget, reset]);
```

`useLayoutEffect` fires synchronously before browser paint, so user never sees wrong values.

### Number fields: string state, not number state
Using `type='number'` with `number` state and `parseInt` in onChange causes clearing the field to set 0 (parseInt('') → NaN → 0). User can never clear the field to type a new number.

**Rule**: use `string` state for number inputs:

```tsx
const [width, setWidth] = useState<string>('900');

<TextField
    type='number'
    value={width}
    onChange={(e) => setWidth(e.target.value)}
/>

// Parse at submit time
const data = {
    width: width === '' ? 0 : parseInt(width, 10),
};
```

### Validate only on submit (no onBlur validation)
Per-field blur validation fires immediately when dialog opens (autoFocus → blur). This shows errors before user interacts.

**Rule**: add `noValidate` to `<form>`, remove `onBlur` handlers, and let `zodResolver` validate on submit.

## Error Boundaries
- Implement as class components (React does not support hook-based boundaries).
- `AppErrorBoundary` in `TabletuneRouter` covers every page and clears itself when the address changes.
