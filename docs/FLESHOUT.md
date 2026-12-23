# Open worlds: the optional systems

What sits on top of the open-world core described in [OPENWORLD.md](OPENWORLD.md): a design sheet and plan review before a build, three cameras, guidance in the world, buildings and roofs to explore, people who react, hunger and animals, side jobs and property, and a story in acts.

## Rules for every system here

1. **Opt-in, one spec field each.** A game without the field parses, builds, plays and verifies exactly as before, draws no random number for the system and saves no data for it.
2. **Optional content never blocks the story.** Nothing here is required for a story mission or the finale unless a stage's objective names it (`tail`, `discover`, `tame`, `job`, `buy`), and each of those has a guide instruction, a target and a bot skill. The pipeline's ladder cuts optional content before it cuts a mission.
3. **The engine writes instructions.** Prompts, job steps, event cards and lessons are written by the sim from spec names. Model text (barks, bystander lines, calls, act intros, endings) never carries an instruction the player needs.
4. **Tiers in the spec, numbers in tuning.** One table per system in `packages/spec/src/tuning.ts`.
5. **Fairness holds in every camera.** Chase and first person see further than overhead, so the renderer fades entities in across `CAMERA.fadeBand` at the edge of `OPEN_FAIR.view` and fogs beyond it. The sim's spawn rules do not change.

Each system has a folder under `packages/sim/src/open/`, a HUD layer in `packages/runtime/src/ui/open/flesh/` and a 3D layer in `packages/runtime/src/render3d/open/flesh/`.

| System | Switched on by | Sim folder | Tuning | Static checks |
|---|---|---|---|---|
| Exploration | `open.explore` | `explore/` | `EXPLORE` | `packages/verify/src/open/explore.ts` |
| Life | `open.life`, `Npc.barks`, `Ped.lines` | `life/` | `LIFE` | `packages/verify/src/open/life.ts` |
| Survival depth | `open.needs`, `spec.creatures`, crop blocks | `wild/` | `NEEDS`, `CREATURES` | `packages/verify/src/open/wild.ts` |
| City depth | `spec.jobs`, `spec.properties`, armour items | `city/` | `JOBS`, `PROPERTY` | `packages/verify/src/open/city.ts` |
| Story | `open.story`, `Mission.act` | `story/` | `STORY` | `packages/verify/src/open/story.ts` |
| Tutorial and to-do | every open world | `tutorial/` | | |

## Design sheet and plan review

- **The sheet.** `designSheet` in `packages/design/src/onboarding.ts` lays out grouped questions with intake's reading of the prompt as defaults, and a free-text note. `designChoices` in `packages/pipeline/src/authoring/axes.ts` turns answers into typed choices. Camera, size, length and difficulty act in code; the other answers and the note reach prompts only.
- **Notes are checked** with `checkNotes` before they are stored. A refusal stops the job from starting.
- **Plan review.** With `review`, the worker runs `runPlan` and the job waits in status `review` with `job.plan`. `POST /api/jobs/:id/approve` builds the plan or revises it from the creator's change request, at most `PLAN_LIMITS.rounds` times. A failed revision keeps the earlier plan.
- **A request that names a sandbox game** is mapped to a family by `namedSandbox` (`packages/design/src/sandbox_refs.ts`). The name never reaches game text.

## Cameras

`spec.meta.camera` is `overhead`, `chase` or `first` (`CAMERA_MODES`). The creator chooses on the sheet; the player switches in the pause menu, remembered per game on the device.

- The rig is `packages/runtime/src/render3d/open/rig.ts`. The chase boom pulls in before walls; first person sits at eye height or in the seat.
- In chase and first person the input layer fills `InputFrame.look`, and the sim faces and aims along it with a small assist cone. Interact prefers what is in front.
- Anything drawn in the world must read in all three: `packages/runtime/src/render3d/open/flesh/view3.ts` has the helpers.

## Guidance in the world

