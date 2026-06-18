# Page: Venue Settings

> Floor maps management and venue configuration — currently scoped to MVP Phase 2 (Floor Maps).
> Replaces the `PlaceholderPage` that previously rendered at `/admin/venue`.
> Last updated: 2026-06-15

---

## Purpose

Provides a dedicated venue-level page for venue owners and managers to:

- View and edit venue metadata (future — venue name, type, address)
- Manage floor maps — the venue-level floor layouts used by the floor editor
- Create, rename, delete, and activate floor maps
- Navigate to the floor editor for detailed canvas editing of a specific floor map

Floor maps are **venue-level entities** — they exist independently of any single event. The previous workflow required
navigating through an event to reach the floor editor (`/events/:eventId/floor`), which conflated event context with
floor map editing. This page decouples floor map management from events.

**Route configuration:** `src/modules/routes.tsx` — replaces the `PlaceholderPage` entry at `admin/venue`.

---

## Route

| Property   | Value                                                        |
|------------|--------------------------------------------------------------|
| **URL**    | `/admin/venue`                                               |
| **Guard**  | `AuthorizationGuard` — redirects to `/` if not authenticated |
| **Layout** | `DashboardLayout` (same as all authenticated routes)         |
| **Phase**  | MVP Phase 2 (Floor Maps) — not Phase 4 as previously tagged  |

> ⚠️ **Phase note:** The original route registration tagged `/admin/venue` as `phase='4'`. This tag is stale — the
> FloorMap data model, Firestore service, and TanStack Query hooks are already built and in active use by the floor
> editor (Phase 2). The management UI is a natural extension of existing work, not a speculative Phase 4 feature.

---

## User

- **Venue owners** (`venue_owner`) — full access to all venue settings and floor map operations
- **Managers** (`manager`) — can view and manage floor maps; may have restricted venue-level editing permissions (roles
  not yet implemented — currently all authenticated users see the same view)

---

## Data Flow

### Inputs

| Input              | Source                                                                  | Purpose                                                           |
|--------------------|-------------------------------------------------------------------------|-------------------------------------------------------------------|
| `venueId`          | Hardcoded `'dev-venue-001'` (MVP); replaced by auth/venue context later | Scopes all floor map queries to the current venue                 |
| `organizationId`   | Hardcoded `'dev-org-001'` (MVP); replaced by auth context later         | Required for floor map document creation                          |
| Floor map list     | `useFloorMapsByVenue(venueId)`                                          | Queries all floor maps for the venue, ordered by `updatedAt` desc |
| Floor map creation | `useCreateFloorMap()` mutation                                          | Creates a new floor map document                                  |
| Floor map update   | `useUpdateFloorMap()` mutation                                          | Updates name or other properties                                  |
| Floor map deletion | `useDeleteFloorMap()` mutation                                          | Deletes a floor map document                                      |
| Set active map     | `useSetActiveFloorMap()` mutation                                       | Sets one map as active, deactivates all others                    |
| Floor map detail   | `useFloorMap(mapId)`                                                    | Fetches single map for rename/edit dialog                         |

### Outputs

| Output                     | Destination                                                                                                        | Trigger                       |
|----------------------------|--------------------------------------------------------------------------------------------------------------------|-------------------------------|
| Navigation to floor editor | `admin/venue/floors/:floorMapId/edit` (future route) or `/events/:eventId/floor?floorMap=:floorMapId` (MVP bridge) | Click "Open in Editor" action |
| Floor map created          | Firestore `floor_maps` collection                                                                                  | Submit new floor map dialog   |
| Floor map renamed          | Firestore `floor_maps` collection                                                                                  | Submit rename dialog          |
| Floor map deleted          | Firestore `floor_maps` collection                                                                                  | Confirm delete dialog         |
| Active map changed         | Firestore `floor_maps` collection (batched write)                                                                  | Click "Set as Active" action  |

### API Calls (all via TanStack Query hooks)

