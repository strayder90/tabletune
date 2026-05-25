# Zod Skill

> Zod 4 schema validation patterns for this project.

## Schema Definition

Schemas live in `modules/<feature>/forms/<feature>Schema.ts`. The inferred type is re-exported:

```ts
import {z} from 'zod';

export const loginSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
```

## Zod 4 Changes (Important)

This project uses **Zod 4**. Key differences from Zod 3:

```ts
// Zod 4 — top-level validators (PREFERRED)
z.email();                                 // instead of z.string().email()
z.url();                                   // instead of z.string().url()
z.uuid();                                  // instead of z.string().uuid()

// Zod 4 — error option (use 'error' not 'message')
z.string().min(5, {error: "Too short"});  // Zod 4 style
z.string().min(5, "Too short");            // also still works

// Zod 4 — refinement
z.string().refine(val => val.length <= 255, {
    message: "Too long"
});
```

## Validation Pattern

In this project, Zod is called manually in the `onSubmit` handler (no `zodResolver`):

```ts
async function onSubmit(values: LoginFormValues) {
    const result = loginSchema.safeParse(values);

    if (!result.success) {
        const fieldErrors = result.error.flatten().fieldErrors;

        if (fieldErrors.email) {
            setError('email', {type: 'manual', message: fieldErrors.email[0]});
        }
        if (fieldErrors.password) {
            setError('password', {type: 'manual', message: fieldErrors.password[0]});
        }
        return;
    }

    // result.data is typed as LoginFormValues
    await submitLogin(result.data);
}
```

## Key APIs

| API                                      | Purpose                                                      |
|------------------------------------------|--------------------------------------------------------------|
| `z.object({...})`                        | Define form shape                                            |
| `z.string().min()`, `.max()`, `.email()` | String validators                                            |
| `z.infer<typeof schema>`                 | Extract TypeScript type from schema                          |
| `schema.safeParse(values)`               | Validate without throwing — returns `{success, data, error}` |
| `schema.parse(values)`                   | Validate and throw on failure                                |
| `result.error.flatten()`                 | Get flat field error map                                     |
| `.refine(fn, opts)`                      | Custom validation logic                                      |

## Error Messages

Provide clear, user-facing error messages:

```ts
z.string().min(8, 'Password must be at least 8 characters')
z.string().email('Invalid email address')
```

## What This Project Uses

- Zod 4 for form validation schemas
- `safeParse` for non-throwing validation
- `flatten().fieldErrors` for extracting per-field messages
- Schemas in `forms/` directory, co-located with RHF hooks
- Manual validation in submit handler (not via `zodResolver`)
