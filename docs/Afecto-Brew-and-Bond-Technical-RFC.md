# Technical RFC — Afecto: Brew & Bond, from prototype to production

| | |
|---|---|
| Status | Proposed |
| Date | 28 November 2026 |
| Authors | Development team (draft prepared from the live prototype) |
| Related | Final GDD, PRD |
| Decision needed from | Afecto (hosting budget, POS integration) and the lead developer |

---

## 1. Summary

The prototype is one HTML file with the whole game: rules, a Three.js scene built in code, and saving in the browser. This RFC proposes how to turn it into a maintainable production web game with a small backend for accounts, a trusted weekly leaderboard, vouchers and receipt codes, and a pipeline for authored 3D assets. It also sets out how the team works: repository, branches, reviews, testing, environments and releases.

## 2. Current state (prototype)

| Part | Today |
|---|---|
| Delivery | Single self-contained `index.html` (~115 KB), Three.js r128 from a CDN |
| Game rules | Plain JS: shifts, guests, recipes, staff, popularity, earnings (GDD §4) |
| Rendering | Orthographic isometric camera; toon materials with rim light; inverted-hull outlines; procedural characters, furniture and city; 1024 shadow map |
| UI | HTML/CSS overlay (HUD, order panel, sheets, bubbles projected from 3D) |
| Saving | `localStorage` key `afecto-brew-bond-v2` |
| Social | 79 simulated rivals, deterministic per week; receipt codes accepted locally |
| Tests | Headless Chrome scripts covering 18 gameplay checks and screenshots |

What works well and should be kept: the rules are data-driven tables (drinks, items, staff, tiers); the 3D world sits behind a small API (`rebuild`, `guestIn`, `guestSeat`, `guestOut`, `standUp`, `cup`, `act`, `busser`, `select`), so rules and rendering are already separate.

## 3. Goals and non-goals

**Goals**

1. Split the code into modules with types and unit tests, without changing gameplay.
2. Add a backend for Google sign-in with player usernames, cloud saves, a server-checked leaderboard, vouchers and receipt codes.
3. Make cheating hard enough that vouchers can't be farmed.
4. Allow authored `.glb` assets to replace procedural ones one by one.
5. Meet the performance targets in the PRD on real phones.

**Non-goals**: native apps, real-time multiplayer, payments.

## 4. Proposed architecture

```
 Phone browser                                   Backend (managed)
┌───────────────────────────────┐   HTTPS/JSON   ┌───────────────────────────┐
│ UI layer (HTML/CSS, Preact)   │◄──────────────►│ API (serverless functions)│
│ Game core (pure TS, no DOM)   │                │  auth · saves · shifts    │
│ World renderer (Three.js)     │                │  leaderboard · vouchers   │
│ Asset loader (.glb, Draco)    │                │  receipts · admin         │
│ Save: IndexedDB + cloud sync  │                ├───────────────────────────┤
└───────────────────────────────┘                │ Postgres · scheduled jobs │
                                                 └───────────────────────────┘
 Store till: staff redemption page (PIN) ───────► same API
 POS: issues receipt codes (signed) ────────────► shared secret / batch upload
```

### 4.1 Client modules

| Module | Responsibility | Notes |
|---|---|---|
| `core/` | Game state, rules, formulas, RNG, shift simulation | Pure TypeScript, deterministic given a seed and an input log. Runs in the browser and on the server |
| `data/` | Drinks, ingredients, items, staff, tiers, story, rewards | JSON/TS tables; can be served from the API for tuning |
| `world/` | Three.js scene, camera fit, materials, outlines, characters, furniture, city, bubbles projection | Exposes the same small API as today |
| `assets/` | Procedural builders and `.glb` loaders behind one interface per asset | Lets procedural and authored assets swap without touching `world/` |
| `ui/` | HUD, order panel, dock, sheets, modals | Preact (3 KB) or plain DOM; CSS variables for the palette |
| `net/` | API client, offline queue, cloud save sync | Retries; works offline for play |
| `platform/` | Fullscreen, visibility auto-pause, PWA (later) | |

