# Play telemetry

How people play the games made with gen_engine: recorded without names from the first play, shown to the owner play by play, turned into briefs a coding agent can act on, and pooled into later games once enough people have played. The formats are contracts in `packages/spec/src/telemetry.ts`; the package is described in [`packages/telemetry/README.md`](../packages/telemetry/README.md); what is kept, for how long and how to switch it off is in [OPERATIONS.md](OPERATIONS.md) ("Play telemetry").

## The path

```
play page (packages/runtime/src/telemetry: collector, queue, transport)
  -> recorder (packages/telemetry/src/record)
  -> POST /api/telemetry (packages/server/src/telemetry.ts) -> private table, 90 days
  -> telemetry-export workflow, every four hours (packages/server/scripts/telemetry-export.ts,
     packages/telemetry/src/aggregate, packages/telemetry/src/brief)
  -> telemetry/ in the repository: games/, traces/, briefs/, BRIEFS.md, probe.json, index, lessons, calibration
  -> private documents in the table -> the owner's page /play-data
  -> one GitHub issue per game with a serious finding, labelled play-data
  -> PipelineHost.playData -> prompts, verification's human model, the reference ranking (floors apply)
```

## The rules

1. **Anonymous.** A batch holds a random id made for one page load, the game and version, and events built from ids of the game's own spec, fixed words and small numbers. No account, name, free text, address or user-agent string. The id is not kept between page loads, and a committed trace carries a hash of it (`traceIdOf`), so nothing links two plays. `TelemetryBatch` is strict: a field that is not listed is refused.
2. **The player decides.** The play page says that play data is recorded and shows whether it is arriving (`data-testid="telemetry-status"`). The pause menu switches it off or on; that choice wins. Without a choice, Do Not Track and Global Privacy Control count as off. Drafts and games without an id are never recorded.
3. **Play data is a closed set.** Objective kinds and action names are checked against the vocabulary at the route. At the export every id is checked against the game version's own bundle (`sanitizeBatch`); what the game does not have is dropped. Briefs, issue bodies and lessons are written by code from those ids, fixed words and numbers. `packages/telemetry/src/aggregate/hostile.test.ts` proves it for every committed byte.
4. **A count of people is a count of address-days.** The route marks a sender address's first play of a game on a UTC day; the files add those marks up. One person on three days counts three times. Every place that shows the number says so. The address itself is kept nowhere: only a counter under a keyed hash that changes every day and expires after two.
5. **Scripted play is not people.** A browser driven by automation marks its batches `auto`. They have their own section in a game's file, are marked in traces and never count toward people, lessons or calibration.
6. **Probe plays prove the path and count nowhere.** A batch marked `probe` goes only to the probe file, never into a game's files.
7. **A game's own data starts with its first play; what feeds prompts keeps its floors.** See "The floors".
8. **Raw data is private and expires.** Raw batches live in the private table for 90 days. The committed files are the lasting record.
9. **Play data belongs to a content epoch**: the versions of a game since its last publish that was not a controls save.
10. **Play data never starts a deploy.** The export commits under `telemetry/` only, with `[skip ci]`. `TELEMETRY=0` switches collection off; `PIPELINE_TELEMETRY=0` switches its use in the pipeline off.

## What is recorded

The recorder reads the simulation: its state, its events, its guide's target and the player's inputs. It records no text. Which words reach the screen is the message director's decision (`packages/runtime/src/ui/director.ts`); a brief says from the game's own text density when the where-line is held back.

Events, in order, with `t` in seconds since the page began (time in the background left out):

| Event | What it says |
|---|---|
| `begin`, `end`, `quit`, `resume` | Play began; won or lost; the page was hidden or closed (`how`: `hidden`, `closed`) with the place, the objective and the seconds played; the player came back |
| `stage`, `stage_done`, `quest_done`, `again`, `restart` | An objective became current, was finished (seconds taken, knock-downs, reading time); a quest was finished; an area or a mission was started again; the game was restarted |
| `stuck` | A spell without progress: the tile, the objective, the simulation's guide target, where the marker goes (`gx`, `gy`, `ga`; the export marks a target outside the area's grid with `gout` and keeps the nearest tile inside), how the player moved (`idle`, `pushing`, `circling`, `far`, `wander`), the share of the time a direction was held (`mv`) and the buttons pressed most (`p`). The first after 45 seconds of play, then at doubling intervals; the open part of a spell is sent when the player leaves |
| `fall` | A knock-down: what caused it (`by`, an id from the game), the place and the objective |
| `boss` | One attempt at a boss: how it ended, the health and phase reached |
| `mission`, `help` | An open-world mission offered, started, passed, failed or given up, with the stage; the help panel opened |
| `ui`, `cam` | A panel opened (map, bag, pause and others) and for how long; a camera switch |
| `fault` | Something broke, named from `FAULT_WORDS`: a script error, a rejected promise, a lost WebGL context, a renderer that fell back or failed, audio or storage that failed |

