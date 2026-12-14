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

### #33: Finishing the finale does not win: Woolwind then asks for a boss fight
- **Seen in:** sky-shepherd, round A; severity blocker; area pipeline (with verify)
- **Symptom:** the last mission ended, the game went on, and the guide asked for a boss fight the mission never mentioned; the bot lost it. A "no fighting" game could not be won without fighting.
- **Root cause:** `compileWith` in `packages/pipeline/src/compile/compile.ts` ("win and lose") pointed an open world's win at its finale only when the model had written kind `quest`; a model-written `boss` (or `flag`) win was kept even though the finale never fought that boss. Nothing stopped it because no static check tied `spec.win` to the finale, and `playMission` (`packages/verify/src/dynamic/open/playtest.ts`) counted "finale quest done" as the mission passing without ever reading `state.mode`.
- **Fix:** `ce3952a`. Compile: an open world is won by finishing its finale; a boss win is kept only when defeating that boss is the finale's last stage; a game with combat `none` gets no boss stage added. Verify: `open.win_not_finale` (error). Playtest: a finale passes only when the game is won after it. Repair: `winFix` before any model round.
- **Check:** `packages/verify/src/dynamic/open/win.test.ts` ("a win the finale does not bring about": outcome was `done` before); `packages/verify/src/open/mutations.test.ts` (three `win:` cases, code `open.win_not_finale`); `packages/pipeline/src/compile/open.test.ts` ("an open world's win is its finale whatever kind was written"); `packages/pipeline/src/stages/open-ladder.test.ts` ("the win follows the finale"). On the shipped bundle: `staticCheck` now reports `open.win_not_finale`, and `winFix` turns the win into the finale quest.
- **Round C:**

### #41: Promised seals are not built: the final area is open from the start, keys and bells open nothing
- **Seen in:** ringside-couriers (and the idle keys of sky-shepherd and cannery-row), round A; severity major; area pipeline (with verify)
- **Symptom:** the Governor's Spire stood open from the first minute, the Spire Keycard opened nothing, and a fresh game was won in 130 s without a mission (the win was a flag a lever in the Spire set).
- **Root cause:** nothing in compile seals a special region. `sealPromised` (`packages/pipeline/src/compile/open/seals.ts`) only seals open districts, and only when a mission's description says it opens one; the model gave the Spire a keycard and an `spire_open` flag and no gate on the connection, and compile kept that. Verify reported `item.key_unused` and `flag.unused` as warnings, which never block, and no check asked whether the place the story ends in can be entered before the story. The win, a flag set outside the finale, made the open door fatal (see #33).
- **Fix:** `74efd52` (and `ce3952a` for the win). `finaleSeal` in `packages/verify/src/open/finale.ts` decides which gate belongs on the way into the special region the finale ends in (the idle key a story mission hands out or has the player craft, else the idle flag a story mission sets for the place, else the mission before the finale) and when the place is open on purpose (another mission needs it). Verify: `open.finale_open` and `open.key_opens_nothing` (errors). Compile: `sealFinale` applies it; a key that still opens nothing becomes a plain story item. Repair: `gateFix` before any model round.
- **Check:** `packages/verify/src/open/mutations.test.ts` ("the finale's region with its gate gone", city and survival; "a key no gate names"); `packages/pipeline/src/stages/open-ladder.test.ts` ("gates that gate", three cases). On the shipped bundle: `open.finale_open` is reported and `gateFix` shuts the way from Neon Mile into the Governor's Spire behind `spire_keycard`; the solver still finds the win.
- **Round C:**

