# Table Tune Design System

## Theme (Dark Mode Only)
- MUI dark theme via src/utils/mui/theme.ts
- Font: 'Inter', 'Roboto', 'Helvetica', 'Arial', sans-serif
- borderRadius: 8 (MUI default)

### Custom Palette Tokens
- backgroundSurface: #1B1F2A (card/modal surfaces)
- backgroundSurfaceLight: #252B38 (hover/elevated)
- backgroundInput: #202736 (input bg)
- borderPrimary: #313949 (default dividers)
- borderLight: #475569 (hover borders)
- borderFocus: #5B8CFF (focus ring)
- textMuted: #94A3B8 (placeholder, muted)
- beige.main: #F0BB78 (selected nav item)
- gradientPrimary: linear-gradient(135deg, #5B8CFF 0%, #8B5CF6 100%)
- gradientGold: linear-gradient(135deg, #F0BB78 0%, #D89B50 100%)
- gradientDark: linear-gradient(180deg, #151A25 0%, #0B0F19 100%)
- background.default: #12161F (page bg)
- glassBackground: rgba(255,255,255,0.05)
- glassBorder: rgba(255,255,255,0.08)

## Styling Approach
- **90%+ sx prop** — inline styling dominant pattern
- styled() in .styles.ts files for complex/reusable containers
- SASS files are DEAD — all imports commented out, values stale
- No CSS Modules, no CSS-in-JS beyond Emotion

## Responsive Strategy (MUI breakpoints)
- xs: 0px (mobile)
- sm: 600px (tablet)
- md: 900px (small desktop)
- lg: 1200px (large desktop)

### Data Display
- Desktop/tablet (≥600px): Tables (MUI Table)
- Mobile (<600px): Cards (EventCard, ReservationCard, etc.)
- Switching via display: {xs: 'none', sm: 'block'} pattern

## UI Component Patterns
- **Buttons**: gradient primary CTAs, textTransform: 'none', fullWidth on mobile
- **Search fields**: SearchRounded icon, height: {xs: 44px, md: 42px}, borderRadius: 14px, backgroundInput bg
- **Dialogs**: borderRadius: 20px via MuiPaper-root override
- **Cards**: gradient accent border-left, hover lift effect (translateY(-1px)), subtle glow shadow
- **Empty states**: centered icon (64px, 0.4 opacity) + 18px bold title + 14px muted description (maxWidth 320px)
- **Loading**: CircularProgress centered, skeleton rows in tables

## Layout Pattern
- DashboardLayout: full-screen pages, temporary drawer (no permanent sidebar), MobileBottomNav at bottom
- Page structure: title → helper text → divider → search/actions row → tabs → scrollable content
- Mobile bottom navigation: 3 tabs (Overview/Events/Menu), beige selection color
