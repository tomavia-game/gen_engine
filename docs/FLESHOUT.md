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

What was built: `designSheet` in `@gen/design` lays out the sheet (World, Play, Story, Systems). Questions intake is least sure about come first, plus the camera for open worlds when at least two modes are available. Size, features and the other axes sit under "More options", and the note is always shown. Intake writes state `v: 3`; `v: 2` states still load. `designChoices(state, answers, notes)` in `authoring/axes.ts` is the one pure function that turns answers into typed choices, and `prompts/preferences.ts` renders them as a binding block. Four answers act in code: the camera sets `meta.camera`, the size sets `open.size`, the length clamps `meta.minutes`, and the difficulty sets `meta.difficulty`. Combat, progression, narrative, tone, features and the note still reach only prompts. On the server, `parseAnswers` checks each answer by its kind, and notes and change requests pass `checkNotes`; a refusal is a 422 and the job does not start. With `review` (on by default in the web app), the worker runs `runPlan` and the job waits in `review`. `POST /jobs/:id/approve` with the edit token either builds the plan or revises it, at most `PLAN_LIMITS.rounds` times. A refused or failed revision keeps the earlier plan and says so in `job.planNote`. If the first plan fails, the job builds without a review. The web app has the sheet (`components/make/Onboarding.tsx`, `lib/sheet.ts`) and the review screen (`PlanReview.tsx`). The progress target is six minutes, and prompts may be up to 600 characters.

### P1 Pipeline depth (pipeline, infra numbers)

Budget of about six minutes and four dollars: deadline, per-call caps, verification budgets, Lambda timeout, stale-job timeout, cost cap. A story bible stage (premise, protagonist, rival, cast of eight to twelve with relationships, three acts with turning points, endings). Missions written per act: nine or ten story missions plus the finale, four to six side missions and activities, each with `act`, with calls and consequences. Deeper dialogue: trees with choices that set flags, conditional openings that follow the story, barks. Raised compile caps with verification scaled to match. The plan phase: `runPlan` (brief and story bible into a `GamePlan`, revised from change requests), `checkNotes`, and `PipelineInput.notes` and `.plan` used by the build. New vocabulary is used only through `openAvailable`, so it appears in prompts as the sim packages enable it.

Owns: `packages/pipeline/src` except the files O1 owns and `text/comprehension.ts` (K1), `infra/stack.yaml` numbers, `packages/server/src/handler.ts` `STALE_JOB_MS` only.

What was built: open worlds have a 360 s deadline with every cap in `util/budget.ts` (regional games keep 170 s), a 900 s worker, a 17 minute stale-job timeout and a four-dollar cap. The top model writes a story bible after the brief (`stages/story.ts`); its cast joins the brief so the skeleton makes them NPCs; the missions are written by one mid call per act from the bible's mission plan and repaired one act at a time; compile builds `open.story` (acts, endings with one that always applies, the rival), each mission's act, barks, and `call` begin actions and `set_ending` once the sim enables them, under raised caps (24 quests, 28 dialogues, 16 NPCs, six conditional openings). The narrative writes in-character briefings, flag-setting choices and barks from the bible, split over two calls for large casts. `runPlan`, `checkNotes` and `PipelineInput.notes` and `.plan` are in `plan.ts` and `run.ts`. See PIPELINE.md, "Open worlds".

### K1 Clarity (sim guide, HUD, 3D, checks)

