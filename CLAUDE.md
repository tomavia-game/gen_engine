# Working in this repo (same content as AGENTS.md)

gen_engine turns a prompt into a playable browser game. Models write a compact game spec in a fixed vocabulary; hand-built engine code validates it, generates its levels, playtests it with bots and plays it. Before changing anything structural, read `docs/ARCHITECTURE.md` (the system as built) and `docs/STATUS.md` (what is solid and what is not). Open worlds (one seamless world with missions, vehicles, a wanted level, crafting and building) are described in `docs/OPENWORLD.md`. What was added on top of them (a design sheet and plan review, three cameras, buildings and rooftops to explore, people who react, side jobs and property, hunger, animals and farming, a story in acts) is in `docs/FLESHOUT.md`. A second set of text models (SubQ Savant, a small low-cost model chosen per job with a switch on the site) and the library of gameplay elements it wrote are in `docs/PIPELINE.md` ("Model routing and environment") and `docs/ELEMENTS.md`. How every finished game is published and becomes a reference for later games (reference cards, the reference check, what may be reused and what never is) is in `docs/REFERENCES.md`. `docs/PLAN.md` is the original plan and is kept only as history.

## Layout and boundaries

| Package | Owns | Imports from `@gen/*` |
|---|---|---|
| `packages/spec` | Contracts: vocabulary, `GameSpec`, `BuiltWorld`, `Sim` API, asset manifest, slot keys, tuning tables, verify report, HTTP API types, pipeline host seam, the content limits, four fixture games (two regional, two open-world) | none (zod only) |
| `packages/design` | Palettes, genre recipes, onboarding axes and the design sheet, pattern cards, gameplay elements (`src/elements/`), protected names | spec |
| `packages/sim` | Deterministic simulation implementing `Sim`; the open-world systems in `src/open/` | spec |
| `packages/worldgen` | `buildWorld(spec, seed)` for nine regional layouts and the seamless open world (`src/open/`), geometry and world checkers, previews | spec |
| `packages/verify` | Static checks, progression solver, playtest bots, state injection, auto-balance; per-mission open-world playtests (`src/dynamic/open/`) | spec, sim, worldgen |
| `packages/runtime` | Browser player: PixiJS renderer, three.js renderers (diorama and open world), React HUD, input, synthesised audio, browser saves | spec, design, sim, worldgen (the dev harness also uses pipeline) |
| `packages/assets` | Art library tooling: image generation, slicing, checks, manifest | spec |
| `packages/pipeline` | Model stages, prompts, authoring schemas, compile, repair, asset resolution | spec, design, verify, worldgen, assets |
| `packages/telemetry` | Play telemetry: the pure session recorder (`src/record/`), the aggregator and export run (`src/aggregate/`), the committed files as imports (`src/data.ts`) | spec (tests also use sim, worldgen, verify) |
| `packages/server` | HTTP API, job runner, storage adapters, Lambda entry points | spec, pipeline |
| `apps/web` | Next.js app on Vercel | spec, runtime, server |
| `infra/` | CloudFormation stack, deploy script, deploy request file, outputs | |
| `library/` | Generated art, `manifest.json`, `ledger.jsonl` | |
| `telemetry/` | Aggregates of how people play, written by the `telemetry-export` workflow (never by hand): one file per game, `index.json`, `lessons.json`, `calibration.json` | |
| `skills/` | Agent skills (`<name>/SKILL.md`): seven on writing game text, nine on open-world design (layout, missions, sandbox systems, survival, vehicles, onboarding, side activities, mature themes), loaded by pipeline stages and, through `.claude/skills`, by coding agents | |

Boundaries that matter:

- The simulation never imports DOM, renderer or browser code. That is what lets bots play games headless in Node and lets a second renderer exist.
- The renderer, input, audio and HUD talk only through the interfaces in `packages/runtime/src/contracts.ts`.
- The server touches the pipeline in exactly one place (`packages/server/src/pipeline/index.ts`) through the `PipelineHost` seam in `@gen/spec`.
- Packages are consumed as TypeScript source; there is no build step except the Lambda bundles and the Next.js build. Use relative imports inside a package and `@gen/<name>` across packages. Add a workspace dependency with `"@gen/spec": "workspace:*"`.

## Rules that keep the system sound

- **Contract first.** `@gen/spec` is the contract between every package and between the pipeline and stored games. If you need a change there, make the smallest additive change, keep the fixtures and every test passing, and call it out in your final report. Never rename or remove an existing field: published games are immutable JSON that must keep loading.
- **Vocabulary is implemented or disabled.** Every id in `packages/spec/src/vocab.ts` that is not `enabled: false` must be implemented by the sim; `packages/sim/src/coverage.test.ts` checks this. If you cannot implement one, set `enabled: false` (and check `packages/design` does not still recommend it; its tests validate that).
- **Determinism.** Same spec, world, seed and inputs give the same result. In `@gen/sim` and `@gen/worldgen` use the seeded RNG only. Never read the clock, never call `Math.random`. The browser rebuilds the world from `(spec, seed)`, so a nondeterministic generator would make the game the bots verified differ from the one people play.
- **The default models' path does not change by accident.** Everything specific to SubQ Savant hangs off the provider being `subq` or `MODEL_PRESET=savant` (`packages/pipeline/src/providers/subq.ts`), and gameplay elements are off unless that preset or `PIPELINE_ELEMENTS=1` is set. `packages/pipeline/src/elements/identity.test.ts` holds the prompts, schemas and compiled spec of a default game to recorded hashes; re-record them only for a deliberate prompt change.
- **Tiers, not numbers.** Models write tiers (integers 1 to 5) and intent. Numbers live in `packages/spec/src/tuning.ts` and in code. Never put raw balance numbers into prompts, authoring schemas or specs.
- **Geometry fits the player.** Generated side-view geometry must respect `sideEnvelope`. Required jumps stay within about 80% of what the player can do at that point in the progression.
- **Fairness floors.** Every enemy and boss attack shows a telegraph for at least `FAIR.minTell` seconds; enemy projectiles stay under `FAIR.maxProjectileSpeedRatio` times the player's speed; bosses recover for `FAIR.minRecovery` after each attack and keep at most `FAIR.maxMinions`. The sim enforces these in code (see `packages/sim/ARCHITECTURE.md`); do not bypass the helpers that do it.
- **Game text is plain and tells the player what to do.** A player must always be able to read the goal, the next step and where it is. The simulation writes every quest instruction, objective target, next-step guide and control hint itself from the spec's names and the real world (`packages/sim/src/guide/`); the HUD shows those, not model prose. Model-written text (goal, intro, dialogue, titles, banners, item text) follows the writing skills in `skills/`, is checked by `plainTextIssues` in `@gen/verify`, and is repaired or rebuilt from templates by the pipeline's text pass (`packages/pipeline/src/text/`). Never add mood-only or cryptic lines where the player needs an instruction.
- **No existing intellectual property in game text.** Game text never contains names of existing games, characters or franchises. Prompts tell models this, `renameProtected` and the verify text check enforce it against `packages/design/src/names.ts`. Pattern cards may cite reference games only in their internal `learnedFrom` field.
- **No secrets in the repo.** Keys reach code through the environment only.

## Open worlds

A game with `spec.open` is one seamless world: every `top_open` region is a district of a single area (id `"open"`), with roads, points of interest, interiors, missions from givers and a final goal. Two sandbox families sit on one shared core: city (vehicles, traffic, police and a wanted level, factions, guns, money) and survival (gathering, crafting, building, day and night). `docs/OPENWORLD.md` is the design and the contract list; the two reference games are `open_saltmarrow` (city) and `open_sundered_vale` (survival) in `packages/spec/src/fixtures/`.

