# Tabletune — Staff Module

## Stack
React 19, TypeScript, Vite 8, MUI 9, Redux Toolkit 2, TanStack Query 5, Firebase 13, Zod 4

## Staff Module (`/admin/staff`)
- Real Firestore CRUD via `users` collection
- Roles: `manager`, `hostess`, `staff` (assignable) + `venue_owner` (system-level, onboarding only)
- CRUD hooks: `useCreateUserAccount` (Auth account + user doc at `users/<authUid>` via Identity Toolkit REST), `useUpdateUser`, `useDeleteUser`
- `StaffFilters` — compact search, role dropdown, venue dropdown (hidden if ≤1), reset + search buttons
- `StaffTable` — visual status pill (green "ACTIVE" / gray "DISABLED"), edit icon on hover
- `CreateStaffDialog` — dual create/edit mode, inline delete confirmation, Active switch toggle
- Filter state split: input (UI) vs applied (on Search click or Enter)
- No navigation on step completion during onboarding (steps 2,3 stay on `/venues`)
- Post-login routing: org-assigned staff (`manager`/`hostess`/`staff`) land straight on `/dashboard`, skipping
  onboarding — role read from the Firestore profile via `useUser(uid)` (Redux auth user holds only `{uid,email,name}`);
  `AuthorizationPage`, `DashboardGuard`, `OnboardingGuard` check `isStaffRole(profile?.role)` (`@utils/roleUtils`) before
  consulting the owner-centric venue gate; staff venues resolve from the user doc `venueIds` via `useVenuesByIds`
  (`@/services/venues#getVenuesByIds` — parallel `getDoc`, rules-safe), with `useActiveVenue` auto-selecting the first
  assigned venue

## Key files
- `src/modules/staff/pages/StaffPage.tsx`
- `src/modules/staff/components/StaffFilters.tsx`
- `src/modules/staff/components/CreateStaffDialog.tsx`
- `src/modules/staff/components/StaffTable.tsx`
- `src/hooks/users.hooks.ts`
- `src/services/users.ts`
- 4 test files, 1662 total tests passing

## Docs audit (Jun 23 2026)
- `docs/pages/staff.md` — rewritten for current CRUD implementation
- `.ai/architecture/route-hierarchy.md` — PlaceholderPage → StaffPage
- `.ai/skills/data-firestore/SKILL.md` — security rules: `staff/` → `users/` collection
- `.ai/context/known-issues.md` — removed "staff" from missing UI bullet
- `docs/pages/navigation-drawer.md` — role labels corrected
- `.ai/architecture/permissions-matrix.md` — roles caveat updated
- `.ai/memory/module-map.md` — staff/ and venues/ modules added
