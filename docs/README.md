# Docs

Current pages say how the system works now. `node scripts/docs-check.mjs` (run by CI) fails when one of them names a link, a path, a pnpm script or a code name that does not exist. Nobody updates the archive pages.

## Current

| Page | What it covers |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Prompt to play, the packages, the seams, where state lives. Start here. |
| [STATUS.md](STATUS.md) | What is solid, what is weak, what is not measured. |
| [SPEC.md](SPEC.md) | The game spec: sections, vocabularies, tiers, versions, how to add a mechanic. |
| [PIPELINE.md](PIPELINE.md) | Model stages, routing, compile, game text, verification and repair, revisions, controls. |
| [PROMISES.md](PROMISES.md) | What a request can ask for, how each promise is kept or told, choices that end a game, counts. |
| [OPENWORLD.md](OPENWORLD.md) | Open worlds: the world, vehicles, crime, survival, missions, and how they are proved. |
| [FLESHOUT.md](FLESHOUT.md) | The opt-in open-world systems: exploration, life, needs and animals, jobs and property, story, cameras, the design sheet. |
| [ELEMENTS.md](ELEMENTS.md) | Gameplay elements: enemy behaviours written by a model and proved by the engine. |
| [REFERENCES.md](REFERENCES.md) | Reference cards of published games and what a new game may reuse. |
| [FEEL.md](FEEL.md) | Handling models for open worlds, side view and top view: the `spec.feel` field, how a game gets one, how to add one. |
| [HUD.md](HUD.md) | HUD kits: the designs, their map screens, the `spec.meta.hud` field, how a kit is chosen, how to add one. |
| [TELEMETRY.md](TELEMETRY.md) | Anonymous play data: what is recorded, the rules, the export, traces and briefs, the owner's page, proving the live path. |
| [ASSETS.md](ASSETS.md), [OPENWORLD-ASSETS.md](OPENWORLD-ASSETS.md) | The art library, slots, how art is matched and how more is generated. |
| [OPERATIONS.md](OPERATIONS.md) | Deploying, checking, limits, switches, request files, rollback. |
| [`variants/README.md`](../variants/README.md) | Variant sets: the `set.json` format, building, proving and publishing them. |

[design/reference-games.md](design/reference-games.md) holds the notes behind the pattern cards. A test in `packages/design` keeps its card lists in step with the code; it is internal and never reaches a prompt.

Each package has a `README.md` with its entry points, layout, invariants and commands; `packages/sim/ARCHITECTURE.md` goes deeper on the simulation. `telemetry/README.md` describes the committed play-data files. `skills/play-data/SKILL.md` takes a coding agent from a game's brief to a proved fix, and `skills/product-prose/SKILL.md` says how we write about the product, these pages included. `AGENTS.md` and `CLAUDE.md` at the root are the working rules.

## Archive

| Page | What it is |
|---|---|
| [PLAN.md](PLAN.md) | The original build plan. |
| [FEEDBACK.md](FEEDBACK.md), `feedback/` | The feedback round of 2026-12: stream notes, milestones, reviews, the replay baseline. |
| `study/` | Playthrough studies of generated games and their root causes. |

The replay gate still reads its baseline from `feedback/replay/` and the stored study bundles from `study/`; those files are data, not documentation.
