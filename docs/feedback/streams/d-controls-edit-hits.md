# Promise checks on the edited games of round B (2026-12-14, for the edit gate)

Made at the lead's request (20:22 UTC) with a one-off script: `mechanicPromiseHits(spec, shippedWorld(spec))` and the static report of `verify(spec, { staticOnly: true })` filtered to `text.promise_unkept`, `text.condition_unkept`, `text.stray_item`, `text.count_mismatch` and `text.wave_count`, over `docs/study/2026-12-14-b/data/<slug>/bundle.json` (version 1) and the five edited bundles. "in v1": the same kind, path and sentence is in version 1's findings. Code at 5cce22d0 plus the integration branch.

## What the table says

1. **Version 3's pumpkin promise is not flagged, certain or otherwise.** The `guard` detector looks only at pylons that no defend stage names (`undefended` in `packages/verify/src/mechanics.ts`), and it stops as soon as one pylon is defended. The edit added a side quest with a defend stage on `garden_pumpkin_1`, so the detector is silent. The promise is still false: a defended object that would fall is restored and the stage starts again (`defendFalls`, `packages/sim/src/logic/defend.ts`), no rule of the game does `lose`, and `lose.death` is `respawn`. So "If all the pumpkins are smashed, you lose" (intro), "Keep one alive or you lose" (sign), "If every pumpkin is smashed, the night is lost" (quest description) and the lose text's "The pumpkins were smashed" promise a rule the engine does not have. The detector's own example (this game's version 1 goal, "keep the pumpkins safe" with no defend stage) is a different case and still works.
2. **`text.count_mismatch` does not see "8 waves" against nine**: it covers items and foes of a stage's objective only. Wave counts are `text.wave_count` (`packages/verify/src/waves.ts`, not this stream's), and it does see both lines of version 2 (synopsis and intro line 2). It is a fix, not only a finding: `verify()` returns a corrected copy of the spec (`fixWaveText`) and reports the two lines as `info`, fixed. The edit path published the spec it was given, not the one verify returned, or did not run the static stage; either way the correction existed and was not used.
3. **Certain findings an edit would inherit from version 1: one.** Straw Sentinel's `items[0].desc` "Collect them to fill your level bar and pick an upgrade." (`effect`, certain). It is true: experience comes only from kills (`packages/sim/src/logic/progression.ts`), checked when I played the game. Tick Tock Climb and Fog and Rye carry none. No certain finding on the eight bundles is a false alarm. The findings that are not certain were not judged here and must not gate.
4. Version 2 of Straw Sentinel shows one extra `text.promise_unkept` row that is not a new promise: the static report quotes the synopsis after verify's own wave-count correction ("9 waves"), so the same `effect` finding appears under a new sentence. A gate that compares by sentence must compare findings on the same text (both from the corrected spec, or both from the stored one), and should key on kind and path, not on the sentence alone.
5. Tick Tock Climb versions 2 and 3 gain one finding that is not certain (`enemy`, "Mainspring Loft: ... dodge Brass Moths."): not judged.

## Added after the table was made

The missing case of point 1 is now a detector (`lostGameHits` in `packages/verify/src/mechanics.ts`, kind `guard`, always certain): a sentence that says the game is lost ("you lose", "the night is lost", "game over") and names a pylon or a defended object, in a game where no rule does `lose`. Place names are cut from the sentence first ("the Pumpkin Patch" is not a pumpkin); a question, a denial, an order to guard and "you lose a heart" are not read as the promise; with any `lose` rule in the game it says nothing. On version 3 it flags the intro's "If all the pumpkins are smashed, you lose." and the quest's "If every pumpkin is smashed, the night is lost."; it is quiet on the other seven bundles and the four fixtures (`mechanics-lost.test.ts`), and it adds no hit on the 131 specs of the hits file. It does not flag the sign's "Keep one alive or you lose." (the sentence names nothing) nor the lose text's "The pumpkins were smashed or the Stag beat you." (no losing words; with a defend stage the old detector is silent by design). The table below was made before this case existed.

