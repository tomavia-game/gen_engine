# Review of 4e1b43db (stream "open worlds", Milestone 2): pipeline compile, stages, text, docs

Reader 2. Scope: packages/pipeline/src/compile, stages, text, run.test.ts, docs and skills. Base a93d2e8e. Line numbers are in the hand-in (`git show 4e1b43db:<path>`).
I changed nothing, ran nothing, and confirmed nothing by running it. Every "confirm" line below says what test would settle the point.

Note on the brief: `stages/repair.ts` is not in this diff. I read it at 4e1b43db only to follow the ladder's driver and the stored-game paths.

## MAJOR

### M1. Compile undoes its own ending fix: a talk that meets an ending's choice is dropped after `settleEndingChoices` ran
- Files: `compile/compile.ts` ~785 (`settleEndingChoices`, inside the open block) and ~1104 (`settleMetStages`, later). `compile/open/met.ts:344-346` (talk case of `metBecause`).
- What is wrong: `settleEndingChoices` does nothing when verify's `metChoiceNodes` already counts the choice as met. One way it counts as met is a `talk` stage whose dialogue reaches the choice node. `settleMetStages` runs later and drops a talk with a person when the stage before it is a `deliver` to that person ("handing it over was that conversation"). `metChoiceNodes` counts `talk` and `choice` stages only, never `deliver`. So after the drop the choice is no longer met and `open.ending_unreachable` fires on a new game.
- Concrete case: a story mission with the stages "Bring the ledger to Marrow" (deliver ledger to captain_marrow) and then "Talk to Marrow", where Marrow's dialogue, while the mission runs, opens on "who gets the ledger" and an ending reads that flag. This is a natural story shape.
- Evidence that this was met and worked around rather than fixed: `compile/open.test.ts` "a choice stage no dialogue offers becomes a talk with the giver". The hand-in moved the test's choice stage from after the hand-over to Rook to before it (`push` became `splice(len-1)`, and `.at(-1)` became `.at(-2)`), with the comment "a talk with Rook right after handing him the ledger is that same conversation". On the old placement, met.ts drops that stage.
- What follows: there is no repair rung for the code (see M3). The job fails after the whole ladder, or reaches the sure path, whose `finish` drops the ending (M5).
- Confirm: compile `open_saltmarrow` with `m5b_ledger` given a deliver to Marrow followed by a talk with Marrow (the talk reaching `deal`), then assert `unreachableEndings(spec)` is empty. Fix: run `settleEndingChoices` after `settleMetStages`, or have met.ts keep a talk that `talkReaches` a choice node.

### M2. `open.companion_early` can arise after `settleCompanionTiming` (compile order, and ladder steps), and nothing repairs it
- Files: `compile/compile.ts` ~1096 (cast runs before `settleHeldCollects` and `settleMetStages`); `compile/open/met.ts` (talk drop at 344-346; escort converted to reach at 275-290); `stages/open-ladder.ts` (simplify: escort becomes a drive, deliver becomes a talk, stage drops; `dropUnplayed`; `healCuts` at 133-151 only clears an `after` that names a cut mission).
- What is wrong: `settleCompanionTiming` sets `after` to the first story mission that meets the companion (as giver, or through a talk or escort stage). Later code can remove that meeting stage while the mission stays:
  - in compile: met.ts drops a talk after a deliver to the same person, or turns an escort into a walk;
  - on the ladder: simplify turns an escort into a drive, a stage is dropped, or the strip rung removes it.
- Then verify (`verify/src/open/cast.ts:32-40`) finds only a later meeting mission outside `upTo(after)` and raises `open.companion_early`.
- Why nothing repairs it:
  - The code does not match `OPTIONAL_CODE = /^(life\.|wild\.|city\.|open\.explore_|open\.story_)/` (`open-optional.ts:33`), so the optional cut never runs. If it matched, `resolve` would cut the companion by the path `open.life.companions[i]`.
  - `degrade` has no branch for the path.
  - `stripStatic` handles quest paths only.
  - `SETTLED_ELSEWHERE` sends it to compile, and compile does not run again on the ladder.
- Concrete case: companion Sal. Mission X: "Bring the medkit to Sal" (deliver), then "Talk to Sal". Mission Y, later: "Talk to Sal at the docks". Cast sets after = X, met.ts drops X's talk, and the error has no repair. The job fails honestly after minutes.
- Confirm: that spec through `compile` then `staticCheck`. Fix: move cast after met in compile; re-run the timing in `healCuts`; let the optional cut take the companion (rename the code to `life.companion_early` or widen `OPTIONAL_CODE`).

