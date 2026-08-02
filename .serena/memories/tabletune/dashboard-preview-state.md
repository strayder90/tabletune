# Dashboard — Current State (req 7 COMPLETE, Aug 2026)

## Request queue so far (all shipped + validated)
1. `/dashboard` real-data feature (full pipeline, COMPLETE)
2. Overview header tweak (COMPLETE)
3. Floor Preview fix (COMPLETE)
4. MAX_ZOOM follow-up import from gridUtils (COMPLETE)
5. Desktop 2-column compact layout (COMPLETE)
6. Alignment relayout: header same-row, Recent Activity with metrics, floor full-width below (COMPLETE)
7. Two tweaks: feed stretch + PREVIEW_MAX_HEIGHT 480 (COMPLETE)
8. Floor width = left column + bigger tables, PREVIEW_MAX_HEIGHT 480→600 (COMPLETE)
9. **req 7: vertical compensation mb:1 (COMPLETE)** — superseded by req 8.
10. **req 8: center floor map frame div (aria-label="Floor preview: ...") in Floor Preview card — COMPLETE** — root cause TWO-fold: (a) `mx:'auto'` margin-centering depended on parent Stack width/alignItems resolution, failed in user's browser; (b) dev service worker (vite.config devOptions.enabled:true + registerType:'prompt' + clientsClaim) served STALE bundle (pre-c9ea9b2 — tables top-left in full-width frame = exact symptom), so prior fixes invisible. Fix: (1) EventFloorPreview.tsx — frame wrapped in full-width flex wrapper `display:'flex', justifyContent:'center', alignSelf:'stretch', width:'100%', minWidth:0` (centers by construction; frame sx untouched; mx:'auto' redundant safeguard); (2) vite.config.ts — `devOptions.enabled:false` + dead keys removed (prod PWA unchanged); (3) src/main.tsx — dev-only SW unregister (`import.meta.env.DEV && 'serviceWorker' in navigator` → getRegistrations().forEach(unregister)) retires installed stale SW; (4) +1 test pinning wrapper via getRuleStyle on frame.parentElement; (5) docs dashboard.md. Reviewer APPROVE WITH CHANGES → all fixed. Tester PASS 8/8. Validator COMPLETE 5/5. Full suite 1782/127, lint clean, tsc clean, EventFloorPreview 100% lines.
- **USER ACTION NEEDED**: reload/reopen /dashboard tab once so main.tsx unregister retires stale dev SW and centered frame appears. Prod build sanity `npm run build` recommended (vite.config changed).

## All changes uncommitted — user decides push; never `git push`.

## Key settled facts
- `EventFloorPreview.tsx`: `PREVIEW_MAX_HEIGHT = 600` exported; `scale = min(MAX_ZOOM, containerSize.width/canvasWidth, PREVIEW_MAX_HEIGHT/canvasHeight)`; `boxHeight = canvasHeight×scale` (NEVER containerSize.height); `frameWidth = canvasWidth×scale`; frame Box `position:'relative', width:'100%', maxWidth:frameWidth, mx:'auto', mb:1, height:boxHeight, overflow:'hidden'`; ref ON PAPER (settled req 5, breaks feedback loop if moved); offsets `offsetX=((canvasWidth−contentWidth)/2−contentMinX)×scale`, `offsetY=(boxHeight−contentHeight×scale)/2−contentMinY×scale`; borders CSS longhands only; round tables center-anchored (shift −width/2), rects top-left.
- `MAX_ZOOM` from `@modules/floorEditor/utils/gridUtils` (sanctioned).
- Dashboard grid: `dashboard-active-grid` `{xs:'1fr', lg:'minmax(0,2fr) minmax(0,1fr)'}`, gap `{xs:3, lg:2}`, alignItems start; r1c1 metrics, r1c2 feed column (alignSelf stretch, Paper height 100%), r2c1 floor (`gridColumn:'1'`), r2c2 empty future slot (4th DOM child auto-lands there; explicit gridColumn:'2' optional). Below lg order: Overview header row (Stack col→row, space-between, alignItems flex-start; Overview block + LiveOperationsFeedHeader) → metrics → feed card → floor.
- `getMediaRuleStyle` test helper (Dashboard.test.tsx): descends CSSMediaRule min-width filters, base-rule fallback; happy-dom drops min() (use maxWidth), serializes grid-column:1 as '1'.
- Test runner: host `.vite-temp` + `node_modules/.cache` root-owned → run via `docker exec -w /usr/src/app react_app npx vitest run <path>`; `npm run lint` host OK; `typecheck:prod` via docker tsc.
- Pre-existing global coverage failure (~52-83% lines) from untouched files — OUT OF SCOPE.
- Baselines: dashboard suite 15 files / 150 tests (incl. EventFloorPreview 22, Dashboard 17). Full suite ~1781 (drift pre-existing).
- Docs: `docs/pages/dashboard.md` documents frame centering incl. `mb: 1` (lines ~190-195), grid 2-row layout, r2c2 future slot, MAX_ZOOM/PREVIEW_MAX_HEIGHT.

## Next possible requests (user-driven)
- req 8+ TBD. Legend-wrap LOW (over-correction ~10-16px on <~300px cards) tracked as accepted backlog item — hardening option: measure legend height or reserve slot.
