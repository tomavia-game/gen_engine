# The feedback round (2026-12-14)

This round closes the loops around generation: models are measured, games learn from the games before them, playtests behave like people, real play is recorded, and a finished game can still be changed. It also widens what a game can show and how it handles, and ends with a study of freshly generated games whose defects are traced to their causes and fixed.

This document is the round's design and record. The working protocol for agents is [feedback/README.md](feedback/README.md); each stream keeps its own notes in [feedback/streams/](feedback/streams/); the spend ledger is [feedback/LEDGER.md](feedback/LEDGER.md); who runs what is in [feedback/ROSTER.md](feedback/ROSTER.md).

## The request, in the owner's words

1. Create evals for different models in terms of visuals and element combination. Test out different OpenAI and Anthropic models by creating visuals and combining existing visuals for games. The evals should be on a separate part of the site with different categories like cost, visual complexity, speed in generation, speed in combination, number of bugs. Stick to deterministic qualities; where a quality cannot be measured in code, have Fable judges judge it.
2. Improve the combination of visuals, mechanics and the planning process that finds whether new visuals need to be generated for a game. In "Heat Run" there is no visual for a car being blown up, so it is just rotated, and the mechanics are quite janky. Mimic existing games more closely (research how other games do it, not only AI-generated ones). Let a user edit the controls before a game is generated and after.
3. Let a user revise a game after it is fully generated: the edit changes the game in place and the user is told when it is done. At most three edit prompts per game for now.
4. After generating new visuals across lacking categories (expand to new areas; open worlds are still weak and limited), generate 10 to 15 games across various concepts and types, do full playthroughs, document every issue of every game in a doc per game, create GitHub issues, then put fixing agents on them and document the root causes so similar issues do not happen again.
5. Make the library functional as references for future games. Every created game goes to the gallery automatically. When a new game is generated, a system checks the existing games for visuals, combinations and code that can be used, while preserving and prioritising what the user wants. Storylines are always new. If games are not similar enough, use nothing rather than give a bad result.
6. Improve the playthrough bots. They play almost perfectly, so a game can be called solvable without accounting for a human getting used to the controls, not understanding the next step, taking longer at each step and not playing perfectly. This produced an almost unbeatable boss in "Bit Bounce". The user chooses the difficulty before generation, and the playtests adjust to it.
7. For every game made by any user, track how people play: movement, where they get stuck, what they play more than once, which missions stop them. Store it in files in the codebase so future games improve from it. It is not personalised; it is a way to collect human data on how these games are played.
8. Rotate the SubQ Savant key and put it in the environment so the site has a working "generate with SubQ" switch for people to test generation with different models.

Everything is documented as it is built, agents keep each other informed so nothing that works today is lost, and everything is on `main` and the live site at the end.

## Owner decisions for this round

