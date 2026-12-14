# Root causes of the study's issues

One entry per GitHub issue of the playthrough study that began on 2026-12-14 (label `study-2026-12-14`), written by the stream that fixed it. Stream J owns this file's shape and checks every entry in round C by replaying the game that showed the defect. The games and their docs are in [2026-12-14/](2026-12-14/); the harness is described in [README.md](README.md).

An entry is complete only when all six lines are filled. "Check" must be something a machine runs that **fails on the old behaviour**: a test (file and name), a verify code, or a compile repair with its test. A fix without one is not done.

## Shape of an entry

```
### #<issue number>: <the issue's title>
- **Seen in:** <game slug(s)>, round <A|B>; severity <blocker|major|minor|polish>; area <package>
- **Symptom:** what the player saw, in one or two sentences.
- **Root cause:** the real cause in the code or the prompt, with file and function. Not the nearest symptom: say why the thing that should have stopped it (a verify check, a bot, a compile repair, a test) did not.
- **Fix:** what changed, with the commit.
- **Check:** the test, verify code or repair that now fails on the old behaviour, and where it lives.
- **Round C:** <filled by stream J: the replay or the regenerated game, and whether the defect is gone>
```

Group entries under the area headings below, in issue order. An issue that stays open gets an entry too, with "Fix: none" and the reason.

## pipeline

### #36: The ending depends on whether I accuse the right guest
- **Seen in:** hotel-heron, round A; severity blocker; area pipeline
- **Symptom:** In Pearls in the Snow every accusation in Mr. Bram's conversation (Finch, Vane, Bram) wins with "Mr. Finch is caught"; the wrong-answer line plays in the same tick as the win, and the labels say which answer is right ("(the pearls go back to Mrs. Hale)").
- **Root cause:** The model tied the win to "a choice was made": every option sets `accused`, the main quest's last stage is `choice accused`, and the outcome flags `chose_finch` / `chose_wrong_guest` are read by nothing. Regional games have no ending system, so a deciding choice can only be built with `lose` on the wrong options, which nothing in compile (`packages/pipeline/src/compile/compile.ts`) produced or required. Nothing stopped it: verify had only `flag.unused` (a warning), the checklist's `has_choice` passes on any choice, the solver branches on every option but every branch won, and the bot picks the first option. The labels follow the "choice with visible consequence" pattern card literally.
- **Fix:** `packages/verify/src/choices.ts` (verify error `choice.decides_nothing`, warning `choice.label_spoils`); `packages/pipeline/src/compile/deciding.ts` (compile repair, also the `deciding` static code rung `decidingFix` in `stages/repair.ts`): when code can tell which option is right (an option already losing, an outcome flag or the line an option leads to naming a bad outcome, or the win text naming whom only one option picks) the wrong options get a `lose` with the game's own wrong-outcome line and stop setting the stage's flag, and bracketed consequences leave the labels; otherwise the spec is left alone and the error's hint asks the model repair for the `lose`. `packages/verify/src/dynamic/choices.ts` adds a `choices` dynamic stage that plays every option from the main run's situation. Commits on branch `l-w2` (see the stream log).
- **Check:** `packages/verify/src/choices.test.ts` ("fires on the stored hotel-heron game"), the mutation case "a final choice that decides nothing" in `packages/verify/src/mutations.test.ts`, `packages/verify/src/dynamic/choices.test.ts` (all three accusations win in the sim before; the probe stage catches a flag read only by a toast), `packages/pipeline/src/compile/deciding.test.ts` (after the repair the sim wins on Finch and loses on Vane and Bram). `scripts/replay.ts docs/study/2026-12-14/bundles/hotel-heron.json` now FAILs with `choice.decides_nothing`; `--ladder` repairs it and passes.
- **Round C:**

### #108: Wave counts disagree: "Survive nine waves" in the text, "Survive 1 wave" in the tracker
- **Seen in:** pumpkin-watch, round A; severity minor; area pipeline
- **Symptom:** Straw Sentinel's stage 3 line says "Survive 9 waves"; the engine says "Survive 1 wave"; stages 2 and 3 add up to 6 of the region's 9 waves.
- **Root cause:** The model wrote stage 3 as "until wave 9"; the round 1 model repair lowered n to 1 (to satisfy `quest.survive_waves`) instead of 4, and `fitSurviveStages` (`packages/pipeline/src/compile/waves.ts`) only capped stages, never filled the shortfall. `text.wave_count` (`packages/verify/src/waves.ts`) accepted "9" because it is a valid count of the region; it never compared a stage's line with the stage's own n.
- **Fix:** `fitSurviveStages` gives the main quest's last survive stage the waves left over (5, 1 in a game of 9 becomes 5, 4); verify's wave-text fix rewrites a survive stage line's count to the stage's own n ("Survive 9 waves" on a stage of 4 becomes "Survive 4 waves", `text.wave_count` fixed), and the check reports a stage line that still disagrees. Commit on `l-w2`.
- **Check:** `packages/pipeline/src/compile/waves.test.ts` ("gives the main quest's last survive stage the waves left over"), `packages/verify/src/waves-study.test.ts` ("corrects 'Survive 9 waves' on a stage of 1").
- **Round C:**

