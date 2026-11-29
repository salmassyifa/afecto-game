# Adoption Plan

> **Generated**: 2026-11-28
> **Project phase**: Technical Setup (`project.yaml`)
> **Engine**: Web (Vite 6.4.6, TypeScript 5.9.3, Three.js 0.170.0, Preact 10.29.8, from `node_modules`); details not yet recorded in config
> **Template version**: v1.0+ (Claude Code Game Studios 1.3.0)
> **Workflow tier**: minimal (`modes.rigor: minimal`). GDDs, ADRs and UX specs are not expected; `design/game-brief.md` is the design record and `docs/` stays the source of truth.

Work through these steps in order. Check off each item as you complete it.
Re-run `/adopt` anytime to check remaining gaps.

**Result:** 0 BLOCKING, 1 HIGH, 2 MEDIUM, 1 LOW. The project already works with the template's skills; every gap is a setting, and no document needs rewriting. `design/game-brief.md` has all six required fields (Pitch, Core loop, Goal & fail state, Features, Out of scope, Build order).

---

## Step 1: Fix Blocking Gaps

None.

---

## Step 2: Fix High-Priority Gaps

### 2a. Engine details are not recorded

`project.yaml` has `engine.name: Web` only, and `.claude/docs/technical-preferences.md` still reads `[TO BE CONFIGURED]` for Engine, Language, Rendering and Physics. ADR skills read these; at `minimal` no ADRs are expected, so the practical impact is small, but engine-aware skills give better advice with them set.

**Fix:** `/project-settings`, using the values the project already states (CLAUDE.md, RFC §4):
- version: Vite 6.4.6 (the installed bundler); Three.js r170
- language: TypeScript
- rendering: WebGL via Three.js r170 (toon materials, inverted-hull outlines, `opaque_fragment` rim-light chunk)
- physics: none (grid and breadth-first pathing in `packages/core`)

**Time**: 5 min
- [x] Engine version, language, rendering and physics recorded (2026-11-28)

---

## Step 3: Bootstrap Infrastructure

Not on the minimal path — the brief's build order is the plan. Next: `/create-stories` (or `/dev-story` once stories exist).

---

## Step 4: Medium-Priority Gaps

### 4a. Performance budgets are not set

`performance.*` is unset in `project.yaml`, but the budgets already exist in the design: GDD §9.3 (under 60,000 triangles including outlines) and RFC §8 (Flagship draw calls from ~900 to under 250; older phones at 30 fps or more).

**Fix:** `/project-settings` — for example `performance.target_framerate: 60`, `performance.draw_call_limit: 250`, with GDD §9.3 and RFC §8 named as the source.
**Time**: 5 min
- [x] Performance budgets recorded (2026-11-28: 60 fps, 250 draw calls)

### 4b. Naming conventions are not set

`naming.*` is unset. The code already follows TypeScript norms: PascalCase classes and components (`World.ts`, `App.tsx`, `WelcomeCard.tsx`), camelCase variables and modules (`inAppBrowser.ts`).

**Fix:** `/project-settings` — `naming.classes: PascalCase`, `naming.variables: camelCase`, `naming.files: camelCase` (PascalCase for components), `naming.constants: SCREAMING_SNAKE` or `camelCase`, whichever the team prefers.
**Time**: 5 min
- [x] Naming conventions recorded (2026-11-28: PascalCase classes, camelCase variables and files, SCREAMING_SNAKE constants)

---

## Step 5: Optional Improvements

### 5a. Forbidden patterns and allowed libraries are empty

`.claude/docs/technical-preferences.md` ships them empty by design. CLAUDE.md already holds rules that fit there: no `Math.random()` in `packages/core` (use `createRng`), `packages/core` stays DOM-free, keep the world API (`rebuild, guestIn, guestSeat, guestOut, standUp, cup, act, busser, select`), any paid service needs Afecto's approval.

**Fix:** copy those rules into the Forbidden Patterns list when convenient.
**Time**: 5 min
- [ ] Forbidden patterns and allowed libraries filled in

---

## Notes outside the format audit

- `.claude/scripts/artifact-check.sh` reports two false absences for this repo: it looks for `.github/workflows/tests.yml` (CI is `.github/workflows/ci.yml`) and for `prototypes/` (the reference prototype is `prototype/`). Ignore them; they are not gaps.
- Review mode resolves to `solo` — from `modes.rigor`, unless something pins it.

---

## What to Expect from Existing Stories

There are no stories yet. When `/create-stories` writes them they will follow the template's format from the start.

---

## Re-run

Run `/adopt` again after completing Step 2 to verify all blocking and high gaps
are resolved. The new run will reflect the current state of the project.
