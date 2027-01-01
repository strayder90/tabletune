# PropertiesPanel

> Last verified: 2026-08-11

> **Phase 2.5 Priority 8** — Right-side properties panel with always-visible Floor Settings and context-sensitive Element Properties.
> Last updated: 2026-06-13

---

## Overview

The `PropertiesPanel` is a 280px fixed-width MUI Paper panel on the right side of the Floor Editor. It is **always visible** (unlike the previous version that was conditionally rendered). It contains two sections:

1. **Floor Settings** — always visible at the top, with width/height inputs, background hex color input, and preset color swatches
2. **Element Properties** — shown below a divider when a table is selected on the canvas

### Component Identification

| Property        | Value                                                          |
|-----------------|----------------------------------------------------------------|
| **Path**        | `src/modules/floorEditor/components/PropertiesPanel.tsx`       |
| **data-testid** | `properties-panel` (on the Paper)                              |
| **Styles**      | `src/modules/floorEditor/components/PropertiesPanel.styles.ts` |

---

## Props

| Prop              | Type                  | Default | Description                                           |
|-------------------|-----------------------|---------|-------------------------------------------------------|
| `tableId`         | `string \| undefined` | —       | Selected table ID (undefined when no table selected)  |
| `floorMapId`      | `string`              | —       | Current floor map ID for floor settings mutations     |
| `gridStep`        | `number`              | —       | Grid step for position snapping in element properties |
| `roomWidth`       | `number`              | —       | Current room width in pixels                          |
| `roomHeight`      | `number`              | —       | Current room height in pixels                         |
| `backgroundColor` | `string`              | —       | Current canvas background hex color                   |
| `onClose`         | `() => void`          | —       | Called to deselect table and close element properties |

---

## Section 1: Floor Settings

Always visible at the top of the panel. Controls global floor map properties.

### Width / Height

| Field  | Type                | Behavior                                                                        |
|--------|---------------------|---------------------------------------------------------------------------------|
| Width  | `TextField[number]` | Parse integer on blur, minimum 1, persists to `floor_maps/{mapId}.canvasWidth`  |
| Height | `TextField[number]` | Parse integer on blur, minimum 1, persists to `floor_maps/{mapId}.canvasHeight` |

**Save-on-blur pattern:**
```typescript
const handleWidthBlur = useCallback(() => {
    const raw = parseInt(localWidth, 10);
    const value = Number.isNaN(raw) ? roomWidth : Math.max(1, raw);
    setLocalWidth(String(value));

    if (value !== roomWidth) {
        updateFloorMap.mutate({mapId: floorMapId, data: {canvasWidth: value}});
    }
}, [localWidth, roomWidth, updateFloorMap, floorMapId]);
```

- Values are synced from props via `useEffect` when the floor map data changes
- Invalid input (NaN) resets to the previous valid value
- Mutation only fires when the value actually changes (prevents unnecessary writes)

### Background

| Field      | Type        | Behavior                                                                      |
|------------|-------------|-------------------------------------------------------------------------------|
| Background | `TextField` | Hex color input (`#333333` format), validates via `/^#[0-9a-fA-F]{6}$/` regex |

**Behavior:**
- On blur, validates the hex pattern. Invalid values reset to the previous valid color
- Persists to `floor_maps/{mapId}.backgroundColor`
- Maximum 7 characters (e.g. `#333333`)

### Preset Colors

A quick color palette displayed below the Background field in a 4×2 grid. Clicking a preset immediately sets the background color.

| #   | Hex       | Label           |
|-----|-----------|-----------------|
| 1   | `#333333` | Dark Gray       |
| 2   | `#1a1a1a` | Near Black      |
| 3   | `#2d2d2d` | Medium Dark     |
| 4   | `#3d3d3d` | Lighter Dark    |
| 5   | `#1e3a5f` | Deep Blue       |
| 6   | `#3d1e1e` | Deep Red        |
| 7   | `#1e3d1e` | Deep Green      |
| 8   | `#4a2d1e` | Warm Brown      |

**Behavior:**
- Each swatch is a 28×28px circle (`borderRadius: '50%'`)
- Selected color gets a gold (`#d4a853`) border
- Clicking a preset calls `updateFloorMap.mutate` immediately (no blur needed)
- Test ID format: `preset-color-{hex without #}` (e.g. `preset-color-333333`)

---

## Section 2: Element Properties

Shown below a `<Divider>` when a table is selected (`tableId` is truthy). Contains editable fields for the selected table's identity, transform, status, and a delete action.

### Loading / Error States

| State        | Rendering                                                |
|--------------|----------------------------------------------------------|
| **No table** | Only Floor Settings shown; nothing below the divider     |
| **Loading**  | `CircularProgress` spinner, centered in the element area |
| **Error**    | "Unable to load the tables" with Retry, or "This table no longer exists."               |

### Identity Section

| Field    | Type                | Behavior                                                |
|----------|---------------------|---------------------------------------------------------|
| Label    | `TextField`         | Save-on-blur via `useUpdateTable`                       |
| Capacity | `TextField[number]` | Clamped to [1, 20] on blur, NaN → 1, immediate mutation |
| Shape    | `Select`            | 4 options from `LIBRARY_TABLE_TEMPLATES`                |

**Shape change behavior:** When the shape selector changes, both `shape` and `width`/`height` are updated atomically from the template defaults:
```typescript
const template = LIBRARY_TABLE_TEMPLATES.find((t) => t.shape === newShape);
if (template) {
    updateTable.mutate({
        tableId,
        data: {
            shape: newShape,
            width: template.defaultWidth,
            height: template.defaultHeight,
        },
    });
}
```

