# Architectural Decisions

> Last verified: 2026-08-11

## ADR-014: Sequential Thinking MCP for Complex Planning

**Context**: New features and architectural changes often require multi-step reasoning with branching paths, trade-off analysis, and revision. Without structured thinking, the orchestrator may commit to a suboptimal approach early.

**Decision**: The `sequential-thinking_sequentialthinking` MCP tool is used by the orchestrator before delegating to planner/architect for:
- New feature implementation (medium/high risk)
- Architecture changes affecting module boundaries
- Multi-file refactoring with 5+ files
- Any request where the orchestrator estimates 3+ implementation paths

**Usage**: Orchestrator calls Sequential Thinking as a structured pre-planning step. Output is injected as context to the Planner agent. The thinking session can branch, revise, and backtrack — the final output is a consolidated plan, not the full session log.

**Trade-off**: Adds latency (~10-20s) before agent delegation. Acceptable because it reduces wasted implementation work from wrong architectural choices.

## ADR-001: The session starts before React

**Context**: Firebase needs a moment to confirm a login. Started from a React component, it waited for all the code of the app, and a saved login stood in for it meanwhile.

**Decision** (29 December 2026, replaces `AuthStateBootstrap`): `src/session.ts` starts the Firebase listener as its own small download. The browser saves only a hint that somebody was signed in, which chooses the code to fetch and the heading to show. It never enters the Redux state.

**Trade-off**: guards always wait for Firebase, also for somebody who was here a minute ago. The profile and the venues are read right after its answer, so the data still arrives earlier than before.

## ADR-002: Manual Zod Validation (no zodResolver)

**Status: superseded.** Forms now use the custom `zodResolver` from `@utils/zodResolver` and validate on submit. Only the
login form still works as described here. See `.ai/skills/forms/SKILL.md`.

**Context**: Standard React Hook Form + Zod pattern uses `zodResolver` to auto-validate on change/submit. However, this couples the resolver to the form hook's internal logic.

**Decision**: The form hook returns a raw `useForm<LoginFormValues>({mode: 'onBlur'})` without a resolver. Validation is done explicitly in the `onSubmit` handler via `loginSchema.safeParse(values)`.

**Rationale**: Keeps the form hook simple and testable. Validation logic is transparent in the component, not hidden in resolver internals. Allows server errors to be set via `setError` alongside validation errors.

## ADR-003: Thunks in Separate File from Slice

**Context**: Redux Toolkit often places async thunks in the same file as the slice.

**Decision**: Thunks (`authenticationActions.ts`) are in a separate file from the slice (`AuthenticationSlice.ts`).

**Rationale**: The slice remains pure (sync reducers only). Thunks import from services and the slice. Clean separation of sync state mutations from async orchestration.

## ADR-004: Module-Level `__tests__/` Directory

**Context**: Tests can be colocated next to source files or in a central `__tests__/` dir.

**Decision**: Tests live in `__tests__/` at the top level of each module, mirroring the module's internal structure.

```
authorization/__tests__/
  services/authService.test.ts
  hooks/useLogin.test.ts
  components/AuthorizationGuard.test.tsx
```

**Rationale**: Clear separation of test and source files. Easy to leave out of tools that only look at app code, such as ESLint.

## ADR-005: Persisted Auth State + Firebase Listener

**Context**: Auth state could come from `redux-persist` rehydration or from Firebase listener.

**Decision**: Both sources are used. `redux-persist` restores previous auth state immediately (good for UX — no flash). The Firebase listener then overrides with live state when it fires.

**Risk**: Brief window where stale persisted state is shown. Mitigated by `authInitialized` flag — guards wait for Firebase response before allowing access.

## ADR-006: TanStack Query for Firestore Server State

**Context**: The app will scale to 1000+ venues and 10000+ users. Using Redux thunks for every Firestore query introduces:
- Excessive boilerplate (slice + thunk + selectors + error/loading state per query)
- No cache deduplication (two components requesting the same data = two Firestore reads)
- Manual real-time subscription lifecycle management (`onSnapshot`)
- Complex pagination logic reimplemented per feature