**Tooling**: Vite + TypeScript, ES modules, Three.js pinned to a current release (r160+). Note: the shader hook for the rim light uses the `output_fragment` chunk, which was renamed `opaque_fragment` in r154; update it during the upgrade.

### 4.2 Backend

Recommended: a managed Postgres with auth and serverless functions (for example Supabase, or Firebase with Firestore). Both have free tiers that fit a beta. **Any paid plan needs Afecto's approval first.**

| Service | Endpoints / jobs |
|---|---|
| Auth | Google sign-in only (see §4.4). No guest or anonymous accounts |
| Username | `GET /username/available?u=`, `POST /username` (claim once at registration, change once per 30 days) |
| Saves | `GET/PUT /save` with version number; last-write-wins with conflict prompt |
| Shifts | `POST /shift/start` → seed + shift id; `POST /shift/end` → input log, claimed result |
| Leaderboard | `GET /leaderboard?week=` (top 100 + me), cached 60 s |
| Vouchers | Weekly rollover job issues codes; `POST /voucher/redeem` (staff PIN) |
| Receipts | `POST /receipt/claim` (code, perk) |
| Social | `GET /shop/:id` (layout snapshot), `POST /like/:id` |
| Admin | Reward tiers, budget cap, block list, reports, dashboard queries |

### 4.3 Data model (core tables)

```
players(id, google_sub, email, username, username_lower, username_changed_at, shop_name, created_at, banned)
                                                                  -- unique(google_sub), unique(username_lower)
reserved_usernames(word)
saves(player_id, version, state_json, updated_at)
shifts(id, player_id, week_id, seed, started_at, ended_at, input_log, claimed_net, verified_net, status)
weekly_scores(week_id, player_id, net, shifts, updated_at)       -- unique(week_id, player_id)
vouchers(code, player_id, username_at_issue, week_id, rank, tier, issued_at, expires_at, redeemed_at, redeemed_by)
receipt_codes(code_hash, issued_at, store_id, claimed_by, claimed_at, perk)
likes(day, from_player, to_player)                                -- unique per day/pair
config(key, value_json)                                           -- reward tiers, budget, flags
```

### 4.4 Registration and sign-in flow

```
Open game ──► Welcome card ──► [Continue with Google] ──► Google consent
                                                         │
                       existing player? ──yes──► load cloud save ──► play
                                │ no
                                ▼
                     Choose username (live availability check)
                                │
                                ▼
                     Create player + empty save ──► Prologue ──► play
```

* **Google Identity Services** on the client returns an ID token (OpenID Connect). The backend verifies it (signature, `aud` = our client ID, `iss`, expiry) and keys the player by Google's stable `sub` ID, not by email.
* Supabase Auth or Firebase Auth both support Google as a provider out of the box; either issues our own session token after verification.
* Scopes: `openid`, `email`, `profile` only. The email is stored privately for account recovery and support; the Google name and photo are not stored or shown.
* **Usernames**: 3–20 characters, `[A-Za-z][A-Za-z0-9_.]{2,19}`, unique on a lower-cased copy, checked against reserved words and a block list. Claimed in one transaction to avoid two players taking the same name. A change keeps the old name reserved for 30 days.
* The username is the public identity on the leaderboard, shop visits, Likes and voucher redemption. Internal references use `player_id`, so a rename never breaks history.
* Sessions: refresh tokens stored by the auth provider's SDK; sign-out and account deletion endpoints remove sessions, saves and unused vouchers.
* The game cannot start without a session; the client shows the welcome card instead of the shop. Local saves are a cache of the cloud save for that player only.
* Embedded in-app browsers (Instagram, Facebook) block Google sign-in; the welcome card detects them and asks the player to open the page in Chrome or Safari.

## 5. Anti-cheat: server-checked shifts

Vouchers have real value, so the leaderboard must not trust the client.

