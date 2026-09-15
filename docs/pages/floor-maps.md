# Page: Floor Maps

> Last verified: 2026-09-09

> Venue-scoped floor map management — create, rename, edit, delete, and activate floor maps for the currently selected
> venue, with entry to the interactive floor editor.
> Last updated: 2026-09-09

---

## Purpose

Landing page for managing floor maps **for the active venue**. Lists all floor maps for the selected venue, supports
create / rename / edit / delete / set-active operations, and provides entry to the floor editor for canvas-based table
layout design.

Floor maps are **venue-level entities** (`venueId` + `organizationId` on every document). The page is scoped by the
currently selected venue via `useActiveVenue` — not by the authenticated user's `uid`.

**Route configuration:** `src/modules/routes.tsx` — `/floor-maps` (line 67) + `/floor-maps/add` (line 71) + `/floor-maps/:floorMapId/edit` (line 75) + editor route `/floor-maps/floors/:floorMapId/edit` (line 79)

---

## Route

- **URLs:** `/floor-maps` (list) · `/floor-maps/add` (create-floor-map dialog open) · `/floor-maps/:floorMapId/edit`
  (edit-floor-map dialog open) — all three render `FloorMapsPage`, guarded by `AuthorizationGuard`
- **Guard:** `AuthorizationGuard` — redirects to `/` if not authenticated
- **Route position:** Direct child of `AuthorizationGuard`, sibling to `DashboardGuard` (no `ProtectedLayout`)
- **Editor route:** `/floor-maps/floors/:floorMapId/edit` — same guard, renders the floor editor for the given map
- **Access:** Direct URL access works for any authenticated user, but queries are disabled until a venue is selected
  (`useActiveVenue`)

---

## User

Venue owners and managers managing floor layouts for their venue. Requires a selected venue (`selectedVenueId` in the
venue Redux slice) — without one, `useActiveVenue` returns no id and floor map queries stay disabled.

---

## Data Flow

### Inputs

| Input               | Source                                                                  | Purpose                                            |
|---------------------|-------------------------------------------------------------------------|----------------------------------------------------|
| `venueId`           | `useActiveVenue()` (Redux `selectedVenueId`)                            | Scopes all floor map queries to the active venue   |
| `organizationId`    | `useVenue(venueId)` → `venue.organizationId`                            | Required for floor map document creation           |
| Floor map list      | `useFloorMapsByVenue(venueId)`                                          | All floor maps for the venue                       |
| User lookup         | `useUsersByOrganization(organizationId)`                                | Resolves `createdBy` UID → "First Last" display    |
| Create              | `useCreateFloorMap()` mutation                                          | Creates a new floor map document                   |
| Rename              | `useUpdateFloorMap()` mutation (`{name}` only)                          | Renames a floor map                                |
| Edit                | `useUpdateFloorMap()` mutation (name + canvas fields)                   | Full edit of floor map properties                  |
| Set active          | `useSetActiveFloorMap()` mutation (batched write, optimistic update)    | Toggles one map active, deactivates others         |
| Delete              | `useDeleteFloorMap()` mutation                                          | Deletes a floor map document                       |

All wiring lives in the orchestration hook `src/modules/floors/hooks/useFloorMaps.ts` (not in the page).

### Outputs

| Output                     | Destination                                             | Trigger                     |
|----------------------------|---------------------------------------------------------|-----------------------------|
| Floor map created          | Firestore `floor_maps` collection                       | Submit create dialog        |
| Floor map renamed          | Firestore `floor_maps` collection                       | Submit rename dialog        |
| Floor map updated          | Firestore `floor_maps` collection                       | Submit edit dialog          |
| Floor map deleted          | Firestore `floor_maps` collection                       | Confirm delete dialog       |
| Active map toggled         | Firestore `floor_maps` collection (batched write)       | "Activate"/"Deactivate" action |
| Navigation to floor editor | `/floor-maps/floors/{mapId}/edit`                       | "Open in Editor" action     |

### Query Cache Invalidation

| Mutation               | Invalidates                                    |
|------------------------|------------------------------------------------|
| `useCreateFloorMap`    | `floorMapKeys.all`                             |
| `useUpdateFloorMap`    | `floorMapKeys.detail(mapId)` + `floorMapKeys.all` |
| `useSetActiveFloorMap` | `floorMapKeys.byVenue(venueId)` (optimistic toggle with rollback) |
| `useDeleteFloorMap`    | `floorMapKeys.byVenue(venueId)` + `floorMapKeys.all` |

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
- **Mobile hint (xs only):** "Switch to a desktop browser to open and edit floor maps in the interactive editor." —
  canonical MUI `Alert severity='info'` banner per the shared banner pattern (matches EventsPage "No Active Events"):
  `AlertTitle` "Desktop Editor", `InfoOutlined` icon, 4px primary left border accent, `backgroundInput` background,
  body2 `textMuted` sentence (also part of the `tools` row)

