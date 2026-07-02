# Event Management — Status Cleanup, Compact Form, Glow Polish

## Changes

### Removed "Planning" status (everywhere)
- `EventStatus` type: removed `'planning'` — now `'draft'|'confirmed'|'completed'|'cancelled'`
- `EventDisplayStatus` type: same
- `eventFormSchema`: removed `planning` from enum
- `eventDisplayMapper`: removed planning → planning mapping
- `eventsData.ts`: removed planning labels/colors/backgrounds
- `EventFormDialog` dropdown: no "Planning" option
- All tests updated: `status: 'planning'` → `status: 'draft'`

Rationale: events start as Draft → get floor map → become Confirmed. No Planning step needed.

### Draft color = orange (#F59E0B)
- Draft now uses same orange as Planning did (`#F59E0B` / `rgba(245, 158, 11, 0.12)`)

### Better confirmed card glow
- Confirmed events: layered box-shadow (`0 1px 2px primary10, 0 8px 24px primary12, 0 0 0 1px primary08`)
- Subtle gradient background (`linear-gradient(135deg, surface, primary06)`)
- Semi-transparent border (`primary55` instead of full opacity)
- Hover intensifies glow (`0 12px 32px primary18`)
- Pulsing left border accent (4px gradient `::before` pseudo-element)

### Compact EventFormDialog
- Removed all section sub-headers (General Information, Schedule, Capacity, Additional Settings, Floor Plan)
- Wrapped fields in `<Stack spacing={1.5}>` instead of separate Grid containers with margins
- `DialogContent` padding: `px: 3, py: 1` (was much larger)
- Cover image upload zone: `minHeight: 60, p: 1.5` (was `minHeight: 100, p: 2.5`)
- Max preview height: 80px (was 160px)
- `DialogActions`: `px: 3, pb: 2, pt: 1.5` (compact)
- `justifyContent: {xs: 'stretch', sm: 'flex-end'}` on actions for mobile fit

### Added Cancel button
- EventFormDialog now shows: **Cancel | Reset (warning) | Save/Create**
- All 3 buttons `size='small' fullWidth` on mobile, `size='small'` auto-width on desktop
- Cancel calls `onClose()`

### Fixed admin/staff Reset button
- `CreateStaffDialog.tsx`: Reset button `color='inherit'` → `color='warning'` (orange, consistent with other forms)

## Files Modified
- `src/types/firestore.ts`
- `src/modules/events/types.ts`
- `src/modules/events/validation/eventFormSchema.ts`
- `src/modules/events/utils/eventDisplayMapper.ts`
- `src/modules/events/utils/eventsData.ts`
- `src/modules/events/components/EventFormDialog.tsx` (major restructure)
- `src/modules/events/components/EventCard.tsx`
- `src/modules/staff/components/CreateStaffDialog.tsx`
- `src/modules/events/__tests__/eventsData.test.ts`
- `src/modules/events/__tests__/eventDisplayMapper.test.ts`
- `src/modules/events/__tests__/EventCard.test.tsx`
- `src/modules/events/__tests__/EventFormDialog.test.tsx`

## Verification
- 152/152 tests pass (events + services + staff)
- Zero TypeScript errors
- Zero ESLint errors
