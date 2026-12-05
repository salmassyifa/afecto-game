# Story 005: Google sign-in, username and cloud saves

> **Epic**: Afecto: Brew & Bond
> **Status**: Complete
> **Layer**: Feature
> **Type**: Integration
> **Estimate**: L
> **Manifest Version**: N/A (minimal — no control manifest)
> **Last Updated**: 2026-11-29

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

- `apps/game/package.json`
- `apps/game/src/net/api.ts`
- `apps/game/src/net/auth.ts`
- `apps/game/src/net/google.ts`
- `apps/game/src/net/localCache.test.ts`
- `apps/game/src/net/localCache.ts`
- `apps/game/src/net/saveQueue.test.ts`
- `apps/game/src/net/saveQueue.ts`
- `apps/game/src/net/saveSync.test.ts`
- `apps/game/src/net/saveSync.ts`
- `apps/game/src/ui/App.tsx`
- `apps/game/src/ui/ConflictChoice.tsx`
- `apps/game/src/ui/ImportOffer.tsx`
- `apps/game/src/ui/SettingsSheet.tsx`
- `apps/game/src/ui/UsernameStep.tsx`
- `apps/game/src/ui/WelcomeCard.tsx`
- `apps/game/src/ui/styles.css`
- `apps/game/src/ui/usernameMessages.test.ts`
- `apps/game/src/ui/usernameMessages.ts`
- `apps/game/src/vite-env.d.ts`
- `e2e/sign-in.spec.ts`
- `package-lock.json`
- `playwright.config.ts`
- `supabase/README.md`
- `supabase/config.toml`
- `supabase/functions/_shared/api.test.ts`
- `supabase/functions/_shared/core.ts`
- `supabase/functions/_shared/handlers.ts`
- `supabase/functions/_shared/migrations.test.ts`
- `supabase/functions/_shared/router.ts`
- `supabase/functions/_shared/testkit.ts`
- `supabase/functions/_shared/types.ts`
- `supabase/functions/_shared/username.ts`
- `supabase/functions/_shared/validate.ts`
- `supabase/functions/api/deno.json`
- `supabase/functions/api/index.ts`
- `supabase/functions/api/supabaseAdapters.ts`
- `supabase/migrations/0002_auth_rls_username.sql`
- `supabase/tsconfig.json`
- `tsconfig.json`
- `vitest.config.ts`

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

## Completion Notes
**Completed**: 2026-11-29
**Criteria**: 5/8 passing, 3 deferred (requires a playtest session against a real Supabase project and Google OAuth client): the Google ID token check and `sub` keying, the username claim in one transaction with case-insensitive uniqueness, and account deletion removing sessions, saves and unused vouchers. All three are covered by mocks, a fake store and a fake backend only.
**Deviations**: Files outside the story's original `## Files` list were needed (extra net and UI modules, `playwright.config.ts`, `vitest.config.ts`, the root `tsconfig.json`, `supabase/config.toml`, the dependency files); the list now names all 41. Advisory, logged as TD-008 to TD-011: the migration and the Deno function have never run; the username check has no rate limit; loading the whole `@afecto/core` under Deno is unsolved; player-facing wording is in code, not a localization file.
**Test Evidence**: `supabase/functions/_shared/api.test.ts`, `supabase/functions/_shared/migrations.test.ts`, `apps/game/src/net/*.test.ts`, `apps/game/src/ui/usernameMessages.test.ts`, `e2e/sign-in.spec.ts`; screenshots in `production/qa/evidence/story-005-google-sign-in-username-saves/`. Tests are waived at qa.level minimal, and were written because the story asks for them.
**Reviewed by**: self, no independent review

## Calls beyond the design
- Backend (`supabase/`): error codes and statuses; save versions (0 means no save, +1 per save, a conflict returns the server copy); 256 KB edge limit with the database allowing 2x; shallow save-shape check; reserved and blocked words match as substrings; placeholder block words to be replaced by Afecto; used vouchers kept on deletion with the player link removed; the auth user is deleted too; `GET /me` returns only the username; every database function is service-role only; CORS open unless `ALLOWED_ORIGIN` is set; `verify_jwt` off in `config.toml` with the function checking every token itself · kept 2026-11-29
- Player-facing (`apps/game/src/ui/`, `net/`): 400 ms username check, 20-character input cap, short message wording, the "Two saves found" dialog, a HUD gear with Settings (sign out on this device only, delete with a second confirm), nothing drawn before sign-in, a "not set up" card, prototype import clamped to sane ranges and removed after importing · kept 2026-11-29
- Technical: `@supabase/supabase-js` pinned to exactly 2.119.0; Google's own button in a 44 px wrapper with a nonce; per-player local save caches used only when the cloud is unreachable; saves sent 1.5 s after the last change; the e2e config builds and serves the game on port 5190 · kept 2026-11-29
