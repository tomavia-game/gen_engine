# The game spec

A `GameSpec` is the whole design of one game as plain JSON: who the player is, what they fight, where they go, what they are asked to do, what people say, how it looks and sounds. The pipeline produces it and the runtime plays it. It holds no geometry, no pixels, no balance numbers and no code.

- Schema: `packages/spec/src/spec.ts` (zod; `parseSpec` validates and applies defaults).
- Vocabulary: `packages/spec/src/vocab.ts`. Numbers: `packages/spec/src/tuning.ts`.
- Examples: the four fixtures in `packages/spec/src/fixtures/`. Read one before the schema.

Models never write this shape. They fill flat authoring sections that `compile` in `@gen/pipeline` turns into a spec ([PIPELINE.md](PIPELINE.md)).

## Conventions

**Ids** are lower snake case, start with a letter, at most 48 characters, unique in their table. References are plain id strings.

**Empty means none.** `""` and `0` are the "none" values of reference and count fields. Open-world fields added to older schemas are optional and not defaulted, so a stored game keeps its exact shape; read them with `openTables(spec)`, `fleshTables(spec)` or `?? default`.

**Tiers.** A tier is an integer 1 to 5: 1 low, 3 standard, 5 extreme. Some open-world tiers run 0 to 5, where 0 switches the thing off. The sim turns tiers into numbers through `tuning.ts`, then scales them by the region's difficulty, the game's difficulty setting (`DIFFICULTY_SETTING`) and the balance multipliers verification found. A spec never holds a hit-point count, a speed or a cooldown.

**Flat logic.** A condition is `{test, ref, op, n}`, an action `{do, ref, n, at, text}`, a gate `{kind, ref, n}`, an objective `{type, ref, to, n}`. What `ref`, `n` and `at` mean depends on the id and is stated in that id's vocabulary description, which is exactly what the model reads.

```json
{ "test": "has_item", "ref": "beacon_key", "op": "ge", "n": 1 }
{ "do": "spawn_enemy", "ref": "frost_mite", "n": 3, "at": "old_bell", "text": "" }
```

**Flags and variables** exist by use (`set_flag`, `add_var`). Verify warns about a flag set and never read, or read and never set.

**Looks.** Every visible thing has a `LookRef`: `tags` is the model's description and what the asset stage searches the library with. The asset stage fills `asset` (a library id, or `gen:<key>` for a picture made for this game), `hue` (degrees to rotate the dominant hue band), `tint` and `scale`.

**Slot keys.** Art is asked for by slot key, never by asset id. The builders are in `packages/spec/src/slots.ts`: `player`, `enemy:<id>`, `boss:<id>`, `npc:<id>`, `item:<id>`, `weapon:<id>`, `proj:<owner>`, `object:<id>`, `objtype:<type>:<biome>`, `prop:<biome>:<category>` (with an optional `:<place>` for one kind of interior), `landmark:<id>`, `terrain:<biome>:<ground|wall|floor|path|platform>`, `cap:<biome>`, `backdrop:<biome>:<far|mid|near>`, `portrait:<id>`, `titlecard`.

**Text** is short, plain and player-facing; limits are in the schema. No markup, no emoji, no name of an existing game, character or franchise.

## Shape

