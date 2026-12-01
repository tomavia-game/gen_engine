# Project status

The state of gen_engine on `main` as of 2026-12-01, written for whoever continues the work. Sources: the code, the test suite run on this commit, the CI history, the pipeline smoke results in `packages/pipeline/smoke-results/`, the live endpoints, and notes from the lead. Where a statement is the lead's observation and not re-checked here, it says so.

## Owner decisions that still stand

- Polish the 2D game (side view and top-down) first, then add 3D. Open worlds are 3D by default with a 2D fallback.
- One art family: painted storybook. Variety comes from palettes, hue rotation and render treatments, not from different styles.
- Game text must be explicit and actionable. A player must be able to read the goal, the next step and where it is at any time ("start at home, go to X, collect Y", never mood in place of an instruction).
- Mature themes (violence, guns, crime, police, drugs, gore, strong language) are written plainly once the creator confirms they are 18 or older; only creators confirm. Four limits always hold: no sexual content, nothing that sexualises minors, no targeting of real people, no real-world harm instructions. The providers' own safety systems still apply and nothing is built to get around them.
- Games are original: structure and mechanics of well-known genres, never the names, characters, maps, missions or look of an existing game.
- AWS deploys run through GitHub Actions with repository secrets; nothing is deployed from a laptop or a build session.
- Open worlds emulate the structure of well-known sandbox games (a seamless world, missions from givers, a final goal) in two families: a city sandbox and a survival sandbox.
- Budgets: about $120 for the art library (about $41 spent, `library/ledger.jsonl`); about $150 for the text and open-world round (model smoke runs and new art).

## What works end to end

- **The live site.** The web app on Vercel proxies to the API on AWS (`us-east-2`). `main` is the deployed branch; a push that touches `packages/`, `infra/` or `library/` deploys automatically.
- **The player is told what to do.** The simulation writes every quest instruction, objective target, next-step guide and control hint from the spec and the real world (`packages/sim/src/guide/`). The HUD shows them: tracker with a "Next" step and its reason, a waypoint marker or edge arrow with distance, the goal on the title screen and a briefing card, and a "What now?" panel. A bot that only follows the guide wins both reference games (`packages/verify/src/dynamic/guide.test.ts`).
- **Names read naturally in sentences.** `packages/spec/src/words.ts` decides articles and prepositions for boss and place names ("Defeat the Crab King in the Fog Shallows", "at Beacon Summit", but "Defeat Madame Orrin"); the simulation's instructions and the pipeline's templates both use it.
- **Model-written text is plain.** Seven writing skills in `skills/` are loaded into the stage prompts; `plainTextIssues` in `@gen/verify` checks the result; the pipeline's text pass runs a comprehension check (a small model sees only the first two minutes and must name the goal, the first step and the place), rewrites failing lines once, and rebuilds anything still failing from templates. On six test prompts the comprehension check passed 0 of 6 before this work and 6 of 6 after; text issues per game went from 12 to 19 down to 0 (see `packages/pipeline/smoke-results/text-before` and `text-after`, which hold a readable text dump of each game).
- **Verification.** Static checks, the progression solver, the world stage (real item counts, fragile paths, shop affordability), bot playtests, state injection and auto-balance all run inside `verify()`.
- **The simulation.** Every enabled vocabulary id is implemented, including all 20 enemy archetypes and 18 boss patterns, each with telegraphs enforced in code. Balance was re-measured against the real enemy and boss behaviours.
- **World generation.** All nine layouts generate, with a geometry checker and stress script.
- **The runtime.** PixiJS 2D renderer, a three.js diorama renderer for top-view games (chosen when `spec.meta.render` is `"3d"`), HUD and menus in six themes, keyboard, gamepad and touch input, synthesised sound and music.
- **Open worlds** (see the next section).
- **The art library.** 2,271 assets: the 1,875 of the first library (30 biomes, 133 enemies, 32 bosses, 93 characters) plus 396 for open worlds (vehicles and mounts as directional sets, modern characters, guns, tools, materials, block and street textures, three city biomes, set pieces for points of interest), served from the CDN.
- **Tests and types.** `pnpm test`: 1,251 tests in 66 files pass (about 8 minutes). `pnpm typecheck` passes for every package.

## Weak, broken or unverified

### Generation reliability (fixed and merged on 2026-12-01; keep measuring)

Before: with full verification on, most real generations ended in "We couldn't make that game playable this time": 3 of 13 Claude smoke runs ended with a game (`smoke-results/text-before`, `text-after`, `text-check`), 1 of 6 on the six prompts re-run below.

