# Module Rules

## Structure
Every feature module under `src/modules/<feature>/` should eventually have (currently aspirational — many modules only have `components/`, `pages/`, `types.ts`, `index.ts`):

```
__tests__/     # Mirrors module structure
components/    # Presentational components (no Firebase, no Redux direct)
pages/         # Route-level container components (Redux-connected)
layout/        # Layout wrappers with <Outlet/>
forms/         # Zod schemas + React Hook Form hooks
services/      # Firebase abstraction layer
styles/        # ModuleName.styles.ts (styled() components)
hooks/         # Custom hooks (Redux dispatch, business logic)
utils/         # Module-local pure helper functions
types.ts       # Named exports only
```

## Type Convention

- **Component & hook interfaces** (props, return types, state shapes) must be defined in the module's `types.ts`, never inside component or hook files. This keeps types discoverable, importable, and prevents duplication.
- **Test mock interfaces** go in a `__tests__/types.ts` file within the module — never in production `types.ts` or inline in test files.
- **Redux action payload types** live in `src/redux/authentication/types.ts` alongside the store's `User` and `AuthenticationState` types.
- **ALL interfaces** must go in a `types.ts` file — no exceptions for utility/singleton providers. Every `src/utils/` subdirectory with a component should have its own `types.ts` if it defines an interface.

## Dependency Direction (strict)
```
pages → components → hooks → services → utils
  ↓         ↓          ↓         ↓
routes   MUI        Redux    Firebase
```

- Pages may import components, forms, hooks, types, and utils from their own module.
- Components must NOT import pages, services, or forms.
- Services must NOT import components or pages.
- Global `@utils/` must NOT import from `@modules/` or `@redux/`.

## Enforced by lint

`eslint.boundaries.mjs` holds these borders as code: which feature may import which, what `src/utils`, `src/services` and `src/hooks` may use, and
who may talk to Firebase. A new import across a border fails `npm run lint`. If it is really needed, add it there **and** explain it below, after
agreeing it with the user. An exception only to get a pass is not a reason.

## Cross-Module
- Minimize direct imports between feature modules.
- Communication should use Redux (`@redux/`) or shared global utils (`@utils/`).
- Exception: All modules import dashboard layout components (`@modules/dashboard/components/MobileBottomNav`, `@modules/dashboard/hooks/useDrawer`) for shared layout — this is the current architectural pattern.

## Sanctioned Cross-Module Exceptions

The strict "no direct imports between feature modules" rule has one sanctioned exception: shared **floor-rendering
infrastructure** owned by the `floorEditor` module may be imported by any module:

- `@modules/floorEditor/utils/tableUtils` — `getTableDimensions`, `getCornerRadius`, `DEFAULT_STATUS_COLORS`,
  `deriveTableStatusMap`
- `@modules/floorEditor/utils/gridUtils` — `MAX_ZOOM` (preview upscale cap for read-only floor previews)
- `@modules/floorEditor/hooks/useContainerSize` — container measurement for responsive scaling

**Precedent:** `src/hooks/useTableStatusMap.ts` imports `deriveTableStatusMap` and wraps it in a stable-memoized
hook; `EventAllTablesPage`, `AssignTablePage`, `ReservationFloorPlanPage`, `EventFloorPage`, and the dashboard
(`useDashboardOverview`) all consume status via that hook (`@/hooks/useTableStatusMap`) rather than importing
`deriveTableStatusMap` directly. The dashboard's `EventFloorPreview` imports `getTableDimensions`,
`getCornerRadius`, `DEFAULT_STATUS_COLORS` from `tableUtils` directly, and `useContainerSize` and `useFloorRotation` for its read-only
floor preview (`ScheduleGrid` measures its panel with it too). The preview's search uses `findTablesBySearch` (`floorEditor/utils/tableSearch`) and `guestDisplayName`
(`reservations/schedule/utils/scheduleData`), as the floor pages do. New consumers may import these symbols freely; do NOT add new floorEditor exports for cross-module
use without a shared need.

Second sanctioned exception: **dialog-sharing between the `reservations` and `floorEditor` modules**:

- `@modules/reservations/components/ReservationDetailModal` + `@modules/reservations/types` (`buildReservationDisplayData`,
  `ReservationDisplayData`) imported by `floorEditor`'s `EventFloorPage` (reserved-table → details modal with Check In)
  **and by `tables`' `EventAllTablesPage`** (Floor Plan tab: clicking a reserved/occupied table opens the same details
  modal for every role, with Edit / Check In supplied only behind `reservations` UPDATE; a free table opens the create
  form, or nothing without a write bit).
- `ReservationFormDialog` seats booked guests with `reservations`' `ScheduledReservationField`, `useSeatableReservations`,
  `utils/scheduledReservationOption` and `schedule/utils/bookingTimes`, so both reservation forms offer the same list
- **Rationale:** mirrors the pre-existing reverse edge (`ReservationsPage` → `@modules/floorEditor/components/ReservationFormDialog`,
  and `EventAllTablesPage` likewise); no file-level import cycle — `EventFloorPage` → `ReservationDetailModal` and
  `ReservationsPage` → `ReservationFormDialog` are disjoint edges; surface limited to one component + types. The
  `tables` → `reservations` edge adds a third one-directional arrow only: the shared component is presentational (its
  write affordances are opt-in through the `onEdit` / `onCheckIn` callbacks, and both pages withhold them without the
  matching bit — fail-closed, never a dead button), the mapper and display type are pure, and the `tables` →
  `floorEditor` edge it already relies on for `FloorCanvas` / `ReservationFormDialog` is untouched.

- `@modules/reservations/schedule/components/RestaurantBookingDialog` imported by `EventFloorPage` and `EventAllTablesPage`, because
  day-to-day guests can sit at a table of the event and are edited in the restaurant's own form. The reverse edge is
  `RestaurantFloorPage` → `@modules/floorEditor/components/ReservationFormDialog`. Pages import dialogs only, so there is no
  file-level import cycle.

Third sanctioned exception: **dialog-sharing between the `floors` and `venues` modules**:

- `@modules/floors/components/CreateFloorMapDialog` (+ its form-values type `CreateFloorMapFormValues` from
  `@modules/floors/types`) imported by `venues`' `VenuesOnboardingPage` for onboarding step 2 — "Design your floor
  layout" opens the same create-floor dialog as `/floor-maps`' "Add Floor" button. (`VenuesPage` itself no longer
  imports it — it keeps only `CreateVenueDialog`.)
- **Rationale:** one-directional edge (`venues` → `floors`), no file-level import cycle; the mutation itself comes
  from the shared hook `@/hooks/floorMaps.hooks` (`useCreateFloorMap`), so only the presentational dialog + its
  form-values type cross the boundary.

Fourth sanctioned exception: **dialog-sharing between the `events` and `venues` modules**:

- `@modules/events/components/EventFormDialog` (+ its form-values type `EventFormValues` from
  `@modules/events/validation/eventFormSchema`, and the `formValuesToCreate` mapper from
  `@modules/events/utils/eventMapper`) imported by `venues`' `VenuesOnboardingPage` for onboarding step 4 — "Schedule
  your first event" opens the same event creation dialog as the events module.
- **Rationale:** mirrors the third exception; one-directional edge (`venues` → `events`), no file-level import
  cycle; the mutation itself comes from the shared hook `@/hooks/events.hooks` (`useCreateEvent`), so only the
  presentational dialog, its form-values type, and the pure mapper cross the boundary.

Fifth sanctioned exception: **dialog-sharing between the `staff` and `venues` modules**:

- `@modules/staff/components/CreateStaffDialog` (+ its input type `CreateStaffInput` from `@modules/staff/types`)
  and `@modules/staff/hooks/useStaffInvitation` (the message about the password email)
  imported by `venues`' `VenuesOnboardingPage` for onboarding step 3 — "Add your team members" opens the same
  staff-creation dialog as `/admin/staff`.
- **Rationale:** mirrors the third/fourth exceptions; one-directional edge (`venues` → `staff`), no file-level import
  cycle; the mutation itself comes from the shared hook `@/hooks/users.hooks` (`useCreateUserAccount`), so only the
  presentational dialog, its input type and that message cross the boundary.

