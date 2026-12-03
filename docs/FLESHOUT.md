# Fleshing out open worlds

This is the design and the work-package list for the round that makes generated open worlds feel like full games: a design sheet and plan review before generation, a first-person and a chase camera, clear guidance in the world itself, people who react, buildings and rooftops to explore, deeper survival and city systems, a story in acts, and a pipeline that writes roughly twice the content. `docs/OPENWORLD.md` stays the description of the open-world core; this file describes what was added on top and how the work is split.

The owner's goals, in their words: more control in onboarding; a first-person view the player can choose; always clear what you are meant to do; NPCs that interact in better ways; freedom to do things off the mission path (explore buildings, climb around); and "if I said make a city crime game or a block survival game it should get close to the real thing in mechanics, story and abilities". Longer generation is accepted: the target is about six minutes and three to four dollars per game.

## Principles

1. **Opt-in through the spec.** Every new system is switched on by a new optional field (`spec.open.explore`, `.life`, `.needs`, `.story`, `spec.jobs`, `spec.properties`, `spec.creatures`, `spec.meta.camera`, `Npc.barks`, `Ped.lines`, `Mission.act`, `Block.grow`) or by a new vocabulary id. A game without them parses, builds, plays and verifies exactly as before; the two reference worlds keep their golden hashes until wave 2 extends them on purpose.
2. **Disabled until implemented.** Every new vocabulary id is in `packages/spec/src/vocab.ts` with `enabled: false`. The work package that implements an id removes the flag in the same commit as the implementation and its coverage entry. `@gen/design` (`FLESH_ADDITIONS` in `src/open.ts`) offers an id to open-world prompts only once it is enabled.
3. **Optional content never blocks the story.** Side jobs, street events, companions, animals, secrets, properties and needs are never required for a story mission or the finale unless a mission objective names them (`tail`, `discover`, `tame`, `job`, `buy`), and those objectives have a guide instruction, a target and a bot skill. Nothing new may make the existing bot fail the acceptance run: street events do not start during timed, tail or escort stages; needs never kill (they stop at `NEEDS.floorPct`); the tutorial never takes input away; an ambush respects `OPEN_FAIR`.
4. **Tiers, not numbers.** Spec fields are tiers and ids. The numbers are in the new tables in `packages/spec/src/tuning.ts` (`CAMERA`, `EXPLORE`, `LIFE`, `STORY`, `NEEDS`, `CREATURES`, `JOBS`, `PROPERTY`), each owned by one work package.
5. **Determinism.** New sim code uses the game's seeded RNG and the tick count only. New world generation lives in `packages/worldgen/src/open/`, obeys its hygiene test, draws from its own forked RNG stream so existing output does not shift, and runs only when its spec field asks for it.
6. **The engine writes instructions.** Every new thing the player can be asked to do has an entry in `packages/sim/src/guide/` (instruction, target and, new in this round, `how`). Labels of prompts and acts (`NearbyView.acts[].label`, `JobView.instruction`, `WorldEventView.text`, `TutorialView.text`) are written by the sim from spec names. Model text added in this round (barks, bystander lines, call text, act intros, endings) follows the writing skills and never carries an instruction the player needs.
7. **Fairness in first person.** `OPEN_FAIR` says nothing hostile appears inside what the player can see. The chase and first-person cameras see further than the overhead one, so the renderer fades entities in across `CAMERA.fadeBand` at the edge of `OPEN_FAIR.view` and fogs beyond it; the sim's spawn rules do not change.

## Contracts added (all in `@gen/spec`, all additive)

