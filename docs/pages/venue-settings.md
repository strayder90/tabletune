# Page: Venue Settings

> Last verified: 2026-08-11

> Placeholder page — venue configuration is not yet implemented. Floor map management lives on its own page at
> `/floor-maps` (see [floor-maps.md](./floor-maps.md)).
> Last updated: 2026-08-09

---

## Purpose

`/admin/venue` is a **placeholder** route registered for future venue settings/configuration (venue name, type,
address, opening hours, capacity, etc.). It currently renders a static shell with no data fetching, no state, and no
business logic.

---

## Route

| Property   | Value                                                        |
|------------|--------------------------------------------------------------|
| **URL**    | `/admin/venue`                                               |
| **Guard**  | `AuthorizationGuard` — redirects to `/` if not authenticated |
| **Layout** | `DashboardLayout` (same as all authenticated routes)         |
| **Phase**  | Future (not in current MVP scope)                            |

> **Note:** Floor map management is **not** part of this page. It was implemented as its own route (`/floor-maps`,
> `src/modules/floors/pages/FloorMapsPage.tsx`) with its own page doc — `docs/pages/floor-maps.md`.

---

## UI

The page renders a centered card (`contentCardSx`) with:

1. **Back to Dashboard** button (outlined, `ArrowBackRounded` icon) → navigates to `/dashboard`
2. **Title** "Venue Settings" (h4)
3. **Body copy**: "Venue settings and configuration will appear here."

No other content. No queries, no mutations, no dialogs, no local state.

### Module Structure (Actual)

```
src/modules/venueSettings/
├── pages/
│   └── VenueSettings.tsx          # 42-line placeholder page component
├── hooks/
│   └── useVenueSettings.ts        # 3-line stub — returns empty Record<string, unknown>
└── styles/
    └── VenueSettings.styles.ts    # pageContainerSx, contentCardSx, backButtonSx
```

---

## Business Rules

1. **No functional rules yet** — the page is a placeholder; there is nothing to configure.

---

## Edge Cases

| Case          | Handling                                                  |
|---------------|-----------------------------------------------------------|
| Not logged in | `AuthorizationGuard` redirects to `/`                     |
| Mobile        | Title scales down (`fontSize: {xs: '1.35rem', md: '1.75rem'}`); card stacks via `Stack spacing` — responsive, no special handling needed for placeholder content |

---

## Dependencies

| Type         | File                                                | Purpose                                                |
|--------------|-----------------------------------------------------|--------------------------------------------------------|
| **Page**     | `src/modules/venueSettings/pages/VenueSettings.tsx` | Placeholder page component                             |
| **Hook**     | `src/modules/venueSettings/hooks/useVenueSettings.ts` | Stub hook for future venue configuration            |
| **Styles**   | `src/modules/venueSettings/styles/VenueSettings.styles.ts` | `pageContainerSx`, `contentCardSx`, `backButtonSx` |
| **Routes**   | `src/modules/routes.tsx`                            | Registers `admin/venue` with `VenueSettings`           |
| **Floor maps** | `src/modules/floors/pages/FloorMapsPage.tsx`      | Actual floor map management lives here, not on this page |

---

## Future Work (not implemented)

- Venue info card (name, type, address)
- Opening hours, capacity limits, event templates
- Any actual venue configuration CRUD
