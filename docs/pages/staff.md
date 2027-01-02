# Page: Staff / Users

> Last verified: 2026-11-27 (optional Phone Number beside Role in the create/edit dialog, silently normalized to
> `string | null`; role-aware org resolution, 44px label-only mobile Filters trigger matching Reservations,
> mobile Filters bottom sheet with native OS/touch pickers and no header caption, and search filtering live as it is
> typed on both viewports)
> 2026-11-29 additive check: the one shared `StaffFilters` search field now carries the same clear end adornment in
> both its desktop-bar and mobile-sheet mounts; no field/control count changed.
> 2026-11-29 additive check: both staff views now paginate at 10 users per page with a centered, labeled `Staff pagination`
> control; the header count still reports all users, and search/clear/role/venue changes return to page 1.

## Purpose

User management page for viewing and managing team members across venues. Lists all staff users from Firestore `users`
collection with their roles, assigned venues, and active/disabled status. Full CRUD: create, edit, delete users.

**Route configuration:** `src/modules/routes.tsx:259-262`

## Route

- **URLs:** `/admin/staff` (staff list) · `/admin/staff/add` (create-staff dialog open) ·
  `/admin/staff/:staffId/edit` (edit-staff dialog open) · `/admin/staff/:staffId/details` (read-only details modal) —
  all four render `StaffPage`, guarded by `DashboardGuard` (inside `DashboardLayout`)
- **Guard:** `DashboardGuard` (inside `DashboardLayout`) is role-aware: org-assigned staff (`manager` / `hostess` /
  `staff`, per `isStaffRole` in `@utils/roleUtils`) are admitted immediately regardless of venue selection or
  onboarding state; a `venue_owner` still needs auth + venue context and bounces to `/onboarding` (onboarding
  incomplete) or `/venues` (complete)
- **Access:** Requires authentication and dashboard context
- **Login routing:** staff land directly on `/dashboard` after login — `AuthorizationPage` resolves the Firestore
  profile role and skips the owner-centric onboarding gate (onboarding is reserved for first-time venue owners)

### Permissions (Phase 2 RBAC)

| Route                                  | Requires        |
|----------------------------------------|-----------------|
| `/admin/staff`, `/admin/staff/:staffId/details` | `staff` READ   |
| `/admin/staff/add`, `/admin/staff/:staffId/edit` | `staff` CREATE / `staff` UPDATE |

- All four staff URLs sit under the `staff` READ guard, so a read-only viewer can still deep-link `/admin/staff/add` or
  `/admin/staff/:staffId/edit`. The page re-asserts the finer bit: a missing CREATE/UPDATE closes the dialog and
  navigates back to the list instead of rendering a form the viewer may not submit.
- **In-page controls:** the "Add User" button (mobile: header tools row beside Filters; desktop/tablet: filter bar),
  the per-row edit affordance and the row actions are omitted when the matching bit is absent; the details modal
  (read-only) stays available to any role with `staff` READ.
- **Custom roles:** the Role list, the role filter and every place that shows a role include the organization's custom
  roles by name (`utils/staffRole.ts`). Someone with one is stored with `role: 'staff'` and the custom role's id as `roleId`;
  the id decides what they can do. The page waits for the roles to load, shows a role it can't find as "Unknown role", and
  writes the role only when it was changed, so nobody is saved as plain Staff by mistake.
- **Roles you may give:** someone who isn't an owner can't give a role with venue create, update or delete that they don't
  have themselves, and only owners and managers can make managers. The form leaves those roles out (`mayAssignRole` in
  `utils/staffRole.ts`), except the one a person already has; the rules enforce the same.
- **Owner accounts:** only an owner can edit or delete an owner. For everybody else the owner's row has no edit button,
  the card opens the details, and the edit address returns to the list. People other than the owner also see their own
  Role locked. The rules enforce both (`keepsOwnerPowersWithOwner`).
- **Server side:** the org-admin `users` create / update / delete branches are mask-gated
  (`can('staff', 2|4|8)`) on top of the unchanged org match, the `request.resource.data.role in
  ['venue_owner','manager','hostess','staff']` allow-list, the never-`super_admin` rule, and `roleIdIsOrgOwned`. The
  self-update branch is not mask-gated, nobody creates their own document, and self-update
  keeps `roleId` pivot-immutable.
