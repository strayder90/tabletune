# Restaurant schedule documentation sync

## Restaurant booking editor

The floor, schedule and reservation list share a compact editor. The floor's scheduled-booking switch
appears above the contact fields. Selecting it hides first and last name and requires a scheduled
booking selection. Phone and email remain visible. Work date and Guests have equal widths directly
above Starts and Ends. Changing Starts sets Ends one hour later in the venue timezone, including
overnight rollover. Ends can still be edited. Create and Save require valid names or a scheduled
selection, a work date, a positive guest count and valid times. Scheduled selection must remain eligible
for the venue and work date. Save also requires a change from the original values and becomes disabled
again when changes are reverted. Status and Reserved by are also paired.
The floor fixes the selected table and can assign an unassigned scheduled
booking using the searchable Guest name selector. Assignment updates the existing document
atomically and rejects bookings already assigned elsewhere. Legacy unassigned service bookings
remain eligible. The schedule preserves any assigned table when editing. The editor uses the shared
date and time pickers. A following-day start can be selected for
overnight service, and an end time at or before the start time rolls into the next day.
New bookings use Create and existing bookings use Save. The restaurant floor does not show
the pulsing red selection overlay used by the event floor.
The dialog title shows the selected table in purple, and omits the subtitle when unassigned.
Successful service booking mutations invalidate the reservation query prefix, refreshing
both floor and schedule views. Service records are excluded from the event portion of the
schedule result to avoid duplicate entries.

## Restaurant floor and list integration

The floor supports table action routes. Missing hours default to 08:00–23:00 daily.
Below the header divider, Today, the Working date picker, and the schedule calendar link align on the right and wrap on narrow screens. The date picker uses the reservation form's compact style.
On mobile the controls fill the header width. The floor leaves navigation sections unselected, while the Menu action still highlights when the drawer opens.
While the floor loads, an accessible progress indicator is centered in the viewport and the header and navigation remain visible.
New venues receive those defaults, and editing a legacy venue offers them for saving.
Missing or invalid timezones use the device timezone until configured.
Explicit closures and custom hours remain unchanged.

The dashboard links to the operational restaurant floor. The floor uses the shared canvas and opens the
same service editor as the schedule and reservation list. Service bookings are listed by venue and organization,
with date and table displayed. Event bookings remain available through the event selector.

Changed areas include the reservation service and hooks, reservation list and selector, floor canvas props,
dashboard preview, restaurant booking dialog, floor route, and their tests. Updated documentation covers
the feature architecture, reservation routes and dashboard entry point.

Documentation verification

- Links and anchors in the five updated documents resolved.
- Markdown fences are balanced. Existing Mermaid diagrams were unchanged.
- Referenced inline source paths exist. No private-key markers were found.
- `npm run docs:drift` passed with zero drifts.
- The source fingerprint remained unchanged during documentation verification.
- Verdict — CLEARED.

