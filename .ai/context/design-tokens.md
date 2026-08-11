# Design Tokens — Color Palette

> Last verified: 2026-08-11

> **Source of truth: `src/utils/mui/theme.ts`** — `themePalette` object + the augmented MUI `Palette` (28 custom tokens via `declare module '@mui/material/styles'`). Components reference tokens through `theme.palette.*` in `sx`/`styled()`.
>
> The SASS layer is **dead**: `src/sass/style.scss` is fully commented out and `abstracts/_colors.scss` holds only ~12 legacy vars (mostly stale vs the theme). Do NOT treat SASS variables as the token source. `src/utils/mui/colorTokens.ts` also exports standalone constants (status/role/accent) used by some components.

## Background System

| Token (`theme.palette.*`) | Value     | Usage                           |
|---------------------------|-----------|---------------------------------|
| `background.default`      | `#12161F` | App background (backgroundApp)  |
| `background.paper`        | `#1B1F2A` | Cards, modals, surfaces         |
| `backgroundSurface`       | `#1B1F2A` | Cards/surfaces (explicit token) |
| `backgroundSurfaceLight`  | `#252B38` | Elevated surfaces               |
| `backgroundInput`         | `#202736` | Input fields                    |

## Border System

| Token             | Value     | Usage            |
|-------------------|-----------|------------------|
| `divider`         | `#313949` | Default divider  |
| `borderPrimary`   | `#313949` | Default borders  |
| `borderLight`     | `#475569` | Lighter borders  |
| `borderFocus`     | `#5B8CFF` | Focus ring color |

## Text System

| Token             | Value     | Usage                    |
|-------------------|-----------|--------------------------|
| `text.primary`    | `#F9F9F9` | Primary text (white-ish) |
| `text.secondary`  | `#CBD5E1` | Secondary text           |
| `text.disabled`   | `#94A3B8` | Muted/disabled text      |
| `textMuted`       | `#94A3B8` | Muted text (explicit)    |

## Status & Action Colors

| Token              | Value     | Usage                 |
|--------------------|-----------|-----------------------|
| `primary.main`     | `#5B8CFF` | CTAs, primary actions |
| `primary.dark`     | `#4A7AE8` | Button hover          |
| `primaryHover`     | `#4A7AE8` | Hover (explicit)      |
| `success.main`     | `#22C55E` | Success               |
| `warning.main`     | `#F59E0B` | Warning               |
| `error.main`       | `#EF4444` | Error                 |
| `info.main`        | `#38BDF8` | Info                  |
| `statusActive`     | `#4CAF50` | Active status         |
| `statusPending`    | `#FFA726` | Pending status        |
| `statusDisabled`   | `#9E9E9E` | Disabled status       |
| `goldAccent`       | `#FFB300` | Gold accent           |

## Accent & Role Colors

| Token               | Value     | Usage                    |
|---------------------|-----------|--------------------------|
| `accentBlue`        | `#3B82F6` | Blue accent (reserved)   |
| `accentOrange`      | `#F59E0B` | Orange accent (occupied) |
| `accentGreen`       | `#22C55E` | Green accent             |
| `accentPurple`      | `#8B5CF6` | Purple accent            |
| `roleVenueOwner`    | `#7C5CFC` | Venue-owner role color   |
| `roleManager`       | `#5B8CFF` | Manager role color       |
| `roleHostess`       | `#FF6B9D` | Hostess role color       |
| `roleStaff`         | `#4CAF50` | Staff role color         |
| `floorMapDefaultBg` | `#333333` | Floor map canvas default |
| `beige.main`        | `#F0BB78` | Beige/gold accents       |
| `beige.dark`        | `#D89B50` | Beige hover              |
| `beigeDark.main`    | `#D89B50` | Darker beige variant     |

## Effects & Gradients

| Token             | Value                                               | Usage                |
|-------------------|-----------------------------------------------------|----------------------|
| `glassBackground` | `rgba(255,255,255,0.05)`                            | Glassmorphism bg     |
| `glassBorder`     | `rgba(255,255,255,0.08)`                            | Glassmorphism border |
| `gradientPrimary` | `linear-gradient(135deg, #5B8CFF 0%, #8B5CF6 100%)` | Primary gradient     |
| `gradientGold`    | `linear-gradient(135deg, #F0BB78 0%, #D89B50 100%)` | Gold gradient        |
| `gradientDark`    | `linear-gradient(180deg, #151A25 0%, #0B0F19 100%)` | Dark gradient        |

## Naming Convention

Custom tokens are **camelCase** (`backgroundSurface`, `textMuted`, `borderPrimary`) in the MUI palette, defined in the `declare module '@mui/material/styles'` augmentation in `theme.ts`. `themePalette` mirrors the legacy kebab-case dashboard palette shape (`backgroundApp`, `textPrimary`, …) for compatibility — prefer `theme.palette.*` tokens in `sx`/`styled()`.

## Usage Rules

- Reference tokens via `theme.palette.*` (or string shorthand like `'backgroundSurface'`, `'borderPrimary'`, `'textMuted'`) in `sx`/`styled()`.
- NEVER hardcode hex values in components — use palette tokens. Known debt: ~51 hardcoded hex values still in `.tsx` files (tables/reservations/floors pages) — do NOT add more.
- Adding a token: extend both `Palette` and `PaletteOptions` in the `theme.ts` augmentation, set a value in `palette`, and add it to `themePalette` for compat.
