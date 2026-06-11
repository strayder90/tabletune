# Responsive Strategy

> The definitive guide to responsive layout for this project.
> This app targets **mobile**, **tablet**, and **desktop** — every component must adapt.
> Layout is **mobile-first** — design for the smallest screen first, then enhance upward.

## Device Targets

| Category | Width        | Usage Notes                    |
|----------|--------------|--------------------------------|
| Mobile   | < 600px      | Phones, portrait small tablets |
| Tablet   | 600px–1024px | Landscape phones, tablets      |
| Desktop  | > 1024px     | Laptops, monitors              |

## Breakpoints (MUI Default)

MUI's default breakpoints are used (no customization in theme). Learn them:

| Key  | Value  | Target             |
|------|--------|--------------------|
| `xs` | 0px    | Mobile phones      |
| `sm` | 600px  | Tablets / phablets |
| `md` | 900px  | Small desktops     |
| `lg` | 1200px | Large desktops     |
| `xl` | 1536px | Extra large        |

Use the **semantic breakpoint**, not a raw pixel value:
- `{xs: 'column', sm: 'row'}` — stack on phone, row on tablet+
- `{xs: 12, md: 6}` — full width on mobile, half on desktop

## Layout Philosophy

### Golden Rule
```
MUI `sx` responsive arrays/objects → MUI `Grid`/`Stack` → `styled()` → SASS media queries
```
Prefer the leftmost option. SASS media queries are last resort for global/page-level layouts only.

### Grid System (MUI Grid v2)
- Use `<Grid container>` + `<Grid item>` for page-level responsive layouts
- Specify `size` prop on Grid items: `{xs: 12, md: 6, lg: 4}`
- Use `spacing` on the container for gutters
- **Never** use CSS `display: grid` manually — use MUI's Grid

### Stack
- Use `<Stack>` for simple flex layouts with consistent spacing
- Use `direction` with responsive object: `direction={{xs: 'column', md: 'row'}}`
- Use `spacing` for gap

### Container
- Use `<Container maxWidth="lg"`> or `"xl"` for page-level content width
- Do NOT hardcode `maxWidth` in pixels — always use MUI Container

### Responsive Arrays in `sx`
MUI 9 supports the responsive array syntax:
```tsx
<Box
  sx={{
    width: ['100%', '50%', '33%'],  // xs, sm, md and up
    p: [2, 3, 4],                    // padding scales up
  }}
/>
```

### The `sx` Responsive Object (preferred over arrays for clarity)
```tsx
<Box
  sx={{
    display: {xs: 'block', md: 'flex'},
    flexDirection: {xs: 'column', md: 'row'},
    gap: {xs: 1, md: 3},
  }}
/>
```

## Touch Targets (Mobile-First)

- Minimum interactive target: **44x44px** (buttons, icon buttons, links)
- Form fields must be tall enough to tap on mobile (`minHeight: 48px` on inputs)
- Spacing: use `theme.spacing()` multipliers — `p: 2` (16px), `gap: 2`
- Margins: `mx: 2` on mobile, increase to `mx: 4` on desktop via responsive object

## What NOT to Do

- ❌ Don't use SASS media queries for component-level responsive behavior — use MUI `sx` responsive syntax
- ❌ Don't hardcode `width` in px — use % or MUI Grid
- ❌ Don't use `max-width` media queries (desktop-first) — use `min-width` (mobile-first)
- ❌ Don't target MUI classes in SASS for responsive tweaks — use `sx` prop
- ❌ Don't set `overflow: hidden` on `body` — scope to containers
- ❌ Don't use `display: grid` manually — use MUI Grid component
- ❌ Don't set fixed heights on containers — let content determine height
- ❌ Don't use `vh`/`vw` for sizing — use % or MUI spacing

## Testing Responsive Behavior

- Open Chrome DevTools device toolbar (Ctrl+Shift+M)
- Test at: 360px (mobile), 768px (tablet), 1024px (small desktop), 1440px (large desktop)
- Verify no horizontal scroll at any width
- Verify touch targets are ≥44px on touch devices

---

## Floor Editor — Viewport Requirement

The Floor Plan Editor (Edit Mode) requires a **minimum viewport width of 1440px** (maps to ~15.6" laptop screen). This is enforced by the app — edit mode is blocked on smaller screens.

| Mode      | Min viewport               | Behavior on small screens                                  |
|-----------|----------------------------|------------------------------------------------------------|
| Edit Mode | ≥1440px (custom threshold) | Blocked with dialog: "This tool requires a larger screen." |
| View Mode | No minimum                 | Read-only canvas works on all screen sizes                 |

### Implementation

```tsx
import { useMediaQuery } from '@mui/material';

const isEditModeAllowed = useMediaQuery('(min-width:1440px)');
```

The 1440px threshold sits between MUI's `lg` (1200px) and `xl` (1536px) breakpoints. This is intentional — the floor editor needs more horizontal real estate than a typical app page.

### Affected components
- `FloorEditorPage` — gates edit mode access
- `FloorEditorTopBar` — shows/hides edit tools based on mode
- `FloorCanvas` — renders as interactive or read-only based on mode

### Related docs
- `docs/architecture/floor-plan-editor.md` — full floor editor spec with mode architecture
