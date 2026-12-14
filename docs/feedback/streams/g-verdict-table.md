# Stream G: how often the human stage's verdict is each kind (stored regional games)

Measured on `g-table` at d71727e0 with `packages/verify/scripts/verdict-table.ts --stride=8` (run through `scripts/heavy.sh`, games one at a time, 31.9 minutes of verify time, 2026-12-14 21:13 to 21:45 UTC).

**Games: all 76 of 76.** The candidates are every smoke result (all folders, including flesh-*), the study bundles, verify's dynamic fixtures and the two regional spec fixtures; open worlds (`spec.open`) are skipped, specs that fail to parse are skipped, and identical specs (ignoring `meta.difficulty`) are measured once. Some smoke results in `open-*` folders hold regional specs (the pipeline fell back), so they are counted. Each game was verified at relaxed, standard and tough (228 verifies). No run crashed.

Kinds per boss: "ok (steered)" means at least one of the boss's multipliers in `report.balance` moved from 1. "Game verdicts" is `report.human.verdict`; "verify-failed" is a verify whose report has no human section because an earlier stage failed (the error codes were not recorded in this run; the script records them from now on as `errors`).

## Summary

| Difficulty | Games | Bosses | ok (not steered) | ok (steered) | trivial | unproven | hard | Game verdicts | Errors |
|---|---|---|---|---|---|---|---|---|---|
| relaxed | 76 | 69 | 25 | 41 | 0 | 0 | 3 | ok 43, verify-failed 13, unproven 17, hard 3 | human.boss_floor_hard 3 |
| standard | 76 | 70 | 23 | 45 | 0 | 1 | 1 | ok 57, verify-failed 12, unproven 6, hard 1 | human.boss_floor_hard 1 |
| tough | 76 | 61 | 13 | 43 | 3 | 1 | 1 | ok 48, verify-failed 20, unproven 4, trivial 3, hard 1 | human.boss_floor_hard 1 |

Unproven at game level without an unproven boss: 25 of the 27 unproven game verdicts (17 at relaxed, 6 at standard, 4 at tough overall) come from parts of the stage other than a boss fight (playthrough, regions or the confirm run cut by the clock); the issue text of those was not captured.

## Unproven bosses

Both are the same boss and game; the search was cut by the purse (the fighting-time budget, after its one extension) at health x0.8, damage x1, while at relaxed the same boss was searched down to the floors and proven hard.

| Game | Difficulty | Boss | Won share | Usual try | Judged seeds | Multipliers | Cut by | Issue |
|---|---|---|---|---|---|---|---|---|
| packages/pipeline/smoke-results/reliability-b/a_twin_stick_shooter_where_a_tiny_robot_defends.json | standard | queen_munchmaw | 0% | 5 | 3 | minions x0.32, hp x0.8 | purse | human.unproven: queen_munchmaw was not proven too hard for the average profile: at health x0.8 and damage x1 (its summons and arena enemies x0.32) it won 0% of 3 seeds within 4 tries (usual winning try 5; the target is try 1 to 3), but the budget of simulated fighting time (1200 s for this boss, extended once by 3600 s) ended the search; easier numbers (down to health x0.15, damage x0.1) were not tried. |
| packages/pipeline/smoke-results/reliability-b/a_twin_stick_shooter_where_a_tiny_robot_defends.json | tough | queen_munchmaw | 0% | 7 | 3 | minions x0.4, hp x0.8 | purse | human.unproven: queen_munchmaw was not proven too hard for the practised profile: at health x0.8 and damage x1 (its summons and arena enemies x0.4) it won 0% of 3 seeds within 6 tries (usual winning try 7; the target is try 1 to 5), but the budget of simulated fighting time (1200 s for this boss, extended once by 3600 s) ended the search; easier numbers (down to health x0.15, damage x0.1) were not tried. |

## Hard and trivial bosses

| Game | Difficulty | Boss | Verdict | Won share | Usual try | Multipliers |
|---|---|---|---|---|---|---|
| packages/verify/src/dynamic/human/fixtures/unbeatable.json | relaxed | rime_warden | hard | 0% | 4 | minions x0.25, hp x0.15, damage x0.1 |
| packages/verify/src/dynamic/human/fixtures/unbeatable.json | standard | rime_warden | hard | 0% | 5 | hp x0.15, damage x0.1 |
| packages/verify/src/dynamic/human/fixtures/unbeatable.json | tough | rime_warden | hard | 0% | 7 | hp x0.15, damage x0.1 |
| smoke-results/reliability-b/a_twin_stick_shooter_where_a_tiny_robot_defends.json | relaxed | queen_munchmaw | hard | 0% | 4 | minions x0.25, hp x0.15, damage x0.1 |
| smoke-results/reliability-c/a_twin_stick_shooter_where_a_tiny_robot_defends.json | relaxed | queen_munch | hard | 100% | 2 | minions x0.25, hp x0.15, damage x0.1 |
| smoke-results/text-after/a_story_adventure_about_a_fox_courier_delivering.json | tough | the_postwarden | trivial | 100% | 1 | damage x1.3 |
| smoke-results/reliability-c/a_rowing_adventure_across_foggy_islands_to_reach.json | tough | clawback | trivial | 67% | 1 | damage x0.97 |
| docs/study/2026-12-14/bundles/pumpkin-watch.json | tough | harvest_moon_stag | trivial | 100% | 1 | damage x3.25 |

## Odd things

- `reliability-c` twin-stick `queen_munch` at relaxed is "hard" at the floors although every seed won (usual try 2): at relaxed the target is presumably try 1, so a boss every seed beats on the second try is called hard. Worth a look by whoever owns the judge.
- `reliability-b` twin-stick `queen_munchmaw`: proven hard at relaxed (searched to the floors) but unproven at standard and tough because the purse ended the search at health x0.8, so the harder profiles never reached the floors the easier one did.
- 45 of 228 verifies ended without a human report (verify-failed); 13 games fail at every difficulty and several only at tough (see the Odd rows list in the raw output). The script did not record their error codes in this run.
- The non-planning fighter column (`plainFight`, plain wins out of 3) the lead asked for as optional was not added: the run waited 15 minutes for a test slot in the machine gate and the table came first.

Raw output (one JSON line per game and difficulty) was kept in the session scratchpad, not committed; rerun with the command above, or `--summarize <file>` to rebuild the tables from saved lines.