| Operation        | Hook                           | Service Method                      |
|------------------|--------------------------------|-------------------------------------|
| List floor maps  | `useFloorMapsByVenue(venueId)` | `getFloorMapsByVenue(venueId)`      |
| Create floor map | `useCreateFloorMap()`          | `createFloorMap(data)`              |
| Update floor map | `useUpdateFloorMap()`          | `updateFloorMap(mapId, data)`       |
| Delete floor map | `useDeleteFloorMap()`          | `deleteFloorMap(mapId)`             |
| Set active map   | `useSetActiveFloorMap()`       | `setActiveFloorMap(venueId, mapId)` |
| Get single map   | `useFloorMap(mapId)`           | `getFloorMap(mapId)`                |

### Query Cache Invalidation

| Mutation               | Invalidates                                                      |
|------------------------|------------------------------------------------------------------|
| `useCreateFloorMap`    | `floorMapKeys.all`                                               |
| `useUpdateFloorMap`    | `floorMapKeys.detail(mapId)` + `floorMapKeys.all`                |
| `useDeleteFloorMap`    | `floorMapKeys.byVenue(venueId)` + `floorMapKeys.all`             |
| `useSetActiveFloorMap` | `floorMapKeys.byVenue(venueId)` + `floorMapKeys.active(venueId)` |

---

## UI Sections

### Page Layout

```
┌──────────────────────────────────────────────────┐
│  ← Back to Dashboard                   Venue     │
│                                         Settings │
│  [Venue Info Card — future]                      │
├──────────────────────────────────────────────────┤
│  Floor Maps                          [+ New Map] │
│  ┌──────────────────────────────────────────────┐│
│  │ Name     │ Dimensions │ Grid │ Active │ Last ││
│  │          │            │ Step │        │ Upd. ││
│  ├──────────────────────────────────────────────┤│
│  │ Main     │ 1200×800   │ 24   │ ● Yes  │ 2h   ││
│  │ Floor    │            │      │        │ ago  ││
│  │         [⋮] [Open]                          ││
│  ├──────────────────────────────────────────────┤│
│  │ VIP Room │ 800×600    │ 16   │ ○ No   │ 5d   ││
│  │         [⋮] [Open]                          ││
│  └──────────────────────────────────────────────┘│
└──────────────────────────────────────────────────┘
```

### 1. Page Header

- Back arrow button → navigates to `/dashboard`
- Title: "Venue Settings"
- No extra header chrome (consistent with other admin pages)

### 2. Venue Info Card (Future — not in MVP)

- Placeholder or shallow card showing venue name, type, address
- Read-only for MVP
- Will be populated when venue CRUD is implemented (Phase 4)

### 3. Floor Maps Section

**Header row:** Section title "Floor Maps" + "New Floor Map" button (aligned right on `sm`+; stacks below on `xs`)

**Table columns:**

| Column           | Data Field                     | Display                                                                       |
|------------------|--------------------------------|-------------------------------------------------------------------------------|
| **Name**         | `name`                         | Floor map name; truncated with tooltip if too long; "Untitled Floor" fallback |
| **Dimensions**   | `canvasWidth` × `canvasHeight` | e.g., "1200×800"                                                              |
| **Grid Step**    | `gridStep`                     | e.g., "24px"                                                                  |
| **Active**       | `activeMap`                    | Chip/badge: green "Active" if `true`, subtle "Inactive" if `false`            |
| **Last Updated** | `updatedAt`                    | Relative time ("2 hours ago", "Yesterday", "Jun 10, 2026")                    |
| **Actions**      | —                              | Icon button `⋮` opening a menu with row actions                               |

**Responsive behavior:**

- **Desktop (≥900px, MUI `md`):** Full `<FloorMapsTable>` with all columns visible. Table is rendered inside
  `display: {xs: 'none', md: 'block'}`.
