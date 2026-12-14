# The game spec

A `GameSpec` is the whole design of one game as plain JSON: who the player is, what they fight, where they go, what they are asked to do, what people say, and how it looks and sounds. It is the one artifact the pipeline produces and the runtime plays. It never contains geometry, pixels, numbers for balance, or code.

- Schema: `packages/spec/src/spec.ts` (zod; `parseSpec` validates and applies defaults).
- Vocabulary: `packages/spec/src/vocab.ts`.
- Numbers: `packages/spec/src/tuning.ts`.
- Two complete examples: `packages/spec/src/fixtures/side_emberwake.ts` (side view) and `top_lanternfox.ts` (top view). Every package tests against them; read one before reading the schema.

Models never write this shape directly. They fill flat authoring sections that `compile()` in `@gen/pipeline` turns into a `GameSpec` (see [PIPELINE.md](PIPELINE.md)). Everything below is about the canonical spec.

## Shape

| Field | What it holds |
|---|---|
| `version` | Always `1` (`SPEC_VERSION`). |
| `meta` | Title, tagline, synopsis, `seed`, `view` (`side` or `top`), `render` (`2d`; `3d` is reserved for the top-view 3D renderer in progress), tone, intended `minutes`, difficulty setting (`relaxed`, `standard`, `tough`). |
| `brief` | The design brief's core: loop, fantasy, twist, and a `checklist` of requirements, each with a machine `check` (for example `has_boss`, `min_quests`, `uses_layout`). Kept for repair prompts and the share page. |
| `look` | Post-process `treatment`, HUD `uiTheme`, `sfxKit`, health display (`hearts` or `bar`), music moods for title, explore, combat and boss, and the title card. |
| `player` | Name, look, `hp`, `speed` and `jump` tiers, aim mode, starting abilities, weapon ids for the primary, secondary and special buttons, starting items. |
| `weapons` | Each with a `kind` and `damage`, `speed`, `range`, `knockback` tiers, element, and shot modifiers (`count`, `spread`, `pierce`, `bounce`, `homing`, `arc`). |
| `enemies` | Each with an `archetype` and `toughness`, `speed`, `power`, `aggression` tiers, element, `flying`, a `minion` for spawners and splitters, drops, and an optional custom `behavior`. |
| `bosses` | Toughness tier, movement style, and one to four `phases`, each lasting until health falls to `untilHpPct`, with one to six attacks (pattern plus `power` and `speed` tiers) and a bark. Intro and defeat lines. |
| `npcs` | Name, role, look, a character `bible` (personality, voice, wants) used to write dialogue, a dialogue id, an optional shop, and the region (and optional landmark) they stand in. |
| `items` | Each with a `kind` (key, consumable, quest, currency, ability, upgrade, weapon, collectible, heal), a `ref` for what it grants, and an amount `n`. |
| `upgrades` | Stat upgrades for level-up drafts and upgrade items. |
| `objects` | Explicitly authored interactables (doors with gates, chests, switches, signs, portals and so on). Generators also place objects from beats; this table is for objects the story needs to name. |
| `regions` | One to eight places. Each has a biome, a layout, a size (`S`, `M`, `L`), a difficulty from 1 to 10, a palette, lighting, weather, an ordered list of pacing `beats`, an enemy mix with weights, an optional boss, named landmarks, `connections` to other regions (optionally gated), optional wave settings and an intro banner. |
| `start` | The region the player starts in. |
| `quests` | Main and side quests made of stages; each stage has tracker text, one `objective`, and actions to run when it completes. `next` chains quests. |
| `dialogues` | Conversation graphs: conditional entry points (`starts`), nodes with speaker, text, emote, `next` or up to four `choices`, and actions. |
| `rules` | Event-condition-action rules: a `trigger` (`on`, `ref`, `n`), conditions (`if`) and actions (`do`), once or repeating. |
| `behaviors` | Custom behaviours: small state machines layered over an enemy's archetype (see below). |
| `progression` | Currency item, whether XP and level-up drafts are on, and the upgrade ids offered. |
| `win` | `quest` (main quest chain done), `boss` (ref defeated), `flag` (ref set) or `survive` (n seconds), with closing text. |
| `lose` | `respawn` or `permadeath`, an optional time limit, and text. Compile keeps `permadeath` only when the creator chose a game of runs (the "Short runs" structure or the roguelite genre); open worlds always respawn. The text is used on the end card only where it is true: the death screen shows the engine's own line (`SimState.deathText`: what knocked the player down, where, and a tip), and a run lost to the time limit says time ran out unless the lose text names no boss or enemy. |
| `text` | Up to four intro lines and tutorial hints keyed by what they teach. |

