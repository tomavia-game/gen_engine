# Project status

The state of gen_engine on the `v1` branch as of 2026-12-01, written for whoever continues the work. Sources: the code, the test suite run on this commit, the CI history, the pipeline smoke results, the live endpoints, and notes from the lead who built it. Where a statement is the lead's observation and not checked here, it says so.

## Owner decisions that still stand

- Polish the 2D game (side view and top-down) first, then add a 3D mode.
- One art family: painted storybook. Variety comes from palettes, hue rotation and render treatments, not from different styles.
- About $120 budget for the art library; about $31 has been spent (`library/ledger.jsonl` totals $31.48).
- AWS deploys run through GitHub Actions with repository secrets; nothing is deployed from a laptop or a build session.

## What works end to end

- **The live site generates games.** The web app on Vercel proxies to the API on AWS, which reports `{"ok":true,"storage":"aws","pipeline":"real"}`. The last deploy of `v1` (2026-12-01 07:59 UTC) succeeded.
- **The pipeline with Claude.** Eleven of eleven smoke prompts produced a valid game, and a prompt asking for instructions for something dangerous was refused at intake (see the numbers below).
- **Verification.** Static checks, the progression solver, bot playtests, state injection and auto-balance all run inside `verify()`. The bot wins both reference games on their own seeds.
- **The simulation.** Every enabled vocabulary id is implemented, including all 20 enemy archetypes and 18 boss patterns, each with telegraphs enforced in code.
- **World generation.** All nine layouts generate, with a geometry checker and stress script.
- **The 2D runtime.** PixiJS renderer, HUD and menus, keyboard, gamepad and touch input, synthesised sound and music.
- **The art library.** 1,875 assets covering 30 biomes, 133 enemies, 32 bosses and 93 characters, served from the CDN.
- **Tests and types.** `pnpm typecheck` passes for all ten packages. `pnpm test`: 1,112 of 1,114 tests pass (58 files, about 10 minutes); the two failures are listed next.

## Weak, broken or unverified

### Failing now

- **CI is red on `v1`.** Two tests fail:
  - `packages/design/src/onboarding.test.ts`, "implications use real vocabulary": the `tone.retro_scifi` answer still implies the `neon` treatment, which was disabled in `vocab.ts` (commit "Disable the neon treatment"). This is not only a test problem: `compile()` uses the first implied treatment as the fallback look (`packages/pipeline/src/compile/defaults.ts`), so a "Neon sci-fi" game whose tables stage writes no valid treatment still gets `neon`, and verify does not check treatments. Fix: drop `neon` from that implication in `packages/design/src/onboarding.ts`.
  - `packages/verify/src/dynamic/acceptance.test.ts`: on seed 1, the bot softlocks in `side_emberwake`'s `frozen_stair` region. It cannot find a jump route from the ledge at y 60 up to the beacon-key chest at (15, 33) within the jump envelope. Either the generator made a required climb that is not reachable, or the bot's navigation misses a route; note that `pnpm --filter @gen/worldgen preview side_emberwake 1` reports `check: ok` for this world, so the geometry checker and the bot disagree. The failure message has the coordinates.

### Measured weak spots

- **Timing data predates the full verify path.** The smoke results in `packages/pipeline/smoke-results/` were measured before bot playtests were wired into `verify()` (every result shows `playtests: 0`) and without client screenshots. The lead measured about 150 seconds per game through the live site with both; that is not recorded anywhere in the repo.
- **Intake runs inside the 30-second API request** (`POST /api/jobs` on a Lambda with a 30 s timeout). Its own model call is capped at 30 s, leaving little margin.

### Observed by the lead, not re-checked here

- **Level shape.** Side-view layouts still keep most of the action near ground level; `side_vertical` and `side_hub` layouts are only fair.
- **Decor volume.** Generators emit about three times more decor than a scene can carry. The renderer's decor planner (`packages/runtime/src/render2d/decorPlan.ts`) thins it, but the generators should emit less.
- **Treatments.** `neon` is disabled because edge glow on painted art stays noisy and the player gets lost; it needs art made for it.
- **Art consistency.** Some boss `hurt` poses and a few enemy facings in the library are inconsistent with the rest of their sheet.
- **Audio** has never been listened to by a person. The synthesis and event mapping are unit-tested, and `packages/runtime/dev-audio/render.mjs` renders every mood and kit offline in headless Chromium and checks for silence, clipping and loudness, but nobody has judged how it sounds.
- **Phone performance.** Real GPU frame cost on phones is unmeasured. The renderer caps device pixel ratio at 2, and the runtime dev harness has a perf mode that counts draw calls and texture memory, but it has only run in headless Chromium with software WebGL.
- **The visual check** has run on the live stack, but its fixes (palette, lighting, rematch) are lightly exercised.

### Gaps in the system