- The guide adds `how` (the method, with the control drawn for the device), `progress` and `after` to every step.
- **Tutorial** (`tutorial/lessons.ts`): one lesson at a time, each ended by doing it or after a timeout, so it never stalls and never takes input away.
- **To-do list** (`OpenView.todo`): what there is to do now, nearest first. Systems add entries with `registerTodoSource`; the `track` command chooses which mission the guide follows.
- In 3D: a beacon over the target, a route on the ground, icons over givers and usable things (`clarity.ts`).

## Exploration

`open.explore` holds tiers for `interiors`, `roofs` and `secrets`, and a `collectible`.

- **Generator** (`packages/worldgen/src/open/explore.ts`): enterable ordinary buildings with template rooms and containers; walkable flat roofs with a ladder, pipe or vines, jumps between close roofs and zip lines; stashes, the collectible and notes. It runs last on its own RNG fork, so a world without it is unchanged.
- **Sim.** The player has a level, street or roof. The jump button climbs, rides a zip line, jumps to a near roof, drops or vaults (abilities `climb`, `vault`). A drop never kills from full health. Melee hits never cross levels.
- **Objective `discover`** counts what is found after the stage began. The guide routes to any spot on a roof.
- POI kind `rooftop` is disabled: `reach` and `talk` never target a roof.

## Life

- **Bystanders.** The pedestrian the player faces can be talked to (and robbed, when the game allows it). They react to the player's standing: recognised at two stars, unwilling in hostile turf.
- **Barks.** A named character in sight says the first bark whose conditions hold. The world does not tick during dialogue, so no bark interrupts one.
- **Companions.** `recruit` makes an NPC follow: they fight hostiles, ride along, go down instead of dying and get up again. The player cannot hurt them and is not blamed for what they do.
- **Street events** (`WORLD_EVENTS`): one at a time, out of sight, never in a safe place or during an escort, tail, chase, race or timed stage. Each has a card and a marker, and its hostiles pass `hostileSpawnOk`.

## Survival depth

- **Needs.** Hunger and warmth drain, warn when low and lower health to `NEEDS.floorPct`, never to death.
- **Food** is eaten for its tier; cooking is a recipe at a station.
- **Animals** (`spec.creatures`, `CREATURE_KINDS`): prey to hunt, herds, pets and steeds tamed by feeding, fish.
- **Crops** grow from seeds on crop blocks; **fishing** needs a rod and a shore.
- The bot hunts, tames and fishes. It does not grow crops.

## City depth

- **Side jobs** (`JOB_KINDS`): offered at the job's place, started and stopped by the `job` command. Each step has an engine-written instruction and target.
- **Property**: bought at its door; a safehouse is a respawn point and a spawn veto, heals, saves, parks a vehicle and banks income.
- **Selling** to a shop never takes quest items, keys, weapons, ammo, armour or the last tool of a kind.
- **Armour** takes damage first and is lost on a fall or an arrest.
- **Arrests.** At low stars a player on foot is arrested instead of knocked out: it costs less than a fall and keeps every item.

## Story

- **Acts.** `open.story.acts` with `Mission.act`. Missions of a later act are held back until the earlier acts' story missions are done. An act banner shows when the act rises.
- **Calls.** Action `call` queues a phone or radio line from a living NPC. Calls wait for dialogue and menus.
- **Endings** are tried in order on winning: the one `set_ending` chose, else the first whose conditions hold. Compile makes sure one always applies.
- **Stealth.** Ability `sneak`; watchers see in a cone blocked by walls and fill a notice meter. The fail `spotted` triggers when it fills.
- **Tail.** Objective `tail`: too close is spotted, too far for too long is lost, the target's arrival completes it.

## In the pipeline

A story bible stage plans the cast, acts and endings; missions are written one act at a time; compile builds the optional tables in `packages/pipeline/src/compile/open/flesh/`. See [PIPELINE.md](PIPELINE.md#open-worlds).
