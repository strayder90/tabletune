# Page: Staff / Users

> Last verified: 2026-09-16

## Purpose

User management page for viewing and managing team members across venues. Lists all staff users from Firestore `users`
collection with their roles, assigned venues, and active/disabled status. Full CRUD: create, edit, delete users.

**Route configuration:** `src/modules/routes.tsx:105-108`

## Route

- **URLs:** `/admin/staff` (staff list) · `/admin/staff/add` (create-staff dialog open) ·
  `/admin/staff/:staffId/edit` (edit-staff dialog open) · `/admin/staff/:staffId/details` (read-only details modal) —
  all four render `StaffPage`, guarded by `DashboardGuard` (inside `DashboardLayout`)
- **Guard:** `DashboardGuard` (inside `DashboardLayout` — requires auth + venue context; bounces to `/onboarding` when
  no venue is selected and onboarding is incomplete)
- **Access:** Requires authentication and dashboard context

## Data Flow

### Inputs

- **Real data:** Firestore `users` collection queried by `organizationId` via `useUsersByOrganization(orgId)` hook
- Venue names resolved from `useVenuesByOwner(ownerId)` — mapped via `venueNameMap` in `StaffPage`
- Users mapped to `StaffMember[]` for table display

### Outputs

- `useCreateUserAccount()` — creates a Firebase Auth account AND the matching user document at `users/<authUid>` (password travels via Identity Toolkit REST, never persisted)
- `useUpdateUser()` — updates user fields (firstName, lastName, email, role, venueIds, isActive)
- `useDeleteUser()` — deletes user document by ID

### Dependencies

- `CreateStaffDialog` — create/edit dialog with validation + inline delete confirmation
- `StaffFilters` — search + role/venue dropdown filters + search/reset buttons
- `StaffTable` — data table with role pills, visual status indicators, edit trigger

## Layout

Shared page shell components from `@modules/app/components` (no per-page inline shell):

```
PageShell (flex column, height: {xs: ['100vh', '100dvh'], sm: ['100vh', '100dvh']}, overflow hidden)
├── PageHeader (flexShrink:0 — fixed header; content scrolls independently, Container pt fallback pair)
│   └── title row (back arrow + "Users" + burger) mb 5px → helper mb 5px → Divider mb 10px → tools: StaffFilters
├── PageScrollArea (flex:1, overflowY:auto, MOBILE_NAV_LIFT bottom reserve) → Loading/Error/Empty/Data (scrolls)
├── MobileBottomNav
└── Dialogs
```

### Header

Rendered via the shared `PageHeader` component (`@modules/app/components/PageHeader`): `title`, `helper`, `onBack`,
`onToggleDrawer`, and `tools` props.

- **Left:** Back arrow (`onBack`) + "Users" title (`h4`, `fontWeight=700`, `fontSize: {xs: '1.35rem', md: '1.75rem'}`)
- **Right:** Burger icon (`MenuOutlined`) — visible on desktop only (`xs: 'none', md: 'inline-flex'`); `onToggleDrawer` triggers `toggleDrawer`
- **Header rhythm (from PageHeader):** title mb 5px → helper mb 5px → divider mb 10px (canonical list-page pattern)
- **Helper text:** "Manage users - N user(s)" (`body1`, `rgba(255, 255, 255, 0.25)`; shows "Loading..." while fetching)
- **Dashboard button:** removed
- **Tools row (`tools` prop):** `StaffFilters` renders below the divider, inside Container (constrained width)

### Filter Bar (`StaffFilters`)

```
[🔍 Search users..._] [Role ▼] [Venue ▼]   [↺] [🔍 Search]
```

- **Search:** Compact `TextField` (`size='small'`), max-width 260px, Enter triggers search
- **Role dropdown:** MUI `Select` with all roles except `venue_owner`, placeholder "Role" in lighter italic
- **Venue dropdown:** All venues from Firestore, placeholder "Venue", **hidden when only 1 venue**
- **↺ Reset:** `IconButton` clears all filters (disabled when no active filters)
- **🔍 Search:** Neutral gray button, applies filters — splits state into input/applied so filters only fire on click or Enter
- **Add User:** Mobile — 44px gradient icon button beside search (Row 1); Desktop — gradient "Add User" button at right of Row 2 (filter row). Lives in `StaffFilters`, not the header
- **Mobile:** Dropdowns stack vertically (`width: 100%` on `xs`) instead of horizontal

### Table (`StaffTable`) — Desktop/Tablet (≥600px)

- 7 columns: Name, Role, Venues, Created at, Updated at, Status, Actions (Last Name column merged into Name; no Email column)
- Venues and Updated at hidden on mobile (`xs: 'none'`, `md: 'table-cell'`)
- **Role:** `STAFF_ROLE_LABELS` display (Manager, Hostess, Staff)
- **Status:** Visual pill indicator — green dot + "ACTIVE" (green bg) or gray dot + "DISABLED" (gray bg)
- **Actions:** `EditOutlined` icon button, hidden by default, shown on row hover. Opens edit dialog
- Hover: `rgba(91,140,255,0.04)` background

### Mobile Cards (`StaffCard`) — Mobile (<600px)

- Replaces table on small screens via `isMobile` check
- Shows: avatar with initials (role-based color), full name, role, email, venue names (joined `', '` via `venueNames?.join(', ')`, '—' fallback), status pill
- "View Details" outlined button → opens read-only `StaffDetailsModal`
- Card click (non-button area) → opens edit dialog directly

### Dialogs

