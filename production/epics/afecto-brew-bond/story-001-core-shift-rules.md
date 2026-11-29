# Story 001: Core shift rules in packages/core

> **Epic**: Afecto: Brew & Bond
> **Status**: Complete
> **Layer**: Foundation
> **Type**: Logic
> **Estimate**: L
> **Manifest Version**: N/A (minimal — no control manifest)
> **Last Updated**: 2026-11-29

## Context

**GDD**: `design/game-brief.md` (rules: `docs/Afecto-Brew-and-Bond-Final-GDD.md` §3, §4.6–4.9)
**Requirement**: Brief MVP feature 1

**ADR Governing Implementation**: N/A (minimal — no ADRs)
**ADR Decision Summary**: N/A (minimal — no ADRs)
**ADR Version**: N/A (minimal — no ADRs)

**Engine**: Web 6.4.6 | **Risk**: NOT ASSESSED (no VERSION.md risk rating)
**Engine Notes**: none (no ADR engine-compatibility analysis at minimal)

**Control Manifest Rules (this layer)**: N/A (minimal — no control manifest)

---

## Acceptance Criteria

*From the brief's Core loop and Goal & fail state, with the GDD's formulas:*

- [ ] A shift runs in fixed 100 ms ticks for 60 seconds, then closes; it can pause and resume, and closing early prorates wages (GDD §4.5, §4.9)
- [ ] Guests arrive every `max(1.2, 4.2 − 0.55 × popularity)` s ±20%, queue up to 4, only while the queue is shorter than free seats, with room for one take-away guest (GDD §4.6)
- [ ] Patience is `max(12, 22 − 0.25 × level)` s × Cashier 1.15 × Manager 1.1 × no-path 0.67, scaled by drink complexity, +2 s; VIPs 15% less; a guest who runs out leaves and popularity drops (GDD §4.6)
- [ ] Serving matches the cup to the recipe ignoring order; the cup holds 6 layers; a wrong drink pays nothing and lowers popularity (GDD §3, §4.2, §4.7)
- [ ] Earnings: `(base + speed tip + comfort bonus) × VIP × receipt boost`, speed tip 20–50% only above 60% patience (×1.1 with the Golden machine), comfort bonus `base × min(50%, comfort/150)` (GDD §4.7)
- [ ] Served guests sit for `min(14, 5 + comfort/12) + 3` s, then leave a used cup; the seat is free again only once cleared; second sales follow GDD §4.7
- [ ] Closing reports guests served, revenue, wages and net; net adds to the week (GDD §4.9, §5.1)
- [ ] The same seed and input log give the same result every run: all randomness comes from `createRng`, no `Math.random()`, no DOM (CLAUDE.md, RFC §5)

---

## Implementation Notes

- Port the rules from `prototype/index.html` (`startShift`, `spawn`, `tick`, `earnings`, `complete`, `wrong`, `serve`, `endShift`); the prototype is the behaviour reference.
- Gameplay values come from `packages/data`, never hard-coded.
- Shape the API around an input log `[tick, action, args]` so story 006 can replay it on the server.

---

## Out of Scope

- Story 002: rendering and the world API calls
- Story 003: placement, expansion, hiring
- Story 004: XP, levels, chapters, VIPs and popularity

---

## Files

- `packages/core/src/shift.ts`
- `packages/core/src/earnings.ts`
- `packages/core/test/shift.test.ts`
- `packages/core/test/earnings.test.ts`

---

## QA Test Cases

*N/A — no qa-lead specs at this tier; implement against the Acceptance Criteria above*

---

## Test Evidence

**Story Type**: Logic
**Required evidence**: tests waived at `qa.level: minimal`, but RFC §9.3 still requires them: Vitest unit tests for the earnings, patience and arrival formulas and a seeded replay test, in `packages/core/test/`. The 18 checks in `e2e/prototype.spec.ts` stay green.

**Status**: [ ] Not yet created

---

## Dependencies

- Depends on: None
- Unlocks: `production/epics/afecto-brew-bond/story-002-shop-world-r170.md`, `production/epics/afecto-brew-bond/story-003-build-decor-expand-staff.md`, `production/epics/afecto-brew-bond/story-004-levels-story-popularity.md`, `production/epics/afecto-brew-bond/story-006-server-shifts-leaderboard.md`