**Decision**: Adopt TanStack Query v5 with typed Firestore services for all Firestore server state. Redux remains exclusively for client state (auth, UI preferences).

**Architecture**:
```
Client State → Redux Toolkit + Redux Persist
Server State → TanStack Query + typed Firestore services
```

**Provider hierarchy**:
```
StrictMode → Provider (Redux) → QueryProvider (TanStack Query) → ThemeProvider → BrowserRouter → ...
```

**Consequences**:
- (+) Automatic caching, deduplication, stale-while-revalidate
- (+) Built-in loading/error states (`isPending`, `isError`, `data`)
- (+) Firestore-native hooks (`useDocumentQuery`, `useCollectionQuery`, `useSetDocumentMutation`)
- (+) Real-time `onSnapshot` lifecycle managed by library
- (+) Optimistic updates for mutations
- (+) DevTools for debugging cache state
- (-) Additional 19KB gzipped bundle size
- (-) Team needs to learn TanStack Query API
- (-) One more tool in the stack to maintain

## ADR-007: Manual Organization Onboarding

**Context**: When a new `venue_owner` signs up, the app needs an organization (top-level tenant) and at least one venue before the user can use the app. Three options were considered: auto-create on signup (A), manual onboarding wizard (B), or deferring organizations entirely (C). Additionally, a future landing page with subscription management (trial + monthly payments via Stripe/Paddle) is planned but not yet scoped.

**Decision**: Chose Option B — Manual onboarding. After email/password registration, the user is guided through a setup wizard:
1. Create an organization (name, type)
2. Create the first venue (name, type, address)
3. (Future) Configure venue sections and other initial setup

A `venue_owner` who already completed onboarding can click a "Add Venue" button from within the app to create additional venues under their organization.

**Rationale**: Auto-creating placeholder orgs (Option A) would create low-quality data that needs immediate editing. Deferring organizations (Option C) would require a data migration later when multi-venue is needed. The manual wizard gives clean data from the start and aligns with the planned self-serve subscription model where users onboard independently.

**Scope note**: The landing page, subscription management (trial/pricing/monthly billing), and payment integration are out of scope for this decision. They will be planned separately.

**Status**: Superseded. Owners do not sign themselves up: TableTune approves a registration request and creates the
login, organization and owner profile. See `docs/pages/administration.md`.

## ADR-008: Events as a Firestore Collection

**Context**: The dashboard UI is built around a `DashboardEvent` entity — named events with dates, times, categories, and statuses. The current data comes from `DB/events/upcomingEvents.ts` (dummy data). The decision was whether to: keep events as a real Firestore collection (A), auto-generate time slots per venue without event branding (B), or drop the events concept entirely and derive everything from reservation dates (C).

**Decision**: Chose Option A — Events are a real Firestore collection. Venue owners and managers create named events (e.g. "Balkan Night", "Techno Saturday"). Events can occur any day of the week (primarily weekends). Key implications:
- The `events/` collection stores core event data (name, date, time, status, category)
- Reservations link to events via `eventId`
- Staff will be assigned to specific events (event-staff assignment is a separate subcollection or cross-reference to be designed)
- The current dummy data in `DB/events/upcomingEvents.ts` will be migrated to Firestore
- The 18 dashboard event utility functions will be refactored to pull from Firestore via TanStack Query instead of `DB/`
- The `/operations/events/:eventId/floors/:floorId` route remains and references the real event
- Derived display fields (reservations count, occupancy, VIP count) are computed by querying the `reservations` collection for the event, not stored on the event doc

**Rationale**: Named events are real business entities — venues promote and brand them. Generic time slots (Option B) lose the branding that venues rely on. Dropping events (Option C) would require a full dashboard rewrite and remove a core business concept. Events are the organizing unit for reservations and staff assignment.

