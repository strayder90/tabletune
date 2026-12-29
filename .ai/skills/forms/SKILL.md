---
name: forms
description: Table Tune form conventions (React Hook Form 7 + Zod 4). Use when adding or changing a form, form dialog, validation schema or field.
---

# Forms

Copy `src/modules/venues`: `forms/createVenueSchema.ts` → `hooks/useCreateVenueForm.ts` →
`components/CreateVenueDialog.tsx`.

## Schema

```ts
import {z} from 'zod';

export const exampleSchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(100),
    email: z.email('Invalid email address'), // Zod 4 style
});

export type ExampleFormValues = z.infer<typeof exampleSchema>;
```

- Messages tell the user what to do. For rules across fields use `.refine` or `.superRefine` with a `path`.
- `zodResolver` keeps one error per field and expects input and output types to match, so put defaults in
  `defaultValues` rather than `.default()` in the schema.

## Hook

```ts
export function useExampleForm() {
    return useForm<ExampleFormValues>({
        resolver: zodResolver(exampleSchema), // from '@utils/zodResolver'
        defaultValues: {name: '', email: ''},
    });
}
```

- `@hookform/resolvers` is not installed. Don't add it.
- Leave `mode` out, so validation runs on submit. Don't add `onBlur` validation: an autofocused field would show an
  error before the user has typed. Two forms differ on purpose: login (`onBlur`) and `ReservationFormDialog`
  (`onChange`).

## Dialog

- `<FormDialog onSubmit={handleSubmit(submit)} busy={isSubmitting} error={submitError} actions={<EntityFormActions … />}>` supplies
  the frame, header, `<form noValidate>`, scrolling, progress bar and error banner, and ignores a submit while busy.
- Fields are `FormField` (label and icon above the input, also for selects and as an `Autocomplete` input), passwords
  are `PasswordField`, dates are `FormDatePicker`, times are `FormTimePicker` with an `Icon`, switches are `FormSwitch`,
  grouped controls go in a `FormSection`. Confirm deleting with `ConfirmDeleteDialog`, other losses such as unsaved
  changes with `ConfirmDialog`, both with `useConfirmation` and rendered next to the form dialog rather than inside it.
- Date and time fields are slow to build on a phone. In a long form that is opened often, everything below the first fields stands in `LaterFields`,
  so that the dialog appears first. Its `rows` keep the space free; the two booking forms use it.
- Text fields: `{...register('name')}` with `error` and `helperText`. Pickers, `Select`, `Switch`, `Autocomplete`:
  `Controller`, or `setValue` with `shouldDirty: true`.
- Field errors go in `helperText`; server errors go in an `ErrorBanner` (never MUI's `Alert`).
- Block closing and double submits while submitting. On failure keep the dialog open with its values.

## Create and edit in one dialog

- Reset in `useLayoutEffect` when `open` changes, so old values never flash.
- Keep `open` separate from the edited entity. Don't clear the entity on close, or the title flashes to "Create" during
  the exit animation. Clear it when opening the create form.
- Edit mode: Save stays disabled until something changes (`isDirty`).
- Number inputs hold strings; parse on submit. Otherwise clearing the field turns into `0`.
- A background refetch must not reset a form the user is editing.

Dialogs are usually routes: see the `ui` skill. Test validation rules, the submitted payload and the failed submit, not
that fields render. Past mistakes: search `.ai/memory/lessons/forms-dialogs.md`.
