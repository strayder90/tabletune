# Add a Form — Workflow

## Order of Operations

### 1. Define Zod Schema + Type
Create `modules/<feature>/forms/<name>Schema.ts`. Export the schema and inferred type.
See `.ai/skills/zod/SKILL.md` for schema definition and Zod 4 syntax.

### 2. Create Form Hook
Create `modules/<feature>/forms/use<Name>Form.ts`. Return a raw `useForm<FormValues>()` instance (no `zodResolver`).
See `.ai/skills/react-hook-form/SKILL.md` for form hooks and validation patterns.

### 3. Wire in Component
Call the hook in the component. Wire `handleSubmit(onSubmit)`. Validate with `schema.safeParse()` in `onSubmit`. Use `setError` to set field errors. Display top-level server errors in an `<Alert>`. Disable submit during `isSubmitting`.
See `.ai/skills/react-hook-form/SKILL.md` for component wiring and `setError` usage.

### 4. Write Tests
Test schema parsing, form hook instantiation, submit flow (happy + error paths), `setError` propagation, button disabled state, and alert rendering.
See `.ai/skills/testing/SKILL.md` for test structure, Firebase mocking patterns, and coverage requirements.
