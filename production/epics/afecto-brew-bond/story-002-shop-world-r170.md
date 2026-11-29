# Story 002: 3D shop world on Three.js r170

> **Epic**: Afecto: Brew & Bond
> **Status**: Complete
> **Layer**: Presentation
> **Type**: Visual/Feel
> **Estimate**: L
> **Manifest Version**: N/A (minimal — no control manifest)
> **Last Updated**: 2026-11-29

## Context

**GDD**: `design/game-brief.md` (look: `docs/Afecto-Brew-and-Bond-Final-GDD.md` §6, §9.2–9.3)
**Requirement**: Brief MVP feature 2

**ADR Governing Implementation**: N/A (minimal — no ADRs)
**ADR Decision Summary**: N/A (minimal — no ADRs)
**ADR Version**: N/A (minimal — no ADRs)

**Engine**: Web 6.4.6 | **Risk**: NOT ASSESSED (no VERSION.md risk rating)
**Engine Notes**: none (no ADR engine-compatibility analysis at minimal)

**Control Manifest Rules (this layer)**: N/A (minimal — no control manifest)

---

## Acceptance Criteria

*From the brief's Look and references and First minute:*

- [ ] `apps/game` renders the shop with an orthographic true-isometric camera (45° azimuth, ~35.26° elevation), auto-fitted with room for the HUD, cutaway walls on −Z and −X (GDD §6.1)
- [ ] Toon ramp, inverted-hull ink outlines and the rim light work on Three.js r170, with the rim-light chunk moved to `opaque_fragment` (CLAUDE.md, RFC §4.1)
- [ ] The world keeps the prototype's API: `rebuild, guestIn, guestSeat, guestOut, standUp, cup, act, busser, select` (CLAUDE.md)
- [ ] Characters, furniture, the city block, order bubbles with patience rings and Tap-to-clear labels match the prototype (GDD §6.2–6.6)
- [ ] Tile taps raycast to a cell and call the same handler as the prototype; the scene stops rendering when the tab is hidden; pixel ratio capped at 2 (GDD §9.3)
- [ ] The largest shop stays under 60,000 triangles including outlines (GDD §9.3)
- [ ] Without WebGL, the 2D floor plan fallback is shown (GDD §9.1)

---

## Implementation Notes

- Port the `W` world from `prototype/index.html` into `apps/game/src/world/`; procedural builders sit behind the `assets/` interface so `.glb` files can replace them later (RFC §4.1, §7).
- Screenshot the canvas with `toDataURL` and `preserveDrawingBuffer` in test builds only (RFC §9.3).

---

## Out of Scope

- Story 001: the rules the world animates
- Performance quality levels and draw-call merging (RFC §8, M4)

---

## Files

- `apps/game/src/world/World.ts` (modified)
- `apps/game/src/world/actors.ts`
- `apps/game/src/world/archetypes.ts`
- `apps/game/src/world/bubbles.ts`
- `apps/game/src/world/cameraFit.ts`
- `apps/game/src/world/config.ts`
- `apps/game/src/world/materials.ts`
- `apps/game/src/world/pathing.ts`
- `apps/game/src/world/room.ts`
- `apps/game/src/assets/procedural/character.ts`
- `apps/game/src/assets/procedural/city.ts`
- `apps/game/src/assets/procedural/furniture.ts`
- `apps/game/src/assets/procedural/props.ts`
- `apps/game/src/ui/App.tsx` (modified)
- `apps/game/src/ui/FloorPlan.tsx`
- `apps/game/src/ui/styles.css` (modified)
- `apps/game/src/vite-env.d.ts` (modified)

## QA Test Cases

*N/A — no qa-lead specs at this tier; implement against the Acceptance Criteria above*

---

## Test Evidence

**Story Type**: Visual/Feel
**Required evidence**: retained phone (400×844) and laptop (1100×800) screenshots of the Kiosk next to the prototype's, in `production/qa/evidence/`, with sign-off in `production/qa/evidence/shop-world-r170-evidence.md`.

**Status**: [ ] Not yet created

---

## Dependencies

- Depends on: `production/epics/afecto-brew-bond/story-001-core-shift-rules.md`
- Unlocks: None

## Completion Notes
**Completed**: 2026-11-29
**Criteria**: 7/7 passing (none deferred)
**Deviations**: Out of scope but needed: `apps/game/src/ui/App.tsx`, `FloorPlan.tsx`, `styles.css`, `apps/game/src/vite-env.d.ts`; GDD §6.3 lights line edited for the r170 linear values. Advisory, logged as TD-001 to TD-003: bubble overlap on phone, engine-check leftovers, stress-case triangles.
**Test Evidence**: `production/qa/evidence/shop-world-r170-evidence.md` and `production/qa/evidence/story-002-shop-world-r170/`; tests waived at qa.level minimal
**Reviewed by**: self, no independent review

## Calls beyond the design
- Proper colour management with ambient 0.485 and toon ramp 0, 80, 168 (`apps/game/src/world/config.ts`), recorded in GDD §6.3 · kept 2026-11-29
- Lower character detail and hands without an outline (`CHARACTER_DETAIL`, `apps/game/src/world/config.ts`) · kept 2026-11-29
- `rebuild(state?)`, public `onCell`/`onGuest`/`patienceOf` (`apps/game/src/world/World.ts`) · kept 2026-11-29
- Animation phase from `createRng` seed 20261129 (`World.ts`) · kept 2026-11-29
- `VITE_TEST_BUILD=true` test-build flag (`apps/game/src/ui/App.tsx`) · kept 2026-11-29
- 2D fallback as Preact SVG (`apps/game/src/ui/FloorPlan.tsx`) · kept 2026-11-29
- Bubble and pop-up words copied from the prototype and kept in code (`apps/game/src/world/bubbles.ts`) · kept 2026-11-29
- Art hex colours stay in the asset builders (`apps/game/src/assets/procedural/`) · kept 2026-11-29