### Loading / Error / Empty

- **Loading:** Centered `CircularProgress` (size 40) in remaining space
- **Error:** `ErrorState` — "Unable to Load Floor Maps" + description + collapsible error details + Retry (calls
  `refetch()`) + "Go Back" secondary button (`navigate(-1)`)
- **Empty:** `MapOutlined` icon (64px, disabled color) + "No floor maps yet" + "Create your first floor map to get
  started."

### Table — Desktop/Tablet (≥600px)

`FloorMapsTable` in a `TableContainer`/`Paper` with dark border, dark header (`rgba(18,22,33,0.85)`), uppercase labels:

| Column        | Data Field                 | Display                                                              |
|---------------|----------------------------|----------------------------------------------------------------------|
| **Name**      | `name`                     | Bold text                                                            |
| **Status**    | `activeMap`                | Dot + label chip: "Active" (green) / "Inactive" (disabled color)     |
| **Width/Height** | `canvasWidth` × `canvasHeight` | e.g. "1200×800"                                                  |
| **Created**   | `createdAt`                | `formatDateTime` from `@utils/date-utils` (e.g. "Aug 19, 2026 - 14:08") |
| **Created By**| `createdBy` (UID)          | Resolved via `userLookup` → "First Last"; "—" if unset               |
| **Last Updated** | `updatedAt`             | `formatDateTime`; "—" if null                                        |
| **Actions**   | —                          | ⋮ action menu (Open in Editor / Rename / Activate or Deactivate / Delete) |

Row action menu handles: **Open in Editor** (navigates to `/floor-maps/floors/{id}/edit`), **Rename** (opens
`CreateFloorMapDialog` in edit mode), **Activate/Deactivate** (toggles `activeMap`), **Delete** (opens delete dialog).

### Mobile Cards (`MobileFloorMapCard`) — Mobile (<600px)

Stack of cards, one per floor map. Each card shows: name, active chip, width/height, grid step, created + last-updated
timestamps, background color swatch, and an action menu (Rename / Activate or Deactivate / Delete). No editor entry on
mobile — the hint banner directs users to desktop.

- **Scroll area padding:** responsive top padding on the card-list scroll area — `pt: {xs: 4, md: 2.5}` — extra
  breathing room below the info banner on mobile; desktop unchanged.

### Dialogs

**CreateFloorMapDialog** (`src/modules/floors/components/CreateFloorMapDialog.tsx`):

- **Create mode:** Title "Add New Floor", fields: Name, Canvas Width (default `1200`), Canvas Height (default `800`),
  Grid Step (default `24`), Background Color (default `#333333`)
- **Edit mode:** Same fields pre-filled from the target map
- **Background color picker:** 16 preset swatches (`COLOR_PRESETS`) + custom hex input; validated with
  `isValidHexColor` (accepts `#RGB` / `#RRGGBB`)
- **Save:** Create → `handleCreate` (sets `activeMap: false`, injects `venueId`, `organizationId`, `createdBy`); Edit →
  `handleUpdate` (name + canvas fields)
- **Errors:** `submitError` rendered below the form; dialog stays open

**RenameFloorMapDialog** (`src/modules/floors/components/RenameFloorMapDialog.tsx`):

- Single Name input, pre-filled with current name; submit calls `handleRename(mapId, name)` (name trimmed)

**DeleteFloorMapDialog** (`src/modules/floors/components/DeleteFloorMapDialog.tsx`):

- Title "Delete Floor Map?"; confirmation body; destructive confirm; `submitError` on failure
- **In-use guard context:** when deletion is blocked (`floor-map-in-use`), the error branch additionally lists
  `Used by events (N):` — each event name, deduped by `eventId` (priority direct > snapshot > orphan), sorted
  ascending. Snapshot references show one of two badges depending on why their owning event doc is absent: an
  **orphan** badge ("event deleted — snapshot remains") when the event doc genuinely does not exist, or a neutral
  **unreadable** badge ("could not load event") when the event doc exists but could not be read (transient or
  permission error). The list is best-effort decoration with no navigation links (MVP).

### Feedback

- **Success:** `Snackbar` bottom-center with `Alert severity='success'` (filled), auto-hides after 4s — messages like
  "Floor map created successfully", "Floor map renamed successfully", "Floor map updated successfully", "Floor map
  status updated", "Floor map deleted successfully"
- **Set-active failure:** `Snackbar` with `Alert severity='error'`, auto-hides after 6s

### Navigation

- `NavigationDrawer` wrapped in `DashboardViewProvider` (local drawer state — page renders outside `DashboardLayout`)
- `MobileBottomNav` on mobile: Overview → `/dashboard`, Events → `/operations/events`, Reservations →
  `/operations/reservations`, Menu → toggles drawer

