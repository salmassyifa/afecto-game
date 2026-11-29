# Afecto: Brew & Bond — Final Game Design Document

**Combined design document, graphic specification and technical specification**

| | |
|---|---|
| Version | 3.0 (final, matches the live build) |
| Date | 28 November 2026 |
| Owner | Afecto |
| Live prototype | Afecto: Brew & Bond artifact (single HTML file, Three.js r128) |
| Replaces | Brew & Bond GDD (working title), 3D Vector Graphic Spec v1 and v2 |

This document describes the game **as it is built today**. Where the original documents and the build differ, the build wins, and the change is listed in section 14 (Change log since the original documents).

---

## 1. Game overview

| | |
|---|---|
| Genre | Casual management / tycoon sim with a social, competitive layer |
| Platform | Mobile-first web game (portrait), responsive on desktop. Reached from a QR code in the store |
| Audience | Afecto customers, casual players, coffee lovers |
| Session length | 60-second service shifts, plus building and upgrade time between shifts |
| Core objective | Deepen loyalty to Afecto. Players build and run their own virtual Afecto. The best weekly players earn real discount vouchers for the physical shop |

### 1.1 Design pillars

1. **Cosy, not stressful.** A shift is short, it can be paused at any time, and the game pauses itself when the tab is hidden or a menu opens.
2. **Your shop, your way.** Layout choices matter: walking paths, seats and comfort change earnings.
3. **Grow a team.** You start alone and grow into a full crew of specialists.
4. **Real rewards.** The weekly leaderboard and receipt codes connect the game to visits to the real shop.
5. **Afecto all the way through.** Brand colours, logo, menu and warmth in every screen.

---

## 2. Narrative

The story is told in four chapters. Each chapter opens as a full-screen card when the player reaches its level, and is always readable from the **Story** sheet (tap the level badge).

| Chapter | Levels | Summary | Goal shown to the player |
|---|---|---|---|
| Prologue: The Humble Cart | Before opening | You inherit a small, rundown corner lot with one vintage espresso machine and a dream of bringing Afecto's warmth to the neighbourhood. You are cashier, barista and cleaner at once. | Open for business and serve your first guests. |
| Act I: The Solo Hustle | 1–5 | Regulars notice your care, but working alone is exhausting. Reinvest tips in seating and your first helper. | Reach level 5, expand to the Corner Café, hire a Cashier or Busser. |
| Act II: Growing the Family | 6–15 | With help at the till you focus on brewing. A local Food Blogger visits; impress them and Afecto becomes a hotspot. | Serve the Food Blogger while their patience is green, then reach the Neighborhood Bistro. |
| Act III: The Community Hub | 16–30 | Afecto is the heart of the city: musicians, students at communal tables, a full team, and competition to be Flagship of the Week. | Open the Afecto Flagship and finish a week at #1. |

The player can rename their shop on the Story sheet (24 characters max).

---

## 3. Core gameplay loop

1. **Open the shop** from the order panel. A 60-second shift starts.
2. **Guests arrive** through the door, queue at the counter and show an order bubble with a patience ring.
3. **Brew**: tap ingredients into the cup in recipe order (order does not matter for matching), then **Serve**.
4. **Seat and clear**: served guests sit if a free seat exists, then leave a used cup that must be cleared before the seat can be reused.
5. **Close**: the shift ends, staff wages are paid, and net earnings go to the weekly leaderboard.
6. **Grow**: spend coins on Build and Decor items, hire staff and expand the shop in Upgrades, check Rewards.

---

## 4. Game systems

### 4.1 Levels and XP

* Max level: **30**.
* XP needed for level *n* → *n*+1: `round(100 × 1.1^(n−1))`.
* XP per drink you serve yourself: `10 + 3 × (number of ingredients)`. Drinks served by baristas give half.
* Each level-up shows a card listing what unlocked (drinks, staff roles, expansion). Chapter levels show the story card instead.

