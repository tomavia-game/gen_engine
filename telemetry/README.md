# Play data

How people play the games made with gen_engine, as anonymous aggregates. The files here are written by the `telemetry-export` workflow from raw play events kept privately in AWS for 90 days; nobody edits them by hand. The design is in `docs/feedback/streams/h-telemetry.md`, the formats in `packages/spec/src/telemetry.ts`, and what is and is not collected in `docs/OPERATIONS.md`.

| File | What |
|---|---|
| `index.json` | Every game with people's play data (3 sessions or more in its latest content epoch): sessions, wins, time, where people stop |
| `games/<id>.json` | One game (only from 3 sessions that began play): per stage how many reached and finished it and how long it took, falls, retries, stuck hotspots, a heat grid per area, boss fights by attempt, where people quit; automated sessions (the study's harness, scripted proofs) in their own `automated` section |
| `lessons.json`, `LESSONS.md` | Findings across games, each with its numbers and sample size |
| `calibration.json` | People against the bot (`baseline` says which: the proving profile or a bot session) per kind of step and per boss fight, pooled and per difficulty, read by verification; the blocks G acts on only from 10 sessions in 3 games |
| `baselines/` | The bot's own times on games with play data |
| `state.json` | The day the export has read to and how many exports there were (the exact position is kept privately) |

A game's file changes only in groups: a version of the game is updated when at least 3 new "people" have played that version since it was last written (`releases` counts these updates); until then new play waits in private storage. A "person" here is an address on a day, so a group is at least three address-days: one person on three days or three networks makes a group alone (`docs/TELEMETRY.md`).

Scripted play (a browser driven by automation: the study's players, flow checks) feeds no number in `index.json`, `lessons.json`, `LESSONS.md` or `calibration.json`. When there is any, each of those files says how much was left out (`automatedLeftOut`: sessions and games; a sentence in `LESSONS.md`), so a file with few or no people's sessions is not read as resting on it.

Each game file ends with the export's accumulator (`acc`): raw events expire, so it is the only memory of the game's play; `packages/telemetry/README.md` explains it.

Every string in these files is an id from the game's own stored bundle, a vocabulary id, or text written by code: the export checks each batch against the game's closed set before counting it, and skips unpublished drafts. A game's numbers cover its latest content epoch (the versions since its last publish that was not a controls save).

An empty file means no data yet; every reader treats it as such.
