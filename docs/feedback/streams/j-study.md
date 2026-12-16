# Stream J: the game study

Branch `claude/dazzling-turing-xmvez6-study`. Budget share: $100. Request 4 in [../../FEEDBACK.md](../../FEEDBACK.md).

## Goal

"Generate 10-15 games across various concepts and types of games, then do full playthroughs of them, document each and every issue with every game in new docs per game, create github issues for those. Then put fixing agents on fixing those games and documenting the root issues of those to fix, which should also prevent similar issues from happening."

The owner also says the best results come from actually generating new games with new concepts and playing them through in full.

## What exists today (starting points; check them)

- The live site `https://gen-engine-ten.vercel.app` makes games through the production pipeline with the production models. Creating a game needs the access code in the body (`accessCode`; the code is the default written in `.github/workflows/deploy-aws.yml`). The API is described in `packages/spec/src/api.ts`: create a job, answer the design sheet, optionally review the plan, poll, then the game record and its bundle on the CDN. Limits: 8 games per IP per day and $50 a day across all users.
- The 2026-12-07 study played five generated games end to end and filed 31 issues (GitHub issues 1 to 32, all closed; `docs/STATUS.md`, "The playthrough study"). Read a few of those issues for the standard of evidence expected.
- Headless play of the real player: `packages/runtime/scripts/` (`player-check.mjs`, `player3d-check.mjs`, `open-shell.mjs` with `--beats`, `guide-check.mjs`, `shots*.mjs`, `flesh-hud.mjs`). Software WebGL runs at about a tenth of real time, so judge by the page clock.
- Bot play in Node, many times faster than real time: `packages/verify/src/dynamic/` (the whole game, per mission for open worlds), with injection to start anywhere (`Sim.inject`).
- The pipeline CLI for local runs on stand-in models: `packages/pipeline/scripts/gen.ts`; `replay.ts` replays stored results.

## Deliverables

1. **A playthrough harness** others can rerun (scripts under `scripts/study/` or the runtime's scripts folder, documented in `docs/study/README.md`):
   - make a game on the live site from a prompt and a set of sheet answers, and store the job record, the stage times, the cost, what the build changed, and the bundle;
   - play it in full in Node with the bots, recording time, falls and where the bot struggled, per stage;
   - play it in the real player on the live play page in a headless browser, following the on-screen guide with scripted input the way a person would, capturing a screenshot at every beat (title, each stage or mission, each fight, each fall, the ending), console errors and overlapping HUD boxes. Where real-time play of a whole open world is too slow under software rendering, start each mission from a state the Node run saved and play its opening and its key moments in the real player, so every part of the game has been seen;
   - look at every screenshot. A person would notice a floating prop, a blank card, a wrong sprite, text that runs off a box; so must you.
2. **Round A, now** (the live site as it is today): eight games across kinds and new concepts. Cover at least: two city open worlds of different flavour, two survival or adventure open worlds in settings the engine has not been measured on, a side-view action or precision game, a top-view dungeon or adventure, a wave or arena game, and one prompt that asks for something at the edge of what the engine makes. Vary camera, length, mature or not, and difficulty. No prompt names an existing game's characters or world.
3. **A doc per game** in `docs/study/2026-12-14/<slug>.md`: the prompt and answers, how generation went (time, cost, what was cut), the playthrough stage by stage, and every issue with a severity (blocker, major, minor, polish), the area (sim, worldgen, verify, pipeline, runtime, assets, web, server), evidence (state, screenshot, steps to reproduce from the game id and seed), what should have happened, and a first guess at the cause. Also what worked well. Small WebP evidence images go in `docs/study/2026-12-14/img/`.
4. **GitHub issues**: one per distinct defect, deduplicated across games, with the evidence and the reproduction, labelled by area and with a label for this study, plus one tracking issue per round that lists them. Send the lead the list grouped by area; the lead routes each group to the stream that owns the code.
5. **Round B, after the first milestone deploy** (the lead will say when): 12 to 15 new games on the live site that use what this round built: a chosen difficulty at each level, controls edited on the sheet, a model choice other than the default for some, each game revised after generation with one to three edit prompts, play recorded by the tracking system, references reused as the gallery fills. Same playthroughs, with the human-like bots; same docs and issues.
6. **Root causes** in `docs/study/ROOT-CAUSES.md` (the path `docs/feedback/ACCEPTANCE.md` names), written with the fixing streams: for every issue the symptom, the real cause (not the nearest symptom), the fix, and the check that now catches it (a verify code, a test, a compile repair). A fix without such a check is not done.
7. **Round C**: replay what was fixed on the games that showed it; regenerate where the pipeline was at fault; report what is still wrong.

## How to staff it

One worker per game for playthroughs (Opus), briefed with the harness and the standard of evidence; you review, deduplicate and file. Keep the number of headless browsers on your machine at one unless you have measured two. If you need more machines for round B, ask the lead.

## Interfaces

- **Every stream** receives issues from you through the lead. **I (art)** wants to hear about pictures that looked wrong; **G (difficulty)** about fights and timers a person could not manage; **C (mechanics)** about handling that felt off; **H (telemetry)** wants your real-player sessions recorded once its collector is live.
- You are the only stream that makes games on the live site.

## Acceptance

- Every game of every round has its doc; every distinct defect has an issue; every issue ends with a root cause and a check, or is listed as still open with the reason.
- A table in this doc per round: games, time and cost to make, what the build cut, issues by severity and area. Round B's table against round A's is the measure of this whole round.

## Notes and log

### Design (2026-12-14, written in the first hour)

**What the stream builds.** A harness in `scripts/study/` with four steps, each a script that reads and writes one folder per game (`study-runs/<round>/<slug>/`, not committed: it holds bundles, screenshots and the edit token), and a doc per game written from what the steps recorded.

| Step | Script | What it does | What it writes |
|---|---|---|---|
| Make | `make.mjs`, `make-round.sh` | Creates the job through the site's HTTP API exactly as the web app does (intake, the sheet's answers on top of intake's defaults, optional plan review with change requests, polling), then fetches the game record and bundle. A rerun resumes and never spends a second daily slot. | `intake.json` (the sheet as offered), `plan-N.json`, `timeline.jsonl` (every status and stage change with times), `job.json`, `state.json` (answers sent, answers the sheet did not offer, cost, `changes`), `bundle.json`, `assets.json`, the title card |
| Read | `inspect.ts` | Static reading of the shipped bundle: `verify()` on the stored spec, `plainTextIssues`, a readable text dump, the asset table (which slot got which picture, which fell back), the mission and stage list. | `inspect.md`, `inspect.json` |
| Bot play | `botplay.ts` | Plays the whole game in Node. Regional games: the playtest bot at low, mid and high skill on several seeds, with time, falls and stuck points per region and per boss. Open worlds: every mission in story order as one chain, then each side mission, saving the sim state at the start of every mission and stage for the browser step. | `botplay.json`, `botplay.md`, `states/<mission>-<stage>.json` |
| Real player | `play-live.mjs` | Headless Chromium on the live play page (`/g/<id>`, the creator's token put in the browser's storage as the site does). Follows the on-screen guide with keyboard input like a person: reads `guide`, the tracker and the waypoint from the player's own state, walks, jumps, fights, talks, drives. A screenshot at every beat (title, briefing, each new stage or mission, each fight, each fall, each card, the ending), console errors, failed requests, and a DOM pass for HUD boxes that overlap or text that overflows its box. For open worlds it also starts each mission from the state the Node run saved (through the player's own `sim.inject`), plays its opening and key moments, so every mission has been seen in the real renderer. | `live/NNN-<beat>.png`, `live/log.jsonl`, `live/report.md` |