### 4.2 Menu and recipes

| Drink | Recipe | Unlock level | Base price (coins) |
|---|---|---|---|
| Espresso | Espresso | 1 | 30 |
| Americano | Espresso + Hot water | 1 | 35 |
| Latte | Espresso + Steamed milk + Foam | 2 | 45 |
| Iced Coffee | Ice + Espresso + Hot water | 5 | 40 |
| Cortado | Espresso + Steamed milk | 7 | 40 |
| Cappuccino | Espresso + Foam + Foam | 8 | 45 |
| Mocha | Espresso + Chocolate + Steamed milk + Foam | 12 | 55 |
| Flat White | Espresso + Espresso + Steamed milk | 14 | 50 |
| Afecto House Special | Espresso ×2 + Caramel + Steamed milk + Foam | 18 | 70 |
| Iced Caramel Latte | Ice + Espresso + Caramel + Steamed milk | 22 | 60 |
| Honey Latte | Espresso + Honey + Steamed milk + Foam | 25 | 60 |

Ingredients unlock at: Espresso, Hot water and Steamed milk (1), Foam (2), Ice (5), Chocolate (12), Caramel (18), Honey (25). The cup holds up to 6 layers. Up to level 8 the order panel shows the recipe as a hint.

### 4.3 Shop tiers and expansion

| Tier | Name | Grid | Unlocks at | Expansion fee | Staff cap (incl. you) | New content |
|---|---|---|---|---|---|---|
| 1 | Kiosk | 4×4 | Level 1 | — | 1 | Basic espresso, small tables, stools, lamps, art |
| 2 | Corner Café | 6×6 | Level 5 | 500 | 3 | Cashier, Busser, Iced Coffee, plants, street window |
| 3 | Neighborhood Bistro | 8×8 | Level 10 | 2,000 | 5 | Baristas, pastry display, sofas, hanging plant |
| 4 | Afecto Flagship | 12×12 | Level 20 | 6,000 | 8 | Floor Manager, communal tables, patio tables, live music stage |

Expanding keeps every item in the same row and column. If an item would land on the new door tile, it is refunded.

### 4.4 Shop building and layout (Build and Decor)

* **Build** sheet: seating and service items. **Decor** sheet: lamps, art and plants. Both include a **Remove** tool (50% refund).
* Pick an item, then tap a floor tile in the 3D shop. Row 0 is the counter and the bottom-centre tile is the door; neither can be built on.
* Building is only allowed when the shop is closed. If a shift is open (paused), the sheet shows **Close shop and decorate**.
* **Walking path:** the game checks for a path from the door to the counter row. In build mode, path tiles are tinted sage. If there is no path, service is 40% slower and patience is 33% shorter, and a warning appears.
* **Seat access:** every seat item needs at least one free path tile beside it. Boxed-in items get a terracotta outline and give no seats.

| Item | Category | Cost | Comfort | Seats | Needs tier | Notes |
|---|---|---|---|---|---|---|
| Small table (2 wooden chairs) | Build | 40 | +2 | 2 | 1 | |
| Bar stool | Build | 20 | +1 | 1 | 1 | |
| Warm lamp | Decor | 35 | +3 | — | 1 | |
| Wall art easel | Decor | 60 | +5 | — | 1 | |
| Monstera plant | Decor | 30 | +4 | — | 2 | |
| Lounge sofa | Build | 120 | +8 | 2 | 3 | |
| Pastry display | Build | 150 | +3 | — | 3 | +30% pastry sales |
| Communal table | Build | 160 | +4 | 4 | 4 | |
| Patio table (umbrella) | Build | 100 | +6 | 2 | 4 | |
| Live music stage | Build | 400 | +20 | — | 4 | Musician plays while the shop is open |

A new player starts with 150 coins, one small table, one stool and one plant.

### 4.5 Staff and roles

