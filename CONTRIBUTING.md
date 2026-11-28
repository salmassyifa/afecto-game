# Contributing

From Technical RFC §9.

## Branches and commits

* Trunk-based: short-lived feature branches off `main`, merged by pull request with at least one
  review, squash merge.
* [Conventional commits](https://www.conventionalcommits.org/): `feat(core): add patience formula`,
  `fix(world): outline thickness on sofas`, `chore: bump three`. The changelog is generated from them.
* Scopes: `core`, `data`, `world`, `ui`, `net`, `platform`, `assets`, `redeem`, `backend`, `e2e`, `docs`.

## Rules of the codebase

* `packages/core` and `packages/data` stay pure: no DOM, no Three.js, no `Math.random()`.
  Use the seeded RNG so the server can replay a shift from its seed and input log. ESLint enforces this.
* Gameplay changes update the GDD in the same PR.
* Any rule change in `core` comes with unit tests.
* Never commit secrets. Use `.env.local` (git-ignored).

## Definition of done

* Behaviour matches the GDD (or the GDD is updated in the same PR).
* Unit tests for any rule change in `core/`.
* Screenshot tests pass on phone (400×844) and laptop (1100×800) sizes.
* No new console errors; triangle and draw-call budgets checked.
* Accessibility: tap targets ≥ 44 px, focus visible, works with reduced motion.

## Environments

| Environment | Deploy |
|---|---|
| Local | `npm run dev` |
| Preview | One per pull request, automatic |
| Staging | On merge to `main` |
| Production | Manual promotion of a tagged staging build |
