# Page: Floor Maps

> Venue-scoped floor map management — create, rename, edit, delete, and activate floor maps for the currently selected
> venue, with entry to the interactive floor editor.

---

## Purpose

Landing page for managing floor maps **for the active venue**. Lists all floor maps for the selected venue, supports
create / rename / edit / delete / set-active operations, and provides entry to the floor editor for canvas-based table
layout design.

**Number of floors** starts at the venue default for new maps, including onboarding. Choosing **2 floors**
creates an empty upstairs canvas with the same initial dimensions, grid and background. The desktop list
and mobile cards identify two-floor maps. Use **Edit** on an existing single-floor map to add Floor 2.
Once added, the floor count is locked to protect the upstairs layout, and an info icon beside it explains why. Editing dimensions in this dialog
changes Floor 1 only. Use [the editor](floor-canvas.md) for individual floor settings.

Floor maps are **venue-level entities** (`venueId` + `organizationId` on every document). The page is scoped by the
currently selected venue via `useActiveVenue` — not by the authenticated user's `uid`. The `organizationId` comes from
that same `useActiveVenue()` result and is the **venue owner's uid** for an owner *and* for an org-assigned team
member; the signed-in operator's own uid is never used as the organization. See
[Organization Scope and Venue-Read States](#organization-scope-and-venue-read-states).

**Route configuration:** `src/modules/routes.tsx` — `/floor-maps` (line 67) + `/floor-maps/add` (line 71) + `/floor-maps/:floorMapId/edit` (line 75) + editor route `/floor-maps/floors/:floorMapId/edit` (line 79)

---

## Route

- **URLs:** `/floor-maps` (list) · `/floor-maps/add` (create-floor-map dialog open) · `/floor-maps/:floorMapId/edit`
  (edit-floor-map dialog open) — all three render `FloorMapsPage`, guarded by `AuthorizationGuard`
- **Guard:** `AuthorizationGuard` — redirects to `/` if not authenticated
- **Route position:** Direct child of `AuthorizationGuard`, sibling to `DashboardGuard` (no `ProtectedLayout`)
- **Editor route:** `/floor-maps/floors/:floorMapId/edit` — same guard, renders the floor editor for the given map.
  The page waits for the map query to settle. A missing map or load failure opens the shared `ErrorDialog` with a
  Back to Floor Maps action that navigates to `/floor-maps`; the editor opens only when the map exists.
- **Access:** Direct URL access works for any authenticated user, but the floor map query stays disabled until the
  active venue resolves **both** `id` and `organizationId` (`useActiveVenue`)

### Permissions (Phase 2 RBAC)

| Route                                       | Requires          |
|---------------------------------------------|-------------------|
| `/floor-maps`                               | `floors` READ     |
| `/floor-maps/add`                           | `floors` CREATE   |
| `/floor-maps/:floorMapId/edit`              | `floors` UPDATE   |
| `/floor-maps/floors/:floorMapId/edit` (editor) | `floors` UPDATE (canvas table placement answers to the `tables` bits) |

- Floor maps live **outside** `DashboardGuard` (a first-time owner with no active venue must still be able to build
  their first floor), so the `PermissionGuard` is the only gate on these routes.
- **In-page controls:** "Add Floor" is wrapped in `Can resource='floors' action={CREATE}`. On both the desktop
  `FloorMapsTable` and the mobile `MobileFloorMapCard`, the whole Actions affordance (the `⋮` button / Actions column)
  disappears when the role holds none of `floors` UPDATE, the Delete permissions or the Duplicate permissions, and the menu items are individually wrapped —
  Edit + Activate/Deactivate on UPDATE, Duplicate on `floors` CREATE plus `tables` CREATE, Delete on `floors` DELETE plus `tables` DELETE.
- **Floor editor:** the editor is reached under `floors` UPDATE, but the canvas writes **`tables`** documents, so it
  reads those bits separately. A role with no `tables` write bit gets **read-only mode** — an info banner
  ("You are viewing this floor plan in read-only mode…"), no `LibrarySidebar` table templates, a read-only floor-name
  field (static text instead of an input), and a properties panel that shows the selection without its save/delete
  controls. Pan / zoom / fit / grid / preview all keep working. See [Floor Canvas](floor-canvas.md).
- **Server side:** `floorMaps` create / update / delete are mask-gated (`can('floors', 2|4|8)`) on the
  **organization-document** branch only; legacy `ownerId`-only floor maps keep their original branch untouched.
- Full enforcement story: [Phase 2 RBAC summary](../phase-2-rbac-summary.md).

---

## User

Venue owners and managers managing floor layouts for their venue. Requires a selected venue (`selectedVenueId` in the
venue Redux slice) — without one, `useActiveVenue` returns no `id` / `organizationId` and the floor map query stays
disabled. For an org-assigned team member (manager / hostess / staff) the venue list is resolved from their user doc
`venueIds` (never `ownerId`) and the first venue is auto-selected, so they reach this page without an owner-owned venue
list.

---

## Data Flow

### Inputs

| Input               | Source                                                                  | Purpose                                            |
|---------------------|-------------------------------------------------------------------------|----------------------------------------------------|
| `venueId`           | `useActiveVenue()` (role-aware active venue)                            | Scopes all floor map queries to the active venue   |
| `organizationId`    | `useActiveVenue().organizationId` — the active venue's org = the venue **owner's** uid | Mandatory `where` clause on every org-scoped floor map read/write |
| Floor map list      | `useFloorMapsByVenue(venueId, organizationId)`                           | All floor maps for the venue                       |
| User lookup         | `useUsersByOrganization(organizationId)`                                | Resolves `createdBy` UID → "First Last" display    |
| Create              | `useCreateFloorMap()` mutation                                          | Creates a new floor map document                   |
| Rename              | `useUpdateFloorMap()` mutation (`{name}` only)                          | Renames a floor map                                |
| Edit                | `useUpdateFloorMap()` mutation (name + canvas fields)                   | Full edit of floor map properties                  |
| Set active          | `useSetActiveFloorMap()` mutation (transaction, optimistic update)      | Toggles one map active, deactivates others         |
| Duplicate           | `useDuplicateFloorMap()` mutation (one atomic commit)                   | Copies a map with both floors and all tables       |
| Delete              | `useDeleteFloorMap()` mutation                                          | Deletes a floor map with all its tables in one commit |

All wiring lives in the orchestration hook `src/modules/floors/hooks/useFloorMaps.ts` (not in the page).

### Organization Scope and Venue-Read States

The security rules gate floor map reads on `resource.data.organizationId`, so the list query **must** constrain it or
Firestore denies it. `organizationId` therefore comes from `useActiveVenue()` **alone** — never from
`activeOrgId ?? user?.uid`. That fallback is correct for a `venue_owner` (an owner's org id *is* their own uid) but wrong
for an org-assigned team member (manager / hostess / staff), whose organization is the venue **OWNER's** uid. On a cold
load — a hard refresh — the venue list had not resolved yet, so the query fired with the operator's own uid as the org
and Firestore denied it. Client-side navigation only appeared to work because the query was already cached.

`useFloorMapsByVenue(venueId, organizationId)` is `enabled: !!venueId && !!organizationId`, so the read now simply waits
for the organization instead of guessing it. Three consequences the page has to handle explicitly:

1. **A disabled v5 query reports `isLoading === false`** (`isLoading = isPending && isFetching`), so the
   org-resolution window would otherwise render as the *empty* state (or a stale error) rather than a loader. The hook
   folds a pending condition into the returned `floorMapsQuery.isLoading`, which also keeps the page's single loader gate
   authoritative and stops the `/edit` not-found guard from redirecting while the org is still resolving.
2. **`venuesResolved` — not `!venuesError` — is the "still resolving" sentinel.** A staff member whose `venueIds` is
   empty leaves `useVenuesByIds` **disabled**, and a disabled v5 query reports `isLoading === false` **and**
   `isError === false` simultaneously, so an empty list is indistinguishable from an unresolved one on those two flags
   alone. `useActiveVenue` exposes `venuesResolved` (true once the active venue list has **settled successfully**,
   including the legitimate "this actor has zero venues" answer) precisely to separate the two.
3. **A failed venue read must reach the page, not the loader.** `venuesError` short-circuits the pending condition — a
   failed read is settled too — and the page renders a retryable `ErrorState` instead of "No floor maps yet" (an empty
   state whose header offers an **Add Floor** CTA, i.e. a write into a tenant whose floor maps we could not read).

The hook computes `const isOrgPending = !organizationId && !venuesResolved && !venuesError` and exposes both
`venuesError` and `handleRetry` (which calls `useActiveVenue().refetchVenues()` when the *venue* read failed and
`refetch()` on the floor map query otherwise — the floor map query is disabled while the org is unknown, so retrying it
alone would be a no-op that left the user stuck).

`handleCreate` fails closed on the same rule as `StaffPage` / `useEventsCrud`: with no resolved org (active venue not
loaded, or the venues read failed) the create is a no-op rather than a write against an empty scope the rules would
refuse anyway.

### Outputs

| Output                     | Destination                                             | Trigger                     |
|----------------------------|---------------------------------------------------------|-----------------------------|
| Floor map created          | Firestore `floorMaps` collection                       | Submit create dialog        |
| Floor map renamed          | Firestore `floorMaps` collection                       | Submit rename dialog        |
| Floor map updated          | Firestore `floorMaps` collection, transactional when adding Floor 2 | Submit edit dialog |
| Floor map deleted          | Firestore `floorMaps` collection                       | Confirm delete dialog       |
| Active map toggled         | Firestore `floorMaps` collection                       | "Activate"/"Deactivate" action |
| Navigation to floor editor | `/floor-maps/floors/{mapId}/edit`                       | "Open in Editor" action     |

### Query Cache Invalidation

| Mutation               | Invalidates                                    |
|------------------------|------------------------------------------------|
| `useCreateFloorMap`    | `floorMapKeys.all`                             |
| `useUpdateFloorMap`    | `floorMapKeys.detail(mapId)` + `floorMapKeys.all` |
| `useSetActiveFloorMap` | `floorMapKeys.byVenue(venueId)` (optimistic toggle with rollback) |
| `useDeleteFloorMap`    | `floorMapKeys.byVenue(venueId)` + `floorMapKeys.all` + `tableKeys.all` |

---

## UI Sections

### Header

Rendered via the shared `PageHeader` component (`@modules/app/components/PageHeader`); the page shell + scroll area use
`PageShell` / `PageScrollArea` (no per-page inline shell).

- **Left:** Back arrow icon → `navigate(-1)` (`onBack` prop)
- **Title:** "Floor Maps" (`h4`, `fontWeight=700`, font `{xs: '1.35rem', md: '1.75rem'}`)
- **Right:** Burger icon (`MenuOutlined`) — desktop only (`xs: 'none', md: 'inline-flex'`); `onToggleDrawer` prop triggers `toggleDrawer`
- **Description:** "Pick a floor and manage it's tables." (low-opacity text, `helper` prop)
- **Divider:** under header, before content (from `PageHeader`)
- **Add Floor button:** in the `tools` row below the divider, right-aligned, gradient (`#5B8CFF → #7C5CFC`) contained button with `Add` icon
- **Mobile hint (with the cards):** "Switch to a desktop browser to open and edit floor maps in the interactive editor." —
  canonical `AppBanner severity='info'` banner per the shared banner pattern (matches EventsPage "No Active Events"):
  `AlertTitle` "Desktop Editor", `InfoOutlined` icon, 4px primary left border accent, `backgroundInput` background,
  body2 `textMuted` sentence (also part of the `tools` row)

### Loading / Error / Empty

- **Loading:** Centered `CircularProgress` (size 40) in remaining space, gated on `floorMapsQuery.isLoading` — which
  includes the org-resolution window (`isOrgPending`), so a page opened on a hard refresh shows the loader rather than
  an empty list while `useActiveVenue()` settles
- **Error (failed floor map read):** `ErrorState` — "Unable to load the floor maps" + description + collapsible error
  details + Retry + "Go Back" secondary button (`navigate(-1)`); Retry calls `handleRetry` → `refetch()`
- **Error (failed venue read, `venuesError`):** the same shared `ErrorState` (`@modules/app/components/ErrorState`) the
  floor map read failure already uses, with the title "Unable to load the venues". It deliberately does **not** fall through
  to the empty state, because that state's header offers an **Add Floor** CTA and the read that failed is the one that
  decides whether this tenant can be written to at all — the same distinction `CreateStaffDialog` draws for its venue
  list ("Couldn't load venues — try again." instead of "No venues yet — create a venue first."). Retry calls
  `handleRetry` → `refetchVenues()`
- **Empty:** `MapOutlined` icon (64px, disabled color) + "No floor maps yet" + "Create a floor to get started."

### Table — Desktop/Tablet (≥720px)

`FloorMapsTable` on the shared `DataTable`, with the number of floor maps below it. The status colours the row's left edge:

| Column        | Data Field                 | Display                                                              |
|---------------|----------------------------|----------------------------------------------------------------------|
| **Name**      | `name`                     | Bold text                                                            |
| **Status**    | `activeMap`                | Dot + label chip: "Active" (green) / "Inactive" (disabled color)     |
| **Width/Height** | `canvasWidth` × `canvasHeight` | e.g. "1200×800"                                                  |
| **Background** | `backgroundColor`         | Color swatch + hex value                                             |
| **Floors**    | `secondLevel`              | Layers icon + number of floors, 1 or 2 (`floorCount`)                |
| **Created**   | `createdAt`                | `formatDateTime` from `@utils/date-utils` (e.g. "Aug 19, 2026 - 14:08") |
| **Created By**| `createdBy` (UID)          | Resolved via `userLookup` → "First Last"; "—" if unset               |
| **Last Updated** | `updatedAt`             | `formatDateTime`; "—" if null                                        |
| **Actions**   | —                          | ⋮ action menu (Open in Editor / Rename / Activate or Deactivate / Duplicate / Delete) |

Created and Created By are hidden below 1200px, so the Actions column always fits.

Row action menu handles: **Open in Editor** (navigates to `/floor-maps/floors/{id}/edit`), **Rename** (opens
`CreateFloorMapDialog` in edit mode), **Activate/Deactivate** (`SetActiveMenuItem`; an open menu keeps what it offered, also when a colleague changes the floor meanwhile), **Delete** (opens delete dialog).

### Mobile Cards (`MobileFloorMapCard`) — Mobile (<720px)

Stack of cards, one per floor map. The top of a card shows a miniature of the first floor (`FloorMapThumbnail`), the name,
the number of floors and the active chip; the active map has a blue-purple gradient border. Below it: width/height, floors,
created + last-updated timestamps, background color swatch, and an action menu (Rename / Activate or Deactivate / Duplicate / Delete). No editor entry on
mobile — the hint banner directs users to desktop.

- **Scroll area padding:** responsive top padding on the card-list scroll area — `pt: {xs: 4, md: 2.5}` — extra
  breathing room below the info banner on mobile; desktop unchanged.

### Dialogs

**CreateFloorMapDialog** (`src/modules/floors/components/CreateFloorMapDialog.tsx`):

- **New Floor Map** at `/floor-maps/add` offers manual creation with Name, Canvas Width (default `900`), Canvas Height (default `1300`),
  Grid Step (default `24`), Background Color (default `#333333`)
- **Import floor map** is available here with CREATE permission for both floors and tables. Choose a [TableTune JSON file](floor-canvas.md)
  to check the file and preview the floor and table counts. You can rename the map before saving. **Create** saves an inactive copy
  in the current venue, leaving the active map unchanged. **Reset** clears the import. If the file is invalid, the dialog explains
  the problem and lets you choose another file.
- **Edit mode:** Same fields pre-filled from the target map
- In **New Floor Map** and **Edit Floor Map**, the **Background color** picker opens in the center of the available
  screen space on desktop and phone, above the phone navigation bar and keyboard. It offers quick floor colors and
  HEX copy and paste. It accepts `#RGB` or `#RRGGBB` and saves the six-digit form.
- **Save:** Create → `handleCreate` (sets `activeMap: false`, injects `venueId`, `organizationId`, `createdBy`); Edit →
  `handleUpdate` (name + canvas fields)
- **Errors:** `submitError` shows in a banner under the header; dialog stays open. The button needs every field filled in and a
  valid color; a wrong size is explained at its field after pressing it, until that field is changed
- **Structure:** this dialog and `RenameFloorMapDialog` use the shared `FormDialog`, `FormField` and `EntityFormActions`

**RenameFloorMapDialog** (`src/modules/floors/components/RenameFloorMapDialog.tsx`):

- Single Name input, pre-filled with current name; submit calls `handleRename(mapId, name)` (name trimmed)

**DeleteFloorMapDialog** (`src/modules/floors/components/DeleteFloorMapDialog.tsx`):

- Title "Delete Floor Map?"; confirmation body; destructive confirm; `submitError` on failure
- **In-use guard context:** when deletion is blocked (`floor-map-in-use`), the error branch additionally lists
  `Used by events (N):` — each event name, deduped by `eventId` (priority direct > snapshot > orphan), sorted
  ascending. Snapshot references show one of two badges depending on why their owning event doc is absent: an
  **orphan** badge ("event deleted — snapshot remains") when the event doc genuinely does not exist (events deleted before
  2026-12-25, or by a team member; such a copy no longer blocks deleting the floor), or a neutral
  **unreadable** badge ("could not load event") when the event doc exists but could not be read (transient or
  permission error). The list is best-effort decoration with no navigation links (MVP).

### Feedback

- **Success:** `Snackbar` bottom-center with `AppBanner severity='success'`, auto-hides after 4s — messages like
  "Floor map created successfully", "Floor map renamed successfully", "Floor map updated successfully", "Floor map
  status updated", "Floor map deleted successfully"
- **Set-active failure:** an `ErrorBanner` above the list. It stays until somebody closes it

### Navigation

- The page stands in a `DashboardLayout` of its own, outside `DashboardGuard`, because a new owner builds the first floor
  before there is a venue. The menu and the bottom bar come from [that layout](navigation-drawer.md#context).
- The floor editor has neither, because it needs the whole screen.

---

## Business Rules

1. **Venue scoping:** Floor maps are scoped by `venueId` (active venue) — not by `ownerId`. All queries/mutations
   inject the active venue id; `organizationId` comes from `useActiveVenue()` and is the **venue owner's uid**, never the
   signed-in operator's own uid. Guessing it (`activeOrgId ?? user?.uid`) breaks org-assigned team members on a hard
   refresh with a Firestore "You don’t have access" — see
   [Organization Scope and Venue-Read States](#organization-scope-and-venue-read-states).
2. **A failed venue read is not an empty floor map list.** It renders a retryable `ErrorState`, not the empty state with
   its Add Floor CTA.
3. **New maps start inactive:** `handleCreate` always sets `activeMap: false` — the user must explicitly activate.
4. **Active exclusivity:** One active map per venue, enforced by `setActiveFloorMap`. Its transaction reads all floors of the venue, so two people who choose at the same moment still leave one in use, and a second press on the same button doesn't switch it off.
   It is the main map: Day to day uses it and a new event starts with it. Existing events keep their own. The UI toggles
   optimistically with rollback on error.
5. **Name trimming:** Names trimmed of leading/trailing whitespace before save.
6. **Default canvas:** 1200×800, grid step 24, background `#333333`.
7. **Editor entry:** `/floor-maps/floors/{mapId}/edit` — desktop only; mobile shows a hint instead.
8. **createdBy:** Stored as user UID; display name resolved via organization user lookup; "—" if unset.
9. **In-use maps are undeletable:** Floor maps referenced by ANY event cannot be deleted. The derived guard in
   `deleteFloorMap` blocks deletion (throws `floor-map-in-use`) and the error message surfaces inside the delete dialog.
   A map is also kept when any reservation, past or current, refers to one of its tables (`floor-map-reserved`); the message
   names the table.
10. **Duplicates are independent and inactive:** Duplicate creates "<name> copy" with new IDs for every table and object. Layout,
    colours, layers, groups, zones and locks are kept. Reservations and event snapshots stay with the original.

---

## Edge Cases

| Case                          | Handling                                                                                                                        |
|-------------------------------|---------------------------------------------------------------------------------------------------------------------------------|
| Loading                       | Centered CircularProgress — also covers the org-resolution window (`isOrgPending`), not just the in-flight read |
| Error (floor map read)        | ErrorState "Unable to load the floor maps" + Retry (`handleRetry` → `refetch`) + Go Back                   |
| **Failed venue read**         | **`venuesError` → retryable `ErrorState` "Unable to load the venues"** + Retry (`refetchVenues`) + Go Back. Distinct from an empty floor map list, whose header offers an Add Floor CTA into a tenant we could not read |
| Empty (resolved, zero maps)  | Icon + "No floor maps yet" prompt; Add Floor button in header remains                                    |
| Data (resolved, ≥1 map)      | Desktop table / mobile card list                                                                          |
| **Venue read still pending**  | `venuesResolved === false && venuesError === false` → **loader**. Not an empty state: a *disabled* TanStack v5 query reports `isLoading === false`, so the page folds `isOrgPending` into the returned `isLoading` |
| **Venue read resolved, zero venues** | `venuesResolved === true` with an empty list → falls through to the **empty** state. This is the legitimate "this actor has no venues" answer and is why the pending gate keys on `venuesResolved`, not on `!venuesError` |
| Auth — not authenticated      | `AuthorizationGuard` redirects to `/`                                                |
| Mobile                        | Card list replaces table; editor hint box shown; bottom nav + drawer                 |
| Mutation errors               | Inline `submitError` inside dialog (create/rename/edit/delete); snackbar for set-active |
| Create with no resolved org   | Fail-closed no-op (`if (!organizationId) return`) — never a write with `organizationId: ''` |
| Optimistic toggle failure     | Query data rolled back to previous snapshot                                          |
| Delete in-use map             | Blocked; `submitError` Alert with "in use by events" message shown in the delete dialog. The error branch also lists the used-by events (names + count via `getFloorMapUsage`, deduped direct > snapshot, sorted ascending); snapshot references whose event doc was deleted show an orphan badge ("event deleted — snapshot remains"), and snapshot references whose event doc could not be read show a neutral unreadable badge ("could not load event"); no navigation links (MVP). In-use is monotonic (past events keep the map locked) |

---

## Known Issues

- **Legacy `src/services/floors.ts` `deleteFloorMap` is unguarded:** the legacy service path performs no delete-in-use
  guard. It has no current `.tsx` UI callers and is marked with a FIXME comment in code. Delete-guard protection only
  applies to the current `src/services/floorMaps.ts` `deleteFloorMap` used by FloorMapsPage.
- **Tables left by older deletions:** floor maps deleted before December 2026 left their table documents behind. New deletions
  remove them. The old ones are harmless and are not cleaned up automatically.
- **Deleting the venue's `activeMap` is allowed by the guard:** the venue is left with no active map; recover via
  re-activate — accepted MVP scope.

---

## Routing Flow

```
Login (/)
  → AuthorizationGuard (authenticated)
    → /floor-maps (FloorMapsPage)
      → "Open in Editor" action
        → navigate('/floor-maps/floors/{mapId}/edit')
          → AuthorizationGuard → floor editor (desktop)
```

---

## Dependencies

| Type       | File                                                  | Purpose                                                                                |
|------------|-------------------------------------------------------|----------------------------------------------------------------------------------------|
| Page       | `src/modules/floors/pages/FloorMapsPage.tsx`          | Route-level component, layout + dialog wiring                                           |
| Hook       | `src/modules/floors/hooks/useFloorMaps.ts`            | Orchestration: queries, mutations, dialog/error/success state                           |
| Table      | `src/modules/floors/components/FloorMapsTable.tsx`    | Desktop/tablet data table                                                              |
| Card       | `src/modules/floors/components/MobileFloorMapCard.tsx`| Mobile card list                                                                       |
| Thumbnail  | `src/modules/floors/components/FloorMapThumbnail.tsx` | Miniature on the card, drawn by the shared `FloorDrawing` that the dashboard preview also uses |
| Dialogs    | `CreateFloorMapDialog.tsx`, `RenameFloorMapDialog.tsx`, `DeleteFloorMapDialog.tsx` | Create/edit, rename, delete |
| Utils      | `src/modules/floors/utils/floorMapUtils.ts`           | `formatDate`, `isValidHexColor`; date-time formatting lives in `@utils/date-utils` |
| Styles     | `src/modules/floors/styles/floorMaps.styles.ts`       | `activeRowBorderSx`, `emptyStateIconSx`                                                  |
| Types      | `src/types/firestore.ts`                              | `FloorMap`, `CreateFloorMapInput`, `UpdateFloorMapInput`, `FloorMapUsageEvent`          |
| Hooks      | `src/hooks/floorMaps.hooks.ts`                        | TanStack Query hooks (byVenue, create, update, setActive, delete)                       |
| Hooks      | `src/hooks/useActiveVenue.ts`                         | Role-aware active venue + org resolution; supplies `organizationId`, `venuesError`, `venuesResolved`, `refetchVenues` |
| Hooks      | `src/hooks/users.hooks.ts` (`useUsersByOrganization`) | User display-name lookup                                                               |
| Query keys | `src/hooks/queryKeys.ts` (`floorMapKeys`)             | Cache invalidation                                                                      |
| Redux      | `src/redux/venue` slice                               | `selectedVenueId`, resolved through `useActiveVenue`                                  |
| Navigation | `DashboardLayout`                                              | Drawer + bottom nav                                              |
| Error      | `ErrorState` from `@modules/app/components`           | Page-level error state                                                                  |