### Transform Section

| Field | Type                | Behavior                                            |
|-------|---------------------|-----------------------------------------------------|
| X     | `TextField[number]` | Snapped to grid on blur via `snapToGrid`, NaN → 0   |
| Y     | `TextField[number]` | Same as X                                           |
| W     | `TextField[number]` | Minimum 1, snapped to grid, hidden for round tables |
| H     | `TextField[number]` | Same as W                                           |

**W/H visibility:** Width and Height fields are only rendered when `table.shape !== 'round'` (round table dimensions are derived from capacity).

### Status Section

| Field  | Type   | Behavior                                             |
|--------|--------|------------------------------------------------------|
| Status | `Chip` | Read-only. Color-coded from `getTableStatusColors()`. |

The status chip displays the status in title case ("Free", "Reserved", "Occupied") with the corresponding fill, text, and border colors from the table's status color mapping.

**Status color lookup** uses `getTableStatusColors(table.status)` (from `tableUtils`), which accepts `LegacyTableStatus` (`TableStatus | 'confirmed'`) for backward compatibility:
- `free` → gray (`#9E9E9E` stroke)
- `reserved` → blue (`#3b82f6` stroke)
- `occupied` → orange (`#FF9800` stroke)
- `confirmed` (legacy) → falls back to reserved colors

All statuses share opaque neutral fill `#424242` with `#F9F9F9` text for readability on dark theme. Status differentiation is via stroke color only.

### Actions Section

| Action       | Type            | Behavior                                               |
|--------------|-----------------|--------------------------------------------------------|
| Delete Table | `Button[error]` | Calls `deleteTable.mutate`, on success fires `onClose` |

The delete button is pushed to the bottom of the scroll area via `mt: 'auto'`. An error alert appears above the button when a delete operation fails.

---

## Data Flow — Floor Settings

```
User edits Floor Settings
  ├── Width/Height → parseInt → clamp min 1
  │   └── onBlur → useUpdateFloorMap.mutate({mapId, data: {canvasWidth/Height}})
  │       └── Firestore updated → cache invalidated → canvas re-renders with new room size
  │
  ├── Background hex → validate /^#[0-9a-fA-F]{6}$/
  │   └── onBlur → useUpdateFloorMap.mutate({mapId, data: {backgroundColor}})
  │       └── Firestore updated → GridLayer re-renders with new color
  │
  └── Preset color → immediate
      └── onClick → useUpdateFloorMap.mutate({mapId, data: {backgroundColor}})
```

## Data Flow — Element Properties

```
User edits Element Properties
  ├── Label → onBlur → useUpdateTable.mutate({tableId, data: {label}})
  ├── Capacity → onBlur → clamp [1,20] → useUpdateTable.mutate
  ├── Shape → onChange → useUpdateTable.mutate({shape, width, height})
  ├── X/Y → onBlur → snapToGrid → useUpdateTable.mutate
  ├── W/H → onBlur → snapToGrid → min 1 → useUpdateTable.mutate
  └── Delete → onClick → useDeleteTable.mutate → onClose
```

---

## Styling

| Property       | Value                                         |
|----------------|-----------------------------------------------|
| Width          | `280px` fixed                                 |
| Height         | `100%` (fills available space within flex container) |
| Background     | `background.paper` (MUI theme)                |
| Border         | `borderLeft: 1`, `borderColor: 'divider'`     |
| Content scroll | `overflowY: 'auto'` within the content area   |
| Delete button  | `mt: 'auto'` — pushed to bottom               |
| Preset colors  | `gridTemplateColumns: 'repeat(4, 1fr)'` (4×2) |
| Color swatches | `28×28px`, circle, gold border when selected  |

All styles are extracted to `PropertiesPanel.styles.ts`:
- `panelPaperSx`, `panelHeaderSx`, `panelContentSx`
- `sectionLabelSx`, `fieldRowSx`, `deleteButtonSx`
- `floorSettingsSectionSx`, `presetColorGridSx`, `colorSwatchSx`

---

## Types

```typescript
interface PropertiesPanelProps {
    tableId?: string;
    floorMapId: string;
    gridStep: number;
    roomWidth: number;
    roomHeight: number;
    backgroundColor: string;
    onClose: () => void;
}

interface PresetColor {
    hex: string;
    label: string;
}
```

---

## Dependencies

| Module                     | Role                                                                                                                      |
|----------------------------|---------------------------------------------------------------------------------------------------------------------------|
| `@mui/material`            | `Paper`, `Box`, `TextField`, `Typography`, `Button`, `Chip`, `Divider`, `MenuItem`, `Select`, `CircularProgress` |
| `@/hooks/tables.hooks`     | `useTable`, `useUpdateTable`, `useDeleteTable`                                                                            |
| `@/hooks/floorMaps.hooks`  | `useUpdateFloorMap`                                                                                                       |
| `@/types/firestore`        | `TableShape` type                                                                                                         |
| `../utils/tableUtils`      | `DEFAULT_STATUS_COLORS`, `LIBRARY_TABLE_TEMPLATES`                                                                        |
| `../utils/snapUtils`       | `snapToGrid`                                                                                                              |
| `../types`                 | `PropertiesPanelProps`                                                                                                    |
| `./PropertiesPanel.styles` | SX style objects                                                                                                          |

---

## Related Documentation

- [Floor Canvas](floor-canvas.md) — Main floor editor page documentation
- [FloorEditorTopBar](floor-editor-topbar.md) — Top toolbar
- [StatusBar](floor-editor-statusbar.md) — Bottom status bar
- [Architecture Spec](../architecture/floor-editor-spec.md) — Full functional specification