- **The systems on top of the core are opt-in, one spec field each** (`docs/FLESHOUT.md`): exploration (`open.explore`: enterable buildings, walkable roofs, secrets, notes), life (`open.life`: bystanders who talk, street events, companions), survival depth (`open.needs`, `spec.creatures`, crop blocks, fishing), city depth (`spec.jobs`, `spec.properties`, armour), story (`open.story`: acts, calls, endings, stealth, tails) and the engine's tutorial and to-do list. Each lives in its own folder under `packages/sim/src/open/` (`explore`, `life`, `wild`, `city`, `story`, `tutorial`) with a HUD layer in `packages/runtime/src/ui/open/flesh/` and a 3D layer in `render3d/open/flesh/`. A game without a field behaves exactly as before. Optional content never blocks the story: nothing in these systems may be required for a story mission or the finale unless a stage's objective names it, and the pipeline's ladder cuts optional content before it cuts a mission.
- **Three cameras.** `spec.meta.camera` is `overhead`, `chase` or `first` (the creator chooses on the design sheet; the player can switch in the pause menu). The rig is `packages/runtime/src/render3d/open/rig.ts`; anything drawn in the world must read well in all three (`render3d/open/flesh/view3.ts` has the helpers).
- **Everything open-world is behind `spec.open`.** A game without it parses, builds, plays and verifies exactly as before. Open-world code lives in `open/` folders: `packages/sim/src/open/` (systems registered in `register.ts`; folders `core`, `vehicles`, `crime`, `survival`, `missions`), `packages/worldgen/src/open/`, `packages/verify/src/dynamic/open/`, `packages/pipeline/src/compile/open/` and `stages/open*.ts`, `packages/runtime/src/render3d/open/`, `render2d/open/` and `ui/open/`.
- **The open-world generator is exact across browsers.** `packages/worldgen/src/open/` uses integer hashing, `+ - * /`, `Math.sqrt` and `Math.floor` only; `hygiene.test.ts` fails on `Math.sin`, `pow`, `**` and the like. Golden hashes of both reference worlds make any change deliberate.
- **Open-world fairness floors** are in `OPEN_FAIR` (`packages/spec/src/tuning.ts`): nothing hostile appears inside what the player can see or near a safehouse, a vehicle ram is announced, a respawn gives a grace period. They sit on top of `FAIR`.
- **Missions are quests with `mission` metadata**, and the engine writes their instructions like any other objective. A new mission objective, fail condition or gate kind needs its instruction, target and how-to line (`registerHow`) in `packages/sim/src/guide/`, a simpler form the ladder can fall back to (`simplify` in `packages/pipeline/src/stages/open-ladder.ts`) and a bot skill in `packages/verify/src/dynamic/open/`, or the pipeline cannot prove games that use it.
- **A generated open world ships only when the bots proved it.** Each story mission and the finale are played by the bot; the open-world repair ladder (`packages/pipeline/src/stages/open-ladder.ts`) simplifies or cuts failing missions, keeps the districts and the story chain, and fails the job honestly when it cannot. `PIPELINE_OPEN_WORLD=0` switches open worlds off.
- **Mature themes and the four limits.** Violence, guns, crime, police, drugs, gore and strong language are written plainly once the creator confirms they are 18 or older (`job.mature.confirmed`); without it they are toned down. Four limits hold for every game and are stated once in `packages/spec/src/content.ts` (`CONTENT_LIMITS`): no sexual content, nothing that sexualises minors, no targeting of real people, no real-world harm instructions. Never weaken them, and never add code that rephrases, splits or retries a request to get past a model provider's refusal.
- **Proof for the reference games:** `GEN_OPEN_ACCEPTANCE=1 scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/open.acceptance.test.ts` plays every story mission and the finale of both on seeds 1 to 5, then again with every failable story stage failed once on purpose and retried (the drill pass), and on the city probes losing three and five wanted stars and checks that traffic keeps moving (about three minutes). It is off in the normal suite; run it after changing the open-world sim, generator or bot.