- **Mobile (<900px, below MUI `md`):** Card-based layout using `<MobileFloorMapCard>`, rendered inside
  `display: {xs: 'flex', md: 'none'}`. Each card shows name, active chip, dimensions, grid step, updated time, and
  action buttons stacked vertically. Loading state shows 3 skeleton card placeholders.

### 4. Row Actions Menu

Each floor map row has an actions menu (three-dot icon `⋮`) with:

| Action             | Behavior                                                                   |
|--------------------|----------------------------------------------------------------------------|
| **Open in Editor** | Navigates to floor editor for this map                                     |
| **Rename**         | Opens inline rename dialog (prefilled with current name)                   |
| **Set as Active**  | Sets this map as the active floor map; only shown if `activeMap === false` |
| **Delete**         | Opens delete confirmation dialog; disabled if `activeMap === true`         |

Additionally, a dedicated **"Open"** button/link is always visible on each row (not inside the menu) for quick access.

### 5. Create Floor Map Dialog

A modal dialog (`MUI Dialog`) with the following fields:

| Field                | Type                         | Default   | Required | Validation         |
|----------------------|------------------------------|-----------|----------|--------------------|
| **Name**             | Text input                   | `""`      | Yes      | Non-empty, trimmed |
| **Canvas Width**     | Number input                 | `1200`    | Yes      | > 0, integer       |
| **Canvas Height**    | Number input                 | `800`     | Yes      | > 0, integer       |
| **Grid Step**        | Number input                 | `24`      | Yes      | > 0, integer       |
| **Background Color** | Color picker (text + swatch) | `#333333` | Yes      | Valid hex color    |

- **Buttons:** [Cancel] [Create Floor Map] (primary)
- **On submit:** Calls `useCreateFloorMap.mutate()` with `venueId` and `organizationId` from context, `activeMap: false`
- **On success:** Closes dialog, table refreshes automatically via cache invalidation
- **On error:** Error message displayed below form fields; dialog stays open

### 6. Rename Dialog

A simpler modal dialog with a single text input:

| Field    | Type                   | Required | Validation         |
|----------|------------------------|----------|--------------------|
| **Name** | Text input (prefilled) | Yes      | Non-empty, trimmed |

- **Buttons:** [Cancel] [Save] (primary)
- Saves via `useUpdateFloorMap.mutate({mapId, data: {name}})` — only updates the name field

### 7. Delete Confirmation Dialog

| Element             | Content                                                                                                                                                                        |
|---------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Title**           | "Delete Floor Map?"                                                                                                                                                            |
| **Body** (inactive) | "Are you sure you want to delete "{name}"? This action cannot be undone."                                                                                                      |
| **Body** (active)   | Warning `Alert`: "This floor map is currently active." + explanatory text: "You must set a different floor map as active before deleting this one."                            |
| **Confirm button**  | "Delete" (red/destructive `color='error'` variant); only rendered when `activeMap === false`                                                                                   |
| **Cancel button**   | "Cancel" when inactive; "Close" when active (no delete button shown at all)                                                                                                    |
| **Disabled state**  | If `activeMap === true`, the dialog enters an informational-only mode: a warning `Alert` is shown, the confirm button is not rendered, and only a "Close" button is available. |

- On confirm: calls `useDeleteFloorMap.mutate({venueId, mapId})`
- On success: closes dialog, table refreshes via cache invalidation, success snackbar shown
- On error: error `Alert` displayed inside dialog

---

## 8. "Open in Editor" Navigation

**MVP bridge (Phase 2):** Navigate to `/events/:eventId/floor?floorMap=:floorMapId` using a synthetic event ID (e.g.,
`floor-editor-override`). The `useResolveFloorMapId` hook already supports the `?floorMap=` search param override — if
present, it bypasses the active map lookup and loads the specified floor map directly.

**Future dedicated route:** `/admin/venue/floors/:floorMapId/edit` — renders the `FloorEditorPage` in a venue-scoped
context (no event dependency). This requires the floor editor to accept an optional `eventId` (nullable) and handle a
mode where tables are not scoped to an event.

