# Page: Floor Maps

## Purpose

Landing page for managing floor maps. Lists all floor maps for the authenticated user, allows creating/editing/deleting
them, and provides entry to the floor editor for canvas-based table layout design.

**Route configuration:** `src/modules/routes.tsx:37-40`

## Route

- **URL:** `/floor-maps`
- **Guard:** `AuthorizationGuard` — redirects to `/` if not authenticated
- **Route position:** Direct child of `AuthorizationGuard`, sibling to `DashboardGuard` (no `ProtectedLayout`)
- **Created from:** Onboarding Step 2 in `VenuesPage` — `CreateFloorDialog` → on submit `completeStep(2)`, stays on
  `/venues`
- **Access:** Direct URL access works for any authenticated user (no venue selection required)

## User

Club owners who need to create and manage floor maps before designing table layouts. Floor maps can optionally be
associated with a venue (via `venueId`).

## Data Flow

### Inputs

- **Firestore collection:** `floorMaps` — queried by `ownerId` (current user's `uid`)
- **TanStack Query hook:** `useFloorMapsByOwner(ownerId)` in `src/hooks/floors.hooks.ts`
- **Redux selector:** `selectUser` — provides `user.uid` for the owner query

### Outputs

- **Redux action:** `selectVenue(floorMap.venueId)` — sets `selectedVenueId` in venue slice (only when floor map has a
  `venueId`)
- **Navigation:** `navigate('/admin/venue/floors/{id}/edit')` after row click — opens floor editor
- **No navigation after onboarding Step 2 creation** — stays on `/venues`

### Dependencies

- `useFloorMapsByOwner` — TanStack Query hook, disabled when `ownerId` is `undefined`/`null`
- `useCreateFloorMap` — mutation, invalidates `['floorMaps']` queries on success
- `useUpdateFloorMap` — mutation, invalidates `['floorMaps']` queries on success
- `useDeleteFloorMap` — mutation, invalidates `['floorMaps']` queries on success
- `OnboardingFloorMap` — Firestore type with `id`, `name`, `ownerId`, `venueId`, `createdAt`, `updatedAt`,
  `hasBeenUpdated`, `createdBy`, `updatedBy`
- `CreateOnboardingFloorMapInput` — `name`, `ownerId`, `venueId`, `createdBy`; `updatedBy?` optional (not set on
  creation, only set on edit)
- `UpdateOnboardingFloorMapInput` — `name?`, `updatedBy?` (partial update)

## UI Sections

### Header

- **Left:** Back arrow + "Floor Maps" title (`h4`, `fontWeight=700`, font `{xs: '1.35rem', md: '1.75rem'}`)
- **Right:** Burger icon (`MenuOutlined`) — visible on desktop only (`xs: 'none', md: 'inline-flex'`); triggers
  `toggleDrawer` sidebar
- **Dashboard button:** removed
- **Divider:** under header, before content
- **Loading:** CircularProgress under divider while data loads — content hidden
- **Add Floor button:** below divider, right-aligned (`justifyContent: 'flex-end'`)

### Table — Desktop/Tablet (≥600px)

- MUI `TableContainer` with `Paper` wrapper, dark border (`rgba(255,255,255,0.05)`), spans full Container width (no
  `maxWidth` constraint — matches title row width)
- 6 columns: Floor Name, Created, Updated, Created By, Updated By, action icons
- Header row: dark background (`rgba(18,22,33,0.85)`), uppercase labels with `text.secondary` color
- **Floor Name:** Bold `body2`, primary text color
- **Created:** Calendar icon + formatted date string (e.g., "18/06/2026"), disabled text color
- **Updated:** Shows formatted date string **only when `hasBeenUpdated` is true** (compares raw Firestore `updatedAt`
  Timestamp millis vs `createdAt` millis); shows `"—"` for never-updated floors
- **Created By:** Resolved user display name from `createdBy` UID via `useUser` hook; `"—"` if unset
- **Updated By:** Resolved user display name from `updatedBy` UID; `"—"` if unset (no updatedBy set on creation)
- **Actions:** Edit icon (visible on row hover) + ChevronRight arrow
    - Edit icon: `EditOutlined`, hidden by default (`opacity: 0`), shown on row hover, stops click propagation
    - Click edit icon → opens `CreateFloorDialog` in edit mode
- Clicking a row → dispatches `selectVenue(floorMap.venueId)` if venueId exists, then navigates to
  `/admin/venue/floors/{id}/edit` (floor editor)
- Hover effect: `rgba(91,140,255,0.04)` background, edit icon fades in

### Mobile Cards (`FloorMapCard`) — Mobile (<600px)

- Replaces table on small screens via `isMobile` check
- Shows: floor map name, venue (Storefront icon), table count (TableRestaurant icon), created date (CalendarMonth icon),
  last updated (UpdateOutlined icon), created by / updated by names
- Dividers between sections for visual hierarchy
- Pencil edit icon in bottom-right corner → opens `CreateFloorDialog` in edit mode
- Click card body → navigates to floor editor

### Dialogs

**CreateFloorDialog** (`src/modules/floors/components/CreateFloorDialog.tsx`):

- **Create mode:** Title "Add New Floor", single name input (text field, auto-focused), Reset/Save buttons
- **Edit mode:** Title "Edit Floor", pre-filled name input, Reset/Save buttons, plus Delete button (left side)
- **Save disabled logic:** Create mode — disabled when name is empty or submitting; Edit mode — disabled when name is
  empty, unchanged from original, or submitting
- **Reset:** Clears the name input field
- **Save button text:** "Submit" (create) / "Save" (edit), "Saving..." while submitting
- **Close:** Not allowed while submitting or deleting

**Delete confirmation dialog:**

- Title "Delete Floor"
- Body: "Are you sure you want to delete this floor map?"
- Two buttons: "No" (outlined, closes dialog) and "Yes" (contained, error color, triggers `onDelete`)
- "Deleting..." while delete mutation is pending

## States

- **Loading:** Centered `LinearProgress` (width 400px, 70vh min-height flex container)
- **Error:** ErrorState component centered with "Unable to Load Floor Maps" title, descriptive message, optional collapsible technical details, Retry button (calls `refetch()`), and "Go Back" secondary button
- **Empty:** "No floor maps yet" heading + "Create your first floor map to get started." subtitle + "Add Floor" button (
  same gradient style)
- **Table:** Full data view with header, count subtitle, and interactive table rows

## Business Rules

1. **Multi-tenant isolation:** Floor maps are scoped by `ownerId` (user `uid`) — query is disabled (
   `enabled: !!ownerId`) when user is `null`/`undefined`
2. **Optional venue association:** `venueId` is nullable — used to associate a floor map with a venue for the floor
   editor
3. **Onboarding Step 2:** `VenuesPage` creates a floor map with `venueId` set to the venue created in Step 1, dispatches
   `completeStep(2)` — user stays on `/venues`
4. **Row click sets venue for editor:** If the floor map has a `venueId`, `selectVenue(venueId)` is dispatched so the
   floor editor has a selected venue context
5. **Floor editor access:** `/admin/venue/floors/{id}/edit` requires a selected venue in Redux for full editing
   capabilities

## Edge Cases

- **Loading:** Centered `LinearProgress` renders while Firestore query is pending
- **Empty (no floor maps):** Empty state with prompt to create and "Add Floor" button
- **Error (Firestore):** Error state with retry button (calls `refetch`) and error message
- **Auth — not authenticated:** `AuthorizationGuard` redirects to `/`
- **Auth — user null:** `useFloorMapsByOwner` stays disabled with `undefined` data
- **Direct URL access:** `/floor-maps` is accessible directly — no venue selection required
- **Create with selectedVenueId:** `FloorMapsPage` creates floor maps with `selectedVenueId ?? null` — uses the
  currently selected venue from Redux when available; standalone creation (no venue selected) produces `null` venueId
- **Dialog close prevention:** Dialog cannot be closed while a mutation (create/update/delete) is in progress
- **Delete on unchanged name:** Edit mode allows deleting even if name hasn't been changed
- **Mutation errors:** Errors from create/update/delete mutations show `ErrorDialog` (Cancel + "Back to page") instead
  of `console.error`
- **Navigation drawer:** FloorMapsPage renders `<NavigationDrawer>` with local drawer state (outside `DashboardLayout`);
  wrapped in `<DashboardViewProvider>` to provide required context
- **Mobile bottom nav:** `MobileBottomNav` rendered on mobile; Overview button navigates to `/dashboard`, Menu button
  toggles drawer

## Routing Flow

```
Login (/)
  → AuthorizationGuard (authenticated)
    → /floor-maps (FloorMapsPage)
      → "Dashboard" button → navigate('/dashboard')
        → AuthorizationGuard → DashboardGuard → Dashboard
      → User clicks row with venueId
        → dispatch(selectVenue(floorMap.venueId))
        → navigate('/admin/venue/floors/{id}/edit')
          → AuthorizationGuard → DashboardGuard (checks selectedVenueId)
            → Floor editor renders

Onboarding Flow:
VenuesPage (Step 2 active)
  → CreateFloorDialog → mutate → completeStep(2) → stays on /venues
```

## Dependencies

| Type       | File                                                  | Purpose                                                                                |
|------------|-------------------------------------------------------|----------------------------------------------------------------------------------------|
| Page       | `FloorMapsPage.tsx`                                   | Route-level component, state orchestration                                             |
| Dialog     | `CreateFloorDialog.tsx`                               | Create/edit/delete floor map dialog                                                    |
| Card       | `FloorMapCard.tsx`                                    | Mobile card (replaces table)                                                           |
| Types      | `src/modules/floors/types.ts`                         | `CreateFloorDialogProps`                                                               |
| Hooks      | `src/hooks/floors.hooks.ts`                           | TanStack Query hooks (CRUD)                                                            |
| Service    | `src/services/floors.ts`                              | Firestore CRUD for `floorMaps` collection                                              |
| Types      | `src/types/firestore.ts`                              | `OnboardingFloorMap`, `CreateOnboardingFloorMapInput`, `UpdateOnboardingFloorMapInput` |
| Route      | `src/modules/routes.tsx`                              | `/floor-maps` under `AuthorizationGuard`                                               |
| Redux      | `src/redux/venue/VenueSlice.ts`                       | `selectVenue`, `completeStep`                                                          |
| Redux      | `src/redux/authentication/authenticationSelectors.ts` | `selectUser`                                                                           |
| Error      | `ErrorDialog` from `@modules/app/components`          | Mutation error display                                                                 |
| Navigation | `NavigationDrawer`, `DashboardViewProvider`           | Drawer + context for standalone page                                                   |
| Navigation | `MobileBottomNav` from `@modules/dashboard`           | Mobile bottom nav                                                                      |