- The default Hostess mask is `staff: READ`, and Staff is `0` — a read-only operator by default; the role can be
  re-permissioned per organization on `/admin/roles`.
- Full enforcement story: [Phase 2 RBAC summary](../phase-2-rbac-summary.md).

## Data Flow

### Inputs

- **Real data:** Firestore `users` collection queried by `organizationId` via `useUsersByOrganization(orgId)` hook,
  where `orgId` is the **resolved active organization** (`useActiveVenue().organizationId`) — not the signed-in uid
- **Org-scoped roles:** `useRoles(resolvedOrgId)` — the org's role documents used to resolve the default role
  (Manager / Hostess / Staff) written onto a created/edited member
- Venue names resolved from the **role-aware** active venue list (`useActiveVenue().venues`) — mapped via
  `venueNameMap` in `StaffPage`. This list is owner-scoped for an owner and `venueIds`-scoped for an org-assigned team
  member, so a manager opening `/admin/staff` sees their assigned venues instead of an empty dropdown
- Users mapped to `StaffMember[]` for table display

### Outputs

- `useCreateUserAccount()` — creates a Firebase Auth account AND the matching user document at `users/<authUid>`, and has
  Firebase send the email to choose a password (rule 6). The create payload writes the **resolved**
  `organizationId`, and the submit is a **no-op when no org has resolved** — see Business Rule 4
- `useResendPasswordEmail()` — sends that email once more, at most once a minute for one address. It changes nothing else
- `useUpdateUser()` — updates user fields (firstName, lastName, phoneNumber, role, venueIds, isActive)
- `useDeleteUser()` — deletes user document by ID; the login itself stays (rule 11)

### Dependencies

- `CreateStaffDialog` — create/edit dialog with validation + inline delete confirmation
- `StaffFilters` — search + role/venue controls; shared by the desktop bar and the mobile sheet (`sheetMode` hides Add User and puts native Venue/Role pickers inline in one row)
- `StaffTable` — data table with role pills, visual status indicators, edit trigger

## Layout

Uses the shared shell described in [Shared Page Shell](../features/shared-page-shell.md); there is no per-page inline
shell. Page-specific header values:

- **Title:** "Users"; **helper:** "Manage users - N user(s)" (loading: "Manage users."; users error: "Manage users").
- **Header controls:** back arrow and desktop-only burger (`toggleDrawer`). The old Dashboard button is removed.
- **Tools row:** desktop/tablet (sm+) keeps the original `StaffFilters` bar below the divider inside the constrained
  Container. Mobile (<sm) shows only a 44px-tall **Filters** trigger (`staff-filters-open`, tune + chevron icons, no
  helper caption or active dot) beside the permission-gated **Add User** button; the permanent bar is not rendered in
  main content.
- **Scroll area:** `PageScrollArea` with the standard mobile-nav bottom reserve; the mobile filter `SwipeableDrawer`
  and dialogs are siblings.

### Room in the plan (`UserLimitBar`)

Above the list, people who may add users see how many the organization has and how many more its plan includes (`getUserLimit()`),
in orange when none is left. The free trial compares with Basic, as [Pricing](settings-billing.md) does. Without a limit, or while the
organization is unknown, there is no line. It only informs: nothing stops them from adding more.

### Filter Bar (`StaffFilters`) — Desktop/Tablet (sm+)

```
[🔍 Search users..._] [Venue ▼] [Role ▼]              [Add User]
```

- **Search:** Compact `TextField` (`size='small'`), responsive width (100% on `xs`, 300px on `md+`); one live search
  state filters the list immediately as it is typed (no Enter step)
- **Clear search:** the same field now receives `renderClearSearchAdornment(searchValue, onSearchChange, theme)` from
  `src/utils/mui/clearSearchAdornment.tsx` through its existing `slotProps.input`. A native `IconButton`
  (`aria-label='Clear search'`, 16px `ClearRounded`, `theme.palette.textMuted`) appears only for strict
  `searchValue !== ''` (whitespace is non-empty), calls `onSearchChange('')`, and disappears once the value is empty.
  Its touch target is 44×44px below `sm` and about 24×24px from `sm`; the `SearchRounded` start adornment stays.
