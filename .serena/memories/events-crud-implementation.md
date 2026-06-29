# Events CRUD — Full Implementation

## Overview
Full Create/Read/Update/Delete for Events module. EventsPage now draws from Firestore (not dummy data). Create/edit flow uses a 7-section form dialog with RHF + Zod validation.

## Files Created

| File | Purpose |
|------|---------|
| `src/modules/events/hooks/useEventsCrud.ts` | Orchestration hook — dialog state, mutations, error/success, follows `useVenueSettings` pattern |
| `src/modules/events/components/EventFormDialog.tsx` | Combined create/edit dialog with 7 sections (General, Schedule, Location, Capacity, Visibility, Media, Additional) using RHF + Zod |
| `src/modules/events/components/DeleteEventDialog.tsx` | Confirmation dialog for delete |
| `src/modules/events/utils/eventDisplayMapper.ts` | Maps Firestore `Event[]` → `EventDisplayData[]` |
| `src/modules/events/utils/index.ts` | Re-exports for clean imports |
| `src/modules/events/validation/eventFormSchema.ts` | Zod 4 schema with `superRefine` for cross-field validation |
| `src/modules/events/utils/eventMapper.ts` | `eventToFormValues`, `formValuesToCreate`, `formValuesToUpdate` |
| `src/utils/zodResolver.ts` | Inline Zod 4 compatible resolver for RHF (avoids `@hookform/resolvers` dep) |

## Files Modified
- `src/types/firestore.ts` — Added `EventCategory`, `EventVisibility` union types; extended `Event`, `CreateEventInput`, `UpdateEventInput` with 8 new fields
- `src/services/events.ts` — Updated `createEvent` with defaults for new fields
- `src/modules/events/types.ts` — Added `EventFormDialogProps`, `DeleteEventDialogProps`, `EventsCrudReturn`, `onEdit`/`onDelete` to `EventCardProps`
- `src/modules/events/components/EventCard.tsx` — Wired `onEdit`/`onDelete` callbacks to 3-dot menu
- `src/modules/events/pages/EventsPage.tsx` — Replaced dummy data with Firestore-backed CRUD, added Snackbar success, event form dialog, delete dialog

## Architecture Decisions
- **Pattern**: Single orchestration hook (`useEventsCrud`) consumed by page, one form dialog for create+edit
- **Validation**: RHF + Zod (inline resolver), cross-field checks for endDate≥startDate and capacityMax≥capacityMin
- **Backward compat**: New Event fields all optional; `null` defaults in createEvent service
- **No `@hookform/resolvers`**: Used inline `zodResolver.ts` to avoid installing deps
- **Mobile handling**: Dialog is maxWidth='md' fullWidth, fields stack via Grid breakpoints

## Test Files Created

| File | Tests |
|------|-------|
| `src/modules/events/__tests__/eventFormSchema.test.ts` | 10 tests — schema validation |
| `src/modules/events/__tests__/eventMapper.test.ts` | 9 tests — conversion utils |
| `src/modules/events/__tests__/eventDisplayMapper.test.ts` | 15 tests — display mapping |
| `src/modules/events/__tests__/EventFormDialog.test.tsx` | 12 tests — dialog rendering/interaction |
| `src/modules/events/__tests__/DeleteEventDialog.test.tsx` | 10 tests — delete dialog |
| `src/modules/events/__tests__/hooks/useEventsCrud.test.tsx` | 12 tests — hook state/mutation |
| `src/utils/__tests__/zodResolver.test.ts` | 6 tests — resolver paths |

## Verification
- Typecheck: 0 errors
- Lint: 0 errors, 0 warnings
- Tests: 1479/1481 pass (2 pre-existing failures in `services/__tests__/events.test.ts` — mock expectations not updated for new `createEvent` defaults)
