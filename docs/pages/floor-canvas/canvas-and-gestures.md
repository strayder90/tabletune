# Floor canvas: Zoom, pan, touch and grid

> Build notes from the first version of the editor. Useful for the reasoning, but names and numbers can be out of
> date: check source. Current behaviour is in [Floor canvas](../floor-canvas.md).

### `useCanvasZoom`

| Property   | Value                                                                                                                                                                                 |
|------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Path**   | `src/modules/floorEditor/hooks/useCanvasZoom.ts                                                                                                                                       |
| **Params** | `stageRef: React.RefObject<Konva.Stage \| null>`, `panBoundsConfig?: PanBoundsConfig`, `containerSize?: {width: number; height: number}`, `roomWidth?: number`, `roomHeight?: number` |

**Purpose:** Provides pointer-anchored mouse wheel zoom and drag-to-pan for the Konva Stage. When `panBoundsConfig` and
`containerSize` are provided, the pan position is clamped so the room boundary stays visible.

**Returns:**

```typescript
type UseCanvasZoomReturn = {
    scale: number;
    position: CanvasPosition;
    handleWheel: (event: WheelEvent) => void;
    handleDragEnd: (event: DragEvent) => void;
    handleDragStart: () => void;
    isDragging: boolean;
    zoomIn: () => void;
    zoomOut: () => void;
    fitToScreen: () => void;
    setZoom: (newScale: number) => void;
    relativeZoom: number;
    /** Direct position update by delta (screen pixels). Position clamped to panBoundsConfig.
     *  Used by programmatic controls (zoom buttons). */
    updatePanBy: (deltaX: number, deltaY: number) => void;
    /** Shared mutable transform state — single source of truth during gestures.
     *  Touch handlers write directly to this ref (no React state batching). */
    transformRef: React.MutableRefObject<TransformState>;
    /** Sync transformRef to React state. Called on gesture boundaries (touch end, wheel end, drag end). */
    commitTransform: () => void;
};
```

**Zoom algorithm:**

```
1. Get pointer position relative to Stage
2. Calculate the point under the pointer in canvas coordinates:
     mousePointTo = (pointer - position) / scale
3. Determine zoom direction from deltaY (negative = zoom in, positive = zoom out)
4. Calculate new scale, clamped to [MIN_ZOOM, MAX_ZOOM]:
     zoom in:  newScale = Math.min(prevScale / ZOOM_FACTOR, MAX_ZOOM)
     zoom out: newScale = Math.max(prevScale * ZOOM_FACTOR, MIN_ZOOM)
5. Adjust position so the pointer stays on the same canvas point:
      newPosition = pointer - mousePointTo * newScale
```

**Auto-fit on initial load:**
When the hook first mounts and `containerSize`, `roomWidth`, and `roomHeight` become available, the room is
automatically centered and fitted to the viewport. The scale is calculated via `fitToScreen()` logic, called
automatically via `useEffect`:

```typescript
const fittedScale = Math.min(containerSize.width / roomWidth, containerSize.height / roomHeight) * 0.9;
```

The fitted scale is stored in `autoFitScaleRef` for relative zoom calculations. This auto-fit fires once via a
`hasAutoFittedRef` guard (prevents double-fire in StrictMode).

**`updatePanBy` — programmatic pan:**

```typescript
const updatePanBy = useCallback((deltaX: number, deltaY: number) => {
    setCanvasState((prev) => {
        const newPosition: CanvasPosition = {
            x: prev.position.x + deltaX,
            y: prev.position.y + deltaY,
        };

        if (panBoundsConfig && containerSize && containerSize.width > 0 && containerSize.height > 0) {
            const clamped = clampPanBounds({
                position: newPosition,
                scale: prev.scale,
                containerWidth: containerSize.width,
                containerHeight: containerSize.height,
                roomWidth: panBoundsConfig.roomWidth,
                roomHeight: panBoundsConfig.roomHeight,
                padding: panBoundsConfig.padding,
            });
            return {scale: prev.scale, position: clamped};
        }

        return {scale: prev.scale, position: newPosition};
    });
}, [panBoundsConfig, containerSize]);
```

Moves the viewport position by a delta in screen pixels. Unlike `fitToScreen` or `setZoom`, this is an **incremental**
operation — it adds to the existing position rather than computing an absolute value. Delta values are clamped to
`panBoundsConfig` boundaries when configured.

Used by:

- **Programmatic zoom buttons** — Zoom In/Out/Fit in toolbar

> **Note:** Touch gestures no longer use `updatePanBy`. Touch handlers in `FloorCanvas.tsx` write directly to
> `transformRef.current` and call `commitTransform()` on gesture end. This bypasses React state batching for 60fps
> gesture performance.

**Drag behavior:**

- Leverages Konva's built-in `draggable` on the Stage
- `onDragStart`/`onDragEnd` sync the position back to local state and toggle the grab cursor
- On `onDragEnd`, the position is clamped through `clampPanBounds` before being written to state
- **No inertia** — Konva's default drag inertia is disabled; map stops immediately when drag ends

---

### `useContainerSize`

| Property  | Value                                              |
|-----------|----------------------------------------------------|
| **Path**  | `src/modules/floorEditor/hooks/useContainerSize.ts |
| **Param** | None (no parameters — returns a callback ref)      |

