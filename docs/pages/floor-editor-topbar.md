# FloorEditorTopBar

> Last verified: 2026-08-19

> **Phase 2.5 Priority 1** — Top toolbar for the Floor Editor with floor name input, grid toggle, preview mode toggle, zoom controls, and save state indicator.
> Last updated: 2026-08-19

---

## Overview

`FloorEditorTopBar` is the top toolbar of the Floor Editor, positioned above the canvas area. It provides all top-level controls for floor management, view actions, and save operations.

### Layout (left to right)

```
[Import] [Export] | [Undo] [Redo] |  Floor Name Input (centered)  | [Grid Toggle] [Preview] [Zoom Controls] [Save Indicator]
```

### Safe-Area Handling

Both the normal and preview layouts emit the same height/padding fallback pair (`sx` array): `height: 48` →
`height: calc(48px + env(safe-area-inset-top))` and `padding-top: 0` → `padding-top: env(safe-area-inset-top)`.
Border-box sizing keeps the 48px content row below the inset, so on notched phones the bar grows/pads by the inset
while the controls keep their 48px row; on desktop `env()` resolves to `0`, so the bar stays exactly 48px.

### Component Identification

| Property        | Value                                                        |
|-----------------|--------------------------------------------------------------|
| **Path**        | `src/modules/floorEditor/components/FloorEditorTopBar.tsx`   |
| **data-testid** | `floor-editor-topbar`                                        |
| **role**        | `toolbar`                                                    |

---

## Props

| Prop                | Type                               | Default | Description                                            |
|---------------------|------------------------------------|---------|--------------------------------------------------------|
| `floorMapId`        | `string \| undefined`              | —       | Current floor map ID (for disable states)              |
| `floorName`         | `string`                           | —       | Current floor map name displayed in the text field     |
| `isGridVisible`     | `boolean`                          | —       | Grid visibility state (determines GridOn/GridOff icon) |
| `isPreviewMode`     | `boolean`                          | —       | Whether preview mode is active                         |
| `zoomLevel`         | `number`                           | —       | Current absolute zoom scale (e.g. `1.0`)               |
| `zoomPercent`       | `number`                           | —       | Relative zoom percentage (0% = auto-fitted baseline)   |
| `saveState`         | `'saved' \| 'saving' \| 'unsaved'` | —       | Save state for the indicator                           |
| `onFloorNameChange` | `(name: string) => void`           | —       | Called when floor name changes on blur                 |
| `onGridToggle`      | `() => void`                       | —       | Toggles grid visibility                                |
| `onPreviewToggle`   | `() => void`                       | —       | Toggles preview mode                                   |
| `onZoomIn`          | `() => void`                       | —       | Zooms in by one step                                   |
| `onZoomOut`         | `() => void`                       | —       | Zooms out by one step                                  |
| `onFitToScreen`     | `() => void`                       | —       | Fits the room area to the visible viewport             |
| `onSave`            | `() => void`                       | —       | Triggers a save operation                              |

---

## Controls Reference

### Import / Export

| Element    | Icon               | Status      | Description                       |
|------------|--------------------|-------------|-----------------------------------|
| Import     | `UploadFileIcon`   | Placeholder | Disabled button — not yet wired   |
| Export     | `FileDownloadIcon` | Placeholder | Disabled button — not yet wired   |

Both buttons are rendered as `<IconButton disabled>` — they are visual placeholders for future import/export functionality.

### Undo / Redo

| Element | Icon        | Status      | Description                     |
|---------|-------------|-------------|---------------------------------|
| Undo    | `UndoIcon`  | Placeholder | Disabled button — not yet wired |
| Redo    | `RedoIcon`  | Placeholder | Disabled button — not yet wired |

Both buttons are rendered as `<IconButton disabled>` — the undo/redo stack is not yet implemented.

### Floor Name Input

| Property           | Setting                              |
|--------------------|--------------------------------------|
| Component          | `TextField` (variant `standard`)     |
| Max length         | 100 characters                       |
| Save trigger       | On blur (`onBlur`)                   |
| Validation         | Must be non-empty (trims on blur)    |

**Behavior:**
- The input syncs its local state from the `floorName` prop when it changes
- On blur, the input trims whitespace and calls `onFloorNameChange(trimmed)` only if the value differs from the current `floorName`
- If the trimmed value is empty, the input resets to the previous `floorName` (no save is triggered)

