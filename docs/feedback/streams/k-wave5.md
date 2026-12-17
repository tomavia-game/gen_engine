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

## c, d. #269 and #268

(worker rows, below)

## What was run

(filled at hand-in)