- **Role dropdown:** MUI `Select` with All Roles + all staff roles except `venue_owner` + custom roles, placeholder "Role" in muted 14px text (non-italic)
- **Venue dropdown:** All Venues sentinel + venues from the role-aware list, placeholder "Venue", **hidden when only 1 venue**
- **Add User:** Gradient button in the filter row (far right at md+, beside Role at sm), shown only with the `staff`
  CREATE bit. There are no Reset or separate Search buttons — search, role and venue all apply immediately
- **Mobile (<sm):** no stacked desktop bar — the sheet's native Venue and Role pickers share one horizontal equal-width row (see below)

### Mobile Filter Sheet (<sm)

- The header **Filters** trigger is a 44px-tall, left-aligned outlined button matching Add User, with Tune and chevron
  icons, 16px radius, hover tokens, and the label-only text "Filters" — no helper caption or active dot.
- Tapping **Filters** opens the shared `FilterSheet` (`staff-filters-sheet`) with a drag handle and the title
  "Staff Filters".
- The sheet mounts one shared `StaffFilters` instance in sheet mode (`showAddUser={false}`, `onAddUser={undefined}`):
  search, role, and venue (only when more than one venue). **No Add User action appears in the sheet in any permission
  state** — the only Add User button stays in the header tools row.
- The sheet mounts `StaffFilters` with `sheetMode`: Search stays a full-width field on its own, while Venue and Role sit
  inline side by side in a single equal-width row (`staff-filter-row`) — the same compact inline grouping style as the
  other filter bars, with no extra section, border, padding, or heading around the row itself. Each field flexes
  `1 1 0` with `minWidth: 0`.
- **One source field, two mount contexts:** the clear button is defined once in `StaffFilters` and therefore appears in
  both the desktop/tablet bar (`sheetMode: false`) and the sheet instance (`sheetMode: true`), each driven by the same
  `searchValue` / `onSearchChange` props. Clearing in either mount calls the same live search change with `''`; no
  separate mobile-only field or control was added.
- **No control-count or contract change:** both mounts keep the same `search-input` test id, `Search users...`
  placeholder, immediate filtering predicate, role/venue behavior, and responsive display rules. No new field, button
  test id, label, normalization, or debounce was introduced.
- The sheet's Venue and Role controls are **native OS/touch `<select>` pickers** (`TextField select` with
  `slotProps.select.native=true`), matching the Analytics mobile filter sheet: real `<option>` children (`All Venues` +
  venues, `All Roles` + Manager/Hostess/Staff, with `venue_owner` excluded), visible `Venue` / `Role` labels wired to
  unique ids (`staff-venue-filter` / `staff-role-filter`), and compact field tokens (44px touch target, 14px radius,
  `backgroundInput`, `borderPrimary` outline with `borderLight` hover / `borderFocus` focus, `text.primary` input).
  No custom MUI menu, portaled popup, popup paper, glass/blur surface, `renderValue` placeholder or custom select arrow
  is rendered for those controls — the browser renders the option list, so the drawer cannot clip it. This describes
  the sheet's native pickers only; the desktop filter bar keeps its MUI `Select`/`MenuItem` menus.
- Search, role and venue changes apply immediately as they are entered. The trigger keeps the plain "Filters" label
  regardless of the active filters — typing in the sheet does not change its label.
- Dismiss via "Close filters", Escape, backdrop, or swipe; focus returns to the Filters trigger. The dialog takes its
  accessible name from the visible "Staff Filters" heading (`aria-labelledby='staff-filters-title'`). The sheet is capped
  at `min(92dvh, calc(100dvh - 12px))` with a scrolling inner panel and leaves the single `MobileBottomNav` reserve untouched.
- Crossing the `sm` breakpoint while the sheet is open closes it: the open flag resets when the drawer unmounts, so
  rotating or resizing back below `sm` never reopens it unprompted with a stale `aria-expanded`.
- Only one filter instance exists per viewport: the desktop bar at sm+, or the sheet controls below sm — never a hidden
  desktop duplicate on mobile.

### Table (`StaffTable`) — Desktop/Tablet (≥600px)