**Related decisions**: D6 (reservation `eventId` field) is resolved — reservations will have an `eventId`. Staff assignment to events is a new design concern not yet scoped.

**Status**: ✅ Resolved

## ADR-009: Cross-Event Table Status Isolation via Reservation-Derived Status

**Supersedes**: ADR-009 (original — Reservation-Driven Table Status via currentReservationId)

**Date**: 2026-07-10

**Context**: Table status (free, reserved, occupied) was originally stored directly on reusable `tables/` collection documents via `status` and `currentReservationId` fields. Tables are shared across all events using the same floor map. A reservation on Event A would write `status: 'reserved'` to the table doc, causing Event B to see the table as reserved despite having no reservation for it.

**Decision**: Table operational status is NO LONGER stored on table documents. Status is derived entirely from reservation documents per event through an in-memory lookup:

```
reservations where eventId == currentEventId
  → deriveTableStatusMap()
    → Record<tableId, TableStatus>
      → colors: free=gray, reserved=blue, occupied=orange
```

The table document retains `status` and `currentReservationId` fields only for backward compatibility (default `status: 'free'`, `currentReservationId: null` on creation) and potential future "out of service" marking. Reservation operations NEVER write to these fields.

**Status Lifecycle (derived)**:
- `free` (no active reservation for this table in this event)
- `reserved` (reservation exists with status `pending` or `confirmed`)
- `occupied` (reservation exists with status `arrived` or `checked_in`)

Completed/cancelled/no-show reservations → treated as `free` (no active status).

**Implementation**:
- `deriveTableStatusMap()` utility in `tableUtils.ts` — maps reservations per event to `Record<tableId, TableStatus>`
- `useTableStatusMap()` hook (shared) — wraps derivation with `useMemo`
- Used by `EventFloorPage` (floor canvas colors), `EventAllTablesPage` (filters, stats, cards)
- `getTablesByVenue()` no longer accepts `status` filter — table doc status is not operational
- `UpdateTableInput` no longer includes `status` or `currentReservationId`
- Reservation creation/update/deletion only writes to the `reservations/` collection

**Consequences**:
- (+) Cross-event isolation guaranteed — events never share operational table state
- (+) Single source of truth — reservations own the operational state
- (-) Slightly more complex read path (query + derive vs single field read)
- (-) All event-scoped pages must use the same derivation pattern

**Status**: ✅ Active

## ADR-010: Separate Activity Log and Operations Feed

**Context**: The dashboard shows a "Live Operations Feed" with real-time operational items (capacity alerts, staff focus points, pending reservations). There is also a need for a permanent audit trail (who did what, when, for compliance and troubleshooting). The question is whether one `activity_logs` collection should serve both purposes or if they should be separate.

**Decision**: Chose Option B — Separate collections.

1. **`activity_logs/`** — Permanent, append-only audit trail. Records every meaningful action: reservation created, table assigned, guest checked in, status changed. Never deleted or updated. Kept for compliance, troubleshooting, and historical analysis.

2. **`operations_feed/`** — Temporary live operational items for the dashboard feed. Items have a lifespan: they can be dismissed, auto-expire, or be marked as resolved. Examples: "Terrace nearing capacity", "4 pending reservations", "Bartender shift gap at 23:00".

**Rationale**: These are fundamentally different data types. The audit log is immutable and permanent — it grows forever. The operations feed is mutable and ephemeral — items come and go throughout a shift. Combining them would require query filters on every read (to separate "feed items" from "audit items"), add complexity to TTL/cleanup logic, and risk mixing concerns. Separation keeps both collections simple and purpose-built.

**Note**: The `operations_feed/` collection is a Phase 5 concern. Phase 2 and 3 build the core business collections first. The existing `CapacityPoint` and `StaffFocusItem` types in the dashboard are display models — their future data source will be this operations feed.

**Status**: ✅ Resolved

## ADR-011: Reservation `eventId` as Single Field

