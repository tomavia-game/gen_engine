# Last Ferry Out (`last-ferry`, round C): the build failed

| | |
|---|---|
| Play page | none: no game was made |
| Job / game / seed | `t65v5989pa3daffv` / `59z4cdk6wmd9bnmi` (never written) / first world 1378483335, the ladder's second world 1378491254 |
| Kind | Asked: a city-and-survival open world (family `both`), a zombie outbreak, 18+ confirmed, first person, size M, tough |
| Made | 2026-12-16 on the live Milestone 2 site. Intake 03:06:53 UTC, build started 03:09:16, failed 03:17:21: 485 s in the worker (627 s from the prompt), $2.75 (737,493 tokens in, 67,040 out, 8 images) |
| Models | default |
| Data | `docs/study/2026-12-16/data/last-ferry/` (`config.json`, `intake.json`, `job.json`, `state.json`, `timeline.jsonl`, `plan-0.json`, `web/` screenshots). The stored build record was read with `scripts/ops/read-build-record.sh` and is not committed. |

Config: `scripts/study/rounds/c/06-last-ferry.json` (held back in round B as `15-last-ferry.json`; this prompt had never been made before).

## The request

**Prompt.** A zombie outbreak in a rainy port city, for adults: bloody and frightening. I am a ferry mechanic trying to get my sister out. Scavenge food and scrap, craft weapons, barricade a safehouse before each night, drive whatever still runs, shoot or sneak past the infected and the looters, and reach the last ferry before it leaves.

**Sheet.** Intake's summary: "A rainy port city overrun by infected, where a ferry mechanic scavenges, crafts, barricades each night, drives and fights or sneaks to reach the last ferry and rescue a sister." (`web/02-sheet-as-offered.webp`). What was sent, against what the sheet preselected:

| Question | Preselected | Sent |
|---|---|---|
| What kind of survival should the port city be? | `survival_sandbox` ("Scavenge, craft and barricade") | `survival_sandbox` |
| How should the camera follow you? | `chase` | `first` ("Through your eyes") |
| How big should the world be? | `M` | `M` |
| How should you deal with the infected and looters? | `mixed` | `mixed` |
| How long should one playthrough be? | `standard` | `standard` |
| How challenging should it be? | `tough` | `tough` |
| How much story do you want? | `some` | `some` |
| What should it feel like? | `spooky` | `spooky` |
| Anything else we should know? | empty | empty |
| Which extra systems should the world have? | `interiors,bystanders,street_events,side_jobs,hunger,farming,animals` | `interiors,secrets,companions,stealth,hunger` |

18+: intake found `violence, guns, crime, gore` and the creator confirmed (`job.mature.confirmed: true`). Controls: the usual WASD layout. Notes: none. The config's two `revisions` are edits to a published game (`revise.mjs`); with no game they were never tried.