- Built on the shared `DataTable`. Columns: Name, Email, Role, Venues, Created at, Updated at, Status, then the edit button and an arrow
- Email and Venues show from 900px, Updated at from 1200px; a long email wraps inside its column
- **Role:** `getRoleName` (Manager, Hostess, Staff, or the name of a custom role)
- **Status:** `StaffStatusPill`; its colour also draws the row's left edge
- Clicking a row opens the details, except on the email, which can be selected (`copyable` column) or copied with the icon beside it (`CopyButton`); the round `EditOutlined` button ("Edit user") needs the staff UPDATE bit

### Mobile Cards (`StaffCard`) — Mobile (<600px)

- Replaces table on small screens via `isMobile` check
- Gradient accent on the left edge; shows avatar with initials, full name, role with its own icon, email, venue names (joined `', '` via `venueNames?.join(', ')`, '—' fallback), status pill
- "View Details" outlined button → opens read-only `StaffDetailsModal`
- Card click or the arrow button → opens the edit dialog, or the details view without the staff UPDATE bit

### Pagination — Both Viewports (10 per page)

- `StaffPage` owns one page-local `useState(1)` and a module-level `PAGE_SIZE = 10`; there is no shared pagination hook, Redux state, or URL state.
- `totalPages = Math.max(1, Math.ceil(filteredStaff.length / PAGE_SIZE))` and `safePage = Math.min(page, totalPages)` are computed during render. The render-time clamp prevents an empty-slice flash when a filter shrinks the list across a page boundary; no effect changes the page.
- Only the display slice `(safePage - 1) * 10` → `safePage * 10` of `filteredStaff` is rendered. Mobile gets 10 `StaffCard`s, sm+ gets `StaffTable` with 10 rows — no table-to-card conversion.
- The shared `ListPagination` sits under the list: "Showing 1–10 of 23 users" from 600px, and the page buttons
  (`aria-label='Staff pagination'`, 44px on phones, 36px above) only when there is more than one page.
- Typing or clearing search in either `StaffFilters` mount, changing Role, or changing Venue calls a page-local wrapper that also sets page 1. Opening or closing the create/edit dialog does not reset the page.
- The header helper is `Manage users · N user(s)` using `staffMembers.length` (not the paged length).

### Dialogs

**StaffDetailsModal** (`src/modules/staff/components/StaffDetailsModal.tsx`):
- Read-only modal triggered by "View Details" button on mobile card
- Header: avatar with initials, name, role with its icon, close button. `StaffAvatar`, `StaffRoleLabel` and `StaffStatusPill`
  are shared with `StaffCard`
- Sections: Personal Information (First Name → `PersonOutlined`, Last Name → `BadgeOutlined`), Contact & Role (Email → `EmailOutlined`, Role → `AdminPanelSettingsOutlined`, Venue/Venues → `StorefrontOutlined` — label flips to "Venues" when the member has more than one venue; value = venue names joined `', '`, '—' fallback), Status (Current Status → `CheckCircleOutlined`), Dates (Created, Last Updated → `CalendarMonthOutlined`; Created by, Updated by → `PersonOutlined`)
- Built from the shared `DetailsDialog`, `DetailSection` and `DetailRow` in `src/modules/app/components/`, like the
  reservation details. Each section is a bordered panel; the role and status values are pills. On phones the dialog stays clear of the bottom bar
  and its content scrolls
- **Resend password setup email** is offered to whoever may change this person, except for an owner, for somebody who is turned off,
  for the own account and for an address that can't get email (`isPlaceholderEmail()`)

**CreateStaffDialog** (`src/modules/staff/components/CreateStaffDialog.tsx`):

- **Dual mode:** Create (no `staff` prop) and Edit (`staff` prop pre-fills form)
- **Title:** "Create New User" or "Edit User", in the shared `DialogHeader` (avatar, title, close button)
- **Structure:** built from the shared `FormDialog`, `FormField`, `FormSection`, `FormSwitch`, `EntityFormActions` and
  `ConfirmDeleteDialog` in `src/modules/app/components/`. Details dialogs use the same frame (`AppDialog`), which stays
  clear of the phone bottom bar. State lives in `hooks/useStaffForm.ts`, validation and payload in `utils/staffForm.ts`,
  the venue list in `components/StaffVenuesField.tsx`