### M3. New codes that can fire with no repair rung (honest failure)
- `open.ending_unreachable`
  - Compile misses it in three cases:
    - M1;
    - a choice site whose dialogue no NPC owns: `endings.ts:79`, `if (!owner) continue`;
    - a plain-finale rewrite (`plainFinale`, applied in `repair.ts` outside `finish`) that removes a choice stage placed "before the finale's last stage".
  - Prefix: it is `open.ending_`, not `open.story_`, so `cutOptional` and `degrade` skip it. Its path is `open.story.endings[i].if`, so strip skips it too.
  - Where it does get repaired: only by accident, when some other rung goes through `open-ladder.ts` `finish`, which runs `healCuts` and then `dropUnreachableEndings`. With every mission proven, `openStep` returns "none". The only `finish` left is `surePath`, which opens every gate on the way to the finale for an ending-only fault. If no gate is opened and nothing is cut, `surePath` returns "none" and the job fails.
- `open.companion_early`: see M2.
- `open.islands_joined`: one rung only, another seed (`stuckOnWorld`, `seeds < 1`). If the second seed still joins land, nothing else acts and the job fails. The docs say the generator passed seeds 1 to 20, so this is likely rare. Named as asked.
- `open.faction_shared_member`: compile prevents it for new games and no ladder step adds members. No repair rung exists, but I found no path that re-creates it on a new game.
- `open.key_early`: compile leaves an object alone when its gate is of another kind (`keysource.ts:13`). The ladder's `degrade` then removes the whole object (path `objects[i].item`), which is crude but terminates. The path "" variant (shops, drops) is always settled by compile.
- `city.job_unnamed`: settled by compile whenever jobs exist. The `city.` prefix also gets the optional cut. Fine.

