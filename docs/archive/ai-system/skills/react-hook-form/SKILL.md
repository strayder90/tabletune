# React Hook Form Skill

> React Hook Form 7 patterns for this project.

## Form Hook Pattern

Forms use RHF for field state management. Form dialogs use `zodResolver` from `@utils/zodResolver`; some older forms (e.g. login) validate manually in `onSubmit`:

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

## Component Wiring

In the component, wire `handleSubmit` and register all fields:

```tsx
function LoginPage() {
    const {
        register,
        handleSubmit,
        formState: {errors, isSubmitting},
        setError,
    } = useLoginForm();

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
        await submitLogin(values);
    }

    return (
        <Box component="form" onSubmit={handleSubmit(onSubmit)}>
            <TextField
                label="Email Address"
                {...register('email')}
                error={Boolean(errors.email)}
                helperText={errors.email?.message}
            />
            <Button type="submit" disabled={isSubmitting}>
                Log In
            </Button>
        </Box>
    );
}
```

## Key APIs

| API                                 | Usage                                                                                                  |
|-------------------------------------|--------------------------------------------------------------------------------------------------------|
| `register()`                        | Register input fields with validation rules. Spread into the input: `{...register('email')}`           |
| `handleSubmit(onValid, onInvalid?)` | Wraps form submission. First arg fires on valid. Always wired via `form.handleSubmit(onSubmit)`        |
| `formState`                         | `errors`, `isSubmitting`, `isDirty`, `isValid` — most commonly used                                    |
| `setError(name, error)`             | Set field errors manually (e.g., after server validation). Also supports `'root'` for top-level errors |
| `watch()`                           | Watch field values. Prefer over `useState` for reactive form-driven UI                                 |

## Rules

- Default `onSubmit` mode (no `mode` prop) for form dialogs — validation runs on submit attempt. Exception: `ReservationFormDialog` uses `onChange` for real-time feedback; `useLoginForm` uses `onBlur`.
- Disable submit button during `isSubmitting`.
- Server errors go in a top-level `<Alert>`, not inside `helperText`.
- Use `noValidate` on `<form>` to block browser-native validation — zodResolver handles all JS validation.
- Use `setError` for server-side field errors (`type: 'manual'`).

## What This Project Uses

- RHF 7 with TypeScript generics (`useForm<LoginFormValues>`)
- Default `onSubmit` mode for form dialogs (no `mode` prop); `ReservationFormDialog` uses `onChange`; `useLoginForm` uses `onBlur`
- `zodResolver` from `@utils/zodResolver` in form dialogs (EventFormDialog, RoleFormDialog, CreateVenueDialog, ReservationFormDialog)
- Manual Zod validation in some older forms (e.g. login) — no `zodResolver`
- `noValidate` on all `<form>` elements (blocks native validation; zodResolver handles JS validation)
- Server errors displayed as `<Alert>` at the top of the form
- `setError` for field-level server errors

### Advanced Patterns

#### useFieldArray — Dynamic Form Lists

For forms with dynamic item lists (e.g., adding multiple guests, table items):

```tsx
import {useFieldArray} from 'react-hook-form';

function GuestListForm() {
    const {register, control, handleSubmit, formState: {errors}} = useForm({
        mode: 'onBlur',
    });
    const {fields, append, remove} = useFieldArray({
        control,
        name: 'guests',
    });

    return (
        <form onSubmit={handleSubmit(onSubmit)}>
            {fields.map((field, index) => (
                <Stack key={field.id} direction="row" spacing={1}>
                    <TextField {...register(`guests.${index}.name`)} />
                    <IconButton onClick={() => remove(index)} aria-label="Remove guest">
                        <RemoveIcon />
                    </IconButton>
                </Stack>
            ))}
            <Button onClick={() => append({name: ''})}>Add Guest</Button>
        </form>
    );
}
```

#### Controller — MUI Components without direct register support

For MUI components like DatePicker, Autocomplete, Switch that don't expose `ref`:

```tsx
import {Controller} from 'react-hook-form';

<Controller
    name="eventDate"
    control={control}
    render={({field}) => (
        <DatePicker
            value={field.value}
            onChange={(date) => field.onChange(date)}
            slotProps={{
                textField: {
                    error: !!errors.eventDate,
                    helperText: errors.eventDate?.message,
                },
            }}
        />
    )}
/>
```

#### useWatch vs watch

- `watch()` — subscribes the entire component, causes re-render on any watched field change. Use in `onSubmit` or effects.
- `useWatch()` — scoped re-renders. Use when displaying field values reactively without re-rendering the whole form:

```tsx
const emailValue = useWatch({control, name: 'email'});
// Component only re-renders when email changes
```

#### Form Reset and Default Values

```tsx
const {reset, getValues, setValue} = useForm({
    mode: 'onBlur',
    defaultValues: {name: '', email: ''},
});

// Reset to defaults
reset();

// Reset to specific values
reset({name: 'John', email: 'john@example.com'});

// Get all current values
const currentValues = getValues();

// Set a single field value
setValue('name', 'Jane');
```