You (the Solo Owner) are always on duty. Hire fee = wage × 12. Wages are paid per shift at closing, prorated if you close early.

| Role | Unlocks | Wage / shift | Max | Effect |
|---|---|---|---|---|
| Cashier | Level 5 | 15 | 1 | +15% guest patience |
| Cleaner / Busser | Level 5 | 10 | 1 | Clears one used seat every 2 s; walks to the table |
| Junior Barista | Level 10 | 25 | 2 | Serves an order every 9 s; 12% mistakes |
| Senior Barista | Level 10 | 40 | 1 | Serves an order every 5 s; 2% mistakes |
| Pastry Chef | Level 15 | 35 | 1 | Guests buy pastries when they leave (more with comfort and a pastry display) |
| Floor Manager | Level 15 | 45 | 1 | All staff work 25% faster; +10% patience; walking speed +30% |

Baristas always leave the order you have selected to you, unless your cup is empty.

### 4.6 Guests, patience and traffic

* Queue: up to 4 guests. A new guest arrives only if the queue is shorter than the number of free seats, but there is **always room for one take-away guest**, so the shop never goes empty.
* Arrival interval: `max(1.2, 4.2 − 0.55 × popularity)` seconds, ±20%.
* Patience: `max(12, 22 − 0.25 × level)` seconds × Cashier 1.15 × Manager 1.1 × (no path 0.67), scaled by drink complexity, +2 s. VIPs have 15% less.
* Seated time: `min(14, 5 + comfort / 12) + 3` seconds. Then the guest leaves a cup with a **Tap to clear** label.
* If a guest's patience runs out they leave ("Too slow!") and popularity drops.

### 4.7 Earnings formula

```
total = (base price + speed tip + comfort bonus) × VIP multiplier × receipt boost
speed tip     = base × 20–50% (only while patience > 60%; ×1.1 with the Golden Espresso Machine)
comfort bonus = base × min(50%, comfort / 150)
VIP multiplier = 2 for VIP guests
receipt boost  = 2 while a 2-hour double-earnings boost is active
```

* Second sales when a guest leaves: with a Pastry Chef, chance `min(75%, 20% + comfort/200)` (×1.3 with a pastry display) of a 25-coin pastry plus comfort bonus. Without a chef, comfort ≥ 30 gives a `comfort/300` chance of a 20-coin extra.
* Wrong drinks are refunded (no coins) and lower popularity.

### 4.8 Popularity and VIPs

* Popularity (1–5 stars) = `1 + 0.4 × tier + min(1.5, comfort / 60) + 1.2 × satisfaction + VIP boost`.
* Satisfaction is the average of the last 20 outcomes (served green = 1, served late = 0.5, lost or wrong = 0).
* VIPs (Coffee Critic, Influencer, Food Blogger) appear from 3 stars and pay double. Serving them while green raises popularity; failing lowers it. The boost decays 30% each shift.
* **Food Blogger event:** reaching level 6 guarantees a Food Blogger visit. Serving them in time sets "Afecto is a local hotspot".

### 4.9 Shifts and pause

* A shift lasts 60 seconds. Pause by tapping the timer pill; resume from the order panel.
* The game auto-pauses when the tab is hidden or any sheet opens.
* The closing card shows guests served, revenue, wages and net.

---

## 5. Social and competitive features

### 5.1 Afecto Weekly Leaderboard

* Ranks **net weekly earnings** (revenue minus wages). Resets Monday 00:00 local time.
* Prototype: 79 simulated branch owners whose scores grow through the week; the live game needs a shared server (see PRD and RFC).

| Rank | Reward |
|---|---|
| #1–3 | 50% off any drink or food |
| #4–10 | 25% off voucher |
| #11–50 | 10% off, or a free topping or upsize |

At rollover the player gets a voucher code (AFC-XXXX) to show at the counter.

### 5.2 Visiting and liking

Players can visit any shop on the leaderboard (read-only floor plan) and Like it: +15 coins each, up to 5 Likes a day.