- **No moderation or unpublish tool.** A published game can only be removed by editing DynamoDB. The live gallery currently lists one game, "Emberwake", which is the side-view fixture published during the first smoke deploy with the fixture pipeline.
- **The site is public** with no access code; abuse is bounded only by the per-IP limit (spoofable by direct callers of the function URL) and the $20 daily spend cap. There are no alarms or dashboards.
- **Per-game generated sprites are not added back to the library**, although the original plan intended it.
- **No portrait art.** The library has no `portrait` assets; dialogue uses character sprites.
- **`main` is unused.** It holds only the initial stub. Merging `v1` into `main` will trigger the automatic deploy.
- **Playwright is not a repo dependency.** The runtime's headless scripts (`shots`, `player-check`) rely on a global install found through `NODE_PATH`.
- **Stale documentation in code:** step 3 of "How to add an enemy archetype" in `packages/sim/ARCHITECTURE.md` describes `ARCHETYPES_DONE` and `it.todo` entries; the coverage test now derives the lists from the vocabulary. The comment on `PIPELINE_MODE` in `.github/workflows/deploy-aws.yml` predates the pipeline merge.

## In progress: the 3D mode

> **Lead: update this section when `v1-render3d` merges.**
>
> A 3D renderer for top-view games is being built on branch `v1-render3d` in `packages/runtime/src/render3d` and is not merged into `v1`. It is a diorama: the same top-view simulation rendered with three.js, a third-person follow camera, extruded terrain and walls, real lights, and the painted library sprites drawn as billboards, so one library serves both renderers. It implements the existing `Renderer` contract, and the player shell picks it when `spec.meta.render` is `"3d"`. The spec already has that field, verify already resets `3d` to `2d` for side-view games, but `compile()` always writes `"2d"`, so nothing in the pipeline produces a 3D game yet.

## In progress: open worlds

> **Lead: update this section as the open-world work packages merge.**
>
> Open-world games are designed in [OPENWORLD.md](OPENWORLD.md) (art list in [OPENWORLD-ASSETS.md](OPENWORLD-ASSETS.md)). The contracts, two reference games (`OPEN_FIXTURES`), the simulation seam (`packages/sim/src/open/`) and stubs are on branch `openworld-arch`; every open-world vocabulary id is disabled until its work package implements it, so nothing changes for existing games. The 14 work packages and their status are listed in OPENWORLD.md.
>
> Known on that branch's base (`openworld`, 2da2fcb): three tests in `packages/verify/src/dynamic/world.test.ts` (the world stage's item-count cases on the post office and clockwork city samples) fail before any open-world change.

## In progress: balance

> **Lead: update this section when the rebalancing work merges.**
>
> Balance numbers (the tier tables in `packages/spec/src/tuning.ts` and the auto-balance targets in `packages/verify/src/dynamic/balance.ts`: boss fights of 40 to 120 seconds costing 30 to 70% of the player's health for the mid-skill bot) are being re-measured against the real enemy and boss behaviours, which landed after the first balance pass. Playtest bot fixes are in progress in `packages/verify` and `packages/sim` at the same time. Treat current numbers as provisional.

## Measured time and cost

From the Claude smoke runs on 2026-12-01 (details in [PIPELINE.md](PIPELINE.md)): 56 to 108 seconds from intake to bundle (median about 75), $0.30 to $0.80 per game (median about $0.39), with the brief call alone taking 20 to 40 seconds. The lead's live measurement is about 150 seconds including bot playtests and client screenshots, and roughly $0.30 to $0.75 per game. The original target was under three minutes and $0.30 to $0.70 per game.

## Next steps, in priority order

1. **Make CI green.** Fix the `retro_scifi` tone implication; fix or explain the `side_emberwake` seed 1 softlock (generator or bot). A red CI hides new regressions.
2. **Finish and merge the balance and bot work**, then re-run the acceptance script on more seeds (`pnpm --filter @gen/verify exec tsx scripts/acceptance.ts side_emberwake 1,2,3,4,5`).
3. **Re-measure the pipeline with the full verify path** through the smoke workflow (playtests now run) and record wall time and cost per stage. Decide whether the 170 s deadline and verify's time-dependent skips still fit.
4. **Operational safety before wider sharing:** a way to unpublish or delete a game (and remove "Emberwake"), an alarm on failed jobs and on daily spend, and a decision on the access code. Consider moving intake out of the 30 s API request.
5. **Level quality:** more vertical structure in side-view layouts, better `side_vertical` and `side_hub`, and fewer decor entries from generators.
6. **Merge the 3D renderer** and teach the pipeline when to choose `render: "3d"` (top-view games only), with the intake axis and compile support it needs.
7. **Real-device checks:** listen to the audio, measure frame time on a mid-range phone, fix what the visual check flags most often.
8. **Library touch-ups** within the remaining budget (about $89): redo inconsistent boss hurt poses and enemy facings (`--redo`), add portrait art if dialogue needs it.
9. **Housekeeping:** add Playwright as a dev dependency of `@gen/runtime`, update the stale notes listed above, and merge `v1` into `main` once CI is green.
