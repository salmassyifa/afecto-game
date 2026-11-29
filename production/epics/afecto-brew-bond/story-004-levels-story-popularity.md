# Story 004: Levels, XP, story chapters and popularity

> **Epic**: Afecto: Brew & Bond
> **Status**: Complete
> **Layer**: Core
> **Type**: Logic
> **Estimate**: M
> **Manifest Version**: N/A (minimal — no control manifest)
> **Last Updated**: 2026-11-29

## Context

**GDD**: `design/game-brief.md` (rules: `docs/Afecto-Brew-and-Bond-Final-GDD.md` §2, §4.1, §4.8)
**Requirement**: Brief MVP feature 4

**ADR Governing Implementation**: N/A (minimal — no ADRs)
**ADR Decision Summary**: N/A (minimal — no ADRs)
**ADR Version**: N/A (minimal — no ADRs)

**Engine**: Web 6.4.6 | **Risk**: NOT ASSESSED (no VERSION.md risk rating)
**Engine Notes**: none (no ADR engine-compatibility analysis at minimal)

**Control Manifest Rules (this layer)**: N/A (minimal — no control manifest)

---

## Acceptance Criteria

*From the brief's Goal & fail state (reach level 30 and the Flagship):*

- [ ] XP from level n to n+1 is `round(100 × 1.1^(n−1))`, max level 30; a drink you serve gives `10 + 3 × ingredients`, a barista's half (GDD §4.1)
- [ ] A level-up lists what unlocked (drinks, staff roles, expansion); a chapter level shows its story card instead (GDD §2, §4.1)
- [ ] Popularity is `1 + 0.4 × tier + min(1.5, comfort/60) + 1.2 × satisfaction + VIP boost`, clamped 1–5; satisfaction averages the last 20 outcomes (green 1, late 0.5, lost or wrong 0) (GDD §4.8)
- [ ] VIPs appear from 3 stars and pay double; serving them green raises popularity, failing lowers it; the boost decays 30% each shift (GDD §4.8)
- [ ] Reaching level 6 guarantees a Food Blogger visit; serving them in time sets "Afecto is a local hotspot" (GDD §4.8)
- [ ] The Story sheet shows the four chapters, with the current one marked; the shop name is editable up to 24 characters (GDD §2)

---

## Implementation Notes

- `packages/core/src/levels.ts` exists; extend it. Port `addXP`, `popVal`, `rec`, the VIP and blogger logic from `prototype/index.html`.
- Chapter text comes from `packages/data/src/story.ts`.

---

## Out of Scope

- Story 001: the shift outcomes that feed satisfaction
- Story 002: the level-up and story cards' rendering

---

## Files

- `packages/core/src/levels.ts` (modified: unlocksBetween, levelUpBetween, applyXp, storyChapters, normalizeShopName)
- `packages/core/src/shift.ts` (modified: applyShiftResult records the chapter crossed)
- `packages/data/src/story.ts` (modified: SHOP_NAME_MAX_LENGTH)
- `packages/core/test/levels.test.ts` (modified)
- `packages/core/test/popularity.test.ts`

## QA Test Cases

*N/A — no qa-lead specs at this tier; implement against the Acceptance Criteria above*

---

## Test Evidence

**Story Type**: Logic
**Required evidence**: tests waived at `qa.level: minimal`, but RFC §9.3 still requires Vitest unit tests for the XP and popularity formulas in `packages/core/test/`. Checks 2 and 18 in `e2e/prototype.spec.ts` stay green.

**Status**: [ ] Not yet created

---

## Dependencies

- Depends on: `production/epics/afecto-brew-bond/story-001-core-shift-rules.md`
- Unlocks: None

## Completion Notes
**Completed**: 2026-11-29
**Criteria**: 6/6 passing. Drawing the level-up card and the Story sheet is UI and belongs to a later story; the rules behind them are tested here.
**Deviations**: None out of scope. Advisory, logged as TD-006 and TD-007: `MAX_LEVEL` lives in `levels.ts` instead of `packages/data`; the Food Blogger level-6 logic exists in both `shift.ts` and `applyXp`, with no comment explaining why.
**Test Evidence**: `packages/core/test/levels.test.ts` and `packages/core/test/popularity.test.ts` (150 tests pass in all). Tests are waived at qa.level minimal, and were written because the story asks for them.
**Reviewed by**: self, no independent review

## Calls beyond the design
- `applyShiftResult` records the chapter a shift crosses in `state.story`, restoring a prototype behaviour story 001 dropped (`packages/core/src/shift.ts`) · kept 2026-11-29
- Shop names are trimmed and cut to 24 code points; a blank name keeps the old one (`normalizeShopName`, `packages/core/src/levels.ts`; `SHOP_NAME_MAX_LENGTH` in `packages/data/src/story.ts`) · kept 2026-11-29
- A level-up returns `{ from, to, unlocked: { drinks, staff, tiers }, chapter, blogger }` and `applyXp` returns `{ state, levelUp }`; unlock lists come from the data package and never list the starting tier; the last chapter wins when several are crossed and the prologue is never a level-up card; `storyChapters` returns locked chapters' text (`packages/core/src/levels.ts`) · kept 2026-11-29