### #49: Games ship with verify errors: failed checklist lines are relabelled warnings
- **Seen in:** sky-shepherd (sky-shepherd-03), clockwork-mouse (clockwork-mouse-05), hotel-heron (hotel-heron-07), round A; severity major; area pipeline (with verify).
- **Symptom:** `verify()` on three shipped games reports `checklist.fail` errors (no fighting; four places and a vertical climb; light for the dark cellar) while the job said "done", and the creator read "Cut to make the game playable: No fighting: Juniper carries only the Shepherd's Crook and never attacks." or "Cut to make the game playable: The climb has 4 stages, ending at the Clock Face.".
- **Root cause:** the study's guess is confirmed, with one addition. `blocking()` in `packages/pipeline/src/stages/fixes.ts` excludes `checklist.fail`, every repair loop in `stages/repair.ts` skips it, and `finishResult` rewrote the remaining ones to `warn`; `creatorChanges` (`stages/changes.ts`) put the checklist line after "Cut to make the game playable:", a double negative that names the promise, not what the game has. The addition: for the no-fighting line the repair itself broke the promise. The skeleton wrote a boss win and a defeat stage for a `combat: none` game (compile also adds "defeat the final boss" to a regional main quest), static verify reported `player.cannot_damage`, and `staticCodeFix` in `repair.ts` answered it with `weaponFix` (`fixes.ts`), turning the "no attack" weapon into a swing. The checklist check could not see it either: `uses_weapon_kind none` in `packages/verify/src/checklist.ts` passed whenever any weapon of kind none was held. The same path armed six stored smoke results of peaceful prompts (paper boat, paper bird, mole: `no_attack` became `melee_swing`). For hotel-heron the lantern's only source, a quest, was cut by static degradation (`degrade`), and only ladder steps re-home promised abilities (`keepPromised` in `stages/tidy.ts`); this part is inferred, since the written game was not stored.
- **Fix:** `90647ec` and `96b6384`. A checklist miss stays an error in the shipped report (`report.ok` follows the verdict, which still does not block on non-core misses). One table, `PROMISE_RULES` in `stages/promises.ts`, says per check kind what repairs it, what breaks it and whether a miss fails the job; only "no fighting" is core. `weaponFix` never arms a game that promised no fighting; `peaceFix` takes the fights out in the static phase and is re-applied after model rounds; the sheet's `combat: none` becomes the checklist line in the first build (`withSheetPromises`). A broken core promise at the end fails the job with "You asked for no fighting, and we could not make this game work without a fight. ...". Every other unmet line ships with one plain sentence at the top of `Job.changes`: "You asked for "X"; the game has Y, because Z." An ability lost to a static cut is put back in a chest (`keepAbilities`). A ladder step that breaks a line the game kept is logged in the ladder's fixes.
- **Check:** fail on the old code: `packages/verify/src/peace.test.ts` "a weapon of kind none does not keep it while the game still has fights"; `packages/pipeline/src/stages/promises.test.ts` "weaponFix never arms a game that promised no fighting", "regional ladder: the game ships without a fight, and the creator is told plainly", "open-world ladder: Woolwind as written ships peaceful, won by its finale" (the shipped Woolwind spec with the crook back to kind none, as the study's trace has the written game), "a rung that breaks a promise the game kept is recorded, and the creator is told what the game has instead" (the study's reconstruction of the four-room climb), "names what the game has instead, never a double negative" (clockwork-mouse reconstruction against the shipped spec); `packages/pipeline/src/stages/tidy.test.ts` updated to the new wording. Not reproduced end to end: the lantern's loss through static degradation ("the Storm Lantern comes back when a cut took its only source" is a unit test).
- **Round C:** (to be replayed; round B re-makes all three prompts)

## verify

## sim

### #90: "Drive to" for a goat you ride: mounts are worded as cars
- **Seen in:** sky-shepherd, round A; severity minor; area sim (with pipeline)
- **Symptom:** Woolwind tells the player to "Drive to the Long Rope Bridge" on a ridden sky-goat.
- **Root cause:** every engine-written line about vehicles had car words written into it, with two unrelated special cases for mounts; in Woolwind the drive stages came from the ladder turning escorts into drives, and the pipeline's `openStepPhrase` then wrote "Drive to". Not caught because the tests used only the city fixture and no text check ties the verb to the vehicle kind.
- **Fix:** one table `VEHICLE_WORDS` (`packages/spec/src/vehicle-words.ts`: drive, ride, sail; get in or on) used by the sim's guide and mission lines and the pipeline's text pass. Commit 4cbfe7e (stream C, branch `claude/dazzling-turing-xmvez6-mechanics`). Still open: compile's default stage text says "Drive to" when a model leaves a stage line empty, and model-written dialogue is not checked for the verb.
- **Check:** `packages/sim/src/guide/ride.test.ts` (9 cases) and `packages/pipeline/src/text/open-text.test.ts`.
- **Round C:** (to be replayed)

### #91: Riding a mount over a building's doorway takes the rider inside on foot
- **Seen in:** sky-shepherd, round A; severity minor; area sim
- **Symptom:** the Wind Road Race starts on a mill's doorstep; riding over the doorway puts the player inside on foot and the mount is left behind.
- **Root cause:** `checkExits` took any exit the player's centre touched, and a driver's centre is the vehicle's, so every vehicle kind entered buildings and left the vehicle behind (cars too). Not caught because no test drove over a door, and activities such as races are not part of the build's proof.
- **Fix:** a riding or driving player does not take an exit; a hint and the guide line say to get off first. Commit 021dda8 (stream C).
- **Check:** `packages/sim/src/open/vehicles/doorway.test.ts` (8 cases, including a race started mounted on a doorstep).
- **Round C:** (to be replayed)

## worldgen

## runtime

## assets

## web

## server