## Commands

```bash
pnpm install
pnpm test                          # vitest, all packages (about 10 minutes on the build machine)
pnpm vitest run packages/sim       # one package's tests
pnpm --filter @gen/sim typecheck   # typecheck one package
pnpm typecheck                     # typecheck everything, two packages at a time
pnpm dev                           # web app on :3000, API in process (PIPELINE=fake for no model calls)
pnpm --filter @gen/server dev      # API only on :8787
pnpm lambda:build                  # Lambda bundles into packages/server/dist/lambda
```

Package-specific scripts (playtest, worldgen previews, library generation, pipeline runs) are listed in each package's README.

## Memory limits

The build machine has 15 GB of memory and has been killed once by running too much at once.

- `vitest.config.ts` caps workers at 3. Several suites start child processes (playtests, performance benches), so do not raise it, and run the whole suite at most once per task. Run the package you changed instead.
- `pnpm typecheck` runs with `--workspace-concurrency=2`. Do not run it in parallel with the test suite.
- Run at most one headless browser at a time (`packages/runtime` scripts `shots`, `player-check`, the `dev-ui` flows). They use Playwright, which is not a repo dependency: it resolves from the machine's global `NODE_PATH`.
- Start long commands one at a time and wait for them to finish.
- When several agents work at once, wrap every test, typecheck and headless-browser command in the machine-wide gate: `scripts/heavy.sh pnpm vitest run packages/sim`, `scripts/heavy.sh pnpm --filter @gen/sim typecheck`, `scripts/heavy.sh --browser node packages/runtime/scripts/shots.mjs`. Three separate pools: at most three test commands, two type checks and two browsers run at a time across every worktree; the rest wait. A scripted browser run under software WebGL can take most of an hour, which is why browsers do not share the test pool.

## Branches and worktrees

- `main` is the integration branch and the branch that is deployed. A push to `main` that touches `packages/`, `infra/` or `library/` deploys to AWS automatically. `v1` is the branch the first version was built on and is kept as history.
- Larger pieces of work get a topic branch off `main` (for example `fixing_text`, `openworld`, `reliability`). Agents working in parallel each take a sub-branch (`openworld-s1`, `fixing_text-ui`) in their own git worktree under `.claude/worktrees/`, and the lead merges them into the topic branch and the topic branch into `main`.
- A new worktree may start on an old commit. Start with `git checkout -B <your branch> <topic branch>`, then `git status` to make sure nothing stale is staged, then `pnpm install --offline --frozen-lockfile`.
- Commit in logical stages with clear messages. End commit messages with the attribution lines your session specifies.
- Do not push from a feature worktree unless the lead said so. The lead integrates and pushes.
- Never use bare `git stash` or `git stash pop`: the stash is shared by every worktree.

## Deploying

**AWS.** Deploys run only in GitHub Actions, which hold the repository secrets. Pushes to `main` that touch `packages/`, `infra/` or `library/` deploy automatically (`.github/workflows/deploy-aws.yml`). To redeploy without such a change, append one dated line saying why to `infra/deploy-request` and push it (`.github/workflows/deploy-request.yml`). From a feature worktree, ask the lead to request the deploy. See `docs/OPERATIONS.md` for what the deploy does and how to check it.

**Vercel.** Run `scripts/deploy-vercel.sh` (add `--preview` for a preview deployment) with `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` set; neither is stored in the repo. The script deploys a `git archive` export of `HEAD` rather than the working tree, for two reasons: on the Vercel Hobby plan a deployment whose commit author is not the account owner is blocked, and a tree with no `.git` metadata avoids that check; and an export guarantees only committed files ship. Commit before you deploy. The Vercel project's root directory is `apps/web`; at build time `next.config.ts` reads `infra/outputs.json` to find the API and CDN.