**For MVP, the bridge approach is sufficient** because:

- The `?floorMap=` param is already supported
- The floor editor works regardless of which eventId is in the URL
- It avoids coupling the Venue Settings launch to a floor editor refactor

---

## Business Rules

1. **Active map restriction:** A floor map with `activeMap === true` cannot be deleted. The delete action is
   disabled/hidden. The user must first set another map as active.
2. **Active map exclusivity:** Only one floor map per venue can be active at a time. This is enforced server-side by the
   `setActiveFloorMap` service (batched write deactivates all others).
3. **Default creation state:** New floor maps are created with `activeMap: false` — the user must explicitly activate
   them. Default dimensions: 1200×800, grid step: 24, background color: `#333333`.
4. **Name trimming:** Floor map names are trimmed of leading/trailing whitespace before saving.
5. **Naming uniqueness:** For MVP, no strict uniqueness enforcement — the service layer does not check for duplicate
   names. A warning notification is acceptable if a duplicate is detected.
6. **Timestamp display:** `updatedAt` is shown as a relative timestamp. Use a utility function (e.g., `timeAgo(date)`)
   consistent with the rest of the app.
7. **Empty venue ID:** If `venueId` is null/undefined, all floor map queries are disabled (`enabled: !!venueId`) and the
   table area shows "Venue not found".
8. **Query ordering:** Floor maps are fetched ordered by `updatedAt` descending (newest first), as defined in the
   service layer `getFloorMapsByVenue`.

---

## Edge Cases

| Case                                       | Handling                                                                                                                                                                                     |
|--------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Loading**                                | Table body renders 4 skeleton rows (MUI `<Skeleton>`). Action buttons are disabled. No data shown.                                                                                           |
| **Empty — no floor maps**                  | Table body shows an empty state: centered icon (e.g., `MapOutlined`) + "No floor maps yet" + "Create your first floor map to manage your venue layouts." + prominent "New Floor Map" button. |
| **Error — fetch failure**                  | Inline `Alert` with severity `error`: "Failed to load floor maps. Please try again." + [Retry] button that calls `refetch()` on the query.                                                   |
| **Create failure**                         | Error message shown inside the create dialog below the form fields. Dialog stays open so user can adjust and retry.                                                                          |
| **Rename failure**                         | Error message shown inside the rename dialog. Dialog stays open.                                                                                                                             |
| **Delete failure**                         | Toast/`Snackbar` with severity `error`: "Failed to delete floor map. Please try again."                                                                                                      |
| **Set active failure**                     | Toast/`Snackbar` with severity `error`: "Failed to set active floor map. Please try again."                                                                                                  |
| **No venue ID**                            | Page renders: "Venue not found. Please contact support." All queries disabled.                                                                                                               |
| **Active map deletion blocked**            | Delete action is disabled in the menu for active maps. Tooltip on hover: "Set another map as active first."                                                                                  |
| **Very long name**                         | Table cell truncates with ellipsis (`text-overflow: ellipsis`, `max-width: 200px`). Full name visible on hover via MUI `Tooltip`.                                                            |
| **Zero or negative dimensions**            | Prevented by form validation (min 1, integer).                                                                                                                                               |
| **Non-integer grid step**                  | Prevented by form validation (`step="1"` on number input).                                                                                                                                   |
| **Mutating the active map while creating** | `createFloorMap` always sets `activeMap: false`. User must explicitly activate via the "Set as Active" action.                                                                               |
| **Success feedback**                       | After every successful mutation (create, rename, set-active, delete), a `Snackbar` with `Alert severity='success'` displays the action name for 4 seconds. Auto-hides.                       |

---

## Dependencies