**Context**: Each reservation can be tied to a specific event via an `eventId` field. Two options existed: a single `eventId` string (one reservation = one event) or an array `eventIds: string[]` (one reservation could span multiple events).

**Decision**: `eventId` is a single string field on the reservation document. Each reservation belongs to exactly one event.

If a guest wants to book the same table for multiple events (e.g. Balkan Night on Friday AND Techno Saturday on Saturday), the system creates separate reservation records — one per event. They are linked implicitly by having the same `guestId` and `tableId`, not by a shared reservation document.

Example:
- Reservation #1 → Balkan Night → eventId: "evt-balkan-night" → tableId: "t-vip-01" → guestId: "g-john"
- Reservation #2 → Techno Saturday → eventId: "evt-techno-saturday" → tableId: "t-vip-01" → guestId: "g-john"

**Rationale**: Each event has its own operational tracking (attendance, check-in, status transitions, analytics). Merging multiple events into one reservation would couple their lifecycles — checking in for Balkan Night would affect the Techno Saturday booking. Separate reservations keep each event's operations independent while the guest and table links provide the cross-event view.

**Related decisions**: D2 (events exist as a collection) is a prerequisite for this decision.

**Status**: ✅ Resolved

## ADR-012: Guest Profile Auto-Dedup by Phone

**Context**: Guest profiles are org-scoped (recognized across all venues of the same owner). When staff create a reservation, they need to either find an existing guest or add a new one. The question is how to prevent duplicate profiles.

Additional context: Tabletune is a staff-only internal tool — guests never make reservations themselves. Staff manage all reservations and guest records.

**Decision**: Phone-based auto-dedup with automatic visit tracking.

When staff add a guest:
1. Enter phone number → system auto-searches `guestProfiles.phoneNumber` within the organization
2. If profile exists → auto-increments `visitCount`, shows return count and a "Returning Guest" badge on the reservation
3. If no profile exists → creates a new profile with `visitCount: 1`
4. A guest is considered "returning" when `visitCount >= 3` (configurable threshold) — the badge appears automatically, no manual flag needed

The `guestProfiles` schema includes:
- `phoneNumber: string | null` (used for dedup lookup when non-blank)
- `visitCount: number` (auto-incremented)
- Automatic `lastVisitAt` timestamp update

**Rationale**: Phone-based dedup requires zero extra work from staff — they type the phone once and the system handles the rest. Manual flagging (Option C) would be forgotten under operational pressure. Email-based dedup (Option B) doesn't work well in nightlife where guests don't share emails at the door. Staff can still update profile details manually if a guest changes their `phoneNumber`.

**Staff-only note**: The app is internal-use only. Guests never interact with the system. All reservations, guest profiles, and records are created and managed by venue staff.

**Status**: ✅ Resolved

## ADR-013: Event Status Values

**Context**: With the decision that events exist as a Firestore collection (ADR-008), the event status enum needs to be defined. The current implementation uses four statuses.

**Decision**: Events use the following status values:

- `draft` — Default when created. Event is being set up, not yet confirmed. Displayed as orange.
- `confirmed` — Event is confirmed to occur. Receives premium "confirmed" glow styling on cards.
- `completed` — Event has ended successfully.
- `cancelled` — Event was cancelled and will not occur.

**Rationale**: Draft replaces the old "scheduled" as the default — events start as drafts and are confirmed when ready. There is no "Planning" step; events go directly from Draft → Confirmed. A `completed` status distinguishes past events that ran successfully from cancelled ones. This enables accurate filtering (upcoming vs past vs cancelled) and supports analytics. `Cancelled` can transition from any non-terminal state.

**Status**: ✅ Resolved (implicit from ADR-008)

## ADR-014: react-konva for Floor Plan Editor

**Context**: Phase 2 needs a visual floor plan editor where venue staff can place, arrange, and manage tables on a canvas. Several library options were evaluated: react-konva (declarative React canvas with built-in drag), Fabric.js (mature but no official React wrapper), PixiJS (WebGL overkill for <200 objects), SVG+D3 (performance degrades at scale), Excalidraw (too opinionated), and tldraw (v2 API too young, overkill without collaboration).