- **Spend ceiling: $300** for model and image calls (allocations in the ledger). Stop at the ceiling.
- **Deploys at tested milestones.** A milestone passes the full suite and the open-world acceptance run before it goes to `main`. The study's games are made and played on the live site.
- **SubQ on the live site** needs the repository secret `SUBQ_API_KEY`, which only the owner can set; the workspace key was rotated on 2026-12-14.
- **Claude runs go through GitHub Actions** (the repository's Anthropic secret) or the live site. The build workspace has no Anthropic key and cannot hold one. OpenAI and SubQ run directly.
- **Defaults taken by the lead** (the owner was told and can change them): controls are rebindable on the design sheet before generation and in the pause menu after, the creator's layout is saved with the game and each player's changes in their browser; only the creator revises a game, three prompts per game, each one a new bot-verified version; every finished game is published automatically, mature games keep their tag and notice, old test drafts stay unpublished; play tracking is anonymous (no accounts, no IPs, a notice on the play page), raw events stay in AWS and compact summaries are committed to the repo by a workflow.

## Streams

Ten streams, each led from its own cloud session with Opus workers on that session's machine. The lead session integrates.

| Stream | Branch suffix | Request | Owns |
|---|---|---|---|
| A evals | `-evals` | 1, 8 | A new `packages/evals`, results under `evals/`, the `/evals` part of the site, the evals workflow, model choices and the SubQ switch |
| B visuals | `-visuals` | 2 | The visual plan stage in the pipeline, visuals for every state a mechanic can put something in (wrecks, fire, explosions), the presentation coverage test, both renderers' effects |
| C mechanics | `-mechanics` | 2 | Research on how shipped games handle each mechanic the engine has, a parity checklist with tests, the sim fixes (driving, collisions, destruction, combat feel) |
| D controls | `-controls` | 2 | `spec.controls`, the controls section of the design sheet, rebinding in the pause menu, hints that follow the bindings |
| E revise | `-revise` | 3 | `runRevision`, the revise route and job, the Revise panel on the play page, the limit of three |
| F gallery | `-gallery` | 5 | Automatic publishing, the one function that publishes a version, reference cards for published games, the reference check during generation |
| G difficulty | `-difficulty` | 6 | The human model for the bots, acceptance and balance per difficulty, difficulty on the design sheet, the Bit Bounce boss |
| H telemetry | `-telemetry` | 7 | The event schema, the collector in the player, the route and storage, the export of summaries into `telemetry/`, the consumers |
| I art | `-art` | 4 | The library audit and the new art; the only writer of `library/` |
| J study | `-study` | 4 | The playthrough harness, the study rounds, a doc per game in `docs/study/2026-12-14/`, GitHub issues, root causes |

Branches are `claude/dazzling-turing-xmvez6<suffix>`; the integration branch is `claude/dazzling-turing-xmvez6`.

## Where the streams meet

These are decided here so streams do not diverge. A change to one of them is announced to the lead before it is pushed.

1. **One way to publish a version.** F owns a single server function that turns a finished bundle into the next published version of a game. Job completion (automatic gallery), E's revisions, D's "save as this game's controls" and G's re-balance of a published game all call it. F lands it first; the others build on it.
2. **The design sheet is data.** It is rendered from `Job.questions`. G's difficulty is an ordinary question in the Play group, always present. D adds one optional field to `StartJobRequest` and its own component. Nobody restructures the sheet.
3. **Destruction and damage.** C owns the simulation's states and events (what a vehicle or an object goes through when it is hit, burns, blows up and lies wrecked). B owns how each state and event looks and sounds in every renderer, and a coverage test that fails when a `SimEvent` kind or a visible state has no presentation. I makes the art B asks for.
4. **State visual slots.** B defines the slot keys for state visuals (additive in `packages/spec/src/slots.ts`) and what each picture must show. I generates them. The runtime derives a stand-in from the base sprite when a bundle has no art for a state, so games published before this round are fixed too.
5. **Play data.** H owns the event schema and the files in `telemetry/`. G reads a calibration file (how long people take and how often they fall, against the bot) when it exists. F may rank reference games by how people fared in them. A may chart it. Each consumer works with the file absent.
6. **Contracts are additive.** Each stream puts its own types in a new file under `packages/spec/src/` and touches `spec.ts`, `api.ts`, `pipeline.ts` and `sim.ts` with single optional fields only.
7. **The default path changes only on purpose.** A stream whose change alters the default models' prompts, schemas or compiled spec re-records `packages/pipeline/src/elements/identity.test.ts` in its own branch and says so in its notes; the lead re-records once more after merging. A context block that is empty (no references, no lessons) must leave every request byte-identical.
8. **Stream leads fix what the study finds in their area.** J routes each issue through the lead session to the stream that owns the code.

## Order of work

1. **Wave 1, features** (all streams at once). J runs study round A meanwhile: eight games made on the live site as it is today, played in full, documented and filed. That gives every stream evidence early and a baseline to measure against.
2. **Milestone 1.** Streams merge into the integration branch as they reach tested milestones, in dependency order (F before E; C before B's coverage test goes strict; H's schema before G's calibration). Full suite, acceptance run, then `main`, the AWS deploy and the Vercel deploy.
3. **Wave 2, study round B** on the live site with the new features: 12 to 15 new games across concepts and kinds, each made with a chosen difficulty and edited controls, revised after generation, played in full by human-like bots and in the real player, documented and filed.
4. **Wave 3, fixes.** Each issue gets a root cause, a fix and a check that would have caught it. Milestone 2 deploy. Round C replays the affected games and regenerates where the pipeline was at fault.
5. **Close.** Final deploy, STATUS.md and the other docs brought up to date, this document completed with what each stream delivered and measured.

## Status

| Stream | State | Delivered and measured |
|---|---|---|
| A evals | starting | |
| B visuals | starting | |
| C mechanics | starting | |
| D controls | starting | |
| E revise | starting | |
| F gallery | starting | |
| G difficulty | starting | |
| H telemetry | starting | |
| I art | starting | |
| J study | starting | |

## Integration log

Newest last. One line per merge into the integration branch and per deploy.

- 2026-12-14 06:40 UTC: round opened on `main` at `d90af96`. SubQ key rotated in the workspace and checked (model list and one Savant call).
