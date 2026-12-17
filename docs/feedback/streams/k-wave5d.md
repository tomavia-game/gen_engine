# Stream K, wave 5d (2026-12-17): #290, a whole game lost to "Find 2 hidden places"

Asked by the lead at 05:42 UTC. The job's build record was read through one log request (reset to `skip: true` the commit after) and kept in scratch only; it is deleted. No model call, nothing published, no `@gen/spec` change.

## 1. Cause, from the build record

The live ladder made eight full runs (seed, clean, stage, cut_story, simplify, sure, sure) and stopped with "Gloves for the Climb" and "Up the Windy Cliffs" stuck in the Blossom Isles on the last seed.

1. **The spec.** The model gated the only way into the Blossom Isles behind the late mission "Ring the Calming Bell", while four earlier missions are given or played inside the district. The static check reported it. A model repair round answered by adding `teleport` actions that carry the player in ("A Letter for Wren", stage 2) and home again.
2. **The solver accepts, the world contradicts.** The static search takes a teleport as a way into a district, so every place was "reachable". In the built world the way in is still a wall until the late mission ends. The player, carried in, is locked in the district.
3. **The step that showed it.** "Find 2 hidden places" (`discover secret`, twice): one stash lies inside the district; the guide then pointed at one in Cloudcrag, behind the wall: "no walkable path". A person could not do it either. It is not the bot and not the generator.
4. **Nothing left to try.** A `discover` step that cannot be proved had one simpler form (half the count); at one it had none, and the mission is on the story chain with a route fault, which the ladder does not cut. The sure path's second world lost the same two missions, and the ladder stopped with time left.
5. **The sentence.** The creator read the objective's raw ref ("secret") as the place.

The route change of wave 5c is not involved: the replay is the same on the build before it.

A second fault showed only in the local replay (no model, so no teleports): the last resort that moves the final fight's entrance home sealed the fight's hall behind "Ring the Calming Bell", whose own last step, "Tell Thrum your choice", is spoken inside that hall. The seal rule read a mission's places from its objectives' refs, and a choice's ref is a flag.

## 2. What changed

| Where | Change |
|---|---|
| `packages/verify/src/open/sealed-teleport.ts` (worker) | New static error `open.teleport_into_seal`: a teleport of mission Q into a district whose way in is gated by a mission Q does not come after. Quest gates only (other gates may be open by then). |
| `packages/pipeline/src/compile/open/sealed-teleport.ts` (worker) | The mend, at compile and as a settle fix in the repair (`sealedTeleportFix`): the way opens the moment the earliest such mission carries the player across (a flag set just before the teleport, the gate reads it); a teleport in a mission's rewards makes the gate that mission. I had asked for a quest gate on Q in both cases; the worker showed that leaves the player locked in until Q ends, and its form is kept. |
| `packages/verify/src/open/finale.ts` | `placesOf` counts the place of a choice's speaker (everyone whose dialogue sets the flag, when they all stand in one region), so the finale's place is "used before the end" and is not sealed behind that mission. Compile passes the dialogues to `sealFinale`. |
| `packages/pipeline/src/stages/open-ladder.ts` | `simplify` for `discover` and `tame`: the count halves; a `discover` at one, alone in its mission, becomes a talk with the giver; with other steps it is dropped (as before). The change list says which. `goalWords` names a target in the game's words for the creator's sentence ("a hidden stash", an item's or place's name, "a tower"), never a ref. |
| `packages/pipeline/src/stages/repair.ts` | After the last rungs (sure path, plain finale, finale home), while the verdict fails and time is left, the missions the last run lost get their own step, at most three times; a step is kept unless it leaves more missions unproven. |
| `packages/pipeline/src/stored-lines.ts` (worker) | A way whose lock changed reads "The way into X has changed", not "is locked now". |

## 3. Proof

- **The record's own failing game** (its final spec, the seed that failed live), with only the teleport mend applied: all seven story missions and the finale won in one chained playtest (`open-playtest.ts ... all --chain`). Before the mend, "Gloves for the Climb" is the softlock of the record.
- **The record replayed through the ladder locally** (its sections, no model): `simplified`, five full runs (seed, cut_story, home, home), 5 of 5 regions kept, ok. Before the seal change it failed on "Ring the Calming Bell" with no rung left.
- Tests: `stages/discover-step.test.ts` (3, with every discover ref kind), `compile/open/sealed-teleport.test.ts` (7), two cases in `verify/src/open/mutations.test.ts`.
- Gates: see section 5.

## 4. Not proven, and left

- The live path cannot be replayed without the model round that added the teleports, so "this job would now pass" rests on the two proofs above, not on a rerun. No game was generated.
- The worker's probe on the city reference game: a teleport that fires while the player is inside a building's interior left the bot walking in and out of that interior until the time cap, whatever the gate. It did not happen in the record's game (the teleport fired outdoors). It is a separate fault of teleports from interiors (sim or bot), not looked into here; it deserves its own issue.
- The new last step did not fire in the local replay (the seal fix passed first), so it is covered by reading and by the stage tests, not by a replay that needed it.
- No stored game has a teleport (65 open worlds scanned), so the new error and mend move no stored game.

## 5. Gates (on the tree before the last integration merge)

- Typecheck of `@gen/verify` and `@gen/pipeline`: clean.
- vitest, verify `open` and `dynamic/open`, pipeline `stages`, `compile`, identity, `rebalance`, `revise`, `republish`: 1485 passed, 0 failed, 12 skipped. The identity hashes did not move.
- Open-world acceptance: 2 of 2 at the stored version, 2 of 2 with `GEN_ACCEPT_SIM=3`.
- Replay gate against `docs/feedback/replay/m5-be9f3819.tsv`: 52 unchanged, 0 fixed, 0 broken, 0 missing.
