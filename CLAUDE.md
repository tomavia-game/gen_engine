# Working in this repo (same content as AGENTS.md)

gen_engine turns a prompt into a playable browser game. Models write a compact game spec in a fixed vocabulary; hand-built engine code validates it, generates its levels, playtests it with bots and plays it. Before changing anything structural, read `docs/ARCHITECTURE.md` (the system as built) and `docs/STATUS.md` (what is solid and what is not). Open worlds (one seamless world with missions, vehicles, a wanted level, crafting and building) are described in `docs/OPENWORLD.md`. What was added on top of them (a design sheet and plan review, three cameras, buildings and rooftops to explore, people who react, side jobs and property, hunger, animals and farming, a story in acts) is in `docs/FLESHOUT.md`. A second set of text models (SubQ Savant, a small low-cost model chosen per job with a switch on the site) and the library of gameplay elements it wrote are in `docs/PIPELINE.md` ("Model routing and environment") and `docs/ELEMENTS.md`. How every finished game is published and becomes a reference for later games (reference cards, the reference check, what may be reused and what never is) is in `docs/REFERENCES.md`. `docs/PLAN.md` is the original plan and is kept only as history. How play is recorded anonymously and fed back into later games (the path, the rules, the floors, the release order) is in `docs/TELEMETRY.md` and `packages/telemetry/README.md`. How models are measured on the engine's own jobs, how runs are ranked and how the `evals` workflow is started is in `packages/evals/README.md`; the site shows the results under `/evals`. The feedback round of 2026-12-14 (evals, visuals, mechanics, controls, edits after generation, gallery and references, difficulty, play telemetry, the study of generated games) is recorded in `docs/FEEDBACK.md`; each stream's notes, the milestones, the reviews and the replay gate are under `docs/feedback/`. Every defect the study of generated games found has one entry per root cause (symptom, cause, fix, a check that fails on the old behaviour, a rule) in `docs/study/ROOT-CAUSES.md`.

## Layout and boundaries