### 5.3 Receipt boosts (online-to-offline)

Scan the QR on a real Afecto receipt to enter a code (AFC-XXXX), up to 2 a day. Choose one perk:

* **2-hour double earnings**, or
* **Golden Espresso Machine** (permanent, once): +15 comfort and +10% speed tips, shown in gold on the back bar.

---

## 6. Visual direction ("Illustrated 3D vector")

### 6.1 Camera and layout

* Orthographic camera, true isometric (45° azimuth, ~35.26° elevation), auto-fitted to the screen with room for the HUD.
* **Cutaway architecture:** walls only on the back (−Z) and left (−X) edges.
* **Staff area:** a 1-tile-deep work strip between the front counter and the back wall. The espresso machine, grinder and cup shelf sit on a back bar against the wall so staff are never hidden.
* **City block:** the shop sits on a street corner. Roads with lane markings and a crosswalk run in front (+Z) and to the right (+X), with cars driving past. Behind and to the left, lots alternate between apartment buildings, small parks (trees, flower bushes, benches, ponds) and cottages with pitched roofs, on a grass ground. Only low items (trees, bushes) sit across the street so nothing blocks the view into the shop. A chalk **Afecto A-frame sign** stands on the sidewalk by the door.

### 6.2 Brand palette

| Role | Hex | Usage |
|---|---|---|
| Warm cream / light tile | `#F4ECE1` / `#EAE6E1` | Background, floor tiles |
| Card ivory | `#FFFDF9` | Countertop accents, order bubbles, chef coat |
| Dark espresso ink | `#3B2F2F` (UI) / `#3E2723` (3D outlines) | HUD pills, typography, ink outlines |
| Terracotta roast | `#C85A32` | Beanie, owner apron, wall trim, primary CTA |
| Sage leaf | `#5D8A66` | Student hoodie, cashier apron, plants, positive patience |
| Golden crema / warm wood | `#E6B85C` / `#C69C6D` | Worker sweater, wood furniture, coins, stars |
| Denim slate | `#5B7C99` | Casual visitor jacket, level shield |
| Coral heart | `#E05A6D` | Satisfaction heart |

### 6.3 Shading, outlines and lighting

* **Ink outlines** on every character, furniture piece, cup and wall edge: inverted-hull back-face mesh in `#3E2723`, sized to a constant ~4 cm world thickness per axis (keeps outlines even on long and thin parts).
* **3-step toon ramp** (soft warm shadow, midtone, warm highlight) plus a **rim light** on upward-facing edges (hair, shoulders, tabletops).
* Lights: 1 ambient `#FFF6EA` at 0.72, 1 directional `#FFFDF8` at 0.78, soft PCF shadows, 1024×1024 shadow map. These are the prototype's display-space values (r128, no colour management). The production build (Three.js r170) runs with colour management on (sRGB output, linear lighting). There, the same look uses ambient 0.485 (0.72^2.2) and toon ramp steps 0, 80, 168 (the prototype used 0, 48, 92). Sun stays at 0.78. Intensities are scaled by π for r155+ physical light units (`apps/game/src/world/config.ts`).
* **Contact shadows** (baked-AO style): soft radial decals under every character, table, plant, pastry case and along the counter.
* Glass (pastry case, windows) uses flat semi-transparent materials at 0.6–0.65 opacity.

### 6.4 Characters

One shared humanoid (legs, torso, arms, large head with eyes, brows, blush, smile and ears), dressed per archetype. Customers are assigned in rotation.

**Customer archetypes**

| Archetype | Outfit | Props | Seated action |
|---|---|---|---|
| The Student | Sage hoodie, jeans, green sneakers, messy hair | Backpack, book | Reads an open book |
| The Remote Worker | Golden sweater, glasses | Laptop | Types on an open laptop |
| The Coffee Enthusiast | Terracotta beanie, striped top, long hair | Tote bag, Afecto takeaway cup | Sips |
| The Casual Visitor | Denim jacket over white tee, olive trousers | — (hands clasped idle) | Sips |
| The Businessperson | Charcoal blazer, white shirt | Briefcase, wristwatch (checks watch idle) | Sips |