| Type             | File                                                    | Purpose                                                                  |
|------------------|---------------------------------------------------------|--------------------------------------------------------------------------|
| **Page**         | `src/modules/venueSettings/pages/VenueSettings.tsx`     | New route-level page component                                           |
| **Services**     | `src/services/floorMaps.ts`                             | Floor map Firestore CRUD (already exists)                                |
| **Hooks**        | `src/hooks/floorMaps.hooks.ts`                          | TanStack Query hooks for floor maps (already exist)                      |
| **Query keys**   | `src/hooks/queryKeys.ts`                                | `floorMapKeys` constant (already exists)                                 |
| **Types**        | `src/types/firestore.ts`                                | `FloorMap`, `CreateFloorMapInput`, `UpdateFloorMapInput` (already exist) |
| **Floor editor** | `src/modules/floorEditor/pages/FloorEditorPage.tsx`     | Target for "Open in Editor" navigation; uses `?floorMap=` param          |
| **Routes**       | `src/modules/routes.tsx`                                | Register `/admin/venue` with real component; add future editor route     |
| **Navigation**   | `src/modules/dashboard/components/NavigationDrawer.tsx` | Already links to `/admin/venue` — no change needed                       |
| **Drawer doc**   | `docs/pages/navigation-drawer.md`                       | May need description update for Venue Settings                           |

### Module Structure (Actual)

```
src/modules/venueSettings/
├── pages/
│   └── VenueSettings.tsx                # Main page component
├── components/
│   ├── FloorMapsTable.tsx               # Desktop data table
│   ├── MobileFloorMapCard.tsx           # Mobile card component
│   ├── CreateFloorMapDialog.tsx         # "New Floor Map" dialog
│   ├── RenameFloorMapDialog.tsx         # Rename dialog
│   └── DeleteFloorMapDialog.tsx         # Delete confirmation dialog
├── hooks/
│   └── useVenueSettings.ts              # Orchestration hook (venueId resolution, dialog state, mutations)
├── styles/
│   └── VenueSettings.styles.ts          # MUI sx-style objects (pageContainer, contentCard, sectionHeader, etc.)
├── utils/
│   └── venueSettingsUtils.ts            # Pure helpers: timeAgo, formatDimensions, formatGridStep, isValidHexColor
├── types.ts                             # Component prop interfaces, form values, hook return type
└── __tests__/
    ├── pages/
    │   └── VenueSettings.test.tsx
    ├── components/
    │   ├── FloorMapsTable.test.tsx
    │   ├── CreateFloorMapDialog.test.tsx
    │   ├── RenameFloorMapDialog.test.tsx
    │   ├── DeleteFloorMapDialog.test.tsx
    │   └── MobileFloorMapCard.test.tsx
    ├── hooks/
    │   └── useVenueSettings.test.tsx
    └── utils/
        └── venueSettingsUtils.test.ts
```

---

## Component Architecture

### Page Component

**`VenueSettings.tsx`** — Route-level page rendered at `/admin/venue`.

The page is a single vertical layout inside a centered card (`maxWidth: 960px`):

1. **Back button** (outlined, navigates to `/dashboard`)
2. **Title** "Venue Settings" (h4)
3. **Floor Maps section** — section header with title + "New Floor Map" button
4. **Desktop table** (`<FloorMapsTable>`, visible at `md`+)
5. **Mobile cards** (`<Stack>` of `<MobileFloorMapCard>`, visible below `md`)
6. **Create dialog** (`<CreateFloorMapDialog>`)
7. **Rename dialog** (`<RenameFloorMapDialog>`)
8. **Delete dialog** (`<DeleteFloorMapDialog>`)
9. **Success snackbar** (`<Snackbar>` with `Alert severity='success'`, auto-hides 4s)

State is managed entirely by the `useVenueSettings` hook — the page holds no local state.

### Orchestration Hook

**`useVenueSettings.ts`** — Central state and logic hub.

