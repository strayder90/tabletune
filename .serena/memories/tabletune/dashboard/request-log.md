# Dashboard — Request Log (compressed history)

Current state + conventions: `tabletune/dashboard/state` (mem:tabletune/dashboard/state). Full req history below — consult for "why", not "what".

1. `/dashboard` real-data feature — COMPLETE
2. Overview header tweak — COMPLETE
3. Floor Preview fix — COMPLETE
4. MAX_ZOOM import from gridUtils — COMPLETE
5. Desktop 2-column compact layout — COMPLETE
6. Alignment relayout (header same-row, recent w/ metrics, floor full-width) — COMPLETE
7. Feed stretch + PREVIEW_MAX_HEIGHT 480 — COMPLETE (superseded)
8. Floor width = left col + bigger tables, PREVIEW_MAX_HEIGHT 480→600 — COMPLETE
9. req 7 vertical compensation mb:1 — COMPLETE (superseded)
10. req 8: center floor map frame — COMPLETE. Root cause TWO-fold: mx:'auto' margin-centering failed in user browser + dev SW served stale bundle (vite devOptions.enabled:true). Fix: flex wrapper center-by-construction + vite devOptions.enabled:false + main.tsx dev-only SW unregister. USER confirmed ("good, finally")
11. req 9: "Open Floor Map" button in Floor Preview header — COMPLETE. VenuesHeader verbatim gradient; nav via handleOpenEventFloor; frame mb recalibrated 1→3.5 (28px). Notes: gradient now 10 copies repo-wide (token backlog); useDashboardActions lacks dedicated unit test
12. req 10: LIVE STATUS card — COMPLETE. computeLiveStatusRows; rows Current Event/Reservations/Tables Occupied/VIP Remaining/Walk-ins/Waiting; zero denom → '—'; Dashboard subscribes reservations directly (same key → dedupe). DASHBOARD_POLL_INTERVAL_MS 30_000
13. req 11: LIVE data polling — COMPLETE. Optional refetchInterval on 3 shared hooks (backward-compat); useEventFloorMap NOT polled; flakiness fix: flush initial fetch before advancing fake timers
14. req 12: LIVE STATUS row semantics (user-defined) — COMPLETE. Reservations = checked_in/ALL; Tables Occupied = strict 'occupied'. Intentional divergence: live card instantaneous vs metrics aggregate. Deviations documented (denominator all statuses; arrived excluded; arrived+checked_in both → occupied)
15. req 13: reservation form Occupied→checked_in — COMPLETE. ReservationFormDialog LIFECYCLE_STATUS map; create path untouched; 7 act() warnings debt
16. req 14: Tables Occupied "0/16"→"0/15" — COMPLETE. Root cause: 16th table off-canvas. getOnFloorMapTables (AABB, floorEditor/utils/tableUtils.ts — relocated to kill tables→dashboard import). EventAllTablesPage stats on-floor, LIST all (intentional)
17. req 15 restyle: Recent Activity redesign — COMPLETE. ActivityRow, buildActivityFeed, classifyActivity, 5-min Δ heuristic, guest names, PAGE_SIZE was 10→8, walk-in chip removed (isWalkIn field kept). Table Changed DEFERRED Phase 5
18. req 15 adjustments — COMPLETE. PAGE_SIZE 8 (reviewer caught transient 7 regression); divider under EVERY ActivityRow; metrics 2×2 all breakpoints; StatCard minWidth + ellipsis
19. CODEBASE→KNOWLEDGE sync (docs/.ai/.opencode/AGENTS.md) — COMPLETE. 17 docs + 13 .ai + 1 new dashboard-data-contract; counts reconciled 130 test files (+3 helpers); P0 items already applied
20. AGENT IMPROVEMENT PACKAGE (10 items + F1-F8) — COMPLETE. Pattern contract, 6 clean-arch greps, test quality bar, Self-Check in all 13 agents, parallel groups, change-size routing, compression (auditor 409→281, remediation 373→223), drift fix (execution-flow renumbered, AGENTS.md slimmed), feedback loop (lessons), context7 hook. RESTART opencode to load
21. req 16: 3-point UI tweak — COMPLETE. Divider under RECENT ACTIVITY (mb 1.5→2, 16px), feed heading gated hasActiveEvent, dual-instance mobile heading above LIVE STATUS. 4 lessons appended
22. req 17: bottom misalignment after divider — COMPLETE. One-directional stretch failure; USER fixed PAGE_SIZE 7→6 + mb 2 (commit 7a157512); pipeline renumbered tests + docs sweep; 4 lessons appended. Robust fix deferred (symmetric stretch)

## Git state
- HEAD develop = 0bf2848; user committed alignment fix 7a157512
- Working tree: pipeline changes uncommitted (test renumbers, docs sync, knowledge-base package). User decides push. NEVER git push.
