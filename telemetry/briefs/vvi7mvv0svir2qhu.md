# Play data: Saltmarrow After Dark (vvi7mvv0svir2qhu)

**Automated play only.** No person has played this version yet: everything here comes from 1 session of scripted play, so nothing is marked serious. 0 won.

- Game `vvi7mvv0svir2qhu`, version 1, open world, city
- Play page: https://gen-engine-ten.vercel.app/g/vvi7mvv0svir2qhu
- Data of 2026-12-24
- 2 findings, 0 serious, worst first

Stages and spec paths count from 0. Tiles are `x,y` in the area's grid. A play is one browser session. The reproduce commands find the published game by its id; add `--bundle <bundle.json>`, `--data <local data folder>` or `--base <site>` to name another source.

## 1. 1 of 1 session ran choppy or loaded very slowly

Finding `performance`.

**Evidence**

- desktop in 3d: frames slideshow, loading fast (1 session).

**Likely cause: the engine**

- Faults, frame rates and lost data come from the player, the renderer or the network path, not from a game's content.

**Read**

- packages/runtime/src/player/controller.ts: the renderer choice and the slow-frame fallback
- packages/runtime/src/render3d/open: the open-world 3D renderer

**Reproduce**

No command: this needs a browser or a person, on the play page.

**A fix must prove**

- Frame times at the same place are measured before and after on the same machine, and are lower after.
- `scripts/flows.sh` passes after a change to the player (`CLAUDE.md`).

**Traces** (in `telemetry/traces/vvi7mvv0svir2qhu.json`): `7a013dddb8a1`

## 2. 1 of 1 session ended in the first minute of play, or never began

Finding `first_minute`.

**Evidence**

- 0 never began play; 1 left within 60 seconds of play.
- Loading: fast 1. Device: desktop 1.

**Likely cause: unclear from the numbers**

- The numbers alone do not say why.

**Read**

- packages/runtime/src/player/controller.ts: loading, starting and the renderer choice
- packages/runtime/src/ui/screens: the title and intro screens
- packages/verify/src/dynamic/opening.ts: the check of a game's opening

**Reproduce** (from the repository root)

```bash
pnpm --filter @gen/telemetry repro vvi7mvv0svir2qhu
```

**A fix must prove**

- The game opens from the play page to its first objective in a browser, on the device class named in the evidence.
- A test next to the fix fails on the old behaviour and passes on the new one.
- `scripts/flows.sh` passes after a change to the site or the player (`CLAUDE.md`).

**Traces** (in `telemetry/traces/vvi7mvv0svir2qhu.json`): `7a013dddb8a1`

## About the data

- 1 session stopped sending without a goodbye; when exactly the play ended is not known.

How to go from this brief to a proved fix: `skills/play-data/SKILL.md`.