**Decision**: Use react-konva for the floor plan editor canvas.

Key reasons:
- React-native API (declarative `<Stage>` `<Layer>` `<Rect>` components, not imperative canvas)
- Built-in drag-and-drop via `draggable` prop — zero extra code for moving tables
- Touch event support works on mobile devices
- Handles 200+ objects smoothly (our expected maximum)
- Good TypeScript definitions
- Mature, well-maintained project with active community

The current `positionX` and `positionY` fields on the `tables/` Firestore collection schema are designed for this — Konva coordinates map directly to these fields.

**Strict Mode Caveat**: React 19 Strict Mode causes Konva drag positions to reset on re-render unless explicitly synced via `onDragEnd` handlers. This is well-documented and handled by updating coordinates in state on each drag end.

**MVP scope for the editor**: No drag-and-drop from library (click to place), no resize handles, no rotation — just click-to-place, move by dragging, edit properties in a panel. Fancy interactions come post-MVP.

**Related docs**: `docs/archive/architecture/floor-plan-editor.md` (full spec)

**Status**: ✅ Resolved

## ADR-015: Floor Map Persistence Model

**Context**: The floor plan editor needs a persistence model for saved layouts. Two options were considered:

**Option A — Implicit Map**: The "floor map" is the aggregate of all tables in a venue section. No separate collection. "Save layout" flushes table position updates. Canvas settings are ephemeral local state.

**Option B — Explicit `floor_maps/` Collection**: A dedicated Firestore collection stores map metadata (name, active status, canvas dimensions, grid settings). Tables reference their parent map via `floorMapId`. Each section can have multiple named maps (e.g. "Friday Setup", "Saturday VIP", "New Year's Eve") with exactly one active at a time.

**Decision**: Option B — Explicit `floor_maps/` collection.

Key reasons:
- Named layouts enable venue staff to prepare and switch between different configurations for different events
- `activeMap` flag provides a clear "publish" mechanism — the active map is what guests/staff see in live view
- Canvas settings (viewport, grid step) persist per map, so switching maps restores the exact editing context
- More complex MVP but avoids a painful migration later when staff inevitably need multiple layouts
- Tables with `floorMapId: null` can exist in a section but not appear on any map (useful for inventory management without visual clutter)

**Schema**: See `docs/architecture/firestore-data-model.md` §2.4.

**Related docs**: `docs/archive/architecture/floor-plan-editor.md` (full editor spec), `docs/architecture/firestore-data-model.md` (schema), `docs/architecture/firestore-data-model-diagram.md` (visual diagram)

**Status**: ✅ Resolved

## ADR-016: Opaque Neutral Fill for Placed Canvas Table Shapes

**Date:** 2026-06-14

**Context:** Placed table shapes on the canvas used semi-transparent status-colored fills (e.g., `rgba(34,197,94,.12)` for free tables). Users reported the elements looked "transparent" and lacked visual presence against the dark canvas background.

**Decision:** All placed table shapes now use an opaque neutral body fill (`#424242`, `darker-gray`) regardless of status. Status differentiation is conveyed through stroke color only:
- free: `#9E9E9E` stroke
- reserved: `#3b82f6` stroke
- occupied: `#FF9800` stroke

Text is `#F9F9F9` for readability on the dark fill.

**Consequences:**
- Placed tables have a solid, grounded appearance on the canvas
- Status is still visually communicated via stroke color
- Sidebar SVG previews remain gray (not status-colored) — they use `#9e9e9e` stroke and `rgba(180,180,180,0.15)` fill
- The `verticalAlign='middle'` prop was added to the Konva `<Text>` label to fix visual centering

**Replaces:** The previous status-specific semi-transparent rgba fills defined in the original Status Color Mapping.

