# Stream E, wave 5 (2026-12-17): the two edits the confirming round could not make

Branch `claude/dazzling-turing-xmvez6-revise`. Both requests were replayed on the kept bundles with the stand-in models and the real verification, the cause was found there, and after the fix the same request on the same bundle publishes.

## #271 "Make the Hornet Queen a little easier." (Sting Operation, tough, simulation version 3)

**Cause.** Verification replays each main-quest stage from where it begins. For "Defeat the Hornet Queen" it does so against the boss as written, at full health, because the balance pass has not run yet, and it allowed the flat 150 seconds of any stage. The build had eased this boss to 0.4 of her health so the story could be finished. The edit weakened her attacks; the playthrough then reached her slightly differently, and the replay at full health ran a few seconds past 150 (it passes at 200). So the easier boss "could not reach the end". The seed, the time budget of the job, the window for a tough game and the Rose Bed Gate were not involved: the stored game verifies clean here, twice, with the same numbers the build wrote.

**Fix (`22095d9f`).**
- `packages/verify/src/dynamic/inject.ts`, `stageCap`: a stage that ends with a boss down gets the boss checks' own time on top of the flat cap.
- `packages/pipeline/src/revise/direct.ts`: an edit that asks for nothing harder starts its tuning from the published multipliers (verify's `keep`, built by stream G in wave 4 and not yet used by edits), so what the build eased stays eased while the edit is proved.

**Test.** `packages/pipeline/src/revise/easier.test.ts` on the stored bundle with the real verification: the weakened boss verifies with nothing blocking, tuned afresh and from the published numbers, and the request publishes with no number of hers above the published one. `packages/verify/src/dynamic/inject-cap.test.ts` holds the cap.

**Proof.** The same request on `docs/study/2026-12-17/data/hive-wardens/bundle.json`: before, "could not reach the end" in 21.6 s; after, published in 8.5 s: "The Hornet Queen is easier to beat.", the practised test player beat her on the first try, the confirming playthrough won.

**Can another easier-or-harder request hit the same wall?** Before the fix, yes, and not only on version 3 games: any edit or new build that moved a long boss fight by a few seconds could cross the 150 s cap, most likely on a tough game whose boss the build had eased, since the replay ignores that easing. A harder request re-tunes from scratch and met the same replay. After the fix the replay has 270 s for a boss stage, and an easier request no longer re-tunes what it did not ask about. What is still possible: a boss so long at full health that an invulnerable bot needs more than 270 s; none of the stored games is near that (see the replay gate below).

## #264 "Add a shopkeeper in the first village who sells a stronger claw." (Shellbound, version 3)

**Cause.** Two faults, found one after the other.
1. Shellbound misses one line of its own brief's checklist (a goal about delivering the lanterns to the altar). Every build of a section edit spent a model repair round on that goal, and the round changed a step of the main quest ("Use the Lantern Altar"). The edit was then refused, truthfully, for changing what was not asked. Flooded-mine has no such miss, which is why the same kind of edit worked there.
2. With that gone, one run in three still failed: the rewrite let Pip, the village's existing shopkeeper, sell the claw and say so, and the new lines of his own dialogue counted as a change to missions.

**Fix.**
- `75303c90`: while a revision is proved (`Sections.revision`, pipeline-internal), a checklist miss alone starts no model repair round (`stages/repair.ts`). The check of what was asked is now told who sells what, and a verdict about what is "shown" is no verdict, so a shopkeeper with goods is not answered "Not done: ... no sale is shown" (`revise/asked.ts`). The repair round logs which problems it was spent on.
- `05efcfb2`: a character whose record the edit changed inside its areas brings its own dialogue along (`revise/confine.ts`). An untouched character's talk is still outside.

**Test.** `packages/pipeline/src/revise/shopkeeper.test.ts` on the stored bundle with the real verification (it fails with a `repair_skeleton` call when the rule is switched off); `packages/pipeline/src/revise/confine.test.ts`.

**Proof.** The same request on `docs/study/2026-12-16/data/tide-knight/bundle-v3.json`: before, refused twice in two runs; after the first fix, one run published and one was refused for Pip's dialogue; after both, published twice in two runs (about 20 s, $0.10 to $0.16 each): "Added a character: Marn." "Added an item: the Sharp Claw." "Added a weapon: the Brassbound Claw." The new character sells the claw upgrade for sea glass; the main quest keeps every step.

One thing the replay showed that is not the edit's doing: the Swift Charm cannot be obtained in the published game either, and the build's text pass says so in a note.

## Contract

Nothing in `@gen/spec`. `Sections.revision` is pipeline-internal and is not stored. `identity.test.ts` passes with the recorded hashes.

## Replay gate

The stage cap is a change to a check, so the gate ran on every stored game.

`scripts/replay-gate.sh compare docs/feedback/replay/m4-b5c5338c.tsv` against this run: **48 unchanged, 0 fixed, 0 broken, 0 missing**, and 4 new lines, round D's bundles (`flooded-mine`, `hive-wardens`, `hotel-heron`, `last-ferry`), all PASS. The result is kept as `docs/feedback/replay/w5-05efcfb2.tsv`, with its note in the replay README. The run was made at `22095d9f`, the commit that changes the check; the two later commits touch only the edit path, which the gate does not run.

## What ran

- Typecheck: `@gen/spec`, `@gen/pipeline`, `@gen/verify`, `@gen/server`.
- `scripts/heavy.sh pnpm vitest run packages/pipeline/src/revise packages/pipeline/src/elements/identity.test.ts packages/pipeline/src/compile packages/pipeline/src/stages packages/server/src/revise.test.ts` and the four `packages/verify/src/dynamic/inject-*.test.ts`: 138 files, 997 passed, 8 skipped, 0 failed. After merging the integration head `e0d2d196`, the typechecks and the same suites with `packages/server/src/jobs` ran again on the merged tree: 139 files, 1013 passed, 8 skipped, 0 failed.
- Not run: the browser flows (no change to the site, the player or the server), any edit on the live site, a log request for the two edit jobs' build records (the local replays showed the causes).

## Money

Wave 5 cost about $1.05 on OpenAI stand-ins (nine local replays of the two requests). Stream total: about $13.82 of $16.
