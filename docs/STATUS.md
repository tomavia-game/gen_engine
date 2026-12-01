# Project status

The state of gen_engine on `main` as of 2026-12-01, written for whoever continues the work. Sources: the code, the test suite run on this commit, the CI history, the pipeline smoke results in `packages/pipeline/smoke-results/`, the live endpoints, and notes from the lead. Where a statement is the lead's observation and not re-checked here, it says so.

## Owner decisions that still stand

- Polish the 2D game (side view and top-down) first, then add 3D. Open worlds are 3D by default with a 2D fallback.
- One art family: painted storybook. Variety comes from palettes, hue rotation and render treatments, not from different styles.
- Game text must be explicit and actionable. A player must be able to read the goal, the next step and where it is at any time ("start at home, go to X, collect Y", never mood in place of an instruction).
- Mature themes (violence, guns, crime, police, drugs, gore, strong language) are written plainly once the creator confirms they are 18 or older; only creators confirm. Four limits always hold: no sexual content, nothing that sexualises minors, no targeting of real people, no real-world harm instructions. The providers' own safety systems still apply and nothing is built to get around them. (Being built on the `openworld` branch.)
- Games are original: structure and mechanics of well-known genres, never the names, characters, maps, missions or look of an existing game.
- AWS deploys run through GitHub Actions with repository secrets; nothing is deployed from a laptop or a build session.
- Budgets: about $120 for the first art library (about $31 spent, `library/ledger.jsonl`); about $150 for the text and open-world round (model smoke runs and new art).

## What works end to end

- **The live site.** The web app on Vercel proxies to the API on AWS (`us-east-2`). `main` is the deployed branch; a push that touches `packages/`, `infra/` or `library/` deploys automatically.
- **The player is told what to do.** The simulation writes every quest instruction, objective target, next-step guide and control hint from the spec and the real world (`packages/sim/src/guide/`). The HUD shows them: tracker with a "Next" step and its reason, a waypoint marker or edge arrow with distance, the goal on the title screen and a briefing card, and a "What now?" panel. A bot that only follows the guide wins both reference games (`packages/verify/src/dynamic/guide.test.ts`).
- **Names read naturally in sentences.** `packages/spec/src/words.ts` decides articles and prepositions for boss and place names ("Defeat the Crab King in the Fog Shallows", "at Beacon Summit", but "Defeat Madame Orrin"); the simulation's instructions and the pipeline's templates both use it.
- **Model-written text is plain.** Seven writing skills in `skills/` are loaded into the stage prompts; `plainTextIssues` in `@gen/verify` checks the result; the pipeline's text pass runs a comprehension check (a small model sees only the first two minutes and must name the goal, the first step and the place), rewrites failing lines once, and rebuilds anything still failing from templates. On six test prompts the comprehension check passed 0 of 6 before this work and 6 of 6 after; text issues per game went from 12 to 19 down to 0 (see `packages/pipeline/smoke-results/text-before` and `text-after`, which hold a readable text dump of each game).
- **Verification.** Static checks, the progression solver, the world stage (real item counts, fragile paths, shop affordability), bot playtests, state injection and auto-balance all run inside `verify()`.
- **The simulation.** Every enabled vocabulary id is implemented, including all 20 enemy archetypes and 18 boss patterns, each with telegraphs enforced in code. Balance was re-measured against the real enemy and boss behaviours.
- **World generation.** All nine layouts generate, with a geometry checker and stress script.
- **The runtime.** PixiJS 2D renderer, a three.js diorama renderer for top-view games (chosen when `spec.meta.render` is `"3d"`), HUD and menus in six themes, keyboard, gamepad and touch input, synthesised sound and music.
- **The art library.** 1,875 assets covering 30 biomes, 133 enemies, 32 bosses and 93 characters, served from the CDN.
- **Tests and types.** `pnpm test`: 1,251 tests in 66 files pass (about 8 minutes). `pnpm typecheck` passes for every package.

## Weak, broken or unverified

### The most important problem: generation reliability

With full verification on, most real generations end in "We couldn't make that game playable this time." In the Claude smoke runs of 2026-12-01 only 3 of 13 prompts ended with a verified game (`packages/pipeline/smoke-results/text-before/_summary.json`, `text-after/_summary.json`, `text-check/_summary.json`). Each failure costs the user about two minutes and us $0.40 to $1.05. The same code is live. The stricter world stage and playtests are right; what is missing is a repair ladder that always lands on a simpler game that is proven playable, and fixes for the layouts and bot skills that fail most. This is being worked on the `reliability` branch (target: nine of ten varied prompts verified, and no run ending in that error).