VIP guests wear a small gold crown.

**Staff archetypes**

| Role | Outfit | Props | Work animation |
|---|---|---|---|
| Solo Owner ("You") | Casual tee, terracotta Afecto apron | — | Brew, take orders, clear tables |
| Cashier | Striped top, sage Afecto apron, hair bun | POS tablet | Tapping POS when a guest arrives |
| Cleaner / Busser | Charcoal tee, brown cap, tool apron | Spray bottle, towel, bussing cart | Walks to the table and wipes |
| Junior Barista | Cream tee, tan apron | Tamper | Tamping |
| Senior Barista | Rolled-sleeve shirt, dark leather Afecto apron, beard | Milk pitcher | Pouring latte art |
| Pastry Chef | White double-breasted coat, toque | Tongs, croissant tray | Plating pastries |
| Floor Manager | Dark blazer and trousers | Clipboard, tablet | Reviewing clipboard; runs |

Every staff member has a floating **name tag** that turns gold while they work.

### 6.5 Animations (procedural)

Idle (breathing bob plus role micro-pose), Walk, Run (Manager and Busser), Use_POS, Clean_Table, Brew_Junior (tamp), Brew_Senior (pour), Prep_Pastry, Sit_Drink, Sit_Read, Sit_Work, Play (stage musician), plus pop-in on arrival and shrink-out on exit.

### 6.6 In-world indicators

* **Order bubble:** ivory card, dark border, hard shadow. Shows a **circular patience ring** around a layered cup icon, the drink name and the archetype (or VIP label). The ring goes sage → gold → terracotta. The selected order gets a terracotta border.
* **Satisfaction pop-up:** cream badge with a coral heart ("Enjoying", "Thanks!").
* **Problem pop-ups:** "Too slow!" and "Wrong order!" in terracotta.
* **Tap to clear** labels over used cups; staff name tags.

---

## 7. UI and HUD

* Fonts: **Fredoka** (display) and **Plus Jakarta Sans** (UI).
* Cards and buttons: 2.5 px ink border, rounded corners, hard shadow `0 3px 0`.
* **Top HUD** (dark espresso pills with a top bevel highlight):
  * Level shield (denim slate) with level number, shop name, XP bar and "XP x / y". Tap for Story.
  * Weekly pill with net earnings and rank. Tap for Rewards.
  * Coins, popularity star with bar, comfort leaf.
  * During a shift: timer pill with pause icon and shift revenue (tap to pause); 2× earnings chip when active.
* **Order panel** (bottom, ivory card): current order, recipe hint, patience %, cup preview, 8 ingredient buttons, Serve and Empty, and a collapsible menu. When closed it shows **Open for business**; when paused, **Resume** and **Close the shop**.
* **Dock** (dark espresso buttons with bold outlined icons): **Build**, **Decor**, **Upgrades** (staff count badge), **Rewards**.
* **Sheets** open below the order area on phones and as a 410 px side panel on screens ≥ 980 px.
* Toasts at the top, modals for level-ups, story, closing and perks.

---

## 8. Audio direction (not yet built)

Lo-fi background music, espresso hiss, grinder, gentle chatter and a door chime when guests enter. Planned for the next phase with a mute toggle.

---

## 9. Technical specification

### 9.1 Platform and stack

* Single self-contained HTML file. No build step.
* **Three.js r128** from cdnjs. Fonts from Google Fonts.
* Falls back to a 2D SVG floor plan if WebGL is unavailable. The 2D plan is also used to show other players' shops.

### 9.2 World units and grid