Per batch: device, input kinds seen, renderer, screen class (`scr`), load-time class (`load`), a frame-time histogram, seconds hidden, idle and in menus, a coarse path (`path`), presses per action, rebinds, seconds per vehicle (`veh`), attacks per weapon (`wpn`), health lost per source (`dmg`), a heat grid, and how many batches the page gave up on (`lost`).

Every one of these is read by the brief (`packages/telemetry/src/brief/`) or the owner's page.

## From the page to the API

- **The collector** (`collector.ts`) waits for play to begin, then sends at 5 and 15 seconds, then every 30, and at once on `end`, on a fault and when the page is hidden or closed.
- **The transport** (`transport.ts`) numbers a play's batches (`seq`) and keeps them in a queue of at most 40 batches or 400 kB. A failed send is tried again after 2, 5, 15, 30 and 60 seconds and when the browser comes back online. On page hide the queue goes out by `sendBeacon`. The queue is also written to `localStorage` (`gx.tel.q.<play>`): what a closed tab or a sleeping phone could not send is sent by the next page that opens on the site within 24 hours.
- **An older API.** A batch refused with 400 is sent once more without the fields and events added later (`TELEMETRY_NEWER_BATCH_FIELDS`, `TELEMETRY_NEWER_EVENTS`). Add a new optional field to those lists in the release that adds it to `@gen/spec`.
- **Status.** The play page shows one of `sending`, `waiting` (queued, will retry), `refused` (the API said why) or `stopped` (switched off, a draft, an unknown game), with the counts sent, queued and lost.

## The route

`POST /api/telemetry` answers:

| Answer | Meaning |
|---|---|
| `204` | Stored |
| `200 { stored: false, why }` | Not stored, and why (`TELEMETRY_REFUSALS`): `off`, `draft`, `unpublished`, `session_cap`, `game_cap`, `duplicate` |
| `400` | Not a valid batch |
| `404`, `410` | The game does not exist or is gone: the page stops sending |
| `429`, `5xx` | Try again later |

Batches of a play are accepted in any order and each `seq` once: a batch sent twice is answered `duplicate` and counted once. A play is admitted by the first of its batches to arrive. Every answer is counted per UTC day, and `/api/health` reports `telemetryCounts` for today and yesterday: batches accepted, duplicates, and refusals by reason.

Caps (environment variables of the API, with defaults): `TELEMETRY_MAX_SESSIONS_PER_SENDER_PER_GAME_PER_DAY` 20, `TELEMETRY_MAX_AUTO_SESSIONS_PER_SENDER_PER_GAME_PER_DAY` 40, `TELEMETRY_MAX_PROBE_SESSIONS_PER_SENDER_PER_GAME_PER_DAY` 50, `TELEMETRY_MAX_SESSIONS_PER_GAME_PER_DAY` 300, `TELEMETRY_MAX_AUTO_SESSIONS_PER_GAME_PER_DAY` 200, `TELEMETRY_MAX_PROBE_SESSIONS_PER_GAME_PER_DAY` 100, `TELEMETRY_MAX_BATCHES_PER_SENDER_PER_DAY` 3000, `TELEMETRY_MAX_BATCHES_PER_GAME_PER_DAY` 6000, `TELEMETRY_MAX_BATCHES_PER_DAY` 20000. A batch is at most 24 kB, a play at most 400 batches. The first batch of a play costs eight one-unit counter writes, a later one fewer.

The sender is the leftmost `X-Forwarded-For` entry, so a caller who talks to the API directly can present any address. The per-sender caps and the address-day count resist accident, not a determined caller; the per-game and daily caps, the closed sets and the floors bound such a caller.

## The export

`telemetry-export` runs every four hours, on a dated line pushed to `telemetry/export-request`, and by hand. One run:

