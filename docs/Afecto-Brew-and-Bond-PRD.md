# PRD — Afecto: Brew & Bond (v1.0 launch)

| | |
|---|---|
| Status | Draft for review |
| Date | 28 November 2026 |
| Owner | Afecto (product), development team (TBD) |
| Related | Final GDD (`Afecto-Brew-and-Bond-Final-GDD.md`), Technical RFC (`Afecto-Brew-and-Bond-Technical-RFC.md`) |

---

## 1. Summary

Afecto: Brew & Bond is a mobile-first web game where Afecto customers build and run their own virtual Afecto. The best players each week earn real discount vouchers, and real receipts unlock in-game boosts. A playable single-player prototype exists today. This PRD defines what is needed to launch it to real customers: registration with a Google account and a unique username, a real shared leaderboard, secure vouchers and receipt codes, and production-quality assets and performance.

## 2. Problem and opportunity

* Afecto has loyal customers but few reasons for them to engage with the brand between visits.
* Paper or points-based loyalty is easy to ignore. A cosy, competitive game gives a daily reason to think about Afecto.
* Receipt codes and redeemable vouchers turn play into visits, and visits into play.

## 3. Goals and non-goals

### 3.1 Goals

| # | Goal | Measure |
|---|---|---|
| G1 | Drive repeat store visits | % of players who redeem at least one voucher or receipt code per month |
| G2 | Build a habit | Day-7 retention, average shifts per player per week |
| G3 | Strengthen brand affinity | Post-play survey score; share of players who rename their shop and Like other shops |
| G4 | Keep rewards fair and safe | Zero successful voucher fraud; voucher cost within the monthly budget |

### 3.2 Non-goals for v1.0

* Native iOS and Android apps (web only, installable as a home-screen app later).
* Real-money purchases or ads.
* Real-time multiplayer (visiting stays read-only).
* Multiple store locations with separate leaderboards (one leaderboard for all players).

## 4. Target users

| Persona | Need | What they do in the game |
|---|---|---|
| Regular customer (primary) | Small rewards for visits they already make | Scans receipts, plays a few shifts, checks rank |
| Competitive player | Status and top rewards | Optimises layout and team, plays daily to stay top 10 |
| Casual visitor | Something fun while waiting for a drink | Scans the QR at the counter and plays a shift |
| Store staff | Simple, fast redemption | Validates a voucher code at the till |

## 5. User stories

**Onboarding**

1. As a new player, I scan a QR in the store, tap **Continue with Google**, choose my own username, and start my first shift in under a minute.
2. As a player, my username is how other players and Afecto staff identify me: on the leaderboard, on shop visits and on my vouchers.
3. As a returning player, I sign in with the same Google account on any phone and my shop is exactly where I left it.
4. As a player, I can change my username once every 30 days if it is free.

**Core play**

5. As a player, I open my shop, serve guests by building drinks, and see coins, tips and patience clearly.
6. As a player, I can pause at any time and the game pauses itself when I switch apps.
7. As a player, I build seating and add decor to raise comfort and popularity.
8. As a player, I hire staff and see them working in my shop.
9. As a player, I expand my shop through four tiers and follow the story.

**Social and rewards**

10. As a player, I see my real rank against all real players this week and how many coins I need for the next reward tier.
11. As a player, I get a voucher code when the week ends if I finish in the top 50.
12. As a player, I enter the code from my receipt and pick a boost, and each code works only once.
13. As a player, I visit and Like other players' shops.

**Store operations**

14. As a barista, I enter or scan a voucher code at the till and see whether it is valid, which username it belongs to, what it gives, and that it is now used.
15. As the owner, I see weekly numbers: players, shifts, vouchers issued and redeemed, receipt codes used.

## 6. Requirements

Priority: **P0** must ship in v1.0, **P1** should ship, **P2** later.

### 6.1 Game client

| ID | Requirement | Priority | Status in prototype |
|---|---|---|---|
| C1 | All gameplay in the Final GDD sections 3–4 | P0 | Done |
| C2 | 3D isometric shop, characters and city per GDD section 6 | P0 | Done (procedural) |
| C3 | HUD, order panel and dock per GDD section 7 | P0 | Done |
| C4 | Phone portrait and desktop layouts | P0 | Done |
| C5 | 2D fallback when WebGL is unavailable | P0 | Done |
| C6 | Audio: lo-fi music and shop sounds, with a mute toggle | P1 | Not started |
| C7 | Authored `.glb` characters and hero props per the art spec | P1 | Not started (procedural stand-ins) |
| C8 | First-shift tutorial with pointers | P1 | Partial (story cards and recipe hints) |
| C9 | Home-screen install (PWA) and offline play of shifts | P2 | Not started |
| C10 | Language support (English first; others later) | P2 | English only |

### 6.2 Registration, sign-in and identity

Players **must register before playing**. Registration uses **Google sign-in** only, followed by choosing a **username** that identifies the player everywhere in the game.