### M4. Stored games with the new conditions can no longer be republished
- Files: `pipeline/src/rebalance.ts:136-160` (`reverify`, used by `server/src/republish.ts`) and `rebalanceBundle:73`.
- What is wrong: `reverify` applies only `gateFix`, `winFix` and `pylonFix`, then requires `openVerdict(...).pass`, which means no blocking error at all. Issues the stored game already had are not tolerated there.
- Every stored open world with an empty job ref (#77), a companion who joins early (#80), a shared faction member (#80), an early key (#81) or an unreachable ending (#40) now comes back `not_proved`. These are the round-A games the issues were found in (Fog and Rye, Woolwind). They are left live as they are, but cannot be re-balanced or republished.
- The new settle functions are model-free and deterministic, like `gateFix`, but none is added to the reverify chain or to `ENGINE_FIXES` in `revise/run.ts`. The hand-in does not state this as a decision (k-openworld.md speaks only of ladder replays).
- Other stored-game paths:
  - Direct revision path (`revise/direct.ts:331-357`): tolerates issues the game already had (`had` by `issueKey`). Text, look and difficulty edits are not blocked.
  - Section revision path: compile now changes such a game, so `rebuildsToItself` fails and the creator gets the existing OLDER_GAME answer. Structural edits are refused, but that is the existing policy.
  - `unplayedFix`: unaffected.
- Confirm: `reverify` on a stored bundle from smoke-results with a `job` stage whose ref is "", and check that the result is `ok:false` with codes `["city.job_unnamed"]`.

### M5. An ending the creator asked for is dropped silently
- File: `open-ladder.ts:137`. `healCuts` calls `dropUnreachableEndings(s)` and discards the lines it returns.
- What is wrong: they never reach `changes`, the ladder's record or the creator's change list. `creatorChanges` has no line for endings.
- When it happens: after any rung that goes through `finish` (a cut story mission, the sure path) and leaves an ending's choice unmet, which also includes the M1 and M3 cases. The creator is told that a mission was cut, but not that the game lost an ending.
- Confirm: a `surePath` test that cuts `m5b_ledger` from `open_saltmarrow`, then check `sp.changes` for the ending. Fix: return the lines from `healCuts` into `changes`.

### M6. A chase target can be started in a district that is still sealed
- Files: `compile/open/missions.ts:309-325` (`fairChasePlace` and `chaseStartPlace`), used in `closeMissions` (~206-216) and in the ladder's `fairChase` (`open-ladder.ts:174-198`).
- What is wrong: "fair" means a landmark of a `top_open` district other than the finish's and the giver's, and not the home. The code never asks whether that district is open when the mission runs. `chaseStartPlace` takes the first such landmark in region order.
- Concrete case: early givers stand in the home district, so the home district is skipped and the next district is taken, which in a city game is often sealed until a later act (`sealPromised` runs after `closeMissions`, so the seal is not even visible at this point). The target "waits where it was spawned until the player comes within chaseStart", so the chase cannot start.
- What follows: the ladder's `fairChase` sees the place as fair, then softens, then turns the chase into a drive. Compile has thrown away the chase the creator asked for, where the model's own spawn place may have worked.
- Confirm: `open_saltmarrow` with `m3_runner`'s giver district and finish district such that the next district in region order is sealed behind a later mission's flag, then `compile` and check where `spawn_vehicle runner_car` lands.

## MINOR

- **Rules not renumbered on insertion; a stage is overwritten** (`compile/open/endings.ts:96-104`).
  - Inserting the choice stage before the finale's last stage does not call `stagesSplit`. A `quest_stage` rule on the finale's last stage now fires when the choice stage completes.
  - With a full mission (8 stages), the stage at `finaleLast - 1` is overwritten in place. Its objective (a boss fight, a hand-over) is lost, and its `timer` and `fail` are kept on a choice stage, which verify rejects (`timer_not_route`).
- **The new dialogue start can shadow another start** (`endings.ts:105-108`). The choice start is put first, with "mission active and not decided", so it shadows any other start of that person's dialogue for the whole mission. Any conversation in an earlier stage (a briefing node that hands out an item) now opens on the choice, so that node's actions never run. Unsure how often models write such nodes.
- **Story key gated too late** (`compile/open/keysource.ts:13-15`). An object holding a story key is shut until the giving mission is done, even when an earlier stage of that mission or an earlier mission must use that object (an activate stage on the strongbox). That stage becomes unplayable. Confirm with `open.test` on an activate of the gated object.
- **Start mount removed while still needed** (`compile/open/flesh/tameref.ts:58-69`, `settleStartMount`).
  - It ignores the giving mission's own earlier stages. A mission that is "drive to the meadow, then tame Bramble" loses the start vehicle and cannot do its first stage.
  - It also ignores side missions, activities and jobs offered before the giving mission.
- **Vacuous test** (`tameref.test.ts`, "a start vehicle a mission needs before the one that gives it stays"). `open_saltmarrow` has no tamable creatures, so `resolveTameRefs` returns at line 23 before `settleStartMount` runs. The test cannot fail.
- **Garbled item text** (`compile/open/flesh/hunt.ts:39`).
  - The first regex only matches when the plural follows the number directly. For a two-word name the fallback `all \d+` becomes "them all", which garbles the line: "Find all 12 hidden Silver Flasks" becomes "Find them all hidden Silver Flasks".
  - Line 32 writes `Find a ${item.name}` ("Find a Amber Idol"); `text/open.ts` uses `indefinite`.
- **Companion joins from the start after a cut** (`open-ladder.ts:135`, older code but now in conflict with #80). When the companion's `after` mission is cut, `after` becomes "". A companion the story frees in act 3 then joins from the start, and verify does not flag an empty `after`.
- **Rule renumbering not reported** (`open-ladder.ts:290, 326`). `simplify` renumbers rules through `stageRemoved` but drops the lines it returns, so the creator's list does not say a rule moved.

## NOTE

- `dropUnplayed` (`open-ladder.ts:394-405`) turns a mission's only stage into a talk with its giver. For a finale whose only stage is a boss fight, the finale loses its fight. The code is a warning today ("stays a warning", k-openworld.md), so `openStep` never runs this; it runs through `unplayedFix` for stored games only.
- Identity hashes were not re-recorded. The prompt and schema changes (`brief_open` layout line, `briefOpenSchema.layout`, the `openworld-layout` skill) reach open-world stages only, so a default game's prompts and schemas are unchanged.
- No SubQ- or Savant-specific code. No raw numbers in the prompt or skill text. No franchise names in game text or templates. The four content limits and the refusal handling are untouched.

## Read and found sound

- `compile/open/stagedrop.ts` (the helper itself; the issues above are in its callers).
- `compile/open/sense.ts` diff.
- `compile/open/missions.ts` diff, apart from M6:
  - `mergeRepeats` with "with_next" renumbers correctly;
  - the talk rule through `talkAddsNothing` is sound.
- `compile/open/world.ts`, `decompile.ts`, `flesh/settle.ts` diffs.
- `compile/open/flesh/jobref.ts`, `flesh/cast.ts`: the logic is sound; the order problem is M2.
- `compile/open/met.ts`: read fully; apart from the M1 and M2 interactions I found no defect.
- `stages/changes.ts`, `changes-lost.ts`, `changes-missions.ts`.
- `stages/open-repair.ts`, `open-optional.ts`, `consistency.ts`, `context.ts` diffs.
- `stages/open-ladder.ts`: read fully. No loop: `fairChase` adds one rung per chase and `tried` still escalates.
- `text/final.ts`, `text/open.ts` diffs.
- `run.test.ts` islands test.
- `skills/openworld-layout`, `docs/OPENWORLD.md`, `PIPELINE.md`, `FLESHOUT.md`, `SPEC.md` diffs.

## Not read

- `compile/open.test.ts` new cases (about 180 lines) and `stages/changes.test.ts`: skimmed for loosened assertions only. The one I found is in M1.
- `keysource.test.ts`, `jobref.test.ts`, `cast.test.ts`, `stagedrop.test.ts` beyond a skim.
- `finaleSeal` (worldgen and verify, the other reader's area), behind the `seals.ts` change.
- `docs/study/ROOT-CAUSES.md` and the k-openworld feedback diff beyond the stored-game question.
