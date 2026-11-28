# Story 002: 3D shop world on Three.js r170

> **Epic**: Afecto: Brew & Bond
> **Status**: Ready
> **Layer**: Presentation
> **Type**: Visual/Feel
> **Estimate**: L
> **Manifest Version**: N/A (minimal — no control manifest)
> **Last Updated**: —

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

- `apps/game/src/world/World.ts`
- `apps/game/src/world/` (materials, characters, furniture, city, bubbles)
- `apps/game/src/assets/`

---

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
