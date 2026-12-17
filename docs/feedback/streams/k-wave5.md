# Stream K, wave 5 (2026-12-17): the three open worlds that failed in round D

Asked by the lead at 01:20 UTC after the confirming round (`docs/study/2026-12-17/ROUND-D.md`). Build records were read from the lead's own log-request runs and kept in scratch only.

## a. #169 sky-shepherd: why four missions stood still

**Root cause.** The four shrine bells are objects of type `altar` whose item is the Shrine Chime, and each "ring the shrine" stage hands a chime over when it is done; a door opens for four chimes. In the engine an altar takes its item: it can be used only while the player holds one. So every shrine asked for the chime it was about to give, and nothing else in the game gave one. The bot stood at each bell for 60 s ("Use the Clover Shrine Bell: no progress"), the ladder cut one such story mission per full run, and the build ran out of runs. `dea54100` (rides) was a different fault of the same prompt in round B.

**Why nothing caught it.** The static solver lets an altar be used without asking for its item, so no stage was unreachable; the only static sign was `world.count_short` on the door, which the clean rung answered by removing the door.

**Fix (`204dbb91`).** `packages/pipeline/src/compile/open/altars.ts`, `settleGivingAltars`, in compile: an altar whose item nothing in the game hands out (a hand-over for using that same altar does not count) is what the model meant, a thing that gives. One a mission stage uses stays an altar and asks for nothing, and the stage hands the item over; one no stage names becomes a chest. A real altar (its item has a source, or a stage delivers to it) is left alone. Compile only: stored games are untouched. It stays an altar and is not made a switch: with the shrines as switches the static solver found no way through this game (a district's switches are read by its gates).

**Test.** `compile/open/altars.test.ts`: on the city reference game with such a shrine in a story mission, the bot cannot finish the mission as written and finishes it once settled.

**Proof on the record.** The record's authored sections through the whole ladder (`replay.ts --ladder`, no model, 300 s budget), world seed 1145516004:

| | full runs | steps | story missions cut | result |
|---|---|---|---|---|
| before | 9 (285 s) | clean, seed, open, cut_story, quiet, cut_story, cut_story, cut_story | 4 (the four shrine missions) | ok, a game without its shrines |
| after | 4 (158 s) | clean, sure, sure | 0 | ok; all 14 missions and the finale won on the first run already |

The first run still fails on two static errors of the game as written (`open.seal_leak` twice: Mistpine Isle is sealed from one side and open from the other) and the ladder opens that way; that costs two runs and no mission.

The round B record of the same prompt (other missions, no shrines), authored sections on world seed 1, which failed in wave 4 before and after its fix (about 200 s): now ok in 6 full runs (175 s), steps clean, seed, soften, simplify, sure.

## b. The ladder ran out of runs

The step asked for exists: the sure path (`surePath` in `stages/open-ladder.ts`) cuts every story mission the last run did not win, in one step, keeps the first mission, the chain and the finale, and plays that game on this world and one more. In round D it was never played: the loop took single steps until the clock (the deadline plus the ladder's grace) was spent, and the sure path only runs while time is left.

**Fix (`204dbb91`).** `sureReserve` in `stages/repair.ts`: the loop times its own full runs and stops taking single steps when fewer than two runs fit in the time left, so the next run is the sure path's. Test `stages/sure-reserve.test.ts` (the rule only). **Not proven:** a whole build under a short clock ending through the sure path; the replay of the sky record no longer needs it.

## c. #269: a race from a place to itself

**Root cause.** The ladder's last rung, `finaleHome`, moved every finale target in a far district to one place of the start district, both ends of each race included, so each race ran from the race office to itself and static verify refused the game (`open.stage_invalid`); nothing runs after that rung.

**Fix (`89a7eb9f`, `35343ff8`).** A guard after every rung, `settleSamePlace` in `stages/open-ladder.ts`, called from `finish`: a race whose start and finish are one place becomes a drive there with no clock, or is dropped when the player is already there (a mission's only stage stays a drive); the race words go through `raceWords`. Test in `open-ladder.test.ts`: the city finale with two races copied in; after the rung no same-place race, no `open.stage_invalid`, no `open.race_not_raced`.

## d. #268 lagoon-cup: the decision is roads

A boat world on water is not made provable in this wave. Compile puts a city world it cannot prove on water onto land and says so. Two causes, both in compile, stored games untouched:

1. **Boats on a land map.** Only an islands map lays water between districts, and the simulation lays race rings and measures a stage's clock along the roads. The bot left the boat for a car from the street and ran out of a clock measured for the boat. `compile/open/boats.ts` (`settleBoatRides`, `899fad4f`): in a city world that is not islands and has no crossing that needs a boat, the start ride and every ride a stage hands over become the game's fastest land vehicle (one is added when there is none), and a drive that asked for a boat takes any ride. Rewards stay boats and the boats stay in the harbours. The creator reads about four lines.
2. **A district with no way in.** The district of the finale's races was joined only to a dungeon; the generator builds one door per dungeon, in the first district that names it, so the other district's border was sealed ("the way from Sunbar Lagoon is blocked" with every gate open). `compile/open/behind.ts` (`settleDistrictsBehind`, `df6b8e08`): such a district gets a crossing to the district that holds the dungeon's door, with the same gate.

Tests, both failing on the old behaviour: `compile/open/boats.test.ts` (the city reference game with its fast vehicles turned into boats: the bot loses on time before, wins after) and `compile/open/behind.test.ts` (a district joined only to a dungeon is never reached before, reached after).

**Proof on the record** (authored sections through the whole ladder, no model): before, FAILED after 8 full runs, as on the live site; after, ok in 5 full runs (52 s), steps seed, simplify, simplify, settle, every district kept, no gate opened, all 10 story missions and the finale won. The finale keeps its first timed race; its second race, and one other mission's, became drives.

**Not done.** Boats raced on water (needs a simulation rule for clocks and rings on water, behind a later version). The finale's first line names the wrong place for its giver. In some ladder paths the change list says a race "was removed" where it became a drive.

## What was run

On the merged tree (this branch after merging the worker):

- Typecheck of pipeline: clean.
- `vitest run packages/pipeline/src/stages packages/pipeline/src/compile packages/pipeline/src/elements/identity.test.ts`: 634 passed, none failed; the identity hashes did not move. The whole pipeline suite on the worker's tree: 1785 passed.
- Ladder replays of both records on the merged tree: the sky game ok in 4 full runs with no mission cut; the lagoon game ok in 5 full runs.
- Not run, and why: the open-world acceptance run and the replay gate (nothing in the simulation, the generator, the bot or the checks changed: every change is in compile or inside the ladder, which stored specs do not pass through); a build with models; anything on the live site.

**Not proven anywhere:** that the same prompts build on the live site. A fresh build writes a different game each time; what is proven is last night's two games as written.

Spend: $0.

## Lead's review before the merge (17 Dec, 02:07 to 02:20 UTC)

Read in full: `altars.ts`, `boats.ts`, `behind.ts`, the diffs of `compile.ts`, `open-ladder.ts` and `repair.ts`. Merged by fast-forward at `3f1382b5`, then three adjustments on the integration branch:

1. **The creator is told about the land rides.** "The creator reads about four lines" above was not so: the four lines open with `open world:` and go to the build's log; the creator's list shows only lines that open with one of `CREATOR_LINES`. `BOAT_LINE` ("The story missions are driven on land: ...") is added there and emitted by `settleBoatRides`, with a test.
2. **The altar rule runs after the mission-item rule, and that rule no longer counts what an altar takes as a source.** Before, "collect the offering, then use the altar" with no source for the offering was stuck with or without the new rule (the old rule saw the altar's own item as a source and put nothing down); with the new rule first it would also have turned a real altar into a free one.
3. **More sources are seen:** what a character hands over in talk and what animals give keep an altar a real altar.

4. **A sentence is said once.** The boat game's list said "You now need 3 Brass Pennants, not 6, in "Pennant Hunt"." twice (two steps of one mission lost the same count); `creatorChanges` now returns each sentence once (`changes.test.ts`, which fails without the fix).

Checked on the adjusted tree (02:17 to 02:20 UTC): pipeline typecheck clean; `packages/pipeline/src/compile`, `src/stages` and the identity test, 103 files, 637 tests passed, identity hashes unmoved. The ladder replays of both records again, no model, 300 s budget:

| Record | Result | Full runs | Steps | Districts | What the creator's list says |
|---|---|---|---|---|---|
| sky-shepherd (world seed 1145516004) | ok, 138.8 s | 4 | clean, sure, sure | 6 of 6 | 5 lines; no mission cut; two deliveries became talks, two ways opened |
| lagoon-cup (world seed 1975160169) | ok, 45.0 s | 5 | seed, simplify, simplify, settle | 6 of 6 | 6 lines, the last: "The story missions are driven on land: this engine cannot yet race or time a boat between districts, so the missions use the Quay Scooter instead. The boats stay in the harbours." |

