# Add a Form

## 1. Define Zod Schema + Type

```ts
// forms/loginSchema.ts
import {z} from 'zod';

export const loginSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
```

**Place in**: `modules/<feature>/forms/<name>Schema.ts`

## 2. Create Form Hook

```ts
// forms/useLoginForm.ts
import {useForm} from 'react-hook-form';

import type {LoginFormValues} from '@modules/authorization/forms/loginSchema';

export function useLoginForm() {
    return useForm<LoginFormValues>({
        mode: 'onBlur',
        defaultValues: {
            email: '',
            password: '',
        },
    });
}
```

**Place in**: `modules/<feature>/forms/use<Name>Form.ts`

## 3. Wire in Component

```tsx
function LoginPage() {
    const {register, handleSubmit, formState: {errors, isSubmitting}, setError}
        = useLoginForm();

    async function onSubmit(values: LoginFormValues) {
        const result = loginSchema.safeParse(values);
        if (!result.success) {
            // set field errors via setError
            return;
        }
        // proceed with submission
    }

    return (
        <Box component="form" onSubmit={handleSubmit(onSubmit)}>
            <TextField
                label="Email"
                {...register('email')}
                error={Boolean(errors.email)}
                helperText={errors.email?.message}
            />
            <Button type="submit" disabled={isSubmitting}>
                Submit
            </Button>
        </Box>
    );
}
```

## Rules

- Validation is handled in the component via `safeParse` in `onSubmit`.
- Server errors go in a top-level `Alert`, not in `helperText`.
- Submit button is disabled during `isSubmitting`.
- No `zodResolver` — validation is explicit and manual.