- **Layout:** each label and icon is above its input; Venues and Active are panels. Venue Owner appears in the Role list
  only when editing an owner. Enter submits the form when the main button is enabled
- **Fields (create mode):** First Name, Last Name, Email address (the real one of the employee; the text below says what the email is for), Phone Number
  (optional, left of Role in the same two-column Grid row), Role, Venues (stacked multi-select rows), Active toggle
- **Fields (edit mode):** The same. The email is the login address and can't be changed (rule 6). Phone Number pre-fills from
  `staff.phoneNumber ?? ''`; clearing it writes `null`. Neither a `null` nor a missing legacy value renders the text
  "null".
- **Phone Number contract:** label `Phone Number`, placeholder `Enter number...`, `type='tel'`, `size='small'`,
  `fullWidth`, disabled while submitting. Blank, whitespace-only, or malformed input (letters, misplaced `+`, fewer
  than 7 or more than 15 digits) is silently normalized to `null` by `@modules/staff/utils/phoneNumber`; valid input
  keeps its trimmed notation. There is no `required` prop, no inline error, no helper text, and no submit blocking.
- **Presence gating & validation:** unchanged — Phone Number is not part of `isCreateFormComplete` or `validateForm`,
  so it can never enable/disable Create on its own or surface a field error
- **Venue selection:** The Venues panel is an accordion, closed when the form opens; its heading lists the chosen venues or
  a hint. It does not fold when there are no venues or they failed to load, and the validation error shows below it. Venue
  names with an icon appear on separate rows, with checkboxes aligned in a shared column
  after the longest name — select
  one or more venues; at least one required (`venueIds` array). A11y: each row is `role="checkbox"` with
  `aria-checked` + venue name as `aria-label`, keyboard-toggleable via Enter/Space. The focused row has a
  visible outline and the checkbox indicates selection.
- **Active toggle:** MUI `Switch` at bottom — default ON for create, pre-filled for edit
- **Validation:** Manual state-based — all required, a complete email address (`@utils/emailAddress`), at least one venue
- **Actions (create):** \[Cancel\] \[Reset\] \[Create\] (house action-row pattern) — disabled until firstName, lastName, email, role, and at least one venueId are non-empty (venueIds array gated via `venueIds.length > 0`); a wrong email address surfaces on submit once enabled
- **Actions (edit):** \[Delete\] \[Cancel\] \[Save\]. `EntityFormActions`: 44px buttons with icons and a gradient main
  action; equal widths on phones, right-aligned from `sm` up
- **Save dirty-gating (edit):** Save disabled until a field changes — manual snapshot dirty-gate (`computeEditDirty`,
  snapshot captured on open vs current form). Email is left out: an edit can't change it. `EDIT_DIRTY_FIELDS` includes Phone Number: a phone-only change enables Save, reverting it re-disables
  Save, and clearing a stored number is a real change. A refetch producing a new `staff` object with the same id does not
  repopulate or reset the in-progress phone edit. Reverting a change back to the original re-disables Save.
  Validation still runs on submit (format errors surface once Save is enabled). There is no Edit Reset control;
  Create keeps \[Cancel\] \[Reset\] \[Create\].
- **Delete (edit):** Separate "Delete User?" confirmation (`ConfirmDeleteDialog`) with Cancel and Delete
- **LinearProgress** shown when submitting or deleting

## States

- **Loading:** `LinearProgress` bar (users **or** active venues still loading)
- **With data:** Table (sm+) or cards (mobile) for the current page, header count, interactive filters
- **Paginated (11+ users):** 10 cards/rows per page with a centered `Staff pagination` control; at 10 or fewer users no pagination renders.
- **Page clamped during render:** a filter change that removes the current page immediately shows the last valid page, with no empty intermediate frame.
- **Filtered (no match):** "No users found." text
- **Empty (no users):** `PeopleOutlined` icon + "No users yet" + "Add your first user"
- **Error:** `ErrorState` "Unable to load the team" with Retry
- **Edit mode:** Dialog pre-filled with user data (Phone Number from `staff.phoneNumber ?? ''`), email read-only, Active switch set; Save starts disabled until a tracked field changes
- **Venue list failed to load (`venuesError`):** inside `CreateStaffDialog`'s Venues section, "Couldn't load venues —
  try again." replaces the venue cards. This is deliberately distinct from the empty case ("No venues yet — create a
  venue first."): a failed read must not read as "this account has no venues" and push an operator to create one