1. **Deterministic core.** All randomness in a shift (guest arrivals, drinks, VIPs, barista mistakes, second sales) comes from a seeded RNG. The game clock advances in fixed 100 ms ticks, as it already does.
2. **Start.** The client asks the server for a shift seed. The server records it with the player's current save version.
3. **Play.** The client records an input log: `[tick, action, args]` for ingredient taps, serve, empty, select, clear table, pause/resume.
4. **End.** The client sends the input log and its claimed net. The server replays the shift with the same `core/` code and the stored save, and accepts the server's result.
5. **Plausibility caps.** Max shifts per hour, max net per shift by tier, and manual review of the top 3 before vouchers go out.
6. **Saves** are also replayed from verified shifts plus server-validated purchases (build, hire, expand), so coins can't be edited locally.

Cost: a replay is about 600 ticks of pure logic, a few milliseconds per shift.

## 6. Vouchers and receipt codes

* **Voucher codes**: random 8-character codes from an unambiguous alphabet, stored hashed, single use, expire after 14 days. Redemption page: staff PIN, code entry or QR scan, shows tier and marks it redeemed in one transaction.
* **Receipt codes**, two options depending on the POS:
  * **A (preferred)**: the POS prints `AFC-` + a short code that is an HMAC of (store, receipt number, date) with a shared secret. The server checks the signature and records it as used. No sync needed.
  * **B (fallback)**: pre-generated code batches uploaded to the POS and the server.
* Limits: 2 per account per day; within 7 days of purchase; Golden Espresso Machine once per account.

## 7. Asset pipeline (procedural → `.glb`)

1. Keep one asset interface per item: `build(scene, opts) → { root, anchors, animations }`.
2. Artists author to the art spec: 1 unit = 1 m, +Y up, +Z forward, pivot at base, ≤ 26-bone shared rig, clips `Idle, Walk, Run, Use_POS, Clean_Table, Brew_Junior, Brew_Senior, Prep_Pastry, Sit_Idle, Sit_Drink, Sit_Work`.
3. Export glTF 2.0 binary with **Draco** compression and a shared 512–1024 px gradient and decal atlas.
4. Outlines: generated at load time (inverted hull with per-axis constant thickness, as today) or authored as a separate mesh, flagged in the file.
5. Lazy load: Tier 1 bundle < 4 MB; Tier 2+ staff and items load when unlocked; total < 8.5 MB.
6. Swap assets one at a time behind a feature flag; screenshot tests compare before and after.

## 8. Performance plan

| Measure | Target effect |
|---|---|
| Merge static furniture per material at build time (city is already merged) | Draw calls at the Flagship from ~900 to under 250 |
| Instanced meshes for repeated props (cups, chairs, trees, windows) | Fewer calls, less memory |
| Character atlas + skinned `.glb` (one mesh per character) | ~15 → 2 calls per character |
| Quality setting: High (shadows, rim), Low (no shadows, fewer city props, pixel ratio 1) chosen automatically from frame time | Older phones stay ≥ 30 fps |
| Pause rendering when the tab is hidden (done) | Battery |
| Device lab: 1 low-end Android, 1 mid Android, 1 older iPhone | Real numbers before soft launch |

## 9. Development process

### 9.1 Repository and branches

* One GitHub repository: `apps/game`, `apps/redeem` (staff page), `packages/core`, `packages/data`, `supabase/` (or `functions/`), `assets/`.
* Trunk-based: short-lived feature branches off `main`, pull requests with at least one review, squash merge.
* Conventional commit messages; changelog generated from them.

### 9.2 Definition of done

* Behaviour matches the GDD (or the GDD is updated in the same PR).
* Unit tests for any rule change in `core/`.
* Screenshot tests pass on phone (400×844) and laptop (1100×800) sizes.
* No new console errors; triangle and draw-call budgets checked.
* Accessibility: tap targets ≥ 44 px, focus visible, works with reduced motion.