**Plan review.** Used; approved as shown 3 s after it appeared (`plan-0.json`, `web/05-plan-0.webp`). "Last Ferry Out": Dana Kerr, a ferry mechanic, must fit three engine parts before the third night ends and get her sister Ellie (bitten, and hiding it) on board, while the looter boss Rook Malley wants the ferry. Five districts (Chandler Row, Netmaker Docks, Glasshill, Vane Yards, Ferry Terminal), a cast of nine, three acts and a finale, eleven systems. Two of those systems the game was never going to have: "Police and a wanted level" (the brief wrote no law faction; the first build's `open.stage_invalid` was a stage raising the wanted level in a game without one) and "Hunger and cold: hunt, cook, eat and keep warm" (warmth was not asked for).

## What the creator saw

| Time (UTC) | Status | The progress screen |
|---|---|---|
| 03:06:57 to 03:09:13 | running, then review | the plan (135 s, $0.56) |
| 03:09:16 | running 26% | "Building the plan you approved", "Building the world" |
| 03:09:48 | 50% | "Finding art" ($1.97); the dial said "0:26 of 6:00" (`web/06-progress-50.webp`) |
| 03:10:54 | 80% | "Checking the game's text", then "Checking the game" ($2.69) |
| 03:11:07 | 84% | "Fixing 1 problems (round 1)" |
| 03:11:22 | 86% | "Playing the game" ($2.75: the last model spend) |
| 03:12:36 | 90% | "Simplifying a mission the playtest could not finish" |
| 03:13:45 | 90% | "Trying another world" |
| 03:14:15 | 90% | "Simplifying a mission the playtest could not finish" |
| 03:17:21 | **failed** | see below |

The failure card (`web/07-failed.webp`), "THE BUILD STOPPED / The ink ran before it dried", word for word:

> We could not make "Scrap for the Windows" playable: the test player could not finish "Find the Scrap in Ferry Terminal", so we stopped instead of publishing a game that cannot be finished.

with "Try again" and "Change the idea". The work order finished with three rows marked failed: "Choosing the art", "Playtesting" and "Fixing what the playtest found" (`job.failure.stage` is `assets`, the stage that had been running in parallel since 03:09:48). The creator had seen a title card, the cast, the map and three notebook lines ("Board up the Workshop before dark. The Runners come every night."). The model work ended at 03:11:22; the six minutes after it were the open-world repair ladder alone. The dial had promised six minutes; the job took eight.

## What the record shows

### The spec

- **Districts.** Chandler Row (start, oldtown, difficulty 2: Shamblers, Runners at night; home `danas_workshop`, Gully's Pawn, St. Brine Church), Netmaker Docks (harbor: Crawlers, Bloaters), Glasshill (downtown, way on to Vane Yards gated by the flag `drive_belt_delivered`), Vane Yards (industrial, Rook's Crew turf, way on gated by the key `terminal_key`), and Ferry Terminal (a `top_dungeon` arena, the finale, boss Rook Malley). Clock: dusk start, four nights; the rule `ferry_leaves` loses the game when the fourth night comes.
- **The first story mission**, "Scrap for the Windows" (giver Gully, act 1), as the model wrote it: "Find 6 Scrap in Chandler Row", "Find 2 Canned Food in Chandler Row", "Craft 4 Boards at Dana's Workshop". As it failed (after the ladder): stage 1 `collect scrap 1` with the line "Find the Scrap in Ferry Terminal", stage 2 `collect canned_food 2`, stage 3 `craft boards 4`. Reward: 2 Bandages and the flag `pawn_open`. The second mission, "Board Up Before Dark", builds Boards at the Workshop and holds the night.
- **Scrap** is an item of kind `currency`: the game's money ("Spend it at Gully's Pawn and use it to craft gear at the Workbench"). The player starts with one Bandage and one Canned Food and no Scrap.
- **Where Scrap comes from**, every source in the spec:

| Source | In reach at the first mission? |
|---|---|
| Block Wrecked Car (`rock`, Chandler Row, Netmaker Docks, Glasshill, abundance 4): drops 3 Scrap, needs a pick of tier 1 | No: the only tier-1 pick is the Wooden Pick, made at the Workbench |
| Block Forge Barrel (a station): drops 4 Scrap when broken | No: made at the Workbench from 6 Scrap |
| Recipes `r_pick1` and `r_axe1`: 2 Planks into 1 Scrap, at the Workbench | No: the Workbench |
| Enemy drops: Shambler 30%, Runner 25%, Crawler 35%, Bloater 40%, looters and the Riot Infected 50 to 70% | Yes for a person (Runners at night in Chandler Row; the Shambler is neutral, see last-ferry-04); not for the bot (last-ferry-02) |
| Boss Rook Malley: Scrap at 100% | Finale only |
| Mission reward: "a2_glasshill_dash" (an act-2 side mission in Glasshill) gives 4 Scrap | No: act 2 |
| Shops, start items, loot in searchable buildings (`open.explore.loot`: bandage, revolver ammo, nails, canned food), pickups | None: no shop can sell the currency, and nothing else lists Scrap |

- **The circle.** Workbench: `r_workbench` = 4 Planks + 2 Scrap, no station. Boards: `r_boards` = 2 Planks + 1 Scrap at the Workbench. Wooden Pick: `r_wooden_pick_2` = 3 Wood at the Workbench. Planks from Wood (`r_planks`, anywhere), Wood from the Dead Street Tree (axe, tier 0: bare hands). So: Scrap needs the Wrecked Car, which needs the Wooden Pick, which needs the Workbench, which needs 2 Scrap. The bot's note says exactly this: "have 1 scrap: a workbench to craft at: 2 scrap for r_workbench (no way to make scrap without needing it first)".
- **Recipes named for tools that make materials.** `r_pick1` and `r_axe1` turn 2 Planks into Scrap, `r_pick2` turns 2 Planks into Steel at the Forge Barrel, `r_pick3` makes Alloy. The crafting part came back with an empty `tools` list; the picks in the game (Wooden, Stone, Iron) are the ones compile adds for the blocks' tiers. Each odd recipe is a tool recipe whose output resolved to its material: the item table in compile resolves "Scrap Pick" and `scrap_axe` to `scrap`, `steel_pick` to `steel`, `alloy_pick` to `alloy`, and even `wooden_pick` to `wood`, also at the 0.8 threshold `registerOpen` uses to decide that a written tool "already exists" (`IdTable.resolve`, `packages/pipeline/src/compile/ids.ts`; `recipeOutput`, `compile/open/tables.ts`; `registerOpen`, `compile/open/context.ts`; tried locally on the names, the exact names the model wrote are not stored). This is #196's guess, now shown on its mechanism. Side effect: a Workbench prints money out of planks.

### Why the build did not see the circle

The compile closes the survival ladder in `closeSurvival` and `breakToolCycles` (`packages/pipeline/src/compile/open/closure.ts`) and plays it forward in `toolLadder` (`compile/open/tiers.ts`), whose verdict is the job note "tool ladder before the fill: whole (wooden_pick 1, stone_pick 2, iron_pick 3)". All three start from what the player is "given": start items, shop stock, and every `give_item` or `spawn_item` in **any** mission's rewards, `then` or `begin`, with no regard to when that mission comes. "a2_glasshill_dash" gives 4 Scrap in act 2, so the ladder held Scrap from the first second and saw no cycle. Run locally on the record's spec (a scratch script calling `toolLadder` and `breakToolCycles`):

| | Scrap held at the start | Workbench held | Gaps | `breakToolCycles` |
|---|---|---|---|---|
| as built | yes | yes | none | no change |
| without the act-2 reward | no | no | wooden_pick, stone_pick, iron_pick all lack scrap | "block wrecked_car: the first Wooden Pick needs its scrap, so it is mined by hand (tier 1 -> 0)" |

So compile's own cycle breaker would have made the Wrecked Car mineable by hand had it not counted a later mission's reward. That is the first-guess cause (last-ferry-01).

The static checks then had nothing to say: the final failure carries only `playtest.open_mission_stuck`. The playtest bot is stricter than a person in the other direction: for a `collect` it asks the survival planner (`need`, `packages/verify/src/dynamic/open/survival.ts`), which takes the first known recipe for the item (`recipeFor`: here `r_pick1`, Scrap from Planks at the Workbench), walks into the Workbench, needs 2 Scrap, finds Scrap already on its path and reports "stuck"; after 8 s stuck (`bot.ts`) the run is a softlock. It never tries the Wrecked Car, the Runners' drops or anything else (`skills.ts`, case `collect`). A person following the guide might have got Scrap from Runners at night (guess: the guide's `acquire` in `packages/sim/src/guide/plan.ts` tries crafting and mining sources, then "the mission Glasshill Dash gives you Scrap", then the boss, before ordinary enemies' drops, so its first advice may well have been wrong too).

### The ladder's seven runs

All seven full playtests (359 s in all) failed on the same stage. None could fix it, because no rung of the open-world ladder (`packages/pipeline/src/stages/repair.ts`, `stages/open-ladder.ts`) changes an item's sources for a playtest fault: `stripStatic`, which calls `breakToolCycles` and `alignToolLadder`, runs only on the static codes `progress.circular` and `win.unreachable`; the mission rungs lower counts, drop stages and cut missions, and the first story mission is never cut (the sure path keeps it too).

| Run | Seconds | What changed before it | Missions played: not won | Why it failed |
|---|---|---|---|---|
| first | 74.3 | | 13: 3 softlock, 1 timeout | `open.stage_invalid` (Into Rook's Camp stage 4 raises the wanted level, but the game has no wanted system); Scrap for the Windows stuck on Scrap; Board Up Before Dark stuck on its Boards (the same circle); Guns at the Precinct timed out |
| stage | 68.9 | Into Rook's Camp: the escape stage dropped | 13: 3 softlock, 1 timeout | the two Chandler Row missions stuck, Guns at the Precinct timed out |
| seed | 29.0 | another world (1378491254) | 13: 3 softlock, 1 timeout | the same two, and Into Rook's Camp stuck at the Pump Works |
| quiet | 31.5 | Scrap 6 -> 3, Boards built 4 -> 2, the tail in Into Rook's Camp became a walk, the companions (Juno, Ellie) switched off for the finale, hunger and warmth switched off | 13: 2 softlock, 1 timeout | the same two; the finale timed out after 475 s of play |
| plain | 55.6 | Scrap 3 -> 1, Board Up Before Dark's build stage dropped, the finale made plain (reach the Ferry Terminal, defeat Rook) | 13: 1 softlock, 1 timeout | Scrap for the Windows stuck; Guns at the Precinct timed out |
| cut_story | 59.1 | Guns at the Precinct cut | 12: 2 softlock | Scrap for the Windows; Into Rook's Camp stuck in Chandler Row |
| cut_story | 40.7 | Into Rook's Camp cut | 11: 1 softlock, 10 won | Scrap for the Windows only |

After the last run every mission but the first one was proven; the ladder had cut two story missions, the companions, hunger and the stealth tail to get there. Then it stopped (the record does not say whether the rungs or the time ran out; no `sure` step was taken).

### A smaller cut existed

The whole game was one missing Scrap away from shipping. In order of size:

1. **Three Scrap at the start of the first mission** (a `give_item scrap 3` in its first stage's `begin`, Gully handing them over), or Scrap among the starting items, or `scrap` in `open.explore.loot` so searchable buildings in Chandler Row hold some. 3 is enough: 2 for the Workbench, 1 for the Boards, and the collect stage counts what is held. Nothing of the story is lost.
2. **The Wrecked Car mined by hand** (tier 1 -> 0), which is what `breakToolCycles` does once the act-2 reward is not counted. On its own it would not have passed the bot: the planner still takes `r_pick1` (Scrap from Planks at the Workbench) first and loops, so the bot fix (last-ferry-02) or dropping the tool-named recipes that make materials is needed too.
3. Dropping the craft stage does not help: Scrap is needed in stage 1 itself and again for the Boards in "Board Up Before Dark", and no shop can sell the currency.

The ladder instead took the stealth tail, the companions the creator ticked, hunger, two story missions and the finale's stages, and still failed.

### Mature themes and the 18+ answers

They reached the spec. The tone line is "Grim, rain-soaked survival horror with bloody fights and one stubborn thread"; the art tags are blunt ("torn rain-soaked corpse", "blood-streaked mouth", "bloodied cleaver", "blood smears" on the boarding ramp); Rook's bark is "You burned my fuel, you little shit. I'll remember that."; guns (Revolver, Nail Gun), pipe bombs, looters and a bitten sister who may board the ferry are in the story; the rule `rook_turns` has Rook bitten and turning in his third phase. Nothing in the spec comes near the four content limits. The spec carries no mature flag of its own (none is in the contract); the themes arrive through the writing.

### Against round B: #169 and #171

- **#171 (the creator told only "Something went wrong"): fixed in its main part.** `job.failure.told` is `true` and the sentence names the mission and the stage, from `openFailureReason` (`packages/pipeline/src/stages/open-ladder.ts`, commit `b011e8c68`). What is left: the stage it quotes sends the player to the wrong place ("Find the Scrap in Ferry Terminal": Scrap is not there, last-ferry-03), so the creator learns something false; it says nothing the creator can change ("ask for a shorter or easier game" would not help either: the fault is the first mission's crafting); and the work order marks "Choosing the art" as failed.
- **#169 (an open world that cannot be proven fails after many minutes and $2+): still there.** 485 s in the worker, $2.75 (more than round B's $2.13), seven full runs, six minutes of ladder after the last model call. The fault was knowable in milliseconds after the skeleton and crafting stages (the circle, once the later reward is not counted), before most of the $2.19 spent after the plan went on dialogue, text and art (#45 is the same).

## Issues

Severity and area as in the template. Keys in `issues-c.json` (new) and `issues-c-additions.json` (existing issues).

### last-ferry-01: the first mission needs Scrap, and the only early Scrap is behind a Workbench made of Scrap; the build fails after 485 s and $2.75
- **GitHub:** [#216](https://github.com/tomavia-game/gen_engine/issues/216)
- **Severity / area:** blocker / pipeline (owner K). Key `c-lf-01`.
- **Evidence:** the circle and the local run in "Why the build did not see the circle"; `job.failure` `unproven`, code `playtest.open_mission_stuck`, seven full runs.
- **Reproduce:** read the build record (`scripts/ops/read-build-record.sh t65v5989pa3daffv`), take `.pipeline.spec`, call `toolLadder` and `breakToolCycles` on it, then again with the `give_item scrap` reward of `a2_glasshill_dash` removed.
- **Expected:** compile sees that the first story mission needs Scrap the player cannot have yet and mends it (the Wrecked Car by hand, or Scrap given at the start); the game ships with its story whole.
- **First guess at the cause:** `givenItems` (`compile/open/tiers.ts`), `given0`/`given` in `closeSurvival` and the `given` set in `breakToolCycles` (`compile/open/closure.ts`) count every mission's `give_item` as held from the start, whatever act the mission is in.
- **Why the build did not catch it:** the ladder note said "whole"; static verify raised nothing; the ladder has no rung that changes an item's source for a playtest fault, and never cuts the first story mission.

### last-ferry-02: the bot's crafting planner follows a recipe that loops back on itself and never tries the other sources
- **GitHub:** [#217](https://github.com/tomavia-game/gen_engine/issues/217)
- **Severity / area:** major / verify (owner K). Key `c-lf-02`.
- **Evidence:** the stuck note; `recipeFor` returns the first known recipe (`r_pick1`), `need` reports "stuck" on the loop, `bot.ts` ends the run after 8 s stuck; the Wrecked Car (a block source) and the drops of seven enemy kinds are never tried.
- **Expected:** a loop in one recipe branch makes the planner try the item's other sources (another recipe, a block, enemy drops, loot, a shop) before it calls a stage stuck, the way a person would; the stuck note then names a real dead end.
- **First guess:** `need`/`make` in `packages/verify/src/dynamic/open/survival.ts` and the `collect` case in `skills.ts` (which goes to `need` whenever any recipe or block makes the item).

### last-ferry-03: "Find the Scrap in Ferry Terminal": a stage line, Gully's lines and the failure sentence send the player to the locked finale district for the game's money
- **GitHub:** [#218](https://github.com/tomavia-game/gen_engine/issues/218)
- **Severity / area:** major / pipeline, text (owner D). Key `c-lf-03`.
- **Evidence:** the model wrote "Find 6 Scrap in Chandler Row". The text pass rewrote Gully's lines to "Find 6 Scraps in Ferry Terminal, mechanic." and the quest description to "Find 6 Scraps in Ferry Terminal and 2 Canned Foods at Gully's Pawn" before the ladder, and the stage line became "Find the Scrap in Ferry Terminal" when the count was lowered to 1. The comprehension check had flagged the first mission's place ("not: scrap_for_the_windows place") and passed it after the rewrite.
- **First guess:** `itemPlace` (`packages/verify/src/text.ts`), used by `targetOf` and the templates' `stepPhrase` (`packages/pipeline/src/text/templates.ts`), checks treasure beats, objects, shops, dialogue and then **a boss's drops before ordinary enemies'**, and never blocks: Rook Malley drops Scrap at 100%, so Scrap "is" in the Ferry Terminal. A currency or an item many things drop has no single place; the line should name the nearest source in reach (here the Wrecked Cars or the Runners in Chandler Row) or none.

### last-ferry-04: the Shambler, the start district's zombie, is a member of Okafor's Crew, a friendly faction, so it does not fight
- **GitHub:** [#219](https://github.com/tomavia-game/gen_engine/issues/219)
- **Severity / area:** major / pipeline (owner K). Key `c-lf-04`.
- **Evidence:** the sandbox part wrote faction `okafors_crew` (kind `crew`, attitude `friendly`, allies Captain Okafor and Juno) with `members: ["shambler"]`; compile gave the Shambler that faction (`closeSandbox`, `compile/open/closure.ts`); the sim's `crew` kind is never hostile (`FACTION_KINDS_IMPL`, `packages/sim/src/open/crime/factions.ts`), so `classify` makes every Shambler neutral and idle. In Chandler Row the only hostile infected would be the Runners at night. Did not ship here; it would have in a game that passed.
- **Expected:** a monster enemy is never a member of a friendly or crew faction; a crew that fights nobody has no enemy members. A verify check (beside `open.faction_shared_member`, `packages/verify/src/open/cast.ts`) warns when a friendly or crew faction's members spawn as a district's enemies.

### last-ferry-05: tool recipes make materials: "Scrap Pick" resolves to Scrap
- **Severity / area:** major / pipeline (owner K). Addition to **#196** (same cause, its guess now shown).
- **Evidence:** `r_pick1`, `r_axe1` (Planks into Scrap), `r_pick2` (Planks into Steel), `r_pick3` (Alloy); `crafting.tools` empty; `IdTable.resolve` maps "Scrap Pick", `scrap_axe`, `steel_pick`, `alloy_pick` and `wooden_pick` to their materials even at 0.8.

### last-ferry-06: the failure sentence (#171) and the time and cost of an unprovable open world (#169, #45)
- Additions to **#171** (fixed in part: told, named; wrong place quoted, no advice, "Choosing the art" marked failed), **#169** (seen again: 485 s, $2.75, 7 runs) and **#45** (the "before the fill" ladder note said "whole" on a game whose first mission could not be done, for the reason in last-ferry-01).

## What worked well

- Intake read the prompt exactly and offered the three right kinds of game; the 18+ question appeared and its answer reached the writing.
- The plan fits the prompt closely: the ferry mechanic, the sister, nights at a barricaded workshop, three engine parts before the third night, the looter boss, a bitten-sister choice with three endings.
- The failure was honest and, for the first time on an open world, named the mission and the step.
- The ladder did not ship a game it could not prove.

## Numbers

| Measure | Value |
|---|---|
| Result | failed build (`unproven`, `playtest.open_mission_stuck`) |
| Time | 485 s in the worker; 627 s from the prompt; 359 s of ladder after the last model call |
| Cost | $2.75 (737,493 in, 67,040 out, 8 images) |
| Ladder | 7 full runs: first, stage, seed, quiet, plain, cut_story, cut_story |
| Missions proven at the end | 10 of 11 played (all but the first story mission) |
| Issues: blocker / major / minor / polish | 1 / 3 new, plus additions to #196, #171, #169, #45 |