Narrowed after the review of the tip (E's gate refuses on certain hits, so a true line must never be one): a thing whose defend stage belongs to a mission or has a fail condition is left alone (the mission can truly be lost there), and a sentence about a mission, job, stage or quest being lost or failed is not read as the game being lost. "The mission is lost" is no longer among the losing words. Tests: an open world's mission defend with "If the Depot falls, the mission is lost." and "..., you lose." (no hit); Straw Sentinel version 3 (still two certain hits).

## The table

### pumpkin-watch v1: "Straw Sentinel" (2 findings, 1 certain)

| code | kind | path | sentence or message | certain | in v1 | why |
|---|---|---|---|---|---|---|
| text.promise_unkept | effect | items[0].desc | Collect them to fill your level bar and pick an upgrade. | certain | - | says Harvest Seed gives experience, but experience comes only from defeating enemies |
| text.promise_unkept | effect | meta.synopsis | Survive 8 waves of crows, beetles and rats in the Pumpkin Patch, moving constantly and collecting Harvest Seeds to level up. | not certain | - | says Harvest Seed levels you up, but experience comes only from defeating enemies |

### pumpkin-watch v2: "Straw Sentinel" (5 findings, 1 certain)

| code | kind | path | sentence or message | certain | in v1 | why |
|---|---|---|---|---|---|---|
| text.promise_unkept | effect | items[0].desc | Collect them to fill your level bar and pick an upgrade. | certain | yes | says Harvest Seed gives experience, but experience comes only from defeating enemies |
| text.promise_unkept | effect | meta.synopsis | Survive 8 waves of crows, beetles and rats in the Pumpkin Patch, moving constantly and collecting Harvest Seeds to level up. | not certain | yes | says Harvest Seed levels you up, but experience comes only from defeating enemies |
| text.wave_count | - | meta.synopsis | Text said "8" about the waves, but the game has 9; corrected to 9. | n/a (info, corrected by verify in its returned spec) | NEW | |
| text.wave_count | - | text.intro[1] | Text said "8" about the waves, but the game has 9; corrected to 9. | n/a (info, corrected by verify in its returned spec) | NEW | |
| text.promise_unkept | - | meta.synopsis | "Survive 9 waves of crows, beetles and rats in the Pumpkin Patch, moving constantly and collecting Harvest Seeds to level" says Harvest Seed levels you up, but experience comes only from defeating enemies. | n/a (warn) | NEW | |

### pumpkin-watch v3: "Straw Sentinel" (2 findings, 1 certain)

| code | kind | path | sentence or message | certain | in v1 | why |
|---|---|---|---|---|---|---|
| text.promise_unkept | effect | items[0].desc | Collect them to fill your level bar and pick an upgrade. | certain | yes | says Harvest Seed gives experience, but experience comes only from defeating enemies |
| text.promise_unkept | effect | meta.synopsis | Survive 9 waves of crows, beetles and rats in the Pumpkin Patch, moving constantly and collecting Harvest Seeds to level up. | not certain | NEW | says Harvest Seed levels you up, but experience comes only from defeating enemies |

### clockwork-mouse v1: "Tick Tock Climb" (1 findings, 0 certain)

| code | kind | path | sentence or message | certain | in v1 | why |
|---|---|---|---|---|---|---|
| text.promise_unkept | enemy | regions[2].intro | Pendulum Shaft: Brass Moths and Gear Mites guard the climb. | not certain | - | names Gear Mite, but no Gear Mite appears anywhere in the game |

### clockwork-mouse v2: "Tick Tock Climb" (2 findings, 0 certain)

| code | kind | path | sentence or message | certain | in v1 | why |
|---|---|---|---|---|---|---|
| text.promise_unkept | enemy | regions[2].intro | Pendulum Shaft: Brass Moths and Gear Mites guard the climb. | not certain | yes | names Gear Mite, but no Gear Mite appears in Pendulum Shaft |
| text.promise_unkept | enemy | regions[5].intro | Mainspring Loft: climb the moving gears and dodge Brass Moths. | not certain | NEW | names Brass Moth, but no Brass Moth appears in Mainspring Loft |

### clockwork-mouse v3: "Tick Tock Climb" (2 findings, 0 certain)

| code | kind | path | sentence or message | certain | in v1 | why |
|---|---|---|---|---|---|---|
| text.promise_unkept | enemy | regions[2].intro | Pendulum Shaft: Brass Moths and Gear Mites guard the climb. | not certain | yes | names Gear Mite, but no Gear Mite appears in Pendulum Shaft |
| text.promise_unkept | enemy | regions[5].intro | Mainspring Loft: climb the moving gears and dodge Brass Moths. | not certain | NEW | names Brass Moth, but no Brass Moth appears in Mainspring Loft |

### cannery-row v1: "Fog and Rye" (0 findings, 0 certain)


### cannery-row v2: "Fog and Rye" (0 findings, 0 certain)

