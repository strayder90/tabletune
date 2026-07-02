# Event Management Enhancement

## Changes Made
- **Firestore types** (`src/types/firestore.ts`): `EventStatus` changed from `'draft'|'published'|'active'|'completed'|'cancelled'` to `'draft'|'planning'|'confirmed'|'completed'|'cancelled'`. `EventCategory` removed (was union enum). `Event.category` changed from `EventCategory` to free-text `string`. `CreateEventInput`/`UpdateEventInput` now include `status` and `category`.

- **Services** (`src/services/events.ts`): `createEvent` defaults `status` to `'draft'` and `category` to `''`.

- **Validation** (`src/modules/events/validation/eventFormSchema.ts`): Added `status` enum field (default `'draft'`) and `category` optional string field.

- **Event Mapper** (`src/modules/events/utils/eventMapper.ts`): `eventToFormValues`, `formValuesToCreate`, `formValuesToUpdate` all include `status` and `category` mapping.

- **Display Mapper** (`src/modules/events/utils/eventDisplayMapper.ts`): Removed `EVENT_CATEGORY_DISPLAY_MAP`. Status mapping is now 1:1 (no remapping). Field renamed from `category` to `categoryLabel` (free text).

- **Types** (`src/modules/events/types.ts`): `EventDisplayStatus` now includes `'draft'`. `EventDisplayData.category` → `categoryLabel: string`. Removed `categoryDisplayLabels` export.

- **EventFormDialog**: Date/Time fields side-by-side on mobile (`xs={6}`). Min/Max Capacity fields side-by-side on mobile (`xs={6}`). Removed custom calendar/clock icon indicators. Added **Event Status** dropdown (Draft/Planning/Confirmed/Completed/Cancelled). Added **Category** text input. Removed `categoryDisplayLabels` import.

- **EventCard**: Category pill now shows free-text `categoryLabel`. Category pill hidden when empty. Confirmed events get premium treatment: primary-colored left border accent (`::before` pseudo-element, 4px gradient), subtle box-shadow glow, elevated hover effect. Removed `categoryDisplayLabels` import. Removed `EventDisplayCategory` type dependency.

- **EventsPage**: Event list changed from single column (`flex-direction: column`) to responsive CSS grid: 1 col mobile (`xs`), 2 col tablet (`sm`), 4 col desktop (`md`).

## Key Type Changes
```
EventStatus    → 'draft' | 'planning' | 'confirmed' | 'completed' | 'cancelled'
Event.category → string (free text, not union)
EventDisplayData.categoryLabel → string (display text)
EventDisplayStatus includes 'draft'
```

## Files Modified (12)
- `src/types/firestore.ts`
- `src/services/events.ts`
- `src/services/__tests__/events.test.ts`
- `src/modules/events/validation/eventFormSchema.ts`
- `src/modules/events/utils/eventMapper.ts`
- `src/modules/events/utils/eventDisplayMapper.ts`
- `src/modules/events/utils/eventsData.ts`
- `src/modules/events/utils/index.ts`
- `src/modules/events/types.ts`
- `src/modules/events/components/EventFormDialog.tsx`
- `src/modules/events/components/EventCard.tsx`
- `src/modules/events/pages/EventsPage.tsx`

## Test Files Updated (7)
- `src/modules/events/__tests__/eventFormSchema.test.ts`
- `src/modules/events/__tests__/eventMapper.test.ts`
- `src/modules/events/__tests__/eventDisplayMapper.test.ts`
- `src/modules/events/__tests__/eventsData.test.ts`
- `src/modules/events/__tests__/EventFormDialog.test.tsx`
- `src/modules/events/__tests__/EventCard.test.tsx`
- `src/modules/events/__tests__/hooks/useEventsCrud.test.tsx`

## Verification
- 138/138 tests pass (13 files)
- Zero TypeScript errors (`tsc --noEmit` pass)
- Zero ESLint errors (`--max-warnings 0` pass)
