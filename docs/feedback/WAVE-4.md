# Wave 4: the open blockers and majors after Milestone 3

Written by the lead on 16 December 2026, 10:55 UTC. Milestone 3 went live at 09:22 UTC (`MILESTONE-3.md`). The tracker, reconciled the same morning (`docs/study/TRACKER.md`), showed what the round had not fixed: 8 blockers and 41 majors open, of which 2 blockers and 17 majors had no fix recorded at all. The owner then wrote: "You can continue I still have 50% weekly usage left allocated for you and yes close issues". The 50 issues whose fix was live were closed, and this wave started.

## Plan

| When (UTC) | Step |
|---|---|
| 10:55 | Streams K, L, E, G, I, D, F and A woken with a list each; B and C asked once whether they resume on the owner's quoted words |
| 17:30 | Hand-ins: a sha, a table `docs/feedback/streams/<x>-wave4.md` with one row per issue (fixed before, fixed now, not fixed), what was run |
| after | The lead reads each diff, merges, sets `SIM_VERSION` if a stream put a rule behind version 3, runs the gates (typechecks, tests, the replay gate against `replay/m3-bf088dee.tsv`, the published replay and reverify, the acceptance run, CI) and releases Milestone 4 in the fixed order |
| 17 Dec, 00:12 | The confirming round on the live site (`scripts/study/rounds/d/`), on the build of Milestone 4 if it is out, else moved |
| after | The study stream plays the round's games in full, writes one document per game and files what it finds; the tracker is reconciled again |

## Lists

| Stream | Issues, in order |
|---|---|
| K open worlds | #169 (blocker: the sky-islands world fails to build), #196, #40, #211, then what is owed on #43, #44, #212, #39, #45, #33, then #250 |
| L regional | #170 (blocker: the hotel mystery fails to build), #127, #69, #220 and #221 (the roguelite: a new chain of rooms each run, a choice after every room), #64, #70, then what is owed on #214, #36, #37 |
| E edits | #190, #191, #199, #200, then what is owed on #192, #256, the "beats changed" wording, #266 as far as the words allow; then a replay of the round's refused requests with numbers |
| G difficulty | #125, #51, #167, its minors; a table of what the human-like players measure at each difficulty |
| I art | #179, #176, #55 and #57 with a before and after count of wrong slots on round C's games, #146, #61 (from B), #177, its minors |
| D controls, HUD, text | #126, #194 (from B), #50, its minors |
| F gallery and messages | #171, #48, a check of the reference cards of the 15 published games |
| A evals | the gold relabel, the reference check's `all` arm, the boards checked against the owner's categories, a plain summary |
| C mechanics | asked: the three switched-off feel rules behind simulation version 3 for new games, with a replay of every stored bundle at 2 and at 3; its 11 minors |
| B visuals | asked: the blast and burnt-out look of a wrecked vehicle in all three cameras; the planning step for missing state visuals shown on round C's games; its minors |

## Rules of the wave

- A stream first checks whether an issue is already fixed on `main`: the tracker only knows what `ROOT-CAUSES.md` records.
- Every fix has a test on the stored game where the fault was seen, or on a fixture.
- `@gen/spec` stays additive. A rule that changes how a stored game plays holds the F2 rule or sits behind the game's simulation version (a named constant equal to 3; the lead sets `SIM_VERSION` at the merge). A generator change sits behind `GEN_VERSION`. A guide change is a play change.
- No stream makes games or edits on the live site or loads its pages: the address's daily allowances belong to the confirming round.
- At most three sub-agents per stream at a time; a partial list on time is better than a full one late.

## Results

One row per hand-in, in the order they were merged. Each stream's own table is `docs/feedback/streams/<x>-wave4.md`.

| Stream | Sha, merged (UTC) | What it brings | What the lead ran | Left |
|---|---|---|---|---|
| A evals | `e4cacd39`, 11:09 and 11:14 | Every judged or labelled column names its judge on the pages, with a test; two fixed jobs the evals workflow can run by name (`@job gold-second`, `@job refs-all`), not requested; the first labeller's relabel kept as a patch; the summary for the owner | evals and site typechecks; 24 files, 194 tests | The two paid measurements (about $4.20): the stream's permission check refused the push that starts them, the lead did not start them another way, and the owner has been asked |
| F gallery and messages | `3fa3e895`, 11:17 | #171: an unproven game always tells its creator so, with what to try. #48: every change line is shown, balance changes are told, a lost fail condition names its step, a step that changed kind is told as kept. Reference subjects taken from a game's own text leave out the words every game uses (a western and a harbour crime game had matched at 0.89; now 0.60, and the one right pair of the 15 published games is at 0.85). #185: whether the visual check ran is on the job and the creator's page | spec, server, pipeline and site typechecks; 63 files, 711 tests, the identity hashes unchanged | In #48: what compile converted before the ladder ran, and three kinds of loss that need a stored written game. Contract: `Job.visualCheck` (additive) |
| G difficulty | `571d6458`, 11:21 | #51: the mid bot's balance windows follow the game's difficulty (`BALANCE_WINDOW`; standard is the old window, tough keeps more edge, relaxed eases sooner). #100: the sheet's difficulty starts where the other answers point. #125 and #167 were fixed before and are now pinned by tests on the stored Straw Sentinel. A table: eight regional study games re-verified at relaxed, standard and tough, played by the same average test player; falls rise with the difficulty in 5 of 8 | spec, design, verify and pipeline typechecks; 38 files, 300 tests | #86 and #116 in part. Four re-targeted versions in the table did not pass verify (the boss rush at relaxed and standard, the roguelite and the library game at tough): the stream was asked to trace them by 15:00 UTC. Contract: `BALANCE_WINDOW` (additive) |
| C mechanics | `5f2f8c67`, 11:40; the lead's version change after it | Four feel rules now belong to a simulation version instead of a switch that was off: a land vehicle the player drives is never slower than 1.5 times the sprint (#131), the vehicle the step points at takes the Interact press over a person standing nearer (#162), a boss stays harmless through a phase change, and a given vehicle parks clear of doorways. The game's own travel verb is used in the step text (#90's owed part). `replay.ts --sim N` plays stored games by a chosen version. **The lead's part:** `SIM_VERSION` is 3, so every new game plays by the first three; doorway parking is held one version back (`SIM_DOOR_CLEAR = 4`) because a stored city game lost a stealth escort with it; a republish to the current version tells a game about the vehicle rules only when it has vehicles; the two identity spec hashes were re-recorded for the version number alone (with `meta.sim` removed both give the first values, and the requests did not move) | The stream: all typechecks, 1,749 spec and sim tests, 4,561 verify, pipeline and runtime tests, the acceptance run 2 of 2, and 20 stored study games replayed at versions 2 and 3 (11 pass at both, no game that passes at 2 fails at 3). The lead: spec, sim and pipeline typechecks; spec, sim, compile, rebalance, identity and republish tests; the whole pipeline suite at version 3 | Doorway parking (why the escort is lost with it); talk spacing in regional games (#139: a stored game failed with it, stays off); #158, #208 |