## Conventions

**Ids.** Lower snake case, starting with a letter, at most 48 characters (`/^[a-z][a-z0-9_]{0,47}$/`), unique within their table. References are plain id strings. `compile()` slugs and de-duplicates ids, and verify's reference passes rename or drop anything that does not resolve.

**Tiers.** Wherever a field is a tier, it is an integer from 1 to 5: 1 low, 3 standard, 5 extreme. The sim turns tiers into numbers through the tables in `tuning.ts`, then scales them by the region's difficulty (`difficultyHpMul`, `difficultyDamageMul`), the game's difficulty setting (`DIFFICULTY_SETTING`) and the balance multipliers verification found. A spec never contains a hit-point count, a speed in tiles per second, or a cooldown in seconds.

**Flat conditions and actions.** Logic is deliberately flat so models can fill it reliably and code can check it:

```json
{ "test": "has_item", "ref": "beacon_key", "op": "ge", "n": 1 }
{ "do": "spawn_enemy", "ref": "frost_mite", "n": 3, "at": "old_bell", "text": "" }
```

A condition is `{test, ref, op, n}`; an action is `{do, ref, n, at, text}`; a gate is `{kind, ref, n}`; an objective is `{type, ref, to, n}`. The meaning of `ref`, `n` and `at` depends on the id and is stated in the id's vocabulary description, which is exactly what the model sees. Empty strings and zero are the "none" values.

**Flags and variables.** Flags (booleans) and variables (numbers) are created by use: `set_flag`, `add_var` and so on. Verify warns about flags that are set but never read (`flag.unused`) and about flags that are read but never set (`flag.never_set`). Whether the win is still reachable is a separate check by the progression solver.