* 1 unit = 1 metre = 1 floor tile. +Y up, +Z toward the street.
* Cell `i` maps to `x = (i mod n) − (n−1)/2`, `z = floor(i / n) − (n−1)/2`.
* Pivot of every item at its base centre. Seat anchors are stored per item (position, facing, seat height, cup spot).
* Guests path-find with breadth-first search over free tiles (rows 1+) from the door.

### 9.3 Rendering budgets (measured)

| Scene | Triangles (incl. outlines) | Draw calls |
|---|---|---|
| Kiosk, opening state | ~22,000 | ~300 |
| Flagship 12×12, full staff, guests, city | ~56,500 | ~900 |
| Spec ceiling | < 60,000 | — |

Measures in place: geometry and material caches, city geometry merged per material, city meshes do not cast shadows, the render loop stops when the tab is hidden, pixel ratio capped at 2.

### 9.4 Assets

All models, characters, textures (sign, menu board, apron logo, A-frame chalk sign, contact-shadow gradient) are generated in code. There are no external model files. The character builder, props and animation states map one-to-one to the spec's `.glb` archetypes and clips, so authored Draco-compressed `.glb` files can replace them later (see the RFC).

### 9.5 Saving

* Progress is saved in browser `localStorage` (`afecto-brew-bond-v2`) after every change, plus the host's hot-reload snapshot when available.
* Week and day rollover run on load and every minute.

---

## 10. Progression and economy milestones

| Milestone | Typical level | Coins needed | What changes |
|---|---|---|---|
| First shift | 1 | 0 | Solo founder, 4×4 kiosk, 3 seats |
| Corner Café | 5 | 500 | Cashier or Busser, Iced Coffee, plants, window |
| Food Blogger | 6 | — | Act II begins |
| Neighborhood Bistro | 10 | 2,000 | Baristas, sofas, pastry display |
| Specialists | 15 | 420–540 hire fees | Pastry Chef, Floor Manager |
| Act III | 16 | — | Community hub chapter |
| Afecto Flagship | 20 | 6,000 | Communal and patio tables, music stage |
| Max level | 30 | — | Honey Latte (25), full menu |

---

## 11. Accessibility and comfort

* Tap targets at least 44 px; focus outlines; reduced-motion support for UI transitions.
* Shifts pause automatically; no time pressure outside a shift.
* Status messages are announced to screen readers through a live region.

## 12. Known limitations of the prototype

* Leaderboard rivals are simulated; receipt codes are accepted locally (any new AFC-code works).
* Progress lives on one device only.
* No audio yet.
* Draw calls at the largest shop are high for older phones (not yet tested on a real low-end phone).

## 13. Glossary

**Comfort**: total comfort points of placed items (plus 15 for the Golden machine). **Popularity**: 1–5 stars driving guest traffic and VIPs. **Net**: shift revenue minus wages. **Path tile**: a free tile reachable from the door.

## 14. Change log since the original documents

| Area | Original | Now |
|---|---|---|
| Visual style | 2.5D illustrated | Full 3D isometric toon-shaded diorama with ink outlines |
| Store layout | Counter against the back wall | Front counter plus a staff work strip and back bar |
| Surroundings | Not specified | Street-corner city block with roads, cars, parks, cottages and apartments |
| Characters | Generic guests | 5 customer archetypes and 7 staff archetypes from the character sheets |
| Patience indicator | Bar | Circular ring in the order bubble |
| Busser | Abstract timer | Walks to tables, wipes, has a bussing cart |
| Staff visibility | Not specified | Name tags with working state |
| Guest flow | Guests stopped when seats were dirty | One take-away guest always allowed; Tap to clear labels |
| Dock | Open/Pause, Decor & Layout, Team & Expand, Rewards, Story | Build, Decor, Upgrades, Rewards; Story from level badge; pause from timer |
| HUD | Ivory cards | Dark espresso pills, level shield, popularity bar |
| Decorating during a shift | Silently blocked | "Close shop and decorate" button |