## Changed code and configuration
- `.config/firebase/firestore.indexes.json`
- `.config/firebase/firestore.rules`
- `.github/workflows/firebase-hosting-merge.yml`
- `package.json`
- `src/hooks/queryKeys.ts`
- `src/hooks/reservations.hooks.ts`
- `src/modules/dashboard/__tests__/components/RestaurantDashboard.test.tsx`
- `src/modules/dashboard/__tests__/hooks/useDashboardOverview.test.tsx`
- `src/modules/dashboard/__tests__/pages/Dashboard.test.tsx`
- `src/modules/dashboard/__tests__/utils/dashboardOverview.test.ts`
- `src/modules/dashboard/components/NavigationDrawer.tsx`
- `src/modules/dashboard/components/RestaurantDashboard.tsx`
- `src/modules/dashboard/pages/Dashboard.tsx`
- `src/modules/dashboard/utils/dashboardOverview.ts`
- `src/modules/reservations/schedule/__tests__/RestaurantSchedulePage.test.tsx`
- `src/modules/reservations/schedule/__tests__/ScheduleGrid.test.tsx`
- `src/modules/reservations/schedule/__tests__/SchedulePeriodOverview.test.tsx`
- `src/modules/reservations/schedule/__tests__/ScheduleReservationEditor.test.tsx`
- `src/modules/reservations/schedule/__tests__/ScheduleSummary.test.tsx`
- `src/modules/reservations/schedule/__tests__/ScheduleToolbar.test.tsx`
- `src/modules/reservations/schedule/__tests__/scheduleData.test.ts`
- `src/modules/reservations/schedule/components/ScheduleGrid.tsx`
- `src/modules/reservations/schedule/components/SchedulePeriodOverview.tsx`
- `src/modules/reservations/schedule/components/ScheduleReservationEditor.tsx`
- `src/modules/reservations/schedule/components/ScheduleSummary.tsx`
- `src/modules/reservations/schedule/components/ScheduleToolbar.tsx`
- `src/modules/reservations/schedule/pages/RestaurantSchedulePage.tsx`
- `src/modules/reservations/schedule/types.ts`
- `src/modules/reservations/schedule/utils/scheduleData.ts`
- `src/modules/reservations/schedule/utils/scheduleLayout.ts`
- `src/modules/routes.tsx`
- `src/modules/venues/__tests__/components/VenueServiceHoursFields.test.tsx`
- `src/modules/venues/components/CreateVenueDialog.tsx`
- `src/modules/venues/components/VenueServiceHoursFields.tsx`
- `src/modules/venues/forms/createVenueSchema.ts`
- `src/modules/venues/hooks/useVenueCrudDialogs.ts`
- `src/services/__tests__/reservation-availability.test.ts`
- `src/services/__tests__/reservation-transactions.emulator.test.ts`
- `src/services/__tests__/reservations.test.ts`
- `src/services/reservation-availability.ts`
- `src/services/reservation-transactions.ts`
- `src/services/reservations.ts`
- `src/types/firestore.ts`
- `src/utils/__tests__/venue-time.test.ts`
- `src/utils/date-utils.ts`
- `src/utils/venue-time.ts`
- `vitest.emulator.config.ts`

## Documentation checked and updated
- `docs/architecture/firestore-data-model.md` — CURRENT
- `docs/codebase/03-frontend/routing.md` — CURRENT
- `docs/codebase/04-backend/service-layer.md` — CURRENT
- `docs/codebase/05-data-model/collections-and-documents.md` — CURRENT
- `docs/codebase/05-data-model/database-schema.md` — CURRENT
- `docs/codebase/05-data-model/indexes-and-queries.md` — CURRENT
- `docs/codebase/06-auth-and-security/firestore-security-rules.md` — CURRENT
- `docs/codebase/07-features/dashboard.md` — CURRENT
- `docs/codebase/07-features/reservations.md` — CURRENT
- `docs/codebase/07-features/venues-and-onboarding.md` — CURRENT
- `docs/codebase/09-testing/integration-testing.md` — CURRENT
- `docs/codebase/10-deployment-and-operations/deployment-overview.md` — CURRENT
- `docs/codebase/10-deployment-and-operations/deployment-process.md` — CURRENT
- `docs/pages/deployment.md` — CURRENT
- `docs/pages/reservations.md` — CURRENT

## Validation
- Links and anchors passed for 124 internal links across the updated documents.
- Mermaid passed structural checks for one diagram.
- Source paths passed for 152 references.
- Secret scan found no literal secret assignments in the updated documents.
- `npm run docs:drift` passed with zero drifts.
- Source and configuration fingerprints matched before and after the final documentation checks.
- Workflow YAML parsed successfully.

## Remaining gaps
Live Firebase index and rule deployment state was not verified. Both Hosting targets use the same Firestore project. Rules require a separate reviewed deployment. Browser visual verification was unavailable in this chat.

Verdict: CLEARED

## Schedule layout update

The shared page header and responsive container now wrap the calendar. The grid scrolls to the current time on first display and uses narrower table columns.

The routing and reservation feature documentation were updated. The final sweep passed for 18 links, one Mermaid declaration and 71 source references. The secret scan found no literal assignments. Documentation drift was zero, and source fingerprints matched during the sweep.

Targeted schedule tests, lint, typecheck, build and duplication checks passed. The reference image was unavailable for visual comparison.

Verdict: CLEARED

## Schedule navigation update

The schedule now renders inside `DashboardLayout` and uses the shared drawer toggle. The header button remains visible on mobile through the optional `showDrawerOnMobile` prop.

Routing, layout and reservation documentation were updated. The final sweep passed for 33 links, one Mermaid declaration and 58 source references. The secret scan found no literal assignments. Documentation drift was zero, and source fingerprints matched during the sweep.

Forty targeted tests passed, including the header toggle and route tests. Lint, typecheck and duplication checks passed.

Verdict: CLEARED
