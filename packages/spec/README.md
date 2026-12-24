# @gen/spec

The contracts every other package shares: the vocabulary, the `GameSpec` schema, the generated world format, the simulation API, the asset manifest and slot keys, tuning tables, the verification report, the HTTP API types and the pipeline host seam. It has no runtime logic beyond zod parsing and small pure helpers, and depends only on `zod`.

## Entry points

- `@gen/spec`: everything (`src/index.ts` re-exports each file).
- `@gen/spec/fixtures`: `FIXTURES`, the two hand-written reference games (`side_emberwake`, `top_lanternfox`), parsed.
- `@gen/spec/<file>` for a single file, for example `@gen/spec/vocab`.

| File | Holds |
|---|---|
| `vocab.ts` | Every id a model may write, its prompt description, views and `enabled` flag; `available()`, `describe()` |
| `spec.ts` | `GameSpec` and its parts; `parseSpec` |
| `tuning.ts` | Tier tables, `SIDE` and `TOP` movement constants, `FAIR` floors, difficulty multipliers, XP, `sideEnvelope` |
| `world.ts` | `BuiltWorld`, `Area`, `Tile`, spawns, decor, exits |
| `sim.ts` | `Sim`, `InputFrame`, `Button`, `SimState`, `SimEvent`, `Injection`, `TICK_HZ` |
| `assets.ts`, `slots.ts` | `Asset`, `AssetManifest`, `ResolvedAssets`; `slot` key builders, `DECOR_CATEGORIES` |
| `verify.ts` | `Issue`, `PlaytestResult`, `VerifyReport`, `Verify` |
| `api.ts` | `Job`, `StageStatus`, `GameRecord`, `GameBundle`, `Shot` |
| `pipeline.ts` | `PipelineHost`, `RunIntake`, `RunPipeline` |

## Commands

```bash
pnpm --filter @gen/spec typecheck
pnpm vitest run packages/spec
```

## Rules

- Changes are additive only. Never rename or remove a field: published game bundles are immutable JSON and must keep loading. Call out any change here in your report.
- A new vocabulary id must be implemented by `@gen/sim` (its coverage test checks) or carry `enabled: false`.
- Keep the fixtures valid and meaningful: every package tests against them.

See [docs/SPEC.md](../../docs/SPEC.md) for a guide to the spec and how to add a mechanic.

## Generator versions

`spec.meta.gen` is the version of the generator and of the play rules a game was proven with. It is optional and absent means 1: every game stored before the field existed. The browser rebuilds the world from `(spec, seed)`, so a published game keeps the world and the behaviour the bots verified only if the code keeps doing for it what it did then.

The rule: a change in `@gen/worldgen` or `@gen/sim` that would alter a stored game's built world, or how a stored game plays, either goes behind the next generator version or is proven on every stored game by name (the fixtures, the study bundles, the replay set). A fix that only makes a broken thing work, and that no stored game reaches, needs neither; say which case it is in the commit.

