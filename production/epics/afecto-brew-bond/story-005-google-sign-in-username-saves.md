# Story 005: Google sign-in, username and cloud saves

> **Epic**: Afecto: Brew & Bond
> **Status**: Ready
> **Layer**: Feature
> **Type**: Integration
> **Estimate**: L
> **Manifest Version**: N/A (minimal — no control manifest)
> **Last Updated**: —

## Context

**GDD**: `design/game-brief.md` (requirements: `docs/Afecto-Brew-and-Bond-PRD.md` §6.2; flow: `docs/Afecto-Brew-and-Bond-Technical-RFC.md` §4.2–4.4)
**Requirement**: Brief MVP feature 5

**ADR Governing Implementation**: N/A (minimal — no ADRs)
**ADR Decision Summary**: N/A (minimal — no ADRs)
**ADR Version**: N/A (minimal — no ADRs)

**Engine**: Web 6.4.6 | **Risk**: NOT ASSESSED (no VERSION.md risk rating)
**Engine Notes**: none (no ADR engine-compatibility analysis at minimal)

**Control Manifest Rules (this layer)**: N/A (minimal — no control manifest)

---

## Acceptance Criteria

*From the brief's Features and Avoid list, with PRD §6.2:*

- [ ] The first screen is a welcome card with Continue with Google; the game cannot start without a session, and there is no guest play (PRD A1, RFC §4.4)
- [ ] The backend verifies the Google ID token (signature, `aud`, `iss`, expiry) and keys the player by `sub`; scopes are `openid`, `email`, `profile` only (RFC §4.4)
- [ ] A new player picks a username before the Prologue: 3–20 characters, starts with a letter, letters, digits, `_` and `.`, unique ignoring case, checked live, reserved words and block list refused, claimed in one transaction (PRD A2–A4, RFC §4.4)
- [ ] The Google name, email and photo are never shown to other players; the username is the public identity (PRD A5, CLAUDE.md)
- [ ] Progress saves to the account with a version number and a local offline copy; the same Google account restores it on another device (PRD A7, RFC §4.2)
- [ ] On first sign-in, an existing prototype `localStorage` save (`afecto-brew-bond-v2`) can be imported (RFC §10 step 4)
- [ ] Sign-out and account deletion remove sessions, saves and unused vouchers (PRD A8–A9)
- [ ] In-app browsers (Instagram, Facebook) get a prompt to open the page in Chrome or Safari (RFC §4.4)

---

## Implementation Notes

- `apps/game/src/net/auth.ts`, `net/api.ts`, `platform/inAppBrowser.ts` and `ui/WelcomeCard.tsx` exist as stubs; `supabase/migrations/0001_init.sql` holds the first tables.
- Backend choice and any paid plan need Afecto's approval first (CLAUDE.md, RFC §4.2).

---

## Out of Scope

- Story 006: shifts and the leaderboard
- Username change once per 30 days (PRD A6, P1)

---

## Files

- `apps/game/src/net/auth.ts`
- `apps/game/src/net/api.ts`
- `apps/game/src/ui/WelcomeCard.tsx`
- `supabase/migrations/`
- `supabase/functions/`
- `e2e/sign-in.spec.ts`

---

## QA Test Cases

*N/A — no qa-lead specs at this tier; implement against the Acceptance Criteria above*

---

## Test Evidence

**Story Type**: Integration
**Required evidence**: tests waived at `qa.level: minimal`, but RFC §9.3 still requires backend integration tests (mocked Google token verification, username rules and uniqueness) and a Playwright sign-in flow.

**Status**: [ ] Not yet created

---

## Dependencies

- Depends on: None (can start alongside the M1 stories once the backend is approved)
- Unlocks: `production/epics/afecto-brew-bond/story-006-server-shifts-leaderboard.md`, `production/epics/afecto-brew-bond/story-007-vouchers-redemption-receipts.md`