## Business Rules

1. All staff must be assigned to at least one venue (`venueIds` array required, minimum 1)
2. Role determines permissions (RBAC — enforced in-app via `usePermissionGate()`; see Permissions above)
3. Staff can be toggled Active/Disabled via the `isActive` boolean. A disabled person can still sign in, but the app only
   shows "Your account is turned off", and the rules refuse everything except reading their own user document. Nobody can
   switch their own account, and the owner an organization is named after can't be turned off
4. **Organization context is resolved from the ACTIVE venue, not from the signed-in uid.** `useActiveVenue()` returns
   the organization of the selected venue: an owner resolves their venues by `ownerId`, an org-assigned team member by
   their user doc `venueIds` — and in both cases the resulting `organizationId` is the **venue owner's uid**. A team
   member's own uid is a *member* of the org, never the org id, so writing it as `organizationId` silently orphans a
   created user from the organization. Consequently, the create payload carries the resolved org, and the submit
   handler **fails closed**: with no resolved org (active venue not loaded, or the venues read failed) the create is
   a no-op rather than a write against the wrong scope.
   - **Never substitute `user.uid` for the org on any page.** A read scoped by the operator's own uid is a *cross-tenant*
     query the rules deny — it surfaces as "You don’t have access" on a hard refresh, before `useActiveVenue()` resolves, while
     client-side navigation still appears to work off the cached result. This is the exact defect fixed on
     `/floor-maps` and `/operations/events` (see [Floor Maps](floor-maps.md) and [Events](events.md)); the rule here is
     why `StaffPage` was never affected.