**Purpose:** Tracks the pixel width and height of a container element using `ResizeObserver` via a callback ref pattern.

**Returns:** `ContainerSize & {ref: React.RefCallback<HTMLDivElement>}` —
`{width: number, height: number, ref: React.RefCallback<HTMLDivElement>}`

```typescript
export function useContainerSize(): ContainerSize & {ref: React.RefCallback<HTMLDivElement>} {
    const [size, setSize] = useState<ContainerSize>({width: 0, height: 0});
    const observerRef = useRef<ResizeObserver | null>(null);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            observerRef.current?.disconnect();
        };
    }, []);

    const ref = useCallback((element: HTMLDivElement | null) => {
        // Clean up old observer when element changes or unmounts
        if (observerRef.current) {
            observerRef.current.disconnect();
            observerRef.current = null;
        }

        // Set up new observer on the new element
        if (element) {
            const observer = new ResizeObserver((entries) => {
                const entry = entries[0];
                if (entry) {
                    const {width, height} = entry.contentRect;
                    setSize((prev) => {
                        // Avoid unnecessary re-renders when size hasn't changed
                        if (prev.width === width && prev.height === height) return prev;
                        return {width, height};
                    });
                }
            });
            observer.observe(element);
            observerRef.current = observer;
        }
    }, []);

    return {width: size.width, height: size.height, ref};
}
```

**Key behaviors:**

- No parameter required — hook provides its own callback ref via the return value
- Returns `{width, height, ref}` — the `ref` callback is attached to the container element via JSX `ref` attribute
- Uses `useRef` for the observer and `useEffect` for cleanup on unmount
- Uses `useCallback` for the ref function — stable reference, no re-renders from parent
- Equality check (`prev.width === width && prev.height === height`) avoids unnecessary re-renders when size hasn't
  changed
- Initial state is `{width: 0, height: 0}` — forces the Stage to wait for the first ResizeObserver callback before
  rendering

---

## Zoom & Pan Behavior

### Desktop

| Behavior                   | Implementation                                                                         |
|----------------------------|----------------------------------------------------------------------------------------|
| **Zoom trigger**           | Mouse wheel (`onWheel` on Stage)                                                       |
| **Zoom anchor**            | Pointer position — zoom stays centered under cursor                                    |
| **Direction**              | Scroll up = zoom in, scroll down = zoom out                                            |
| **Factor**                 | Exponential: `ZOOM_FACTOR = 0.9` per step                                              |
| **Zoom in**                | `newScale = Math.min(prevScale / 0.9, 2.0)`                                            |
| **Zoom out**               | `newScale = Math.max(prevScale * 0.9, 0.1)`                                            |
| **Clamp range**            | `[0.1 — 2.0]` (10% to 200%)                                                            |
| **Pan (left-drag)**        | Konva built-in `draggable` on Stage                                                    |
| **Pan (right/middle drag)** | Floor editor only: `useButtonPan`, written directly to `transformRef`                 |
| **Bounded pan**            | `clampPanBounds` on wheel zoom and drag end                                            |
| **Centering**              | When room fits viewport, position auto-centers                                         |
| **Cursor**                 | `grab` (idle) → `grabbing` (any drag active) → `default` (table drag/preview)          |
| **Inertia**                | None — Konva drag inertia disabled; map stops dead on release                          |

### Mobile (Touch)

