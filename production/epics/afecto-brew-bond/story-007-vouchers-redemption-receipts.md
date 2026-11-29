# Story 007: Vouchers, staff redemption and receipt codes

> **Epic**: Afecto: Brew & Bond
> **Status**: Ready
> **Layer**: Feature
> **Type**: Integration
> **Estimate**: L
> **Manifest Version**: N/A (minimal — no control manifest)
> **Last Updated**: —

## Context

**GDD**: `design/game-brief.md` (rules: `docs/Afecto-Brew-and-Bond-Final-GDD.md` §5.1, §5.3; design: `docs/Afecto-Brew-and-Bond-Technical-RFC.md` §6; requirements: `docs/Afecto-Brew-and-Bond-PRD.md` §6.3–6.4)
**Requirement**: Brief MVP feature 7

**ADR Governing Implementation**: N/A (minimal — no ADRs)
**ADR Decision Summary**: N/A (minimal — no ADRs)
**ADR Version**: N/A (minimal — no ADRs)

**Engine**: Web 6.4.6 | **Risk**: NOT ASSESSED (no VERSION.md risk rating)
**Engine Notes**: none (no ADR engine-compatibility analysis at minimal)

**Control Manifest Rules (this layer)**: N/A (minimal — no control manifest)

---

## Acceptance Criteria

*From the brief's Hooks (real vouchers, real receipt codes):*

- [ ] At weekly rollover, ranks 1–50 get a voucher: #1–3 50% off, #4–10 25% off, #11–50 10% off or a free topping or upsize (GDD §5.1, PRD L3)
- [ ] Voucher codes are random 8 characters from an unambiguous alphabet, stored hashed, single use, tied to the account, and expire after 14 days (RFC §6, PRD L4)
- [ ] The staff redemption page (`apps/redeem`) is PIN-protected, accepts a code or QR, shows the tier and the player's username, and marks the voucher redeemed in one transaction (PRD L5, RFC §6)
- [ ] Receipt codes are checked on the server once each, within 7 days of purchase, at most 2 per account per day (PRD R2, RFC §6)
- [ ] A receipt gives one perk: 2-hour double earnings, or the Golden Espresso Machine once per account (+15 comfort, +10% speed tips) (GDD §5.3, PRD R3)
- [ ] Top-3 results are reviewed manually before vouchers go out (RFC §5 step 5)

---

## Implementation Notes

- Receipt option A (HMAC of store, receipt number and date) is preferred; option B (pre-generated batches) is the fallback; which one depends on the POS partner (RFC §6).
- `apps/redeem/src/main.ts` is a stub.

---

## Out of Scope

- Story 006: the leaderboard and rollover ranking
- Owner dashboard and tunable reward tiers (PRD D1–D2, P1)

---

## Files

- `apps/redeem/src/main.ts`
- `supabase/functions/voucher-redeem/`
- `supabase/functions/receipt-claim/`
- `supabase/functions/weekly-rollover/`
- `e2e/redeem.spec.ts`

---

## QA Test Cases

*N/A — no qa-lead specs at this tier; implement against the Acceptance Criteria above*

---

## Test Evidence

**Story Type**: Integration
**Required evidence**: tests waived at `qa.level: minimal`, but RFC §9.3 still requires backend integration tests for voucher issue and redeem and receipt limits, and a Playwright flow for the staff redemption page.

**Status**: [ ] Not yet created

---

## Dependencies

- Depends on: `production/epics/afecto-brew-bond/story-005-google-sign-in-username-saves.md`, `production/epics/afecto-brew-bond/story-006-server-shifts-leaderboard.md`
- Unlocks: None
