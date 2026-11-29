## Technical Debt Register

Last updated: 2026-11-29
Total items: 3 | Estimated total effort: S + S + M

| ID | Category | Description | Files | Effort | Impact | Priority | Status | Added | Sprint |
|----|----------|-------------|-------|--------|--------|----------|--------|-------|--------|
| TD-001 | Code Quality | Queued guests' order bubbles overlap on the phone (400×844), hard to read — from production/epics/afecto-brew-bond/story-002-shop-world-r170.md | apps/game/src/world/bubbles.ts, apps/game/src/world/World.ts | S | Med | — | Open | 2026-11-29 | Backlog |
| TD-002 | Performance | Engine-check leftovers on the r170 world: dispose() does not call forceContextLoss() (WebGL contexts pile up on remount), sun light and highlight material not disposed, renderer leaks if the constructor throws, shadow.radius has no effect with PCFSoftShadowMap (removed in r186) — from production/epics/afecto-brew-bond/story-002-shop-world-r170.md | apps/game/src/world/World.ts | S | Low | — | Open | 2026-11-29 | Backlog |
| TD-003 | Performance | 22-guest, ~45-furniture stress case is about 99,900 triangles, over the 60,000 budget; the criterion only covers a fully staffed shop with 8 guests; quality levels are M4 (RFC §8) — from production/epics/afecto-brew-bond/story-002-shop-world-r170.md | apps/game/src/world, apps/game/src/assets/procedural | M | Med | — | Open | 2026-11-29 | Backlog |
