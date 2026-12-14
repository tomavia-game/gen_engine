# Replay gate

Does a change to the simulation, the generator, the checks or the bots break a game that passed before?

`packages/pipeline/smoke-results` (and its `flesh-*` folders) hold the specs of games real models wrote in earlier rounds, failed builds included. `scripts/replay-gate.sh` verifies every one of them again with the code of the checkout it runs in, without a model call, and writes one line per game and seed: the file, the seed, `PASS` or `FAIL`, and the ids of the blocking issues.

```bash
scripts/replay-gate.sh run /path/outside/the/repo/after.tsv                    # about 15 minutes, runs under scripts/heavy.sh
scripts/replay-gate.sh compare docs/feedback/replay/main-before.tsv /path/outside/the/repo/after.tsv
```

`compare` exits 1 when a game that passed before now fails, or a game is missing. It also lists games that were fixed and failing games whose reasons changed.

## The baseline

`main-before.tsv` is `main` at `b9869a3`, the commit the feedback round started from (2026-12-14): of the 28 stored results **20 pass and 8 fail**, and the seven games the study's round A shipped from the live site (`docs/study/2026-12-14/bundles/`) all pass. The eight that already failed there:

| Game | Why it fails on main |
|---|---|
| fox courier (seed 1234) | Boss cannot be beaten by the bot even after balance cut its damage to 0.27; the run times out |
| lighthouse keeper's cat (seed 1234) | A lantern stage makes no progress; a flag door does not open |
| open-world crime city, `make_gta` (four stored runs), frontier bounty hunter | `open.ammo_split`: an ammo item no gun loads (a check added after those games were written) |
| neon courier (seed 24991) | One mission stuck, the finale out of time |
| frontier bounty hunter (seed 9153) | A mission out of time as well |

These are stored results of builds that the pipeline at the time either failed or would repair further; the gate does not ask that they pass. It asks that the 20 that pass keep passing.

The seven study games are different: they pass today although the study showed six of them can be finished without their main content (stages that pass the moment they begin, a talk that advances two stages, a finale that does not win). For them a `BROKEN` line is the expected result of the fixes: the check that now sees the fault. Each is listed under "Accepted changes" with the stage and the repair ladder's answer.

## Rules of use

- A stream that changes `packages/sim`, `packages/worldgen`, `packages/verify` or the balance pass runs the gate before it names a milestone and puts the `compare` output in its stream doc.
- A `BROKEN` line is allowed only when the game was wrong and the old code could not see it (for example, a mission that used to pass on history and is now really played). Each such line is listed below with the reason.
- The lead runs the gate on the integration branch before every push to `main`.
- When the study adds its own stored games (`docs/study/`), pass their folder as an extra argument to `run`; a new game shows as `NEW`.

## Accepted changes

None yet.

## Known unstable line

`make_gta.json seed 9153 #1` (the stored result in `flesh-b`) can land on either side of a latent bot fault: in the finale the bot hunts the tower guards and reports "no walkable path" while one enemy that is not part of the objective keeps the room it stands in sealed. It passes on `main` and on the integration branch and failed once on a stream's branch; stream C showed the same softlock at the round's opening commit when the finale is played on its own. Until stream K's fix (a scene test and the hunt goal clearing such a room) is merged, a `BROKEN` on this one line is re-run before it is judged.

## Runs

| When (UTC) | Code | Result |
|---|---|---|
| 2026-12-14 07:35 | `main` `b9869a3` | 20 pass, 8 fail (the baseline) |
| 2026-12-14 07:55 | integration `bc424e18` (controls and revise merged) | 28 unchanged, 0 broken |
| 2026-12-14 07:57 | `main` `b9869a3`, the seven study games | 7 pass (added to the baseline) |
| 2026-12-14 09:39 | integration `a79490b2` (every stream's first freeze hand-in) | 18 unchanged, 1 fixed, 13 broken, 4 failing games with changed reasons; each line has an owner in "The run on `a79490b2`" below |

## The run on `a79490b2`

The first run with every stream's freeze hand-in merged (seven minutes). Each line that is not "unchanged" has an owner. Where two merges could have caused a line, the file was verified again at each merge commit (`scripts/replay.ts <file>` in a checkout of that commit), so the owner below is measured, not guessed.

| Line | Result | Cause, and how it was found | Owner |
|---|---|---|---|
| fox courier, seed 1234 | FIXED (was a timeout and a failed balance) | The boss can now be beaten after the regional fixes | L |
| eight stored open worlds (`open.finale_open`, `open.key_opens_nothing`), `ringside-couriers` (`open.win_not_finale`, `open.finale_open`), `sky-shepherd` (`open.win_not_finale`, `playtest.open_finale_no_win`); two already failing games gain the same codes | BROKEN or CHANGED | The finale rules: on these stored specs the last fight can be had before the story reaches it, a key opens nothing, or finishing the finale does not win. The old code could not see it. The ladder's answer for each is in K's table (all end proved with every district kept) | K |
| `hotel-heron`, seed 110167165 | BROKEN, `choice.decides_nothing` | The new error for a deciding choice that decides nothing (issue #36): the fault the study found by playing | L |
| boss rush of the four seasons, seed 1234 | BROKEN, `inject.quest_stage` on "Defeat Verdance, Spring" | Passes at `dba94bf9`, at C's merge and at K's; fails from `6703e79c`, the merge of the regional stream. Either the quest-skip fix now sees a stage that was never really proved, or the stage check regressed: L answers which, with the ladder's result | L |
| `clockwork-mouse` (Tick Tock Climb), seed 1257617179 | BROKEN, `inject.boss_phase` on both phases, `inject.quest_stage` | Passes at `dba94bf9`; fails from `3bef31e5`, the merge of the mechanics stream: the boss cannot be beaten within 120 s even with the player invulnerable. A regression of the on-foot changes; it must pass again before the push to `main` | C |
| `flesh-f/make_gta`, seed 1234 | CHANGED: gains `playtest.open_mission_stuck` on the story mission "Burn Notice" | Every mission is won at `dba94bf9`; from `3bef31e5`, the merge of the mechanics stream, the bot cannot take the mission from its giver (no progress for 60 s at the giver's place). A regression; it must pass again before the push to `main` | C |

The rule the bisect followed is worth keeping: a line that breaks on the merged tree is first given to the stream whose merge commit it starts at, never to the stream whose area it "looks like".

