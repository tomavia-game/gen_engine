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
6. **Root causes** in `docs/study/2026-12-14/ROOT-CAUSES.md`, written with the fixing streams: for every issue the symptom, the real cause (not the nearest symptom), the fix, and the check that now catches it (a verify code, a test, a compile repair). A fix without such a check is not done.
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

(The lead of this stream writes here.)
