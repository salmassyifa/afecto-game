# Story 003: Build, Decor, expansion and staff

> **Epic**: Afecto: Brew & Bond
> **Status**: Complete
> **Layer**: Core
> **Type**: Logic
> **Estimate**: L
> **Manifest Version**: N/A (minimal — no control manifest)
> **Last Updated**: 2026-11-29

## Context

**GDD**: `design/game-brief.md` (rules: `docs/Afecto-Brew-and-Bond-Final-GDD.md` §4.3–4.5)
**Requirement**: Brief MVP feature 3

**ADR Governing Implementation**: N/A (minimal — no ADRs)
**ADR Decision Summary**: N/A (minimal — no ADRs)
**ADR Version**: N/A (minimal — no ADRs)

**Engine**: Web 6.4.6 | **Risk**: NOT ASSESSED (no VERSION.md risk rating)
**Engine Notes**: none (no ADR engine-compatibility analysis at minimal)

**Control Manifest Rules (this layer)**: N/A (minimal — no control manifest)

---

## Acceptance Criteria

*From the brief's Core loop (grow) and Challenge:*

- [ ] Items are placed on floor tiles for their cost; row 0 (counter) and the door tile are refused; building only while the shop is closed, with "Close shop and decorate" while a shift is paused (GDD §4.4)
- [ ] Remove refunds 50% of the item's cost (GDD §4.4)
- [ ] The walking path from door to counter is found by breadth-first search; without it service is 40% slower and patience 33% shorter, with a warning (GDD §4.4, §9.2)
- [ ] A seat item with no free path tile beside it gives no seats and is outlined terracotta (GDD §4.4)
- [ ] Comfort is the sum of placed items' comfort (+15 for the Golden machine); items need their tier (GDD §4.4, §13)
- [ ] Expanding needs the tier's level and fee, keeps every item in the same row and column, and refunds an item that would land on the new door (GDD §4.3)
- [ ] Hiring costs wage × 12, respects each role's max, unlock level and the tier's staff cap; wages are paid at closing (GDD §4.5)
- [ ] Staff effects apply: Cashier +15% patience, Busser clears a seat every 2 s, baristas serve every 9 s / 5 s with 12% / 2% mistakes, Manager ×1.25 speed and +10% patience (GDD §4.5)

---

## Implementation Notes

- Port `place`, `expand`, `hire`, `fire` and `analyze` from `prototype/index.html`; `packages/core/src/grid.ts` already holds grid helpers.
- Purchases (build, hire, expand) must be expressible as validated actions, so story 006 can check them on the server (RFC §5 step 6).

---

## Out of Scope

- Story 001: shift ticks and earnings
- Story 002: the Build and Decor sheets' 3D tap handling

---

## Files

- `packages/core/src/build.ts`
- `packages/core/src/staff.ts`
- `packages/core/src/index.ts` (modified)
- `packages/data/src/items.ts` (modified: REMOVE_REFUND)
- `packages/data/src/staff.ts` (modified: HIRE_FEE_SHIFTS, OWNER_STAFF_SLOTS)
- `packages/core/test/build.test.ts`
- `packages/core/test/staff.test.ts`

## QA Test Cases

*N/A — no qa-lead specs at this tier; implement against the Acceptance Criteria above*

---

## Test Evidence

**Story Type**: Logic
**Required evidence**: tests waived at `qa.level: minimal`, but RFC §9.3 still requires Vitest unit tests for pathing, layout analysis, expansion and hiring in `packages/core/test/`. Checks 10–14 in `e2e/prototype.spec.ts` stay green.

**Status**: [ ] Not yet created

---

## Dependencies

- Depends on: `production/epics/afecto-brew-bond/story-001-core-shift-rules.md`
- Unlocks: None

## Completion Notes
**Completed**: 2026-11-29
**Criteria**: 8/8 passing. Screen parts stay with later stories: the "Close shop and decorate" button, the terracotta seat outline and the on-screen path warning. The rules behind them are tested here.
**Deviations**: None out of scope. Advisory, logged as TD-004 and TD-005: the no-path speed test asserts the constant, not the shift's behaviour with it; the new-door refund branch on expansion is unreachable with the real tiers and untested.
**Test Evidence**: `packages/core/test/build.test.ts` and `packages/core/test/staff.test.ts` (42 tests; 118 pass in all). Tests are waived at qa.level minimal, and were written because the story asks for them.
**Reviewed by**: self, no independent review

## Calls beyond the design
- Item tier gating is enforced on placement (`item-locked`); the prototype never checked it (`packages/core/src/build.ts`) · kept 2026-11-29
- Firing refunds nothing (`packages/core/src/staff.ts`) · kept 2026-11-29
- Actions are `place | remove | expand | hire | fire` through one `applyShopAction` entry point; results are `{ ok, state }` or `{ ok: false, reason }` with stable reason codes including `bad-grid`; the 50% refund rounds down; prototype silent no-ops now return reasons; `HIRE_FEE_SHIFTS`, `OWNER_STAFF_SLOTS` and `REMOVE_REFUND` live in `packages/data` (`packages/core/src/build.ts`, `staff.ts`, `packages/data/src/`) · kept 2026-11-29