**Look references.** Every visible thing has a `LookRef`: `tags` (the model's description, used to search the library), plus `asset`, `hue`, `tint` and `scale`, which the asset stage fills in.

**Slot keys.** Art is requested by slot key, never by asset id, so generators and the runtime do not need to know the library. Keys are built by the `slot` helpers in `packages/spec/src/slots.ts`: `player`, `enemy:<id>`, `boss:<id>`, `npc:<id>`, `item:<id>`, `weapon:<id>`, `proj:<owner id>`, `object:<id>`, `objtype:<type>:<biome>`, `prop:<biome>:<category>` (and `prop:<biome>:<category>:<place>` for a room piece of one kind of interior, such as a clinic's bed or a shop's counter; a bundle without that slot draws `prop:<biome>:<category>`), `landmark:<id>`, `terrain:<biome>:<ground|wall|floor|path|platform>`, `cap:<biome>`, `backdrop:<biome>:<far|mid|near>`, `portrait:<id>`, `titlecard`. Decor categories are listed in `DECOR_CATEGORIES`.

**Text.** Player-facing, short and plain; length limits are in the schema. No markup, no emoji, and never the name of an existing game, character or franchise.

## The vocabularies

Every id a model may write is declared in `vocab.ts` with a one-line description (shown verbatim to the model by `describe()`), the views it works in (omitted means both) and an optional `enabled: false`, which hides it from prompts and makes verify reject it. `available(table, view)` lists the ids usable in a view.

| Table | Ids | Implemented in |
|---|---|---|
| `ABILITIES` | 11: double_jump, dash, wall_jump, glide, ground_pound, stomp, sprint, swim, shield_block, magnet, light | `sim/src/player/` (`ABILITY_IMPLS` maps each id to where it lives) |
| `WEAPON_KINDS` | 12: melee swing, thrust and spin; ranged shot and charge; thrown bomb; boomerang; orbit; aura; auto shot; heal pulse; none | `sim/src/combat/weapons.ts` `WEAPON_IMPLS` |
| `AIM_MODES` | facing, twin_stick (top only), auto | `sim/src/combat/aim.ts` |
| `ELEMENTS` | none, fire (burn), ice (chill), poison, electric (stun and chain), arcane (ignores shields) | `sim/src/combat/elements.ts` |
| `ENEMY_ARCHETYPES` | 20, from walker and chaser to teleporter, healer, orbiter and guard | `sim/src/ai/registry.ts` `ARCHETYPES`, one module each in `ai/archetypes/` |
| `BOSS_PATTERNS` | 18 attack patterns, from charge and slam to laser_sweep, wall and enrage | `sim/src/boss/registry.ts`, one module each in `boss/patterns/` |
| `BOSS_MOVEMENT` | stalk, hover, stationary, orbit, flee, patrol | `sim/src/boss/movement.ts` |
| `BIOMES` | 30 | art and palettes; worldgen picks materials and decor by biome |
| `LAYOUTS` | 9: four side-view, five top-view | `worldgen/src/build.ts` `GENERATORS` |
| `BEATS` | 23 pacing beats | worldgen chunk tables (`side/chunks*.ts`, `top/beats.ts`) |
| `LIGHTING`, `WEATHER` | 6 and 12 | renderer (`render2d/lighting.ts`, `weather.ts`); the sim tracks the current values for rules, and the `light` ability gives the player entity a light radius |
| `OBJECT_TYPES` | 23 | `sim/src/objects/index.ts` `OBJECT_IMPLS` |
| `OBJECTIVES` | 10: reach, defeat, collect, talk, deliver, activate, survive, choice, defend, clear | `sim/src/logic/quests.ts` `OBJECTIVE_IMPLS` |
| `TRIGGERS` | 19 | `sim/src/logic/index.ts` `TRIGGER_IMPLS` |
| `CONDITIONS` | 8 | `COND_IMPLS` in the same file |
| `ACTIONS` | 31 | `ACTION_IMPLS` in the same file |
| `GATE_KINDS` | 7: key, ability, flag, quest, boss, items, clear | `sim/src/logic/gates.ts` |
| `ITEM_KINDS` | 9 | `sim/src/logic/items.ts` |
| `UPGRADE_STATS` | 15 | `sim/src/logic/progression.ts` |
| `TREATMENTS` | painted, pixel, silhouette, noir, dream; `neon` is disabled | `runtime/src/render2d/post.ts` |
| `UI_THEMES` | 6 | `runtime/src/ui/themes.ts` |
| `MUSIC_MOODS`, `SFX_KITS` | 12 and 4 | `runtime/src/audio/` |
| `EMOTES` | 8, for dialogue portraits | HUD |

The descriptions in `vocab.ts` are the authoritative statement of what each id does; read them there rather than in a copy. `packages/sim/src/coverage.test.ts` fails if any enabled id lacks an implementation.

### Custom behaviours

`behaviors` is the escape hatch for something the archetypes do not cover. A behaviour is up to eight states; each has `enter` steps, `tick` steps run every `every` seconds, and transitions on conditions such as `player_near`, `hp_below`, `timer` or `flag_set`. Steps come from a fixed list (`move_toward_player`, `shoot_ring`, `spawn_minion`, `become_invulnerable`, `play_tell` and so on). The sim interprets them (`sim/src/logic/behaviors.ts`) with a budget of 24 steps per tick and 4 transition hops; any error disables the behaviour and the archetype takes over. If a playtest gets stuck, repair's degrade step removes custom behaviours first.

## What the engine guarantees around a spec

- **View compatibility.** An id whose `views` exclude the game's view is remapped by `compile()` (for example a side-only beat in a top-down game) and flagged by verify.
- **Jumps fit the player.** Worldgen sizes side-view gaps and ledges from `sideEnvelope(player, abilities at that point)` and keeps required jumps within about 80% of it.
- **Lock and key.** A key or ability is always placed before the gate that needs it; verify's progression solver proves the win is reachable without dead ends.
- **Waves.** In a game whose regions run waves, a `survive` objective counts waves cleared in its stage, never seconds; compile fits each quest's survive stages to the waves the regions hold (`compile/waves.ts`). Wave 1 fields only the region mix's lowest toughness tier, with no brute and no ranged enemy that outranges the starting weapon, and the ceiling rises to the mix's highest tier in the last wave (`sim/src/logic/roster.ts`).
- **A difficulty ramp** (regional games). No region is more than `RAMP.maxStep` harder than the hardest region the player must cross to reach it (verify lowers it, `progress.difficulty_step`). The open-field layouts (`top_overworld`, `side_linear`) top a region with an enemy mix up to the `RAMP` floor of enemies for its size; verify warns about any other region below it (`world.sparse_region`).
- **Fair attacks.** Every enemy and boss attack is telegraphed for at least `FAIR.minTell` (0.4 s); bosses recover at least `FAIR.minRecovery` between attacks and keep at most `FAIR.maxMinions` minions; enemy projectiles are capped relative to the player's speed.

## Adding a mechanic end to end

Take a new enemy archetype, `burrower`, as the example. Other kinds of id follow the same path through different tables.

1. **Vocabulary.** Add the id to `ENEMY_ARCHETYPES` in `packages/spec/src/vocab.ts` with one concrete, mechanical sentence and, if it only works in one view, `views`. If it will not be finished in this change, add `enabled: false`: prompts will not offer it and verify rejects it. This is an additive contract change; say so in your report.
2. **Simulation.** Implement it in `packages/sim/src/ai/archetypes/burrower.ts` and register it in `ARCHETYPES` (`packages/sim/ARCHITECTURE.md` has a template and lists what the kernel already does for you). Every attack must go through `startTell` and `endTell`, so the fairness floor holds. For other id kinds, add the entry to the matching `*_IMPLS` table listed above. Read sizes and speeds from tiers and `tuning.ts`; add any new constants to `feel.ts` or `tuning.ts`, not inline.
3. **Simulation tests.** `coverage.test.ts` will now require the implementation. Add behaviour tests next to it (see `ai/ai.test.ts` and `ai/fairness.test.ts`): both views if it supports both, a telegraph before every hit at least `FAIR.minTell` earlier, and determinism.
4. **World generation**, if the mechanic needs placement or geometry (a new beat, object or layout): add chunks or rooms in `packages/worldgen/src/side/` or `top/`, keep jumps inside the envelope, and run `pnpm --filter @gen/worldgen stress` for the affected layout.
5. **Verification.** If the id introduces a new reference field, add it to `refSites` in `packages/verify/src/refs.ts` (one place drives the fix, the report and renames). If it is a new objective, gate, object or item kind, teach the progression model (`verify/src/solver/model.ts`) and the bot (`verify/src/dynamic/brain.ts`, `combat.ts`, `nav-*.ts`) how to satisfy or survive it; run `pnpm --filter @gen/verify playtest side_emberwake` and a spec that uses it.
6. **Runtime.** Give it a look: animation names it uses, telegraph shapes (`render2d/telegraphs.ts`), sound for any new `SimEvent` (`audio/sfx/mapping.ts` is typed over the event union, so a new event that has no sound fails to compile), and HUD labels if the player sees it.
7. **Prompt exposure.** Usually nothing to do: prompts render the vocabulary with `describe()`, and authoring schemas take their enums from `available()`, so an enabled id appears in both automatically. Check that `compile()` handles it in `packages/pipeline/src/compile/view.ts` (fallbacks when a model uses it in the wrong view) and that the description is clear enough for a model to use it well. Run `pnpm vitest run packages/pipeline`.
8. **Design knowledge.** Add the id to the genre recipes and pattern cards in `packages/design/src/` where it belongs, wrapped in backticks in a card's `apply` text so the tests validate it, and run `pnpm vitest run packages/design`.
9. **Art.** If it needs sprites the library lacks (for example a new object type), add jobs to the taxonomy in `packages/assets/src/taxonomy/` and generate them (see [ASSETS.md](ASSETS.md)).
10. **Prove it.** Put it in a fixture or a test spec and play it headless with the bot. A mechanic is not done until a test or a playtest exercises it.

## Open worlds

A game with `open` set is an open world: its `top_open` regions are districts of one seamless map, quests with `mission` are offered by givers on the map, and the tables `vehicles`, `factions`, `peds`, `blocks` and `recipes` drive the city and survival systems. Fields added to existing schemas for this (`Region.district`, enemy mix `when`, `Landmark.poi` and `interior`, `QuestStage.begin`, `timer` and `fail`, `Weapon.ammo` and `mag`, `Enemy.faction`, `Npc.faction`, `Look.gore`, `meta.mature` and `themes`) are optional, so every other game is unchanged; `openTables(spec)` reads the new tables with empty defaults. The vocabulary for all of it starts disabled. Design, systems and the work plan: [OPENWORLD.md](OPENWORLD.md). Examples: `fixtures/open_saltmarrow.ts` and `fixtures/open_sundered_vale.ts`. `open.layout` (optional, `land` or `islands`) chooses between one continuous ground and districts as separate islands joined by bridges; absent means land.

## Additive contract changes since the 2026-12-07 playthrough study

The fixes for the 31 issues of that study (GitHub #1 to #31) changed `@gen/spec` only by adding optional fields, exports and tuning keys. `GameSpec` itself (`spec.ts`) and the vocabulary did not change, so every published game loads and plays as before.

| Where | Added |
|---|---|
| `api.ts` | `Job.notice` (intake's notice that the prompt asked for a kind of game the engine cannot make yet), `Job.changes` (what the build cut or simplified, in plain words) |
| `pipeline.ts` | `IntakeOutput.notice`, `PipelineOutput.changes` |
| `sim.ts` | `SimState.wave.ids` (the living wave enemies), `SimState.sealFoes` (the foes keeping the player shut in a sealed room), `SimState.deathText` (the engine's death line), `MissionOfferView.timeLimit`, `timeText` and `fails` (the offer card's clock and fail conditions), `Injection.failQuest` (fail a running mission stage, for the Retry drill) |
| `slots.ts` | `slot.prop(biome, category, place?)`: the optional `place` gives `prop:<biome>:<category>:<place>` |
| `words.ts` | `plural(name)`: the plural shared by the sim's guide and the pipeline's templates ("2 Raw Fish", "3 Grey Wolves", "Letters for Fen") |
| `tuning.ts` | `RAMP` (regional difficulty ramp and enemy floors); `CLOCK.walkDetour`, `homeSlack`, `warnMax` (the dusk warning comes early enough to walk home); `AMBIENT.giveUp`, `turnMax` (traffic gives up on a jam); `WANTED.riseGap`, `carEvery` (one star and one pursuit car at a time); `OPEN_FAIR.hostileEdge` (anything hostile, pursuers included, first appears past the far corner of every camera); `STORY.tailFollow` (a car counts as tailing only while it follows). `CAMERA.chase` changed value (the chase camera on foot sits farther back and higher) |