After, on ten varied prompts with Claude (`smoke-results/reliability-c`, 2026-12-01): **10 of 10 verified games**, none ended in that error; median 123 s (63 to 155 s) from intake to bundle and median $0.36 ($0.34 to $1.00). Eight kept every authored region; two were reduced to their spine (start region and final boss region). Paths: 2 passed first time, 4 after code repairs (seeds, counts, softer bosses), 2 after light simplification (optional content cut, gates opened), 2 after the spine step. Runs A and B on the way (`reliability-a`, `reliability-b`) were 8 of 10 and 9 of 10; their failures (a top-model brief that timed out, twice; a hovering boss a stomp-only player could not hurt) led to the mid-model brief fallback and the weapon fix. Across the three runs the playability error occurred once (run A).

Root causes found, by layer:

- **Model repair** (the largest): a repair reply that returned only the entries it changed replaced whole arrays, so every one- or two-region game in the failed runs had lost its other regions (and their items, people and gates) to a repair round. Replies are now merged by id.
- **Sim**: altars could not receive a quest delivery of anything but their own item, never set their flag, and a sealed room whose foe had left it never opened.
- **World generation (side view)**: a ground-pound floor was a one-way drop; extra exits stood in the walkway and were taken by accident; a secret mound's breakable face was its only step; a key could be placed behind its own door.
- **Bots**: could not swim, ground-pound through weak floors, fetch an ability the route needed, leave a foe it could not hurt, clear a sealed room before a boss beyond it, find a hidden foe, or hold a post longer than the softlock window.
- **Repair ladder**: one last resort that rarely passed; static errors the repair steps created themselves blocked every later step; no fallback for a slow brief.
- **Authoring defects** the code now fixes: no damaging weapon for a game that must fight; dialogue starts written with the unconditional one first.

Worst-case time: the ladder may run up to 60 seconds past the 170-second deadline (`LADDER_GRACE_MS` in `packages/pipeline/src/stages/repair.ts`) before it jumps to the sure path, so a bad run can take close to four minutes against the three-minute target; the ten measured runs took 63 to 155 seconds. One judgement call to revisit: a timed-out `inject.quest_stage` replay is a warning, not a failure, when the bot won the full playthrough.

Still weak: side hubs and climbs and top dungeons with combat rooms still fail on some seeds and are rescued by the ladder (two of ten games lost middle regions); cost is above $0.70 when model repair rounds run (metroidvania $1.00, fox courier $0.82); the visual check is often skipped as "behind schedule" after a long ladder.

### Measured weak spots

- **Time and cost per game** with the text pass and full verification: 63 to 155 seconds (median 123) and $0.34 to $1.00 (median $0.36) in `reliability-c`. The target is under three minutes on the progress screen and $0.30 to $0.70 per game; cost is above target when model repair rounds run. The brief (Opus) and the four skeleton calls (Sonnet) are about $0.25 of every game; a repair round adds $0.05 to $0.25.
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
| `openworld` | Seamless open worlds with missions and a final goal in two families (city sandbox with vehicles, police and a wanted level; survival sandbox with gathering, crafting and building), 3D by default, open-world skills for the generating agents, the 18+ creator confirmation | `docs/OPENWORLD.md` and `docs/OPENWORLD-ASSETS.md` on that branch: the design, the contracts, fourteen work packages and their status table |

## Next steps, in priority order

1. **Keep measuring reliability** with the `pipeline-smoke` workflow after any change to the pipeline, the generators or the bots; make side hubs, side climbs and top combat rooms pass more often on their own, so fewer games need the spine step.
2. **Land the open-world work** package by package (order and file ownership are in `docs/OPENWORLD.md`), then run city and survival prompts through the real pipeline and the live site.
3. **Let regional top-view games choose 3D** (an onboarding answer and compile support), once the open-world renderer work has settled the 3D code.
4. **Operational safety before wider sharing:** an unpublish button, an alarm on failed jobs and on daily spend, and a decision on the access code. Consider moving intake out of the 30 s API request.
5. **Level quality:** more vertical structure in side-view layouts, better `side_vertical` and `side_hub`.
6. **Real-device checks:** listen to the audio, measure frame time on a mid-range phone, fix what the visual check flags most often.
7. **Text polish:** clearer guide steps for drops and rule triggers; extend the naming heuristics in `packages/spec/src/words.ts` when a generated name reads wrong.
8. **Library touch-ups** within budget: redo inconsistent boss hurt poses and enemy facings (`--redo`), portrait art if dialogue needs it.
