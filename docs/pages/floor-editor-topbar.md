# FloorEditorTopBar

---

## Overview

`FloorEditorTopBar` is the top toolbar of the Floor Editor, positioned above the canvas area. It provides all top-level controls for floor management, view actions, and save operations.

### Layout (left to right)

```
[Map name] [Save status] [Preview] [Save] [Done] [Floor menu]
[Library] [Undo] [Redo] | [Discard] | [Select] [Pan] [Toggle grid]  …  [2 Floors • Floor 1 / Floor 2] | [Zoom] [Fit] [Properties]
```

Only [two-floor maps](floor-canvas.md) show the level selector. Preview hides the canvas tools row.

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
| `levels` | `FloorLevelSwitchProps` | omitted | Current level and selection callback for a two-floor map |
| `floorName`         | `string`                           | —       | Current floor map name displayed in the text field     |
| `isGridVisible`     | `boolean`                          | —       | Grid visibility state (determines GridOn/GridOff icon) |
| `isPreviewMode`     | `boolean`                          | —       | Whether preview mode is active                         |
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

The **Floor menu** (⋯, `FloorFileMenu`) shows each entry as a card with an icon and a short hint. One card is highlighted at a
time, following the pointer or the arrow keys. It holds:

| Entry             | Result                                                | Available                                             |
| ----------------- | ----------------------------------------------------- | ----------------------------------------------------- |
| Import floor plan | A new, inactive floor map from a TableTune JSON file  | Without unsaved changes, with floor and table CREATE  |
| Export floor plan | TableTune JSON that can be imported again             | Without unsaved changes                               |
| Export as image   | PNG of the floor on screen                            | Always, once tables have loaded                       |
| Export as PDF     | A4 PDF with a page for every floor                    | Always, once tables have loaded                       |

See `floor-canvas.md` for what each file contains.

### Undo / Redo

Undo and Redo step through the unsaved draft and are disabled when there is nothing to step to. On two-floor maps
they open the floor where the affected change was made.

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

The compact toolbar displays No unsaved changes, Unsaved changes or Saving... in an outlined status chip.
The saved state uses a green cloud icon on a neutral chip.
Preview, Discard, Save and Done use compact controls. Done includes a check icon. The canvas toolbar provides sidebar toggles with pressed states
and tooltips, and the properties toggle shows or hides the inspector.
Save is enabled when the editor has pending changes. Discard sits beside Undo and Redo and is disabled
while saving. Done opens the Unsaved changes dialog when the draft is dirty.
See [editor sidebars and navigation](floor-canvas.md#editor-sidebars-and-navigation) for the leave options.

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
