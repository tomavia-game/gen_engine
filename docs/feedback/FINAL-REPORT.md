# The feedback round: final report

Written on 17 December 2026 for the owner, from the round's own documents: `docs/FEEDBACK.md`, `docs/STATUS.md`, the milestone pages under `docs/feedback/`, the ledger, the contract record, the study's tracker and root causes, and the streams' notes. Every number below comes from those files. Where they disagree or say nothing, this page says so; the list of disagreements is at the end.

## 1. In short

The owner asked for eight things: model evals for visuals on their own part of the site, better visuals and mechanics with controls a creator can edit, edits after generation (three per game), new art with 10 to 15 new games studied to the root of every fault, every game in the gallery as a reference for later games, a difficulty chosen before generation with playtests that play like a person, anonymous play tracking stored as files, and a working "generate with SubQ" switch. Twelve streams (A to L) built them, and a lead released them in six milestones between 14 December 12:46 UTC and 17 December 05:09 UTC; all eight are live on gen-engine-ten.vercel.app. Edits, the gallery, the difficulty question, the evals pages, the play recorder and the SubQ switch work on the live site, and the Bit Bounce boss the owner named was republished and won by the study's scripted player with no hit from its resting body. What is not reliable: open worlds outside the city kind still fail to build (the sky islands failed again after Milestone 5, #290; the boat world #268 is proven only from recorded sections), a published mystery can still be won without its accusation (#272, #288), and edits that add content fail more often than edits that turn a dial. The play tracking holds zero sessions of people so far, so nothing has been tuned from real play. The study filed 257 issues on GitHub: 135 are closed and 122 are open. Spend is $209.48 of the $300 ceiling.

Releases, for reference (`docs/FEEDBACK.md` integration log and each milestone page):

| Milestone | Pushed to `main` (UTC) | Site deployed (UTC) | What it was |
|---|---|---|---|
| 1 | 14 Dec 12:46 | 14 Dec 12:52 | The features of every stream |
| 2 | 16 Dec 01:46 (push), 01:50 (API) | 16 Dec 01:57 | The fixes from round B and the reviews |
| 2b | 16 Dec 07:01 | 16 Dec 07:15 | Simulation version per game (boss body rule), round C's first fixes |
| 3 | 16 Dec 09:22 | 16 Dec 09:33 | Edits judged on what they changed, races that stay races |
| 4 | 16 Dec 16:14 | 16 Dec 16:27 | Wave 4: simulation version 3 and the open blockers and majors |
| 5 | 17 Dec 05:09 | 17 Dec 05:21 | Wave 5: the fixes after the confirming round D |

The round was paused on the owner's word on 14 December at 23:20 UTC (the account was almost out of usage) and resumed on 15 December with the rule of at most three quarters of the weekly usage (`docs/feedback/PAUSE-2026-12-14.md`).

## 2. The eight tasks

### Task 1: model evals for visuals and combining visuals

**Built.** A new package `packages/evals` with five suites built from the engine's own jobs: image generation (sheets and state-picture edits), vector drawing, picking art from the library (matching), combining gameplay elements, and whole games. Results are files under `evals/runs/` and `evals/index.json`; the site shows them under `/evals` with one leaderboard per category (cost, visual complexity, speed in generation, speed in combination, bugs, validity, judged quality) and a method page. Claude models run only through the `evals` workflow, started by `evals/request` with an `@branch` line (`packages/evals/README.md`).

