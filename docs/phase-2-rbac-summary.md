# Phase 2 — RBAC Enforcement (Product Summary)

> Last verified: 2026-09-28
>
> **Status: shipped in code, not yet deployed.** The Firestore rules and the app build must go live **together**, and
> existing organizations need a one-off data upgrade (step 1 below) before Staff operators see their dashboard feed.
> Full detail: [Roles & Permissions](pages/permissions.md) · [Refactor & deploy runbook](security/roles-refactor.md) ·
> [Permissions matrix](../.ai/architecture/permissions-matrix.md).

---

## TL;DR

- **What Phase 1 built:** the *data* — three per-organization roles (Manager / Hostess / Staff) each carrying a set of
  "may I…?" ticks. Nothing consumed them.
- **What Phase 2 builds:** the *enforcement* — the app now hides what you may not do, and the database now refuses
  writes you may not perform.
- **Where enforcement lives today:**
  - **Writes (create / update / delete) → Firestore rules.** Hard, server-side, unbypassable by the browser.
  - **Reads (seeing a page, a nav item, a button) → the app.** The nav and routes react to the role, but the database
    still returns the data to any member of the organization (by deliberate decision — see
    [How it works](#3-how-it-works)).
- **Two levels always pass:** the platform operator (`super_admin`) and the venue owner (`venue_owner`) bypass the role
  system entirely.
- **Everything is fail-closed:** if the app cannot prove you are allowed, it assumes you are not. A broken or missing
  role locks the screen down; it never opens it up.

---

## 1. What was implemented

### 1.1 Firestore rules — the authoritative half

Three helper functions were added to `.config/firebase/firestore.rules`:

| Helper          | What it does                                                                                                                                              |
|-----------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------|
| `getUserRoleId()` | Reads which role is assigned to the signed-in operator (`users/<uid>.roleId`).                                                                            |
| `roleMask(name)`  | Resolves the caller's numeric permission mask for one resource (`venues`, `floors`, `tables`, `events`, `reservations`, `staff`). Anything suspicious — no role assigned, role deleted, role from another organization — returns **0 = no access** instead of failing loudly. |
| `can(resource, action)` | "May this operator do *action* on *resource*?" Returns true for `super_admin`, true for `venue_owner`, otherwise tests the single bit for that action. |

- **Six write-gate families** were rewritten to ask `can(...)` instead of asking "is the caller's job title in this
  list?":

  | Collection / area      | CREATE              | UPDATE              | DELETE              |
  |------------------------|---------------------|---------------------|---------------------|
  | `tables`               | `can('tables', 2)`  | `can('tables', 4)`  | `can('tables', 8)`  |
  | `events`               | `can('events', 2)`  | `can('events', 4)`  | `can('events', 8)`  |
  | `reservations`         | `can('reservations', 2)` | `can('reservations', 4)` | `can('reservations', 8)` |
  | `floorMaps` (organization documents) | `can('floors', 2)` | `can('floors', 4)` | `can('floors', 8)`  |
  | `venues`               | `can('venues', 2)` (organization documents) | `can('venues', 4)` | `can('venues', 8)` (owner still required) |
  | `users` / staff records | `can('staff', 2)`  | `can('staff', 4)`  | `can('staff', 8)`  |

- **Nothing was weakened.** The permission bit is an *extra* condition ANDed on top of the existing tenant rules, so a
  generous mask can never let someone read or write outside their own organization. Legacy self-service branches are
  untouched: the venue bootstrap that creates a brand-new organization's first venue, the self-registration /
  owner-bootstrap / self-update paths on `users`, and the older `ownerId`-only floor-map documents all keep working
  exactly as before, so no new venue is ever locked out of its own setup.
- **Deliberately unchanged:** `roles/*`, `permissions/*`, `organizations/*`, `guestProfiles/*`, `eventFloorMaps/*`,
  `activity_logs/*` still gate on the caller's job title, not on a role mask.
- **Reads are unchanged on purpose.** `get` / `list` stay organization-scoped and are *not* bit-gated — the decision
  was made for this phase, not overlooked.
- **That makes the org id load-bearing on every org-scoped read.** A read constrained by anything other than the active
  venue's organization is not merely over-broad — it is a *cross-tenant* query the rules deny, and it fails as
  "Access denied" on a hard refresh while client-side navigation still appears to work off the cached result. The org id
  must therefore come from `useActiveVenue().organizationId` (the venue **owner's** uid, for an owner and for an
  org-assigned team member alike) and never from the signed-in user's own uid. This is a read-side invariant, not a
  permission bit. See [Floor Maps](pages/floor-maps.md), [Events](pages/events.md),
  [Reservations](pages/reservations.md) and [Staff / Users](pages/staff.md).
- **New automated test suite:** `scripts/rules-tests/resource-permissions-rules.test.mjs` (7 groups: tables, floors,
  events, reservations, venues, users/staff, and role resolution edge cases). It is wired into `npm run test:rules`
  alongside the existing users / roles / permissions suites.

### 1.2 The app — the visible half

- **One resolution hook.** `usePermissionGate()` (`src/hooks/permissions.hooks.ts`) answers "what may this operator do?"
  for the whole application, and every surface reads from it.
- **Two gate components** (`src/modules/authorization/components/`):
  - `PermissionGuard` — decides whether a **route** opens. Denied routes show a plain "No access" screen with a
    "Go to dashboard" button instead of the page.
  - `Can` — decides whether a **control** (button, menu entry, column) exists. Unauthorized controls are *hidden*, not
    greyed out: a disabled "Add Venue" still advertises an action you can never perform.
- **Routes are now gated** (`src/modules/routes.tsx`):

  | Route(s)                                                                | Required                              |
  |-------------------------------------------------------------------------|---------------------------------------|
  | `/venues`                                                                | `venues` READ                         |
  | `/venues/add`                                                            | `venues` CREATE                       |
  | `/venues/:venueId/edit`                                                  | `venues` UPDATE                       |
  | `/floor-maps`                                                            | `floors` READ                         |
  | `/floor-maps/add`                                                        | `floors` CREATE                       |
  | `/floor-maps/:floorMapId/edit`, `/floor-maps/floors/:floorMapId/edit`     | `floors` UPDATE                       |
  | `/dashboard`                                                             | `dashboard.view`                      |
  | `/analytics`                                                             | `analytics.view`                      |
  | `/operations/events…`                                                    | `events` READ (CREATE / UPDATE on the add / edit URLs) |
  | `/operations/tables…`                                                    | `tables` READ                         |
  | `/operations/reservations…`                                              | `reservations` READ (CREATE / UPDATE on the add / edit / assign URLs) |
  | `/admin/staff…`                                                          | `staff` READ                          |
  | `/admin/roles…`                                                          | `roles.manage`                        |
  | `/admin/settings`                                                        | none — unguarded hub; per-card destinations gated on the page |
  | `/admin/venue`                                                           | redirect → `/admin/settings` (replace) |
  | `/onboarding`                                                            | none — every account must be able to finish setup |

- **Navigation is now gated** so a restricted operator never sees a destination they cannot open: the navigation drawer
  (Dashboard / Venues / Floors / Events / Tables / Reservations / Staff / Roles / Settings / Analytics & Reports) and
  the mobile bottom bar (Overview / Events / Reservations). Sections whose entries are all filtered out are dropped
  entirely. The former "Reports Dashboard — Coming soon" placeholder was replaced in 2026-11-21 by the live
  [Analytics & Reports](pages/analytics-reports.md) entry, gated on `analytics.view`; there is no fifth mobile bottom tab.
- **The dashboard's Recent Activity feed** renders only for roles carrying `activityLogs.view`.
- **Buttons and menus are now gated per module** — venues, floor maps, the floor editor, events, reservations and
  staff each hide the create / edit / activate / delete affordances their bit does not cover.
- **The floor editor has a genuine read-only mode.** A role with no `tables` write bit sees the canvas, grid, zoom and
  preview, an info banner explaining the restriction, and a *read* view of the selected table — no table templates in
  the sidebar, no delete button in the properties panel, and the floor name rendered as plain text instead of an
  editable field. A role that may lay out tables but not rename the floor keeps the name field, just read-only, and
  loses nothing else.
- **Default roles changed once:** all three seeded roles carry **all three** original dashboard capabilities
  (`dashboard.view`, `activityLogs.view`, and — since 2026-10-26 — `floorPreview.view`; the canonical definition is
  `DEFAULT_ROLE_MASK_BY_KIND` in `src/modules/permissions/constants/roleCatalog.ts`). Manager keeps `roles.manage`;
  Hostess and Staff do not. The newer `analytics.view` capability (2026-11-21) defaults to **Manager only**; it does
  not alter the three dashboard flags. The original behaviour change for existing operators was the Staff
  `activityLogs.view` flip — see [step 1](#4-what-you-should-do-next).

### 1.3 Scripts

| Script                                    | Purpose                                                                                                                                                      |
|-------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `scripts/upgrade-staff-dashboard-caps.mjs` | **NEW.** One-off operator upgrade: flips `activityLogs.view` to `true` on the existing `roles/<orgId>:staff` document of every organization. Dry-run by default, idempotent, writes only that one key (everything else on the document is preserved). |
| `scripts/backfill-org-default-roles.mjs`   | Creates *missing* default role documents. Its Staff template now seeds `activityLogs.view: true` so organizations created from now on need no upgrade at all. |
| `scripts/migrate-role-bitmasks.mjs`        | Also backfills the new `analytics.view` capability additively: `true` only on `kind: 'manager'` role docs, `false` elsewhere. Run it before `firebase deploy --only firestore:rules`. |

---

## 2. What each surface enforces (quick reference)

| Surface                       | Needs                              | What a restricted operator sees                                       |
|-------------------------------|------------------------------------|-----------------------------------------------------------------------|
| Dashboard                     | `dashboard.view`                   | No dashboard; the "Overview" tab and drawer entry disappear            |
| Dashboard activity feed       | `activityLogs.view`                | The feed card is simply absent; the rest of the dashboard is unaffected |
| Venues hub                    | `venues` READ / CREATE / UPDATE    | Buttons hidden per bit; a deep link to a forbidden URL shows "No access" |
| Floor maps + floor editor     | `floors` READ / CREATE / UPDATE, `tables` bits for the canvas | Read-only canvas + banner when no table bit is held      |
| Events                        | `events` READ / CREATE / UPDATE    | Overflow menu and add button disappear for a read-only role            |
| Reservations                  | `reservations` READ / CREATE / UPDATE | Add button and per-row actions hidden; check-in hidden without UPDATE |
| Staff                         | `staff` READ / CREATE / UPDATE     | Add/edit hidden; a deep-linked add URL bounces back to the list        |
| Roles & Permissions           | `roles.manage`                     | Entry hidden from the drawer and the URL shows "No access"             |
| Analytics & Reports           | `analytics.view`                   | Drawer entry and `/analytics` hidden; no fifth mobile bottom tab       |
| Settings                      | none at the hub level              | Hub visible to every role; each card is filtered by its destination gate (Venue = `venues` READ, Team & Access = `staff` READ; `venues.switch` retired 2026-12-12) |

---

## 3. How it works

### 3.1 The chain, in the app

```
signed-in uid
  → users/<uid>            (profile document → roleId)
  → roles/<roleId>         (role document → permissions bitmask + capability flags)
  → can('tables', CREATE)  →  true / false
```

- The role document is read through the **existing** role query and cached by TanStack Query under
  `['roles', roleId]`. Nothing was added to Redux — role data is server state.
- `can(resource, action)` tests one bit of the role's mask for that resource. `hasCapability(key)` tests a plain
  on/off flag. Both are provided by the same hook, with stable identities so components can re-render cheaply.
- The hook also reports **"are we ready yet?"**. Until the profile and role have both settled, the guard shows a
  loading spinner and `Can` renders nothing — so nothing flickers in or out while the answer is pending.

### 3.2 The chain, in the rules

```
request.auth.uid
  → users/<uid>.roleId                     (which role am I?)
  → roles/<roleId>                         (…in MY organization, or 0 = no access)
  → role.permissions[resource]             (a number 0–15)
  → is that one bit set for this action?   → allow / deny
```

- The action bits are `READ = 1`, `CREATE = 2`, `UPDATE = 4`, `DELETE = 8`, "everything" = 15.
- Firestore rules have **no bitwise operator**, so each single-bit test is written as modular arithmetic
  (`mask % (action * 2) >= action`), which is exact for single bits across the whole 0–15 range.
- The role must belong to the caller's **own** organization. A dangling or cross-organization `roleId` yields 0, so it
  can never grant anything.
- If both the role document and the permission entry are missing, the answer is simply "no".

### 3.3 Bypass and fail-closed

- `super_admin` (platform operator) short-circuits everything in the rules and the app.
- `venue_owner` (organization admin) is **not** a role document by design — they bypass too, so no organization can
  lock its own owner out of the setup.
- Every other operator is on their own: **any** unresolved state (role not loaded, role deleted, wrong organization,
  network error) results in "not allowed". A read-only operator is never offered an action they cannot perform; a
  gated route never renders its page.

### 3.4 The one honest caveat

- **Writes are enforced twice** (hidden in the UI *and* refused by the database). **Reads are enforced once, in the UI
  only** — a determined operator with a browser console could query data in their own organization that their role
  would not show in the app. This is a conscious scope decision for this phase, not an oversight, and is the natural
  next hardening step.
- The **Roles & Permissions** page is the one place where the capability flag (`roles.manage`) and the database's own
  write rules can disagree: the page is hidden without the flag, but the database still allows a `venue_owner` or
  `manager` to save roles by their job title. Tightening this is future work.

---

## 4. What you should do next

### Step 1 — Give existing organizations the Staff dashboard capability (one-off)

Organizations created by an **earlier** build still have `activityLogs.view = false` on their Staff role. Choose one:

- **Option A — the operator script (recommended; covers every organization at once).** It needs a service account with
  Firestore admin rights, and is a **dry run until you pass `--apply`**:

  ```bash
  # dry run first — prints the plan, writes nothing
  GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
    node scripts/upgrade-staff-dashboard-caps.mjs --project tabletuneio

  # then apply (only if the plan looks right)
  GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
    node scripts/upgrade-staff-dashboard-caps.mjs --apply --project tabletuneio
  ```

  `GOOGLE_APPLICATION_CREDENTIALS` must point at a real service-account JSON file — **you must obtain that credential
  first** (a Firebase project service account with `roles/datastore.owner`, or equivalent). The script refuses to start
  without it. It is safe to re-run: organizations already correct are reported as `OK (already true)` and are not
  rewritten.

- **Option B — do it in the app, organization by organization.** Open `/admin/roles`, edit that organization's **Staff**
  role, tick **View Activity Logs**, save. Works for any organization you administer; no credentials needed. Slower if
  you have many organizations.

> New organizations need neither: the app's role seed writes `activityLogs.view: true` for Staff out of the box.

### Step 2 — Deploy the rules and the app build **together**

Order matters: run the role migration first, then ship rules **and** the matching app build in the same window. A
rules-only deploy against an old app build (or the reverse) leaves the app and the database disagreeing about who may
do what.

```bash
npm run lint && npm run typecheck:prod        # verification gate

# the migration scripts refuse to start without credentials, dry run included
GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
  node scripts/migrate-role-bitmasks.mjs --project tabletuneio            # dry run — prints the plan
GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
  node scripts/migrate-role-bitmasks.mjs --apply --project tabletuneio   # only after reviewing the plan

firebase deploy --only firestore:rules --project tabletuneio
npm run build                                  # then publish the bundle
```

Full ordering, backup step and post-deploy smoke test: [deploy runbook](security/roles-refactor.md) §5.

### Step 3 — Verify

```bash
npm test                # unit suite (Vitest) — must be green
npm run test:rules      # Firestore rules emulator — requires Java >= 21 on the host
npm run docs:drift      # 0 drifts
```

Rules tests need a Java 21+ runtime. On a host without Java, run the emulator in a container — the invocation is
documented in the header of `scripts/rules-tests/users-rules.test.mjs`.

Then smoke-test as a real operator: sign in as a Hostess and a Staff member and confirm they see the dashboard and the
activity feed but not Venues, Floors, Tables, Staff or Roles; confirm a Manager sees the admin entries; and confirm a
`venue_owner` still sees everything.

### Step 4 — Close out the audit findings

- **AUD-006** (documentation claimed Phase 2 was deferred while the code shipped it) — the docs in this repository have
  been corrected; confirm no other copy of the claim survives in your own notes.
- If the reviewer raised anything else during the Phase 2 pass and it has not been remediated yet, apply those fixes
  **before** the deploy in step 2, so the next deploy is the final one.

---

## Related documentation

| Topic                                | Doc                                                                     |
|--------------------------------------|-------------------------------------------------------------------------|
| Roles & Permissions page             | [docs/pages/permissions.md](pages/permissions.md)                       |
| Refactor + **deploy runbook**        | [docs/security/roles-refactor.md](security/roles-refactor.md)            |
| Enforcement matrix                   | [.ai/architecture/permissions-matrix.md](../.ai/architecture/permissions-matrix.md) |
| Routing / guards                     | [docs/stack/routing.md](stack/routing.md)                               |
| Per-surface permission notes         | [docs/pages/](pages/) — venues, floor-maps, events, reservations, staff, dashboard, navigation-drawer, settings |