| Behavior                               | Implementation                                                                                                                                                                                     |
|----------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Pan (one-finger)**                   | Native `touchstart`/`touchmove`/`touchend` on container. Delta applied directly to `transformRef.current.x/y` (bypasses React state for 60fps). `passive: false` to `preventDefault()`             |
| **Zoom + pan (two-finger pinch)**      | Simultaneous scale + translation. Midpoint delta applied as screen-space pan first, then cumulative scale anchored at midpoint. Both operations update every frame in a single gesture              |
| **Zoom in/out toggle (double-tap)**    | Timestamp comparison (<300ms) detects double-tap. Toggles between current zoom and auto-fit baseline. Finger-anchored at tap position. No programmatic animation — instant commit                   |
| **Gesture conflict prevention**        | `stage.draggable(false)` set on `touchstart`, restored to `true` on `touchend`. Prevents Konva built-in drag from fighting custom touch handlers                                                    |
| **Clamping**                           | No mid-gesture clamping. `clampAndCommit()` called only at gesture end (all fingers up). Keeps finger anchor stable during pinch                                                                    |
| **2→1 finger transition**              | When one finger lifts during pinch, remaining finger continues panning seamlessly. No interruption                                                                                                  |
| **Inertia**                            | None — no velocity tracking, no RAF deceleration, no momentum. Map stops dead on finger lift                                                                                                       |
| **Prevention**                         | `touch-action: none` on container CSS. `e.preventDefault()` on `touchmove` during active gestures                                                                                                  |
| **Event system**                       | Native DOM listeners attached/detached via `useEffect`. Gesture state stored in `useRef` (stable object, avoids re-attaching listeners)                                                            |

### Container-Level Constraints

The canvas container applies `touch-action: none` and `overflow: hidden` so browser-native scroll and zoom gestures
do not interfere with canvas interaction. Native DOM event listeners are attached to the container element in a
`useEffect` with cleanup.

```
Container Box
  touchAction: 'none'    ← CSS property, prevents browser from handling touch gestures
  overflow: 'hidden'     ← prevents scrollbar layout shifts
  ├── touchstart         ← passive: false, set stage.draggable(false), start pan/pinch/double-tap detection
  ├── touchmove          ← passive: false, apply pan delta or pinch-zoom-and-pan
  ├── touchend           ← clampAndCommit(), restore stage.draggable(true), handle 2→1 finger transition
  ├── mousedown          ← capture phase, right or middle button: start panning (floor editor)
  ├── (window) mousemove ← apply the pan delta
  ├── (window) mouseup   ← end panning
  └── (window) contextmenu ← preventDefault() over the canvas and right after a pan
```

---

### Bounded Panning

The canvas has **bounded panning** — the viewport cannot pan so far that the room area leaves the visible area. Two
mechanisms enforce this:

1. **`clampPanBounds`** — called after every wheel zoom (`handleWheel`) and every Stage drag end (`handleDragEnd`). It
   takes the current or new position, scale, container dimensions, and room parameters (`ROOM_WIDTH`, `ROOM_HEIGHT`,
   `ROOM_BOUNDARY_PADDING`), then clamps the position so the room stays within the padded viewport.

2. **Auto-centering** — when the room area is smaller than the viewport (e.g., at high zoom-out or on large screens),
   `clampPanBounds` centers the room within the viewport instead of clamping to edges:

```typescript
const clampedX = minX >= maxX
    ? (containerWidth - roomWidth * scale) / 2
    : Math.max(minX, Math.min(maxX, position.x));
```

**`panBoundsConfig`:**
A `PanBoundsConfig` object is derived once in `FloorEditorPage` (via `useMemo`) and passed down through `FloorCanvas`,
`TableLayer`, and `TableShape`:

| Property     | Source                       | Description                     |
|--------------|------------------------------|---------------------------------|
| `roomWidth`  | `ROOM_WIDTH` (1200)          | Room area width                 |
| `roomHeight` | `ROOM_HEIGHT` (800)          | Room area height                |
| `padding`    | `ROOM_BOUNDARY_PADDING` (50) | Min distance from viewport edge |

Both the `handleWheel` and `handleDragEnd` callbacks in `useCanvasZoom` clamp the position via `clampPanBounds` when a
`panBoundsConfig` is provided and `containerSize` is available.

---

## Touch & Gesture Interaction

**Page zoom.** Two fingers enlarge every page of the app, for people who need larger text, except a page with a `FloorCanvas`.
There the canvas takes every touch, so an enlarged page could fill the screen with floor and leave no way back. While it is
mounted, `lockPageZoom()` (`src/utils/pageZoom.ts`) returns the page to its normal size and keeps it there. Previews made
with `FloorDrawing` don't lock anything. On an iPhone or iPad the lock is always on, because Safari would otherwise zoom in on
every field with text below 16px; Safari ignores the lock for two fingers.

The canvas supports touch-based navigation via native DOM event listeners attached to the canvas container. These run
outside Konva's event system to avoid interference with Konva's pointer event handling.

Touch handlers **write directly to `transformRef.current`** (mutates in place) for 60fps gesture performance. React
state is only synced at gesture boundaries via `commitTransform()`.

### Gesture State Management