| Version | Constant | What it switches on | Where |
|---|---|---|---|
| 2 | `GEN_ARENA_PYLONS` | A pylon a defend stage names is placed inside the arena room of a `top_arena` | `packages/worldgen/src/top/arena.ts` |
| 2 | `GEN_SIEGE` | During an active defend stage, wave enemies nearer the defended object than the player go for it | `packages/sim/src/logic/defend.ts` |
| 3 | `GEN_ONE_COPY` | A top-view regional world holds one copy of a key item the game needs once, reached before the gate it opens (#307) | `packages/worldgen/src/single.ts` |
| 3 | `GEN_OPEN_SECRETS` | A hero whose starting kit cannot break blocks gets secrets screened by bushes or hangings instead of breakable blocks (#299) | `packages/worldgen/src/breaking.ts`, read in `top/overworld.ts` and `top/dungeon.ts` |
| 3 | `GEN_PEOPLE_SEEN` | Regional top view: no person stands where a building, a prop or an object drawn in front covers most of them, and the world check says so | `packages/worldgen/src/top/people.ts` (`peopleSeen`) |
| 3 | `GEN_PEOPLE_AT` | Regional top view: a person with an `at` landmark stands at that landmark's beat, also when both have a beat of their own | `packages/worldgen/src/hosts.ts` (`standAtLandmarks`) |
| 3 | `GEN_SECRET_HOLLOW` | A `side_hub` secret is a hollow behind a breakable wall on a side of a chamber that has no doorway, with a step in front so a level shot reaches both halves (#311) | `packages/worldgen/src/side/hub.ts` |
| 3 | `GEN_OWN_GATES` | In side view a gate stands only before the exit it belongs to: the free ways out of a stage or a hub's goal room come without passing another way's gate, and a locked door the player cannot open yet stands beside the path (#313) | `packages/worldgen/src/side/linear.ts`, `packages/worldgen/src/side/hub.ts` (exits) |
| 3 | `GEN_OWN_SPOT` | What a hub or a linear stage places for the player to use (switches, chests, checkpoints, signs, people, spec objects) stands out of reach of every other such thing (#314) | `packages/worldgen/src/side/kit.ts` (`ownSpots`), read by `hub.ts` and `linear.ts` |
| 3 | `GEN_SHUT_ROOMS` | A hub room that seals (boss, waves, ambush) has a door of its own in every doorway and a hatch over every ladder, open until the fight starts | `packages/worldgen/src/side/hub.ts` (`shutRooms`) |
| 3 | `GEN_OWN_SHAFT` | The ladder to a hub's roof exit stands on floor with no other ladder shaft beside it | `packages/worldgen/src/side/hub.ts` (`ownShaft`) |
| 3 | `GEN_PATH_WIDTH` | Open world with a land vehicle: a road or path cut through cliffs or over a pond or river is as wide as the widest vehicle of the game needs, diagonals included. Compile writes it only into a new game, and not when a stage defends an object (version 2 and later change that fight, `GEN_SIEGE`) | `packages/worldgen/src/open/roads.ts` (`widenPaths`) |
| 3 | `GEN_PUZZLE_OUTSIDE` | A `puzzle` beat in `top_overworld` or `top_town` builds a small fenced pen whose gate opens by a block pushed onto a plate, or nothing where no room is free; in `top_arena` it builds nothing. Before, it was a sign about a puzzle that was not there (#326) | `packages/worldgen/src/top/pen.ts` (`wantsPen`), read by `beats.ts` and `town.ts` |
| 3 | `GEN_OWN_STAIRS` | The stairs on of a `top_dungeon` stand in a stretch of the last room's wall with no corridor behind it, so nobody who comes back is led over them | `packages/worldgen/src/top/ways.ts`, read by `dungeon.ts` and the world check |
| 3 | `GEN_ROOM_PEOPLE` | Open worlds: the people of a landmark's room stand in front of the piece in its middle, nobody is hidden in a special region, and the world check says so (#327) | `packages/worldgen/src/open/interior.ts` (`roomPeopleSeen`), read by `build.ts` and `check/open.ts` |
| 3 | `GEN_FIGHT_PLACES` | A landmark that a fight's own rule (a timer, a cleared wave, a boss phase and the like) sends foes or items to stands inside the arena of a `top_arena` or `side_arena`, with its objects, wherever its beat is listed. It stays outside when a stage sends the player to a person there, or when it holds something and the region has a locked door (#328) | `packages/worldgen/src/fight.ts` (`fightPlaces`), read by `hosts.ts`, `top/arena.ts`, `top/people.ts` |
| 3 | `GEN_ONE_COPY_SIDE` | The rule of `GEN_ONE_COPY` for side-view regional worlds (#307) | `packages/worldgen/src/single.ts` (`oneCopySince`) |
| 3 | `GEN_PAID_MOVES` | Regional side view: a move that a quest step pays (the stage's `then`, or a `quest_stage` rule without conditions) shapes the ground after its payer, and the regions behind a gate that needs the move or the quest (#307) | `packages/worldgen/src/paid.ts`, read in `plan.ts` and `build.ts` |
| 3 | `GEN_CLEAR_WALKS` | In `side_vertical` no rock hangs into head height over any part of a full-width walkway | `packages/worldgen/src/side/vertical.ts` (`dressBand`) |

`GEN_VERSION` is the newest number. Who writes the field:

- Compile writes the lowest version a new game needs and nothing when it needs none (`packages/pipeline/src/compile/gen.ts`), so other compiled specs and the recorded identity hashes do not move. The version for people (3) goes only into a new game: a rebuild of a stored one would otherwise move its people for an edit about something else. A side-view game needs 3 when a key item could lie twice, or when it has a `side_hub`, a gated way next to another way, or a locked door that belongs to no exit; a new one also when a quest step pays a move or a `side_vertical` region teaches the double jump; `GEN_OWN_SPOT` asks for no version by itself, so a plain linear game stays as it was. `GEN_PUZZLE_OUTSIDE`, like the version for people, goes only into a new game.
- Re-verifying or republishing a stored game never writes it.
- An edit that changes the published spec in place (`packages/pipeline/src/revise/direct.ts`: names, lines, looks, tiers) keeps what the game has, so the world stays as verified.
- An edit that decompiles and compiles the game again (`packages/pipeline/src/revise/run.ts`) keeps the stored version: the revision's keep list (`revise/keep.ts`) puts the stored value back, absent included, so the levels stay as verified and the edited game is proven at that version. No code moves a stored game to a newer version. (Open after round C: an edit that itself adds the first defend stage on an object keeps version 1 today; it should move that game to version 2, since its levels are new and proven again.)

To add a version: raise `GEN_VERSION`, add a named constant for the feature, read `(spec.meta.gen ?? 1) >= THAT_CONSTANT` at the one place the behaviour changes, teach `settleGenVersion` when a new game needs it, and add a test that a stored game without the field builds or plays exactly as before (a recorded world hash is the usual proof).

## Simulation versions

`spec.meta.sim` is the twin of `meta.gen` for rules of play that every new game should have: the version of the simulation rules the game is played, balanced and proven with. It is optional and absent means 1, the rules every game stored before the field existed was verified with. A sim rule that would change how a stored game plays is switched on by this number, never by a global switch.

| Version | Constant | What it switches on | Where |
|---|---|---|---|
| 2 | `SIM_BOSS_BODY` | A boss's body is not an attack: it hurts only while a pattern marked `body` strikes, after its tell, and a body dash's line covers it from its rear edge | `packages/sim/src/boss/helpers.ts` (`bodyRule`), read by `machine.ts` and the `charge` and `dash_combo` patterns; the bot reads the line in `packages/verify/src/dynamic/combat.ts` (`rearStart`) |
| 3 | `SIM_ROOM_CLEARED` | A regional game signals `room_cleared` when the player clears a room that shut its doors, once per room in a game; compile gives a game of runs through `top_chambers` with upgrades the repeatable rule `upgrade_after_room` (room cleared, offer the draft), so the choice comes after every cleared room as well as on each level-up (#221). `SIM_VERSION` is still 2: new games get it once the version is raised | `packages/sim/src/rooms.ts` (the unseal loop), `packages/pipeline/src/compile/rooms.ts`; `text.draft_promise` (`packages/verify/src/loop-promises.ts`, `offersAfterRoom`) keeps a room promise in such a game |
| 3 | `SIM_ESCAPE_ALIVE` | An escape stage passes only when the player loses the law alive and free: a knockout or an arrest during it fails the stage (Retry), and the retry puts back the stars it began with (#211). Written into new games once `SIM_VERSION` is raised to 3 | `packages/sim/src/open/missions/escape.ts` (`escapeAlive`), read by `objectives.ts`, `fails.ts`, `stages.ts` and `city/busted.ts`; the bot's drill counts the escape as failable (`packages/verify/src/dynamic/open/bot.ts`, `failable`) |
| 4 | `SIM_GUARD_VIEW` | A `guard` of a regional game notices the player only inside the cone it looks along (`GUARD_VIEW.half` each side, clear line, inside its zone) or within `GUARD_VIEW.near`, turns between the open ways round its post, and shows its view as `EntityView.sight` (#308). Not for a guard in a wave, one driven by a custom behaviour, or open worlds | `packages/sim/src/ai/looks.ts` (`guardsLook`), read by `ai/sight.ts` and `ai/archetypes/guard.ts`; drawn by `render2d/sight.ts` and `render3d/sight.ts` in `packages/runtime`; `stealth.nothing_to_pass` in `packages/verify/src/stealth.ts` |
| 4 | `SIM_PLATE_BLOCK` | When a block has to hold a pressure plate, the guide marks the block, says which way to push it, and stays on that step until the block lies on the plate; the player's own weight does not count (#181) | `packages/sim/src/guide/places.ts` (`blockFor`, `loose`), `guide/plan.ts` (`holdPlate`) |
| 4 | `SIM_GUIDE_REACH` | In a regional game the guide marks only a copy of an item the player can get to now, with blocks as walls for a hero who cannot break them; otherwise the nearest other source (#299). In an open world it marks only blocks and items the player can walk to now, else what opens the way (#347) | `packages/sim/src/guide/reach.ts`, `guide/plan.ts` (`copies`); open worlds: `guide/walk.ts`, `guide/open.ts` (`reachableBlock`) |
| 4 | `SIM_BOSS_ROOM` | A side-view boss that has a room wakes when the player enters it, not at a distance through a floor or a wall | `packages/sim/src/boss/machine.ts` (the dormant state) |
| 4 | `SIM_ALTAR_AGAIN` | The guide still points at an altar that was used once while an active quest wants more delivered to it, as the altar itself always allowed (#346) | `packages/sim/src/guide/places.ts` (`takesMore`) |
| 4 | `SIM_ACTIVATE_FRESH` | In an open world a stage that names an altar counts from its own start, and an altar already used can be used again while a stage asks for it, taking no item (#39). |
| 4 | `SIM_SWITCH_STAYS` | In a regional game a switch the generator placed to open a door stays on while its flag is set: a second press or a shot does nothing. A switch written in the spec, or counted by an `activate` stage, still turns off | `packages/sim/src/objects/index.ts` (`staysOn`) |
| 4 | `SIM_DEFEAT_LEFT` | In a regional game a `defeat` stage that asks for more of a foe than are left, with none still to come, counts the ones beaten before it | `packages/sim/src/logic/foes-left.ts`, read by `logic/quests.ts` |
| 4 | `SIM_PICKUP_GATE` | A pickup with a gate, regional or open world, stays where it lies until the gate is met and says what it needs; the guide leads to what meets the gate first (#323) | `packages/sim/src/objects/index.ts` (`lockPickup`, `updatePickup`), `guide/plan.ts` (`pickupGate`, `freePickup`); the bot in `packages/verify/src/dynamic/brain.ts` (`acquire`) |
| 4 | `SIM_FOES_POSTED` | Foes a later stage of an open-world mission sends to a place stand there, not hostile and unable to act, from the moment the place is `OPEN_FAIR.minSpawnDistance` from the player; their stage wakes them with `OPEN_FAIR.postedCalm` seconds of calm (#331) | `packages/sim/src/open/missions/post.ts` |
| 4 | `SIM_STEP_PRESS` | The object or person the guide's step points at takes the Interact press whenever it is in reach, before a nearer sign, person or vehicle, in regional games and open worlds (#333) | `packages/sim/src/objects/index.ts` (`interactPass`), `packages/sim/src/open/vehicles/player.ts` (`otherInteractCloser`) |
| 4 | `SIM_SENT_REACH` | Regional games: `spawn_enemy` places no foe where it cannot get to the player now. While the doors of the player's room are shut, and always for a repeating rule, a foe whose place is cut off appears at the nearest spot that is not, at least `SENT.clear` tiles from the player (`SENT.near` in a small room); a repeating rule sends none when there is no such spot (#328) | `packages/sim/src/logic/sent.ts` (`sentSpot`) |
| 4 | `SIM_SENT_CAP` | Regional games: a repeating rule leaves at most `SENT.maxAlive` of its foes alive, and those foes neither hold a room shut nor count for a `clear` gate (#328) | `packages/sim/src/logic/sent.ts` (`sentRoom`), `rooms.ts` (`hostilesIn`), `logic/gates.ts` |
| 4 | `SIM_PRESS_ENDS` | An Interact press that nothing takes is forgotten after the input buffer (`FEEL.inputBuffer`), as jumps and dashes always were. No line in `SIM_CHANGES`: the report keeps four and a player hardly sees it | `packages/sim/src/game.ts` (`worldTick`) |
| 4 | `SIM_HAZARD_EASE` | Spikes, pits and traps cost their share of health times the balance key `hazard.damage` (absent: 1), held between `HAZARD_EASE.floor` and 1 (#301). The floor is a half: a hazard still costs a twentieth of full health and sends the player back, so it is never harmless | `packages/sim/src/stats.ts` (`hazardDamage`), read by `player/common.ts` and `objects/index.ts`; written by `packages/verify/src/dynamic/hurt.ts` (`easeHazards`) |

`SIM_VERSION` is the newest number. Who writes the field:

- Compile writes `SIM_VERSION` into every new game, regional and open world (`packages/pipeline/src/compile/sim.ts`), so the bots balance and prove it under the rules it is played with.
- A rebuild of a stored game (a revision that decompiles and compiles again) keeps the stored version: `decompile` and `sectionsOf` carry it (`Authoring.sim`, `Sections.sim`), so absent stays absent.
- Re-verifying, republishing and in-place edits never write it.
