# StatusBar

> Last verified: 2026-08-11

> **Phase 2.5 Priority 9** — Bottom status bar showing cursor position and zoom level.
> Last updated: 2026-06-14

---

## Overview

`StatusBar` is a compact bottom bar (28px height) that displays the current mouse cursor position in canvas coordinates and the current zoom level. Content is right-aligned, matching the functional specification.

### Display Format

```
                                                              x: 345  y: 658  |  Zoom: 0%
```

### Component Identification

| Property        | Value                                                   |
|-----------------|---------------------------------------------------------|
| **Path**        | `src/modules/floorEditor/components/StatusBar.tsx`      |
| **data-testid** | `floor-editor-statusbar`                                |
| **role**        | `status`                                                |
| **aria-live**   | `polite`                                                |

---

## Props

| Prop             | Type                     | Default | Description                                          |
|------------------|--------------------------|---------|------------------------------------------------------|
| `cursorPosition` | `CursorPosition \| null` | —       | Current cursor position in canvas coordinates (x, y) |
| `zoomPercent`    | `number`                 | —       | Relative zoom percentage (0% = auto-fitted baseline) |

**`CursorPosition` type:**
```typescript
interface CursorPosition {
    x: number;
    y: number;
}
```

---

## Cursor Position Calculation

The cursor position is computed in `FloorCanvas.handleStageMouseMove` by converting screen-space pointer coordinates to canvas-space coordinates:

```typescript
const pointer = stageRef.current.getPointerPosition();
const canvasX = (pointer.x - position.x) / scale;
const canvasY = (pointer.y - position.y) / scale;
onMouseMove({x: Math.round(canvasX), y: Math.round(canvasY)});
```

**Formula:**
- `canvasX = (screenPointerX - panOffsetX) / zoomScale`
- `canvasY = (screenPointerY - panOffsetY) / zoomScale`

This accounts for the current pan offset (`position.x`, `position.y`) and zoom level (`scale`) to show the true room-space coordinates.

Values are rounded to integers for clean display.

**Data flow:**
```
User moves mouse over Stage
  └→ Stage.onMouseMove → FloorCanvas.handleStageMouseMove
       └→ onMouseMove({x: canvasX, y: canvasY})
            └→ FloorEditorPage.handleCanvasMouseMove
                 └→ setCursorPosition(pos)
                      └→ StatusBar receives cursorPosition prop
```

---

## Zoom Display

The zoom level is displayed as a **relative percentage** based on the auto-fitted baseline. The `relativeZoom` value is computed as `((currentScale / fittedScale) - 1) * 100` in `useCanvasZoom`.

- When the canvas is auto-fitted (whole room visible, centered), the display shows `Zoom: 0%`
- When zoomed in 2× from the fitted baseline, the display shows `Zoom: 100%`
- When zoomed out to 0.5× from the fitted baseline, the display shows `Zoom: -50%`

The `autoFitScaleRef` tracks the fitted scale so relative zoom is always computed against the current auto-fit baseline, even after calling `fitToScreen()`.

---

## Behavior

| State                  | Display                                                   |
|------------------------|-----------------------------------------------------------|
| Cursor over canvas     | `x: 345  y: 658  \|  Zoom: 0%`                            |
| Cursor outside canvas  | `Zoom: 0%` (no x, y values shown)                         |
| Initial mount          | `Zoom: 0%` (auto-fitted to viewport)                      |

When `cursorPosition` is `null` (no mouse movement tracked yet), only the zoom percentage is shown.

---

## Layout

| Property   | Setting                                      |
|------------|----------------------------------------------|
| Height     | `28px`                                       |
| Background | `background.default` (MUI theme)             |
| Border     | `borderTop: 1`, `borderColor: 'divider'`     |
| Alignment  | `justifyContent: 'flex-end'` (right-aligned) |
| Padding    | `px: 2` (16px horizontal padding)            |

---

## Dependencies

| Module            | Role                                  |
|-------------------|---------------------------------------|
| `@mui/material`   | `Box`, `Typography`                   |
| `../types`        | `StatusBarProps`, `CursorPosition`    |

---

## Related Documentation

- [Floor Canvas](floor-canvas.md) — Main floor editor page documentation
- [FloorEditorTopBar](floor-editor-topbar.md) — Top toolbar
- [PropertiesPanel](floor-editor-properties-panel.md) — Right side properties panel
- [Architecture Spec](../architecture/floor-editor-spec.md) — Full functional specification