| File | Added |
|---|---|
| `vocab.ts` | Abilities `vault`, `climb`, `sneak`. Objectives `tail`, `discover`, `tame`, `job`, `buy`. Triggers `discovered`, `entered_building`, `act_began`, `tamed`, `job_done`, `property_bought`. Conditions `act`, `has_companion`, `owns`. Actions `call`, `set_ending`, `recruit`, `dismiss`, `world_event`, `give_property`. Item kinds `food`, `seed`, `armor`, `note`. POI kinds `rooftop`, `property`, `job`, `fishing`. Block kind `crop`. Tool kind `rod`. New tables `CAMERA_MODES`, `WORLD_EVENTS`, `COMPANION_ROLES`, `JOB_KINDS`, `CREATURE_KINDS`, `OPEN_FEATURES`. |
| `spec.ts` | `meta.camera`; `Npc.barks`; `Ped.lines`, `Ped.nerve`; `Mission.act`; `Block.grow`; schemas `Companion`, `SideJob`, `Property`, `Creature`, `Act`, `Ending`; `open.explore`, `open.life`, `open.needs`, `open.story`; tables `jobs`, `properties`, `creatures`; helper `fleshTables()`. |
| `sim.ts` | `Button.Sneak`; `InputFrame.look`; UI commands `act`, `track`, `job`, `buy_property`, `shop_sell`, `eat`, `call_dismiss`; entity kind `creature`; flags `Ally`, `Tame`, `Sneaking`, `Raised`; `EntityView.say`, `.level`; `GuideView.how`, `.progress`, `.after`; `PlayerView.armor`; `OpenView.tutorial`, `.todo`, `.act`, `.call`, `.stealth`, `.companions`, `.nearby`, `.event`, `.explore`, `.needs`, `.job`, `.properties` and their view types; nineteen events (`say`, `world_event`, `companion`, `call`, `act`, `stealth`, `climb`, `secret`, `building`, `need`, `eat`, `tame`, `grown`, `fish`, `job`, `property`, `busted`, `sell`, `lesson`); injection fields. |
| `world.ts` | `Building.door`, `.interior`, `.walkRoof`; `Climb`, `Secret`; `OpenArea.climbs`, `.secrets`. |
| `tuning.ts` | `CAMERA`, `EXPLORE`, `LIFE`, `STORY`, `NEEDS`, `CREATURES`, `JOBS`, `PROPERTY`. |
| `api.ts` | `OnboardingQuestion.kind`, `.max`, `.group`, `.help`, `.advanced`; `GamePlan`; `ApproveJobRequest`; `PLAN_LIMITS`; `StartJobRequest.notes`, `.review`; job status `review`; `Job.notes`, `.review`, `.plan`, `.planRound`; `GameRecord.camera`. |
| `pipeline.ts` | `PipelineInput.notes`, `.plan`, `.planChanges`; `PlanOutput`; `RunPlan`; `CheckNotes`. |

Seams created with them, so packages do not edit shared files:

- `packages/sim/src/open/{explore,city,wild,story,life,tutorial}/register.ts` exist, empty, and are imported by `open/register.ts`. System orders: explore 15, city 25, wild 32, story 42, life 50, tutorial 60.
- `packages/sim/src/open/impls.ts` has `WORLD_EVENT_IMPLS`, `COMPANION_ROLE_IMPLS`, `JOB_KIND_IMPLS`, `CREATURE_KIND_IMPLS`, checked by `coverage.test.ts`.
- `packages/runtime/src/ui/open/flesh/<Name>Hud.tsx`: one HUD layer per package, mounted by `OpenHud`.
- `packages/runtime/src/render3d/open/flesh/<name>.ts`: one 3D layer per package (`extras.ts` describes the interface), built and called by `OpenWorld3D`.
- `packages/runtime/src/audio/sfx/mapping.ts` has a silent handler for each new event; sounds are added in wave 2 by one pass.
- `@gen/pipeline` exports `runPlan` and `checkNotes` (placeholders in `src/plan.ts`).

## Rules for every work package