| Field | Holds |
|---|---|
| `version` | `SPEC_VERSION`. |
| `meta` | Title, tagline, synopsis, `seed`, `view` (`side` or `top`), `render`, tone, intended `minutes`, `difficulty` (`relaxed`, `standard`, `tough`). Optional: `gen` and `sim` (versions, below), `mature` and `themes` (the creator confirmed 18 or older; shown as a content notice), `camera` (the camera an open world starts in), `runs` (a one-life game with a fixed set of run worlds, each proved by the bots; run 0 is the seed's own world), `hud` and `text` (below). |
| `brief` | The design brief's loop, fantasy and twist, and a `checklist` of requirements, each with a machine `check`. Kept for repair prompts and the share page. |
| `look` | `treatment`, `uiTheme`, `sfxKit`, health as `hearts` or `bar`, music moods, the title card. `gore` only in mature games. |
| `player` | Name, look, `hp`, `speed` and `jump` tiers, aim mode, starting abilities, weapon ids for `primary`, `secondary` and `special`, starting items. |
| `weapons` | `kind`, tiers for `damage`, `speed` (higher is faster), `range`, `knockback`, an element, and shot modifiers. `count` is hits in a melee combo, projectiles per ranged shot or orbs. `ammo` (an item id) gives the weapon a magazine of tier `mag`. |
| `enemies` | `archetype`, tiers for `toughness`, `speed`, `power`, `aggression`, an element, `flying`, a `minion` for spawners and splitters, drops, an optional custom `behavior`, an optional `faction`. |
| `bosses` | Toughness, movement style and one to four `phases`. A phase lasts until health falls to `untilHpPct` (the last uses 0) and has one to six attacks, each a pattern with `power` and `speed` tiers. |
| `npcs` | Name, role, look, a `bible` (personality, voice, wants) used to write dialogue, a dialogue id, an optional shop, the region and landmark they stand at. Open worlds add `faction` and `barks`. |
| `items` | `kind`, a `ref` for what it grants (ability, weapon or upgrade id) and an amount `n` (heal percent, currency value). |
| `upgrades` | Stat upgrades for level-up drafts and upgrade items. |
| `objects` | Interactables the story names (doors with gates, chests, switches, signs, portals). Generators place others from beats. By type, `item` is what it gives, `flag` what it toggles, `text` a sign's words or a portal's destination region. |
| `regions` | One to eight places: biome, layout, size, `difficulty` 1 to 10, palette, lighting, weather, ordered pacing `beats`, a weighted enemy mix, an optional boss, landmarks, `connections` (optionally gated), wave settings, an intro banner. A `top_open` region carries `district`. |
| `start` | The region the player starts in. |
| `quests` | Stages, each with tracker text, one `objective` and `then` actions. `main` quests form the path to the win; `auto` starts at game start; `next` chains. A quest holds at most `QUEST_STAGES_MAX` stages: models write at most eight, the rest is room for stages compile adds. `mission` makes it an open-world mission. |
| `dialogues` | Graphs. `starts` are entry points checked in order, the first whose conditions hold is used, and the last has none. Nodes have a speaker (`who`: an npc id, `player` or `narrator`), text, `next` or up to four `choices`, and actions. |
| `rules` | Event-condition-action: a trigger (`on`, `ref`, `n`), conditions (`if`), actions (`do`), once or repeating. |
| `behaviors` | Custom behaviours (below). |
| `progression` | The currency item, whether XP and level-up drafts are on, the upgrade ids offered. |
| `win` | `quest` (main chain done), `boss` (ref defeated), `flag` (ref set) or `survive` (n seconds), with closing text. |
| `lose` | `respawn` or `permadeath`, an optional time limit, text. Compile keeps `permadeath` only for a game of runs; open worlds always respawn. The death screen shows the engine's own line (`SimState.deathText`), not this text. |
| `text` | `goal` (one plain sentence: what to achieve), up to four intro lines, tutorial hints keyed by what they teach. |
| `feel` | An open world's handling model (below). |
| `controls` | The creator's bindings where they differ from the defaults (`packages/spec/src/controls.ts`). A value that does not parse reads as absent, so it can never stop a game loading. |
| `open`, `vehicles`, `factions`, `peds`, `blocks`, `recipes`, `jobs`, `properties`, `creatures` | Open worlds only (below). |

## Vocabularies

Every id a model may write is declared in `vocab.ts` with a one-line description (shown verbatim to the model by `describe()`), the views it works in and an optional `enabled: false`, which hides it from prompts and makes verify reject it. `available(table, view)` lists the usable ids. The descriptions are the authoritative statement of what each id does. `packages/sim/src/coverage.test.ts` fails when an enabled id has no implementation.

| Table | Implemented in |
|---|---|
| `ABILITIES` | `packages/sim/src/player/` (`ABILITY_IMPLS` says where each lives) |
| `WEAPON_KINDS`, `AIM_MODES`, `ELEMENTS` | `packages/sim/src/combat/` (`WEAPON_IMPLS`, `AIM_IMPLS`, `ELEMENT_IMPLS`) |
| `ENEMY_ARCHETYPES` | `packages/sim/src/ai/registry.ts` (`ARCHETYPES`), one module each in `packages/sim/src/ai/archetypes/` |
| `BOSS_PATTERNS`, `BOSS_MOVEMENT` | `packages/sim/src/boss/registry.ts` (`BOSS_PATTERN_IMPLS`), `packages/sim/src/boss/movement.ts` |
| `LAYOUTS`, `BEATS` | `packages/worldgen/src/build.ts` (`GENERATORS`) and the chunk and room tables under `packages/worldgen/src/side/` and `packages/worldgen/src/top/` |
| `OBJECT_TYPES` | `packages/sim/src/objects/index.ts` (`OBJECT_IMPLS`) |
| `OBJECTIVES`, `GATE_KINDS` | `packages/sim/src/logic/quests.ts` (`OBJECTIVE_IMPLS`), `packages/sim/src/logic/gates.ts` (`GATE_IMPLS`) |
| `TRIGGERS`, `CONDITIONS`, `ACTIONS` | `packages/sim/src/logic/index.ts` (`TRIGGER_IMPLS`, `COND_IMPLS`, `ACTION_IMPLS`) |
| `ITEM_KINDS`, `UPGRADE_STATS` | `packages/sim/src/logic/items.ts`, `packages/sim/src/logic/progression.ts` |
| `BIOMES`, `LIGHTING`, `WEATHER`, `TREATMENTS`, `UI_THEMES`, `MUSIC_MOODS`, `SFX_KITS`, `EMOTES` | the runtime (renderers, HUD themes, audio); worldgen picks materials and decor by biome |
| `VEHICLE_KINDS`, `FACTION_KINDS`, `POI_KINDS`, `DISTRICT_STYLES`, `BLOCK_KINDS`, `TOOL_KINDS`, `MISSION_FAILS`, `WORLD_EVENTS`, `JOB_KINDS`, `CREATURE_KINDS`, `CAMERA_MODES` | the open-world systems under `packages/sim/src/open/` and `packages/worldgen/src/open/` |

### Custom behaviours

`behaviors` is the escape hatch for what the archetypes do not cover: a state machine of up to eight states layered over an enemy's archetype. Each state has `enter` steps, `tick` steps run every `every` seconds, and transitions on conditions such as `player_near` or `hp_below`. Steps come from a fixed list. The sim interprets them with a step and hop budget (`packages/sim/src/logic/behaviors.ts`); any error disables the behaviour and the archetype takes over.

## How a game looks, reads and handles

Two optional fields in `meta` say how a game is presented, and one beside it how an open world handles. Compile writes `meta.hud` and `meta.text` into every new game and `feel` into every new open world; a stored game without them keeps loading and is never rewritten.

| Field | Holds | Absent means |
|---|---|---|
| `meta.hud` (`HudSpec` in `packages/spec/src/hud.ts`) | The HUD kit (`HUD_KITS`), and optionally an accent colour, the navigation aid, a density and whether a mission offer asks first. Presentation only: the simulation never reads it and the save hash ignores it. A value that does not parse reads as absent. [HUD.md](HUD.md) | The player chooses a kit from the stored spec with `hudOf`, the same one every time |
| `meta.text` (`TextStyle` in `packages/spec/src/textStyle.ts`) | A voice (`TEXT_VOICES`) and a density (`TEXT_DENSITIES`: `lean` or `bare` for a written game; `full` shows a game as before the field existed). The density picks the limits model-written text is held to (`TEXT_LIMITS`, in words and sentences per kind of text) and the message director's policy (`MESSAGE_POLICY`). | The text is checked and repaired by the rules it was written under, and shown at `lean` (`textStyleOf`, `writtenTextStyle`) |

| `feel` (`FeelSpec` in `packages/spec/src/feel.ts`) | A handling model (`FEEL_MODELS`), optionally another model's row for one axis (`move`, `camera`, `weapons`, `impact`) and `weight` and `kick` tiers. Names and tiers only: the numbers are the tables in the same file, turned into one `Handling` record by `resolveFeel`. Read for open worlds only (`handlingOf`). A value that does not parse reads as absent. [FEEL.md](FEEL.md) | The game moves, aims and hits exactly as before the field existed |

With `feel`, the simulation publishes `SimState.feel` (`FeelView`: stance, sprint, sights, spread, recoil, weapon change) each tick and sends a `feel` event for each moment (`FeelFx`: a crouch, a slide, a draw, a round loaded).

The text-style file also holds the patterns the text checks look for (`TEXT_TELLS`) and `VOICE_SENTENCE_WORDS`. `QuestView.brief` and `GuideView.brief` in `packages/spec/src/sim.ts` are the short tracker lines (verb and target) the simulation writes beside the full `instruction`; the bots read `instruction`, the screen shows `brief` below `full` density.

## Contracts beside the spec

| File | Additive fields worth knowing |
|---|---|
| `packages/spec/src/api.ts` | `GameRecord.variant` (`VariantMark`: set, key, label, tag, question) marks a published variant; `VariantSetView` is one set on `/variants`. `ApiHealth.telemetryCounts` (`TelemetryDayCounts`: batches accepted, sent twice and refused, with the reasons, today and yesterday). `PlayDataListResponse` and `PlayDataGameResponse` feed the owner's page. |
| `packages/spec/src/telemetry.ts` | The wire format (`TelemetryBatch`, strict: an unlisted field is refused; `TELEMETRY_NEWER_BATCH_FIELDS` and `TELEMETRY_NEWER_EVENTS` are what a page drops when an older API refuses them), the closed word lists (`STUCK_KINDS`, `TELEMETRY_REFUSALS` and others), the floors and caps (`TELEMETRY_LIMITS`), and the committed formats: `GameSummary` (a game's numbers), `GameTraces` and `SessionTrace` (per-play traces), `GameBrief`, `BriefFinding` and `BriefIndex` (briefs; `FINDING_KINDS`, `FINDING_CAUSES`), `ProbeFile`. [TELEMETRY.md](TELEMETRY.md) |

## What the engine guarantees around a spec

- **View compatibility.** An id whose `views` exclude the game's view is remapped by compile and flagged by verify.
- **Jumps fit the player.** Worldgen sizes side-view gaps and ledges from `sideEnvelope` for the abilities held at that point, and keeps required jumps within about 80% of it.
- **Lock and key.** A key or ability is placed before the gate that needs it; the progression solver proves the win is reachable with no dead end.
- **A difficulty ramp.** No region is more than `RAMP.maxStep` harder than the hardest one the player crosses to reach it; verify lowers it.
- **Waves.** In a game whose regions run waves, a `survive` objective counts waves, never seconds, and the first wave fields only the mix's weakest tier.
- **Fair attacks.** Every enemy and boss attack is telegraphed for at least `FAIR.minTell` seconds, bosses recover for `FAIR.minRecovery` between attacks and keep at most `FAIR.maxMinions`, and enemy projectiles stay under `FAIR.maxProjectileSpeedRatio` times the player's speed. Open worlds add `OPEN_FAIR`.

## Versions

A published game is immutable JSON that the browser rebuilds from `(spec, seed)`, so the code must keep doing for it what it did when the bots proved it. Two optional numbers in `meta` gate every rule that would move a stored game. Absent means 1.

| Field | Gates | Newest | Written by |
|---|---|---|---|
| `meta.gen` | what `@gen/worldgen` builds and generator-tied play rules | `GEN_VERSION` | `settleGenVersion` and, for open worlds, `settleOpenGenVersion` (`packages/pipeline/src/compile/gen.ts`): the lowest version a new game needs, nothing when it needs none |
| `meta.sim` | the simulation's rules of play | `SIM_VERSION` | `settleSimVersion` (`packages/pipeline/src/compile/sim.ts`): the current version into every new game |

Each rule has a named constant beside the version in `packages/spec/src/spec.ts` and is read at one place as `(spec.meta.sim ?? 1) >= SIM_BOSS_BODY`.

| Constant | Rule |
|---|---|
| `GEN_ARENA_PYLONS` | A pylon a defend stage names is placed inside the arena room of a `top_arena`. |
| `GEN_SIEGE` | During a defend stage, wave enemies nearer the defended object than the player go for it. |
| `GEN_PEOPLE_SEEN`, `GEN_PEOPLE_AT` | Regional top view: people stand in plain sight, and at the landmark the game names for them. |
| `GEN_ONE_COPY`, `GEN_ONE_COPY_SIDE` | A regional world holds one copy of a key item the game needs once, before the gate it opens. |
| `GEN_OPEN_SECRETS` | A hero who cannot break blocks gets secrets behind bushes or hangings. |
| `GEN_PUZZLE_OUTSIDE` | A puzzle outside a dungeon is a fenced pen opened by a block pushed on a plate, or nothing. It never blocks the story. |
| `GEN_OWN_STAIRS` | The stairs out of a dungeon never stand in the corridor back. |
| `GEN_FIGHT_PLACES` | A place that a fight's own rules send foes or items to stands inside the arena. |
| `GEN_SECRET_HOLLOW`, `GEN_SHUT_ROOMS`, `GEN_OWN_SHAFT` | Side hubs: a secret is a hollow in a wall without a doorway, a room that seals has a door in every way in, and ladders keep apart. |
| `GEN_OWN_GATES`, `GEN_OWN_SPOT`, `GEN_CLEAR_WALKS` | Side view: a gate stands only before its own exit, things the player uses stand out of reach of each other, and no rock hangs over a walkway. |
| `GEN_PAID_MOVES` | Side view: a move a quest step pays shapes the ground only past its payer. |
| `GEN_PATH_WIDTH` | Open world: a road through cliffs or water is as wide as the game's widest vehicle needs. |
| `GEN_ROOM_PEOPLE` | Open world: the people of a room stand in front of its furniture. |
| `SIM_BOSS_BODY` | A boss's body hurts only while one of its body attacks strikes. |
| `SIM_DRIVE_FLOOR` | A land vehicle the player drives is never slower than `VEHICLE.minOverSprint` times the sprint. |
| `SIM_BOSS_CALM` | A boss is harmless through a phase change. |
| `SIM_STEP_VEHICLE` | The vehicle the guide's step points at takes the Interact press. |
| `SIM_ESCAPE_ALIVE` | An open-world escape stage passes only alive and free; a knockout or an arrest fails it with Retry. |
| `SIM_DOOR_CLEAR` | A vehicle a mission or job gives parks clear of doorways. |
| `SIM_DEFEND` | A guarded pylon is as sturdy as its region's tier (`DEFEND_TARGET_HP`) and attackers head for it. |
| `SIM_ROOM_CLEARED` | A cleared room that shut its doors signals `room_cleared`. |
| `SIM_GUARD_VIEW` | A regional guard sees only inside the cone it looks along, and turns. |
| `SIM_PLATE_BLOCK` | The guide stays on the block a plate needs until it lies there. |
| `SIM_GUIDE_REACH` | The guide marks only what the player can get to now, else what opens the way. |
| `SIM_STEP_PRESS` | What the guide's step names takes the Interact press whenever it is in reach. |
| `SIM_PRESS_ENDS` | An Interact press nothing takes is forgotten after `FEEL.inputBuffer`. |
| `SIM_PICKUP_GATE` | A pickup with a gate stays where it lies until the gate is met, and says what it needs. |
| `SIM_BOSS_ROOM` | A side-view boss with a room wakes when the player enters it. |
| `SIM_FOES_POSTED` | Open world: foes of a later stage stand at their place, harmless, before the player arrives. |
| `SIM_SENT_REACH`, `SIM_SENT_CAP` | Regional: foes a rule sends arrive where they can reach the player, and a repeating rule keeps at most `SENT.maxAlive` alive. |
| `SIM_ALTAR_AGAIN`, `SIM_ACTIVATE_FRESH` | The guide returns to an altar that still wants more; an open-world stage that names an altar counts from its own start. |
| `SIM_SWITCH_STAYS` | Regional: a switch the generator placed to open a door stays on. |
| `SIM_DEFEAT_LEFT` | Regional: a defeat stage that asks for more foes than are left counts the ones beaten before it. |
| `SIM_CLOCK_ANY_CAR` | Open world: the clock of a timed stage that gives no vehicle leaves the slowest car of the street at least the time of the next harder timer tier. |
| `SIM_HAZARD_EASE` | Spikes, pits and traps take the balance key `hazard.damage`, which the balance pass may only lower. |

Who keeps what: an edit, a re-verification and a republish keep the versions a game holds. A stored game moves to the current simulation version only through the named republish option, which proves it under the newer rules first (`reverify` in `packages/pipeline/src/rebalance.ts`; `SIM_CHANGES` there says what a player notices per version).

To add a rule: raise the version, add a named constant, read it at the one place the behaviour changes, and add a test that a stored game without the field builds or plays exactly as before. A rule ships switched on for everyone only when no stored game loses a playtest in the replay gate. Before a rule joins a version, replay the stored games under the old and the new version (`packages/pipeline/scripts/replay.ts` with `--sim N`) and run the open-world acceptance run with `GEN_ACCEPT_SIM`: no game that passes may fail and no mission may be lost.

## Open worlds

A game with `open` is one seamless world ([OPENWORLD.md](OPENWORLD.md), [FLESHOUT.md](FLESHOUT.md)). Its `top_open` regions are districts of one map, and quests with `mission` are offered by givers on it.

| Field | Holds |
|---|---|
| `open` | `family`, `size`, `home` (the first safehouse: respawn and save point), `clock` (day length, start hour, `nights`: night danger from 0 calm, `sleep`), `wanted` (the law's `faction`, `""` turns it off; `max` stars; `heat`), `arsenal` (a weapon wheel and ammo), `startVehicle`, `deathCost`, `map` (`explore` reveals as the player travels), `layout` (`land`, or `islands` joined by bridges). Opt-in blocks: `explore`, `life`, `needs`, `story`. |
| `Region.district` | `style`, `density`, `traffic`, `peds`, `water`, `safe` (no hostile spawns), `turf` (the faction that holds it). |
| `Landmark.poi`, `interior` | The kind of point of interest (map icon, service) and whether it is a building with a generated interior. |
| `Quest.mission` | `kind`, `giver` (or `at`, a landmark, when nobody gives it), `requires` (all must hold before it is offered), `reward` tier, `rep` changes, `repeat`, `act`. |
| `QuestStage.begin`, `timer`, `fail` | Actions run when the stage begins and again on each retry, so they must be safe to run twice. `timer` is a tier, 0 none to 5 tight; seconds come from the route length (`missionTimer`). `fail` lists what fails the stage; a failed stage can be retried from its start. |
| `vehicles` | Tiers for speed, handling and toughness, seats, a mounted `weapon`, how common in `traffic`, a garage `price` tier. |
| `factions` | `kind`, `members` (enemy ids, weakest first), `turf`, starting `attitude`, `rivals`; for the law, `ranks`: who answers each wanted level. |
| `peds` | Ambient pedestrians: looks, where they walk, their `lines` and `nerve`. Never needed for progress. |
| `blocks` | `kind`, the `tool` and lowest tool `tier` that mine it, `hardness`, `drops`, the `item` that places it, where it occurs and how much, `solid`, `light`, an `object` it creates when placed (bed, storage, door), `grow` for crops. |
| `recipes` | Inputs, output, the `station` block it needs nearby, whether it is `known` from the start. |
| `jobs`, `properties`, `creatures` | Side jobs, places to buy and animals ([FLESHOUT.md](FLESHOUT.md)). |

## Adding a mechanic

A new enemy archetype as the example; other kinds of id follow the same path through other tables.

1. **Vocabulary.** Add the id to `ENEMY_ARCHETYPES` with one concrete, mechanical sentence and `views` if it works in one view only. If it will not be finished in this change, add `enabled: false`.
2. **Simulation.** One module in `packages/sim/src/ai/archetypes/`, registered in `ARCHETYPES` (`packages/sim/ARCHITECTURE.md` has the template). Every attack goes through `startTell` and `endTell` so the fairness floor holds. Sizes and speeds come from tiers and `tuning.ts`.
3. **Tests.** `coverage.test.ts` now requires the implementation. Add behaviour tests next to it: a telegraph at least `FAIR.minTell` before every hit, both views if it supports both, determinism.
4. **World generation**, if it needs placement or geometry: chunks or rooms under `packages/worldgen/src/side/` or `packages/worldgen/src/top/`, jumps inside the envelope, then `pnpm --filter @gen/worldgen stress`.
5. **Verification.** A new reference field goes into `refSites` (`packages/verify/src/refs.ts`). A new objective, gate, object or item kind must be taught to the solver (`packages/verify/src/solver/model.ts`) and the bot (`packages/verify/src/dynamic/`), and gets its instruction and target in `packages/sim/src/guide/`.
6. **Runtime.** Animation names, telegraph shapes, a sound for any new `SimEvent` (`packages/runtime/src/audio/sfx/mapping.ts` is typed over the event union, so a missing sound fails to compile), HUD labels.
7. **Prompts.** Usually nothing: prompts render the vocabulary with `describe()` and authoring schemas take enums from `available()`. Check `packages/pipeline/src/compile/view.ts` handles it in the wrong view.
8. **Design data.** Add it to the genre recipes and pattern cards in `packages/design/src/` where it belongs.
9. **Art**, if the library lacks it ([ASSETS.md](ASSETS.md)).
10. **Prove it.** Put it in a fixture or a test spec and play it headless with the bot.