In the world: a beacon over the current target, a route ribbon on the ground toward it, icons over mission givers and things that can be used. In the HUD: the step with `how` (the control and the method), live `progress`, what comes `after`; a tutorial track for the first minutes (`OpenView.tutorial`: move, look, interact, the map, then the family's first verbs); a free-roam list (`OpenView.todo`) and the `track` command; honest prompts (the guide verb matches the prompt verb). In the sim: the offer flow (no stale dialogue before an offer card, no silent givers, no decline lock that hides the next step), the plan depth limit that makes long chains fall back to the win text, plain reasons on death, night and wanted. Checks: the comprehension test asks about each story mission without being handed the guide line, and static consistency checks catch promised steps that do not exist, blocks that drop tools, gather counts that cannot be met and choice flags nothing sets.

Owns: `packages/sim/src/guide/`, `packages/sim/src/open/tutorial/`, `packages/sim/src/open/missions/offers.ts` and `describe.ts`, `packages/runtime/src/ui/open/flesh/ClarityHud.tsx`, `packages/runtime/src/render3d/open/flesh/clarity.ts`, `packages/runtime/src/ui/play/` and `ui/objectives.ts`, `packages/pipeline/src/text/comprehension.ts`, a new `packages/verify/src/open/consistency.ts`.

### F1 Cameras (runtime, sim aim)

`chase` (third person behind the shoulder) and `first` (first person) cameras for the 3D open world beside the overhead one: mouse look with pointer lock, right stick, touch drag; movement relative to the camera; `InputFrame.look` so the player faces and aims where the camera looks, and interact prefers what is in front; a crosshair; a simple first-person weapon and hands drawn in code; vehicles driven from the seat or from behind; interiors with walls and a ceiling in these cameras; fog and the fade band at the view edge; sprites that stay upright and face the camera; the choice in the pause menu and on a key, remembered per browser, starting from `spec.meta.camera`.

Owns: `packages/runtime/src/render3d/` (camera, renderer, open-world camera rig; other packages add only their `flesh/` files), `packages/runtime/src/input/`, `packages/runtime/src/player/`, `ui/screens/Pause.tsx`, `packages/sim/src/combat/aim.ts` and the player-facing code that reads `look`.

What was built: `chase` and `first` are enabled in `CAMERA_MODES`. `render3d/open/rig.ts` (`CameraRig`, over the orbit camera) places them: the chase boom pulls in before buildings, blocks, rocks and the ground; first person sits at the eye or in the seat; mode changes and getting in or out blend over `CAMERA.blend`, and a vehicle camera swings back behind the heading after `CAMERA.recentre`. Look input (`input/dom.ts`, `core.ts`, `camera.ts`): pointer lock on click (the capturing click never attacks), Esc frees it, menus free it and closing them takes it back; the right stick, Z and X, and a drag on the right half of a touch screen look too. In these modes the input layer fills `InputFrame.look`, rotates movement by the yaw and sets `cursor` to the cell under the crosshair within `BLOCKS.reach`. The sim (`combat/aim.ts`, `player/top.ts`, `objects/index.ts`) faces and aims along `look` in every aim mode, with a small assist cone, and interact prefers what is in front; without `look`, golden replay hashes of both reference worlds are unchanged (`combat/look.test.ts`). Drawing: fog matched to the draw radius, a dithered fade band at the edge of `OPEN_FAIR.view`, no cutaway or tilt-shift, upright cards choosing front, back or side frames or a flip (`facing.ts`), upright telegraph warnings, the player hidden in first person with the shadow kept, and `worldToScreen` that sends points behind the camera off the bottom edge (`project.ts`). Hands and the held item are drawn in code in an overlay pass (`viewmodel.ts`), with a crosshair and a hit marker (`ui/camera/Crosshair.tsx`). Interiors get room-height walls, a ceiling and their own rig. The game starts in `spec.meta.camera` unless the player chose one (`gx.camera`); the pause menu has a Camera row and Y cycles. `scripts/open-shell.mjs --camera <mode>` takes the screenshots.

### X1 Exploration (worldgen, sim, presentation)

Ordinary buildings with doors and generated interiors holding loot (`explore.interiors`); walkable roofs reached by ladders, pipes and vines, zip lines between roofs, jumps between close roofs, drops (`explore.roofs`, abilities `climb` and `vault`); hidden stashes, a hidden collectible with a HUD counter, notes to read (`explore.secrets`, `.collectible`, item kind `note`); POI kind `rooftop`; objective `discover`; triggers `discovered`, `entered_building`.

Owns: `packages/worldgen/src/open/` additions, `packages/sim/src/open/explore/`, `ui/open/flesh/ExploreHud.tsx`, `render3d/open/flesh/explore.ts`, tuning table `EXPLORE`.

**What was built.**
- *Generator* (`packages/worldgen/src/open/explore*.ts`, README "Exploration"): runs only when `spec.open.explore` is set, on its own RNG fork, after everything else, so the golden hashes stand. It builds:
  - enterable ordinary buildings with template rooms (warehouse, shop, flat, cabin) and searchable containers;
  - flat roofs made walkable, with a ladder, drainpipe or vines by district style, close neighbours to jump to, and downhill zip lines;
  - stashes off the roads, the collectible and every note.
- *Sim* (`packages/sim/src/open/explore/`, system order 15). The player has a level, 0 in the street and 1 on a roof (`EntityView.level`, `z`, `Flag.Raised`).
  - *The jump button* (G on a keyboard; the sim's Jump bit, which top view did not use on foot) does one of these:
    - climbs up or down (`climb`, `climbPerFloor`);
    - rides a zip line;
    - jumps to a roof within `roofGap` and `roofStep` (`climb` or `vault`);
    - drops to the street. A drop hurts from above `safeDrop` storeys and never kills from full health.
    - vaults a low wall, fence, pit or one-tile gap (`vault`, `vaultGap`, `vaultAir`, `vaultCooldown`).
  - *Roofs*: on a roof the system moves the player itself, confined to roof tiles of the same height.
  - *Interact*:
    - searches a stash, which gives an item or money;
    - reads a note, which shows its text and sets the flag in `ref`.
  - *Collectibles* are taken by walking into them.
  - *Events and triggers*:
    - finding anything emits `secret` and `discovered` (ref `<id>|secret`);
    - going through a door emits `building` and `entered_building`;
    - places the core discovers fire `discovered` with `<poi>|<kind>`.
  - *Hits and shots*:
    - melee, contact and stomp hits never cross levels (`HIT_VETOES` in `combat/damage.ts`);
    - shots between a roof and the street ignore the wall between (`SHOT_HOOKS` in `combat/projectiles.ts`).
  - *Objective `discover`*: ref is a POI kind, `"secret"` or `""`. It counts what is found after the stage began.
  - *Guide*:
    - says "Search the hidden stash in …", "Pick up the …", "Read the …" or "Find a tower: one is in …";
    - routes any spot on a roof: "Climb the ladder up to the roof in …", "Jump across to the next roof", "Ride the zip line to the next roof", "Climb down the drainpipe", "Drop down to the street".
  - *View and saves*: `state.open.explore` holds the prompt, what it is about, counts and found ids. Found secrets, entered buildings, the level and a move in progress are saved.
- *Verify*:
  - `src/open/explore.ts` holds the static checks (`open.explore_ref`, `open.explore_climb`, `open.explore_discover`) and the solver's `discover` predicate;
  - `src/dynamic/open/explore.ts` is the bot skill for discover stages and any step over roofs. It is tested on a generated city: four finds, and a find that is only on a roof.
- *Player*:
  - `ExploreHud` shows the prompt naming the action with its key (on touch the prompt is the button), the collectible counter and an "On the roof" badge;
  - `render3d/open/flesh/explore.ts` draws ladders, drainpipes, vines, zip cables with posts, roof clutter, door frames on enterable buildings, and pulsing glints over secrets not yet found.
- *Not built*:
  - POI kind `rooftop` stays disabled, so `reach` and `talk` never target a roof, though the route guide handles spots on roofs;
  - pursuers do not lose sight of a player on a roof any sooner than elsewhere (the roof tile is solid, so street line of sight is often blocked already);
  - map markers for doors and found secrets.

### L1 Life (sim, presentation)

Bystanders who answer when spoken to, react to weapons, crime and the player's reputation, and can be robbed (`open.life.talk`, `.rob`, `Ped.lines`, `Ped.nerve`); named characters who call out as the player passes (`Npc.barks`) and face them; companions who follow, fight, ride along, go down and get up (`open.life.companions`, actions `recruit` and `dismiss`, condition `has_companion`); street events (`WORLD_EVENTS`, action `world_event`); the `act` command and `OpenView.nearby`.

Owns: `packages/sim/src/open/life/`, `ui/open/flesh/LifeHud.tsx`, `render3d/open/flesh/life.ts`, tuning table `LIFE`.

### V1 Survival depth (sim, presentation)

Hunger and warmth (`open.needs`), food (item kind `food`, the `eat` command, cooking as recipes at a fire), crops (block kind `crop`, item kind `seed`, `Block.grow`), animals (`spec.creatures`: prey, herd, pet, steed, fish), taming (objective `tame`, trigger `tamed`), fishing (tool kind `rod`, POI kind `fishing`).

Owns: `packages/sim/src/open/wild/`, `ui/open/flesh/WildHud.tsx`, `render3d/open/flesh/wild.ts`, tuning tables `NEEDS` and `CREATURES`.

**What was built.** The `wild` system (`packages/sim/src/open/wild/`, order 32) does nothing in a game without needs, creatures, food, seeds, crops or a rod; with none of them a run is identical to one without the system. Hunger and warmth drain by their tier, warn once at low and starve the player down to `NEEDS.floorPct`, never to death; warmth drains only at night or in a cold biome and returns near a lit light block. Eating (`eat` command, the quick slot, or the HUD's Eat button) fills hunger by the food's tier; cooking is an ordinary recipe at a station block such as a campfire. Animals spawn around the player in their districts by abundance (night animals only at night) and despawn far away: prey flees when hit or approached, herd, pet and steed animals graze, fish are never entities. Hunting is the ordinary swing or projectile; drops count as gathered. Feeding a pet, herd animal or steed its food the number of times its hp tier says tames it: a pet follows and bites foes, a herd animal stays near where it was tamed and gives its `gives` item once a day, a steed becomes an owned mount vehicle; each fires the `tame` event and the `tamed` trigger, and objective `tame` counts them. A seed planted on open ground (the interact prompt) grows through `NEEDS.growStages` stages from the clock, so crops grow while the player is away or asleep; grown, interact harvests its drops; taken down unripe it gives the seed back. With a rod, interact facing water casts; a bite comes after a seeded wait (shorter with a better rod and at a fishing spot) and must be answered inside `NEEDS.biteWindow`. The engine writes every prompt ("{interact} Feed the Ridge Goat Wheat (0 of 2)"), the `tame` instruction and its food chain in the guide, and item sources for hunted, grown and fished items. `@gen/verify` checks creature, seed, crop and food references, that tame food and hunger food can be had, and that a rod has fish and fish a rod (codes `wild.*`); the solver treats animals, fish and grown crops as item sources; the open-world bot hunts for food and tames (`dynamic/open/wild.ts`). On screen: needs bars and Eat buttons, the prompt with a touch button, animals as upright cards (library art under `creature:<id>` when it exists, else code-drawn) with a heart when tame, crop stages, the fishing line and bobber. Not built: the bot does not grow crops or fish, herd animals do not breed, warmth has no clothing.

### C1 City depth (sim, presentation)

Side jobs (`spec.jobs`, `JOB_KINDS`, objective `job`, trigger `job_done`, POI kind `job`), property (`spec.properties`, objective `buy`, trigger `property_bought`, condition `owns`, action `give_property`, POI kind `property`), selling to shops (`shop_sell`), armour (item kind `armor`, `PlayerView.armor`), being busted instead of killed at low wanted levels.

Owns: `packages/sim/src/open/city/`, `ui/open/flesh/CityHud.tsx`, `render3d/open/flesh/city.ts`, tuning tables `JOBS` and `PROPERTY`.

### M1 Missions and story (sim, presentation)

Acts (`open.story.acts`, `Mission.act`, condition `act`, trigger `act_began`, the act banner), calls (action `call`, `OpenView.call`, the rival's taunts), endings (`open.story.endings`, action `set_ending`), stealth (ability `sneak`, `Button.Sneak`, the notice meter, sight cones, working with the existing `spotted` fail) and the `tail` objective.

Owns: `packages/sim/src/open/story/`, `ui/open/flesh/StoryHud.tsx`, `render3d/open/flesh/story.ts`, tuning table `STORY`.

**What was built.** All six M1 ids are enabled (ability `sneak`, objective `tail`, actions `call` and `set_ending`, condition `act`, trigger `act_began`). The story system (`packages/sim/src/open/story/`, order 42, saved under `story`) runs calls, acts, endings, the notice meter and tails. Calls queue (at most `STORY.callQueue`), stay on screen for `callBase` plus `callPerChar` per character, keep `callGap` between them, wait while a dialogue, menu or cutscene has the screen, are dropped when the caller is dead or unknown, and a call in a stage's `begin` is not repeated on a retry. The current act is the lowest act with an unfinished story mission (or finale); when it rises the sim shows the act banner, emits `act` and fires `act_began`. Missions of a later act are held back: their offer card and markers are taken back in sync (the offers module is untouched; it can call the exported `actAllows`). On winning, the ending chosen by `set_ending`, else the first whose conditions hold, replaces the win text; its title goes out as a banner, its id is kept in the state and as the flag `ending:<id>`. Sneaking (hold Sneak with the ability, on foot) moves at `sneakSpeed` and shrinks how far watchers notice the player. Watchers are the members of the faction a `spotted` fail names (for the law, its members and crewed pursuit cars); each sees in a cone of `sightCone` degrees out to `sight` tiles, blocked by walls, and hears a walking player within `hear`. Their notice fills over `noticeFill` seconds and drains over `noticeDrain`; the `spotted` fail now triggers when it fills, not at first sight. `playerHidden(g)` answers "is the player hidden" for other systems. The `tail` objective starts the target (an NPC on foot along the roads, or the vehicle the stage's `begin` spawned, driven by the AI) once the player is near, fails as spotted when the player is too close for too long, as lost after `lostSeconds` beyond the far edge, and completes when the target arrives; its guide lines and fail lines are engine-written. Static checks are in `packages/verify/src/open/story.ts` (codes `open.story_*`), the bot skill in `packages/verify/src/dynamic/open/tail.ts`. The HUD layer (`StoryHud.tsx`) shows the call card with a Hang up control, the act banner, an "Act n of m" chip on the map and pause screens, the notice meter and the tail gauge; the 3D layer (`render3d/open/flesh/story.ts`) lays sight cones on the ground (readable from any camera) and floats a marker over the tail target. Sneak is bound to Left Ctrl and the left stick button. Not done: the bot does not press Sneak, sneaking does not affect wanted witnesses, and the end screen has no title field of its own.

## Wave 2 (after the packages are merged)

- **P2 Authoring the new systems.** Map `OPEN_FEATURES` and the design-sheet axes to spec fields in the compiler; author creatures, jobs, properties, companions, bystander lines, barks and loot tables; enable `OPEN_FEATURES`; genre recipes, pattern cards and the skills in `skills/`; fake-model labels.
- **Presentation pass.** Sounds for the nineteen events, map glyphs, 2D fallback, a headless play check of each camera.
- **Reference games.** Add the new fields to `open_saltmarrow` and `open_sundered_vale`, update the golden hashes deliberately, run the acceptance test.
- **Real-model runs** through the `pipeline-smoke` workflow, fixes, docs (`STATUS.md`, `OPENWORLD.md`, `PIPELINE.md`), merge to `main`, deploy.
