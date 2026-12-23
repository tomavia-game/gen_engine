# Play data

How people play the games made with gen_engine, without names. The `telemetry-export` workflow writes these files from raw play reports that are kept privately in AWS for 90 days; nobody edits them by hand. How it works is in `docs/TELEMETRY.md`, the formats are in `packages/spec/src/telemetry.ts`.

```
games/<id>.json     One game, from its first play: per stage how many reached and finished it and how long it
                    took, falls, retries, where players got stuck, a heat grid per area, boss fights by attempt,
                    missions, where people quit, faults, panels opened, time hidden, idle and in menus, what
                    was driven, used and hurt by. Scripted play is in its own "automated" section.
traces/<id>.json    The same game play by play: each play's events in order with the seconds since it began,
                    its coarse path, its totals and how it ended. The newest 60 plays of people and 12
                    scripted ones, marked "auto".
briefs/<id>.md      What is wrong in the game, worst first: each finding with its evidence in counts of plays,
briefs/<id>.json    the place, the likely cause, the code to read, a command that reproduces it and what a fix
                    must prove. Only for games with findings.
BRIEFS.md           The worst finding of each game, and trouble seen in more than one game.
briefs/index.json
index.json          Every game a person has played: sessions, wins, time, where people stop.
lessons.json        Findings across games, each with its numbers and sample size.
LESSONS.md
calibration.json    People against the test player, per kind of step and per boss fight; verification reads it.
probe.json          Scripted plays that prove the path from a page to these files. Counted nowhere else.
probe-sent.json     The probe plays the workflow sent, by day; the workflow fails when one from an earlier day
                    is not in probe.json.
state.json          The day the export has read to and how many exports there were (the exact position is
                    kept privately).
```

`skills/play-data/SKILL.md` says how to act on a brief.

**Floors.** A game's own files start with one play. Lessons and calibration use a game only from 10 sessions by 5 people, and a number that prompts or verification act on needs several such games. `confidence` in each file says which side of that a game is on: only `"ok"` rows may be used across games.

**People.** A "person" is an address on a day, not a human being: one person on three days counts three times. A trace has a hash for an id; it names no person and no address, and nothing says which plays are the same person's.

**What the strings are.** Every string is an id from the game's own stored bundle, a word from a fixed list, or text written by code; a brief also quotes names and objective lines from the game's bundle. The export checks each report against that closed set before it counts anything.

**Reading a trace.** `cut`, `missing` and `lost` say what a trace lacks: events left out of a very long play, batches that never arrived, batches the page gave up on. `rotated` counts older plays removed from the file. The `notes` in each file repeat this.

**Memory.** Raw reports expire, so these files are the only lasting record. A game file ends with the export's accumulator (`acc`), which the next export adds to.

A file with no games or an empty list means no data yet; every reader treats it as such.
