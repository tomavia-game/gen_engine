# Play data: Last Ferry Out (r4zx9szfzm9mz7wx)

Rests on 1 session from 1 address-day; an address on a day stands in for a person. 0 won.

- Game `r4zx9szfzm9mz7wx`, version 2, open world, city
- Play page: https://gen-engine-ten.vercel.app/g/r4zx9szfzm9mz7wx
- Data of 2026-12-24
- 1 finding, 0 serious, worst first

Stages and spec paths count from 0. Tiles are `x,y` in the area's grid. A play is one browser session. The reproduce commands find the published game by its id; add `--bundle <bundle.json>`, `--data <local data folder>` or `--base <site>` to name another source.

## 1. 1 of 1 session ended in the first minute of play, or never began

Finding `first_minute`.

**Evidence**

- 0 never began play; 1 left within 60 seconds of play.
- Loading: not recorded 1. Device: desktop 1.

**Likely cause: unclear from the numbers**

- The numbers alone do not say why.

**Read**

- packages/runtime/src/player/controller.ts: loading, starting and the renderer choice
- packages/runtime/src/ui/screens: the title and intro screens
- packages/verify/src/dynamic/opening.ts: the check of a game's opening

**Reproduce** (from the repository root)

```bash
pnpm --filter @gen/telemetry repro r4zx9szfzm9mz7wx
```

**A fix must prove**

- The game opens from the play page to its first objective in a browser, on the device class named in the evidence.
- A test next to the fix fails on the old behaviour and passes on the new one.
- `scripts/flows.sh` passes after a change to the site or the player (`CLAUDE.md`).

**Traces** (in `telemetry/traces/r4zx9szfzm9mz7wx.json`): `3975589bd864`

## About the data

- 1 session came from a page without the newer measures (damage by source, vehicles, weapons, loading).

How to go from this brief to a proved fix: `skills/play-data/SKILL.md`.
