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

## a, b, c

(worker rows, below)

## Republish

(below)

## What was run

(filled at hand-in)