Gesture state is stored in a single `useRef` object (`gestureRef`) inside `FloorCanvas.tsx`:

```typescript
const gestureRef = useRef({
    isPanning: false,
    isPinching: false,
    lastTouchX: 0,
    lastTouchY: 0,
    initialPinchDistance: 0,
    initialPinchScale: 1,
    initialPinchX: 0,
    initialPinchY: 0,
    lastPinchMidX: 0,
    lastPinchMidY: 0,
    lastTapTime: 0,
    lastTapX: 0,
    lastTapY: 0,
});
```

This ref is never reassigned — only its properties mutate. Callbacks close over `gestureRef.current` (stable identity)
so DOM listeners never need re-attaching. Unlike the previous design, there are **no callback refs** — the handlers
mutate `transformRef.current` directly instead of calling prop callbacks.

### Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| **`stage.draggable(false)` on touchstart** | Prevents Konva built-in drag + custom touch handlers from fighting each other. Restored to `true` on touchend |
| **Cumulative pinch (initial state snapshot)** | Distance ratio computed against initial distance from touchstart — no per-frame error accumulation. Scale is stable, never drifts |
| **Midpoint delta as translation** | Before each zoom frame, the midpoint movement (Δ screen pixels) is applied as a screen-space translation. Gives 1:1 finger tracking |
| **No mid-gesture clamping** | `clampAndCommit()` runs only at gesture end. Clamping mid-gesture would shift the finger anchor and break zoom tracking |
| **No inertia** | Velocity tracking, RAF deceleration, and momentum removed entirely. Map stops dead on finger lift. User explicitly rejected inertia |
| **No programmatic animation** | Double-tap zoom and fit-to-screen commit instantly — no spring or easing animations |

### Gesture Details

**One-finger touch pan:**

```
touchstart (1 touch)
  → set isPanning = true, isPinching = false
  → store lastTouchX/Y
  → detect double-tap (timestamp check)

touchmove (1 touch)
  → e.preventDefault()
  → compute deltaX/Y from lastTouchX/Y
  → transformRef.current.x += deltaX; y += deltaY
  → applyTransform() — writes to Konva Stage directly
  → update lastTouchX/Y

touchend (0 touches)
  → clampAndCommit() — clamps position to bounds, syncs to React state
  → stageRef.current.draggable(true) — re-enable Konva drag
  → reset isPanning/isPinching
```

**Two-finger pinch (simultaneous zoom + pan):**

```
touchstart (2 touches)
  → set isPinching = true, isPanning = false
  → store initialPinchDistance, initialPinchScale/X/Y (cumulative baseline)
  → store lastPinchMidX/Y (for delta tracking)

touchmove (2 touches)
  → e.preventDefault()
  → calculate current midpoint (midX, midY) and finger distance
  → STEP 1 — PAN: apply midpoint delta as screen-space translation
      panX = midX - lastPinchMidX
      panY = midY - lastPinchMidY
      pannedX = transform.x + panX
      pannedY = transform.y + panY
  → STEP 2 — SCALE: compute cumulative ratio
      ratio = currentDistance / initialPinchDistance
      newScale = clamp(initialPinchScale * ratio, [MIN_ZOOM, MAX_ZOOM])
  → STEP 3 — ANCHOR: compute world point at midpoint using current post-pan transform
      worldX = (midX - pannedX) / currentScale
      worldY = (midY - pannedY) / currentScale
  → STEP 4 — APPLY: position so world point stays at screen midpoint at new scale
      transformRef.current = {x: midX - worldX * newScale, y: midY - worldY * newScale, scale: newScale}
  → applyTransform()
  → update lastPinchMidX/Y for next frame

touchend (2→1 transition)
  → isPinching = false, isPanning = true
  → store remaining finger position as lastTouchX/Y
  → remaining finger continues panning

touchend (0 touches)
  → clampAndCommit()
  → stageRef.current.draggable(true)
  → reset flags
```

> **Why this works:** Pan and zoom are not separate phases. Both midpoint delta (pan) and distance ratio (zoom) are
> computed from the same touch positions every frame. The midpoint delta ensures the map follows finger movement 1:1,
> while the cumulative ratio provides drift-free scale changes. No finger lift needed between pan and zoom.

**Double-tap zoom toggle:**

```
touchstart (1 touch, second within 300ms)
  → verify tap is on Stage background (elementFromPoint — misses tables)
  → compare current scale against autoFitScale × 1.3
  → if zoomed in → zoom out to auto-fit level
  → if not zoomed in → zoom in by DOUBLE_TAP_ZOOM_IN_FACTOR (1.8×)
  → finger-anchored at tap position: compute world point at tap, position at new scale
  → clampAndCommit() — instant, no animation
  → reset lastTapTime to 0 (prevents re-trigger)
```

