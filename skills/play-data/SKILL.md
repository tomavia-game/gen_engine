---
name: play-data
description: Use when asked to act on a game's play data, a play-data brief (telemetry/briefs/*.md), a GitHub issue labelled play-data, or a question like "why do people get stuck in this game". Takes a coding agent from the brief to a reproduced fault, a fix in the right place and its proof. For work on this repository's code, not for writing game text.
---

# From play data to a proved fix

## 1. Find the data

| File | What it holds |
|---|---|
| `telemetry/BRIEFS.md` | The worst problem of each game, and trouble seen in more than one game |
| `telemetry/briefs/<id>.md` | One game's findings: evidence, place, likely cause, what to read, how to reproduce, what to prove |
| `telemetry/traces/<id>.json` | Every recent play as events in order |
| `telemetry/games/<id>.json` | The pooled numbers |

Make a brief fresh (it reads the traces and the game's bundle):

```bash
pnpm --filter @gen/telemetry brief <id>          # one game; --json for data
pnpm --filter @gen/telemetry brief --all         # the index across games
```

The bundle comes from the published game. Use `--data <folder>` for a local site's data folder, `--bundle <file>` for a file, `--base <url>` for another site. An issue holds the same text as the brief of the day it was updated.

Take the first serious finding. A `quit` that names another finding is a result of it: fix the other one.

**Reading a trace.** The finding lists the ids of its plays. In a play, `b[].ev` are the events in order and `t` is seconds since the page began, without time in the background:

- `stage` and `stage_done`: an objective began or ended (`q` quest, `i` stage from 0, `k` type, `dt` seconds taken).
- `stuck`: `dt` seconds without progress at tile `x,y` of area `a`; the guide's target was `gx,gy` (in area `ga` when it is another one; `gout` when it lay outside the area's grid). That is the simulation's target, where the marker goes. A trace never holds the words on the screen: the message director (`packages/runtime/src/ui/director.ts`) decides which show, and a game of text density `lean` or `bare` holds the where-line back until the player has stalled; `how` people moved, `mv` percent of the time they held a direction, `p` the buttons they pressed.
- `fall`: a knock-down, `by` what. `boss`: one attempt, with the health (`hp`, percent) and `phase` it reached.
- `help`, `ui`, `quit`, `end`, `fault`: panels opened, how the play ended, what broke.
- `path` holds time, x, y in threes; `dmg` the health lost per source.

## 2. Reproduce before you touch code

Run the finding's first command from the repository root:

```bash
pnpm --filter @gen/telemetry repro <id> --quest <quest> --stage <i> --area <area> --at <x>,<y>
```

It rebuilds the world, brings the game to that stage, puts the player on that tile and plays twice: a bot that knows the world, then a bot that follows only the guide on the screen. It prints where the guide pointed, where the objective's target really is, and what a bot got stuck on. Exit code 0 means the first bot finished.

| Outcome | What it means | Look at |
|---|---|---|
| The bot does not finish | The stage cannot be finished from there | The stage's target, the region's generator, the rule that completes the objective |
| The bot finishes, the guide-only bot does not | The guide misleads | `packages/sim/src/guide/` and, in open worlds, the guide files under `packages/sim/src/open/` |
| Both finish, but the guide's target is far from the objective's | The guide may name the wrong place | The same; first check whether it was naming a step on the way, such as a door or a key |
| Both finish | People cannot see or read what the bots know, or the fight is too hard for people | The instruction, the marker, the layout; for a fight, the knock-downs and health lost against the tiers |

Check these before you trust the outcome:

- Without `--area` and `--at` the bot starts where the stage begins. If it finishes from there and not from the finding's tile, the fault is in the place people got into.
- "The state could not be reconstructed" means the bot never reached the stage. The reason it prints is a lead, and the whole-game run below it is not a test of the stage.
- `--seed` changes the layout. People played the default seed.

The last lines give a page that shows the spot in a browser. Only the place is set there, not the quest.

## 3. Content or engine

The brief gives a likely cause and its reasons. It is a guess from numbers; the reproduction decides.

- The same finding in two or more games under "Seen in more than one game" in `telemetry/BRIEFS.md`: suspect the engine.
- One enemy or boss with tiers far above its region's difficulty, a target that was never placed, a stage that asks for something the game lacks: content.
- To tell the two apart, run the same objective type in a fixture game (`top_lanternfox`, `side_emberwake`, `open_saltmarrow`, `open_sundered_vale` work as ids).

**Never edit a published game's JSON by hand.** A content fault is fixed where it came from: the generator (`packages/worldgen`), a rule in `packages/pipeline`, and a check in `packages/verify` that now refuses such a game. The game itself is mended by a republish or its creator's edit (`CLAUDE.md`, "Request files" and "Edits after generation"). A republish is the owner's decision: say that it is needed, do not start it.

## 4. Fix and prove

1. Write a test that fails on the old behaviour, next to the code you change. Build the smallest case that shows the fault; do not copy the published bundle into the repository.
2. Fix the cause, not the one game.
3. If the change would alter how a stored game builds or plays, put it behind the next `spec.meta.gen` or `spec.meta.sim` version (`CLAUDE.md`, "Generator versions" and "Simulation versions"). A changed guide target or text counts as a change to play.
4. Prove it:
   - the finding's reproduce command (add `--bundle` with a fixed copy outside the repository when the fault was in the content);
   - `scripts/heavy.sh pnpm vitest run packages/<name>` and the typecheck of each package you changed;
   - the replay gate when the simulation, the generator, the checks or the bots changed (`CLAUDE.md`, "Checks before a release").
5. Report the finding's id, the cause, the output of the reproduce command before and after, and whether the game needs a republish.

New plays decide in the end: the finding goes away once people play the fixed version, and its issue is then closed by the export.

## 5. Do not

- Do not fix from numbers alone. If it does not reproduce, say so and say what you tried.
- Do not raise a time limit or lower a threshold in `packages/telemetry` or `packages/verify` to make a finding go away.
- Do not copy anything from a trace into code, tests or prompts, except ids that are in the game's own bundle.
- Do not write "people" for a count: a count of people is a count of address-days, and a session is one play in one browser. One or two sessions are a lead, not a pattern.
- Do not make a published number harder.
