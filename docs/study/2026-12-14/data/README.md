# Reproduction data, round A

One folder per game, copied from the study's run folders by `scripts/study/keep.sh a 2026-12-14`. No edit tokens.

| File | What it is |
|---|---|
| `bundle.json`, `assets.json` | The shipped game exactly as the play page loads it (`{spec, assets, balance}`). The same file is on the CDN at the `specUrl` in `game.json`. The play page uses `spec.meta.seed` and `bundle.balance`. |
| `job.json`, `state.json`, `intake.json`, `plan-N.json`, `timeline.jsonl`, `game.json` | The job as the site returned it, the answers sent, the sheet as offered, the plans shown, every status change with its time, the game record. |
| `inspect.md`, `botplay.md` | The harness reports the docs quote. Regenerate with `node_modules/.bin/tsx scripts/study/inspect.ts <dir>` and `botplay.ts <dir>` after copying the folder to `study-runs/a/<slug>/` (botplay also rewrites `states/`). |
| `states.tar.gz` | `states/<quest>.json` (a mission's start) and `states/<quest>-<n>.json` (stage n as it begins): full `Sim.save()` snapshots taken on the play page's seed, with the game id and spec hash. Load one in Node with `sim.load(st.sim)` on a sim built from the bundle (`createSim({spec, world: buildWorld(spec, spec.meta.seed), seed: spec.meta.seed, balance})`), or in the browser with `const p = document.querySelector('[data-gen-player]').__genPlayer; p.sim.load(st.sim); p.loaded();`. The header of `scripts/study/botplay.ts` has the details. |
| `repro/` | The small scripts and specs a doc cites (they import the repo by absolute path `/home/user/gen_engine/...`; change the prefix to your checkout). |
| `local-standin.tar.gz` (ice-shelf) | The failed arctic prompt run locally on the stand-in models: `bundle.json`, `report.json`, `debug.json` (`.repair.ladder` holds each rung and each verify run), `intake.json`. |

`repro/` by game:

- **ringside-couriers**: `trace2.ts <run-dir> <state.json> <quest> [capSeconds]` replays a mission from a saved state with the open-world bot and prints stage changes; `trace3.ts` is the same with one stage replaced through `MOD='{"quest":..,"stage":n,"st":{...}}'` (used to put the cut chase back into "Spire Gate Run"); `skip.ts` is the early-Spire win (a fresh game walks into the Spire and wins with no mission done).
- **cannery-row**: `trace-cr.ts` (mission trace), `world-cr.ts` (where things are placed in the built world).
- **sky-shepherd**: `trace.ts` chains the story with full logs and prints the sim after each mission (shows the finale done with `mode: "playing"` and the guide asking for the boss); `guide.mts` logs `state.guide` every quarter second; `world.mts` and `pois.ts` measure the built world.
- **clockwork-mouse**: `recon-*.json` are reconstructions of the four-region game from the shipped spec (the game as written was not stored); play them with `botplay.ts` or `packages/verify/scripts/playtest.ts`.
