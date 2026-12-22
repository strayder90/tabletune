# Responsive Strategy

> Last verified: 2026-08-11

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

> **Raw-grid exception:** the dashboard two-column layout (`dashboard-active-grid`, lg+) uses raw CSS
> `display: grid` (`minmax(0, 2fr) minmax(0, 1fr)` — not expressible in MUI Grid v2), following the
> metrics-grid (`dashboard-metrics-grid`, 2×2) and EventsPage precedents (component-architecture.md §9).
> Do **NOT** convert these to MUI Grid.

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

The Floor Plan Editor (Edit Mode) requires a **minimum viewport width of 1440px** (maps to ~15.6" laptop screen). This
is enforced by the app — edit mode is blocked on smaller screens.

| Mode      | Min viewport               | Behavior on small screens                                  |
|-----------|----------------------------|------------------------------------------------------------|
| Edit Mode | ≥1440px (custom threshold) | Blocked with dialog: "This tool requires a larger screen." |
| View Mode | No minimum                 | Read-only canvas works on all screen sizes                 |

### Implementation

```tsx
import {useMediaQuery} from '@mui/material';

const isEditModeAllowed = useMediaQuery('(min-width:1440px)');
```

The 1440px threshold sits between MUI's `lg` (1200px) and `xl` (1536px) breakpoints. This is intentional — the floor
editor needs more horizontal real estate than a typical app page.

### Affected components

- `FloorEditorPage` — gates edit mode access
- `FloorEditorTopBar` — shows/hides edit tools based on mode
- `FloorCanvas` — renders as interactive or read-only based on mode

### Related docs

- `docs/archive/architecture/floor-plan-editor.md` — full floor editor spec with mode architecture

---

## Responsive Data Display Strategy

> **Global rule for displaying collections of data across all devices.**
> Tables on desktop/tablet — Cards on mobile. No exceptions.

### Desktop / Tablet (≥600px)

Use **tables** for all data collections:

| Page          | Component           |
|---------------|---------------------|
| Users         | Users Table         |
| Events        | Events Table        |
| Reservations  | Reservations Table  |
| Venues        | Venues Table        |
| Organizations | Organizations Table |
| Staff         | Staff Table         |
| Floor Maps    | Floor Maps Table    |

- Keep existing table implementations
- Preserve current sorting, filtering, and search behavior
- Do not redesign existing desktop tables

### Mobile (<600px)

Do **NOT** render tables on mobile. Replace with responsive **cards**.

| Desktop            | Mobile            |
|--------------------|-------------------|
| Users Table        | User Cards        |
| Events Table       | Event Cards       |
| Reservations Table | Reservation Cards |
| Venues Table       | Venue Cards       |
| Staff Table        | Staff Cards       |
| Floor Maps Table   | Floor Map Cards   |

#### Card Structure

Every mobile card follows this pattern:

```
┌─────────────────────┐
│ Header              │  ← Most important info (name, role, date)
│                     │
│ Content             │  ← Key summary fields only (email, venue, status)
│                     │
│ Footer              │  ← Status chip, last updated, metadata
│              ›      │  ← ChevronRight = tap for details
└─────────────────────┘
```

**Header** — Primary identifier:

```
User Name
Role
```

```
Event Name
Event Date
```

```
Venue Name
Venue Type
```

**Content** — Key summary only, avoid every available field:

```
Email
Assigned Venue
Status
```

**Footer** — Status chip + important metadata:

```
[Active]  [Pending]  [Disabled]
```

**Details Navigation** — ChevronRight icon communicates "Tap to view details".

### Details Pages

Tapping a card navigates to a dedicated details page:

```
/admin/staff/:userId
/events/:eventId
/reservations/:reservationId
/venues/:venueId
/floors/:floorMapId
```

Details pages display the full dataset that would normally appear in desktop tables.

## Search Filter Layout

Search/filter TextFields follow a consistent responsive pattern across all operations pages:

### Mobile (<600px)
- `fullWidth` — takes full container width
- Positioned under the divider or tabs area
- No width constraint

### Desktop (≥600px)
- Fixed width: `300px` (not full width)
- Left-aligned under the divider
- `display: {xs: 'none', sm: 'flex'}` — hidden on mobile, visible on desktop

### Implementation Pattern
```tsx
{/* Mobile — full width */}
<TextField
    fullWidth
    sx={{display: {xs: 'flex', sm: 'none'}, mb: 2}}
    data-testid='search-mobile'
/>

{/* Desktop — 300px left-aligned */}
<TextField
    sx={{display: {xs: 'none', sm: 'flex'}, mb: 2, width: 300}}
    data-testid='search-desktop'
/>
```

Both share the same `searchQuery` state and `onChange` handler — they're the same logical filter, just different layouts.

### Benefits

- Eliminates horizontal scrolling on mobile
- Improves readability on small screens
- Creates a consistent mobile experience across all modules
- Reuses the same UI pattern everywhere
- Keeps desktop experiences completely unchanged

### Implementation Requirements

- Do **NOT** modify existing desktop table behavior
- Use responsive switching based on screen size (`useMediaQuery` or `sx` `display: {xs: 'none', md: 'table-cell'}`)
- Use existing MUI breakpoints (`xs` = mobile, `md`+ = desktop)
- Reuse card components where possible
- Follow existing TableTune design system (dark theme, tokens)
- Maintain current routing and business logic
- Do not introduce regressions to desktop views

### Expected Outcome

```
Desktop / Tablet  →  Tables
Mobile            →  Cards → Chevron → Details Page
```

This is the **standard approach** for every data collection in TableTune.