### #109: Wave rewards also lie in chests by the start: every weapon in the first ten seconds
- **Seen in:** pumpkin-watch, round A; severity minor; area pipeline
- **Symptom:** Straw Sentinel's Sickle Whirl, Crow Charm and Ember Husk ("You get it at wave 3 / 4 / 6") are also in three chests by the barn, 2 to 10 tiles from the start.
- **Root cause:** The model wrote both treasure beats and `wave_cleared` give_item rules for the same items; compile (`packages/pipeline/src/compile/compile.ts`) kept both, and the arena layout places treasure beats in the yard. Two sources were never a finding in verify.
- **Fix:** compile drops treasure beats of items a `wave_cleared` rule gives (regional games); verify warning `item.wave_and_chest` (`packages/verify/src/waves.ts`) for a wave reward that is also a treasure beat or in a chest. Commit on `l-w2`.
- **Check:** `packages/pipeline/src/compile/waves.test.ts` ("drops treasure beats of items a wave_cleared rule gives"), `packages/verify/src/waves-study.test.ts` ("item.wave_and_chest"), mutation case "a wave reward also in a treasure beat".
- **Round C:**

### #69: Nothing to defend in a defend-the-field game: nothing attacks the pumpkins, no way to lose
- **Seen in:** pumpkin-watch, round A; severity major; area pipeline
- **Symptom:** "Defend a pumpkin field through one long night": the three Lantern Pumpkins sit in the yard outside the arena, nothing attacks them, no stage asks to defend them, a death respawns and the game cannot be lost.
- **Root cause:** The model wrote the pumpkins as pylon objects and their fall as a scripted toast, but no objective used them; nothing in compile turns "guard the X" into a `defend` stage, and the arena layout (`packages/worldgen/src/top/arena.ts`) places objects as calm beats in the yard, away from the waves. Verify's `quest.defend_unthreatened` looks at defend stages only, and the checklist had no line for the defence.
- **Fix:** verify warning `quest.unguarded` (`packages/verify/src/waves.ts`): the goal, tagline, twist or loop says guard/defend/protect/keep safe, pylons exist, and no defend stage names one. No compile repair yet: the engine's defend stage restarts when its target falls (`defendFalls` in `packages/sim/src/logic/defend.ts`) rather than losing the game, counts seconds under attack rather than waves, names one object, wave enemies come for the player rather than the pylons, and the arena puts objects in the yard. What is missing is written up in the stream report (W2, phase 2). Commit on `l-w2`.
- **Check:** `packages/verify/src/waves-study.test.ts` ("quest.unguarded"), mutation case "a defend game with nothing to defend".
- **Round C:**

## verify

## sim

## worldgen

### #68: In a wave arena the boss is live from the start instead of after the last wave
- **Seen in:** pumpkin-watch, round A; severity major; area worldgen
- **Symptom:** In Straw Sentinel the Harvest Moon Stag ("comes in the last wave") stands in the arena from the start, is fought during waves 1 and 2, and dies before wave 3; waves 8 and 9 are never played.
- **Root cause:** `packages/worldgen/src/top/arena.ts` puts every fight beat (`waves`, `boss`) in the one arena room, and `top/beats.ts` spawns the boss live; wave enemies were dormant (`w<n>_` spawns woken by `logic/waves.ts`), the boss had no such hold. Nothing caught it: the bot wins either way, and no check compared when a boss can be met with the survive stages before the stage that names it.
- **Fix:** `top/arena.ts`: when a region with waves (and enemies to fill them) has its boss beat after its waves beat, the boss spawn is dormant. The sim wakes a dormant boss spawn when the area's last wave is cleared (`packages/sim/src/logic/waves.ts`, intro plays then), spawns it on later visits once the waves are done (`area.ts`), and a boss-phase injection of a held boss stands for the situation after the waves (`inject.ts`). Verify warning `quest.boss_before_waves` (`packages/verify/src/waves.ts`): a defeat stage after survive stages whose boss is in the fight from the start. Of the stored games only pumpkin-watch's world changes. Commit on `l-w2`.
- **Check:** `packages/worldgen/src/top/arena.test.ts` (the boss spawn is dormant on the pumpkin-watch bundle; live when the boss beat comes first or there are no waves); `packages/sim/src/logic/waves-boss.test.ts` (absent through the waves, present with its fight started after the last); `packages/verify/src/waves-study.test.ts` and the mutation case "a boss met before the waves the quest asks to survive".
- **Round C:**

## runtime

## assets

## web

## server