---

## Business Rules

1. **Venue scoping:** Floor maps are scoped by `venueId` (active venue) — not by `ownerId`. All queries/mutations
   inject the active venue id; `organizationId` comes from the venue document.
2. **New maps start inactive:** `handleCreate` always sets `activeMap: false` — the user must explicitly activate.
3. **Active exclusivity:** One active map per venue, enforced by `setActiveFloorMap` (batched write). The UI toggles
   optimistically with rollback on error.
4. **Name trimming:** Names trimmed of leading/trailing whitespace before save.
5. **Default canvas:** 1200×800, grid step 24, background `#333333`.
6. **Editor entry:** `/floor-maps/floors/{mapId}/edit` — desktop only; mobile shows a hint instead.
7. **createdBy:** Stored as user UID; display name resolved via organization user lookup; "—" if unset.
8. **In-use maps are undeletable:** Floor maps referenced by ANY event cannot be deleted. The derived guard in
   `deleteFloorMap` blocks deletion (throws `floor-map-in-use`) and the error message surfaces inside the delete dialog.

---

## Edge Cases

| Case                          | Handling                                                                                                                        |
|-------------------------------|---------------------------------------------------------------------------------------------------------------------------------|
| Loading                       | Centered CircularProgress                                                           |
| Error (Firestore)             | ErrorState + Retry (`refetch`) + Go Back                                            |
| Empty (no floor maps)         | Icon + "No floor maps yet" prompt; Add Floor button in header remains               |
| No venue selected             | `useFloorMapsByVenue` disabled (`enabled: !!venueId`) — table area shows loading/empty |
| Auth — not authenticated      | `AuthorizationGuard` redirects to `/`                                                |
| Mobile                        | Card list replaces table; editor hint box shown; bottom nav + drawer                 |
| Mutation errors               | Inline `submitError` inside dialog (create/rename/edit/delete); snackbar for set-active |
| Optimistic toggle failure     | Query data rolled back to previous snapshot                                          |
| Delete in-use map             | Blocked; `submitError` Alert with "in use by events" message shown in the delete dialog. The error branch also lists the used-by events (names + count via `getFloorMapUsage`, deduped direct > snapshot, sorted ascending); snapshot references whose event doc was deleted show an orphan badge ("event deleted — snapshot remains"), and snapshot references whose event doc could not be read show a neutral unreadable badge ("could not load event"); no navigation links (MVP). In-use is monotonic (past events keep the map locked) |

---

## Known Issues

- **Legacy `src/services/floors.ts` `deleteFloorMap` is unguarded:** the legacy service path performs no delete-in-use
  guard. It has no current `.tsx` UI callers and is marked with a FIXME comment in code. Delete-guard protection only
  applies to the current `src/services/floorMaps.ts` `deleteFloorMap` used by FloorMapsPage.
- **`tables.floorMapId` references are intentionally NOT guarded:** deleting an unused-with-tables map orphans table
  links; accepted MVP scope.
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
| Dialogs    | `CreateFloorMapDialog.tsx`, `RenameFloorMapDialog.tsx`, `DeleteFloorMapDialog.tsx` | Create/edit, rename, delete |
| Utils      | `src/modules/floors/utils/floorMapUtils.ts`           | `timeAgo`, `formatDate`, `formatDimensions`, `formatGridStep`, `isValidHexColor`; date-time formatting lives in `@utils/date-utils` |
| Styles     | `src/modules/floors/styles/floorMaps.styles.ts`       | `activeRowBorderSx`, `emptyStateIconSx`, `colorSwatchPreviewSx`                          |
| Types      | `src/types/firestore.ts`                              | `FloorMap`, `CreateFloorMapInput`, `UpdateFloorMapInput`, `FloorMapUsageEvent`          |
| Hooks      | `src/hooks/floorMaps.hooks.ts`                        | TanStack Query hooks (byVenue, create, update, setActive, delete)                       |
| Hooks      | `src/hooks/venues.hooks.ts` (`useVenue`), `src/hooks/useActiveVenue.ts` | Venue + org id resolution                                  |
| Hooks      | `src/hooks/users.hooks.ts` (`useUsersByOrganization`) | User display-name lookup                                                               |
| Query keys | `src/hooks/queryKeys.ts` (`floorMapKeys`)             | Cache invalidation                                                                      |
| Redux      | `src/redux/venue` slice                               | `selectedVenueId` via `useActiveVenue`                                                 |
| Navigation | `NavigationDrawer`, `MobileBottomNav`, `DashboardViewProvider` | Drawer + bottom nav for standalone page                          |
| Error      | `ErrorState` from `@modules/app/components`           | Page-level error state                                                                  |