1. **Sends today's probe play through the site** (once a day; `telemetry:probe send`).
2. **Exports.** Reads the batches that arrived since the last run and are older than the settle window (three minutes), checks each against its game's closed set, and writes the files below.
3. **Commits `telemetry/`** in one commit.
4. **Applies the private state** (the session guard, the live copy the servers read, the owner's documents) from an outbox, only after the commit is pushed. A run that fails before the push changes nothing private, so the next run reads the same batches again. A run that fails after it is repeated safely: the outbox is applied again in full.
5. **Opens or updates issues** (`pnpm --filter @gen/telemetry issues`): one issue per game with a serious finding, found again by a marker in its body and never duplicated, its body the brief, labelled `play-data`; closed when the finding is gone. The step is a dry run that lists what it would do until the repository variable `PLAY_DATA_ISSUES` is `1`, because the repository is public and an issue quotes the game's title and objective lines.
6. **Checks the probes** (`telemetry:probe check`): every probe play sent on an earlier day must be in the probe file. If one is missing, or today's could not be sent, the run fails.

```
telemetry/
  games/<id>.json     one game's pooled numbers, from its first play
  traces/<id>.json    the newest 60 plays of people and 12 scripted ones: each with its events in order,
                      its path, its totals, which batches are missing and how it ended
  briefs/<id>.md      what is wrong in the game, worst first; with <id>.json, only for games with findings
  briefs/index.json   the worst finding of each game and trouble seen in several games
  BRIEFS.md           the same index to read
  probe.json          probe plays only
  probe-sent.json     the probe plays the workflow sent, by day
  index.json  lessons.json  LESSONS.md  calibration.json  state.json
```

The committed files name the day the export read to; the exact position is private. `state.json` and the private position are compared at the start of every run; a mismatch stops the run before it reads anything, and the workflow's `resume` input decides how to go on (`docs/OPERATIONS.md`).

## The floors

All in `TELEMETRY_LIMITS` (`packages/spec/src/telemetry.ts`):

| What | Floor |
|---|---|
| A game's file, its traces and its brief | One play |
| A game counted across games (`confidence: "ok"` in the index; lessons and calibration use only such games) | 10 sessions from 5 address-days |
| A number that crosses games (a lesson, a calibration row, the blocks verification reads) | 3 such games |
| A lesson in a prompt | The stricter check in `packages/pipeline/src/lessons.ts` |

A brief marks a finding serious when it hurt at least two sessions and a third of those that reached the place. One or two sessions are a lead, not a pattern, and the brief says how many it rests on.

## Briefs

`pnpm --filter @gen/telemetry brief <gameId>` prints one game's brief; `--all` prints the index across games. Each finding has:

- the evidence in counts of sessions ("3 of 4 sessions stalled for 90 seconds or more on ...");
- the place: quest, stage, objective, area, tile, region and the path in the spec;
- the likely cause (this game's content, the engine, or unclear) with its reasons;
- the code to read;
- a command that reproduces it: `pnpm --filter @gen/telemetry repro <gameId> --quest <id> --stage <n> --area <id> --at <x>,<y>` rebuilds the world, brings the game to that stage, puts the player on that tile and plays twice, once with a bot that knows the world and once with one that follows only the guide;
- what a fix must prove;
- the ids of the plays in `traces/<id>.json`.

Kinds of finding (`FINDING_KINDS`): `stall`, `deaths` (repeated knock-downs), `boss` (a fight people lose again and again), `mission` (failed again and again), `slow` (an objective far slower than the test player), `lost` (help or the map opened again and again), `quit`, `fault`, `performance` (poor frame rate or loading), `first_minute` (plays that end in the first minute or never begin), `unused` (buttons and weapons nobody used) and `transport` (batches that never arrived).

`skills/play-data/SKILL.md` tells a coding agent how to go from a brief to a reproduced fault, a fix in the right place and its proof.

## The owner's page

`/play-data` on the site, behind the same key as `/feedback`: whether play is arriving (today's accepted and refused batches, the last export, the last probe), the games with their plays and worst finding, and per game the brief, the funnel by objective, a map of each area with where people stalled, were knocked down and left, the bosses, and every play with its events. The API behind it is `GET /api/play-data` and `GET /api/play-data/:id` (`packages/server/src/playRoutes.ts`), which read the private documents the export wrote.

## Proving the live path

After a release, in this order:

1. `GET /api/health` answers `"telemetry": true` and has `telemetryCounts`.
2. Push a dated line to `telemetry/export-request` on `main`, in a push of its own. The run sends a probe play through the site: its annotations say `batch 0: stored`, `repeat: batch 1 sent twice was recognised as a duplicate` and `counts: health counted the batches`.
3. Wait five minutes and push another dated line. This run's export reads the probe: the probe file in `telemetry/` holds a play with today's date, and the annotation says `today's probe <id> is in the export`.
4. Open a published game with `?probe=1` added to its address, play for a minute and close the tab. After the next export the play is in the probe file and in no game's file. Without `?probe=1` the same play is in the game's traces file and on `/play-data`.

From then on the workflow fails loudly when a probe play sent on an earlier day never arrived.

## Checking it

- Tests: `scripts/heavy.sh pnpm vitest run packages/telemetry packages/server/src/telemetry packages/server/src/playRoutes.test.ts packages/runtime/src/telemetry`.
- The browser flow: `scripts/flows.sh telemetry` (a scripted play, a person's play, a lost and a repeated report, a closed tab, a connection that drops, a probe play, the export, the owner's page).
- People in trouble: `scripts/heavy.sh --browser node apps/web/scripts/telemetry-trouble.mjs --out <dir>` plays as someone who walks into a wall, is knocked down again and again, quits, closes the tab, loses the connection, plays by touch and with a gamepad, then runs the export and checks the traces, the brief and the owner's page.
- The export by hand on local data: `STORAGE=local TELEMETRY_EXPORT_WRITE=1 TELEMETRY_DIR=<folder> pnpm --filter @gen/server telemetry:export`. Against production without `TELEMETRY_EXPORT_WRITE` it is a dry run that writes only into `TELEMETRY_DIR`.
