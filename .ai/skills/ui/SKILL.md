# UI / MUI Skill

> Material-UI 9 with Emotion 11 styling conventions for this project.

## When to Use What

| Use MUI (`sx`, `styled()`, theme) | Use SASS             |
|-----------------------------------|----------------------|
| Component-level styles            | Global resets, base  |
| Layout spacing (theme spacing)    | Page-level layout    |
| Theme colors from palette         | Body background      |
| Responsive via `sx` breakpoints   | Global media queries |

## The `sx` Prop

Best for one-off style overrides on any MUI component. Accesses theme tokens directly:

```tsx
<Box
    sx={{
        bgcolor: 'background.paper',
        p: 2,
        minWidth: 300,
        '&:hover': {
            bgcolor: 'primary.main',
            opacity: [0.9, 0.8, 0.7],  // responsive array
        },
    }}
/>
```

## The `styled()` API

Use for reusable styled components with theme access:

```tsx
import {styled} from '@mui/material/styles';

const StyledButton = styled(Button)(({theme}) => ({
    padding: theme.spacing(1, 3),
    borderRadius: 0,
    '&:hover': {
        backgroundColor: theme.palette.primary.dark,
    },
}));
```

## MUI Theme

- ThemeProvider + CssBaseline are **implemented** at `@utils/mui/ThemeProvider.tsx` with theme at `@utils/mui/theme.ts`.
- The theme wraps the entire app in `main.tsx` (outside BrowserRouter).
- Use theme color tokens: `primary.main`, `text.secondary`, `error.main`, `background.paper`.
- Use custom tokens via `theme.palette.beige.main`, `theme.palette.backgroundInput`, etc. (see `theme.ts` for full augmented palette).
- Never hardcode colors — use palette variables.

## MUI Components Usage

- **TextField**: use `label` prop (not `placeholder` alone). Wire with RHF's `register()`.
- **Button**: use `variant="contained"` / `"outlined"` / `"text"`, disable during loading.
- **Alert**: use `severity="error"` for server errors.
- **IconButton**: always pass `aria-label` or `label`.
- **Container**: use `maxWidth` prop for responsive containment.
- **Box**: the generic layout primitive — use `sx` for spacing, display, flex.

## SASS Rules

- Import abstracts via barrel: `@use '../abstracts' as a;`
- **Never** omit `.scss` extension in `@use` — this project uses it (current codebase uses it in `_base.scss` — keep consistent, but prefer omitting it in new files).
- **Never** use `!important`. Use `sx` or `styled()` instead.
- **Never** use `transition: all`. Specify exact properties.
- **Never** use `overflow: hidden` on `body` globally.
- **Never** target `.Mui*` classes in SASS files — use `sx` or `styled()`.
- Colors only in `abstracts/_colors.scss` — never hardcode hex in component SASS.

## What This Project Uses

- MUI 9 (`@mui/material`, `@mui/icons-material`)
- Emotion 11 (`@emotion/react`, `@emotion/styled`)
- SASS for global styles only
- Hardcoded colors in SASS (debt — move to palette)
- Deep MUI class targeting in SASS (debt — use sx instead)
