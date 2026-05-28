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
