# TableTune Session Summary

## Goal
Maintain TableTune venue platform — onboarding, floor maps, responsive fixes

## Done This Session
- Removed background images + overlay from VenuesOnboardingStep cards
- Text colors use MUI theme tokens (text.primary, text.secondary, text.disabled)
- Locked cards use `action.disabledBackground`
- FloorMapsPage: no `formatUpdated`, always shows `updatedAt`
- Mobile empty-state: `{xs: '60vh', md: '40vh'}`
- PageHeader.tsx created then reverted/deleted — not needed
- ProtectedLayout: created then simplified to pass-through `<Outlet />`
- DashboardHeader reverted to original (no PageHeader delegation)
- FloorMapsPage Container padding reverted (`pb` → `py`)
- FloorMapsPage header: Dashboard button (gradient, home icon) + Add Floor button
- Table spans full Container width (no maxWidth)
- ProtectedLayout removed, routes flattened
- docs/pages/floor-maps.md, docs/stack/routing.md updated

## NavigationDrawer
- Floors (`/floor-maps`) added to Dashboard section, under Venues — icon: LayersIcon
- Nav section wraps in `<Box sx={{flex: 1, overflowY: 'auto'}}>` — scrollable on small screens
- Header and footer stay fixed, only nav list scrolls

## Current State
- **1245 tests pass**, lint 0 errors, typecheck 3 pre-existing VenuesPage.tsx errors only
- DashboardHeader uses original inline implementation with useDrawer + NavigationDrawer
- DashboardLayout unchanged (Dashboard.tsx, DashboardLayout.tsx, DashboardLayout.test.tsx — git clean)
- ProtectedLayout is simple pass-through: `<Box><Outlet /></Box>` — no shared header
- NavigationDrawer + DrawerContextProvider only inside DashboardLayout (Dashboard page)
- FloorMapsPage has its own Container padding (py: {xs: 3, md: 4})

## Key Decision
No shared navbar outside `/dashboard`. Dashboard page keeps its own header via DashboardLayout.