### Measured weak spots

- **Time and cost per game** with the text pass and full verification: 84 to 127 seconds and $0.36 to $1.05 in the last smoke runs. The target is under three minutes on the progress screen and $0.30 to $0.70 per game; cost is above target when verification repairs run.
- **Intake runs inside the 30-second API request** (`POST /api/jobs` on a Lambda with a 30 s timeout). Its own model call is capped at 30 s, leaving little margin.
- **The guide's limits** (`packages/sim/ARCHITECTURE.md`): `clear` gates are treated as open; it finds doors but does not prove side-view jumps; steps that depend on random drops and on unusual rule triggers are vaguer than the rest.

### Observed by the lead, not re-checked here

- **Level shape.** Side-view layouts still keep most of the action near ground level; `side_vertical` and `side_hub` layouts are only fair.
- **The 3D diorama is not reachable from the pipeline.** `compile()` always writes `render: "2d"`; only hand-written specs use the 3D renderer. The open-world work makes 3D the default for open worlds; regional top-view games still need a way to choose it.
- **Treatments.** `neon` is disabled because edge glow on painted art stays noisy; it needs art made for it.
- **Art consistency.** Some boss `hurt` poses and a few enemy facings in the library are inconsistent with the rest of their sheet.
- **Occlusion in top view.** Tall tree canopies can hide the player in dense scenes.
- **Audio** has never been listened to by a person. Synthesis and event mapping are unit-tested and rendered offline for silence, clipping and loudness checks, but nobody has judged how it sounds.
- **Phone performance.** Real GPU frame cost on phones is unmeasured.
- **Headless checks run far below real time.** Software WebGL plays the game at roughly a tenth of real speed and freezes for seconds while a level loads, so timed HUD behaviour must be judged by the page clock, not by wall time (`packages/runtime/scripts/guide-check.mjs` waits on what is on screen for this reason).

### Gaps in the system

- **No unpublish API.** `.github/workflows/ops-request.yml` deletes games listed in `infra/ops-request.json`; there is no button for it. The live gallery was emptied of test games.
- **The site is public** with no access code; abuse is bounded by 8 games per IP per day (spoofable by direct callers of the function URL) and a $20 daily spend cap. There are no alarms or dashboards.
- **Per-game generated sprites are not added back to the library.**
- **No portrait art.** Dialogue uses character sprites.
- **Playwright is not a repo dependency.** The runtime's headless scripts rely on a global install found through `NODE_PATH`.

## In progress

| Branch | What | Where to read |
|---|---|---|
| `reliability` | Repair ladder that always ends in a proven playable game; fixes for failing layouts, bot skills and compile defaults; dialogue start ordering | this file, "generation reliability" |
| `openworld` | Seamless open worlds with missions and a final goal in two families (city sandbox with vehicles, police and a wanted level; survival sandbox with gathering, crafting and building), 3D by default, open-world skills for the generating agents, the 18+ creator confirmation | `docs/OPENWORLD.md` and `docs/OPENWORLD-ASSETS.md` on that branch: the design, the contracts, fourteen work packages and their status table |

## Next steps, in priority order

1. **Land the reliability work** and re-measure on ten varied prompts with the real models (`pipeline-smoke` workflow). Record pass rate, wall time and cost here.
2. **Land the open-world work** package by package (order and file ownership are in `docs/OPENWORLD.md`), then run city and survival prompts through the real pipeline and the live site.
3. **Let regional top-view games choose 3D** (an onboarding answer and compile support), once the open-world renderer work has settled the 3D code.
4. **Operational safety before wider sharing:** an unpublish button, an alarm on failed jobs and on daily spend, and a decision on the access code. Consider moving intake out of the 30 s API request.
5. **Level quality:** more vertical structure in side-view layouts, better `side_vertical` and `side_hub`.
6. **Real-device checks:** listen to the audio, measure frame time on a mid-range phone, fix what the visual check flags most often.
7. **Text polish:** clearer guide steps for drops and rule triggers; extend the naming heuristics in `packages/spec/src/words.ts` when a generated name reads wrong.
8. **Library touch-ups** within budget: redo inconsistent boss hurt poses and enemy facings (`--redo`), portrait art if dialogue needs it.