5. `venue_owner` role excluded from staff creation — system-level, assigned via onboarding
6. **People log in with their own real email address, and choose their own password.** Nobody else ever sees or types it:
   - `createUserAccount()` makes the login with a random password that is not kept, writes the profile, and has Firebase send the
     [password email](../../email-templates/README.md). Its link opens "Create your password" on the
     [email action page](AuthorizationPage.md#email-actions). The profile alone gives access, not the link
   - The address is taken as typed, trimmed and in small letters, and nothing is added to it. `emailAddress` refuses an incomplete
     one and the endings of `isPlaceholderEmail()`, `.invalid` and `luminus.org`, where no email arrives
   - If the profile is refused, the new login is deleted again. If only the email fails, the person is there and a message with
     **Send again** says so (`useStaffInvitation()`). "Has been sent" means that Firebase accepted it, not that it arrived
   - One address is one account in all of TableTune. An address that has one is refused, also when two people add it in the same
     moment, and the existing account stays as it is
   - Who forgets the password uses [Forgot password](AuthorizationPage.md#password-recovery) alone, and changes it under
     [Security](settings-security.md)
   - Only a server could change the address of a login, so an edit shows it read-only. Logins made before this rule still work with
     the exact address in Firebase, but get no email: `maria@luminus.org`, or `maria@retro.org.invalid`, which the profile shows as
     `maria@retro.org`. The app can't tell such a profile from a real `.org` address, so **Resend** is offered there and would
     write to whoever owns that address. Replace these logins before real use, by adding the person again with a real address
   - A lost connection can leave a login without a profile, or a person whose email was never sent. The form says that it can't
     confirm the save. Look in the list first: if the person is there, use **Resend password setup email**. If not, and the address is
     refused as taken, delete its login in Firebase under Authentication and add the person again
7. Users created via onboarding (Step 3, on `/onboarding`) do NOT navigate away — stay on the wizard
8. Edit/delete available from `/admin/staff` page only
9. **Org-scoped role resolution follows the same org:** `useRoles(resolvedOrgId)` supplies the default-role doc written
   as the member's `roleId`, so a manager managing staff resolves their own organization's roles (never another org's)
10. **Phone Number is optional and never gates a write:** the dialog sends `phoneNumber: normalizePhoneNumber(input)`
   (`string | null`) to both create and update DTOs. Blank/invalid input becomes `null` silently; valid 7–15-digit
   notation keeps its trimmed original formatting. No field error, no extra permission, and no staff
   table/card/details display is added.
11. **Deleting removes the profile, not the login:** only a server or the Firebase console can delete the login itself. Somebody
   who still signs in has no profile and sees "Your account has no access" with a Log Out button on every page (`RemovedAccountGuard`),
   also after choosing a new password. A login that never had a profile sees the same. Adding a deleted person again needs another
   address, or somebody deletes the old login in Firebase under Authentication first; turning somebody off instead can be undone

## Edge Cases

- **Not authenticated:** `AuthorizationGuard` redirects to `/`
- **No venue context (owner):** `DashboardGuard` redirects to `/onboarding` (onboarding incomplete) or `/venues`
  (complete). Staff are unaffected — `useActiveVenue` resolves their venue list from `profile.venueIds` (never
  `ownerId`) and auto-selects the first; the guard admits them even with no venue selected (stays on dashboard)
- **Single venue:** Venue filter hidden in both the desktop bar and the mobile sheet's native pickers row
- **Mobile filters:** The trigger stays label-only "Filters" regardless of applied search/role/venue — no dot and no
  helper caption. A read-only viewer still gets the Filters trigger but no Add User button on either viewport, and never
  sees Add User in the sheet
- **Active org not resolved yet:** the users + roles queries stay disabled and the venue cards are empty; the create
  submit is blocked (fail-closed) rather than written against the signed-in uid
- **Venue read failed:** `venuesError` → "Couldn't load venues — try again." in the dialog's Venues section
- **Search empty after filter:** Message shown instead of empty table
- **Page + filters:** search, clear search, role, and venue changes reset to page 1; dialog open/close leaves the page untouched.
- **Delete while editing:** Confirmation dialog; dialog closes + editing state clears on success
- **Duplicate email:** refused by Firebase with [TT-USR-001](../engineering/error-catalog.md#tt-usr-001); the form keeps what was typed
- **Blank / invalid Phone Number (create or edit):** Normalized to `null`; the mutation proceeds with no inline error and
  no change to Create gating. Letters, a misplaced `+`, and fewer than 7 or more than 15 digits are all treated as blank.
- **Legacy user with `phoneNumber: null` or no field:** Edit pre-fills an empty input (never the literal text "null");
  saving without touching it emits `null`.
- **Phone-only edit / refetch:** A phone-only change enables Save; reverting disables it again. A refetch that produces a
  new `staff` object with the same id preserves unsaved phone text and the original dirty snapshot.

## Dependencies

| Type       | File                                                 | Purpose                                              |
|------------|------------------------------------------------------|------------------------------------------------------|
| Page       | `src/modules/staff/pages/StaffPage.tsx`              | Route-level orchestrator                             |
| Dialog     | `src/modules/staff/components/CreateStaffDialog.tsx` | Create/edit user + delete confirm                    |
| Utility    | `src/modules/staff/utils/phoneNumber.ts`             | Silent `string → string \| null` normalization       |
| Modal      | `src/modules/staff/components/StaffDetailsModal.tsx` | Read-only staff details                              |
| Hook       | `src/modules/staff/hooks/useStaffInvitation.ts`      | Messages about the password email, and sending it again |
| Utility    | `src/utils/emailAddress.ts`                          | Which email addresses a login may have               |
| Table      | `src/modules/staff/components/StaffTable.tsx`        | Data table with status indicators                    |
| Card       | `src/modules/staff/components/StaffCard.tsx`         | Mobile card (replaces table)                         |
| Filters    | `src/modules/staff/components/StaffFilters.tsx`      | Shared search + role/venue controls (sm+ bar / mobile sheet) |
| Types      | `src/modules/staff/types.ts`                         | All domain types                                     |
| Hooks      | `src/hooks/users.hooks.ts`                           | React Query hooks for CRUD                           |
| Hooks      | `@/hooks/useActiveVenue`                             | Role-aware active venue + org resolution             |
| Hooks      | `@/hooks/permissions.hooks`                          | `usePermissionGate()` — staff CREATE/UPDATE/DELETE bits |
| Service    | `src/services/users.ts`                              | Firestore data access                                |
| Route      | `src/modules/routes.tsx`                             | `/admin/staff` route                                 |
