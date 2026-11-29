## Technical Debt Register

Last updated: 2026-11-29
Total items: 5 | Estimated total effort: S + S + M + S + S

| ID | Category | Description | Files | Effort | Impact | Priority | Status | Added | Sprint |
|----|----------|-------------|-------|--------|--------|----------|--------|-------|--------|
| TD-001 | Code Quality | Queued guests' order bubbles overlap on the phone (400×844), hard to read — from production/epics/afecto-brew-bond/story-002-shop-world-r170.md | apps/game/src/world/bubbles.ts, apps/game/src/world/World.ts | S | Med | — | Open | 2026-11-29 | Backlog |
| TD-002 | Performance | Engine-check leftovers on the r170 world: dispose() does not call forceContextLoss() (WebGL contexts pile up on remount), sun light and highlight material not disposed, renderer leaks if the constructor throws, shadow.radius has no effect with PCFSoftShadowMap (removed in r186) — from production/epics/afecto-brew-bond/story-002-shop-world-r170.md | apps/game/src/world/World.ts | S | Low | — | Open | 2026-11-29 | Backlog |
| TD-003 | Performance | 22-guest, ~45-furniture stress case is about 99,900 triangles, over the 60,000 budget; the criterion only covers a fully staffed shop with 8 guests; quality levels are M4 (RFC §8) — from production/epics/afecto-brew-bond/story-002-shop-world-r170.md | apps/game/src/world, apps/game/src/assets/procedural | M | Med | — | Open | 2026-11-29 | Backlog |
| TD-004 | Test | The no-path speed penalty is only asserted as a constant (SHIFT.staff.noPathSpeed = 0.6), not through the shift's staff timers — from production/epics/afecto-brew-bond/story-003-build-decor-expand-staff.md | packages/core/test/build.test.ts, packages/core/src/shift.ts | S | Low | — | Open | 2026-11-29 | Backlog |
| TD-005 | Test | The new-door refund on expansion (GDD §4.3) is unreachable with the real tiers (4→6→8→12), so it has no test; it needs an injected tier table to exercise — from production/epics/afecto-brew-bond/story-003-build-decor-expand-staff.md | packages/core/src/build.ts, packages/core/test/build.test.ts | S | Low | — | Open | 2026-11-29 | Backlog |
