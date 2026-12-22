# Forms Pattern

How to build a form is in the [forms skill](../../.ai/skills/forms/SKILL.md): schema, `zodResolver`, dialog structure, and
create and edit in one dialog. Copy the venue form. This page only explains the exception, the login form.

## The login form

### 1. Schema (`modules/authorization/forms/loginSchema.ts`)

```ts
import {z} from 'zod';

export const loginSchema = z.object({
    email: z
        .string()
        .trim()
        .min(1, 'Email is required')
        .pipe(z.email('Enter a valid email address')),
    password: z
        .string()
        .min(1, 'Password is required')
        .min(8, 'Password must be at least 8 characters'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
```

### 2. Form Hook (`modules/authorization/hooks/useLoginForm.ts`)

```ts
import {useForm} from 'react-hook-form';
import type {LoginFormValues} from './loginSchema';

export function useLoginForm() {
    return useForm<LoginFormValues>({
        mode: 'onBlur',  // Validate when field loses focus
        defaultValues: {
            email: '',
            password: '',
        },
    });
}
```

### 3. Actions Hook (`modules/authorization/hooks/useLoginActions.ts`)

```ts
import {useCallback, useState} from 'react';
import {useNavigate} from 'react-router-dom';

export function useLoginActions() {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const [serverError, setServerError] = useState<string | null>(null);

    const submitLogin = useCallback(async (values: LoginFormValues) => {
        setServerError(null);
        const result = await dispatch(loginWithEmailThunk(values));

        if (loginWithEmailThunk.rejected.match(result)) {
            setServerError(result.payload ?? 'Login failed');
            return;
        }

        navigate('/dashboard', {replace: true});
    }, [dispatch, navigate]);

    return {submitLogin, serverError, setServerError};
}
```

### 4. Page Component — Validation in `onSubmit`

```tsx
function AuthorizationPage() {
    const {register, handleSubmit, setError, formState: {errors, isSubmitting}} = useLoginForm();
    const {submitLogin, serverError} = useLoginActions();

    const onSubmit = async (data: LoginFormValues) => {
        // Manual Zod validation
        const result = loginSchema.safeParse(data);

        if (!result.success) {
            // Map Zod errors to RHF field errors
            for (const issue of result.error.issues) {
                setError(issue.path[0] as keyof LoginFormValues, {
                    message: issue.message,
                });
            }
            return;
        }

        await submitLogin(result.data);
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)}>
            {serverError && <Alert severity="error">{serverError}</Alert>}
            <TextField
                {...register('email')}
                error={!!errors.email}
                helperText={errors.email?.message}
            />
            <TextField
                {...register('password')}
                type="password"
                error={!!errors.password}
                helperText={errors.password?.message}
            />
            <Button type="submit" disabled={isSubmitting}>Log In</Button>
        </form>
    );
}
```

## Why Manual Validation for the Login Form?

The login form validates manually; all other forms use the custom `@utils/zodResolver`.

1. **Transparent** — validation logic is visible in `onSubmit`, not hidden in a resolver
2. **Server errors + validation errors** — `setError` can set both Zod field errors and server-side errors in the same way
3. **Testable** — the schema can be unit-tested independently of the form hook
4. **Explicit** — no magic, just call `safeParse` and handle the result
