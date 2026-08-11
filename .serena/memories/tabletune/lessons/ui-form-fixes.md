# UI Fixes — Mobile form date, floor map dropdown, floor form reset/colorpicker, staff create text

## Changes

### 1. EventFormDialog — mobile date font size
- Date/Time inputs: `fontSize: {xs: '0.8rem', sm: '0.875rem'}` on input element
- Prevents date text cut off by native picker icon on narrow mobile screens

### 2. EventFormDialog — floor map + status dropdown under bottom nav
- Added `slotProps.select.MenuProps` to both Select fields:
  - `disablePortal: true` — keeps popup inside dialog DOM
  - `anchorOrigin: {vertical: 'top'}` / `transformOrigin: {vertical: 'bottom'}` — opens upward
- Prevents dropdown from rendering behind mobile bottom nav bar

### 3. CreateFloorMapDialog — Reset button
- Added Reset button (warning orange) between Cancel and Submit
- `handleReset()`: resets to defaults in create mode, restores floorMap values in edit mode

### 4. CreateFloorMapDialog — button text
- "Create Floor Map" → **"Create"** (create mode)
- "Save Changes" → **"Save"** (edit mode)

### 5. CreateFloorMapDialog — color picker
- Hidden `<input type="color">` triggered by clicking the color swatch
- Swatch shows `ColorizeIcon` overlay + `cursor: pointer`
- onChange updates the TextField value with chosen color
- `colorInputRef: useRef<HTMLInputElement>` for programmatic click

### 6. CreateStaffDialog — button text
- "Submit" → **"Create"** (create mode)

## Files modified
- `src/modules/events/components/EventFormDialog.tsx` — date font size, Select MenuProps
- `src/modules/floors/components/CreateFloorMapDialog.tsx` — Reset button, Create/Save text, color picker
- `src/modules/staff/components/CreateStaffDialog.tsx` — Submit → Create text
- `src/modules/floors/components/__tests__/CreateFloorMapDialog.test.tsx` — button text + Reset tests
- `src/modules/staff/__tests__/CreateStaffDialog.test.tsx` — /submit/i → /create/i

## Verification
- 228/228 tests pass (3 suites)
- Zero TypeScript errors
- Zero ESLint errors