| Responsibility       | Detail                                                                                      |
|----------------------|---------------------------------------------------------------------------------------------|
| **Venue/org IDs**    | Hardcoded `'dev-venue-001'` / `'dev-org-001'` (MVP)                                         |
| **Queries**          | Wraps `useFloorMapsByVenue(VENUE_ID)` and exposes a normalized `FloorMapsQueryResult`       |
| **Mutations**        | Wraps `useCreateFloorMap`, `useUpdateFloorMap`, `useSetActiveFloorMap`, `useDeleteFloorMap` |
| **Dialog state**     | `isCreateOpen`, `renameTarget`, `deleteTarget` (useState)                                   |
| **Error state**      | Per-mutation error strings: `createError`, `renameError`, `deleteError`, `setActiveError`   |
| **Success feedback** | `successMessage` string + `clearSuccessMessage` callback; shown via Snackbar                |
| **Navigation**       | `handleOpenEditor` navigates to `/events/floor-editor-override/floor?floorMap=${mapId}`     |
| **Retry**            | `handleRetry` calls `refetch()` on the query                                                |

### Component Reference

| Component              | Props Interface             | Purpose                                                                                                                                                                                                                                                  |
|------------------------|-----------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `FloorMapsTable`       | `FloorMapsTableProps`       | Desktop data table with columns (Name, Dimensions, Grid Step, Active, Last Updated, Actions). Handles loading (4 skeleton rows), error (Alert + Retry), empty (icon + CTAs), and data states. Action menu per row with Open/Rename/Set as Active/Delete. |
| `MobileFloorMapCard`   | `MobileFloorMapCardProps`   | Mobile card layout for a single floor map. Shows name, active chip, dimensions·grid step, updated time, Open button, and action menu. Handles the same four actions as the table's menu.                                                                 |
| `CreateFloorMapDialog` | `CreateFloorMapDialogProps` | Modal form with Name, Canvas Width/Height, Grid Step, Background Color. Client-side validation (non-empty name, positive integers, valid hex color). Submits `CreateFloorMapFormValues`.                                                                 |
| `RenameFloorMapDialog` | `RenameFloorMapDialogProps` | Simple modal with a single text input, prefilled with current name. Client-side validation (non-empty trimmed). Auto-selects text on open.                                                                                                               |
| `DeleteFloorMapDialog` | `DeleteFloorMapDialogProps` | Confirmation modal. Two modes: (a) active map — warning Alert + "Close" button only, (b) inactive — confirmation text + destructive "Delete" button.                                                                                                     |

### Data Flow Diagram

```
User
  ↓
VenueSettings.tsx
  ↓ (reads state + calls handlers from)
useVenueSettings.ts
  ├── useFloorMapsByVenue(venueId)  → Firestore `floor_maps` collection  → floorMaps[]
  ├── useCreateFloorMap()            → Firestore write                      → cache invalidation
  ├── useUpdateFloorMap()            → Firestore write                      → cache invalidation
  ├── useSetActiveFloorMap()         → Firestore batch write                → cache invalidation
  └── useDeleteFloorMap()            → Firestore delete                     → cache invalidation
       ↓
  FloorMapsTable / MobileFloorMapCard / Dialogs / Snackbar
```

### Utility Functions

