# Styling and Design System

## Purpose
Describes the theming, styling tools, and responsive rules that define the UI. Audience: developers implementing screens or shared components.

## Overview
MUI 9 with Emotion provides the component system, supported by a custom theme and SASS files. Date inputs use MUI X date pickers under `LocalizationProvider(AdapterDayjs)`. Styling must follow a mobile-first responsive strategy across phone, tablet, and desktop breakpoints.

| Concern | Location | Tool |
|---|---|---|
| Theme | `src/utils/mui/theme.ts` | MUI theme, palette, typography |
| Color tokens | `src/utils/mui/colorTokens.ts` | Shared color values |
| Global styles | `src/sass/` | SASS compiled by `build-css` |
| Date localization | `LocalizationProvider(AdapterDayjs)` | MUI X date pickers, Dayjs |

## Architecture
`ThemeProvider` wraps `BrowserRouter` from outside so both the sign-in page and protected routes receive the theme. `LocalizationProvider` sits inside `PersistGate` around `App`, giving every page access to date pickers. Shared dialog and page styling is centralized in `src/modules/app/constants/index.ts` and `dialogSlotProps.ts` to avoid ad-hoc overrides. Design tokens and responsive conventions are documented in the `.ai/` context notes.

## Implementation Details
The theme is exported from `src/utils/mui/theme.ts`, with supporting types and color tokens in neighboring files under `src/utils/mui/`. Emotion is the runtime for MUI `sx` and `styled` usage. SASS files under `src/sass/` are compiled with `npm run build-css` and watched with `npm run watch-css`. `vite-plugin-pwa` and `workbox-window` provide PWA assets and service-worker support configured by `pwa-assets.config.ts` and `vite.config.ts`. `dayjs` drives date formatting utilities across modules.

## Source Code References
- `src/utils/mui/theme.ts` — MUI theme definition.
- `src/utils/mui/colorTokens.ts` — shared color tokens.
- `src/modules/app/constants/index.ts` (`dialogPaperSx`) — shared dialog styling.
- `vite.config.ts` — PWA and build chunking configuration via `vite-plugin-pwa`.
- `pwa-assets.config.ts` — PWA asset generation.

## Dependencies and Relationships
Styling is applied by [Layouts and Navigation](layouts-and-navigation.md) and [Component Architecture](component-architecture.md). Theme availability starts in [Application Entry Points](application-entry-points.md). Adjacent hub: [Backend and Server-Side Architecture](../04-backend/backend-overview.md).

## Important Considerations
All layouts must be responsive across mobile (<600px), tablet (600–1024px), and desktop (>1024px). The platform is used on phones in dark environments, so readability and large interaction targets take priority. User preferences such as timezone, currency, and date format are stored on the profile but are not applied globally; rendering resolves defaults. Do not introduce isolated styling abstractions when a shared token or primitive exists.

## Related Documentation
- [Section hub](frontend-overview.md) and [Theme stack guide](../../stack/theme.md).
- [Project documentation index](../../index.md) and [Design token notes](../../../.ai/context/design-tokens.md).
- [Responsive strategy](../../../.ai/context/responsive-strategy.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Theme, SASS, date localization, tokens, and responsive rules.
> **Verified against:** `src/utils/mui/theme.ts`, `src/utils/mui/colorTokens.ts`, `src/modules/app/constants/index.ts` (`dialogPaperSx`)
> **Not covered / gaps:** Stored user preferences are not applied globally.
