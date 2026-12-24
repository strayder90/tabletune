# Styling Rules

## MUI vs SASS

| Use MUI (`sx`, `styled()`, theme)  | Use SASS                           |
|------------------------------------|------------------------------------|
| Component-level styles             | Global resets, base styles         |
| Layout spacing (`theme.spacing()`) | Page-level layout (auth centering) |
| Theme colors (`theme.palette.*`)   | Background colors on body/html     |
| Responsive breakpoints (MUI `sx`)  | Media queries for global elements  |

## SASS
- Import abstracts via barrel: `@use '../abstracts' as a;`
- NEVER use `@use` with `.scss` extension — omit it.
- NEVER use `!important`. Use `sx` prop or `styled()` instead.
- NEVER use `transition: all`. Specify exact properties.
- NEVER use `overflow: hidden` on `body` globally.
- Keep color values only in `abstracts/_colors.scss` — never hardcode hex values in component SASS.
- NEVER target `.Mui*` classes in SASS. Use MUI's `sx` prop or `styled()` API instead.
- Use `min-width` for mobile-first responsive breakpoints.
- Use kebab-case for SASS color variables: `$obsidian-blue`, `$midnight-violet`.
- Never misname colors — use descriptive names (e.g. `$off-white` not `$white` for `#f9f9f9`).

## Styled Components (.styles.ts)

- Extract repeated `styled()` components into `ModuleName.styles.ts` files.
- Place them in the module's `styles/` directory: `src/modules/<feature>/styles/<ComponentName>.styles.ts`
- The `.styles.ts` file exports the styled components by name.
- Import `styled` from `@mui/material/styles` (not `@mui/material`).
- Keep one-off responsive layout (`direction: {xs: 'column', md: 'row'}`) in `sx` — `styled()` cannot replicate MUI's responsive shorthand.

## Responsive Layout Rules

See `.ai/context/responsive-strategy.md` for the full strategy. These are the non-negotiable rules:

1. **Mobile-first**: always use `min-width` breakpoints (via MUI's `{xs}|sm|md|lg|xl` object syntax). Never use `max-width`.
2. **MUI Grid for page layout**: use `<Grid container>` + `<Grid size={{xs: 12, md: 6}}>` — never raw CSS `display: grid`.
3. **Responsive `sx` over media queries**: component-level responsive styles go in the `sx` prop with responsive objects, never in SASS media queries.
4. **SASS media queries**: only for global/base elements (body, html, app-level containers), and must use `min-width`.
5. **Touch targets**: minimum 44x44px for all interactive elements (buttons, links, inputs).
6. **No fixed heights**: use `minHeight` instead of `height` for containers, or let content flow.
7. **No horizontal scroll**: test all widths from 320px to 1440px.
8. **Container for page width**: use MUI `<Container>` with `maxWidth` prop — never hardcode `max-width` in CSS.

## Component Styling Rules

See `.ai/context/component-architecture.md` for the full guide with code examples. These are the non-negotiable rules:

1. **Form fields**: use `gap: 2` (16px) between fields, stack vertically. Wrap in `<Stack spacing={2}>`.
2. **TextFields**: always use the `StyledTextField` pattern (dark theme autofill fix) — never raw `<TextField>` without autofill styling.
3. **Buttons**: submit = `contained`, cancel = `outlined`. Right-aligned on desktop, full-width column on mobile.
4. **Button order**: Cancel (left) → Submit/Confirm (right). On mobile column-reverse: Submit on top.
5. **Dialogs**: use MUI Dialog with `maxWidth="sm" fullWidth`. DialogActions for buttons.
6. **Cards**: use `sx={{height: '100%'}}` for equal-height cards in a grid.
7. **Loading states**: prefer `<CircularProgress size={40} />` for data-fetching loading states. `<LinearProgress />` may be used for submission progress bars within dialogs (existing pattern in CreateStaffDialog, EventFormDialog, CreateVenueDialog). For page loading: spinner under divider with content hidden. For mutations: inline spinner on button or content area.
8. **Empty states**: show centered text with "No items found" heading and secondary instruction.
9. **Colors**: use theme palette tokens only — `bgcolor: 'background.paper'`, `color: 'text.secondary'`, etc.
    - Note: hardcoded hex colors remain project-wide in status style maps (StaffTable, TablesPage, StaffCard). These should gradually migrate to theme palette tokens.
10. **No inline `<form>` styling** in JSX — use `styled('form')` or `sx` prop.
11. **Error display**: field errors via `TextField error+helperText`, form errors via `ErrorBanner`.
12. **Alerts and banners**: always `AppBanner` or one built on it (`ErrorBanner`, `SuccessBanner`, `PageInfoBanner`). MUI's `Alert` is not allowed; ESLint rejects the import.