Measured before designing: the live play page loads in headless Chromium through the workspace proxy in about five seconds, and the production player exposes its controller on `[data-gen-player].__genPlayer` (state, world, sim), so no site change is needed to drive or inspect it.

**Contract touches.** None. The harness reads `@gen/spec`, `@gen/verify`, `@gen/worldgen` and `@gen/pipeline` (text dump) and changes no package. If the bots or the player need a hook, it is asked of the stream that owns the file, through the lead.

**Round A games** (configs in `scripts/study/rounds/a/`; eight is the site's daily limit per IP, and a slot is spent at intake whatever happens after):

| # | Slug | Kind | What it varies |
|---|---|---|---|
| 1 | `ringside-couriers` | City open world on an orbital station, hover-bikes | Sci-fi city, chase camera, roomy, plan review with one change request, mature themes found but not confirmed |
| 2 | `cannery-row` | City open world, 1930s harbour crime | 18+ confirmed, overhead camera, compact, tough |
| 3 | `ice-shelf` | Survival open world, arctic | First person, hunger, animals, fishing, plan review |
| 4 | `sky-shepherd` | Open adventure, floating islands, mounts | Relaxed, sprawling, chase camera, taming and riding, no guns |
| 5 | `clockwork-mouse` | Side-view precision platformer | Quick, tough, abilities, a boss |
| 6 | `drowned-archive` | Top-view town and dungeon | Push blocks, keys, a shop, rescues, a boss |
| 7 | `pumpkin-watch` | Wave arena, automatic attacks | Level-up choices, quick, a last-wave boss |
| 8 | `hotel-heron` | Edge: a detective mystery with no fighting | Clues, lies, an accusation that decides the ending; plan review |

**Order and staffing.**
1. Games are made two at a time from the first minutes (generation needs nothing from the harness).
2. Two Opus workers build the harness in parallel, each in its own worktree: one the Node side (`inspect.ts`, `botplay.ts`), one the browser side (`play-live.mjs`). The stream lead wrote `make.mjs` and reviews and merges both.
3. One Opus worker per game runs the playthrough with the harness and writes `docs/study/2026-12-14/<slug>.md`, up to four at a time; the browser gate (`scripts/heavy.sh --browser`) keeps headless browsers to what the machine holds. The lead looks at the screenshots again, deduplicates across games, files the issues (labels `study-2026-12-14` and `area:<package>`) and the round's tracking issue, and sends the lead session the list grouped by area.
4. While waiting for milestone 1: harness improvements found in round A, round B's prompts and configs (difficulty, controls, model choice, edit prompts), `docs/study/README.md`.

**Decisions.**
- The games are made through the HTTP API, not by driving the make page in a browser. Reason: it is the documented contract, it is exact about times and answers, and it leaves the one headless browser free for play. Consequence: no screenshots are uploaded for the build's visual check, so that check is skipped for round A games (the server skips, never fails). The make page itself is walked once by hand-script in round B, where the new sheet sections need a look anyway.
- An answer the sheet does not offer for a prompt keeps the sheet's default and is recorded, because a person could not have picked it either.
- Round A games stay unpublished unless a doc needs a public link; the gallery is stream F's subject and automatic publishing arrives with milestone 1.
- The raw run folders are not committed. Each game's doc carries the ids (job, game, seed), the cost, the timeline and small WebP evidence, which is enough to reproduce from the CDN bundle.

### Spend

| When | What | USD |
|---|---|---|
| 2026-12-14 | Round A, eight jobs on the live site (seven games, one failed build) | 11.28 |
| 2026-12-14 | One local stand-in run of the failed arctic prompt (`gen.ts`, no images) | 1.60 |
| | **Total** | **12.88 of 100** |

### Log

- 06:49 UTC: first two round A jobs started on the live site.

- 07:08 UTC: all eight round A jobs finished (two at a time, 79 minutes of slots spent in 19 minutes of wall time).

### Round A: generation

| # | Slug | Title | Result | Build time | Cost | What the build changed |
|---|---|---|---|---|---|---|
| 1 | `ringside-couriers` | Rain Courier | done, city, 3D, chase | 417 s (with one plan revision) | $2.28 | 4 missions simplified |
| 2 | `cannery-row` | Fog and Rye | done, city, 3D, overhead, 18+ | 293 s | $2.20 | 1 mission simplified |
| 3 | `ice-shelf` | (none) | **failed** after 583 s in the open-world repair ladder ("Keeping the story's start and end"), generic error to the creator | 583 s | $2.12 | no game |
| 4 | `sky-shepherd` | Woolwind | done, open adventure (`core`), 3D, chase | 277 s | $1.43 | 7 changes |
| 5 | `clockwork-mouse` | Tick Tock Climb | done, side, 2D | 175 s | $0.86 | 4 changes |
| 6 | `drowned-archive` | The Drowned Archive | done, top, 2D | 159 s | $0.55 | none |
| 7 | `pumpkin-watch` | Straw Sentinel | done, top, 2D | 84 s | $0.79 | none |
| 8 | `hotel-heron` | Pearls in the Snow | done, top, 2D | 133 s | $1.04 | 2 changes |

Limits measured: all eight jobs were accepted from this machine (the eighth was not refused, so no other session shares this IP's counter today); a slot is taken at intake. The failed job ran from 06:54 to 07:04 UTC; the lead's redeploy of unchanged code ran 06:53 to 06:56, before this job's build phase began (06:56:35), so the failure is counted as a real one: the ladder ran out of rungs or time on a survival world in a setting the engine had not been measured on. It cannot be re-made today (no slot left); it is re-made first in the next UTC day.

### Evidence (rows of docs/feedback/ACCEPTANCE.md owned by J)

| Row | What was run | Result | Where |
|---|---|---|---|
| 4.2 | Round A: eight jobs on the live site through `scripts/study/make.mjs` | Seven games, one failed build; table above. Round B (at least 12 on the code that ships) not started | `scripts/study/rounds/a/`, this doc |
| 4.3 | Round A: `botplay.ts` on all seven games, and `play-live.mjs` on the live play page for all seven (continuous from a fresh start, then stitched from saved states) | The bots finish all seven. In the real player four of seven have a full playthrough from a fresh start by play alone (Tick Tock Climb 37 s, Pearls in the Snow 181 s, The Drowned Archive 175 s, Straw Sentinel 133 s); the three open worlds were played for 305 to 456 simulated seconds each without reaching the ending, which is stated in their docs | `docs/study/2026-12-14/data/<slug>/botplay.md`, `live*/report.md`, `log.jsonl`; the table "Round A in the real player" below |
| 4.4 | Round A: one doc per job, eight docs (the failed build included) | 115 findings | `docs/study/2026-12-14/<slug>.md` |
| 4.5 | Round A: findings deduplicated and filed with `scripts/study/file-issues.mjs` and `post-additions.mjs`; every doc entry links its issue | 124 issues: #33 to #122 from the written pass, #124 to #157 from the real-player passes; tracking #123; 49 comments on earlier issues | `docs/study/2026-12-14/ISSUES-A.md`, `issues-a.json`, `issues-a-additions.json` |
| 4.6, 4.7 | Root causes collected from every stream; each entry's named test run on the round's base commit (`scripts/study/prove-causes.mjs`) | 73 entries: 49 fail on the base (proved), 23 need code the fix added (their own class; base-seam checks since delivered by F, I, B and G), 1 passes on the base (#97, not proved). Milestone 1 tree `065061ef`: 51 issues fixed whole, 14 in part, 47 not in it. To rerun at the close | `docs/study/ROOT-CAUSES.md`, `PROOF.md`, `2026-12-14/CHECK-AFTER-DEPLOY.md` |

### Rulings from the design review (docs/feedback/reviews/design-review-1.md, received 07:38 UTC) and what changes

- **32, comparability.** Round B re-makes round A's eight prompts with the same answers on the new code and adds new prompts up to 15; round A's stored bundles are also replayed on the new build. A playthrough counts as full only when it is continuous from a fresh start; a run carried forward from saved states is labelled "stitched" in the game's doc and its table row, and does not count as a full playthrough.
- **19, make games as people do.** Round A went through the HTTP API, so its builds skipped the visual check that needs the creator's screenshots (a decision recorded above, now reversed). From round B on, games are made through the make page in a headless browser (`scripts/study/make-web.mjs`, to build before milestone 1), which uploads the screenshots as a real creator's browser does. `make.mjs` stays for resuming and for reading jobs.
- **4, automated play is marked.** Once stream H's header field for automated browsers is deployed, `play-live.mjs` sends it; the harness never hides that it is automated.
- **9, replay after each deploy.** `scripts/study/botplay.ts` is run on every published game (the two older ones included) after each deploy, and any game that no longer passes is reported.
- **18, tokens.** Edit tokens stay in `study-runs/` only (`secret.json`), never committed.
- **31.** Stream D pins `[data-gen-player].__genPlayer` with a runtime test; the harness depends on it.

### The web maker and the visual check (measured 07:45 UTC)

`scripts/study/make-web.mjs` drives the site's own pages (home form with the access code and the model switch, the design sheet, the plan review, the progress screen) and keeps the same files as `make.mjs` plus a screenshot of every page. Walked end to end twice against a local site with the fixture pipeline (an open world with one plan change; a side-view game).

Limit found: the progress screen renders the draft off screen and uploads three screenshots for the build's visual check; the server waits `SHOTS_WAIT_MS` (25 s) for them. In headless Chromium with software WebGL the player needs 35.6 s to produce them for the 2D reference game (`player-check.mjs --engine real`, `onShots: 3 shots in 35634ms`), and more for a 3D open world, so no upload arrived in either local run and the check was skipped exactly as it is through the API. A real browser with a GPU does this in a few seconds. So ruling 19 is met in form (the games are made through the pages) but the visual check still will not run for the study's games unless the live stack waits longer (about 90 s would cover 2D and probably 3D) or the screenshots come from a machine with a GPU. Asked of the lead; until then each game's doc says whether its screenshots were uploaded (`state.json` `shots`).

### Round A: what the written study found (part 1: spec, text, pictures, bot play; before the real-player pass)

| Slug | Title | Issues | Blocker | Major | Minor | Polish | The worst of it |
|---|---|---|---|---|---|---|---|
| `ringside-couriers` | Rain Courier | 24 | 0 | 4 | 14 | 6 | Stages pass themselves; the ending choice can never be offered; the Spire is open from the start (win in 130 s); the chases were cut |
| `cannery-row` | Fog and Rye | 18 | 0 | 4 | 9 | 5 | Stages pass themselves; a mission points at the player's own warehouse; police and gangsters drawn swapped; "tough" plays gentle |
| `ice-shelf` | (failed build) | 5 | 1 | 2 | 2 | 0 | No game after 583 s and $2.12; no reason kept |
| `sky-shepherd` | Woolwind | 18 | 1 | 5 | 10 | 2 | The finale does not win, a boss fight follows in a "no fighting" game; no islands; goats drawn as horses |
| `clockwork-mouse` | Tick Tock Climb | 14 | 1 | 3 | 6 | 4 | A climb through rooms shipped as one flat boss arena |
| `drowned-archive` | The Drowned Archive | 9 | 1 | 2 | 5 | 1 | One talk passes two stages: won in 76 s without meeting a boss; every lock removed without a word |
| `pumpkin-watch` | Straw Sentinel | 10 | 1 | 3 | 5 | 1 | One wave and the boss, won in 47 s before the first level-up; nothing to defend |
| `hotel-heron` | Pearls in the Snow | 17 | 2 | 4 | 9 | 2 | Any accusation wins; searching rooms early softlocks |
| | **Total (before dedup)** | **115** | **7** | **27** | **60** | **21** | |

Every game the bots "won" has at least one way it is not the game that was asked for, and five of seven can be finished without their main content. The bots pass because a stage that completes itself is a pass.

### What round B and round C must look for (fixes reported by the streams; issues stay open until seen in a new or replayed game)

| Issue | Stream | Reported fixed in | What to see in a new or replayed game |
|---|---|---|---|
| #112 | F | 694f5d84 | The stage list never shows "Writing, casting and painting" running once playtests begin |
| #113 | F | ae241ad2 | A job started with plan review shows the design stage running with a note while the plan is written |
| #48 | F | a34e3a11 | A game the ladder changed lists what was lost (opened locks, cut cast, eased fights, renames) |
| #47 | F | 9cb6512, 2d6edb11 | A failed job shows a sentence for its kind of failure; `GET /api/jobs/:id` carries `failure`; an operator can read the build record |
| #35 | L | (in progress) | Found in 30 of 34 stored regional games, not three; the fix is an engine rule, so round A's regional games play their second stage for real after the deploy: replay them |
| controls sheet | D | (in progress) | Summary names the nearest preset ("Arrow keys, 1 change"); the status says where a displaced key went; "R Shift" label |
| #90, #91 | C | 4cbfe7e, 021dda8 | Woolwind: a ridden goat is "Ride to"; riding over a doorway does not enter. Driving also changed (acceleration, rolling, wall deflection, wrecks stay; chase and first-person cameras follow the car's heading): send handling findings from the real-player pass to C |
| #49 | D | 90647ec, 96b6384 | A game whose sheet said no fighting ships with no fight or the job fails with a plain sentence; every other unmet promise is one line at the top of `Job.changes` ("You asked for X; the game has Y, because Z"); the shipped report keeps checklist misses as errors. The controls sheet's summary reads "Arrow keys, 1 change", the status names where a displaced key went, with Undo (c7b7c09e) |

### Browser time (10:30 UTC)

The machine's gate allows two headless browsers. Measured speed under software WebGL: 2D 0.27 of real time, 3D open worlds 0.12 to 0.13. One open world needs about 40 wall minutes for five simulated minutes, so the three round A open worlds cannot each have a continuous run to the ending, a stitched pass and a re-run today on one machine. Order chosen, by deadline: (1) the Heat Run "before" car-wreck run, which must finish before the Milestone 1 deploy reaches the site (acceptance row 2.2); (2) the local end-to-end test of the hardened round B runner, which round B waits on; (3) the stitched passes of Fog and Rye and Rain Courier (running); (4) Pearls in the Snow (running), then Woolwind. The queue that would have started Woolwind next was stopped after its current game for (1) and (2). A request to run a third browser outside the gate was refused by the session's permission rules, correctly: the gate is the machine's limit. Round B's real-player passes go to other machines for the same reason.

### State at 11:00 UTC

- **Issues:** 112 filed (#33 to #122 from the written pass; #124 to #145 from the real-player pass), tracking #123, 30 comments on existing issues from the real-player pass. Owners K, L, F, D, G, I, B, C, and nine runtime issues labelled `stream:R` for the lead to route. Six issues closed early by a stream were reopened; an issue closes when its row in `docs/study/2026-12-14/CHECK-AFTER-DEPLOY.md` is ticked.
- **Root causes:** `docs/study/ROOT-CAUSES.md`, 67 entries covering 68 issues, each with fix, check and rule. Milestone 1 (integration tip d0c4776b) carries 24 fixes whole and 7 in part of 91; the list is the top section of the checklist.
- **Round A in the real player:** Tick Tock Climb: full playthrough, 37 simulated seconds. The Drowned Archive, Straw Sentinel, Pearls in the Snow: not full (docs say what stopped each: partly the game, partly the script); re-runs with the improved script are queued. Fog and Rye: 305 s continuous by play alone, four quests, ending not reached in the budget; stitched pass running. Rain Courier, Woolwind: queued.
- **Harness:** `make-web.mjs`, `revise.mjs`, `controls-save.mjs`, `make-round-web.sh`, `keep.sh` (round B, tested end to end against a local site at c48a04a9); `play-live.mjs` with the game's own key bindings, wall-aware walking, hunting in shut rooms, a person-like reaction to telegraphed attacks, real-death counting, a HUD-over-card check, the car-wreck scenario with close-ups; `play-queue.sh`.
- **Product change handed in:** the "started" signal for the visual check's screenshots (Milestone 1).
- **Acceptance row 2.2:** the Heat Run "before" record is in `docs/study/2026-12-14/heat-run-wreck/before/`.
- **Spend:** $12.88 of $88 (the share after $12 moved to stream L).
- 12:00 UTC: Woolwind's saved-state pass is held back (its queue was stopped after the continuous run) so the wreck scenario's browser test and the after-deploy checks get the next free slot.

### Round A in the real player (state at 12:30 UTC)

The live play page in headless Chromium, keyboard and mouse only, following the on-screen guide. "Continuous" is from a fresh start with no injected jump; only a continuous run that reaches the ending counts as a full playthrough. "Stitched" runs start each mission from the bots' saved state and are labelled so in the docs. The script reacts to a warned attack after 0.35 s and cannot plan ahead.

| Game | Asked | Full playthrough | Continuous run | Deaths, with place and cause | Bosses: won on the first try? | Stitched pass |
|---|---|---|---|---|---|---|
| Tick Tock Climb | tough | yes | won at 37 s | none | Brass Owl: yes, in 22 s (too easy for tough: #124) | all states seen |
| Pearls in the Snow | relaxed, no fighting | yes (second run; the first stalled on the script's walking) | won at 181 s | none; 66 and 84 of 100 health lost to the Bell Hound at the cellar door (#127); three spike touches | no boss | reached stage 7 of 8 |
| The Drowned Archive | standard | yes (second run; the first stood at a shut door) | won at 175 s by talking to Wren (#35) | 1: Drowned Stacks, Ink Well room, a Shelf Lurker at 0.3 tiles | no boss met: the game ends before the Ink Warden (#35, #54) | won with 5 injected jumps |
| Straw Sentinel | standard | yes (second run; the first never beat the boss) | won at 133 s, wave 4 of 9 | 1: the Stag, 1.2 s after a warned ring of bones, the Stag 8.7 tiles away | Harvest Moon Stag: no: first life lost at 42.7 s with the Stag under half health, reset to full (#125), second life won with 6 of 100 health | 3 deaths, 2 jumps |
| Fog and Rye | tough | no: 305 s, 4 quests, act 2 | budget ended | none; 1 arrest (a patrolman, 3 hits of 12) | boss not reached | 5 of 13 missions seen in full, 5 in part, 3 not (the finale among them) |
| Rain Courier | standard | no: 413 s, 3 quests, act 1 | budget ended | none; 1 arrest at 29 of 100 after a 2-star chase on foot | boss not reached | running |
| Woolwind | relaxed, no fighting | no: 456 s, 1 quest | budget ended | none; 2 hits of 3 from Thistle Hoppers | boss not reached | not yet run |

Four of seven games have a full playthrough. The three open worlds do not: at 0.12 to 0.19 of real time one 40-minute run covers five to eight simulated minutes, and the script walks where a person would ride. Their written and bot findings stand; what the real player added is in each doc. Issues filed from the real player so far: #124 to #157 (34), and 49 comments on earlier issues.

### Round A's stored bundles replayed by the bots on the Milestone 1 code (13:05 UTC, review ruling 9)

`scripts/study/botplay.ts` and `inspect.ts` on the seven bundles exactly as stored (no rebuild, no repair), on `main` at `a93d2e8e`. Reports: `docs/study/2026-12-14/data/<slug>/botplay-m1.md` and `inspect-m1.md` beside the first run's.

| Game | First run (the code of that morning) | On Milestone 1 | What changed, and which issue it shows |
|---|---|---|---|
| Tick Tock Climb | 3 of 3 skills won on the play seed, 0 deaths | the same | nothing: its faults were in the build, not the engine (#38, #124) |
| The Drowned Archive | 3 of 3 won in 1:11 to 1:16, 0 deaths, no boss met | 1 of 3: low lost (5:17, 4 deaths), mid lost (5:06, 3 deaths), high won (3:49, 1 death) | the greeting no longer passes two stages (#35 fixed in the engine), so the Ink Warden is fought, and the stored game's boss, never balanced because never met (#54), beats the low and mid bots |
| Straw Sentinel | 3 of 3 won in 0:47 to 0:49 | 3 of 3 won in 2:30 to 2:37, 0 deaths | the waves are really played now (#35); about three times the length |
| Pearls in the Snow | 3 of 3 won in 1:22 | the same | nothing in the bots' path |
| Fog and Rye | story 10 of 10 in one chain; 8 stages passed the tick they began | story 9 of 10 in the chain (the finale broke the chain and won from its planned start); 1 such stage left | talk and reach stages are played (#39); verify reports `playtest.open_stage_unplayed` once |
| Rain Courier | story 10 of 10; 7 such stages | story 10 of 10; 4 left; verify reports the code 3 times | #39 in part: the warning names what is left |
| Woolwind | story 10 of 10, side 1 of 3; 6 such stages | story 10 of 10, side 3 of 3; 3 left; the code 2 times | #39 in part; both timed side activities now pass |

Read with care: these are the old bundles on the new engine. A stored game can get harder or longer on a new engine (The Drowned Archive), which is what the republish check is for; the two published games were checked and republished by the lead, the study's seven are private drafts.

### Woolwind, second continuous run with the travel rule (13:08 UTC)

286 sim s, 0 quests, 0 deaths, gave up at "Tame a Cloud Sheep in the Blossom Terraces" (first run: 456 s, 1 quest). The travel rule worked: the script got on the Bramble and reached the terraces by 205 s (first run 238 s on foot). It then sat mounted 7 to 16 tiles from the sheep for 80 s: the script does not get off a mount for a step done on foot, and the HOW line ("walk up slowly and press E") does not say to get off either. Counted as a harness limit (open item: dismount when the step's target is an animal or a person and the mount is within reach), with the missing "get off first" in the HOW line noted on #90. The run walked into the stall's house again (#159) and showed the riderless mount again (#158). Not a full playthrough.

## Round B (started 13:23 UTC)

The lead's machine made eight games through the site's pages on the Milestone 1 build (data on the integration branch at `7142a686`, folder `docs/study/2026-12-14-b/`). Spend, from the job records: $11.84 (counted against the round by the lead; listed here so the stream's total stays whole).

| Slug | Game | Result | Cost | Note from the job |
|---|---|---|---|---|
| cannery-row | Fog and Rye `rpcrzhsdpczbrktn` | published v1 | $2.60 | 2 missions made simpler; visual check 0 of 1 |
| ringside-couriers | Rain Ring Courier `py2vam2ki6zbnduu` | published v1 | $2.82 | 4 missions made simpler |
| ice-shelf | Last Light Ice `aga5muf6ksydf9gb` | published v1 | $1.42 | 3 missions made simpler, 2 ways opened (failed in round A) |
| pumpkin-watch | Straw Sentinel `jxkh2ypzuwx9u2r3` | published v1 | $0.75 | boss renamed; "average player beat the Stag on the first try, about 3 minutes" |
| clockwork-mouse | Tick Tock Climb `pkui4nxjqzkerj8t` | published v1 | $0.74 | tough: "practised player beat Brass Owl on the 4th try, about 7 minutes" |
| drowned-archive | The Drowned Archive `ecdsffnywgtx937j` | published v1 | $0.56 | "average player beat Ink Warden on the first try" |
| sky-shepherd | none | FAILED, 453 s | $2.13 | unproven; "Something went wrong" (#169, #171) |
| hotel-heron | none | FAILED, 145 s | $0.82 | softlock, core lost; sentence blames hazards (#170, #172) |

Decisions and rulings (lead, 13:23): no other machine makes games; the seven held-back concepts and sky-shepherd are made after 00:00 UTC on the Milestone 2 build as round C (config changes proposed by 21:00 UTC). The scripts' "another machine" wording is changed to "another day". Play shares, 60 minutes each with `play-round.sh`: J ringside-couriers and drowned-archive; C cannery-row; G clockwork-mouse; D pumpkin-watch; I ice-shelf. An old draft stays a draft through saves and revisions (so #168 is about the word "published" only).

Round B issues: `docs/study/2026-12-14-b/issues-b.json`: #169 (K), #170 (L), #171 (F), #172 (L) filed at 13:35. On this machine: the written inspection and the bots on the six games (`study-runs/b/`, reports copied to `data/<slug>/`), and the two real-player runs.

### Round B: the study's bots on the six games (13:55 UTC)

`botplay.ts` with the shipped balance, play seed and seeds 1 and 2, three skills; `inspect.ts`. Reports in `docs/study/2026-12-14-b/data/<slug>/botplay.md` and `inspect.md`.

| Game | Play seed | All seeds | Compared with round A |
|---|---|---|---|
| The Drowned Archive | 2 of 3 won: low lost at the Ink Warden (5:33, 4 deaths), mid 4:13 with 2 deaths, high 3:19 | 7 of 9; 14 deaths, 12 of them in the Deep Vault | round A: won in 1:12 with no boss met. Now a real game of three to six minutes with a boss; the low bot gives up after 2 boss attempts |
| Straw Sentinel | 3 of 3 won in 2:29 to 2:44, 0 deaths, 16 to 72 damage | 9 of 9, 0 deaths | round A: 0:48. Now the waves are played (75 to 116 kills); standard plays easy for the bots |
| Tick Tock Climb (tough) | 0 of 3: every skill lost to the Brass Owl after 2 attempts, 5:38 to 6:59 | 0 of 9 (seeds 1 and 2 build other worlds and stop on jumps; not the shipped world) | round A: one flat arena won in 37 s. Now three regions with a climb, and tough is tough (the build's practised player needed 4 tries; the bot here stops at 2) |
| Rain Ring Courier | story 10 of 10 in one chain, side 2 of 3, 1 death; every stage seen | | round A: 7 stages passed the tick they began; now none in the story |
| Fog and Rye | story 10 of 10 in one chain, side 3 of 3, 0 deaths; the finale's second stage not seen active (1 of 2) | | round A: 8 such stages; now 1, in the finale |
| Last Light Ice | story 10 of 10 in one chain, side 3 of 3, 0 deaths; stage 3 of the_frozen_wreck not seen | | round A: failed to build |

To look at in the real player: the finale of Fog and Rye (its last stage), the_frozen_wreck's stage 3, whether Tick Tock Climb can be won by a person at all, Straw Sentinel's difficulty.

### Round B play shares received (19:45 UTC)

- **C, Fog and Rye** (`8b2f8cb8` on -mechanics; copied to `docs/study/2026-12-14-b/data/cannery-row/live/`): 505 sim s in 60 min, 2 quests, 4 deaths, ending not reached. C's notes: E goes to the wrong person beside Nell (Knox takes E; C fixed it on its branch in `e6e3bcfd`); the starting Revolver is empty, "0/10 | 0", and the first fight mission killed the player three times (#130 again on the new build); the fourth death has no death text (#134's class); the Liquor Truck is parked at the tavern door, walking to it took the player inside twice and 56 s (new; C's, not fixed); destruct events fired with stage and cause, no wreck in the run; HUD cuts and the act chip over a dialogue (#140, #141).
- **G, Tick Tock Climb** (`3aa6214f` on -difficulty; copied to `data/clockwork-mouse/live/`): 286 sim s in 60 min (0.08 sim s per wall s), Brass Owl never met. Deaths: 57.7 s Tick Beetle in Clock Base; 166.4 s Clock Base with no death text; 227.2 s spikes in the Gear Works after being put back on safe ground 11 times at 73,17 between 215 and 229 s, health 49 to 4: the put-back spot seems to sit in or by the spikes (new, for C and L). G's scripted Bit Bounce fight with every tall-boss floor: 0 of 99; by the sim's own source the boss body deals 62 to 83% of the damage.

A container restart at about 14:50 UTC stopped this session for five hours; the four workers and both browser runs (Bit Bounce fight log, Heat Run wreck from 0.35) were restarted from the beginning at 19:41.

### Wording rule (lead, 20:44 UTC)

A finding that is not on the game's play seed is said as "on two other worlds of this spec" (or "on seed N, not the shipped world") in every summary, never as if on the shipped game: a fault on the world people get is a blocker, one on a world nobody gets is a robustness note. (Occasion: Tick Tock Climb v2's Gear Blade, which stops every bot on seeds 1 and 2 only, was summarised to the lead without the qualifier.)

### Live confirmation of the harness fixes (20:05 to 21:00 UTC)

- **Getting off for an on-foot step (Woolwind, from `a_goat_named_barley-3`, 30 min):** the sheep was tamed and "A Goat Named Barley" finished at 137 sim s (the first live pass sat mounted beside the sheep for 80 s and gave up). New fault found right after: on the way to Granny Wren a stall dismount at 14.6 tiles was followed by a ride fetch, 76 mount/dismount rounds at Wren's Cottage. Fixed in `act.mjs` (once off for a target, walk the rest), with a check in `act-check.mjs`; not yet rerun live.
- **The walker (Rain Courier, `word_from_the_tower` and `two_crews_one_route`, 90 s each):** 0 stuck points (the stitched pass had 2 at the same missions, at Tock and Vesh); neither mission passed inside its 90 s; no back-off was needed. Counted as fixed for the stuck case.
- **Play size:** 2.65x more play per wall minute at 640x360 than at 1280x720 overall (2.8x while playing); recommended for every coverage run.

### Survival verbs, first live run (Last Light Ice, 20:52 UTC, 640x360)

438 sim s in 12.5 wall min. Through the game's own crafting and build screens: 4 Planks (2 presses), the Workbench, 4 more Planks, the Workbench placed (23 cells tried, 1 move). Stopped at "Make a Salvage Pick at your Workbench.": the craft screen said "Needs a Workbench nearby"; the walk back to the placed Workbench stuck 11 tiles from it and drifted away; gave up at 431.6 s. Stream I's run stopped at "Make 4 Planks." at 216 s. Fix in progress (walk to a free cell next to a placed block); the lead's proof (the first three missions) is not reached yet.

### Survival verbs, second live run (Last Light Ice, 21:20 UTC, first person, 640x360)

900 sim s in 26 wall min (the run's sim limit): 2 quests done (Scrap and Driftwood; Walls Before Dark), 7 quest stages, 0 deaths, 0 stuck points; stopped at the first step of the third mission (Holes in the Ice: "Reach the Fishing Holes in the Drift Fields."). Through the game's own screens: Planks, the Workbench (made and placed twice: the second is a waste, to fix), the Salvage Pick, 4 Plank Walls placed (30 cells tried, 2 moves), 2 Torches made and placed. The lead's proof asked for three missions: two are proven; the third needs a longer run. Data: `docs/study/2026-12-14-b/data/ice-shelf/live-survive/`.

### Owed after the Milestone 2 deploy (lead, 21:59 UTC)

- Heat Run v2 wreck proof for stream B on the live site: a car, by day and at night; the blast frame and three more from the destruct event, +1.5 s, +30 s, one frame each at dented, smoking and burning; the settling pair: the husk within 5 s of the blast in the chase camera by day beside the car just before it. Harness change in progress (blast hold from the event tap, car target, day/night).
- The edit reruns (`docs/study/2026-12-14-b/EDIT-RERUNS.md`), round C's eight games, the replay of every stored game.
- The boss table with the rule on after stream G's balancer commit (a second table, re-balanced boss).

### Round C edit tally (16 Dec 07:31 UTC)

11 requests so far on round C's games: 4 published (paper-fox v2 and v3, dry-gulch v2, sunken-library v2), 7 not (dry-gulch "posse gives up sooner" and oasis-keepers "sandstorms" unsupported; kitchen-titans "a fourth boss" unproven; tide-knight "a shop" unsupported for a seller name (#264) and "darker caves" unproven (#265); redline-canyon both refused for the Patrol Spotters line (#263)). None of the 7 counted against the creator's three; the four held ones cost $0.22 to $0.86 each (#266). Of the 4 published, 3 changed what was not asked (#255 to #257).