## ADR-017: Relative Zoom Display (0% Baseline)

**Date:** 2026-06-14

**Context:** The StatusBar and TopBar displayed absolute zoom scale as a percentage (e.g., 58% for scale 0.58). This number varied depending on viewport-to-room ratio, users found it confusing.

**Decision:** Zoom is now displayed as a percentage relative to the auto-fitted view. At the fitted baseline (whole room visible, centered), display shows `Zoom: 0%`. Zooming in/out shows positive/negative percentages relative to that baseline. Calculated as `((currentScale / fittedScale) - 1) * 100`.

**Consequences:**
- Users always see 0% at startup, regardless of room/viewport dimensions
- Percentage intuitively indicates "how far from default view"
- `useCanvasZoom` tracks the fitted scale via `autoFitScaleRef`
- The `relativeZoom` value is returned from `useCanvasZoom` and consumed by both StatusBar and TopBar
- `MAX_ZOOM` reduced from 5 to 2 (200% max zoom, sufficient for MVP)

## ADR-018: Table Documents Are Pure Structural Objects

**Status**: Accepted (2026-07-11)

**Context**: Table documents previously contained event-specific fields (eventFloorMapId, status, currentReservationId) that were updated during event and reservation creation. This caused cross-event contamination: Event A's reservation status could overwrite Event B's view of shared table documents after the previous refactor. Additionally, createEventWithSnapshot() batch-updated eventFloorMapId on every table of the source floor map.

**Decision**: All event-specific fields removed from Table interface:
- `eventFloorMapId` — removed from Table, CreateTableInput, UpdateTableInput
- `status` — removed from Table (derived from reservations per event)
- `currentReservationId` — removed from Table (not used by reservation workflow)

Table documents now contain ONLY structural data:
- `id`, `venueId`, `floorMapId`, `label`, `capacity`, `shape`
- `positionX`, `positionY`, `width`, `height`, `rotation`
- `createdAt`, `updatedAt`

createEventWithSnapshot() no longer batch-updates table documents.

**Validation**: Duplicate active reservations for the same table within an event are now blocked in createReservationWithTableAssignment().

**Trade-off**: EventFloorMap creation no longer updates table documents, so the event-floor-map-to-table linkage is no longer stored on the table. Tables are loaded by venue floor map ID, which is resolved through EventFloorMap.originalFloorMapId or Event.floorMapSnapshotId.

**Future-proofing**: Validation function validateNoDuplicateReservation() is structured to support multi-table reservation validation in the future.

## ADR-019: Firestore Listeners for What Colleagues Change During Service

**Status**: Accepted (2026-12-26)

**Context**: Several people work on one floor at the same time. The dashboard and floor pages asked for news every 30 seconds, some pages not at all, so a colleague's booking or a moved table showed late.

**Decision**: Reservations, tables, floor maps and events use Firestore listeners (`onSnapshot`), fed into the TanStack Query cache by `useLiveQuery`. Pages keep using the same hooks. This extends ADR-006 and replaces polling completely.

- The first answer comes from the listener (since 2026-12-29). A plain read, which has a time limit, a Retry and a way around a missing index, steps in when listening is refused or silent for 5 seconds.
- A listener stays open for a minute after the last page that needs it, so going back and forth reads nothing again.
- A refused listener falls back to the plain read and tries again every 30 seconds.
- The own organization is live too, so that a plan or a pause reaches the whole team at once (since 2026-12-27).
- A booking saved on this device shows as soon as the database has accepted it, before the listener reports it (since 2027-01-01). It is kept in memory only and compared by server time: `docs/pages/tanstack-query-hooks.md#saved-bookings-show-at-once`.
- Guests, users, roles, venues and analytics are not live: they rarely change during service.

**Consequences**:
- (+) Everybody sees a change at once, and after the first load only changes are read
- (-) Data can change while a form is open, so forms have to keep what was typed
- (-) Two people who edit the same part of one floor still overwrite each other: the last save wins (accepted for now)