### 9.3 Testing

| Level | Tooling | Covers |
|---|---|---|
| Unit | Vitest | Formulas (earnings, patience, popularity, XP), pathing, layout analysis, rollover |
| Simulation | Vitest + seeded replays | Same input log gives the same result on client and server |
| End-to-end | Playwright (Chrome, WebKit) | The 18 prototype checks: open, serve right and wrong, pause via sheet, resume, close, place item, expand, hire, receipt perk, visit and Like, story |
| Visual | Playwright screenshots with WebGL (SwiftShader in CI) | Phone and laptop scenes per tier |
| Backend | Integration tests against a local database | Google token verification (mocked), username rules and uniqueness, shift verification, voucher issue and redeem, receipt limits |
| Manual | Device lab checklist | Performance, touch, audio |

Tip from the prototype: headless Chrome full-page screenshots can show a black canvas; capture the canvas with `toDataURL` (with `preserveDrawingBuffer` in test builds only).

### 9.4 Environments and CI/CD

| Environment | Purpose | Deploy |
|---|---|---|
| Local | Development with a local database | `npm run dev` |
| Preview | One per pull request | Automatic |
| Staging | Beta testers and store staff training | On merge to `main` |
| Production | Customers | Manual promotion of a tagged staging build |

CI on every PR: type check, lint, unit, simulation and end-to-end tests, bundle size check, screenshot diff. Database migrations are versioned and applied by CI.

### 9.5 Release and operations

* Feature flags for audio, `.glb` assets, Likes and new reward tiers.
* The weekly rollover job runs Monday 00:05 store time, is idempotent, and posts a summary to the owner dashboard.
* Error monitoring (privacy-respecting), uptime check on the leaderboard and redemption endpoints.
* Backups: daily database backup, 14-day retention.

## 10. Migration from the prototype

1. Move the prototype into the repo as-is; add the Playwright versions of the 18 checks so behaviour is locked.
2. Extract `data/` tables, then `core/` rules (with unit tests), then `world/` and `ui/`, one PR each.
3. Upgrade Three.js and fix the shader chunk name.
4. Add the Google sign-in gate and username step; add cloud saves; offer to import an existing prototype `localStorage` save on the first sign-in.
5. Add seeded shifts and server verification; switch the leaderboard from simulated to real, keeping simulated rivals only while there are fewer than 20 real players (clearly labelled).
6. Vouchers, staff redemption page, receipt codes.
7. Performance pass, audio, tutorial.

## 11. Milestones (estimate for 1–2 developers)

| Milestone | Duration | Output |
|---|---|---|
| M1 Restructure | 2 weeks | Modular TS codebase, tests, CI, same gameplay |
| M2 Backend core | 2–3 weeks | Google sign-in, usernames, cloud saves, verified shifts, real leaderboard |
| M3 Rewards | 2 weeks | Vouchers, staff redemption, receipt codes (with POS partner) |
| M4 Polish | 2–3 weeks | Audio, tutorial, performance quality levels, device testing |
| M5 Beta → launch | 2–4 weeks | Closed beta, fixes, launch |
| Art track (parallel) | 6–10 weeks | `.glb` characters and hero props swapped in |

## 12. Alternatives considered

| Option | Why not (for now) |
|---|---|
| Unity or Godot web export | Larger downloads (10–30 MB), slower first load from a QR scan |
| Fully client-side leaderboard | Easy to cheat; vouchers have real value |
| Custom server (Node + VPS) | More operations work than a managed backend for a small team |
| Babylon.js instead of Three.js | Fine choice, but the prototype is already in Three.js |

## 13. Open questions

1. Which POS system, and can it print a signed code or QR on each receipt?
2. Supabase or Firebase, and the monthly spend limit Afecto approves?
3. ~~Email or phone sign-in?~~ Decided: Google sign-in plus a player-chosen username.
4. One leaderboard for all locations, or one per store?
5. Who reviews the top 3 each week before vouchers are sent?