**Proven.** Live since Milestone 1. The index holds 60 runs of 16 models and line-ups (`docs/STATUS.md`). A run is ranked only with three repetitions, on the newest code and library, against runs on the same items (`src/rank.ts`); an independent reader recomputed every number on the pages from the raw runs twice and found them in agreement (`docs/FEEDBACK.md`, 20:35 and 21:15 on 14 Dec). The evals browser flow passes (part of the 8 of 8 flows on the Milestone 5 tree). The two paid jobs the owner approved on 16 December ran for $3.84: the second labeller of the matching gold set (201 slots, kappa 0.80) and a references measurement (`docs/feedback/streams/a-wave4.md`). Plain findings stream A gives: GPT Image 2.6 Flare gives the most usable art per dollar ($0.0064 per usable sprite, 27 of 27 sheets pass the library's checks); for picking library art all seven models agree with the labels on 93% to 95% of slots, so the cheapest does as well as the dearest.

**Not proven or not done.** Whole games stand on two prompts and one game in common, so nothing about bugs per line-up is proven; the open-world and thin-library prompts have no ranked run. No person judged anything: the judges are two model sub-agents per item, and the matching suite's labels are written by two models. The 93% to 95% picking agreement is still scored against the labels of 14 December; re-scoring against the fresh labels needs one paid run per model, which nobody has approved. Twelve evals runs ($42.48) were started by accident on 14 December when a request file travelled with merges; the `@branch` rule now prevents it.

### Task 2: visuals with mechanics, the planning step, editable controls

**Built.** Every job plans its visuals before it builds (`docs/PIPELINE.md`, "The visual plan"): each reachable state of each thing is matched by art, derived in code, generated, or missing, with an issue for a missing one and the coverage on the job. The image allowance went from 6 to 8 a game. In "Heat Run" the car was only rotated because the simulation removed a vehicle when it exploded and the wreck art had one view; a vehicle is now damaged in stages (dented, smoking, burning, a blast, a wreck) with painted fire and smoke in both renderers and three cameras (`packages/spec/src/destruction.ts`, `visuals.ts`). Driving coasts, glances off walls and pays for crashes. Research with public sources is in `docs/feedback/research/`. Controls are data (`packages/spec/src/controls.ts`): the creator edits them on the design sheet before generation and saves new defaults after as a new version; a player rebinds in the pause menu; hints name the new key.

**Proven.** The state flow and the controls flow pass in the combined browser flows (18 of 18 steps for controls since Milestone 1; 8 of 8 flows, 193 steps, on the Milestone 5 tree). On the live Heat Run version 2 a rammed vehicle was seen dented, smoking, burning and left as a husk (`docs/FEEDBACK.md`, 20:15 on 14 Dec). Wave 4 added the burnt-out husk look with window holes, bare wheels, rust and ash (`docs/feedback/streams/b-wave4.md`).

**Not proven or not done.** No frame of the blast itself was caught on the live site; the visuals stream's own strip check still exits 1 on both stored games it measures, and one game's explosion art has a black star in its flash (`MILESTONE-4.md`). The authored night and rain look (the runtime half of #146) was never merged. On-foot feel changes for regional games ship off. The vehicle speed floor and doorway parking now apply only to games at simulation version 3. Streams B (visuals) and C (mechanics) could not be resumed after the pause because their sessions wait for the owner's word. Acting on "new art is needed" for a missing state ships switched off (`PIPELINE_STATE_IMAGES`, `ACCEPTANCE.md` row 2.1).

### Task 3: edits after generation, at most three

**Built.** `runRevision` in `packages/pipeline/src/revise/`, the route `POST /api/games/:id/revise`, the Revise panel on the play page. A request is read, split into parts, done on a direct path (balance, text, look) or a section path (structure), proved by the bots again and published as the next version; the page says when it is done, what changed and, first, any "Not done:" part. Only a published edit uses one of the three (`REVISION_COUNTED`), at most nine revision jobs per game ever, twelve revision attempts per address per day. An edit never makes a fight harder unasked and never cuts a gate unasked.

**Proven.** The revise flow (15 of 15 steps) and server tests on every outcome. Live results per round:

| When | Build | Requests | Published | Source |
|---|---|---|---|---|
| Round B, 14 Dec | Milestone 1 | 11 | 5 (regional 4 of 5, open worlds 1 of 6) | `docs/FEEDBACK.md`, 20:14 |
| Round C, 16 Dec | Milestones 2 and 2b | 12 | 5 | `docs/STATUS.md`, task 3 |
| Round D, 17 Dec | Milestone 4 | 5 | 3 | `docs/study/2026-12-17/ROUND-D.md` |
| After Milestone 5, 17 Dec | Milestone 5 | 4 | 3 (one of them still broken, #288) | `MILESTONE-5.md`, "After the release" |

No refused or unpublished edit was counted against a game. After Milestone 5 the easier-boss edit (#271) and the shopkeeper edit (#264) were made and published on the live site, and both issues are closed.

**Not proven or not done.** This is the weakest live feature. Requests that turn a dial work; requests that add content often fail. The mystery's edit published a version that can still be won without naming anyone (#288). The shop edit left wrong lines, and a request for a losing choice was refused as impossible although the vocabulary has a `lose` action (#289). A refused edit can cost $0.22 to $0.86 of model work before the refusal (#266, fixed in part). "Lose when the guarded thing falls" as an edit has not been run again since its fix (#199 open).

### Task 4: new art, new games, playthroughs, issues, root causes

**Built.** The art library grew from 2,394 to 3,207 assets in two batches (`docs/STATUS.md`): set pieces, street art, townsfolk, hostile kinds, bosses and rides for seven settings beyond the city and the forest, state visuals (directional wrecks, explosion, fire and smoke), survival blocks and animals. Stream J built the study harness (`scripts/study/`, `docs/study/README.md`) that makes games through the live pages, plays them with the bots and the real player, and files issues. Five study rounds (A to E) were made on the live site; every game has its own document under `docs/study/<date>/`. Every fixed defect has an entry in `docs/study/ROOT-CAUSES.md` with symptom, cause, fix, a check that fails on the old behaviour, and a rule.

**Proven.** Over 123 stored games poor art matches fell from 903 to 299 and wrong-setting art from 626 to 12; two blind judges preferred the new picture in 73% and 74% of 192 pairs (`ACCEPTANCE.md` row 4.1; `STATUS.md` gives 299, row 4.1 "about 310"). The games and issues are in sections 3 and 4.

**Not proven or not done.** Full playthroughs in the real player are limited: software rendering gives 1 to 3 frames a second, so an hour of wall time is 5 to 15 minutes of play, and open worlds were covered mission by mission from saved states (`MILESTONE-2.md`). The 28 before and after frames from the real player were not judged blind. A beekeeper and a human miner are not in the library. The round did not reach "no known faults".

### Task 5: every game in the gallery, references for later games

**Built.** One server function publishes a version (`publishVersion`, `packages/server/src/publish.ts`); every finished job publishes its game with no further step, and a failed job leaves nothing. Every published game leaves a reference card with no story text (`packages/pipeline/src/reference/`, `docs/REFERENCES.md`). When a new game is made, the reference check compares it with the cards and, only above a bar of 0.62 and on the same subject, reuses art choices and world shape; stories, names and dialogue are always new, and names other games used are avoided. `PIPELINE_REFERENCES=art` is the default.

**Proven.** On the live site in round C: six jobs unlike anything published took nothing, and the library game found an earlier library game at 0.90 and reused one character's art and the ground and scenery of 66 parts of the world, and no name or line (`docs/study/2026-12-16/REFERENCES-LIVE.md`). The gallery grew by itself: 19 cards at Milestone 5's live look. A live fault was found and fixed on 14 December: the worker's role could not query the table's index, so every live job before 13:06 UTC that day was built without references; `packages/server/src/storage/iam.test.ts` now checks the stack template against the adapter.

**Not proven or not done.** Reuse of mechanics set-ups (`PIPELINE_REFERENCES=all`) is off. Its measurement on 16 December was six games, too few to rank, and does not show that references save repair work: no game with set-ups passed first time and one needed 22 full runs and 17 cuts (`a-wave4.md`). Old private drafts were not published (see section 7).

### Task 6: difficulty chosen before generation, playtests like a person

**Built.** Relaxed, Balanced or Tough is a question on every design sheet. Verification then plays the game with a model of a person at that level (reacts later, makes mistakes, needs time to read, limited tries) and eases what that player cannot do; the creator reads one line that says "our test player", never that an average person can beat it (`packages/verify/src/dynamic/human/`, `HUMAN` in `packages/spec/src/tuning.ts`). The balance target follows the chosen difficulty (`BALANCE_WINDOW`). A republish never ships a harder number. The Bit Bounce cause: balance had multiplied the boss's health by 3.76 at the bot's pace, and the boss's body hurt on touch with no warning. The answer is simulation version 2: a boss's body hurts only while one of its body attacks strikes.

**Proven.** Before the rule the scripted player in the real browser won 0 of 209 Bit Bounce fights, with the body causing 62% to 83% of the damage (`docs/FEEDBACK.md`, 19:55 on 14 Dec). Bit Bounce was republished at simulation version 2 on 16 December at 07:20 UTC; the study's scripted player took 185 of 216 hits from the resting body before and none after, and won in 37 seconds (`STATUS.md`). In round D, Sting Operation's boss fights took 0% of 79 hits from a boss's body (`TRACKER.md`). Stream G's table shows the same average player meets a harder game at tough and an easier one at relaxed (falls rise from relaxed to tough in 5 of 8 games, `g-wave4.md`). The difficulty flow passes.

**Not proven or not done.** The model of a person is calibrated on research and reasoning, not on play data, because no play data has passed the floors (task 7). Four re-targeted versions did not pass verification in G's table; one was traced to the bot's route, one to the bot's plan, and a one-life game whose main run fell is still not measured before its boss is judged (`g-wave4.md`). Shop prices are reported against what the player earned but not lowered (#86), thin waves are reported but not grown (#116). Injection checks still stop on a wall clock (#214, open).

### Task 7: anonymous play tracking stored as files

**Built.** A recorder in the player shell (`packages/telemetry/src/record/`), the route `POST /api/telemetry` with a strict schema and a daily random salt, and a daily export workflow (05:17 UTC) that writes `telemetry/` on `main`: one file per game, `index.json`, `lessons.json`, `calibration.json`. Nothing a client sent reaches a committed file or a prompt unless it is a member of a closed set the code knows. A game's play is released only when a version has plays from three sender addresses on a day; scripted play is kept apart and never counts. The switch is in the pause menu; Do Not Track and Global Privacy Control are honoured. The pipeline reads lessons into prompts and calibration into verification through `PipelineHost.playData`.

**Proven.** The telemetry flow (66 steps since Milestone 1) and hostile-batch tests (`aggregate/hostile.test.ts`). Every live play check after each release saw the play-data request accepted (204). The export runs on `main`; at Milestone 4 it held 27 automated sessions of 7 games, left out by design (`MILESTONE-4.md`).

**Not proven or not done.** No real data yet: the committed files hold zero sessions of people, so no game has been improved by people's play. A direct caller of the API can choose its sender address, so the floors resist casual misuse only; closing that needs a secret only the owner can set (`docs/FEEDBACK.md`, 08:56 on 14 Dec; `ACCEPTANCE.md` row 7.5).

### Task 8: a new SubQ Savant key and the "generate with SubQ" switch

**Built.** The key was rotated in the workspace on 14 December; the owner set the repository secret, and the deploy at 06:56 UTC that day reported the key present. The create form offers "Write with SubQ Savant" (`/api/health` lists the choice). The Savant path measures its own pace, stretches its caps, decides before the brief whether the request fits the worker's 900 s, and since Milestone 5 tells a creator plainly when the model is too slow (#267).

**Proven.** Two of round C's games were written with Savant through the live site for $0.25 and $0.30, against one to three dollars on the default models (`STATUS.md`, ledger). The model-choice flow passes.

**Not proven or not done.** Savant is slow on a busy day. In round C one desert survival prompt on Savant came out as a side-view platformer (#233, blocker, open); its fix is live and has not been confirmed with a live Savant game. In round D the Savant open world was stopped by the pace check at 17 to 29 tokens a second and the creator saw "Something went wrong" (#267, now fixed). No Savant open world has been made on the live site.

## 3. The games

**Published in the gallery: 19** (`MILESTONE-5.md`, live look at 05:22 on 17 Dec). Bit Bounce and Heat Run (published before the round, the two the owner named); from round B: Fog and Rye, Rain Ring Courier, Last Light Ice, Straw Sentinel, Tick Tock Climb, The Drowned Archive; from round C: Fox Fold, Dust and Iron, Ladle and Lid, Sunward Dunes, Shellbound, Saltbound, Canyon Heat; from round D: Last Ferry Out, Pearls in the Snow, Sting Operation, Sump Light. After Milestone 5's release check all 19 pass on the live build; two pass with known conditions (Rain Ring Courier; Last Ferry Out with `open.source_runs_dry`). Fourteen of them were republished at simulation version 3 on 16 December on the owner's word; Bit Bounce is at version 2.

**Round A** (14 Dec, the old live site before Milestone 1, $11.28; `docs/study/2026-12-14/`). The games were kept as private drafts.

| Game | Result | Time, cost |
|---|---|---|
| Rain Courier (`ringside-couriers`) | made, draft | 417 s, $2.28 |
| Fog and Rye (`cannery-row`) | made, draft | 293 s, $2.20 |
| Last Signal (`ice-shelf`) | failed in the open-world repair ladder with only the generic error (#34) | 583 s, $2.12 |
| Woolwind (`sky-shepherd`) | made, draft | 277 s, $1.43 |
| Tick Tock Climb (`clockwork-mouse`) | made, draft | 175 s, $0.86 |
| The Drowned Archive (`drowned-archive`) | made, draft | 159 s, $0.55 |
| Straw Sentinel (`pumpkin-watch`) | made, draft | 84 s, $0.79 |
| Pearls in the Snow (`hotel-heron`) | made, draft | 133 s, $1.04 |

**Round B** (14 Dec 12:53 to 13:19 UTC, Milestone 1 build, $11.84; `docs/study/2026-12-14-b/`).

| Game | Result | Cost |
|---|---|---|
| Fog and Rye | published | $2.60 |
| Rain Ring Courier | published | $2.82 |
| Last Light Ice | published | $1.42 |
| Straw Sentinel | published | $0.75 |
| Tick Tock Climb | published | $0.74 |
| The Drowned Archive | published | $0.56 |
| sky-shepherd | failed after 453 s: unproven, the ladder fought itself (#169) | $2.13 |
| hotel-heron | failed after 145 s: softlock, core lost (#170) | $0.82 |

**Round C** (16 Dec 02:08 to 03:28 UTC, Milestone 2 build, $11.38; `docs/study/2026-12-16/`).

| Game | Result | Cost |
|---|---|---|
| Fox Fold (`paper-fox`) | published | $1.11 |
| Dust and Iron (`dry-gulch`) | published | $2.37 |
| Ladle and Lid (`kitchen-titans`, Savant) | published | $0.30 |
| Sunward Dunes (`oasis-keepers`, Savant) | published, as a side-view game instead of a survival open world (#233) | $0.25 |
| Shellbound (`tide-knight`) | published | $1.12 |
| Canyon Heat (`redline-canyon`) | published | $2.46 |
| Saltbound (`sunken-library`) | published | $1.02 |
| last-ferry | failed after 485 s: the first mission needed Scrap behind a Workbench made of Scrap (#216) | $2.75 |

**Round D, the confirming round** (17 Dec 00:15 to 01:08 UTC, Milestone 4 build, $11.445 for the jobs; `docs/study/2026-12-17/ROUND-D.md`).

| Game | Result | Time, cost |
|---|---|---|
| Sting Operation (`hive-wardens`) | published | 151 s, $1.16 |
| Sump Light (`flooded-mine`) | published | 184 s, $1.02 |
| Last Ferry Out (`last-ferry`) | published (#216 confirmed) | 714 s, $3.06 |
| Pearls in the Snow (`hotel-heron`) | published without its accusation (#272) | 192 s, $1.20 |
| moon-rover (Savant) | failed: pace check stopped a slow model (#267) | 187 s, $0.00 |
| lagoon-cup | failed: boats could not cross between districts (#268, #269) | 446 s, $2.71 |
| sky-shepherd | failed: four story missions stuck (#169) | 577 s, $2.30 |

**Round E** (17 Dec 05:33 to 05:38 UTC, Milestone 5 build; `MILESTONE-5.md`, data in `docs/study/2026-12-17-e/`).

| Game | Result | Time, cost |
|---|---|---|
| sky-shepherd, made new | failed: a step asks for a hidden stash the test player cannot reach; the sentence shows an internal word (#290) | 276 s, $2.63 |

**Totals** (sums of the rows above): 32 jobs in rounds A to E; 17 published (round A's 7 finished games were kept as drafts); 8 failed. All six open-world failures of rounds B to E are outside the city kind (sky islands three times, the zombie port city once, boats once, the Savant moon colony once), and the other two failures were round A's arctic survival world and round B's hotel mystery. The sky-islands prompt has failed in every round since round A.

## 4. Issues

**Counts.** The newest note in `docs/study/TRACKER.md` ("After the release", 05:43 UTC on 17 December): **257 study issues on GitHub, 135 closed, 122 open.** The tracker's last full reconciliation (02:25 UTC, 254 issues) had 6 blockers, 21 majors, 76 minor, 21 polish and 3 tracking issues open. Issues filed per round, from each round's page: round A 138 (`ISSUES-A.md`), round B 38 (`ISSUES-B.md`), round C 51 (`ISSUES-C.md`), round D 21 (#267 to #287), after Milestone 5 three (#288 to #290).

**Root-cause themes** (`docs/study/ROOT-CAUSES.md`; entries are grouped by area: pipeline, verify, sim, worldgen, runtime, assets, web, server, process):

- A rule change in the simulation or the generator reaches every published game, and nothing a stream ran showed it. Answer: the replay gate, the republish check, and simulation versions per game.
- A republish or an edit re-balanced a boss from scratch and could ship it harder. Answer: never ship a harder number than the published one.
- Change lists were written from what the builder meant, not from a comparison of the two games. Answer: the list is built from a diff of the specs.
- The proof accepted a stage however it ended (a death, an arrest, a stage that passes the tick it begins). Answer: a whole playthrough from the start in which every stage passes the way a player passes it.
- What the player "holds" counted later missions' rewards, which hid loops (#216). Answer: what the player holds is what the story has given by then.
- Text promised what the game lacks (#50, #36, #272). Answer: promise detectors with repairs, and compile keeps a mystery's accusation.
- The art picker let role or one word beat the look (#55, #57, #176, #273). Answer: the picker reads kind and trade from the whole look.
- A stop the engine takes on purpose was told as "Something went wrong" (#47, #171, #267). Answer: every such stop carries a code and a sentence.
- Checks bounded by the machine's clock, not by the work (#214, still open).
- Bot limits read as game faults (shut rooms, routes, crafting planners): several fixes in `packages/verify/src/dynamic/`.

**Open issues that matter most** (tracker, `MILESTONE-5.md`):

- **#290** (major): the sky-islands game fails on a hidden stash the test player cannot reach, with an internal word in the creator's sentence. With stream K (wave 5c).
- **#169** (blocker): the sky-islands open world fails to build. Fixed in code and proven from round D's recorded sections; the fresh build after Milestone 5 failed again (#290).
- **#288** (major): the mystery's edit leaves Pearls in the Snow winnable without naming anyone. With stream L (wave 5c).
- **#289** (major): the shopkeeper edit's leftovers, and a losing choice refused as impossible. With stream E (wave 5c).
- **#272** (blocker): the hotel mystery was published without its accusation. Fixed in compile for new builds; the live game is unchanged and its edit failed (#288).
- **#268** (blocker): a boat-racing world fails to build. Its story is moved to a land ride and the creator is told; proven from recorded sections only.
- **#273** (major): heroes drawn against their looks. Fixed in the picker; no live game has shown it yet.
- **#279** (major): Last Ferry Out can be left with no Scrap. The engine fix is in; the published game is not mended, because its mend failed on a bot route fault that stream K fixed in `a7ac300ed` (merged, not released).
- **#281** (major): an escape stage still passes the tick it begins; the delivery half is fixed.
- **#170, #36** (blockers): the hotel mystery's build and its accusation; open with #272.
- **#233** (blocker): a Savant prompt for an open world came out as another kind of game; the fix is live and not confirmed.

Left open on purpose as minor or polish from round D: #274, #275, #276, #277, #282, #283, #284, #285, #286.

## 5. Contract changes

`docs/feedback/CONTRACT.md` records every change to `@gen/spec` against `main` before the round, read by independent readers and the lead at each merge. The verdict at every pass: the shape is additive. No field, enum member, vocabulary id, slot key or fixture was renamed or removed, and every stored game and record parses as before. The one accepted exception: eleven keys of `HUMAN_OPEN` in `tuning.ts` were removed and two values changed; they are settings read by one verification file, held by no stored record.

By group:

- **Milestone 1.** New files: `controls.ts`, `destruction.ts`, `human.ts`, `reference.ts`, `revision.ts`, `telemetry.ts`, `visuals.ts`, `vehicle-words.ts`, `sentences.ts`. Optional fields on `GameSpec` (`controls`), the API types (job failure, reuse, revision, playtest, model, difficulty), the pipeline host (`loadReferences`, `saveReference`, `playData`), the verify report (`human`), the simulation (`Flag.Wrecked`, the `destruct` event) and slots (state, wreck and effect slots). Four existing numbers changed on purpose, each making stored games kinder: the dusk warning, the five-star escape time, tool mining power, hunger time.
- **Milestone 2.** A quest may hold 16 stages instead of 8 (engine-written stages only); `open.layout` (land or islands); `meta.gen` with a generator version; the trigger `object_destroyed` (not told to models); `GameRecord.check`; reference card subjects; telemetry's reading time. Side-view boss floors in `FAIR` ship on for stored games (easier only). Of the new open-world constants, two (vehicle speed floor, doorway parking) shipped off because two stored games lost a mission. Only a published edit counts.
- **Milestone 2b.** `meta.sim` and `SIM_VERSION` 2 with `SIM_BOSS_BODY`; the action `offer_upgrade` (compile only); upgrade tier tables; the "Not done:" bound in revisions.
- **Wave 4 (Milestone 4).** `SIM_VERSION` 3 with its named rules (drive floor, boss calm, step vehicle, escape alive, door clear, defend, room cleared); `BALANCE_WINDOW` by difficulty; `Job.visualCheck`; `meta.runs` and `runs.ts`; the trigger `room_cleared` (compile only).
- **Wave 5 (Milestone 5).** None. `SIM_VERSION` stays 3.

A rollback after games exist at a newer simulation version is a last resort, and the site goes back first (`CONTRACT.md`, fifth pass and wave 4).

## 6. Spend

**Total: $209.48 of the $300 ceiling** (`docs/feedback/LEDGER.md`, last line of the log, 17 Dec 05:28 to 05:38 UTC).

The ledger's share table, by stream and purpose (its total row reads $205.94, as of 17 Dec 01:50 UTC; the $3.53 of the live confirmations after Milestone 5 came later and sits in the log only):

| Stream | Purpose | Share | Reported |
|---|---|---|---|
| A evals | eval runs, of which $42.48 started by accident | $85 | $84.36 |
| B visuals | pipeline runs for state visuals | $15 | $3.83 |
| C mechanics | | $5 | $0 |
| D controls | of which $4.06 for two open worlds started by accident | $2 | $5.14 |
| E revise | real-model revision rounds and replays | $16 | $13.82 |
| F gallery | reuse runs, embeddings, the reuse measurement | $10 | $8.86 |
| G difficulty | | $8 | $0.63 |
| H telemetry | | $1 | $0 |
| I art | images for the library | $50 | $28.17 |
| J study | rounds A to D on the live site and their edits | $80 | $52.23 |
| K open worlds | real-model checks | $10 | $0.41 |
| L regional | real-model checks and local builds | $12 | $8.49 |
| Reserve | | $6 | $0 |
| After Milestone 5 | four edits $0.90, the failed sky-islands job $2.63 | | $3.53 |

Not asked for by anyone: $46.54 ($42.48 of evals runs and $4.06 of smoke runs that request files started when they travelled with merges, 14 Dec). Both causes are closed.

## 7. What the owner still has to do or decide

- **Revoke the old SubQ key at SubQ.** Nothing in the repository or the workspace holds it (`STATUS.md`).
- **Old private drafts.** They stay private, round A's seven study games among them. A back-fill (`publishDrafts` in `infra/ops-request.json`, `scripts/publish-drafts.ts`) exists, was tested locally and has never run against the live stack. Publish them or not.
- **How the three edits are counted.** Today only a published edit uses one of three, with attempts bounded apart (nine revision jobs per game, twelve attempts per address per day). Decide whether requests should count instead.
- **Resume streams B and C** in their own sessions, if their held work is wanted: B holds the authored night and rain look (#146) as a patch; their sessions refused a resume that did not come from the owner.
- **Last Ferry Out.** Decided: the owner said yes to the republish by name on 17 December (05:44 UTC). It is done after stream K's road-router fix is released; the last state below says whether it has happened.
- **Pearls in the Snow.** Decided: the owner chose on 21 December to leave it published as it is (version 2, winnable without naming anyone, #288). A correct fix of the accusation, then a re-verify by name, would mend it.
- **The live limits.** Unchanged, as the owner's guards: 8 games per address per day, $50 a day, $4 a game, 3 edits a game. Change them only on the owner's word.
- **Round B and machines.** The log asks this report to state that round B's games were made from more than one machine of the round. Its entries say the games were played in the real player on three or four machines, and that a plan to make seven more games from a second machine was refused by a stream as a way round the per-address limit and dropped; those concepts became round C. The rule since then: one machine a day makes a round's games.
- **A secret for telemetry senders.** Today a direct caller of the API chooses its own sender address; closing that needs a secret only the owner can set.
- **The access code.** `STATUS.md` lists moving it from the workflow file into a repository secret, an unpublish button, and alarms on failed jobs and daily spend as safety work before wider sharing.
- **Paid runs not yet approved.** Re-scoring the picking evals against the fresh labels (one paid `match` run per model); a third labeller for the gold set (about $0.80) and a measurement of the wider reference setting (about $2.30), as `STATUS.md` estimates them.
- **Tidying the round.** Done by the lead on 17 December: the workflow triggers no longer name the round's branches (`ci.yml`, `logs-request.yml`, `pipeline-smoke.yml`; `telemetry-export.yml` had none left). Left for the owner, because a session cannot delete remote branches: the integration branch `claude/dazzling-turing-xmvez6` and its fourteen stream and probe branches (`-art`, `-controls`, `-difficulty`, `-evals`, `-gallery`, `-mechanics`, `-openworld`, `-probe-local`, `-probe-remote`, `-regional`, `-revise`, `-study`, `-telemetry`, `-visuals`). Everything on them that was released is on `main`; `-regional` also holds the mystery fix that was left out (#288). The preview deployments of the site can be deleted in Vercel.
- **Usage.** The owner's rule since the pause: at most three quarters of the weekly usage, run conservatively.

**Last state, written by the lead at 07:59 UTC on 17 December.** The owner asked to wrap the round up at 05:44 UTC. Two releases followed, both through every gate:

- **Milestone 5c** (`main` `a23f4cd8`, 06:21 UTC): the test player's road router reads the live world. With it, Last Ferry Out was republished as version 2 on the owner's word (06:28), played live, and #279 closed.
- **The final release** (`main` `c5be6d3a`, 07:44 UTC; API 07:46; site 07:57): the shop edit's six leftovers (#289, stream E, with four faults an independent review found fixed before the merge) and a teleport into a sealed district that locked the player in (#290, stream K, the cause of the sky-islands failure). Gates: typechecks clean; open-world acceptance 2 of 2 at both simulation versions; replay gate 52 stored games unchanged, 0 broken; CI 717 test files pass. The check of all 19 published games: 15 pass as they are, 4 with new numbers, 0 fail, nothing published. A live look at 26 pages found no errors.
- **Left out:** stream L's mystery fix (#288). A review found that its new checks flag mysteries that play correctly and that its automatic mend can name the wrong culprit; it was reverted before the release and stays on `-regional` with the review written in #288. Pearls in the Snow (version 2) is still winnable without naming anyone; the owner chose on 21 December to leave it published.
- **Not proven live:** #289 and #290 are proven by tests on the recorded live jobs, not by a new live game or edit; they stay open until one confirms them. The address's daily games were used up, and the owner asked to stop spending.
- **Spend:** $209.64 of $300.

## 8. For the next agents

**Where to start reading.** `CLAUDE.md` (rules and the checks before a release), then this page, `docs/feedback/MILESTONE-5.md` ("After the release" and "Not in this release"), `docs/study/TRACKER.md` (one row per issue; read its "After the release" note first, the rows date from 02:25 UTC on 17 Dec), and `docs/study/ROOT-CAUSES.md` for the area you touch. `docs/STATUS.md` was last brought up to date on 16 December; parts of it predate Milestones 4 and 5 (see the list of disagreements). The unfinished wave 5c work is with streams L (#288), E (#289) and K (#290).

**Release order** (`CLAUDE.md`, "Release order"):

1. Fetch `main` and check that it is an ancestor of what you push; the telemetry export commits to `main` daily, and a merge of it needs CI again.
2. Push to `main`; wait for the AWS deploy; read `/api/health` (`"ok": true`, `"telemetry": true`) on the API's own address from `infra/outputs.json`.
3. Push `infra/ops-request.json` with `"republish": "all"` and `"republishMark": false` in a push of its own: a check of every published game that publishes nothing. GitHub shows at most ten notices of a step, so read the job's log; its last notice is the tally. A published game that fails holds the site back.
4. Only then deploy the site (`scripts/deploy-vercel.sh`), and look at it live: home, gallery, `/evals`, two games played, the play-data request accepted.
5. A rollback goes the other way: site first, then the API.

**Gates before a push to `main`** (`docs/FEEDBACK.md`, "Gates before every push to main"):

- CI green on the commit (typecheck of every package, the whole suite, the Lambda bundles). On the Milestone 5 tree: 714 test files, 7,736 tests pass.
- Open-world acceptance at the stored version and at version 3: `GEN_OPEN_ACCEPTANCE=1 scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/open.acceptance.test.ts`, and again with `GEN_ACCEPT_SIM=3`.
- Identity hashes of the default path unchanged (`packages/pipeline/src/elements/identity.test.ts`), or re-recorded in a commit that says why.
- The replay gate: `scripts/replay-gate.sh run /path/outside/the/repo/after.tsv`, then `scripts/replay-gate.sh compare docs/feedback/replay/m5-be9f3819.tsv /path/outside/the/repo/after.tsv`. The Milestone 5 baseline is 48 unchanged and 0 broken plus four round D lines; Last Ferry Out fails there on purpose (`open.source_runs_dry`). Every changed line is explained in `docs/feedback/replay/README.md`.
- The eight browser flows against one local site: `scripts/flows.sh` (gallery, revise, evals, state, telemetry, difficulty, model, controls; 193 steps on the Milestone 5 tree).
- The published-games check on the final tree, `scripts/lost-lines.py` after merges, the contract pass, and the library lock.
- A second reader on the merged diff where a mistake costs most, and `infra/` and the workflows read line by line.

**Rules that bit during this round** (each from the log, the milestone pages or `CLAUDE.md`):

- **Simulation versions.** A rule the simulation reads for every game ships on only when no stored game loses a playtest in the replay gate; otherwise it goes behind the next `SIM_VERSION`. A stored game moves only through the named republish option, which proves it first and never ships a harder number.
- **A change to the guide is a change to play.** The simulated player and the guide-following bot read the guide; a guide change broke a published roguelite before Milestone 2b and was caught by the gate.
- **A fix to a bot is gated like a simulation change.** Whoever edits bot code the open-world bot shares runs the acceptance run on the merged tree before naming a tip; a regional clause cost the city finale its boss fight twice on 14 December.
- **Never change a library file in place.** A redraw keeps its asset id and gets a new file name; `library/files.lock` and `packages/assets/src/lock.test.ts` hold it, and a file ever overwritten gets a row in `packages/runtime/src/assets/retired.ts`. The cook hero was once replaced in place and stored games cut it wrongly.
- **Request files travel with merges.** Each must name its branch (`@branch`); `evals/request` holds comments only outside the evals run. This cost $46.54 on 14 December. Push each request file alone: a workflow's path filter reads only the first 300 changed files of a push.
- **The study runner's stop conditions** (`docs/study/README.md`): a page that answers 403 or 429, or a page that is not the app, stops the run and is never retried; a POST that writes is never retried; a round stops at the site's 429 (eight games per address per UTC day) or 503 (the day's $50 is spent); `keep.sh` refuses a game when a token appears in the kept files. A round's games are made from one machine a day inside both live limits, and part of the day's $50 is left for people (`docs/FEEDBACK.md`, 13:17 on 14 Dec).
- **A reader's finding is a claim.** The lead checks it in the code and runs the fix against the stored games before merging it; one reader's point, merged first, cost a gate run.
- **Say which world a finding is on.** A fault on the play seed is a blocker; one on another seed of the spec is a robustness note.
- **Times come from `date -u`,** never estimated; the log once ran 25 minutes ahead of the clock.
- **After any merge that touches a sentence a person reads, run all eight flows,** not the nearest three.
- **Push a fix before a long check, and do not run the replay gate beside the whole suite**: the machine restarted once doing both. CI's job limit is 60 minutes.
- **A permission refusal is not worked around.** Workflow cancels, paid runs, republishes and closing issues each waited for the owner's word when a session refused them. Refused image requests are never sent again in other words, and nothing is built to get past a provider's refusal.
- **Roles against queries.** `packages/server/src/storage/iam.test.ts` checks the stack's roles against the adapter's queries; the missing index permission hid the reference library from every live job for half a day.

## Disagreements and gaps found in the documents

- Streams: `docs/FEEDBACK.md` says "Eleven streams"; its own table and `STATUS.md` list twelve (A to L).
- Round A issues: 90 (`FEEDBACK.md`, 08:15 on 14 Dec), 124, "#33 to #157" (`FEEDBACK.md` status table), 112 (`ACCEPTANCE.md` row 4.5), 138 (`ISSUES-A.md`). This page uses 138.
- Round C issues: 47, "#216 to #262" (`FEEDBACK.md`, 16 Dec) against 51 (`ISSUES-C.md`). This page uses 51.
- Round A's games: `docs/feedback/replay/README.md` calls three of them "published on the live site"; `j-study.md` and the log at 12:57 on 14 Dec say the seven are private drafts. This page follows the second.
- Study issue totals: `STATUS.md` says the tracker holds 266, 234 of them the round's; `TRACKER.md` gives 233 (Milestone 4), 254 (round D) and 257 (now).
- Spend: the ledger's share table totals $205.94; its log ends at $209.48.
- Milestone 2's commit on `main`: `fd345f89` in `FEEDBACK.md`; the push at `4ce7c910` in `MILESTONE-2.md`.
- The body's share of Bit Bounce damage: 62% to 83% (`FEEDBACK.md`, 19:55) and 62% to 86% (`MILESTONE-2.md`; `FEEDBACK.md`, 21:43).
- Poor art matches after the new art: 299 (`STATUS.md`) and "about 310" (`ACCEPTANCE.md`, `FEEDBACK.md`).
- `STATUS.md` (task 2 and its next steps) says three feel switches ship off; Milestone 4 and `CONTRACT.md` (wave 4) put the speed floor, doorway parking and boss calm behind simulation version 3.
- `STATUS.md` says night and rain looks (#146) are not made, while the tracker lists #146 closed; the art half was fixed and the runtime half (authored night and rain) was never merged.
- Round B and machines: `FEEDBACK.md` (line 98) says round B's games were "made from more than one machine of the round"; its entries at 09:37 and 13:17 on 14 Dec say they were played on several machines and that making games from a second machine was refused.
- Not recorded: whether the round's workflow triggers, remote branches and preview deployments were tidied; the current list of remote branches; the start and end time of round A on 14 December (only the failed job's 06:54 to 07:04 UTC is given).