**StaffDetailsModal** (`src/modules/staff/components/StaffDetailsModal.tsx`):
- Read-only modal triggered by "View Details" button on mobile card
- Shows: avatar with initials, name, role subtitle
- Sections: Personal Information (First Name → `PersonOutlined`, Last Name → `BadgeOutlined`), Contact & Role (Email → `EmailOutlined`, Role → `WorkOutlined`, Venue/Venues → `StorefrontOutlined` — label flips to "Venues" when the member has more than one venue; value = venue names joined `', '`, '—' fallback), Status (Current Status → `CheckCircleOutlined`), Dates (Created, Last Updated, Created By, Updated By → `CalendarMonthOutlined`)
- Fields aligned left with 14px icons in `text.disabled` color

**CreateStaffDialog** (`src/modules/staff/components/CreateStaffDialog.tsx`):

- **Dual mode:** Create (no `staff` prop) and Edit (`staff` prop pre-fills form)
- **Title:** "Create New User" or "Edit User"
- **Fields (create mode):** First Name, Last Name, Email (`@luminus.org` suffix), Password (min 8 chars), Role, Venues
  (multi-select venue cards), Active toggle
- **Fields (edit mode):** Same minus Password — not changeable via this form
- **Venue selection:** Clickable venue cards (2-column grid on `sm+`, stacked on `xs`) with checkbox indicator — select
  one or more venues; at least one required (`venueIds` array). A11y: each card is `role="checkbox"` with
  `aria-checked` + venue name as `aria-label`, keyboard-toggleable via Enter/Space. Cards highlight with
  `primary.main` border + `action.hover` background when selected, dark-theme safe (semantic tokens only)
- **Active toggle:** MUI `Switch` at bottom — default ON for create, pre-filled for edit
- **Validation:** Manual state-based — all required, email format, password length, at least one venue
- **Actions (create):** \[Cancel\] \[Reset\] \[Create\] (house action-row pattern) — disabled until firstName, lastName, email, password, role, and at least one venueId are non-empty (venueIds array gated via `venueIds.length > 0`); format errors (email regex, password ≥8) surface on submit once enabled
- **Actions (edit):** \[Delete\] \[Cancel\] \[Save\] — house action-row pattern: all `size='small' fullWidth` in a `gap: 1` flex Box (`width: {xs: '100%', sm: 'auto'}`) inside DialogActions with `justifyContent: {xs: 'stretch', sm: 'flex-end'}` and `borderTop: rgba(255, 255, 255, 0.22)`; mobile (<sm): buttons stretch full-width side by side (equal widths), desktop (sm+): right-aligned auto-width group. No far-left pinned Delete
- **Save dirty-gating (edit):** Save disabled until a field changes — manual snapshot dirty-gate (`computeEditDirty`,
  snapshot captured on open vs current form). Password excluded — not rendered in edit mode (prevents permanent-dirty
  regression). Reverting a change back to the original re-disables Save. Validation still runs on submit (format errors
  surface once Save is enabled).
- **Delete (edit):** Separate nested "Delete User?" confirmation dialog (`maxWidth='xs' fullWidth`, paper `borderRadius: 16px`) — body "Are you sure you want to delete X?"; actions Cancel (outlined) + Delete (contained, `color='error'`), both `size='small'`, disabled while deleting, Delete shows "Deleting..."
- **LinearProgress** shown when submitting or deleting

## States

- **Loading:** `LinearProgress` bar
- **With data:** Table with all rows, header count, interactive filters
- **Filtered (no match):** "No users found." text
- **Empty (no users):** `PeopleOutlined` icon + "No users yet" + "Add your first user"
- **Error:** "Failed to load users. Please try again later."
- **Edit mode:** Dialog pre-filled with user data, password hidden, Active switch set

## Business Rules

1. All staff must be assigned to at least one venue (`venueIds` array required, minimum 1)
2. Role determines permissions (RBAC — future)
3. Staff can be toggled Active/Disabled via isActive boolean
4. Organization context comes from venue owner's `organizationId`
5. `venue_owner` role excluded from staff creation — system-level, assigned via onboarding
6. Email auto-composed as `username@luminus.org`
7. Users created via onboarding (Step 3, on `/onboarding`) do NOT navigate away — stay on the wizard
8. Edit/delete available from `/admin/staff` page only

## Edge Cases

- **Not authenticated:** `AuthorizationGuard` redirects to `/`
- **No venue context:** `DashboardGuard` redirects to `/onboarding` (onboarding incomplete) or `/venues` (complete)
- **Single venue:** Venue dropdown filter hidden
- **Search empty after filter:** Message shown instead of empty table
- **Delete while editing:** Confirmation dialog; dialog closes + editing state clears on success
- **Duplicate email:** Not prevented yet — should be added

## Dependencies

| Type       | File                                                 | Purpose                           |
|------------|------------------------------------------------------|-----------------------------------|
| Page       | `src/modules/staff/pages/StaffPage.tsx`              | Route-level orchestrator          |
| Dialog     | `src/modules/staff/components/CreateStaffDialog.tsx` | Create/edit user + delete confirm |
| Modal      | `src/modules/staff/components/StaffDetailsModal.tsx` | Read-only staff details           |
| Table      | `src/modules/staff/components/StaffTable.tsx`        | Data table with status indicators |
| Card       | `src/modules/staff/components/StaffCard.tsx`         | Mobile card (replaces table)      |
| Filters    | `src/modules/staff/components/StaffFilters.tsx`      | Search + role/venue filter bar    |
| Types      | `src/modules/staff/types.ts`                         | All domain types                  |
| Hooks      | `src/hooks/users.hooks.ts`                           | React Query hooks for CRUD        |
| Service    | `src/services/users.ts`                              | Firestore data access             |
| Route      | `src/modules/routes.tsx`                             | `/admin/staff` route              |
| Navigation | `MobileBottomNav` from `@modules/dashboard`          | Mobile bottom nav (staff page)    |
