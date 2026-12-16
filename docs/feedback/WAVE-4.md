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

Filled in at the merge.
