# Last Signal (`ice-shelf`, round A): the build failed

| | |
|---|---|
| Play page | none: no game was made |
| Job / game / seed | `6y2huutjigmdip6w` / `kiwyv8nw3mdumd7t` (never written) / not known |
| Kind | Asked: a survival open world, first person, on an arctic ice shelf |
| Made | 2026-12-14, intake 06:54:23 UTC, failed 07:04:06 UTC: 583 s from start to failure (plan 121 s, build 451 s), $2.12 (589,279 tokens in, 57,211 out, 2 images) |
| Models | default |

## The request

**Prompt.** A survival game on an arctic ice shelf. My research ship has sunk and I am alone. Gather driftwood, ice and scrap from the wreck, craft tools, build a shelter that keeps me warm at night, fish through the ice and hunt for food, and finally repair the radio mast on the far ridge to call for rescue before the long night comes.

**Sheet.** Intake read it well (summary: "Alone on a frozen ice shelf after a shipwreck, gather scrap, craft tools, build a warm shelter, hunt and fish for food, then repair a radio mast before the long night."). Preselected and sent: genre `survival_sandbox`, camera `first`, size `M`, combat `mixed`, length `standard`, difficulty `standard`, narrative `some`, tone `intense`. Features preselected `hunger,farming,animals,fishing,secrets`; sent `hunger,animals,fishing,secrets` (farming unticked: nothing grows on an ice shelf). No mature themes. No note.

**Plan review.** Used; the plan was approved as shown. The plan ("Last Signal"): five districts (Wreck Shore, Drift Floes, Black Rock Hills, Old Station, Mast Ridge), three acts and a finale with ten missions, a boss (the White Maw), and a cast of nine: the player, two givers heard on a hand radio, a husky to tame and ride, a rival quartermaster, an ally, a shopkeeper, an informant and a rescue pilot.

## How generation went

| Time (UTC) | Status | What the progress screen said |
|---|---|---|
| 06:54:23 | intake done (4.9 s) | the design sheet |
| 06:54:28 to 06:56:29 | running, then review | the plan (121 s, $0.49) |
| 06:56:35 | running 26% | Building the plan you approved; Building the world |
| 06:57:01 | 50% | Writing dialogue, encounters and text; Finding art ($1.67) |
| 06:57:17 to 06:57:44 | 74 to 80% | Checking the game's text; Checking the game |
| 06:58:05 | 84% | Fixing 1 problems (round 1) |
| 06:58:43 | 86% | Playing the game ($2.12, the last model spend) |
| 06:59:51 | 90% | Simplifying a mission the playtest could not finish |
| 07:00:28 | 90% | Trying another world |
| 07:01:11 | 90% | Simplifying a mission the playtest could not finish |
| 07:02:31 | 90% | Keeping the story's start and end |
| 07:04:06 | **failed** | "Something went wrong while making your game. Please try again with the same idea or a new one." |

The model work was over by 06:58:43. The remaining five and a half minutes were the open-world repair ladder (`packages/pipeline/src/stages/repair.ts`): simplify, another world seed, simplify again, then the sure path ("Keeping the story's start and end": every district, the first mission and the finale, the missions between cut, played on two seeds). The sure path did not pass either, so the job failed, as the ladder is designed to do when it cannot prove a game. The build phase ran 451 s, inside the worker's 600 s limit, so this is the ladder's verdict and not a timeout. A redeploy of unchanged code finished at 06:56, before the build phase began.

The creator had by then seen a title card (a good one: a figure in an orange parka with a wrench, the wreck in the ice, the lit radio mast on the ridge), the title, the cast, the districts and three design notes ("Feed the Stray Husky Raw Fish and it pulls your sled"). Then a sentence that says nothing about why.

### The same prompt on the stand-in models, locally

To see where a survival world in this setting gives way, the prompt was run once with `packages/pipeline/scripts/gen.ts` (stand-in OpenAI models, no images, $1.60, 447 s; output in the run folder under `local-standin/`). It is a different writer, so it is evidence about the setting and the ladder, not a reproduction of the live failure. It passed, by giving up the heart of the request:

| Ladder run | Result |
|---|---|
| first, strip | Static: the win can never be met, the finale's boss stage is unreachable. The fix was to make every block minable by hand: thin ice, loose stone, shipsteel plate and frozen copper wire went from tool tiers 1, 1, 2, 3 to 0. **The whole tool ladder, the thing a survival game is, was removed.** |
| plain | The finale made "go to Far Ridge, defeat the Ridge Skua". Two of eleven missions still softlock ("Supper on the Stove", "The Cable Knocks"). |
| seed | Another world. "The Cable Knocks" still stuck; the finale lost. |
| cut_story | "The Cable Knocks" cut; the finale still lost. |
| boss | The boss softened to toughness 1 (after three compile repairs had already lowered it from about 88 hits to 41). Pass. |

What shipped locally: the mission that repairs the mast ("Fit the Mast Coil and place 3 Deck Lamps at Landing Marks before calling Finch") was cut, so the game the creator asked for (repair the radio mast and call for rescue) ends on a bird fight; the shop sells a lamp for 20 and a coat for 60 tokens while the player never holds more than one; four items cannot be obtained; a sealed district is reachable with its gates closed. Thirteen warnings.

## Issues

