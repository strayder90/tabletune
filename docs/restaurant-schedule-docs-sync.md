# Restaurant schedule documentation sync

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