**Plan data from `settings` in `administration`:** `administration` imports `BILLING_PLANS` from
`@modules/settings/constants/billingPlans`, so plan names and prices have one home, and `SUPPORT_TOPICS`
from its `constants/` for the Support tab. It also uses
`@modules/dashboard/hooks/useDrawer` (navigation). `settings` never imports `administration`.

**Plan limits from `settings` in `staff`:** the line above the users (`utils/userLimit.ts`) takes the number of users of a plan from
`BILLING_PLANS` too. `settings` never imports `staff`.

**Locked page from `settings`:** `routes.tsx` passes `OrganizationLockedPage` to `OrganizationLockGuard`, so `authorization` does
not import `settings`.

Sixth sanctioned exception: **venue-existence gating between the `authorization` and `venues` modules**:

- `@modules/authorization/hooks/useOnboardingGate` imports the public `useVenuesQuery` hook from
  `@modules/venues/hooks/useVenuesQuery` (resolving `hasVenues` / `isError` / `refetch` for entry-routing guards:
  `AuthorizationPage`, `DashboardGuard`, `OnboardingGuard`).
- **Rationale:** one-directional edge (`authorization` → `venues`), no file-level import cycle (`venues` never imports
  from `authorization`); only the public hook is consumed — no venues internals (pages/components/slices) cross the
  boundary; the query itself stays owned by the `venues` module (post-paint `setHasVenues` migration effect).

Seventh sanctioned exception: **permission gating from the `authorization` module**:

- `@modules/authorization/components/Can` may be imported by any feature module (`events`, `floors`, `venues`,
  `reservations`, `staff`, …) to gate a control, and `@modules/authorization/components/PermissionGuard` by
  `src/modules/routes.tsx` to gate a route. Both resolve their answer through the shared hook
  `@/hooks/permissions.hooks` (`usePermissionGate`) and the shared utils `@/utils/permission` / `@/types/firestore` —
  those shared layers, not another module's internals, are what cross the boundary.
- **Rationale:** these are the project's **generic gate primitives** — one-directional edges (feature modules →
  `authorization`; `routes.tsx` → `authorization`). `authorization` never imports a feature module, so there is no
  import cycle, and a feature module reaches the gate without learning anything about any other module. The
  alternative — a per-module copy of the gate — would multiply the fail-closed semantics that must stay identical
  everywhere.
- **Scope limit:** import `Can` / `PermissionGuard` and the shared permission types. Do **not** import anything else
  from `authorization` (its login form, layouts, services or internals) into a feature module, and never the reverse.
- Note that most feature modules prefer `usePermissionGate()` directly (`can(...)` inline) when a control needs a
  different shape than a wrap — e.g. passing `onEdit={undefined}` to an optional-action list instead of wrapping the
  caller. Both styles are sanctioned; what matters is that the check goes through `usePermissionGate`, never a
  hand-rolled role comparison.

Eighth sanctioned exception: **account-security bridge for the `settings` module**:

- `@modules/settings/*` must reach Firebase Auth account mutations **only** through the shared bridge
  `@/hooks/account.hooks.ts` (`useChangePassword`), **never** by
  importing `@modules/authorization/services/authService` (or any other `authorization` internal) directly. The bridge
  is the single file allowed to call the service's account mutations — `reauthenticateUser` and `updateUserPassword`.
- **Rationale:** `authService` owns the Firebase Auth account mutations and the `AUTH_ERROR_MESSAGES` mapping (error
  codes → human copy). A per-module copy of that surface would drift, so the bridge is the one conversion point. The
  edge is one-directional (`settings` → shared hook → `authorization` service), adds no import cycle, and keeps
  `settings` free of `authorization`-module internals. A settings page needing a **new** auth mutation extends
  `account.hooks.ts` — not the page.

**Small ones, agreed as they are:** `authorization` uses `supportMailto` (`settings/constants`) on the welcome page and `useDashboardActions`
(`dashboard/hooks`) to log out. `app/components/BannerLinkButton` uses `Can`. `dashboard` and `floorEditor` use dialogs and display types of
`reservations`. The service `roles.ts` reads the catalog in `permissions/constants`. The shared hooks use `floorEditor/utils` (table status) and
`authorization/services` (account changes).
