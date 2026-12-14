# Play data

How people play the games made with gen_engine, as anonymous aggregates. The files here are written by the `telemetry-export` workflow from raw play events kept privately in AWS for 90 days; nobody edits them by hand. The design is in `docs/feedback/streams/h-telemetry.md`, the formats in `packages/spec/src/telemetry.ts`, and what is and is not collected in `docs/OPERATIONS.md`.

| File | What |
|---|---|
| `index.json` | Every game with play data: sessions, wins, time, where people stop |
| `games/<id>.json` | One game (only from 3 sessions that began play): per stage how many reached and finished it and how long it took, falls, retries, stuck hotspots, a heat grid per area, boss fights by attempt, where people quit |
| `lessons.json`, `LESSONS.md` | Findings across games, each with its numbers and sample size |
| `calibration.json` | People against the bot per kind of step and per boss fight, read by verification |
| `baselines/` | The bot's own times on games with play data |
| `state.json` | How far the export has read |

Each game file ends with the export's accumulator (`acc`): raw events expire, so it is the only memory of the game's play; `packages/telemetry/README.md` explains it.

An empty file means no data yet; every reader treats it as such.