### Right and Middle Button Pan

In the floor editor the left button selects, so `useButtonPan` moves the floor while the right or middle button is held.

- `mousedown` is caught in the capture phase and stopped, because Konva would read it as a click or an object drag. A pan
  can therefore start anywhere, including on a table, and never selects or moves anything.
- `mousemove` writes the delta to `transformRef` and the stage. React hears about it once, through `clampAndCommit()`, when
  the button is released.
- A move without the button held ends the pan: the button was released outside the window.
- The browser's context menu stays closed over the canvas, and for a moment after a pan that ended outside it.

### Event Cleanup

All native DOM listeners are attached in a single `useEffect` with proper cleanup:

```typescript
useEffect(() => {
    const container = localContainerRef.current;
    if (!container) return;

    container.addEventListener('touchstart', handleTouchStart, {passive: false});
    container.addEventListener('touchmove', handleTouchMove, {passive: false});
    container.addEventListener('touchend', handleTouchEnd);

    return () => {
        container.removeEventListener('touchstart', handleTouchStart);
        container.removeEventListener('touchmove', handleTouchMove);
        container.removeEventListener('touchend', handleTouchEnd);
    };
}, [handleTouchStart, handleTouchMove, handleTouchEnd]);
```

`useButtonPan` cleans up the same way. Its `mousemove` and `mouseup` listeners are on `window`, so a pan goes on and ends
properly when the mouse leaves the canvas.

---

## Grid Specification

| Parameter         | Value                       | Notes                                              |
|-------------------|-----------------------------|----------------------------------------------------|
| `GRID_SPACING`    | Dynamic (from `gridStep`)   | Dot spacing matches floor map's snap grid step; defaults to 20px; visual minimum 4px |
| `ROOM_WIDTH`      | `1200` px                   | Room area width                   |
| `ROOM_HEIGHT`     | `800` px                    | Room area height                  |
| **Total dots**    | Variable                    | `(roomWidth/gridStep + 1) × (roomHeight/gridStep + 1)` |
| `GRID_DOT_RADIUS` | `1.5` px                    | Small, subtle dots                |
| `GRID_DOT_COLOR`  | `rgba(255, 255, 255, 0.06)` | Near-invisible on dark background |

The grid is bounded to the room area `(0, 0)` to `(1200, 800)`. The grid origin is at the room's top-left corner
`(0, 0)`, unlike the previous implementation where the grid was centered on `(0, 0)` with ±2000px extent.

### Room Boundary

A dashed white `<Rect>` is rendered behind the dot grid (same Layer, lower z-order) to visually demarcate the room area:

| Parameter                  | Value                       | Notes                                      |
|----------------------------|-----------------------------|--------------------------------------------|
| `ROOM_BORDER_COLOR`        | `rgba(255, 255, 255, 0.15)` | Subtle dashed border                       |
| `ROOM_BORDER_DASH`         | `[10, 10]`                  | Dashed line pattern                        |
| `ROOM_BORDER_STROKE_WIDTH` | `2`                         | Border thickness                           |
| `ROOM_BOUNDARY_PADDING`    | `50` px                     | Min distance from viewport edge during pan |

The boundary rect spans from `(0, 0)` to `(1200, 800)` matching `ROOM_WIDTH` × `ROOM_HEIGHT`. Like the grid dots, it is
`listening={false}` (no pointer events).

---

## Performance Notes

### Single Shape Batching

The most critical performance decision: **all grid dots are drawn in a single `<Shape>` using imperative canvas API.**

**Why this matters:**

- Rendering hundreds of individual `<Circle>` components would create hundreds of React fibers, Konva nodes, and canvas
  draw calls
- A single `<Shape>` with `sceneFunc` issues **one** `beginPath()`, many `arc()` calls, and **one** `fill()` — all in
  native canvas, no React reconciliation
- The Shape's `listening={false}` skips all pointer event registration on grid dots

### UseCallback Stability

```typescript
const sceneFunc = useCallback(
    (context: Konva.Context): void => {
        drawGrid(context, roomWidth, roomHeight, gridStep);
    },
    [roomWidth, roomHeight, gridStep]
);
```

The dependency array ensures `sceneFunc` re-creates when room dimensions or grid step change. This prevents React from
re-creating the Konva Shape on every parent re-render while keeping the grid in sync with the floor map settings.

### Container Overflow

The container `<Box>` has `overflow: hidden` to prevent scrollbar layout shifts from triggering resize loops.

---
