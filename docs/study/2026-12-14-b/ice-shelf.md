# Last Light Ice (`ice-shelf`, round B)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/aga5muf6ksydf9gb` (published, version 1, in the gallery) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/aga5muf6ksydf9gb/v1/bundle.json` (copy: `data/ice-shelf/bundle.json`, `bundles/ice-shelf.json`) |
| Job / game / seed | `ddw7mumvp6f99e34` / `aga5muf6ksydf9gb` / `744819327` |
| Kind | open world, survival family, top view rendered in 3D, first-person camera, size M (256 x 256 tiles, four districts and the Storm Peak arena) |
| Made | 2026-12-14, 13:03:34 to 13:09:51 UTC, 377 s from the home page to "Play now" (build 365 s, plan approved as shown), $1.42 (688,962 tokens in, 69,771 out, 2 images) |
| Models | default (the site offered the model switch; default sent) |

Round A's job with the same prompt and answers failed after 583 s and $2.12 ([#34](https://github.com/tomavia-game/gen_engine/issues/34), `../2026-12-14/ice-shelf.md`). This one was made on the Milestone 1 build (live from 12:55 UTC), which carries #34's fixes (`170db22`, `61c434d`, `d0cbbae`). It built on the first try, in less time and for less money.

The real player's run (stream I) has not arrived. This doc is written from the make data, the bots and the bundle; the "In the real player" section is pending.

## Round B extras

### 1. Difficulty

| | |
|---|---|
| Asked (`config.json`) | `standard` |
| Offered on the sheet | yes (`difficultyOffered: true`); `standard` sent |
| Job and game record | `answers.difficulty: "standard"`; `game.json` `difficulty: "standard"`; `spec.meta.difficulty: "standard"` |
| What the player sees | the play page's header chip says **BALANCED** (`web/09-play-title.webp`) |
| Shipped balance | `{"night_bear.hp": 1.5}`: auto-balance made the Night Bear half again as tough. Nothing else changed. |

### 2. Deaths (bots)

0 in all 13 missions (`botplay.md`), and 0 in the ten playtests of the full verify re-run (`inspect.md`). By the start of act 3 the bot had taken 43 damage in total (`stats.damageTaken` in `states/forge_a_new_coil-3.json`). Nothing in the chain came close to killing it.

### 3. Bosses

The Night Bear ("Lord of the Long Night", toughness 2, three phases, hp x1.5) was beaten on the **first try**. Call Before Dark stage 2 began at 147.0 s and stage 3 at 195.8 s: a 48.8 s fight, no retry, no death. The verify re-run won the finale in 306 s. The real player has not reached it yet.

### 4. Visual check and art

