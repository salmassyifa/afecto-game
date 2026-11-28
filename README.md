# Afecto: Brew & Bond

A mobile-first 3D café tycoon web game for Afecto customers. Players build and run their own
virtual Afecto, compete on a weekly leaderboard for real vouchers, and unlock boosts with receipt codes.

## Documents

* [Final GDD](docs/Afecto-Brew-and-Bond-Final-GDD.md): what the game is and how it plays
* [PRD](docs/Afecto-Brew-and-Bond-PRD.md): what v1.0 must ship (Google sign-in + username, real leaderboard, vouchers, receipts)
* [Technical RFC](docs/Afecto-Brew-and-Bond-Technical-RFC.md): architecture, stack and how we work

## Layout

| Path | What |
|---|---|
| `prototype/` | The playable single-file prototype, kept as-is as the behaviour reference. Older versions in `prototype/archive/` |
| `apps/game` | Production game client: Vite + TypeScript + Three.js + Preact |
| `apps/redeem` | Staff voucher redemption page |
| `packages/core` | Pure, deterministic rules (no DOM, no Three.js). Also runs on the server to replay shifts |
| `packages/data` | Drinks, ingredients, items, staff, tiers, story, palette |
| `supabase/` | Database migrations and API functions (backend choice still open) |
| `assets/` | Authored `.glb` assets and the art spec |
| `e2e/` | Playwright tests (phone 400×844 and laptop 1100×800) |

## Getting started

Needs Node 22+ (the team uses 26 LTS) (see `.nvmrc`).

```bash
npm install
npm run dev          # game at http://localhost:5173
npm run prototype    # original prototype at http://localhost:5180
npm test             # unit tests (Vitest)
npm run test:e2e     # Playwright; first run: npx playwright install chromium webkit
npm run ci           # everything CI runs except e2e
```

Copy `.env.example` to `apps/game/.env.local` for the Google client ID and backend URLs.

## Status

Milestone M1 (restructure) is starting. `packages/data` holds the prototype's tables and
`packages/core` has the seeded RNG, levels, grid, save shape and username rules with tests.
`apps/game` is a starter shell (sign-in gate and floor grid). Next steps follow RFC §10:
port the 18 prototype checks to Playwright, then move rules into `core`, then the world and UI.
