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