- **The visual check ran.**
  - The job asked for screenshots at 13:08:49 (`needs_shots`). The page started uploading 0.7 s later and finished 35.5 s after the ask (`shots: asked 1, uploaded 1, status 200`). The job was done 5 s after that.
  - The done page says "How it looks: Checked 73 things this game can show, such as a hurt enemy, an opened chest or a burning car: 26 use painted art, 47 are drawn by the engine" (`web/08-done.webp`). "A burning car" is the stock example, in a game with no cars.
  - This is the run [#185](https://github.com/tomavia-game/gen_engine/issues/185) did not get.
- **No reused reference art.**
  - Every slot in `assets.json` is library art (173) or was generated for this game (2: the boss and the title card).
  - `job.visuals.base.reused` is 0.
- **The build's own art audit knew the hero was wrong and shipped it anyway** (extra 7, and [#176](https://github.com/tomavia-game/gen_engine/issues/176)).

### 5. The three missions made simpler and the two ways opened

`Job.changes`, word for word (also shown on the done page and in the play page's notice, `web/08-done.webp`, `web/09-play-title.webp`):

1. "Crack the Ice Wall" was made simpler to be playable: Gather 4 Scrap Metal from Wreck Scrap; Make the Salvage Pick at the Workbench; Reach the Ice Wall Gate in Crevasse Hills; Defeat 3 Tusk Chargers at the Ice Wall Gate.
2. "Into Coil Cave" was made simpler to be playable: Talk to Gus at the Ice Wall Gate; Defeat 2 Snow Lurkers on the path to Coil Cave; Reach Coil Cave in Crevasse Hills; Talk to Mika in Coil Cave; Defeat 2 Ice Stalkers in Coil Cave.
3. "Forge a New Coil" was made simpler to be playable: Escort Mika to Camp Clearing; Mine 6 Copper Ore in Crevasse Hills; Mine 4 Iron Ore in Crevasse Hills; Make the Mast Coil at the Scrap Furnace; Talk to Mika at Camp Clearing.
4. The way to "Mast Ridge" no longer needs the Mast Coil: it was opened to make the game playable.
5. The way to "Storm Peak" no longer waits for a switch or a choice: it was opened to make the game playable.

**Against the bundle.** Each mission line is exactly the shipped stage list (`spec.quests[*].stages[*].text`, in order). None says what the mission lost. The job keeps no record of the authored spec, so the losses below are read from text written before the repair, which the ladder did not touch ([#48](https://github.com/tomavia-game/gen_engine/issues/48)).

| Change | What the player gets | What it lost (evidence) |
|---|---|---|
| Crack the Ice Wall | Four stages; the Ice Wall is a tool gate (`ice_wall_seal`, pick tier 2) that opens for anyone holding the Salvage Pick. | Probably a stage that broke the Ice Wall. The description still says "Craft the Salvage Pick from wreck scrap and break the Ice Wall at the Ice Wall Gate", and Tomas still says "It breaks the Ice Wall into Crevasse Hills". Breaking the wall is now no step at all. Guess. |
| Into Coil Cave | Five stages, the last two passing in about a second (enemies spawn on the player, [#75](https://github.com/tomavia-game/gen_engine/issues/75)). | **An escape stage.** Mika's line, written by the text pass from the authored stages, still says "Now the serious part: **Escape the pursuit**, then come find me at my map marker." "Escape the pursuit" is the engine's phrase for an escape stage with no faction (`openStepPhrase`, `packages/pipeline/src/text/open.ts`). Brann's call at stage 4 ("Thanks for finding the coil parts. I will take them now.") was its set-up. Gus grants `sneak` at stage 1 and says "Keep it quiet", but no stage asks for stealth any more. |
| Forge a New Coil | Escort (still with its `npc_dies` fail), mine copper, mine iron, make the coil, talk. | Not clear. Mika's lines speak of a stage that is not there: "Defeat 2 Ice Stalkers in the Drift Fields. Current step: Take Mika to Camp Clearing..." and "bring 4 Scrap Metal and we craft the Mast Coil". The copper and iron counts (6, 4) match the recipe exactly (3 copper ingots, 2 iron ingots), so they were probably not halved. |
| Mast Ridge opened | **Nothing opened for the player.** The crossing `crevasse_hills -> mast_ridge` now has `gate: quest forge_a_new_coil`, built as a door at x 113, y 194 to 197 that is solid in the sim. A flood over the sim's walls from Coil Cave does not reach the Radio Mast before Forge a New Coil is done (`icewalk.ts` in the study scratch; the bot also stops at 114.5, 197.5). The Mast Coil gate became a quest gate on the mission that makes the coil. | The Coil Crate beside it (`coil_cave_chest`) still holds a Mast Coil, and the Ridge Gate (`ridge_door`, items `mast_coil`) still stands at Coil Cave. These are the remains of the authored way in: a coil found in the cave opening the ridge, which contradicts "Brann took my coil parts... we will make a new coil". |
| Storm Peak opened | The arena exit `to_storm_peak` (at 9.5, 98.5) has `gate: quest raise_the_mast`, so for the player it is still shut until Raise the Mast is done. **But the Peak Path portal at the Radio Mast (`mast_portal`) has no gate at all** and takes the player straight into Storm Peak (ice-shelf-b-02). | The flag `storm_peak_open`, set by Raise the Mast's reward and read by nothing now (`flag.unused`). That flag was the "switch or choice". |

### 6. The tool ladder of #34: survives or flattened?

**Not flattened, but the first rung is gone** (ice-shelf-b-01).

| Tier (pick) | Blocks | Tool | How the player gets the tool |
|---|---|---|---|
| 0 (hands, axe, shovel) | Driftwood Pile, Frost Moss, Packed Snow, Snow Berry | none needed | |
| 1 | Blue Ice (ice), Wreck Scrap (scrap) | **none: no tier-1 pick exists** | |
| 2 | Iron Vein; the Ice Wall seal into Crevasse Hills | Salvage Pick (`n: 2`) | `r_wood_pick`: 3 Planks + 2 Plant Fibre at a Workbench, **all wood**. The second recipe, `r_salvage_pick` (2 Planks, 3 Scrap Metal, 2 Ice Chunk), needs tier-1 drops that only the Salvage Pick itself can mine. |
| 3 | Coil Copper Seam (copper); Deep Ice Wall (a seal block on Mast Ridge that no gate uses) | Iron Pick (`n: 3`) | 3 Iron Ingots + 2 Planks at the Scrap Furnace. No mission, line or item text names it. |

- **The tiers survive.** Every block keeps the tier the model gave it; nothing was set to 0. The mast mission and all ten story missions survive.
- **But the tier-2 pick comes from driftwood.** The Salvage Pick (whose item text says it "opens the Ice Wall seal into Crevasse Hills") is made from wood alone.
  - The bot's ladder probe held it **18.5 s** into a fresh game, with no mission done.
  - In the first mission it was crafted at 13.6 s (`[13.6s] craft r_wood_pick`).
  - So the act-2 seal is open from the first minute, and Crack the Ice Wall's "Gather 4 Scrap Metal" feeds nothing the player needs.

### 7. Is the prompt's promise kept?

| Asked | Made | |
|---|---|---|
| Arctic ice shelf, research ship sunk | Wreck Shore with the Sunken Ship Bow, Drift Fields, Crevasse Hills, Mast Ridge; snow and mountain biomes; the title card is a woman in a red parka by a hut and an ice hole | has it |
| "I am alone" | Seven people: a shopkeeper and guide, an ice fisher, an informant, a mechanic, a rival, a radio voice standing at the mast (drawn as a goblin merchant), and a fox drawn as a person | **lacks it** ([#102](https://github.com/tomavia-game/gen_engine/issues/102)) |
| Gather driftwood, ice and scrap from the wreck | Driftwood Piles, Blue Ice, Wreck Scrap; gather stages in missions 1, 2 and 6 | has it |
| Craft tools (the sheet: "better tools open new lands") | Salvage Pick, then Iron Pick; a Workbench and a Scrap Furnace | weaker: the "better tool" for act 2 is made from wood in the first minute; the third tier is never named (ice-shelf-b-01) |
| A shelter that keeps me warm at night | Plank walls, torches, a Fur Bed, a Campfire; `needs.warmth: 2`, `needs.hunger: 2`; dangerous nights (`clock.nights: 3`) | weaker: the mission that tests it, "Survive the first night at Camp Clearing", is a 40-second timer that the bot passes at 11:47 in the morning (ice-shelf-b-03) |
| Fish through the ice | Fish Rod (reward of mission 2), Arctic Char and Ice Cod in the Drift Fields | has it, optional: no stage asks for a fish; the Seal Meat stages spawn the meat |
| Hunt for food | Ringed Seals (Seal Meat, Seal Hide), Snow Hares; cooking recipes at the Campfire | has it, optional: "Reach Camp Clearing to cook your Seal Meat" asks only to arrive |
| Repair the radio mast on the far ridge | Forge a New Coil makes the Mast Coil; Raise the Mast is "Defeat 3 Ice Spitters, Reach the Radio Mast, Talk to Radio Voice" | weaker: the coil is never fitted or used; two "Broken Relay" breakables stand at the mast and nothing asks for them |
| Call for rescue before the long night | Call Before Dark: Storm Peak, the Night Bear, then talk to Radio Voice; Raise the Mast sets the clock to 18:00 and the finale is fought at night (04:40 on day 4 in the bot run) | has it, with a monster bear the prompt did not ask for |
| The beacon (the plan's Beacon Hollow) | Beacon Hollow is Storm Peak's arena; the defeat line says "Light the Beacon in Beacon Hollow", but no stage or object lights a beacon (the arena's object is a "Night Totem" pylon) | weaker |
| Revision (config): "Make the nights longer and colder" | Not sent by this run: `make-web.mjs` leaves revisions to `revise.mjs`, and the play page shows "Edit game, 3 of 3 edits left". The text already says "Each night gets longer and colder" (intro) and "Every night is longer and colder than the last" (designer's notebook, `web/08-done-b.webp`), while every night runs 20:00 to 05:00 at the same length. | the text promises it; the game does not have it (ice-shelf-b-03) |
| Length standard ("about ten to fifteen minutes") | `meta.minutes: 30`; the bot's story chain takes 14.3 simulated minutes | the spec's number is wrong again ([#117](https://github.com/tomavia-game/gen_engine/issues/117)) |

### 8. A check of #34's fix

| #34 asked | Round B | |
|---|---|---|
| The prompt builds | Built in 365 s for $1.42; story 10/10 and side 3/3 for the bot | **fixed** |
| No flattened tiers | Pick tiers 1, 2 and 3 are all on the blocks; no pick block was lowered to 0 or to hand | **fixed** |
| The mast repair kept as the ending | Forge a New Coil, Raise the Mast and Call Before Dark all ship | **fixed in form**, weaker in substance (extra 7) |
| "A ladder authored out of line compiles winnable with every tier kept" (`tiers.test.ts`) | Holds, but the ladder that compiled is not a ladder: `alignToolLadder` plays forward from bare hands and is satisfied as soon as every needed tool is reachable. It does not ask whether a tier-2 tool is made from tier-1 material, whether tier 1 has a tool at all, or whether each seal's tool comes later than the seal before. | **new gap** (ice-shelf-b-01) |
| Fail early on a broken ladder (#45) | Not exercised: the ladder note is not in the job record (`job.json` has no `ladderNote` field). | not seen |

The mission-stage sentence of `Job.changes` (#48) and #72's fix are on the `-openworld` branch only (`aae9d3e9`, not in `main`), so extra 5 is the expected old behaviour.

### 9. Why stage 3 of The Frozen Wreck was never seen active

Stage 3 is `collect seal_meat x2`. It begins with `spawn_item seal_meat x2 at frozen_wreck`, and the player already holds more than two.

- `collect` counts what is in the inventory (`OBJECTIVE_IMPLS.collect` in `packages/sim/src/logic/quests.ts`: `inventory[ref] + gained + handedInLater`).
- The player carries the 3 Seal Meat collected for Holes in the Ice. That mission's last stage is a talk with Tomas, which takes nothing (`states/holes_in_the_ice-4.json`: `seal_meat: 3`).
- They also carry more from hunting on the way. At stage 2 of The Frozen Wreck the bot holds **7** (`states/the_frozen_wreck-2.json`).
- So stage 3 is met the tick it begins. The two spawned Seal Meat lie at the wreck unasked for, and the next line, "Reach Camp Clearing to cook your Seal Meat", follows at 40.7 s, 1.5 s after the talk with Brann began.

The build saw it: the full verify reports `playtest.open_stage_unplayed` on `quests[3].stages[2]` ("passed in the moment it began... the player never plays it"). It shipped as a **warning**: `dropUnplayed` (`packages/pipeline/src/stages/open-ladder.ts`) acts only while that code is an error, and Milestone 1 lowered it to a warning. This is [#83](https://github.com/tomavia-game/gen_engine/issues/83)'s case with an item the story itself handed out, not the currency, and [#49](https://github.com/tomavia-game/gen_engine/issues/49)'s severity choice.

Brann's line for this stage adds a wrong place: "Find 2 Seal Meat at Tomas's Sled Shop".

### 10. Against round A's Last Signal

| Round A issue | Round B | Evidence |
|---|---|---|
| [#34](https://github.com/tomavia-game/gen_engine/issues/34) the arctic world fails to build; the stand-in flattens the ladder | **fixed in this game**, with a new gap | Extras 6 and 8; ice-shelf-b-01 |
| [#45](https://github.com/tomavia-game/gen_engine/issues/45) ten minutes and the whole spend before the failure is known | **not seen** (no failure) | 365 s, $1.42; repair round 1 ("Fixing 4 problems") 13:07:43 to 13:08:48 |
| [#47](https://github.com/tomavia-game/gen_engine/issues/47) a failed build says only "Something went wrong" | **not reached** | The build passed |
| [#93](https://github.com/tomavia-game/gen_engine/issues/93), [#104](https://github.com/tomavia-game/gen_engine/issues/104) the plan cuts its pitch, repeats the loop, hides the camera | **fixed in this game** | `plan-0.json`: the pitch ends on a full sentence, `camera: "first"`, the loop is not repeated among the systems |
| [#102](https://github.com/tomavia-game/gen_engine/issues/102) "I am alone" became a cast of nine | **still** | A cast of eight (extra 7) |

## The request

**Prompt.** A survival game on an arctic ice shelf. My research ship has sunk and I am alone. Gather driftwood, ice and scrap from the wreck, craft tools, build a shelter that keeps me warm at night, fish through the ice and hunt for food, and finally repair the radio mast on the far ridge to call for rescue before the long night comes.

**Sheet.** Intake's summary: "Alone on a sunken research ship's ice shelf, you gather, craft, build a warm shelter, fish and hunt, then fix a radio mast before the long night."

| Question | Preselected | Sent |
|---|---|---|
| genre | `survival_sandbox` | `survival_sandbox` |
| camera | `first` | `first` |
| size | `M` | `M` |
| combat | `mixed` | `mixed` |
| length | `standard` | `standard` |
| difficulty | `standard` | `standard` |
| narrative | `some` | `some` |
| tone | `intense` | `intense` |
| features | hunger, farming, animals, fishing, secrets | **hunger, animals, fishing, secrets** (farming taken off, as the config asks) |
| structure | not offered | (config's `open_world`; the genre covers it) |

- 18+: not asked (`matureAsked: false`). Notes: none.
- Controls: the sheet's controls step was used (`wasd`, "The usual controls").

**Plan review.** Used, and the plan was approved as shown (`changesSent: 1` counts the one round, with no change typed). The config's change ("Make the nights longer and colder...") is a revision for after publishing.

The plan ("Last Light Ice"):
- **Places:** five (Wreck Shore, Drift Fields, Crevasse Hills, Mast Ridge, Storm Peak).
- **Cast:** eight (the player, Tomas Hale, Pip, Radio Voice, Brann, Sela, Gus, Mika).
- **Story:** three acts and a finale: "At Beacon Hollow on Storm Peak, defeat the Night Bear with your Ice Axe, Flare Gun and Fire Bombs, then send the rescue call".
- **Systems:** "Craft better tools tier by tier", "Nights that get dangerous", "Hunger and cold: hunt, cook, eat and keep warm", "Animals to hunt and tame, including one you can ride", "Fishing with a rod", "A story in 3 acts with 3 endings".
- **Minutes:** 30.

## How generation went

| Time (UTC) | Status | What the progress page said |
|---|---|---|
| 13:03:42 | intake (4.3 s) | the design sheet |
| 13:03:49 to 13:06:14 | 8 to 15%, review | "Writing the plan", "Writing the story" ($0.25) |
| 13:06:16 | 15 to 20% | "Building the plan you approved" |
| 13:06:20 | 26% | "Building the world" (skeleton 28.9 s) |
| 13:06:40 to 13:07:16 | 50 to 74% | "Finding art"; "Writing dialogue, encounters and text", "Checking the game's text" (fill 53.9 s) |
| 13:07:43 | 84% | "Checking the game"; "Fixing 4 problems (round 1)" |
| 13:08:19 | 86% | "Playing the game" ($1.42, the last model spend) |
| 13:08:48 to 13:09:26 | 96% `needs_shots` | "Final look"; screenshots uploaded at 13:09:25 |
| 13:09:30 | done | publish 41 s; assets 129 s in parallel; verify 65 s; repair 64 s |

- The ladder's steps (three missions simplified, two ways opened) are not visible in the 30-second timeline. They fell inside "Playing the game".
- `Job.changes` is quoted in extra 5. What of the prompt did not arrive is in extra 7.

## What was asked against what was made

See extra 7.

## Playthrough

### In Node with the bots

`data/ice-shelf/botplay.md`, on the play page's seed 744819327, balance `{"night_bear.hp":1.5}`:
- Story 10 of 10 as one chain, 0 deaths; 14.3 simulated minutes of mission time.
- Side 3 of 3.
- One story stage never seen active (extra 9).
- The survival ladder probe: every tool tier "held" after 18.5 s from a fresh start. The probe counts only the Salvage Pick as a tier; that is the gap in ice-shelf-b-01.

| Mission | Sim time | Notes |
|---|---|---|
| Scrap and Driftwood | 17.6 s | "Mine 3 Scrap Metal" needs a pick no line names. The bot made planks, a Workbench (placed after five refusals: "Keep roads and doors clear"), then the Salvage Pick from wood, then mined. Stage 3 then asked for a second Workbench at Camp Clearing (`trace5.ts` log). |
| Walls Before Dark | 68.6 s | "Survive the first night" (40 s) began at 28.4 s, at 11:47 on day 1 in daylight (`states/walls_before_dark-4.json`: `phase: "day"`). Two Frost Wisps (night enemies) spawned for it in the sun. |
| Holes in the Ice | 71.6 s | 2 Ice Stalkers spawned at the Fishing Holes where the bot stood, killed in 1 s (stage 2 at 34.0 s, stage 3 at 35.0 s). |
| The Frozen Wreck | 83.4 s | Stage 3 never active (extra 9). |
| A Friend for Fish | 46.8 s | "Tame an animal" became "Tame a Musk Ox in the Drift Fields: feed it Snow Berries 2 times" for a mission about feeding fish to Pip the fox ([#82](https://github.com/tomavia-game/gen_engine/issues/82)). |
| Crack the Ice Wall | 55.5 s | "Make a Salvage Pick" while the bot already holds one (the counter counts new crafts); 3 Tusk Chargers in 3.3 s at the gate. |
| Into Coil Cave | 36.2 s | Talk to Gus passed in 0.2 s (Gus gave the mission); Talk to Mika and the 2 Ice Stalkers in the same 1.1 s (they spawn at Coil Cave, on the player). |
| Forge a New Coil | 177.9 s | The escort took 43 s. Copper took 88 s: a tier-3 Iron Pick is needed, made from iron the stage after asks for, so "Mine 4 Iron Ore" passed 0.6 s after it began. "Talk to Mika at Camp Clearing" is guided as "Talk to Mika at Coil Cave" ([#74](https://github.com/tomavia-game/gen_engine/issues/74)). |
| Raise the Mast | 86 s | 62 s to walk from Camp Clearing to Radio Voice on Mast Ridge and take it; the clock set to 18:00; the spitters, the mast and the talk in 24 s. |
| Call Before Dark | 217.3 s | Stage 1 took 147 s through the arena exit at (9.5, 98.5), about 68 tiles from the Radio Mast where the mission is given. The Peak Path portal three tiles from Radio Voice would have taken the bot in at once (ice-shelf-b-02). The Night Bear: 48.8 s, first try. |
| Lost Journal Pages | 9.3 s | |
| Stalker Watch | 1.5 s | Flagged by the bot. Three Ice Stalkers spawn at the Fishing Holes where Sela gives the job: 1 of 3 at 1.1 s, 2 at 1.3 s, done 1.4 s; "Talk to Sela" passes 0.1 s later beside her (`trace2.ts`). [#75](https://github.com/tomavia-game/gen_engine/issues/75), [#85](https://github.com/tomavia-game/gen_engine/issues/85). |
| Ridge Stash | 54.7 s | |

### In the real player

**Pending (TODO: stream I's share has not arrived).** To look at first when it does:
1. The first minute: whether the person is told they need a pick to mine scrap, and that the pick needs a Workbench (ice-shelf-b-01). Also whether the hero is a space cadet with a ray gun in first person (the hands and weapon view), and what the portrait shows.
2. "Survive the first night" in daylight; the first real night (20:00 on day 1, about 5 minutes in): the dusk warning, warmth, the Frost Wisps, the bed (ice-shelf-b-03).
3. A Friend for Fish: what the screen says about Pip against the Musk Ox, and whether Pip follows.
4. Forge a New Coil's copper stage: whether anything says an Iron Pick is needed.
5. The Peak Path portal at the Radio Mast during Raise the Mast (ice-shelf-b-02), and where the finale's guide points.
6. First-person camera in the snow: the readability of Blue Ice, Wreck Scrap and the seal, and the interiors (Tomas's Sled Shop, the Frozen Wreck).

## Issues

Severity: **blocker**, **major**, **minor**, **polish** (as in the template). Area: sim, worldgen, verify, pipeline, runtime, assets, web, server.

Round A's issues that still show here are carried as comments in `issues-b-additions.json` (#34, #39, #48, #49, #50, #57, #61, #72, #74, #75, #76, #82, #83, #102, #115, #117, #138, #176, #179, #185). The new ones follow.

### ice-shelf-b-01: the tool ladder's first rung is missing: the Salvage Pick that opens the Ice Wall is made from driftwood in the first 14 seconds, and the third tool is never named
- **GitHub:** (study key b-14)
- **Severity / area:** major / pipeline
- **Evidence:**
  - Blocks: Blue Ice and Wreck Scrap are pick tier 1; Iron Vein and the Ice Wall seal tier 2; the Coil Copper Seam and the Deep Ice Wall tier 3.
  - Tools: the Salvage Pick (`n: 2`) and the Iron Pick (`n: 3`). **No tier-1 tool.**
  - Two recipes make the Salvage Pick:
    - `r_wood_pick`: 3 Planks + 2 Plant Fibre, at the Workbench.
    - `r_salvage_pick`: 2 Planks, 3 Scrap Metal, 2 Ice Chunk. Scrap and ice need a pick of tier 1 or more, so this recipe can only be made by someone who already has the tool.
  - Scrap and Driftwood, bot log: "goal craft: gather scrap_metal (3 more): a salvage_pick to mine scrap_metal: a workbench to craft at", then `[13.6s] craft r_wood_pick`. Stage 3 then asks for the Workbench the bot had to place to get there.
  - The line for stage 2 is only "Mine 3 Scrap Metal on Wreck Shore." Tomas's first line asks for driftwood and a Workbench.
  - The bots' ladder probe: "done after 18.5s ... Tiers salvage_pick".
  - Forge a New Coil asks "Mine 6 Copper Ore" (tier 3, Iron Pick) **before** "Mine 4 Iron Ore", whose ingots make that pick. The copper took the bot 88 s and the iron stage then passed in 0.6 s. No line, item text or call names the Iron Pick (its item has no description).
- **Reproduce:** new game; `states/scrap_and_driftwood-2.json` with a bot logging its goals (`trace5.ts`); or read `spec.recipes` and `spec.items` (tools) in `data/ice-shelf/bundle.json`.
- **Expected:**
  - Each tier has a tool, made from what the tier below mines. The pick that opens the act-2 seal costs scrap from the wreck, as the item text and the story say.
  - A stage that needs a tool the player lacks says so ("Make a Salvage Pick at your Workbench, then mine 3 Scrap Metal"), or the mission has that craft step.
  - Stages that build on each other come in that order: iron, then the Iron Pick, then copper.
- **First guess at the cause:**
  - `alignToolLadder` and `toolLadder` (`packages/pipeline/src/compile/open/tiers.ts`) play the ladder forward from bare hands and stop once every needed tool is reachable. A tool that skips a tier passes.
  - Guess: the model wrote a tier-1 "wood pick" recipe (`r_wood_pick` is the reference fixture's id). Its output resolved to the Salvage Pick through the fuzzy id table (`known.resolve(..., 0.8)` in `registerOpen`, `compile/open/context.ts`, and `recipeOutput` in `compile/open/tables.ts`), so no Wooden Pick item was added.
  - The tier-3 order is the mission writer's. Nothing compiles a tool's craft into a gather stage that needs it.
- **Why the build did not catch it:**
  - The bot crafts whatever a stage needs on its own (its goal chain goes three crafts deep), so the mission passes.
  - The ladder check counts reachability, not order or cost.
  - The guide does not name the missing tool in the stage line.
  - No check compares a tool's tier with the tiers of its recipe's inputs.

### ice-shelf-b-02: the Peak Path portal at the Radio Mast leads into Storm Peak with no gate: the Night Bear can be fought before Raise the Mast, and the finale's guide walks the player 68 tiles to the other entrance
- **GitHub:** (study key b-15)
- **Severity / area:** minor / pipeline
- **Evidence:**
  - `spec.objects` `mast_portal` ("Peak Path", type `portal`, at `radio_mast`, text `storm_peak`): `gate: null`. The arena's other entrance, `to_storm_peak` at (9.5, 98.5), has `gate: quest raise_the_mast`.
  - In the sim, a fresh game with nothing done, the player placed beside the portal: `use mast_portal` puts them in `storm_peak` after 0.3 s, with the Night Bear at full health (`iceskip.ts portal`). The portal's `canUse` is `gateOpen(g, null)`, which is true (`packages/sim/src/objects/index.ts`).
  - A defeat-boss stage counts `bossesDown`, so a bear beaten early makes the finale's stage 2 pass at once.
  - The bot's finale took 147 s to reach Beacon Hollow through the far entrance; Radio Voice gives the mission three tiles from the portal.
  - `Job.changes`: "The way to 'Storm Peak' no longer waits for a switch or a choice: it was opened".
- **Reproduce:** after Forge a New Coil (Mast Ridge is open), walk to the Radio Mast and step into the Peak Path. Or in Node: `sim.inject({ area: "open", pos: { x: 71.5, y: 123.5 } })` and use `mast_portal`.
- **Expected:** every way into a sealed area carries the seal. An opened way is opened everywhere or nowhere, and when it is sealed again it is sealed at every door. The guide sends the player to the nearest open way.
- **First guess at the cause:**
  - `openWays` (`packages/pipeline/src/stages/open-ladder.ts`) removed the connection's flag gate (`storm_peak_open`) and, as it does for doors on the same way, the portal's copy of it.
  - `settleFinale` (`compile/open/seals.ts`) then sealed the special region again behind the mission before the finale, on the connection and its exit only.
  - The flag the portal read is now `flag.unused`. Guess: the portal had that flag gate before the ladder ran (the authored spec is not kept).
- **Why the build did not catch it:** the world check floods the open area, and the portal is a jump to another area, which no seal check follows. The bots play the missions in order, so nobody walks into the arena early.

### ice-shelf-b-03: "Survive the first night at Camp Clearing" is a 40-second timer at noon, and "each night gets longer and colder" is never true
- **GitHub:** (study key b-16)
- **Severity / area:** minor / pipeline (with sim)
- **Evidence:**
  - Walls Before Dark stage 4 is `survive n 40`, and the engine's line is "Survive for 40 seconds."
  - The bot began it at 28.4 s into the mission: `states/walls_before_dark-4.json` clock `hour 11.78, day 1, phase "day"`. It passed in daylight, with the two Frost Wisps its `begin` spawns (night enemies) in the sun.
  - The first real night comes at 20:00. With `clock.startHour: 8` and day-length tier 2 that is minutes later, when the player is on another mission.
  - The intro says "Each night gets longer and colder, so keep torches and your bed at Camp Clearing", and the designer's notebook "Every night is longer and colder than the last" (`web/08-done-b.webp`). In the sim night is always 20:00 to 05:00 (`CLOCK.night`, `CLOCK.dawn` in `packages/spec/src/tuning.ts`). Only the count of night enemies has a cap by `clock.nights`, the same every night.
  - The creator's own revision ("Make the nights longer and colder") asks for exactly what the text already claims.
- **Reproduce:** new game; play Scrap and Driftwood and Walls Before Dark; watch the sky and the clock when "Survive for 40 seconds" starts.
- **Expected:** a "survive the night" stage starts at dusk or waits for night ("Survive until morning at Camp Clearing"), or its line says what it is. Text does not promise nights that grow, unless the clock does that.
- **First guess at the cause:** the open-world `survive` objective is seconds when there are no waves (`OBJECTIVE_IMPLS.survive` in `packages/sim/src/logic/quests.ts`). Nothing ties a stage that names the night to the clock (no `set_time` in its `begin`, no wait-for-night objective), and the text check does not compare "night" in a stage line with when it can run.
- **Why the build did not catch it:** the bot survives 40 s anywhere. `plainTextIssues` checks wording, not truth; the notebook and intro lines are not checked against the clock.

### ice-shelf-b-04: in first person a grass tuft fills the whole view when the player stands in it
- **GitHub:** [#194](https://github.com/tomavia-game/gen_engine/issues/194) (filed by the lead, stream B)
- **Severity / area:** major / runtime
- **Evidence** (`data/ice-shelf/live/`, the real-player run; the game's camera is `first`):
  - `029-stuck_1.webp`: the player stands in a tuft, and its picture fills the view as broad yellow-green blades from the bottom edge to the top. Nothing of the world can be read through it.
  - `006-first_play.webp` and `020-area_open.webp`: the same tufts at their proper size a few steps away.
  - The tufts are very likely the Frost Moss gathering block (`block:frost_moss`, drawn as `prop_tall_pale_grass`, 1.3 tiles, not solid, abundance 4 on Wreck Shore and Drift Fields; see ice-shelf-b-05). A walk-through block the player is sent to gather stands right where the camera goes.
- **Reproduce:** new game, first-person camera; walk into a Frost Moss tuft on Wreck Shore and stop.
- **Expected:** a player walking through grass still sees where they are going.
- **First guess at the cause:** a plant is a flat picture that faces the camera. The overhead and chase cameras never get close to one; in first person the camera stands inside it, and the picture covers many times the screen's height. The player's own body is already left out in that camera (`render3d/open/flesh/view3.ts`), but scenery and blocks near the eye are not faded.
- **Why the build did not catch it:** the bots do not render, and no check renders the first-person camera with the player standing in a plant or a walk-through block.

### ice-shelf-b-05: an ice shelf is covered in lush green grass tufts: the scenery does not follow the cold biome
- **GitHub:** [#195](https://github.com/tomavia-game/gen_engine/issues/195) (filed by the lead, stream I)
- **Severity / area:** minor / assets
- **Evidence** (`data/ice-shelf/live/`):
  - `006-first_play.webp`, `020-area_open.webp`, `033-stuck_3.webp`: snow and ice under yellow-green meadow tufts, next to holly bushes. The snow-covered bushes and the bare trees fit; the green tufts are the most common thing in view.
  - `assets.json`: `block:frost_moss` is drawn as **Tall Pale Grass** ("A clump of tall pale yellow-green grass", hue 58 over 97% of the picture). The block's own look is "pale green moss tufts with frost": the match kept "pale green" and lost "frost" and "moss".
  - The same game's scatter slot `prop:snow:small` gets **Snow Tufts** ("Small tufts of grass poking through snow"), which fits. So the warm tufts come from the gathering block, not the scenery scatter.
  - Frost Moss has abundance 4 of 5 in the two first districts, which is why it fills the view.
- **Reproduce:** new game; look around Wreck Shore. Or read `slots["block:frost_moss"]` in `data/ice-shelf/assets.json`.
- **Expected:** plants that belong to the cold place the game describes: frosted moss, dead grass, snow-covered scrub. When the library has nothing that fits, the gap is drawn or counted in the visual plan, not filled with the nearest picture of the same role.
- **First guess at the cause:** the slot match for a block scores the picture's role and tags against the block's look. No library picture is a moss with frost, so the nearest plant prop wins. The district's biome (ice) and the game's climate do not take part in the score.
- **Why the build did not catch it:** the art checks compare a picture with its slot's words, not with its district's biome. The visual check was asked here, but it reports what was painted or drawn by the engine, not whether a picture fits the climate.

## What worked well

- **#34's blocker is gone:**
  - The same prompt and answers built on the first try in 365 s for $1.42.
  - Five districts, ten story missions and the mast ending; every tool tier kept on its blocks.
- **The bot played the whole story as one chain** with no death, and beat the boss on the first try.
- **The look:**
  - The title card fits the request: a researcher in a red parka with an ice axe, a lit hut, a cooking fire, an ice-fishing hole, a bear on the ridge.
  - The generated Night Bear is a fine boss: a white bear with ice spikes along its back and frosted breath (`img/ice-shelf-05-night-bear.webp`).
  - Picks that fit: Tomas Hale (old fisher), Gus (parka climber), the seals, hares, musk ox and fish, the journal pages.
- **The plan card** reads cleanly now: whole sentences, the camera shown, the systems once each.
- **The making page** showed what it was doing (plan, story, world, text, art, playtest, final look), ran the visual check and told the creator what changed and what was checked (`img/ice-shelf-03-done-changes.webp`).
- **Survival systems are all present:** hunger and warmth, a Campfire with cooking, fishing, taming (a reindeer that becomes a mount), hidden stashes and notes, three endings read from two choices.

![The hero in three looks: the title card, the in-game sprite (Space Cadet), the portrait (Little Viking), and the library's Snow Scout that fits](img/ice-shelf-01-hero-three-looks.webp)

![Picks: Pip (Origami Fox) and the library's Arctic Fox; Radio Voice (Goblin Merchant); the Wild Reindeer mount (Grey Horse) and the library's Reindeer; the walrus Tusk Charger (Rime Boar)](img/ice-shelf-02-cast-picks.webp)

![The designer's notebook: "Every night is longer and colder than the last"](img/ice-shelf-04-notebook.webp)

## Numbers

| Measure | Value |
|---|---|
| Bot: finished | story 10/10 in one chain; side 3/3 (Stalker Watch in 1.5 s) |
| Bot: simulated minutes for the story (mission time) | 14.3 |
| Bot: deaths | 0 |
| Bot: boss | Night Bear (hp x1.5), first try, 48.8 s |
| Bot: stages never seen active | 1 (The Frozen Wreck stage 3) |
| Real player | pending (stream I) |
| Console errors / failed requests / HUD findings | pending |
| Round A issues (Last Signal): fixed or not seen / still / not reached | 3 / 1 / 1 (extra 10) |
| New issues: blocker / major / minor / polish | 0 / 1 / 2 / 0 |
