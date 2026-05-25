# Design Tokens — Color Palette

> Source: `src/sass/abstracts/_colors.scss` — always use these SASS variables, never hardcode hex values.

## Brand Colors

| Token              | Value                    | Usage                               |
|--------------------|--------------------------|-------------------------------------|
| `$obsidian-blue`   | `rgba(28, 36, 50, 0.87)` | Deep dashboard blue                 |
| `$midnight-violet` | `#211C2C`                | Dark purple accent, page background |

## Luxury Accent System

| Token          | Value     | Usage                          |
|----------------|-----------|--------------------------------|
| `$beige`       | `#F0BB78` | Premium gold/beige accents     |
| `$beige-dark`  | `#D89B50` | Hover state for beige elements |
| `$beige-light` | `#FFE2B8` | Soft highlight backgrounds     |
| `$brown`       | `#543A14` | Luxury brown                   |
| `$brown-light` | `#7A5522` | Lighter brown variant          |
| `$brown-dark`  | `#38250D` | Darker brown variant           |

## Primary Action Colors

| Token            | Value     | Usage                          |
|------------------|-----------|--------------------------------|
| `$primary`       | `#5B8CFF` | CTAs, buttons, primary actions |
| `$primary-hover` | `#4A7AE8` | Button hover state             |
| `$primary-light` | `#DCE7FF` | Light blue backgrounds         |

## Background System

| Token               | Value     | Usage                   |
|---------------------|-----------|-------------------------|
| `$bg-app`           | `#12161F` | App background          |
| `$bg-sidebar`       | `#151A25` | Sidebar/navigation      |
| `$bg-surface`       | `#1B1F2A` | Cards, modals, surfaces |
| `$bg-surface-light` | `#252B38` | Elevated surfaces       |
| `$bg-hover`         | `#2F3746` | Hover states            |
| `$bg-input`         | `#202736` | Input fields            |

## Text System

| Token             | Value     | Usage                    |
|-------------------|-----------|--------------------------|
| `$text-primary`   | `#F9F9F9` | Primary text (white-ish) |
| `$text-secondary` | `#CBD5E1` | Secondary text           |
| `$text-muted`     | `#94A3B8` | Muted/placeholder text   |
| `$text-disabled`  | `#64748B` | Disabled text            |
| `$text-gold`      | `#F0BB78` | Gold accent text         |
| `$text-dark`      | `#0B0F19` | Dark text (on light bg)  |

## Border System

| Token             | Value                       | Usage            |
|-------------------|-----------------------------|------------------|
| `$border-primary` | `#313949`                   | Default borders  |
| `$border-light`   | `#475569`                   | Lighter borders  |
| `$border-focus`   | `#5B8CFF`                   | Focus ring color |
| `$border-gold`    | `rgba(240, 187, 120, 0.35)` | Gold borders     |

## Status Colors

| Token            | Value     | Usage               |
|------------------|-----------|---------------------|
| `$success`       | `#22C55E` | Success             |
| `$success-light` | `#DCFCE7` | Success backgrounds |
| `$warning`       | `#F59E0B` | Warning             |
| `$warning-light` | `#FEF3C7` | Warning backgrounds |
| `$error`         | `#EF4444` | Error               |
| `$error-light`   | `#FEE2E2` | Error backgrounds   |
| `$info`          | `#38BDF8` | Info                |
| `$info-light`    | `#D6F4FF` | Info backgrounds    |

## Neutral Colors

| Token          | Value     | Usage                       |
|----------------|-----------|-----------------------------|
| `$white`       | `#F9F9F9` | Near-white (not pure white) |
| `$black`       | `#0B0F19` | Near-black                  |
| `$gray`        | `#969696` | Neutral gray                |
| `$dark-gray`   | `#1B1C1D` | Dark neutral                |
| `$darker-gray` | `#424242` | Medium-dark neutral         |

## Effects

| Token               | Value                          | Usage                |
|---------------------|--------------------------------|----------------------|
| `$shadow-sm`        | `0 1px 2px rgba(0,0,0,0.15)`   | Small shadow         |
| `$shadow-md`        | `0 4px 12px rgba(0,0,0,0.25)`  | Medium shadow        |
| `$shadow-lg`        | `0 12px 30px rgba(0,0,0,0.35)` | Large shadow         |
| `$overlay-dark`     | `rgba(0,0,0,0.65)`             | Dark overlay         |
| `$glass-background` | `rgba(255,255,255,0.05)`       | Glassmorphism bg     |
| `$glass-border`     | `rgba(255,255,255,0.08)`       | Glassmorphism border |

## Gradients

| Token               | Value                                               |
|---------------------|-----------------------------------------------------|
| `$gradient-primary` | `linear-gradient(135deg, #5B8CFF 0%, #8B5CF6 100%)` |
| `$gradient-gold`    | `linear-gradient(135deg, #F0BB78 0%, #D89B50 100%)` |
| `$gradient-dark`    | `linear-gradient(180deg, #151A25 0%, #0B0F19 100%)` |

## Naming Convention

All color tokens use **kebab-case**: `$obsidian-blue`, `$midnight-violet`, `$bg-surface`, `$text-muted`. Never misname colors — use descriptive names (e.g., `$white` is actually `#F9F9F9`, not pure `#FFFFFF`).

## Usage Rules

- Colors only in `abstracts/_colors.scss` — never hardcode hex values in component SASS.
- Use SASS variables in `.scss` files, MUI theme tokens in `sx`/`styled()`.
- When defining MUI theme overrides, map these tokens to MUI palette slots (`primary.main`, `background.default`, `text.primary`, etc.).
