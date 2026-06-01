# MUI Theme System

## Overview

Table Tune uses a custom dark MUI theme with 13 augmented palette tokens for dashboard-specific colors. The theme is built with `createTheme` and extended via module augmentation.

## Files

| File                              | Role                                                        |
|-----------------------------------|-------------------------------------------------------------|
| `src/utils/mui/theme.ts`          | Theme definition + augmentation + exported `themePalette`   |
| `src/utils/mui/ThemeProvider.tsx` | React component wrapping `MuiThemeProvider` + `CssBaseline` |
| `src/utils/mui/index.ts`          | Barrel exports: `theme`, `themePalette`, `ThemeProvider`    |
| `src/utils/mui/types.ts`          | `ThemeProviderProps` type                                   |

## Theme Provider

File: `src/utils/mui/ThemeProvider.tsx`

```typescript
function ThemeProvider({children}: ThemeProviderProps): React.JSX.Element {
    return (
        <MuiThemeProvider theme={theme}>
            <CssBaseline />
            {children}
        </MuiThemeProvider>
    );
}
ThemeProvider.displayName = 'ThemeProvider';
```

- Wraps `MuiThemeProvider` and applies `CssBaseline` (CSS reset + dark background)
- Positioned in `main.tsx` between `QueryProvider` and `BrowserRouter`

## Module Augmentation

File: `src/utils/mui/theme.ts` (top)

```typescript
declare module '@mui/material/styles' {
    interface Palette {
        backgroundSurface: string;
        backgroundSurfaceLight: string;
        backgroundInput: string;
        borderPrimary: string;
        borderLight: string;
        borderFocus: string;
        beige: PaletteColor;
        beigeDark: PaletteColor;
        textMuted: string;
        glassBackground: string;
        glassBorder: string;
        gradientPrimary: string;
        gradientGold: string;
        gradientDark: string;
        primaryHover: string;
    }
}
```

### Custom tokens reference

| Token                    | Value                                       | Usage                               |
|--------------------------|---------------------------------------------|-------------------------------------|
| `backgroundSurface`      | `#1B1F2A`                                   | Card/surface backgrounds            |
| `backgroundSurfaceLight` | `#252B38`                                   | Elevated surfaces, hover states     |
| `backgroundInput`        | `#202736`                                   | Input field backgrounds             |
| `borderPrimary`          | `#313949`                                   | Primary borders                     |
| `borderLight`            | `#475569`                                   | Subtle dividers                     |
| `borderFocus`            | `#5B8CFF`                                   | Focus ring color                    |
| `beige.main`             | `#F0BB78`                                   | Gold/beige accent (VIP, highlights) |
| `beigeDark.main`         | `#D89B50`                                   | Darker gold accent                  |
| `textMuted`              | `#94A3B8`                                   | Secondary/secondary text            |
| `glassBackground`        | `rgba(255,255,255,0.05)`                    | Glass morphism backgrounds          |
| `glassBorder`            | `rgba(255,255,255,0.08)`                    | Glass morphism borders              |
| `gradientPrimary`        | `linear-gradient(135deg, #5B8CFF, #8B5CF6)` | Primary gradient                    |
| `gradientGold`           | `linear-gradient(135deg, #F0BB78, #D89B50)` | Gold accent gradient                |
| `gradientDark`           | `linear-gradient(180deg, #151A25, #0B0F19)` | Dark background gradient            |
| `primaryHover`           | `#4A7AE8`                                   | Primary button hover                |

## Usage Patterns

### In `sx` prop (preferred for one-off responsive styles)
```tsx
<Box sx={{ bgcolor: 'backgroundSurface', borderColor: 'borderPrimary' }} />
<Box sx={{ background: 'gradientGold' }} />
```

### In `styled()` components (preferred for reusable components)
```tsx
const StyledCard = styled(Paper)(({theme}) => ({
    backgroundColor: theme.palette.backgroundSurface,
    border: `1px solid ${theme.palette.borderPrimary}`,
}));
```

### Breakpoints (mobile-first)
```tsx
sx={{
    width: {xs: '100%', sm: '50%', md: '25%'},
    padding: {xs: 1, md: 2},
}}
```

Available breakpoints: `xs` (<600px), `sm` (600–899px), `md` (900–1199px), `lg` (1200–1535px), `xl` (≥1536px).

## Adding New Tokens

1. Add to the `declare module '@mui/material/styles'` block (both `Palette` and `PaletteOptions`)
2. Add the value in `createTheme({ palette: { ... } })`
3. Optionally add to `themePalette` if backward compatibility is needed
4. Use via `theme.palette.yourToken` or `sx={{ color: 'yourToken' }}`

## Backward Compatibility

`themePalette` is exported from `@utils/mui` as a plain object:
```typescript
export const themePalette = { backgroundApp: '#12161F', ... };
```
Use this for contexts where the theme object isn't available (e.g., CSS-in-JS outside MUI).

## Rules

- NEVER hardcode color values — always use theme tokens
- ALWAYS add new colors to the theme augmentation before using them
- Prefer `sx` for one-off responsive layouts, `styled()` for reusable components
- Use `theme.breakpoints.down('sm')` sparingly — prefer the object syntax `{xs: ..., md: ...}`
- Keep `theme.ts` as the single source of truth for all visual tokens
