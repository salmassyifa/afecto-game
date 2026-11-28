# CLAUDE.md

Afecto: Brew & Bond, a mobile-first Three.js café tycoon web game. Read `docs/` first:
the GDD is the source of truth for gameplay, the PRD for scope, the RFC for architecture and process.

## Project rules

* npm workspaces. Commands: `npm run dev`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run ci`, `npm run test:e2e`.
* `prototype/index.html` is the behaviour reference. Don't edit it; port from it.
* `packages/core` must stay deterministic and DOM-free (it runs on the server for shift replays). No `Math.random()`; use `createRng`.
* Keep the world API from the prototype: `rebuild, guestIn, guestSeat, guestOut, standUp, cup, act, busser, select`.
* Three.js is r170; the rim-light shader chunk is `opaque_fragment` (was `output_fragment` in the r128 prototype).
* Sign-in is Google only, then a username; no guest play. Never show a player's Google name, email or photo to others.
* Conventional commits; update the GDD in the same change when gameplay changes.
* Any paid service needs Afecto's approval first.

## Technology Stack

- **Engine**: Web (Vite + TypeScript, Three.js r170, Preact UI)
- **Language**: TypeScript
- **Version Control**: Git with trunk-based development
- **Build System**: Vite, npm workspaces (`apps/*`, `packages/*`)
- **Asset Pipeline**: procedural builders now; authored glTF 2.0 `.glb` with Draco later (see `assets/README.md`)

The project's own design documents live in `docs/` (GDD, PRD, RFC), not in `design/gdd/`.
Code lives in `apps/` and `packages/`, not `src/` (`engine.code_root: .` in `project.yaml`).

---

# Claude Code Game Studios

Installed from https://github.com/Donchitos/Claude-Code-Game-Studios (v1.3.0, MIT, see
`.claude/LICENSE-claude-code-game-studios`): 49 agents in `.claude/agents/`, skills in `.claude/skills/`,
hooks in `.claude/hooks/`. Where the project rules above and the framework differ, the project rules win.

## Project Structure

@.claude/docs/directory-structure.md

## Engine Version Reference

@docs/engine-reference/web/VERSION.md

## Technical Preferences

`project.yaml` at the repo root is the primary config store — engine, specialists,
naming, platform, performance, modes. Skills resolve it via `resolve_config`
(see `.claude/docs/config-resolution.md`).

## Coordination Rules

@.claude/docs/coordination-rules.md

## Collaboration Protocol

**User-driven collaboration, not autonomous execution.**
Every task follows: **Question -> Options -> Decision -> Draft -> Approval**

- Agents MUST ask "May I write this to [filepath]?" before using Write/Edit tools
  (exempt: `active.md` appends, agent memory, a subagent's new file at the path
  its orchestrating skill named; see `.claude/rules/agent-memory.md`)
- Agents MUST show drafts or summaries before requesting approval
- Multi-file changes require explicit approval for the full changeset
- No commits without user instruction
- A skipped or dismissed question is not an answer: act on nothing, re-ask in
  plain text and wait
- Started outside this file's folder? Warn first: hooks, deny rules and the
  ask-first mode load only when Claude Code starts here

See `docs/COLLABORATIVE-DESIGN-PRINCIPLE.md` for full protocol and examples.

> **First session?** Run `/start` for guided onboarding, or `/adopt` to bring this
> existing project's docs into the framework's format.

## Coding Standards

@.claude/docs/coding-standards.md

## Context Management

Read `.claude/docs/context-management.md` on demand — it is a reference, not
session context. Two of its conventions are load-bearing:

- **`production/session-state/active.md` is the session checkpoint.** The file is
  the memory, not the conversation. Read it first after any compaction, crash, or
  `/clear`.
- **Helpers in `.claude/scripts/` emit observations, never verdicts.**
