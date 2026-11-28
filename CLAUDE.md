# CLAUDE.md

Afecto: Brew & Bond, a mobile-first Three.js café tycoon web game. Read `docs/` first:
the GDD is the source of truth for gameplay, the PRD for scope, the RFC for architecture and process.

* npm workspaces. Commands: `npm run dev`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run ci`, `npm run test:e2e`.
* `prototype/index.html` is the behaviour reference. Don't edit it; port from it.
* `packages/core` must stay deterministic and DOM-free (it runs on the server for shift replays). No `Math.random()`; use `createRng`.
* Keep the world API from the prototype: `rebuild, guestIn, guestSeat, guestOut, standUp, cup, act, busser, select`.
* Three.js is r170; the rim-light shader chunk is `opaque_fragment` (was `output_fragment` in the r128 prototype).
* Sign-in is Google only, then a username; no guest play. Never show a player's Google name, email or photo to others.
* Conventional commits; update the GDD in the same change when gameplay changes.
* Any paid service needs Afecto's approval first.