| Function           | Signature                                     | Description                                                                       |
|--------------------|-----------------------------------------------|-----------------------------------------------------------------------------------|
| `timeAgo`          | `(date: Date \| Timestamp \| null) => string` | Relative time: "just now", "5m ago", "3h ago", "2d ago", "1w ago", "Jun 10, 2026" |
| `formatDimensions` | `(w: number, h: number) => string`            | "1200×800" or "—" if zero                                                         |
| `formatGridStep`   | `(step: number) => string`                    | "24px" or "—" if zero                                                             |
| `isValidHexColor`  | `(color: string) => boolean`                  | Hex validation (#RGB, #RRGGBB, #RGBA, #RRGGBBAA)                                  |

### Styles Module

`VenueSettings.styles.ts` exports const sx objects:

| Export                 | Usage                                                      |
|------------------------|------------------------------------------------------------|
| `pageContainerSx`      | Outer page container: min-height 100vh, responsive padding |
| `contentCardSx`        | Centered card: max-width 960px, border, backgroundSurface  |
| `sectionHeaderSx`      | Flex row on `sm`+, column on `xs`                          |
| `backButtonSx`         | Outlined back button with hover border                     |
| `emptyStateIconSx`     | 48px icon with disabled color                              |
| `activeRowBorderSx`    | Green left-border accent for active map rows               |
| `colorSwatchPreviewSx` | 36×36 hex color swatch preview box                         |

---

## Questions Answered

### 1. What sub-sections should the Venue Settings page have?

For MVP, **Floor Maps** is the primary (and only) subsection. Future subsections:

- **Venue Info** — venue name, type, address, contact (read-only until venue CRUD exists)
- **Opening Hours** — venue operating schedule
- **Capacity Limits** — maximum occupancy settings
- **Event Templates** — reusable event configurations (as noted in the navigation drawer docs)

No tabs/sections are needed yet — the page shows venue info (placeholder card) + floor maps table in a single vertical
layout.

### 2. What columns/fields are needed in the floor maps table?

| Column       | Source Field                   | Notes                                                    |
|--------------|--------------------------------|----------------------------------------------------------|
| Name         | `name`                         | Primary identifier; clickable or linked for quick rename |
| Dimensions   | `canvasWidth` × `canvasHeight` | Formatted as "W×H"                                       |
| Grid Step    | `gridStep`                     | Formatted as "Npx"                                       |
| Active       | `activeMap`                    | Boolean rendered as chip/badge                           |
| Last Updated | `updatedAt`                    | Relative timestamp                                       |
| Actions      | —                              | Three-dot menu + inline "Open" button                    |

### 3. What actions should be available per row?

- **Open in Editor** — navigates to floor editor for this specific map
- **Rename** — opens inline rename dialog
- **Set as Active** — promotes this map to the venue's active map (hidden if already active)
- **Delete** — opens delete confirmation (disabled if active)

### 4. How does creating a new floor map work?

A modal dialog with fields: Name (required), Canvas Width (default 1200), Canvas Height (default 800), Grid Step (
default 24), Background Color (default #333333). On submit, creates with `activeMap: false`. venueId and organizationId
are injected from context.

### 5. Is there a confirmation dialog for delete?

Yes — a standard MUI confirmation dialog with destructive "Delete" button (red). The dialog warns about irreversibility
and the fact that tables on the map become hidden (not deleted).

### 6. Should the "active" floor map be clearly marked/restricted?

Yes:

- **Visually marked** — green "Active" chip/badge on the active map row
- **Can't delete active** — delete action is disabled/hidden for the active map
- **Can't delete active programmatically** — the service layer should ideally guard this, but for MVP the UI restriction
  is sufficient
- **Only one active per venue** — enforced by the `setActiveFloorMap` service (batched write)

### 7. Where should "Open in Editor" navigate to?

**MVP bridge:** `/events/:eventId/floor?floorMap=:floorMapId` using a synthetic eventId (e.g., `floor-editor-override`).
The `useResolveFloorMapId` hook already prioritizes the `?floorMap` search param.

**Future dedicated route:** `/admin/venue/floors/:floorMapId/edit` — renders the floor editor without event context.
This should be planned when the floor editor is refactored to decouple from events.

### 8. Is this page responsive?

Yes. Following the project's mobile-first responsive strategy:

- **Desktop (≥900px, MUI `md`):** Full `<FloorMapsTable>` with all columns (Name, Dimensions, Grid Step, Active, Last
  Updated, Actions). Each row has an inline "Open" button + ⋮ action menu.
- **Mobile (<900px, below MUI `md`):** Card-based layout using `<MobileFloorMapCard>`. Each card is a 4-row layout:
  name + active chip, dimensions + grid step, updated timestamp, Open button + ⋮ menu. The section header stacks the
  title and "New Floor Map" button vertically on the narrowest screens (`xs`).