## Reading CI from a session without the GitHub UI

The `gh` CLI is authenticated through the workspace proxy. `{owner}/{repo}` is filled in by `gh` from the current repository.

```bash
# Recent workflow runs on a branch
gh api "repos/{owner}/{repo}/actions/runs?branch=main&per_page=10" \
  --jq '.workflow_runs[] | [.name, .head_sha[0:7], .status, .conclusion, .id] | @tsv'

# Jobs and steps of one run: which step failed
gh api repos/{owner}/{repo}/actions/runs/<run id>/jobs \
  --jq '.jobs[] | .name, .id, (.steps[] | "  \(.number) \(.name) \(.conclusion)")'

# Annotations of a job (a job id is also its check-run id): failed assertions, deploy errors, smoke headlines
gh api repos/{owner}/{repo}/check-runs/<job id>/annotations --jq '.[] | "\(.path):\(.start_line) \(.message)"'

# Full log of a job, filtered
gh api repos/{owner}/{repo}/actions/jobs/<job id>/logs | grep -E 'FAIL|×|Error' | head -40

# Check runs for a pushed commit
gh api repos/{owner}/{repo}/commits/<full sha>/check-runs --jq '.check_runs[] | [.name, .status, .conclusion, .id] | @tsv'
```

The deploy workflow and the pipeline smoke workflow write their results as annotations on purpose, so the annotations call is usually enough.

## Workspace quirks

- Outbound HTTPS goes through a proxy. Node's built-in `fetch` only uses it with `NODE_USE_ENV_PROXY=1` (the `@gen/pipeline gen` script sets it).
- The OpenAI, Vercel and SubQ keys are network secrets injected by the proxy. Code never sees them: pass a placeholder where an SDK insists on a key (`proxy-injected`; the Vercel CLI needs an alphanumeric one, which `deploy-vercel.sh` supplies). The server offers the Savant model choice only when `SUBQ_API_KEY` is set, so run it locally with `SUBQ_API_KEY=proxy-injected`.
- There is no Anthropic key in the build workspace. Locally the pipeline falls back to OpenAI stand-in models. To exercise the Claude path, use the `pipeline-smoke` workflow (see `docs/PIPELINE.md`).
- The AWS credentials visible in a build session are not valid for the account. AWS work goes through GitHub Actions.
- The AWS account sits under an organization policy that denies CloudFormation, DynamoDB and Lambda in every region tested except `us-east-2`. Do not move the stack.

## Style

- TypeScript strict, ES modules, no default exports for library code.
- Comments explain why and the contract, not what the next line does.
- Tests sit next to the code as `*.test.ts`. A feature is not done until a test or a headless playtest exercises it.
- Keep files focused. Prefer several small modules to one large one.

## Before you finish

- [ ] `pnpm --filter <package> typecheck` passes for every package you touched.
- [ ] The tests of every package you touched pass (`pnpm vitest run packages/<name>`).
- [ ] New behaviour has a test or is exercised by a playtest.
- [ ] Any change to `@gen/spec` is additive and called out in your report.
- [ ] Every enabled vocabulary id is still implemented (`packages/sim/src/coverage.test.ts`).
- [ ] A change to the open-world sim, generator or bot still passes the open-world acceptance run (see Open worlds), and a game without `spec.open` behaves as before.
- [ ] No raw numbers in prompts or schemas, no `Math.random` or clock reads in sim or worldgen, no existing game names in text.
- [ ] New player-facing text is plain and actionable; a new objective type, gate or item source has its instruction and target in `packages/sim/src/guide/`.
- [ ] No secrets, account ids or personal details in code, docs or commit messages.
- [ ] Docs that describe what you changed are updated (the package README, `docs/`).
- [ ] Work is committed in logical stages on your branch; nothing is pushed from a feature worktree.
