# Add a Form — Workflow

## Order of Operations

### 1. Define Zod Schema + Type
Create `modules/<feature>/forms/<name>Schema.ts`. Export the schema and inferred type.
See `.ai/skills/forms/SKILL.md` for schema definition and Zod 4 syntax.

### 2. Set up Form with useForm
Create form with `useForm<FormValues>()`. May use `zodResolver` (see EventFormDialog) or manual validation. Form hook may be inline in component or in a separate file.
See `.ai/skills/forms/SKILL.md` for form hooks and validation patterns.

### 3. Wire in Component
Call the hook in the component. Wire `handleSubmit(onSubmit)`. Submit handler calls `onSubmit(values)` from parent. Validation may use `zodResolver` at `useForm` level rather than `safeParse` in submit handler. Use `setError` to set field errors. Display top-level server errors in an `<Alert>`. Disable submit during `isSubmitting`.
See `.ai/skills/forms/SKILL.md` for component wiring and `setError` usage.

### 4. Write Tests
Test the schema's rules and boundaries, a valid submit (the payload sent), an invalid submit (message shown, nothing sent), and a failed submit (server error shown, input kept). Don't test form hook instantiation or static labels.
See `.ai/rules/testing-rules.md` for what to test and `.ai/skills/testing/SKILL.md` for structure and Firebase mocking patterns.
