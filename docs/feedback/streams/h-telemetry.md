# Stream H: how people really play, recorded and fed back

Branch `claude/dazzling-turing-xmvez6-telemetry`. Budget share: $1. Request 7 in [../../FEEDBACK.md](../../FEEDBACK.md).

## Goal

"For every game ever created by any user, implement a tracking system for their movements, where they get stuck, what parts they play through multiple times, what missions they get stuck on, etc. and store this in the codebase in files so that future games can be improved based on this feedback (this shouldn't be personalized to each user, but rather just we need a way to collect human data on how these games are played)."

## What exists today (starting points; check them)

- The player: `packages/runtime` (`GamePlayer`, the fixed-step loop, the HUD store); the sim emits `SimEvent`s and exposes `SimState` with the quest tracker, the guide's next step and target, areas and positions (`packages/spec/src/sim.ts`). Nothing about play reaches the server today.
- The API: `packages/server/src/handler.ts`, storage adapters in `storage/` (DynamoDB and S3 on AWS, files locally), guards in `guards.ts`. The stack: `infra/stack.yaml`; the bucket is served publicly through CloudFront, the table is private. Workflows that act on production with the repository's AWS secrets: `.github/workflows/ops-request.yml`, `deploy-aws.yml`.
- Bots that can produce realistic sessions headless: `packages/verify/src/dynamic/`.

## Deliverables

1. **The event schema** (a new `packages/spec/src/telemetry.ts`): a play session (a random id made for that play only, the game id and version, the kind of device, the difficulty, the build) and compact events: a stage or mission started and finished with times; a fall (what did it, where, during which stage); a retry or an abandon; **stuck** (no progress on the objective for a while, with where the player was, where the guide pointed, and whether they were circling, idle or far off); coarse position samples as a grid of counts per area; a region or mission entered again; a boss attempt and how it went; the "What now?" help opened (a sign of confusion); which actions were used and rebound; frame-rate bucket; quit (the last stage and time played); win. No account, no name, no free text, nothing typed by the player, no IP stored.
2. **The collector** in the runtime (`packages/runtime/src/telemetry/`): reads sim events and state, never writes to the sim, batches, sends on a timer and when the page is hidden (`sendBeacon`), within hard size limits, and never costs a frame. An off switch in the pause menu, remembered in the browser; honour the browser's "do not track" signal. Off in verification and screenshot modes.
3. **The route and storage**: `POST /api/telemetry`, open to players (no access code), validated against the schema, size-limited and rate-limited, dropping events for games that do not exist. Raw events must not be publicly readable: do not put them under a prefix the CDN serves. They expire after a set time. Local storage writes files under `.data/`.
4. **Files in the codebase**: an export that reads the raw events and writes, under `telemetry/` at the repository root: one summary per game (per stage: how many reached it, finished it, the median time, falls, retries, abandons; stuck hotspots; a downsampled heat grid per area; per boss the share won by attempt; where people quit; what was replayed), an all-games summary, **lessons** (findings across games by mechanic, objective kind, genre and difficulty, each with its numbers and sample size, as JSON and as a readable page), and the **calibration file** stream G reads (how much slower people are than the bot per kind of step, falls per boss by difficulty). A workflow runs it daily and on request and commits the files to `main` without starting CI or a deploy. Summaries are aggregates: a game with very few sessions is marked as low confidence, and nothing in the files can single out one player.
5. **The feedback paths**, each working when its file is absent:
   - G's human model takes the calibration file.
   - F's reference cards read how people fared in a game.
   - The pipeline's writing stages can receive the lessons as a short block in their retrieved context, only when lessons exist (with none, every request stays byte-identical).
   - A page or section on the site where a creator sees how their game is played (reached, finished, where people stop), if time allows.
6. **Privacy and operations** written down in `docs/OPERATIONS.md`: what is collected, what is not, how long it is kept, how to switch it off. A short notice on the play page.
7. **Tests and proof**: schema and size limits; the collector against a scripted sim; the aggregator on synthetic sessions made by running the bots headless through the collector's logic; the whole path locally (a game played in a headless browser against the local server, raw events stored, the export producing the files).

## Interfaces

- **G (difficulty)**: agree the calibration file's shape in the first hours.
- **F (gallery)**: agree what a reference card reads from a game's summary.
- **D (controls)** exposes which actions were rebound; **C (mechanics)** adds sim events that you will see without work.
- **B (visuals)** owns the renderers; the collector sits in the player shell beside them, not in them.
- **J (study)** plays the study's games in the real player; that play should be recorded like anyone's and is the first real data.
- **Infrastructure**: if the stack needs a change (a table attribute, a bucket prefix, a lifecycle rule, a permission for the export workflow), keep it small, say so to the lead before pushing, and remember the deploy user's policy is in `infra/deploy-policy.json` and only the owner can change what that user may do.

## Acceptance

- The local end-to-end proof above, with the produced files shown in this doc.
- After the first milestone deploy: a game played on the live site produces raw events, and the export workflow commits its summary to the repository.
- The player's frame time with the collector on, against off, on the reference games (headless measurements are relative, say so).

## Notes and log

(The lead of this stream writes here.)