### ice-shelf-01: an arctic survival world cannot be built: the job fails after ten minutes and $2.12
- **GitHub:** [#34](https://github.com/tomavia-game/gen_engine/issues/34)
- **Severity / area:** blocker / pipeline
- **Evidence:** job `6y2huutjigmdip6w`, the timeline above. The ladder reached its last rungs (two seeds, the sure path) and did not pass. On the stand-in models the same prompt passes only after the tool tiers are flattened to zero and the mast mission is cut.
- **Reproduce:** `NODE_USE_ENV_PROXY=1 node scripts/study/make.mjs scripts/study/rounds/a/03-ice-shelf.json` on the live site (one daily slot), or locally `pnpm --filter @gen/pipeline gen "<prompt>" --no-images --answer camera=first --answer features=hunger,animals,fishing,secrets` and read `debug.json` `.repair.ladder`.
- **Expected:** a playable survival game with its tool ladder and the mast repair as the ending. Failing honestly is better than shipping an unproven game, but a plain survival prompt in a new setting should not be at the edge of what can be made.
- **First guess at the cause:** two things seen in the local run, likely the same on the live one. (1) The first static pass finds the finale's boss stage unreachable, and the cheapest step that clears the error flattens every block's tool tier (`stripStep`), which says the tool-tier seals between districts and the recipes that should open them did not line up in what the models wrote (a material for a tier's pick sits behind that tier's own seal, or the seal's block is not one the tier's tool mines). The reference survival game has forest, stone and ore; an ice setting has the models invent "thin ice", "shipsteel plate" and "frozen copper wire" as tiered blocks, and the supply and seal rules were tuned on the reference. (2) The finale: a boss written without phases, with no arena, never asked for by its own quest, and too tough three times over, so the bot loses it until it is softened to the floor.
- **Why the build did not catch it earlier:** nothing checks the tool ladder's reachability before the story and the missions are written around it; the first proof is the bot, at the end, when the only tools left are cuts.

### ice-shelf-02: a failed build tells the creator nothing and keeps nothing
- **GitHub:** [#47](https://github.com/tomavia-game/gen_engine/issues/47)
- **Severity / area:** major / server (with pipeline)
- **Evidence:** `job.error` is the generic sentence; `job.changes` is absent; the stages all read `failed` with the last progress note. The job record holds no reason, no ladder record and no last verify report, so neither the creator nor a developer can tell a ladder verdict from a crash or a timeout. The cause above had to be inferred from the clock.
- **Expected:** the creator is told in one plain sentence what could not be made playable (for example "the bots could not finish the first night's mission or the final mission in this world") and is offered the nearest thing that can be made; the job record keeps the ladder's steps and the last failing codes (the pipeline already builds them: `ladder.fixes`, `ladder.runs`, `ladder.codes`) where a developer can read them.
- **First guess at the cause:** `runJob` (`packages/server/src/jobs/run.ts`) maps every pipeline error to `FAILED_MESSAGE`; `PipelineError` carries a message and debug that are dropped.
- **Why it matters for the study:** every failed build in rounds B and C will need this to be diagnosed.

### ice-shelf-03: ten minutes and the whole model spend go before the failure is known
- **GitHub:** [#45](https://github.com/tomavia-game/gen_engine/issues/45)
- **Severity / area:** major / pipeline
- **Evidence:** the last model call ended at 06:58:43; the failure came at 07:04:06 with the bar at 90% for four and a half minutes. $2.12 is the second most expensive job of the round, for no game.
- **Expected:** the cheap proof first. The static solver and one ladder run of the survival chain on the skeleton (districts, blocks, tools, recipes, seals: all there after the skeleton stage, 27 s in) would show an unreachable finale district before the missions, dialogue, text pass and art are paid for, while a model can still be asked to fix the ladder.
- **First guess at the cause:** verification runs only on the complete spec (`runPipelineDetailed`, `packages/pipeline/src/run.ts`).

### ice-shelf-04: the plan card cuts its pitch off in the middle of a sentence and repeats a line
- **GitHub:** [#93](https://github.com/tomavia-game/gen_engine/issues/93), [#104](https://github.com/tomavia-game/gen_engine/issues/104)
- **Severity / area:** minor / pipeline
- **Evidence:** `plan-0.json`: the pitch ends "...while Dag Rusk, the ship's quartermaster, works to be the only one who"; the systems list carries the loop sentence a second time ("Gather driftwood, scrap and stone by day, craft the next tool tier, then race home before night creatures swarm."); `camera` is null although first person was chosen on the sheet, so the plan does not show the camera.
- **Expected:** a pitch of whole sentences, each system once, the chosen camera shown.
- **First guess at the cause:** the plan builder clips the pitch to a character limit without ending on a sentence, and merges the loop into `systems` (look in `packages/pipeline/src/plan.ts`).

### ice-shelf-05: "I am alone" became a cast of nine with a rival, a shopkeeper and a boss
- **GitHub:** [#102](https://github.com/tomavia-game/gen_engine/issues/102)
- **Severity / area:** minor / pipeline
- **Evidence:** the prompt says "I am alone"; the plan has two radio voices (a fair reading), and also a rival quartermaster on the ice, an ally, a shopkeeper ("ice hunter"), an informant and a monster boss ("the White Maw"). The creator approved the plan in this run only because the study approves by default; a person might have asked for a change.
- **Expected:** the open-world story frame (givers, a rival, a finale boss) bends to a solitary survival prompt: voices on a radio, notes, and a finale that is the repair itself.
- **First guess at the cause:** the mission-chain skill and the story bible stage require a rival and a boss finale for every open world.

## What worked well

- Intake's reading, its defaults (first person, hunger, animals, fishing) and the title card were exactly the request.
- The plan's districts and missions ("Holes in the Ice", "Walls Before Dark", "Break the Ice Seal") fit the setting.
- The ladder did not ship a game it could not prove.

## Numbers

| Measure | Value |
|---|---|
| Result | failed build |
| Time to failure | 583 s |
| Cost | $2.12 live, $1.60 for the local stand-in run |
| Issues: blocker / major / minor / polish | 1 / 2 / 2 / 0 |

To do in the next UTC day: make this prompt again on the live site (first slot of the day) to see whether the failure repeats.