- **Branch and worktree.** Work on your own branch in your own worktree: `git checkout -B <branch> claude/cool-pascal-05g0qz`, `git status`, `pnpm install --offline --frozen-lockfile`. Commit in logical stages with plain messages and no attribution or co-author lines. Do not push. Never use bare `git stash`.
- **Heavy commands** go through `scripts/heavy.sh` (`scripts/heavy.sh pnpm vitest run packages/sim/src/open/life`, `scripts/heavy.sh pnpm --filter @gen/sim typecheck`, `scripts/heavy.sh --browser node ...`). Run the tests of the folder you changed while working, the package's tests before you finish, never the whole suite.
- **`@gen/spec`.** You may: remove `enabled: false` from ids your package implements; tune and add keys in your own tuning table; add optional fields to your own view types and your own spec block. Anything else in `@gen/spec`: do not change it, say what you need in your report. Never rename or remove anything.
- **Shared files you do not edit:** `packages/sim/src/open/register.ts`, `packages/runtime/src/ui/open/OpenHud.tsx`, `packages/runtime/src/render3d/open/OpenWorld3D.ts` (except the camera package), `packages/runtime/src/audio/sfx/mapping.ts`, the reference fixtures in `packages/spec/src/fixtures/`, and the golden hashes. Where you must touch a shared file (a registry table, a switch over entity kinds), make the smallest insertion and list it in your report.
- **Fixtures.** Tests use a copy of a reference fixture with your fields set (put the helper in your own test file or folder). Wave 2 adds the fields to the fixtures themselves.
- **Mechanics packages do not edit `packages/pipeline`, `packages/design` or `skills/`.** Instead, end your report with a section "For the pipeline": the spec fields to set, sensible tiers per family, constraints the compiler must enforce, and what a model should and should not write.
- **Verification.** Add static checks for your own spec fields under `packages/verify/src/open/` (dangling refs, impossible settings) in your own file, registered where the existing open checks are. A new objective needs its bot skill in `packages/verify/src/dynamic/open/` and a test that the bot completes a stage using it.
- **Presentation.** Players must see and understand the system without reading docs: prompts name the control, a HUD part shows state, the 3D world shows the thing. Use placeholders drawn in code where the art library has nothing; do not generate art. The 2D fallback renderer must not crash and should show new entities with a simple sprite; polish there is optional.
- **Done means** typecheck and tests pass for every package you touched, `packages/sim/src/coverage.test.ts` passes, the open-world acceptance run still passes if you touched the open-world sim, generator or bot (`GEN_OPEN_ACCEPTANCE=1 scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/open.acceptance.test.ts`), and the package README or this file describes what you built.

## Work packages

### O1 Design sheet and plan review (design, intake, server, web)

Onboarding becomes a design sheet: grouped questions (World, Play, Story, Systems), single choice, multiple choice and free text, with intake's reading of the prompt as the defaults, an "advanced" fold, and a free-text note. The camera is a question for open worlds (`available(CAMERA_MODES)`), the optional systems are a multiple-choice question (`available(OPEN_FEATURES)` filtered by family in `@gen/design`). Every answer changes the game deterministically: answers become axes in the intake state, and the pipeline reads axes, not prose. Free text is checked with `checkNotes` before it is stored. "Review the plan first" is on by default with a skip: the job runs the plan phase, stops in status `review` with `job.plan`, and `POST /approve` either builds it or revises it from the creator's change request (at most `PLAN_LIMITS.rounds`).

Owns: `packages/design/src/onboarding.ts` and its tests, `packages/pipeline/src/authoring/axes.ts`, `authoring/intake.ts`, `stages/intake.ts`, a new `packages/pipeline/src/prompts/preferences.ts` (how answers and notes are rendered for prompts), all of `packages/server/src` except the constants P1 names, and `apps/web`.

### P1 Pipeline depth (pipeline, infra numbers)

Budget of about six minutes and four dollars: deadline, per-call caps, verification budgets, Lambda timeout, stale-job timeout, cost cap. A story bible stage (premise, protagonist, rival, cast of eight to twelve with relationships, three acts with turning points, endings). Missions written per act: nine or ten story missions plus the finale, four to six side missions and activities, each with `act`, with calls and consequences. Deeper dialogue: trees with choices that set flags, conditional openings that follow the story, barks. Raised compile caps with verification scaled to match. The plan phase: `runPlan` (brief and story bible into a `GamePlan`, revised from change requests), `checkNotes`, and `PipelineInput.notes` and `.plan` used by the build. New vocabulary is used only through `openAvailable`, so it appears in prompts as the sim packages enable it.

Owns: `packages/pipeline/src` except the files O1 owns and `text/comprehension.ts` (K1), `infra/stack.yaml` numbers, `packages/server/src/handler.ts` `STALE_JOB_MS` only.

### K1 Clarity (sim guide, HUD, 3D, checks)

