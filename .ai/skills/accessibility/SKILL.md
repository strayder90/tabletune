# Accessibility Skill

> Accessibility patterns for this MUI + React project.

## MUI Built-in ARIA

MUI components have built-in ARIA support — do not undo it. Avoid custom ARIA that conflicts with MUI's defaults.

## Icon Buttons

Always pass a `label` or `aria-label`:

```tsx
<IconButton aria-label="toggle password visibility" onClick={handleToggle}>
    {showPassword ? <VisibilityOff /> : <Visibility />}
</IconButton>
```

## Form Fields

- Use MUI `TextField`'s `label` prop — never rely on `placeholder` alone for identification.
- Associate labels properly: `InputLabel` with `htmlFor` matching input `id`.

```tsx
<FormControl>
    <InputLabel htmlFor="password">Password</InputLabel>
    <OutlinedInput id="password" {...register('password')} />
</FormControl>
```

## Focus Management

Never remove focus outlines (`outline: none`) unless replacing with a custom focus indicator that meets WCAG 2.1 contrast requirements.

## Semantic HTML

Use semantic elements where appropriate:

```tsx
<nav>   // navigation
<main>  // primary content
<header> // page header
<section> // content section
```

## Images

Always provide `alt` text. Decorative images get `alt=""` (empty string):

```tsx
<Avatar src="/logo.png" alt="Table Tune Logo" />
<Avatar src="/decorative-bg.png" alt="" />   // decorative
```

## Dynamic Updates

Set `aria-live="polite"` on regions that update dynamically:

```tsx
<Alert severity="error" aria-live="polite">{serverError}</Alert>
```

## Color

Never rely on color alone to convey information. Error states must include text or icon alongside color.

## Keyboard Navigation

Test all interactive flows with keyboard only (Tab, Enter, Space, Escape):
- Login form submission
- Password visibility toggle
- Navigation between routes
- Logout action
