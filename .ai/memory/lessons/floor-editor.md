# Lessons: Floor editor

> Konva, canvas, table shapes, floor maps. Search this file by keyword; don't read it whole. Index: `.ai/memory/lessons-learned.md`.

### 2026-06-11 — react-konva version must match React major version

| Field          | Value                                                                                                                                                                                                                                                                                                                                                                                                                                       |
|----------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | dependencies                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Issue**      | Installed `react-konva@^18.2.16` and `konva@^9.3.22`, but the project uses React 19. The v18 line of react-konva internally references `React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED` (specifically `ReactCurrentOwner`), which was renamed in React 19 to `__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE`. This caused a runtime crash: `Cannot read properties of undefined (reading 'ReactCurrentOwner')`. |
| **Fix**        | Upgraded to `react-konva@^19.2.4` and `konva@^10.3.0`. The v19 line of react-konva is compatible with React 19. No API surface changes needed.                                                                                                                                                                                                                                                                                              |
| **Prevention** | Before installing any package, check its peer dependency requirements against the project's React version. Rule: `react-konva` + `konva` versions must match the React major version: `react 18 → react-konva 18.x` and `react 19 → react-konva 19.x`.                                                                                                                                                                                      |
| **Files**      | `package.json`                                                                                                                                                                                                                                                                                                                                                                                                                              |

### 9. Konva `<Text>` vertical centering

**Problem:** Setting `y` and `height` to center a text bounding box does not center the text glyphs visually — Konva
`<Text>` renders text at the top of the bounding box by default.

**Fix:** Always add `verticalAlign='middle'` when vertically centering text within a bounding box in Konva:

```tsx
<Text
    y={centerY - 10}
    height={20}
    verticalAlign='middle'
    ...
/>
```

**Why:** Without `verticalAlign='middle'`, the text baseline sits at the top of the bounding box, making it appear ~10px
too high relative to the shape center.

### 2026-07-02 — Konva Stage ref type in FloorCanvas tests

| Field          | Value                                                                                                                                                                                                                                                                         |
|----------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Category**   | typescript                                                                                                                                                                                                                                                                    |
| **Issue**      | `createStageRef()` returned `{ current: { draggable: vi.fn(), ... } }` which doesn't match `React.RefObject<Konva.Stage \| null>`. TypeScript rejected: `Type is missing 239+ properties from type Stage`.                                                                    |
| **Fix**        | Added return type annotation `React.RefObject<Konva.Stage \| null>` + `as unknown as Konva.Stage` cast on the `current` property. Added `import type Konva from 'konva'` for the type reference.                                                                              |
| **Prevention** | When mocking Konva refs in tests, always add the `Konva.Stage` type assertion. Pattern: `function createStageRef(): React.RefObject<Konva.Stage \| null> { return { current: { ... } as unknown as Konva.Stage }; }`. Import `import type Konva from 'konva'` at top of file. |
| **Files**      | `src/modules/floorEditor/__tests__/components/FloorCanvas.test.tsx`                                                                                                                                                                                                           |

### 2026-09-01 — delete-guard patterns + documentation epistemology

- **Cross-module `deleteError`/`closeDelete` names appear in events/permissions/floorEditor too (2026-09-01):** scope blast-radius by module, not by symbol name.

---

### 2026-11-21 — Analytics & Reports pipeline (reviewer/auditor/validator/designer)

- **Stage every new source/test file imported by staged code (2026-11-21):** a green local build proves nothing about an index-only commit that omits untracked files — verify `git status` for new imports before calling the commit complete.

### 2026-11-29 — Tables/headers UI change reviewer/validator lessons

- **Header-level canvas controls can be inert until the canvas ref/container is measured (2026-11-29):** parity with a reference page does not prove the control exists or works in every state.

### 2026-11-29 — Final highlight/mobile-search reviewer/validator lessons

- [architecture] A global selection visual belongs in the shared renderer (`TableShape`); verify all four consumers pass `selectedTableId` so no page duplicates the effect or accidentally bumps the status border by +1px.
- [testing] For a Konva selection effect, tween ONLY the overlay node and assert the static ring has no opacity prop — otherwise a ref/geometry tweak can silently reintroduce ring pulsing.