In the world: a beacon over the current target, a route ribbon on the ground toward it, icons over mission givers and things that can be used. In the HUD: the step with `how` (the control and the method), live `progress`, what comes `after`; a tutorial track for the first minutes (`OpenView.tutorial`: move, look, interact, the map, then the family's first verbs); a free-roam list (`OpenView.todo`) and the `track` command; honest prompts (the guide verb matches the prompt verb). In the sim: the offer flow (no stale dialogue before an offer card, no silent givers, no decline lock that hides the next step), the plan depth limit that makes long chains fall back to the win text, plain reasons on death, night and wanted. Checks: the comprehension test asks about each story mission without being handed the guide line, and static consistency checks catch promised steps that do not exist, blocks that drop tools, gather counts that cannot be met and choice flags nothing sets.

Owns: `packages/sim/src/guide/`, `packages/sim/src/open/tutorial/`, `packages/sim/src/open/missions/offers.ts` and `describe.ts`, `packages/runtime/src/ui/open/flesh/ClarityHud.tsx`, `packages/runtime/src/render3d/open/flesh/clarity.ts`, `packages/runtime/src/ui/play/` and `ui/objectives.ts`, `packages/pipeline/src/text/comprehension.ts`, a new `packages/verify/src/open/consistency.ts`.

### F1 Cameras (runtime, sim aim)

`chase` (third person behind the shoulder) and `first` (first person) cameras for the 3D open world beside the overhead one: mouse look with pointer lock, right stick, touch drag; movement relative to the camera; `InputFrame.look` so the player faces and aims where the camera looks, and interact prefers what is in front; a crosshair; a simple first-person weapon and hands drawn in code; vehicles driven from the seat or from behind; interiors with walls and a ceiling in these cameras; fog and the fade band at the view edge; sprites that stay upright and face the camera; the choice in the pause menu and on a key, remembered per browser, starting from `spec.meta.camera`.

Owns: `packages/runtime/src/render3d/` (camera, renderer, open-world camera rig; other packages add only their `flesh/` files), `packages/runtime/src/input/`, `packages/runtime/src/player/`, `ui/screens/Pause.tsx`, `packages/sim/src/combat/aim.ts` and the player-facing code that reads `look`.

### X1 Exploration (worldgen, sim, presentation)

Ordinary buildings with doors and generated interiors holding loot (`explore.interiors`); walkable roofs reached by ladders, pipes and vines, zip lines between roofs, jumps between close roofs, drops (`explore.roofs`, abilities `climb` and `vault`); hidden stashes, a hidden collectible with a HUD counter, notes to read (`explore.secrets`, `.collectible`, item kind `note`); POI kind `rooftop`; objective `discover`; triggers `discovered`, `entered_building`.

Owns: `packages/worldgen/src/open/` additions, `packages/sim/src/open/explore/`, `ui/open/flesh/ExploreHud.tsx`, `render3d/open/flesh/explore.ts`, tuning table `EXPLORE`.

### L1 Life (sim, presentation)

Bystanders who answer when spoken to, react to weapons, crime and the player's reputation, and can be robbed (`open.life.talk`, `.rob`, `Ped.lines`, `Ped.nerve`); named characters who call out as the player passes (`Npc.barks`) and face them; companions who follow, fight, ride along, go down and get up (`open.life.companions`, actions `recruit` and `dismiss`, condition `has_companion`); street events (`WORLD_EVENTS`, action `world_event`); the `act` command and `OpenView.nearby`.

Owns: `packages/sim/src/open/life/`, `ui/open/flesh/LifeHud.tsx`, `render3d/open/flesh/life.ts`, tuning table `LIFE`.

**What was built.** The life system is an OpenSystem (`packages/sim/src/open/life/`, order 50) and a ped brain the vehicle system calls first (`registerPedBrain`). The bystander the player faces within `LIFE.talkReach` appears in `OpenView.nearby` with engine-written acts ("Talk to the office worker", "Rob the office worker"); a plain Interact does the first act, the `act` command any of them. Talking stops them, turns them to the player and shows one of their `lines` (engine small talk without lines) as a `say` event and `EntityView.say` for `LIFE.saySeconds`; at two stars they recognise the player and back off, in a hostile faction's turf they refuse. A shot fired near them makes those in front cower; the player's melee lands on them as the assault the law already knows; by `nerve` (or `LIFE.fightBack`) they run, fight back after a `FAIR.minTell` telegraph, or phone the law, which reports the crime after `WANTED.reportDelay` even out of sight. Robbing (`open.life.rob`) holds them for `LIFE.robSeconds`, pays `LIFE.robMoney` and is a theft witnesses report; fighters without a gun in their face hit back, some just run. Barks: a character within `LIFE.barkRange` with line of sight says the first bark whose conditions hold, at most every `LIFE.barkEvery` seconds, facing the player; never while a dialogue, menu or cutscene holds the world. Companions (`recruit`, `dismiss`, `has_companion`, roles fighter, medic and gunner) are the NPC's own entity, pinned, flagged `Ally` and left on the neutral team, so the player's attacks never touch them and nothing they do is a crime; they follow and run to catch up, board the player's vehicle while seats are free (the escort's `followOrRide`, now shared), fight what is hostile to the player, go down instead of dying and get up after `LIFE.downSeconds` out of combat or at once when helped, regroup out of sight beyond `LIFE.regroup`, and take "wait", "follow" and "dismiss" (in front of them, or for everyone from the HUD). The medic heals out of combat; the gunner shoots from the passenger seat. A character with `Companion.after` done offers "Ask X to come along" in the prompt (an act, not a dialogue choice: dialogue is core). During an escort of the same NPC the mission moves them. Street events: mugging, ambush, supply_drop, trader and stranded ship (brawl, pursuit, street_race and rare_beast stay disabled). One at a time, every `LIFE.eventEvery[tier]` seconds after `LIFE.eventQuiet`, at least `LIFE.eventMin` tiles away and out of sight, hostiles only where `hostileSpawnOk` allows, never during an escort, tail, chase, race or timed stage or in a safe place; each has a card text, a pinned map marker, `world_event` start, done and missed events, a reward, and ends after `LIFE.eventSeconds`. Event hostiles have no faction (stopping them is no crime). Presentation: speech bubbles that keep a readable size from the overhead and street-level cameras, a ring and chevron on companions (a red cross while down), a beacon on the event; the HUD's nearby prompt (Interact, T, Y, each also a button), companion strip and event card. Checks: `open.life_ref` and `open.event_unfit` in `packages/verify/src/open/life.ts`, using the engine's own fit test (`@gen/sim/open/life/fit`). Tests: `packages/sim/src/open/life/*.test.ts` (bystanders, barks, companions, events, a recorded input replay, nothing hostile in view), `packages/verify/src/open/life.test.ts`, `packages/runtime/src/ui/open/flesh/life.test.ts`.

