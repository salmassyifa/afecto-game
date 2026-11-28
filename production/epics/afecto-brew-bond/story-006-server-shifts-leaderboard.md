# Story 006: Server-checked shifts and weekly leaderboard

> **Epic**: Afecto: Brew & Bond
> **Status**: Ready
> **Layer**: Feature
> **Type**: Integration
> **Estimate**: L
> **Manifest Version**: N/A (minimal — no control manifest)
> **Last Updated**: —

## Context

**GDD**: `design/game-brief.md` (rules: `docs/Afecto-Brew-and-Bond-Final-GDD.md` §5.1–5.2; anti-cheat: `docs/Afecto-Brew-and-Bond-Technical-RFC.md` §5; requirements: `docs/Afecto-Brew-and-Bond-PRD.md` §6.3)
**Requirement**: Brief MVP feature 6

**ADR Governing Implementation**: N/A (minimal — no ADRs)
**ADR Decision Summary**: N/A (minimal — no ADRs)
**ADR Version**: N/A (minimal — no ADRs)

**Engine**: Web 6.4.6 | **Risk**: NOT ASSESSED (no VERSION.md risk rating)
**Engine Notes**: none (no ADR engine-compatibility analysis at minimal)

**Control Manifest Rules (this layer)**: N/A (minimal — no control manifest)

---

## Acceptance Criteria

*From the brief's Hooks and Goal & fail state (finish a week high on the leaderboard):*

- [ ] `POST /shift/start` returns a seed and shift id, recorded with the player's save version (RFC §5 step 2)
- [ ] The client records an input log `[tick, action, args]` for ingredient taps, serve, empty, select, clear table, pause and resume (RFC §5 step 3)
- [ ] `POST /shift/end` replays the log with the same `packages/core` code and the stored save, and stores the server's net, not the client's claim (RFC §5 step 4)
- [ ] Plausibility caps: max shifts per hour and max net per shift by tier (RFC §5 step 5)
- [ ] The leaderboard ranks net weekly earnings, server-side, and resets Monday 00:00 store time; `GET /leaderboard?week=` returns the top 100 plus me, cached 60 s (PRD L1–L2, RFC §4.2)
- [ ] Simulated rivals appear only while there are fewer than 20 real players, clearly labelled (RFC §10 step 5)
- [ ] Visiting a shop on the leaderboard shows its real layout read-only; a Like gives +15 coins, up to 5 a day (GDD §5.2, PRD L6)

---

## Implementation Notes

- Story 001's seeded, DOM-free core runs unchanged in the serverless function; a replay is about 600 ticks.
- Saves are rebuilt from verified shifts plus server-validated purchases, so coins can't be edited locally (RFC §5 step 6).

---

## Out of Scope

- Story 007: vouchers issued at rollover
- Weekly results notification (PRD L7, P1)

---

## Files

- `apps/game/src/net/api.ts`
- `supabase/functions/shift-start/`
- `supabase/functions/shift-end/`
- `supabase/functions/leaderboard/`
- `packages/core/test/replay.test.ts`

---

## QA Test Cases

*N/A — no qa-lead specs at this tier; implement against the Acceptance Criteria above*

---

## Test Evidence

**Story Type**: Integration
**Required evidence**: tests waived at `qa.level: minimal`, but RFC §9.3 still requires the seeded-replay simulation test (same input log, same result on client and server) and backend integration tests for shift verification.

**Status**: [ ] Not yet created

---

## Dependencies

- Depends on: `production/epics/afecto-brew-bond/story-001-core-shift-rules.md`, `production/epics/afecto-brew-bond/story-005-google-sign-in-username-saves.md`
- Unlocks: `production/epics/afecto-brew-bond/story-007-vouchers-redemption-receipts.md`