| ID | Requirement | Priority |
|---|---|---|
| A1 | First screen is a welcome card with **Continue with Google** (Google Identity Services, OAuth 2.0 / OpenID Connect). No guest play | P0 |
| A2 | After the first Google sign-in, the player chooses a username before the Prologue starts | P0 |
| A3 | Username rules: 3–20 characters; letters, numbers, `_` and `.`; must start with a letter; unique ignoring upper/lower case; checked live while typing | P0 |
| A4 | Usernames are moderated: reserved words (Afecto, admin, staff…), block list for offensive words, and a Report button on shop visits | P0 |
| A5 | The username is the player's public identity: leaderboard, shop visits, Likes, and the name shown to staff when a voucher is redeemed. The Google name, email and photo are never shown to other players | P0 |
| A6 | Shop name (e.g. "My Afecto") stays separate and editable; username can be changed once every 30 days | P1 |
| A7 | Progress is saved to the account in the cloud, with a local copy for offline shifts; the same Google account restores it on any device | P0 |
| A8 | Session stays signed in on the device until sign-out; sign-out and "delete my account" are in Settings | P0 |
| A9 | Data export and account deletion (removes username, progress, unused vouchers) | P0 |
| A10 | Players under the minimum age for Google accounts in their country can't register (Google enforces this) | P0 |

### 6.3 Leaderboard and vouchers

| ID | Requirement | Priority |
|---|---|---|
| L1 | Server-side weekly leaderboard of net earnings, reset Monday 00:00 store time | P0 |
| L2 | Shift results are checked on the server (see RFC) so scores can't simply be typed in | P0 |
| L3 | Voucher codes issued automatically to ranks 1–50 at rollover | P0 |
| L4 | Vouchers are single-use, tied to the account, and expire after 14 days | P0 |
| L5 | Staff redemption page (PIN-protected) that validates and marks a voucher used | P0 |
| L6 | Visit and Like other shops (+15 coins, 5 a day) using real shop layouts | P1 |
| L7 | Weekly results notification (email or web push) | P1 |

### 6.4 Receipt codes

| ID | Requirement | Priority |
|---|---|---|
| R1 | The POS prints a unique, single-use code (QR plus AFC-XXXX text) on each receipt | P0 |
| R2 | The server checks each code once, within 7 days of purchase, 2 per account per day | P0 |
| R3 | Perks: 2-hour double earnings, or the Golden Espresso Machine (once per account) | P0 |

### 6.5 Admin and analytics

| ID | Requirement | Priority |
|---|---|---|
| D1 | Owner dashboard: weekly active players, shifts, vouchers issued and redeemed, receipt codes used | P1 |
| D2 | Ability to change reward tiers and voucher budget without a code release | P1 |
| D3 | Privacy-friendly event analytics (no third-party ad trackers) | P0 |

## 7. Non-functional requirements

| Area | Target |
|---|---|
| Performance | 60 fps on a mid-range phone at the Kiosk; at least 30 fps at the Flagship. Scene under 60,000 triangles. First playable load under 4 MB and under 3 s on 4G |
| Availability | Leaderboard and redemption 99.5% monthly |
| Security | Server-checked scores; signed, single-use codes; rate limits; staff PIN on redemption |
| Privacy | Minimal data: Google account ID and email (private), username (public), game progress. Clear consent and deletion |
| Accessibility | 44 px tap targets, readable contrast, reduced-motion respected, pause always available |
| Brand | Afecto palette, fonts and logo as in the GDD |

## 8. Success metrics (first 3 months)

| Metric | Target (proposal) |
|---|---|
| Players who complete registration after opening the game | 60% |
| Day-7 retention of signed-up players | 30% |
| Weekly active players | 500 |
| Vouchers redeemed in store / vouchers issued | 40% |
| Receipt codes entered per week | 300 |
| Fraudulent voucher redemptions | 0 |

These targets are placeholders to be confirmed with Afecto.

## 9. Release plan

| Phase | Scope | Exit criteria |
|---|---|---|
| 0. Prototype (done) | Single-player game, simulated leaderboard, local codes | Owner sign-off on gameplay and look |
| 1. Closed beta | Google registration and usernames, server leaderboard, voucher issue and redemption, receipt codes from a test batch | 50 staff and regulars play 2 weeks; redemption works at the till |
| 2. Soft launch | Real POS receipt codes, audio, tutorial, analytics, performance pass on real phones | Metrics tracked; no critical bugs for 1 week |
| 3. Launch | In-store QR signage, posters, social posts | Go decision by Afecto |
| 4. After launch | Authored `.glb` assets, PWA install, seasonal events and menu items | Based on data |

## 10. Dependencies

* POS provider support for printing unique codes or QR on receipts.
* A hosting and database choice (needs Afecto's approval of any paid service).
* A Google Cloud project with an OAuth client ID and a consent screen (app name, Afecto logo, privacy policy and terms URLs).
* Store staff training for voucher redemption.
* Final reward budget and voucher terms from Afecto.
* Optional: 3D artist for `.glb` characters and props.

## 11. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Cheating on scores to win vouchers | Server-side shift validation, plausibility caps, one Google account per player, manual review of top 3 |
| Required sign-in scares off casual visitors | One-tap Google sign-in, a short welcome card explaining the rewards, username step under 30 seconds |
| Offensive or impersonating usernames | Reserved-word and block lists, Report button, staff can rename or ban |
| Voucher cost higher than expected | Budget cap and adjustable tiers (D2); vouchers expire |
| Low retention after novelty | Weekly reset, story chapters, seasonal menu items |
| Performance on old phones | Quality setting (no shadows, fewer city props), tested device list |
| POS can't print unique codes | Fallback: barista hands a daily code card, limited per account |

## 12. Open questions

1. Which POS system does Afecto use, and can it print a unique code per receipt?
2. Voucher terms: single item only? Minimum spend? Valid at all locations?
3. Monthly reward budget?
4. ~~Email or phone number for sign-in?~~ Decided: Google sign-in with a player-chosen username.
5. Is a paid hosting plan acceptable, and at what monthly limit?
6. Should players at different Afecto locations compete together or separately?
