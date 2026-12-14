# Milestone 2: what goes to `main`, how it is checked, how it is undone

Written by the lead session from 2026-12-14 20:00 UTC, while the streams were rebuilding their tips after the six-hour standstill (`FEEDBACK.md`, 19:40 UTC). It is filled in as tips arrive; a line that still says "expected" has not been merged or checked. The log of what happened and when is `docs/FEEDBACK.md`; the gates and the release rules are the same as in `MILESTONE-1.md` unless this page says otherwise.

## Timetable

| When (UTC) | What |
|---|---|
| 14 Dec 22:00 | Stream K's tip (the others build on it) |
| 14 Dec 23:00 | Every other tip, with K's merged where it builds on it |
| after that | Trial merge in order (K; then B, L, G, D; then C, E, F, H, I, A, J), gates on the merged tree, push to `main`, AWS deploy, then the site |
| after the deploy, past 00:00 | Round C: eight jobs from the lead's machine on this build |

A tip that is not finished and tested by its time waits for the milestone after round C. Nothing with an open blocker is merged to make a time.

## What ships (expected, by stream)

| Stream | What changes for a person or for a new game | State |
|---|---|---|
| K open worlds | The open ladder settles instead of undoing its own fix (the round B sky-islands game: failed after six full runs, now a game in two); a gather or collect stage with no source gets one or a simpler form; an open world that cannot be proved fails with a sentence in the game's own words (`open.unproven`); a boat no longer sails round every gate between islands; two checks that flagged sound games are tightened; a rung for each new check; "made simpler" lines say what was taken out; a stored open world with a condition a newer check finds can still be re-verified and edited | expected 22:00 |
| L regional | A mystery told by talking keeps its accusation (the round B hotel game: stopped, now a game with four places and the accusation); the solver no longer reports a softlock the simulation does not have; a cut that removes the last source of a needed item puts a chest back; item text and pattern cards no longer promise experience pickups the engine does not have | expected 23:00 |
| G difficulty | The human stage keeps to a clock and a budget that grows with the number of bosses; open worlds get the human pass by default and carry the playtest line; a revision keeps the balance of what it did not touch; the true list of fairness changes to stored side-view fights | expected 23:00; one blocker and five majors from the readers must be closed |
| C mechanics | A driven vehicle is faster than sprinting; room between the player and the person they talk to; every death says its cause; the person the guide names gets the Interact press; the starting gun is loaded | expected 23:00 |
| C and G together | A boss's body hurts only while one of its body attacks is striking | only if proven in the real player by 23:00 (`FEEDBACK.md`, 19:55) |
| D controls and HUD | The boss bar never covers the player in side view, and the top-centre column keeps a width on tall and narrow windows (326 px at 960x1080, where it was about 4); long titles and instruction lines wrap; open-world cards wait behind a call and stop overlapping, and a full queue drops the least important card; the text check takes its verbs from the vocabulary; a model's stage line stays only when it starts with a verb and names its target; checks for promises the mechanics do not keep report as warnings (the repair stays off) | hand-in 1 and 2 read, the HUD reader's major fixed and measured (20:15); tip expected 23:00 |
| E revisions | "Slower" changes speed, not strength; a boss nobody asked about keeps its numbers; an edit of a private draft is told as that; an edit that ends refused after paid work counts; a daily limit of edits per address. Added 20:00 to 20:21 from the eleven live edits (`FEEDBACK.md`): an open world takes additions again (the stored value is kept where an unedited rebuild differs); a request that only turns a dial is a direct edit in open worlds too; the refusal sentence is true and its suggestions are never a kind just refused; an edit whose new text promises a rule the game lacks is not published (the truth gate, with stream D's checks); a playtest that cannot finish the edited game is told as that | expected 23:00; E says by 22:00 what is in and what is not |
| F gallery and references | Every job's record and one worker log line say what the reference check read, compared and took; a failed library read is told as that and never as reuse; a republished game can be a reference (its subject comes from its own goal and synopsis); the republish check marks the version it checked; older cards are brought up to date in the background by the jobs that read the library | tip `d9dd2d36` merged into the integration branch at `a3b567b3` (20:34 UTC) after a second review (`reviews/m2-gallery-tip2.md`: the major and the upgrade's budget, timing and write race are fixed; no blocker); four small items come back as one more commit (the attribute name in the conditional write, the load's promise, the pick a proven asset stands behind, two lines of the doc) |
| H play tracking | Per-mission rows (failed, abandoned, stuck), reading time per stage; one sender cannot invent sessions for a game; a game's file changes only when at least three new people have played since it was last written; a run reads a bounded number of rows | expected 23:00 |
| I art | The live asset job resolves the same refined needs the audits measured (a revolver is a revolver); a library file never changes in place (lock file and test), and the one picture that was replaced in Milestone 1 is cut correctly in every stored game; a game aboard a station draws station decks; new pictures for the kinds round B lacked | tip `e1750ada` merged into the integration branch at `d397e052` (20:37 UTC) after an independent review (`reviews/m2-art-tip.md`: all 3,210 library files match the lock, the only writer into the library goes through the new name rule, no blocker); three small items and the Frost Moss match (#195) come back as one more commit |
| B visuals | Flames and smoke are no longer culled when mirrored; first person inside a burning car; night windows light as whole windows; what the visual plan finds wrong or poor is generated first (hero, items, weapons, named people, animals), every generated picture is judged when the judge can run (one that could not be judged is marked so), eight pictures a game | expected 23:00; head `3bcba88e` read (`reviews/m2-visuals-tip.md`): no blocker, the caps and the no-retry rule hold; one must-fix before the tip (a thing's name reached the image prompt before protected names are taken out) |
| A evals | Ranked results for every suite on one tree with two blind judges per judged item; the count of changes a creator is told; the method page says what was measured before the art job's fix | tip `bf4c223d` merged into the integration branch at `f30152f0` (20:16 UTC; the merged tree's code equals the tip's); an independent reader recomputed the pages' numbers from the raw runs and all agree (`reviews/m2-evals-tip.md`); four places where the pages mislead (ranks over unlike item sets, edits counted as passing library checks, model-written gold labels shown as measured, one sentence about the workflow accident) are being fixed without model spend, new tip expected 23:00 |
| J study | Round B's per-game documents, issues #158 to #179, root causes merged to one entry each, round C's configurations | expected 23:00 |

## Gates on the merged tree

The same as Milestone 1: `pnpm typecheck`; the whole suite; the open-world acceptance run; the replay gate against `docs/feedback/replay/main-before.tsv` with every changed line explained in `docs/feedback/replay/README.md`; the combined browser flows (`scripts/flows.sh`); CI green on the release commit; the contract audit (`CONTRACT.md`: everything in `packages/spec` additive); the identity hashes unchanged, or re-recorded once for a named prompt change (stream L's pattern cards may be one).

Added for this milestone:

- The library lock: no file under `library/` that is on `main` changes or disappears (stream I's test).
- The two stored bundles that hold the replaced hero picture with different frame lists (`docs/study/2026-12-14/bundles/sky-shepherd.json`, `docs/study/2026-12-14-b/bundles/drowned-archive.json`) both show a correctly cut hero in the player.
- `open.unproven` is in the server's list of failure codes whose sentence the creator reads (`packages/server/src/jobs/failure.ts`).

## Release rules

1. The API before the site. The new player sends a field the old API refuses, and a refused batch ends that session's reporting: the AWS deploy has finished and `/api/health` has been read before the site is deployed, and the same order holds for a rollback.
2. A request file goes in a small push of its own (a path filter reads only the first 300 changed files of a push).
3. After the deploy: the republish check of every published game (check only), the `references (` log lines of the first jobs, one telemetry export line, every `/evals` page read by the lead.

## Known not to be met when this page was started

| What | State | Where it goes |
|---|---|---|
| The Bit Bounce boss in the real player (row 6.2) | 0 wins of 209 scripted fights; cause measured (the boss's body) | the boss body rule, here if proven, else first after round C |
| A full playthrough in the real player | Software rendering gives 1 to 3 frames a second, and the player loop runs at most five simulation steps a frame, so an hour of wall time is 5 to 15 minutes of play; regional games are finished this way, open worlds are covered mission by mission from saved states and by the bots | the study's tooling (a smaller viewport for coverage runs) |
| An old draft listed by its creator | published as stored, with no check on today's engine | a short worker job, after round C |
| Experience pickups in survivor games | the engine has none; the text no longer promises them | after round C |
| The repair of text that promises what the mechanics do not keep | off; its checks report | after its hits on rounds A and B are judged |
| Round B's hotel mystery and sky-islands prompts on the live site | both failed on Milestone 1; proved on their stored records | remade on a day with a free slot |
| An edit that adds to an open world (a mission, a chase, tougher patrols) | refused on the Milestone 1 build with a sentence that is false for a new game (20:00 UTC, two of two requests on Rain Ring Courier) | stream E's tip if its cause and fix are proven by 23:00 UTC; else listed here as not met and first after round C |
| An edit that adds a puzzle or changes terrain in a regional game | one of one refused as "changed parts you did not ask about" (The Drowned Archive) | the same |
| What a published edit really changed | two edits of Straw Sentinel were published; their change lists are not yet checked against play | the study stream, before round C |
| Edits reported as done that changed only words | on the Milestone 1 build two of five published edits did: Straw Sentinel version 3 promises a lose rule the game does not have, version 2 left "8 waves" beside nine and did not move the boss (`docs/study/2026-12-14-b/pumpkin-watch.md`, #199 to #203) | the truth gate in stream E's tip; the published versions stay as the record of that build, and the same requests are sent again after the deploy as the before and after |
| HUD at unusual window shapes | the status column clips chips at narrow heights, the centre cap at 900x900, bark and banner overlap on wide windows (the reader's A3 to A7); unchecked in a browser: an open-world boss bar, survival meters, a street-event card, a running mission panel with a timer, a diorama top-view boss fight | stream D's list after round C |
| A mystery that can be ended by guessing | the detective prompt now ships (it failed on Milestone 1) but plays in about a minute, because nothing makes the player question the guests before the accusation | stream L: the accusation opens after every suspect and clue, in the tip if small, else first after round C |
| Survival worlds in the real player | the study's scripted player cannot craft, so its run ended at the first recipe after 216 s | stream J teaches it the survival verbs before round C's playthroughs |