| Package | Owns | Imports from `@gen/*` |
|---|---|---|
| `packages/spec` | Contracts: vocabulary, `GameSpec`, `BuiltWorld`, `Sim` API, asset manifest, slot keys, tuning tables, verify report, HTTP API types, pipeline host seam, the content limits, controls (`controls.ts`), revisions and their limits (`revision.ts`, `REVISION_LIMITS`), visual states (`visuals.ts`), vehicle destruction stages (`destruction.ts`), the human model's contract (`human.ts`), play telemetry formats and floors (`telemetry.ts`, `TELEMETRY_LIMITS`), reference cards (`reference.ts`), the generator version (`spec.meta.gen`, `GEN_VERSION`) and the simulation version (`spec.meta.sim`, `SIM_VERSION`), four fixture games (two regional, two open-world) | none (zod only) |
| `packages/design` | Palettes, genre recipes, onboarding axes and the design sheet, pattern cards, gameplay elements (`src/elements/`), protected names | spec |
| `packages/sim` | Deterministic simulation implementing `Sim`; the open-world systems in `src/open/` | spec |
| `packages/worldgen` | `buildWorld(spec, seed)` for nine regional layouts and the seamless open world (`src/open/`), geometry and world checkers, previews | spec |
| `packages/verify` | Static checks, progression solver, playtest bots, state injection, auto-balance; per-mission open-world playtests (`src/dynamic/open/`) | spec, sim, worldgen |
| `packages/runtime` | Browser player: PixiJS renderer, three.js renderers (diorama and open world), React HUD, input, synthesised audio, browser saves, the play recorder (`src/telemetry/`), bindings compiled from the controls table (`src/input/compiled.ts`), the pause-menu Controls screen (`src/ui/screens/Controls.tsx`), a player's own bindings (`src/player/controls.ts`), retired library files (`src/assets/retired.ts`) | spec, design, sim, worldgen, telemetry (the dev harness also uses pipeline and assets, dev dependencies only) |
| `packages/assets` | Art library tooling: image generation, slicing, checks, manifest | spec |
| `packages/pipeline` | Model stages, prompts, authoring schemas, compile, repair, asset resolution, revisions after generation (`src/revise/`, `runRevision`), the visual plan (`src/visuals/`), the reference check (`src/reference/`), the one function that finishes a game (`src/finish.ts`), re-verification of a stored game for a republish (`src/rebalance.ts`, `reverify`), play data in prompts and verification (`src/lessons.ts`, `src/calibration.ts`) | spec, design, verify, worldgen, assets (telemetry is in `package.json`; only a test loads it) |
| `packages/telemetry` | Play telemetry: the pure session recorder (`src/record/`), the aggregator and export run (`src/aggregate/`), the committed files as imports (`src/data.ts`) | spec (tests also use sim, worldgen, verify) |
| `packages/server` | HTTP API, job runner, storage adapters, Lambda entry points, the publish function (`src/publish.ts`), the revise job with its lock and counters (`src/jobs/revise.ts`, `src/revise/`), the controls save (`src/controls/`), the telemetry route and export (`src/telemetry.ts`, `src/telemetryExport*.ts`, `src/telemetryOutbox.ts`), reference cards (`src/references.ts`), the republish check (`src/republish.ts`, `scripts/republish.ts`) | spec, pipeline, telemetry, worldgen (the export builds each game's closed set from its bundle) |
| `packages/evals` | Model evals on the engine's own jobs: five suites in `src/suites/` (`image-gen`, `vector`, `match`, `elements`, `games`), the run record format (`src/record.ts`), the ranking rule every page uses (`src/rank.ts`), provenance of a run (`src/provenance.ts`), the blind judges (`src/judge/`), the request-file parser of the `evals` workflow (`src/request.ts`) | spec, design, assets, pipeline, worldgen |
| `apps/web` | Next.js app on Vercel; the `/evals` pages (`app/(site)/evals/`, `components/evals/`, `lib/evals/`), the creator area on the play page with the Revise panel (`components/play/creator/`, `lib/revise.ts`), the controls section of the design sheet (`components/make/ControlsSection.tsx`, `lib/controls.ts`), the browser flow scripts (`scripts/*-flow.mjs`, `scripts/evals-check.mjs`, `scripts/auto-gallery-check.mjs`, `scripts/telemetry-e2e.mjs`) | spec, design, runtime, server, evals |
| `infra/` | CloudFormation stack, deploy script, deploy request file, outputs | |
| `library/` | Generated art, `manifest.json`, `ledger.jsonl` | |
| `telemetry/` | Aggregates of how people play, written by the `telemetry-export` workflow (never by hand): one file per game, `index.json`, `lessons.json`, `calibration.json` | |
| `evals/` | Results of eval runs, written by `pnpm --filter @gen/evals eval` and the `evals` workflow (append-only history: never rename or remove a field): `runs/<suite>/<model>--<date>-<commit>.json`, `index.json`, the judges' packets, keys and answers in `judged/`, and `request`, the workflow's request file | |
| `skills/` | Agent skills (`<name>/SKILL.md`): seven on writing game text, nine on open-world design (layout, missions, sandbox systems, survival, vehicles, onboarding, side activities, mature themes), loaded by pipeline stages and, through `.claude/skills`, by coding agents | |

Boundaries that matter:

- The simulation never imports DOM, renderer or browser code. That is what lets bots play games headless in Node and lets a second renderer exist.
- The renderer, input, audio and HUD talk only through the interfaces in `packages/runtime/src/contracts.ts`.
- The server touches the pipeline in exactly one place (`packages/server/src/pipeline/index.ts`) through the `PipelineHost` seam in `@gen/spec`.
- Packages are consumed as TypeScript source; there is no build step except the Lambda bundles and the Next.js build. Use relative imports inside a package and `@gen/<name>` across packages. Add a workspace dependency with `"@gen/spec": "workspace:*"`.

## Rules that keep the system sound

- **Contract first.** `@gen/spec` is the contract between every package and between the pipeline and stored games. If you need a change there, make the smallest additive change, keep the fixtures and every test passing, and call it out in your final report. Never rename or remove an existing field: published games are immutable JSON that must keep loading. The rule is about stored data (fields of specs, bundles, jobs, reports and API types); a tuning constant that no stored record holds may change, and such a change is recorded in `docs/feedback/CONTRACT.md`.
- **Vocabulary is implemented or disabled.** Every id in `packages/spec/src/vocab.ts` that is not `enabled: false` must be implemented by the sim; `packages/sim/src/coverage.test.ts` checks this. If you cannot implement one, set `enabled: false` (and check `packages/design` does not still recommend it; its tests validate that).
- **Determinism.** Same spec, world, seed and inputs give the same result. In `@gen/sim` and `@gen/worldgen` use the seeded RNG only. Never read the clock, never call `Math.random`. The browser rebuilds the world from `(spec, seed)`, so a nondeterministic generator would make the game the bots verified differ from the one people play.
- **The default models' path does not change by accident.** Everything specific to SubQ Savant hangs off the provider being `subq` or `MODEL_PRESET=savant` (`packages/pipeline/src/providers/subq.ts`), and gameplay elements are off unless that preset or `PIPELINE_ELEMENTS=1` is set. `packages/pipeline/src/elements/identity.test.ts` holds the prompts, schemas and compiled spec of a default game to recorded hashes; re-record them only for a deliberate prompt change.
- **Tiers, not numbers.** Models write tiers (integers 1 to 5) and intent. Numbers live in `packages/spec/src/tuning.ts` and in code. Never put raw balance numbers into prompts, authoring schemas or specs.
- **Geometry fits the player.** Generated side-view geometry must respect `sideEnvelope`. Required jumps stay within about 80% of what the player can do at that point in the progression.
- **Fairness floors.** Every enemy and boss attack shows a telegraph for at least `FAIR.minTell` seconds; enemy projectiles stay under `FAIR.maxProjectileSpeedRatio` times the player's speed; bosses recover for `FAIR.minRecovery` after each attack and keep at most `FAIR.maxMinions`. The sim enforces these in code (see `packages/sim/ARCHITECTURE.md`); do not bypass the helpers that do it.
- **Game text is plain and tells the player what to do.** A player must always be able to read the goal, the next step and where it is. The simulation writes every quest instruction, objective target, next-step guide and control hint itself from the spec's names and the real world (`packages/sim/src/guide/`); the HUD shows those, not model prose. Model-written text (goal, intro, dialogue, titles, banners, item text) follows the writing skills in `skills/`, is checked by `plainTextIssues` in `@gen/verify`, and is repaired or rebuilt from templates by the pipeline's text pass (`packages/pipeline/src/text/`). Never add mood-only or cryptic lines where the player needs an instruction.
- **No existing intellectual property in game text.** Game text never contains names of existing games, characters or franchises. Prompts tell models this, `renameProtected` and the verify text check enforce it against `packages/design/src/names.ts`. Pattern cards may cite reference games only in their internal `learnedFrom` field.
- **No secrets in the repo.** Keys reach code through the environment only.
- **Library files never change in place.** A file in `library/files.lock` never changes its bytes and never disappears; a redrawn picture keeps its asset id and gets a new file name (`<id>_r1.webp`). `packages/assets/src/lock.test.ts` checks every library file against the lock. If a file was ever overwritten, add a row to `packages/runtime/src/assets/retired.ts` so stored games load the replacement with its own frames (`retired.test.ts`).
- **Generator versions.** `spec.meta.gen` is the version of the generator and play rules a game was proven with; absent means 1. A change in `@gen/worldgen` or `@gen/sim` that would alter a stored game's built world or how it plays either goes behind the next version (raise `GEN_VERSION` in `packages/spec/src/spec.ts`, add a named constant, read `(spec.meta.gen ?? 1) >= THAT_CONSTANT` at the one place the behaviour changes) or is proven on every stored game by name. Compile writes the lowest version a new game needs (`packages/pipeline/src/compile/gen.ts`); re-verifying or republishing never writes it. Version 3 (`GEN_PEOPLE_SEEN`, `GEN_PEOPLE_AT`): in a regional top view the people stand in plain sight, at the landmark the game names; a regional world holds one copy of each key item (`GEN_ONE_COPY`, side view `GEN_ONE_COPY_SIDE`) and never seals a secret with blocks its hero cannot break (`GEN_OPEN_SECRETS`); a side-view world is shaped for a move a quest step pays, only past its payer (`GEN_PAID_MOVES`), no rock hangs over a walkway of its climbs (`GEN_CLEAR_WALKS`), and a puzzle outside a dungeon is a fenced gate opened by a pushed block, or nothing (`GEN_PUZZLE_OUTSIDE`); a dungeon's stairs on never stand in the corridor back (`GEN_OWN_STAIRS`); a place an arena fight's own rules send foes or items to stands inside the arena (`GEN_FIGHT_PLACES`). Add a test that a stored game without the field builds or plays exactly as before (`packages/spec/README.md`, "Generator versions").
- **A republish never makes a published number harder.** A re-balance of a published game keeps, per balance key, the lower of the published and the fresh multiplier, with the creator's own bias divided out and put back (`neverHarder`, rule R1 in `packages/pipeline/src/rebalance.ts`; tests in `rebalance.refuse.test.ts` and `rebalance.test.ts`). The one exception is a re-balance that asks for a harder difficulty than the game's own.
- **Play data is a closed set.** Nothing a client sent reaches a committed file, a prompt or a log line unless it is a member of a closed set the code already knows: objective kinds and action names from the vocabulary at the route, every other id checked against the game version's own bundle at the export (`closedSetFromSpec`, `sanitizeBatch` in `packages/telemetry/src/aggregate/closed.ts`), lessons written by code from fixed words and checked again before a prompt (`packages/pipeline/src/lessons.ts`). `packages/telemetry/src/aggregate/hostile.test.ts` proves it for committed files and prompts; for log lines it is a rule held by review. A count of people is a count of address-days (a sender address on a UTC day), not of persons; say so wherever such a number is shown.
- **Simulation versions.** `spec.meta.sim` is the version of the simulation's rules a game was proved under; absent means 1. It is the twin of `spec.meta.gen`. A rule the simulation reads for every game ships switched on only when no stored game loses a playtest in the replay gate; otherwise it goes behind the next version (raise `SIM_VERSION` in `packages/spec/src/spec.ts`, add a named constant, read `(spec.meta.sim ?? 1) >= THAT_CONSTANT` at the one place the behaviour changes), so every new game has it and every stored game plays as the bots proved it. Compile writes the version into a new game (`packages/pipeline/src/compile/sim.ts`); an edit and the republish check keep the version a game holds. A stored game moves to the current version only through the named republish option (`"republishSim": true` in `infra/ops-request.json`, `reverify(..., { sim: "current" })` in `packages/pipeline/src/rebalance.ts`), which proves it under the newer rules first and never ships a harder number. The first such rule is the boss body rule (`SIM_BOSS_BODY`, version 2): a boss's body hurts only while one of its body attacks strikes (`bodyRule` in `packages/sim/src/boss/helpers.ts`). Version 3 (`SIM_DRIVE_FLOOR`, `SIM_BOSS_CALM`, `SIM_STEP_VEHICLE`, `SIM_ESCAPE_ALIVE`, and for regional games `SIM_DEFEND`: a guarded pylon is as sturdy as its region's tier and attackers head for it, and `SIM_ROOM_CLEARED`: a cleared room that shut its doors signals `room_cleared`): a land vehicle the player drives is never slower than `VEHICLE.minOverSprint` times the sprint, a boss is harmless through a phase change, the vehicle the guide's step points at takes the Interact press, and an open-world escape stage is passed only alive and free (a knockout or an arrest fails it with Retry; `packages/sim/src/open/missions/escape.ts`). A vehicle a mission or a job gives also parks clear of doorways from version 3 (`SIM_DOOR_CLEAR`, `VEHICLE.doorClear`). Version 4 (`SIM_GUARD_VIEW`, `SIM_PLATE_BLOCK`, `SIM_GUIDE_REACH`): a guard of a regional game sees only in the cone it looks along, and turns; the guide marks the block a plate needs until it lies there, and never an item walled in by blocks the player cannot break. Also version 4 (`SIM_SENT_REACH`, `SIM_SENT_CAP`): foes a rule sends in a regional game arrive where they can reach the player, and a repeating rule keeps at most `SENT.maxAlive` of them alive; (`SIM_BOSS_ROOM`): a side-view boss with a room of its own wakes when the player enters it, not through a floor; and (`SIM_PICKUP_GATE`) a pickup with a gate stays where it lies until the gate is met, and says what it needs; foes a mission stage sends to a place stand there, harmless, before the player arrives (`SIM_FOES_POSTED`); what the guide's step names takes the Interact press whenever it is in reach (`SIM_STEP_PRESS`); in an open world the guide marks only blocks and items the player can walk to now (`SIM_GUIDE_REACH`). Before a rule joins a version, replay the stored study games by the old and the new version (`packages/pipeline/scripts/replay.ts --sim N`) and run the acceptance run with `GEN_ACCEPT_SIM`: no game that passes may fail and no mission may be lost. A line in `SIM_CHANGES` (`packages/pipeline/src/rebalance.ts`) says what a player notices for each version.
- **A change to the guide is a change to play.** The simulated player and the guide-following bot read the guide's target (`packages/sim/src/guide/`), so new guide text or a new target changes how stored games are played and verified. It needs the replay gate on a tree that holds every branch's work, like any simulation rule (`docs/feedback/MILESTONE-2B.md`, "A fault caught before the release").

## What a creator can set and change

**Difficulty.** The design sheet always asks, in its Play group, how challenging the game should be: Relaxed, Balanced or Tough (`DIFFICULTY_SHEET` in `packages/design/src/onboarding.ts`; stored as `relaxed`, `standard`, `tough`; intake's reading of the prompt is the default). Verification then plays the game with our test player of the matching profile (`newcomer`, `average`, `practised`; `PROFILE_FOR` in `packages/spec/src/human.ts`): a layer on the existing bots (`packages/verify/src/dynamic/human/`), not a new bot, with its numbers in `HUMAN`, `HUMAN_PASS` and `HUMAN_OPEN` in `packages/spec/src/tuning.ts`. `PIPELINE_HUMAN=0` switches the stage off. Invariants: the creator reads one playtest line (`Job.playtest.line`) whose words come from `TEST_PLAYER` and `TEST_PLAYER_NOTE` in `human.ts`, so it speaks of our test player and never says a person can beat the game. The line says only what was run. Numbers a measurement or a playthrough found too hard never ship, and a boss nobody measured ships no harder than written. A republish never ships a harder number (see the rules above). A game with one life is judged on the whole run, not only on its boss: a fall anywhere ends the run, so the place is eased and the run played again once, and a run the test player still cannot finish does not ship (`human.run_lost`). Detail: `docs/feedback/streams/g-difficulty.md` and `docs/PIPELINE.md` (stage 5, Verify).

**Controls.** Bindings are data: `packages/spec/src/controls.ts` holds the action table (`CONTROL_ACTIONS`), the defaults per kind of game (`CONTROL_DEFAULTS`), the checks (`controlIssues`, `fitControls`) and the sparse `ControlsSpec`, which lists only the actions that differ from the defaults. Before generation the design sheet's Controls section sends it as `StartJobRequest.controls`; the server refuses a set with issues, and compile fits it to the kind of game that was built and writes `spec.controls` once (`packages/pipeline/src/compile/controls.ts`). After generation the creator saves new controls from the play page (`POST /api/games/:id/controls`, `packages/server/src/controls/save.ts`, the edit token in the `x-edit-token` header only); a player's own changes stay in their browser (`packages/runtime/src/player/controls.ts`). Invariants: without controls the compiled spec is untouched, so the default path stays byte-identical; a controls save publishes the next version through `publishVersion` with reason `controls`, changes only `spec.controls`, makes no model call and uses none of the three edits; the save hash ignores `controls` (`packages/runtime/src/player/saves.ts`), so players' saves survive; play telemetry counts a controls-only version with the game's earlier versions (`docs/TELEMETRY.md`, rule 7). Detail: `docs/PIPELINE.md` ("Controls from the design sheet") and `docs/feedback/streams/d-controls.md`.

**Edits after generation.** The creator of a finished game can ask for changes in their own words. `POST /api/games/:id/revise` (`packages/server/src/handler.ts`; the job in `packages/server/src/jobs/revise.ts`; lock and counters in `packages/server/src/revise/`) runs `runRevision` (`packages/pipeline/src/revise/run.ts`) as an ordinary worker job: names, lines, looks and tiers are edited in the stored spec (`revise/direct.ts`), additions and removals take the section path. The limits are `REVISION_LIMITS` in `packages/spec/src/revision.ts` (three edits per game, prompts of at most 400 characters, at most 8 requests per game per UTC day, at most 9 revision jobs per game) and `MAX_REVISIONS_PER_IP_PER_DAY` (12 requests per address per day across games); `REVISIONS=0` switches editing off. The creator area is `apps/web/components/play/creator/` with `apps/web/lib/revise.ts`. Invariants: the changed game is proved by the bots before it is published as the next version through `publishVersion`, and any other ending leaves the published version and its files untouched; the count lives in atomic counters, never on the game record. Only a published new version uses one of the three edits; every other ending gives its edit back, also for edits made under the earlier rule. An edit whose new text promises a rule the game lacks is not published (`packages/pipeline/src/revise/truth.ts`). An edit never makes a fight harder unless the request asked for it (`revise/never-harder.ts`), a request for something the game has no setting for is answered and not counted, and a gate of the published game is never cut unasked (`revise/run.ts`). Detail: `docs/PIPELINE.md` ("Revising a game"), `docs/OPERATIONS.md` ("Revisions") and `docs/feedback/streams/e-revise.md`.

## Open worlds

A game with `spec.open` is one seamless world: every `top_open` region is a district of a single area (id `"open"`), with roads, points of interest, interiors, missions from givers and a final goal. Two sandbox families sit on one shared core: city (vehicles, traffic, police and a wanted level, factions, guns, money) and survival (gathering, crafting, building, day and night). `docs/OPENWORLD.md` is the design and the contract list; the two reference games are `open_saltmarrow` (city) and `open_sundered_vale` (survival) in `packages/spec/src/fixtures/`.

- **The systems on top of the core are opt-in, one spec field each** (`docs/FLESHOUT.md`): exploration (`open.explore`: enterable buildings, walkable roofs, secrets, notes), life (`open.life`: bystanders who talk, street events, companions), survival depth (`open.needs`, `spec.creatures`, crop blocks, fishing), city depth (`spec.jobs`, `spec.properties`, armour), story (`open.story`: acts, calls, endings, stealth, tails) and the engine's tutorial and to-do list. Each lives in its own folder under `packages/sim/src/open/` (`explore`, `life`, `wild`, `city`, `story`, `tutorial`) with a HUD layer in `packages/runtime/src/ui/open/flesh/` and a 3D layer in `render3d/open/flesh/`. A game without a field behaves exactly as before. Optional content never blocks the story: nothing in these systems may be required for a story mission or the finale unless a stage's objective names it, and the pipeline's ladder cuts optional content before it cuts a mission.
- **Three cameras.** `spec.meta.camera` is `overhead`, `chase` or `first` (the creator chooses on the design sheet; the player can switch in the pause menu). The rig is `packages/runtime/src/render3d/open/rig.ts`; anything drawn in the world must read well in all three (`render3d/open/flesh/view3.ts` has the helpers).
- **Everything open-world is behind `spec.open`.** A game without it parses, builds, plays and verifies exactly as before. Open-world code lives in `open/` folders: `packages/sim/src/open/` (systems registered in `register.ts`; folders `core`, `vehicles`, `crime`, `survival`, `missions`), `packages/worldgen/src/open/`, `packages/verify/src/dynamic/open/`, `packages/pipeline/src/compile/open/` and `stages/open*.ts`, `packages/runtime/src/render3d/open/`, `render2d/open/` and `ui/open/`.
- **The open-world generator is exact across browsers.** `packages/worldgen/src/open/` uses integer hashing, `+ - * /`, `Math.sqrt` and `Math.floor` only; `hygiene.test.ts` fails on `Math.sin`, `pow`, `**` and the like. Golden hashes of both reference worlds make any change deliberate.
- **Open-world fairness floors** are in `OPEN_FAIR` (`packages/spec/src/tuning.ts`): nothing hostile appears inside what the player can see or near a safehouse, a vehicle ram is announced, a respawn gives a grace period. They sit on top of `FAIR`.
- **Missions are quests with `mission` metadata**, and the engine writes their instructions like any other objective. A new mission objective, fail condition or gate kind needs its instruction, target and how-to line (`registerHow`) in `packages/sim/src/guide/`, a simpler form the ladder can fall back to (`simplify` in `packages/pipeline/src/stages/open-ladder.ts`) and a bot skill in `packages/verify/src/dynamic/open/`, or the pipeline cannot prove games that use it.
- **A generated open world ships only when the bots proved it.** Each story mission and the finale are played by the bot; the open-world repair ladder (`packages/pipeline/src/stages/open-ladder.ts`) simplifies or cuts failing missions, keeps the districts and the story chain, and fails the job honestly when it cannot. `PIPELINE_OPEN_WORLD=0` switches open worlds off.
- **Mature themes and the four limits.** Violence, guns, crime, police, drugs, gore and strong language are written plainly once the creator confirms they are 18 or older (`job.mature.confirmed`); without it they are toned down. Four limits hold for every game and are stated once in `packages/spec/src/content.ts` (`CONTENT_LIMITS`): no sexual content, nothing that sexualises minors, no targeting of real people, no real-world harm instructions. Never weaken them, and never add code that rephrases, splits or retries a request to get past a model provider's refusal.
- **Proof for the reference games:** `GEN_OPEN_ACCEPTANCE=1 scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/open.acceptance.test.ts` plays every story mission and the finale of both on seeds 1 to 5, then again with every failable story stage failed once on purpose and retried (the drill pass), and on the city probes losing three and five wanted stars and checks that traffic keeps moving (about three minutes). It is off in the normal suite; run it after changing the open-world sim, generator or bot. The reference games are stored without a simulation version, so add `GEN_ACCEPT_SIM=<SIM_VERSION>` to prove the rules a new game gets (run both when a version's rule changes).

## Commands

```bash
pnpm install
pnpm test                          # vitest, all packages (about 10 minutes on the build machine)
pnpm vitest run packages/sim       # one package's tests
pnpm --filter @gen/sim typecheck   # typecheck one package
pnpm typecheck                     # typecheck everything, two packages at a time
pnpm dev                           # web app on :3000, API in process (PIPELINE=fake for no model calls)
pnpm --filter @gen/server dev      # API only on :8787
pnpm lambda:build                  # Lambda bundles into packages/server/dist/lambda
```

Package-specific scripts (playtest, worldgen previews, library generation, pipeline runs) are listed in each package's README.

## Memory limits

The build machine has 15 GB of memory and has been killed once by running too much at once.

- `vitest.config.ts` caps workers at 3. Several suites start child processes (playtests, performance benches), so do not raise it, and run the whole suite at most once per task. Run the package you changed instead.
- `pnpm typecheck` runs with `--workspace-concurrency=2`. Do not run it in parallel with the test suite.
- Run at most one headless browser at a time (`packages/runtime` scripts `shots`, `player-check`, the `dev-ui` flows). They use Playwright, which is not a repo dependency: it resolves from the machine's global `NODE_PATH`.
- Start long commands one at a time and wait for them to finish.
- When several agents work at once, wrap every test, typecheck and headless-browser command in the machine-wide gate: `scripts/heavy.sh pnpm vitest run packages/sim`, `scripts/heavy.sh pnpm --filter @gen/sim typecheck`, `scripts/heavy.sh --browser node packages/runtime/scripts/shots.mjs`. Three separate pools: at most three test commands, two type checks and two browsers run at a time across every worktree; the rest wait. A scripted browser run under software WebGL can take most of an hour, which is why browsers do not share the test pool.

## Branches and worktrees

- `main` is the integration branch and the branch that is deployed. A push to `main` that touches `packages/`, `infra/` or `library/` deploys to AWS automatically. `v1` is the branch the first version was built on and is kept as history.
- Larger pieces of work get a topic branch off `main` (for example `fixing_text`, `openworld`, `reliability`). Agents working in parallel each take a sub-branch (`openworld-s1`, `fixing_text-ui`) in their own git worktree under `.claude/worktrees/`, and the lead merges them into the topic branch and the topic branch into `main`.
- A new worktree may start on an old commit. Start with `git checkout -B <your branch> <topic branch>`, then `git status` to make sure nothing stale is staged, then `pnpm install --offline --frozen-lockfile`.
- Commit in logical stages with clear messages. End commit messages with the attribution lines your session specifies.
- Do not push from a feature worktree unless the lead said so. The lead integrates and pushes.
- Never use bare `git stash` or `git stash pop`: the stash is shared by every worktree.

## Deploying

**AWS.** Deploys run only in GitHub Actions, which hold the repository secrets. Pushes to `main` that touch `packages/`, `infra/` or `library/` deploy automatically (`.github/workflows/deploy-aws.yml`). To redeploy without such a change, append one dated line saying why to `infra/deploy-request` and push it (`.github/workflows/deploy-request.yml`). From a feature worktree, ask the lead to request the deploy. See `docs/OPERATIONS.md` for what the deploy does and how to check it.

**Vercel.** Run `scripts/deploy-vercel.sh` (add `--preview` for a preview deployment) with `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` set; neither is stored in the repo. The script deploys a `git archive` export of `HEAD` rather than the working tree, for two reasons: on the Vercel Hobby plan a deployment whose commit author is not the account owner is blocked, and a tree with no `.git` metadata avoids that check; and an export guarantees only committed files ship. Commit before you deploy. The Vercel project's root directory is `apps/web`; at build time `next.config.ts` reads `infra/outputs.json` to find the API and CDN.

## Reading CI from a session without the GitHub UI

The `gh` CLI is authenticated through the workspace proxy. `{owner}/{repo}` is filled in by `gh` from the current repository.

```bash
# Recent workflow runs on a branch
gh api "repos/{owner}/{repo}/actions/runs?branch=main&per_page=10" \
  --jq '.workflow_runs[] | [.name, .head_sha[0:7], .status, .conclusion, .id] | @tsv'

# Jobs and steps of one run: which step failed
gh api repos/{owner}/{repo}/actions/runs/<run id>/jobs \
  --jq '.jobs[] | .name, .id, (.steps[] | "  \(.number) \(.name) \(.conclusion)")'

# Annotations of a job (a job id is also its check-run id): failed assertions, deploy errors, smoke headlines
gh api repos/{owner}/{repo}/check-runs/<job id>/annotations --jq '.[] | "\(.path):\(.start_line) \(.message)"'

# Full log of a job, filtered
gh api repos/{owner}/{repo}/actions/jobs/<job id>/logs | grep -E 'FAIL|×|Error' | head -40

# Check runs for a pushed commit
gh api repos/{owner}/{repo}/commits/<full sha>/check-runs --jq '.check_runs[] | [.name, .status, .conclusion, .id] | @tsv'
```

The deploy workflow and the pipeline smoke workflow write their results as annotations on purpose, so the annotations call is usually enough.

## Workspace quirks

- Outbound HTTPS goes through a proxy. Node's built-in `fetch` only uses it with `NODE_USE_ENV_PROXY=1` (the `@gen/pipeline gen` script sets it).
- The OpenAI, Vercel and SubQ keys are network secrets injected by the proxy. Code never sees them: pass a placeholder where an SDK insists on a key (`proxy-injected`; the Vercel CLI needs an alphanumeric one, which `deploy-vercel.sh` supplies). The server offers the Savant model choice only when `SUBQ_API_KEY` is set, so run it locally with `SUBQ_API_KEY=proxy-injected`.
- There is no Anthropic key in the build workspace. Locally the pipeline falls back to OpenAI stand-in models. To exercise the Claude path, use the `pipeline-smoke` workflow (see `docs/PIPELINE.md`).
- The AWS credentials visible in a build session are not valid for the account. AWS work goes through GitHub Actions.
- The AWS account sits under an organization policy that denies CloudFormation, DynamoDB and Lambda in every region tested except `us-east-2`. Do not move the stack.

## Style

- TypeScript strict, ES modules, no default exports for library code.
- Comments explain why and the contract, not what the next line does.
- Tests sit next to the code as `*.test.ts`. A feature is not done until a test or a headless playtest exercises it.
- Keep files focused. Prefer several small modules to one large one.

## Checks before a release

**The replay gate.** `scripts/replay-gate.sh` verifies every stored game result (`packages/pipeline/smoke-results` with its `flesh-*` folders, and the study's bundles in `docs/study/<date>/bundles`) again with the checkout's code, without a model call, and writes one line per game and seed. Run it after a change to the simulation, the generator, the checks, the bots or the balance pass, and compare with the baseline; every changed line is explained in `docs/feedback/replay/README.md`.

```bash
scripts/replay-gate.sh run /path/outside/the/repo/after.tsv          # about 15 minutes, runs under scripts/heavy.sh
scripts/replay-gate.sh compare docs/feedback/replay/main-before.tsv /path/outside/the/repo/after.tsv
```

**The browser flows.** `scripts/flows.sh` starts one local site (the real API in process, the fixture pipeline, a fresh data folder, no model calls) and runs the flows below one after another, one headless browser at a time; `scripts/flows.sh revise gallery` runs only those; `FLOWS_BASE=http://localhost:3000 scripts/flows.sh` uses a site already running. A new flow lives in `apps/web/scripts/` (site) or `packages/runtime/scripts/` (player only), takes `--base` and `--out`, prints one `PASS` or `FAIL` line per step, makes no model call and is one line in the `FLOWS` list (`docs/feedback/FLOWS.md`).

| Flow | Command |
|---|---|
| gallery | `node apps/web/scripts/auto-gallery-check.mjs --base {base} --out {out}/gallery` |
| revise | `node apps/web/scripts/revise-flow.mjs --base {base} --out {out}/revise` |
| evals | `node apps/web/scripts/evals-check.mjs --base {base} --out {out}/evals` |
| state | `node packages/runtime/scripts/state-flow.mjs --base {base} --out {out}/state` |
| telemetry | `node apps/web/scripts/telemetry-e2e.mjs --base {base} --out {out}/telemetry --data {out}/data --shots` |
| difficulty | `node apps/web/scripts/difficulty-flow.mjs --base {base} --out {out}/difficulty` |
| model | `node apps/web/scripts/model-choice-flow.mjs --base {base} --out {out}/model` |
| controls | `node apps/web/scripts/controls-flow.mjs --base {base} --out {out}/controls` |

**Nothing lost in a merge.** After merging several branches, `scripts/lost-lines.py <repo> <merged sha> --since <base ref>` lists every line a merged tip's own commits added that the merged tree lacks (code only: documents, JSON, tables and images are skipped). Before a release each line is traced to a later commit or a deliberate settlement (`git log <merge>..<merged sha> -- <file>` names the commit that changed it).

**Request files.** A push that changes one of these files starts a workflow. Push each in a small push of its own: a workflow's path filter reads only the first 300 changed files of a push.

| File | Pushed to | What it does |
|---|---|---|
| `infra/deploy-request` | `main` | A dated line redeploys the AWS stack without a code change (the file is under `infra/`, so `deploy-aws.yml` starts; `deploy-request.yml` acts on `v1` only). |
| `infra/ops-request.json` | `main` | Acts only on what changed in the file (`infra/ops-plan.mjs`): `deleteGames` removes games and their reference cards; `publishDrafts` lists or publishes old private drafts; `republish` re-verifies listed games (`"all"`: every published game, a check that never publishes), `republishApply` publishes what is proved, `republishMark` records the verdict for the creator, `republishSim` (named games only) brings each to the current simulation version (`ops-request.yml`). A key left in the file does nothing on a later push; to repeat a request, first push the file without it. |
| `.github/ops/logs-request.json` | `main` or a `claude/dazzling-turing-xmvez6*` branch | Prints the requested lines of the live worker or API log into the run's log, masked and read-only; `"record": "<job id>"` adds that job's build record. Set it to `{ "note": "...", "skip": true }` when read (`logs-request.yml`). |
| `telemetry/export-request` | `main` | A dated line runs the play telemetry export now; it also runs daily at 05:17 UTC (`telemetry-export.yml`). |
| `packages/pipeline/smoke-request` | a branch listed in `pipeline-smoke.yml` | Runs the real pipeline with Claude for each prompt and commits the results, only when the file names that branch (`@branch <name>`). |
| `evals/request` | the branch its `@branch <name>` line names, or a manual dispatch | Runs one eval per line with the repository's model keys and commits the results to `evals/` (`evals.yml`), only on the branch the file names; anywhere else the workflow starts and runs nothing. Comment the run lines out again in the commit that records the results: the file travels with merges. |

**Release order.** When a push to `main` changes both the API and the site, the API goes first, because a newer site can send the API a field it refuses. A rollback runs the other way: roll the site back first, then the API (`docs/OPERATIONS.md`, "Release order" and "Rolling back"). The gates before such a push are listed in `docs/FEEDBACK.md` ("Gates before every push to main").

1. Push to `main`; wait for the AWS deploy to finish and read `/api/health` (`"ok": true`, `"telemetry": true`).
2. Push `infra/ops-request.json` with `"republish": "all"` and `"republishMark": false`, in a push of its own: a check of every published game on the new build that publishes nothing. Read every line of its result; a published game that fails holds the site back until the cause is known. GitHub shows at most ten notices of a step as annotations, so with more than ten games read the job's log, whose last notice is the tally.
3. Only then deploy the site (`scripts/deploy-vercel.sh`).

## Before you finish

- [ ] `pnpm --filter <package> typecheck` passes for every package you touched.
- [ ] The tests of every package you touched pass (`pnpm vitest run packages/<name>`).
- [ ] New behaviour has a test or is exercised by a playtest.
- [ ] Any change to `@gen/spec` is additive and called out in your report.
- [ ] Every enabled vocabulary id is still implemented (`packages/sim/src/coverage.test.ts`).
- [ ] A change to the open-world sim, generator or bot still passes the open-world acceptance run (see Open worlds), and a game without `spec.open` behaves as before.
- [ ] No raw numbers in prompts or schemas, no `Math.random` or clock reads in sim or worldgen, no existing game names in text.
- [ ] New player-facing text is plain and actionable; a new objective type, gate or item source has its instruction and target in `packages/sim/src/guide/`.
- [ ] No secrets, account ids or personal details in code, docs or commit messages.
- [ ] A change to the simulation, the generator, the checks, the bots or the balance pass has a replay gate run compared with `docs/feedback/replay/main-before.tsv`, and every changed line is explained in `docs/feedback/replay/README.md`.
- [ ] A change that would move how a stored game builds or plays sits behind `spec.meta.gen`, or is proven on every stored game by name.
- [ ] A change to `apps/web`, `packages/runtime` or `packages/server` passes `scripts/flows.sh`.
- [ ] No file already in `library/files.lock` was changed or removed (`packages/assets/src/lock.test.ts`).
- [ ] A request file you changed (`evals/request`, `packages/pipeline/smoke-request`, `infra/ops-request.json`, `.github/ops/logs-request.json`, `telemetry/export-request`) holds no request you did not mean to start on the branch it is merged into.
- [ ] Docs that describe what you changed are updated (the package README, `docs/`).
- [ ] Work is committed in logical stages on your branch; nothing is pushed from a feature worktree.
