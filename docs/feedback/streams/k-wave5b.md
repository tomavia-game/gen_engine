# Stream K, wave 5b (2026-12-17): Last Ferry Out, where the test player passes and a person is stuck

Asked by the lead at 02:36 UTC. Game: `docs/study/2026-12-17/bundles/last-ferry.json` (published, simulation version 3, world seed 745874125). Three issues, one fault: the playtest proves that a path exists, and a person does not walk that path.

## What really happened (read from the bot's run and the guide's lines, tick by tick)

In the bot's own run of "Boards and Nails" the guide is right at every step: break the radio boxes for Scrap, make 4 Planks, make the Workbench, place it, make the Hatchet, chop. The bot broke the boxes, held 9 Scrap and spent it in the one order that works. The player in the study held less, made Planks first as the guide said, and stood with 4 Planks and no Scrap. From there nothing in the world gives Scrap without a tool made of Scrap: the trees need the Hatchet (3 Scrap at a Workbench that costs 2), the Scrap Heaps need a pick (the only picks cost Scrap), and the one recipe for Scrap needs Planks, which cost Scrap. The two boxes were the only bare-hands Scrap, and they were gone. The guide's loop (#280) is how a dead end looks in the guide; the dead end is in the game (#279).

So a check on the bot's run cannot see it: the bot's states never hold "4 Planks, no Scrap, boxes broken".

## d. Prevention: `open.source_runs_dry`

**The check** (`packages/verify/src/open/rundry.ts`, static, an error). For each gather, craft or build stage of a story mission: at that point of the story, can the stage's item be had from sources that last? A source lasts when the player can come back to it (a natural block growing in an open district, a shop, an animal, a recipe whose inputs last). It does not last when it is used up (an object that holds the item, a treasure, searched loot, a hand-out, a start item). What no recipe consumes may come from anywhere (a tool from a chest is as good as one from a forge). A stage whose item is in reach only through sources that run out is reported with the material and the sources: on the published game, "Stage 1 of boards_and_nails needs scrap ... only from sources that run out (2 objects that hold it: relay_box_a, relay_box_b; ...)". It reads "open district", "tool held" and "recipe known" from the same code as `open.source_loop` (`givenAt`, `reachAt` in `open/held.ts`).

**The mend** (`packages/pipeline/src/compile/open/rundry.ts`, `settleRunsDry`; in compile, the static fixes, the ladder's settle rung and the stored settles): the natural block that drops the material where the story starts is mined by hand, the one the stage's own line names first ("Gather 6 Scrap from Scrap Heaps": the Scrap Heap). One block changes; the game's tools keep their use everywhere else.

**Evidence.**
- Fails the bundle as published (one finding, the first stage of the first mission); passes after the mend; the bot still wins "Boards and Nails" on the mended game (`compile/open/rundry.test.ts`).
- Every stored survival open world scanned (23, under `packages/pipeline/smoke-results` and the four study rounds) and both reference games: only Last Ferry Out has it.
- A mutation case on the survival reference game (the first wood only from a crate, every tree behind the axe made of it).

**Why static and not "follow only the guide".** The lead's first form (a run that does only what the guide names, and fails when a line stands with no progress) is the stronger check, and it is not built: the guide's step is text and a target (`GuideView`), with no field saying "craft recipe X" or "mine block Y", so a run that follows it has to read sentences. What it needs is in "Design, not built" below. The static check answers the same question for the class of fault that made this game unplayable (a consumed material with no lasting source), without depending on which order a bot happens to craft in.

**Also built: the guide watch** (`packages/verify/src/dynamic/open/guidewatch.ts`, `playtest.open_guide_undoable`, a warning). During the bot's run of every mission the guide's line is read after each step; a craft line ("Make ...", the engine's own phrase) whose recipe inputs the player does not hold, standing for 10 s of play, is reported with the line and what is missing. It does not fire on this game's bot run, for the reason above; it is the guard for a guide that names an impossible craft in states the bot does pass through. `GEN_GUIDE_TRACE=1` prints every line the guide says during a playtest, with the inventory (how the account above was read).

### Design, not built: a run that follows only the guide

1. The guide's plan gains a structured step beside its text: `{ kind: "mine" | "craft" | "place" | "buy" | "go" | "use" | "talk", ref, n }`, written where the text is written (`packages/sim/src/guide/open.ts` `mineSource`, `craftPlan`, the station branch; `plan.ts` for the rest). Additive in `GuideView` (`@gen/spec`), absent in old builds.
2. The open-world bot's survival planner (`dynamic/open/survival.ts` `need`) is replaced, for gather, craft and build stages, by "do the guide's step with the bot's existing skills" (mine the nearest block of that kind, craft that recipe, place that station). One planner then cannot disagree with itself, and `playtest.open_mission_stuck` already reports a line that stands with no progress.
3. That changes how every stored survival game is proved, so it needs the replay gate on all of them and, where a game that passes today fails, either the guide's planner fixed or the old planner kept for games below a simulation version.
4. Until then the static check and the watch stand in.

## a. #279: a recipe makes what its words name (`04ab65c0`, `1e431cfa`)

**Root cause.** A recipe whose output names an item the game does not have fell back to the nearest item by name (`recipeOutput`, `IdTable.resolve`), so "wood pick" made Scrap and the pick class had no first tool; `settleToolTiers` mends a skipped tier, not a class with no tool. `open.source_loop` asks whether the stage's item is in reach, not whether its block can be mined, and counts one-off sources as a supply.

**Fix.** `packages/pipeline/src/compile/open/outputs.ts` (`planToolOutputs`): a recipe whose output, id or name reads as a tool of a class some block asks for makes that tool (lowest tier the class needs, "Mines X." as its text). `recipeOutput` (`tables.ts`) accepts only the planned tool, an item named exactly, a block's placing item, or the same thing in other words (same head noun, every other word present); anything else is dropped with a fix line; two recipes making the same item from the same inputs at the same station become one. `settleStageTools` (`compile/open/rungs.ts`): a story stage's block that no tool the player can make by then mines is lowered to the best tool they can have, or mined by hand. Check `open.stage_unmineable` (`packages/verify/src/open/mineable.ts`, a warning). On the published game's decompiled sections: the wood-pick recipe makes a Wood Pick, two duplicate recipes go, the Scrap Heap is mined by hand, and both checks (this one and `open.source_runs_dry`) find nothing.

**Tests.** `compile/open/outputs.test.ts` (seven, on a reduced authoring of the survival reference game with the same shape; the bot wins the first mission after the fix), a mutation case. Of 65 stored open worlds only Last Ferry Out has the condition. Not done: recipe inputs still resolve by nearest name; `breakToolCycles` still reads every story gift as held.

## b. #280: the guide names no craft whose input cannot be had (`c82d61c5`, `6943979f`)

**Root cause.** `craftPlan` (`packages/sim/src/guide/open.ts`) checked each input; when an input had no source the planner could find (the recipe ring), it fell through and named the craft anyway. The gather guide did the same with a tool it could not get.

**Fix.** `craftPlan` returns nothing when a short input has no source, so `acquire` goes on to the item's next source (a block, a container, a shop, a mission, a foe that drops it). `gather` in `packages/sim/src/open/missions/describe.ts`: when the tool cannot be had it asks `acquire` for the item itself, and when nothing is found keeps the stage's own words with the reason ("Fallen Street Trees need a Hatchet to mine."). The lead's two functions in `guide/plan.ts` are untouched. Test `packages/sim/src/guide/craft-cycle.test.ts` on this bundle's spec: with 4 Planks, no Scrap and the boxes gone the guide does not say "Make ... Planks" (it did on the old code); with a foe in reach it names the foe; with Scrap in hand "Make a Workbench" is still named.

**Does a stored game play differently?** The change applies only where the old step was a craft whose input could not be had. Evidence: the replay gate on the worker's tree, 48 unchanged, 0 broken; and on the final tree, below. No simulation version constant was added.

## c. #281: stages that pass the tick they begin (part)

**Why the build shipped.** Verify reports both stages on this bundle, as `playtest.open_stage_unplayed`, a warning; warnings do not block and the ladder's `dropUnplayed` acts only on errors. Nothing was missed by injection or by `beginStage`.

**The two shapes.** The delivery: the stage before is a talk with the same person, and items for a later delivery are handed over during that talk; the walk was the talk's walk, so it is not a simulation fault. The escape: the crew its own begin spawns is placed out of the player's sight by the fairness floor, and an escape from a gang passes once no member sees the player, so it passed a tick after it began; the empty wanted faction plays no part.

**Fixed (`9c0017d1`).** Compile, `talkThenDeliver` in `compile/open/met.ts`: a talk with X directly followed by a delivery to X is one stage (the talk is dropped) when X's talk offers no choice and the items were collected earlier; the delivery keeps its timer and reward. Test `compile/open/met.test.ts` on the bundle.

**Not fixed, and why.** (1) The escape: two compile forms were tried (a run home, a fight with the crew); with either, the ladder's rebuild of this game has a later mission, "Free Dani at Teague's Warehouse", stuck on the way to its giver, and the ladder fails; left as written. (2) Making an unplayed story stage blocking for a game being made: tried and taken out again (`330129d7`, reverted by `94b9a27c`); on this game's rebuild the drop of both stages left "Decide Who Gets the Fuel" stuck and the ladder failed. It needs a drop that keeps the mission playable. Both run into the same fault, below.

## A fault met three times and not fixed: "Free Dani at Teague's Warehouse"

Whenever this game's chain is played with slightly different timing (the escape changed, the unplayed stages dropped, or only the Scrap Heap mined by hand), the bot stands in Spill Yards at about (54, 150) and cannot get to the mission's giver at Crane Nine in the Fishgut Docks: "no headway" for a minute. On the game as published the chain's timing avoids it. It is a route fault of the bot or the world, not of the missions; it was not diagnosed in this wave, and it decides the republish answer.

## Republish

Read from `reverify` (`packages/pipeline/src/rebalance.ts`), `settleByCode`, `STORED_SETTLES` and `revise/keep.ts`, and tried on the bundle:

- **What a deploy alone changes for the published game:** the guide's text (#280). The line "Make 2 Planks" in the dead end is gone; the dead end itself is not.
- **Re-verifying it by name:** `open.source_runs_dry` is an error with a stored settle, so the check brings the game forward with the Scrap Heap mined by hand. Applied here by hand (every stored fix, then full verification on the play seed): the first seven missions are won, then "Free Dani at Teague's Warehouse" is stuck on the route fault above, so the game brought forward FAILS, and `reverify` falls back to the game as stored with the condition carried as known ("repairs not kept"). **So re-verifying does not mend it today.** It would once that route fault is fixed.
- **The recipes (#279)** are decided in compile and a re-verify never recompiles; an ordinary edit recompiles but the keeps put the stored recipes back unless the edit rewrites crafting. Only an edit that touches crafting, or a fresh build, gets the Wood Pick.
- **What mends the published game for a player now:** nothing short of an edit or a new build; the smallest safe step is the route fault, then a re-verify by name.

## What was run

On the final tree (the three branches and the lead's head merged; `35fe6855` holds the code, later commits only notes):

- Typecheck of sim, verify and pipeline: clean. `@gen/spec` was not touched; no simulation version constant was added.
- `vitest run` of the sim's guide and open folders, verify's open and dynamic/open, the pipeline's stages, compile, revise, the republish refusal tests and `identity.test.ts`: 2019 passed, none failed; the identity hashes did not move.
- The open-world acceptance run: 2 of 2 at the stored version and 2 of 2 with `GEN_ACCEPT_SIM=3`.
- The replay gate against `docs/feedback/replay/m4-b5c5338c.tsv`: 48 unchanged, 0 fixed, 0 broken, 0 missing, 4 new (the round D bundles); of those, `last-ferry` fails on `open.source_runs_dry`, as meant. In `docs/feedback/replay/README.md`.
- The published game with every stored fix applied, verified in full on its seed: fails on "Free Dani at Teague's Warehouse" (the route fault above).
- No model or image call; nothing on the live site. Spend: $0.

## Not proven

- That a person can now finish Last Ferry Out: nobody played it. What is shown is that the dead end has a name and a mend, and that the guide no longer names the impossible craft.
- A build of this prompt with models ending as a game without these faults.
- The escape of #281 played by anyone: it still passes at once.
- The route fault in "Free Dani at Teague's Warehouse": seen three times, not diagnosed.
- The full guide-following run of part d: designed, not built.

## Lead's review before the merge (17 Dec, 04:43 UTC)

Merged by fast-forward at 04:17 UTC: `be9f3819` is the integration head. Read: the diff of `compile/open/tables.ts`, `outputs.ts`, `rungs.ts`, `rundry.ts`, `met.ts`, `compile.ts`, `stages/repair.ts` and `open-repair.ts`, `sim/src/guide/open.ts`, `open/missions/describe.ts`, `verify/src/open/rundry.ts`, `codes.ts` and the bot and playtest wiring. Nothing changed by me.

- `open.source_runs_dry` stays an error, and Last Ferry Out's failing line in the replay gate stays as it is meant: the gate verifies a game as stored, and that game has the dead end.
- Run by me on this tree: the ladder replays of the two round D records (the sky islands built in 139.9 s, the lagoon in 40.8 s, both 6 of 6 districts: the stricter recipe rule drops nothing they need), acceptance 2 of 2 at the stored version and 2 of 2 at version 3, the replay gate against `m4-b5c5338c.tsv`: 48 unchanged, 0 broken, 4 new lines (`docs/feedback/replay/m5-be9f3819.tsv`).
- Accepted as a risk: a new survival world whose consumed first material has no natural block where the story starts cannot be mended by `settleRunsDry`; the error then goes to the model's repair round, and the job fails if that does not mend it. None of the 25 worlds scanned has that shape.
- Follow-up asked at 04:18 UTC (wave 5c, `k-wave5c.md`): the route fault in "Free Dani at Teague's Warehouse", which decides whether the published game can be mended by a re-verify.
