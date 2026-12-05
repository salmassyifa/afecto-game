# Epic: Afecto: Brew & Bond

> **Status**: Ready
> **Tier**: minimal (built from `design/game-brief.md`; no `/create-epics` epic)
> **Source of truth**: `docs/Afecto-Brew-and-Bond-Final-GDD.md`, `docs/Afecto-Brew-and-Bond-PRD.md`, `docs/Afecto-Brew-and-Bond-Technical-RFC.md`

## Goal

Run your own cosy virtual Afecto café on your phone, grow it from a kiosk into a flagship, and win real discount vouchers for the real shop. *(brief: Pitch)*

## Scope

The brief's seven launch features (PRD v1.0), in the brief's Build order:

1. Core shift rules in `packages/core` — RFC M1
2. 3D shop world on Three.js r170 — RFC M1
3. Build, Decor, expansion and staff — RFC M1
4. Levels, XP, story chapters and popularity — RFC M1
5. Google sign-in, unique username, cloud saves — RFC M2
6. Server-checked shifts and the real weekly leaderboard — RFC M2
7. Vouchers, staff redemption page and receipt codes — RFC M3

Done before these stories: the 18 locked prototype checks in `e2e/prototype.spec.ts` (RFC §10 step 1). Every M1 story keeps them green.

Testing: `qa.level` is minimal, but RFC §9.2–9.3 still requires unit tests for core rules and Playwright for flows, so each Logic and Integration story keeps its tests.

## Stories

| # | Story | Type | Status | ADR |
|---|-------|------|--------|-----|
| 001 | Core shift rules in packages/core | Logic | Complete | N/A (minimal) |
| 002 | 3D shop world on Three.js r170 | Visual/Feel | Complete | N/A (minimal) |
| 003 | Build, Decor, expansion and staff | Logic | Complete | N/A (minimal) |
| 004 | Levels, XP, story chapters and popularity | Logic | Complete | N/A (minimal) |
| 005 | Google sign-in, username and cloud saves | Integration | Complete | N/A (minimal) |
| 006 | Server-checked shifts and weekly leaderboard | Integration | Ready | N/A (minimal) |
| 007 | Vouchers, staff redemption and receipt codes | Integration | Ready | N/A (minimal) |
