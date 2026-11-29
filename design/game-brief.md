# Game Brief: Afecto: Brew & Bond

> **Source of truth:** `docs/Afecto-Brew-and-Bond-Final-GDD.md` (gameplay), `docs/Afecto-Brew-and-Bond-PRD.md`
> (scope) and `docs/Afecto-Brew-and-Bond-Technical-RFC.md` (architecture and process). This brief is a
> one-page summary for the Claude Code Game Studios skills. Where it and `docs/` differ, `docs/` wins:
> fix this brief, never the other way round. `prototype/index.html` is the behaviour reference.

## In your words
Salma, 2026-11-28: write the brief as a one-page summary of the GDD, built from `docs/`, stating `docs/` is the source of truth. The full design, in Afecto's words, is the GDD itself (version 3.0, 28 November 2026).

**Pitch:** Run your own cosy virtual Afecto café on your phone, grow it from a kiosk into a flagship, and win real discount vouchers for the real shop. *(GDD §1)*

**Genre:** Casual management / tycoon sim with a social, competitive layer. *(GDD §1)*

**Controls:** Portrait touch: tap ingredients into the cup, tap Serve; tap floor tiles to place items; tap used cups to clear; tap the timer pill to pause. Mouse on desktop. *(GDD §3, §4.4, §7)*

**Question:** Can the production build (Vite + TypeScript, Three.js r170, server-checked shifts) match the prototype's gameplay and look exactly, then add real accounts and rewards? *(RFC §10)*

**Hooks:** A real weekly leaderboard that pays out real Afecto vouchers, and real receipt codes that unlock in-game boosts. *(GDD §5)*

**Intent:** soft or no failure (you said, via GDD pillar 1 "Cosy, not stressful"); payoff builds (from GDD §2, §10).

## Look and references
- Look: "Illustrated 3D vector": an isometric toon-shaded café diorama with ink outlines, a 3-step toon ramp and rim light, Afecto brand palette (cream, espresso ink, terracotta, sage, golden crema), on a street-corner city block. *(GDD §6)*
- References: the prototype (`prototype/index.html`) and `docs/previews/`.
- View: 3D · Camera: orthographic true isometric (45° azimuth, ~35.26° elevation), auto-fitted, cutaway walls. *(GDD §6.1)*

## First minute
The Prologue card: you inherit a rundown corner lot with one espresso machine. Tap **Open for business**; a 60-second shift starts. A guest walks in and shows an order bubble with a patience ring and a recipe hint. Tap Espresso, then Serve: coins, XP and a heart pop. Served guests sit, then leave a cup to tap and clear. *(GDD §2, §3)*

## Challenge
Guests arrive faster as popularity grows and lose patience while you brew; slow or wrong drinks lower popularity. From level 5 the shop needs layout (walking path, seat access, comfort) and staff (wages against revenue) to keep up. VIPs from 3 stars pay double and punish failure. *(GDD §4.6–4.8)*

## Core loop
- Open the shop → brew and serve queued guests in a 60-second shift → clear used cups.
- Close → wages paid, net earnings go to the weekly leaderboard.
- Spend coins on Build and Decor, hire staff, expand the shop → bigger, faster shifts next time.

## Goal & fail state
- Reach level 30 and the Afecto Flagship; finish a week high on the leaderboard for a real voucher. *(GDD §2, §5.1)*
- No game over: a shift ends after 60 seconds; failing guests costs coins and popularity. A session feels complete when a shift closes on positive net.

## Features
<!-- Production launch scope (PRD v1.0). [x] means built in the production apps, not in the prototype. -->
- [x] Core shift: brew, serve, seat, clear, close, with the GDD formulas in `packages/core`
- [x] 3D shop world ported from the prototype (Three.js r170)
- [x] Build, Decor, expansion and staff (GDD §4.3–4.5)
- [x] Levels, XP, story chapters and popularity (GDD §2, §4.1, §4.8)
- [x] Google sign-in, unique username, cloud saves (PRD, RFC §4.4)
- [ ] Server-checked shifts and the real weekly leaderboard (RFC §5)
- [ ] Vouchers, staff redemption page and receipt codes (RFC §6)

## Avoid
- Showing a player's Google name, email or photo to anyone else. *(CLAUDE.md)*
- Guest play: sign-in is Google only. *(CLAUDE.md)*
- Stress: time pressure outside a shift. *(GDD pillar 1)*

## Out of scope
- Native iOS and Android apps. *(PRD §3.2)*
- Real-money purchases or ads. *(PRD §3.2)*
- Real-time multiplayer; visiting stays read-only. *(PRD §3.2)*
- Multiple store leaderboards. *(PRD §3.2)*
- Audio, tutorial and performance quality levels until M4. *(RFC §11)*

## Build order
1. Lock the prototype's behaviour with the 18 Playwright checks. *(RFC §10 step 1)*
2. Extract `data/`, then `core/` with unit tests, then `world/` and `ui/`, one PR each; Three.js r170. *(RFC §10 steps 2–3, M1)*
3. Google sign-in, usernames, cloud saves. *(M2)*
4. Seeded shifts, server verification, real leaderboard. *(M2)*
5. Vouchers, staff redemption, receipt codes. *(M3)*
6. Performance pass, audio, tutorial; then beta and launch. *(M4–M5)*

---
**Kill condition:** Not a prototype; the PRD's launch measures (G1–G4) and the closed beta decide.

**Who it's for / what they feel:** Afecto customers and casual players who want a cosy few minutes and a small real reward for visits they already make. *(PRD §4)*

**Games you love / don't:** *(not given)*