### V1 Survival depth (sim, presentation)

Hunger and warmth (`open.needs`), food (item kind `food`, the `eat` command, cooking as recipes at a fire), crops (block kind `crop`, item kind `seed`, `Block.grow`), animals (`spec.creatures`: prey, herd, pet, steed, fish), taming (objective `tame`, trigger `tamed`), fishing (tool kind `rod`, POI kind `fishing`).

Owns: `packages/sim/src/open/wild/`, `ui/open/flesh/WildHud.tsx`, `render3d/open/flesh/wild.ts`, tuning tables `NEEDS` and `CREATURES`.

### C1 City depth (sim, presentation)

Side jobs (`spec.jobs`, `JOB_KINDS`, objective `job`, trigger `job_done`, POI kind `job`), property (`spec.properties`, objective `buy`, trigger `property_bought`, condition `owns`, action `give_property`, POI kind `property`), selling to shops (`shop_sell`), armour (item kind `armor`, `PlayerView.armor`), being busted instead of killed at low wanted levels.

Owns: `packages/sim/src/open/city/`, `ui/open/flesh/CityHud.tsx`, `render3d/open/flesh/city.ts`, tuning tables `JOBS` and `PROPERTY`.

### M1 Missions and story (sim, presentation)

Acts (`open.story.acts`, `Mission.act`, condition `act`, trigger `act_began`, the act banner), calls (action `call`, `OpenView.call`, the rival's taunts), endings (`open.story.endings`, action `set_ending`), stealth (ability `sneak`, `Button.Sneak`, the notice meter, sight cones, working with the existing `spotted` fail) and the `tail` objective.

Owns: `packages/sim/src/open/story/`, `ui/open/flesh/StoryHud.tsx`, `render3d/open/flesh/story.ts`, tuning table `STORY`.

## Wave 2 (after the packages are merged)

- **P2 Authoring the new systems.** Map `OPEN_FEATURES` and the design-sheet axes to spec fields in the compiler; author creatures, jobs, properties, companions, bystander lines, barks and loot tables; enable `OPEN_FEATURES`; genre recipes, pattern cards and the skills in `skills/`; fake-model labels.
- **Presentation pass.** Sounds for the nineteen events, map glyphs, 2D fallback, a headless play check of each camera.
- **Reference games.** Add the new fields to `open_saltmarrow` and `open_sundered_vale`, update the golden hashes deliberately, run the acceptance test.
- **Real-model runs** through the `pipeline-smoke` workflow, fixes, docs (`STATUS.md`, `OPENWORLD.md`, `PIPELINE.md`), merge to `main`, deploy.