**Data flow:**
```
User types → setLocalName (local state)
User blurs input → handleNameBlur → trim()
  ├── trimmed !== floorName → onFloorNameChange(trimmed)
  │     └── FloorEditorPage → useUpdateFloorMap.mutate({mapId, data: {name}})
  └── trimmed is empty → reset to previous floorName
```

### Grid Toggle Button

| Property     | Setting                               |
|--------------|---------------------------------------|
| Icon         | `GridOnIcon` / `GridOffIcon` (toggle) |
| `aria-label` | `"Toggle grid"`                       |

**Behavior:** Toggles `isGridVisible` state. When off, `GridIconOff` is shown; when on, `GridOnIcon` is shown. The canvas `GridLayer` hides the dot grid when `showGrid=false` (returns a solid background rect instead).

### Preview Mode Button

| Property     | Setting            |
|--------------|--------------------|
| Icon         | `VisibilityIcon`   |
| `aria-label` | `"Toggle preview"` |

**Behavior:** Toggles `isPreviewMode` state. In preview mode:

1. The toolbar switches to a minimal layout — only the floor name (centered text) and an exit button (`VisibilityOffIcon`, "Exit preview mode") are shown
2. The canvas Stage is set to `draggable={false}`
3. All editor controls (sidebars, selection rings, drag handles) are hidden
4. Pressing `Escape` exits preview mode

See [preview mode in floor-canvas.md](floor-canvas.md#preview-mode) for full details.

### Zoom Controls

| Element        | Icon            | `aria-label`      | Description                                |
|----------------|-----------------|-------------------|--------------------------------------------|
| Zoom Out (−)   | `ZoomOutIcon`   | `"Zoom out"`      | Decreases zoom by one step                 |
| Zoom Level (%) | `Typography`    | —                 | Displays `zoomPercent`% (relative to auto-fitted baseline) |
| Zoom In (+)    | `ZoomInIcon`    | `"Zoom in"`       | Increases zoom by one step                 |
| Fit to Screen  | `FitScreenIcon` | `"Fit to screen"` | Fits the room area to the visible viewport |

The zoom percentage display updates in real-time as the user zooms via mouse wheel or the +/- buttons. Displays `0%` at auto-fitted baseline, positive when zoomed in, negative when zoomed out. Minimum width of 40px ensures consistent layout across zoom levels.

**Status:** Button UI is fully implemented. The underlying zoom functions (`zoomIn`, `zoomOut`, `fitToScreen`) are exposed by `useCanvasZoom` and wired through to `FloorEditorPage`.

### Save State Indicator

The toolbar displays All changes saved, Unsaved changes or Saving... according to the draft state.
Save is enabled when the editor has pending changes. Discard appears for a dirty draft and is disabled
while saving or after a partial save. Done prompts before leaving with unsaved changes.

-------------|----------------------------|-------------|-----------|
| `saved`     | `CheckCircleIcon`          | `Saved`     | Success   |
| `saving`    | `CircularProgress` (16px)  | `Saving...` | —         |
| `unsaved`   | `SaveIcon`                 | `Save`      | Action   |

The indicator is positioned at the far right of the toolbar with a minimum width of 90px to prevent layout shift when the state changes.

---

## Preview Mode Layout

When `isPreviewMode` is `true`, the toolbar renders a simplified layout:

```tsx
<Box height={48} bgcolor="background.paper" borderBottom={1}>
    {/* Centered floor name */}
    <Typography variant="body1" sx={{flex: 1, textAlign: 'center'}}>
        {floorName}
    </Typography>

    {/* Exit preview button */}
    <IconButton onClick={onPreviewToggle} aria-label="Exit preview mode">
        <VisibilityOffIcon />
    </IconButton>
</Box>
```

All other toolbar controls (Import, Export, Undo, Redo, Grid Toggle, Zoom Controls, Save indicator) are hidden during preview mode.

---

## Dependencies

| Module                | Role                                                                        |
|-----------------------|-----------------------------------------------------------------------------|
| `@mui/material`       | `Box`, `IconButton`, `TextField`, `Typography`, `Stack`, `CircularProgress` |
| `@mui/icons-material` | All icon components                                                         |
| `../types`            | `FloorEditorTopBarProps`, `SaveState` type                                  |

---

## Related Documentation

- [Floor Canvas](floor-canvas.md) — Main floor editor page documentation
- [StatusBar](floor-editor-statusbar.md) — Bottom status bar
- [PropertiesPanel](floor-editor-properties-panel.md) — Right side properties panel
- [Architecture Spec](../architecture/floor-editor-spec.md) — Full functional specification
