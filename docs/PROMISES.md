# Promises

What a request asks for and how the engine keeps it, or says that it did not. The checklist, its repairs and the ladder are in [PIPELINE.md](PIPELINE.md#compile-and-repair); each fault behind a rule here has its entry in [study/ROOT-CAUSES.md](study/ROOT-CAUSES.md).

## What a request can ask for

Code reads these from the prompt's words, then from the creator's note. Each one sets a field on `Axes`, adds a checklist line and is told to the brief. Without the field no prompt, schema or compiled spec changes.

| Request | Read by | Kept by | When it is not kept |
|---|---|---|---|
| Teach true facts, one in each place (regional) | `teachRequest` (`packages/pipeline/src/stages/teach.ts`) | `placeFacts`: one hint per region, tied to no quest, person or puzzle, so nothing can cut it with something else | The note names the places without one. The creator is always told that nobody checked the truth |
| Cook, bake, forge or craft one thing (regional) | `makeRequest` (`stages/making.ts`) | `settleMaking`: the ingredients go to a station, the last one gives the finished thing, and the next step hands it over | The sheet says before the build that it is made once, without customers, days or pay |
| Read logs, letters or diaries | `readRequest` (`stages/reading.ts`) | `placeReadings`: one text per copy, opened when it is found | The note says how many have nothing written in them. Open worlds do not write a missing text |
| See, photograph or spot animals (open worlds) | `askedAnimals` (`stages/animals.ts`) | `settleAnimals`: a creature and a district for each | The note names the animals the game lacks. A photograph is a photo spot, and the sheet says so |
| No fighting | the checklist | `peaceFix` | The job fails |
| Puzzles, push blocks, locks | the checklist | The ladder keeps one gate or puzzle of the kind (`puzzleRegions`, `lockPromised`) | The job fails rather than ship another game |

`stages/unsupported.ts` holds what the engine cannot make (a kind of game, a move). The design sheet says it before anything is spent, with the closest thing the engine has.

The word limits of a text style do not cut taught facts or readable texts (`textKinds` in `@gen/verify`): they are what was asked for, and have their own length rule.

A `manual` checklist line is one no check covers. It never fails a job, and the creator reads all of them in one line at the end of `Job.changes`.

## A choice must end something

- A conversation about a boss's fate opens when that boss falls (`compile/bosschoice.ts`).
- A choice that waited for the win becomes the last step before it (`compile/winchoice.ts`).
- Every option ends the game with its own text. When code can tell which option is wrong, that one loses (`compile/deciding.ts`, `compile/fates.ts`).
- A stored game gets the same mends by `broughtForward`, only for a finding in its own report, and the bots play the result first.

## One source, one count

- A step's pay has one source, and a delivery takes what one hand-out gave (`compile/gifts.ts`).
- The world holds one copy of each key item, and a number in a line is the number the game asks for (`text/final.ts`).
- `countWorld` in `@gen/verify` counts what a player can hold in play order. In an open world it accepts missions as their givers can be met. When it calls a game impossible that the bot has just finished, the count is wrong until proven otherwise.
- Nothing a story stage, the finale or a promise needs is removed for an issue: its gate or its item goes instead (`stages/needed.ts`).

## A fault that is ours

When the test player or the simulation crashes, that is no verdict on the game (`stages/engine-fault.ts`). The game is tried once on another world seed; a second crash stops the build, `Job.failure.kind` is `engine`, and the creator reads that the fault is ours. The worker's log has a line with `engine fault` for each.
