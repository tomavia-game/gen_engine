# Working in this repo (same content as AGENTS.md)

gen_engine turns a prompt into a playable browser game. Models write a compact game spec in a fixed vocabulary; hand-built engine code validates it, generates its levels, playtests it with bots and plays it.

Before changing anything structural read `docs/ARCHITECTURE.md` (the system) and `docs/STATUS.md` (what is solid and what is not). `docs/README.md` lists every page; each package's `README.md` has its entry points, invariants and commands. `docs/PLAN.md`, `docs/FEEDBACK.md`, `docs/feedback/` and `docs/study/` are archive: do not update them, and do not send a reader there to understand the system.

## Layout and boundaries

| Package | Owns | Imports from `@gen/*` |
|---|---|---|
| `packages/spec` | The contracts: vocabulary, `GameSpec`, `BuiltWorld`, the `Sim` API, asset manifest, slot keys, tuning tables, API types, the pipeline host seam, content limits, controls, revisions, HUD kit ids (`src/hud.ts`), the text style and its limits (`src/textStyle.ts`), the handling models and their numbers (`src/feel.ts`), play-data formats, reference cards, versions, four fixture games | none (zod only) |
| `packages/design` | Palettes, genre recipes, the design sheet, pattern cards, gameplay elements, voices, the choice of HUD kit (`chooseHud`) and of handling model (`chooseFeel`), protected names | spec |
| `packages/sim` | The deterministic simulation; open-world systems in `src/open/`; handling in `src/handling/`; the guide in `src/guide/` | spec |
| `packages/worldgen` | `buildWorld(spec, seed)`: regional layouts, the open world in `src/open/`, world checks | spec |
| `packages/verify` | Static checks, progression solver, playtest bots, the test player, balance | spec, sim, worldgen |
| `packages/runtime` | The browser player: 2D and 3D renderers, the HUD kits (`src/ui/kits/`), the message director (`src/ui/director.ts`), input, audio, saves, the play recorder's shell | spec, design, sim, worldgen, telemetry (the dev harness also uses pipeline and assets) |
| `packages/assets` | Art library tooling | spec |
| `packages/pipeline` | Model stages, prompts, compile, repair, asset resolution, the text pass, revisions, the reference check, variant sets (`src/variants/`) | spec, design, verify, worldgen, assets |
| `packages/telemetry` | Play data: the pure session recorder, the aggregator, per-play traces, briefs for coding agents (`src/brief/`), the committed files as imports | spec (the scripts and the bot's session also use sim, worldgen, verify) |
| `packages/server` | HTTP API, job runner, storage, Lambda entries, publish, revisions, variant publishing (`src/variants/`), the play-data route, its export and the owner's play-data routes | spec, pipeline, telemetry, worldgen |
| `packages/evals` | Model evals on the engine's own jobs, and the ranking rule | spec, design, assets, pipeline, worldgen |
| `apps/web` | The Next.js site: create, play, gallery, creator area, `/variants`, `/evals`, the private `/play-data` | spec, design, runtime, server, evals |
| `infra/` | CloudFormation stack, deploy script, request files | |
| `library/` | Generated art, `manifest.json`, `files.lock`, `ledger.jsonl` | |
| `telemetry/` | How people play: per game its numbers, traces and brief; lessons and calibration across games; the probe file. Written by the `telemetry-export` workflow, never by hand | |
| `variants/` | Variant sets, one game in several versions to compare: `set.json` by hand, `built/` by the build (`variants/README.md`) | |
| `evals/` | Results of eval runs. Append-only history: never rename or remove a field | |
| `skills/` | Agent skills (`<name>/SKILL.md`): writing game text and designing open worlds, loaded by pipeline stages; `play-data`, for a coding agent acting on a game's brief | |

- The simulation never imports DOM, renderer or browser code. That lets bots play games headless in Node and lets a second renderer exist.
- The renderer, input, audio and HUD talk only through the interfaces in `packages/runtime/src/contracts.ts`.
- The server touches the pipeline in exactly one place (`packages/server/src/pipeline/index.ts`), through the `PipelineHost` seam in `@gen/spec`.
- Packages are consumed as TypeScript source. There is no build step except the Lambda bundles and the Next.js build. Use relative imports inside a package and `@gen/<name>` across packages. Add a workspace dependency with `"@gen/spec": "workspace:*"`.

## Rules that keep the system sound

### Stored games keep working

- **Contract first.** `@gen/spec` is the contract between every package and between the pipeline and stored games. Published games are immutable JSON that must keep loading: never rename or remove a field of a spec, bundle, job, report or API type. Make the smallest additive change, keep the fixtures and every test passing, and call it out in your report. A tuning constant that no stored record holds may change.
- **Versions.** `spec.meta.gen` (what the generator builds) and `spec.meta.sim` (the rules of play) are the versions a game was proved with; absent means 1. A change in `@gen/worldgen` or `@gen/sim` that would alter how a stored game builds or plays goes behind the next version: raise `GEN_VERSION` or `SIM_VERSION`, add a named constant, read it at the one place the behaviour changes. The only other way is proof on every stored game by name; for a rule of play that means no stored game loses a playtest in the replay gate. Compile writes the versions into a new game. An edit, a re-verification and a republish keep the versions a game holds; a stored game moves to the current simulation version only through the named republish option, which proves it first. Add a test that a stored game without the field builds or plays exactly as before, and a line to `SIM_CHANGES` saying what a player notices. Constants, rules and steps: `docs/SPEC.md`, "Versions".
- **A republish never makes a published number harder** (`neverHarder` in `packages/pipeline/src/rebalance.ts`). The one exception is a request for a harder difficulty than the game's own.
- **A variant is a comparison copy.** A game with `variant` on its record has no reference card and no edit token, and stays out of pooled lessons, calibration, `"republish": "all"` and the drafts back-fill. Its proof is its set's build: build every set again on the tree that is released.
- **Library files never change in place.** A file in `library/files.lock` never changes its bytes and never disappears; a redrawn picture keeps its asset id and gets a new file name. `packages/assets/src/lock.test.ts` checks it. If a file was ever overwritten, add a row to `packages/runtime/src/assets/retired.ts`.

### The same input gives the same game

- **Determinism.** Same spec, world, seed and inputs give the same result. In `@gen/sim` and `@gen/worldgen` use the seeded RNG only. Never read the clock, never call `Math.random`. The browser rebuilds the world from `(spec, seed)`, so a nondeterministic generator would make the game people play differ from the one the bots verified.
- **The open-world generator is exact across browsers.** `packages/worldgen/src/open/` uses integer hashing, `+ - * /`, `Math.sqrt` and `Math.floor` only. `hygiene.test.ts` fails on anything else, and golden hashes of both reference worlds make any change deliberate.
- **The default models' path does not change by accident.** Everything specific to SubQ Savant hangs off the provider being `subq` or `MODEL_PRESET=savant`, and gameplay elements are off unless that preset or `PIPELINE_ELEMENTS=1` is set. `packages/pipeline/src/elements/identity.test.ts` holds a default game's prompts, schemas and compiled spec to recorded hashes. Re-record them only for a deliberate prompt change.

### Games are fair and proved

- **Vocabulary is implemented or disabled.** Every id in `packages/spec/src/vocab.ts` that is not `enabled: false` is implemented by the sim; `packages/sim/src/coverage.test.ts` checks it. If you cannot implement one, disable it and check that `packages/design` no longer recommends it.
- **Tiers, not numbers.** Models write tiers (integers 1 to 5) and intent. Numbers live in `packages/spec/src/tuning.ts` and in code. Never put a raw balance number into a prompt, an authoring schema or a spec.
- **Geometry fits the player.** Generated side-view geometry respects `sideEnvelope`; a required jump stays within about 80% of what the player can do at that point.
- **Fairness floors.** Every enemy and boss attack shows a telegraph for at least `FAIR.minTell`; enemy projectiles stay under `FAIR.maxProjectileSpeedRatio` times the player's speed; a boss recovers for `FAIR.minRecovery` after each attack and keeps at most `FAIR.maxMinions`. Open worlds add `OPEN_FAIR`: nothing hostile appears inside what the player can see or near a safehouse, a vehicle ram is announced, a respawn gives a grace period. The sim enforces these in code; do not bypass the helpers that do it.
- **A game ships only when it was proved.** Verification plays every game with bots and with our test player of the chosen difficulty. Numbers found too hard never ship, a boss nobody measured ships no harder than written, and no playtests is never a pass. The creator reads one playtest line that says what was run and never that a person can beat the game.
- **A change to the guide is a change to play.** The test player and the bots walk to the guide's target and act on the words of its `instruction` (`packages/sim/src/guide/`), so a new instruction or target changes how stored games are verified. It needs the replay gate like any simulation rule. Shorter words for the screen go in `brief` and the how-lines; `packages/verify/src/guide-targets.test.ts` holds the reference games' targets.

### Text and content

- **Game text is plain and tells the player what to do.** A player must always be able to read the goal, the next step and where it is. The simulation writes every instruction, target, next step and control hint itself from the spec's names and the real world; the HUD shows those, not model prose. Model-written text carries only what the screen cannot show, in the voice and inside the limits of the game's text style (`spec.meta.text`, `TEXT_LIMITS`). It follows the writing skills in `skills/`, is checked by `plainTextIssues` in `@gen/verify`, and is repaired by the pipeline's text pass, which only cuts in a game with a text style. A game without the field keeps the rules it was written under. Never add a mood-only or cryptic line where the player needs an instruction.
- **One place decides what the screen says.** The message director (`packages/runtime/src/ui/director.ts`, `MESSAGE_POLICY`) decides which text is shown and when, in every game. A HUD component or kit draws `director.screen(state)` and the notice lanes and never reads instruction, tutorial or event text itself (`packages/runtime/src/ui/kits/render.test.ts`).
- **No existing intellectual property in game text.** No names of existing games, characters or franchises. `renameProtected` and the verify text check enforce it against `packages/design/src/names.ts`. Pattern cards may cite reference games only in their internal `learnedFrom` field.
- **Mature themes and the four limits.** Violence, guns, crime, police, drugs, gore and strong language are written plainly once the creator confirms they are 18 or older (`job.mature.confirmed`); without it they are toned down. Four limits hold for every game, stated once in `packages/spec/src/content.ts` (`CONTENT_LIMITS`): no sexual content, nothing that sexualises minors, no targeting of real people, no real-world harm instructions. Never weaken them, and never add code that rephrases, splits or retries a request to get past a model provider's refusal.

### Privacy and secrets

- **A compile pass is bounded.** No pass of compile, the text pass or a check asks the progress search, the static check or `buildWorld` once per item, stage or sentence: one question for all of them, a cap on states, one world at most. Each such pass has a `*.cost.test.ts` that counts.
- **A line about the game is read from the game that ships.** What the creator or the player is told (counts, givers, places, what was eased or cut) is written after the last pass that can change it. A promise the game cannot keep is said, not dropped ([docs/PROMISES.md](docs/PROMISES.md)).
- **A new version constant has a compiled proof.** `settleGenVersion` and `settleOpenGenVersion` must read a new generator constant, or its rule never runs: its test compiles a game and reads `spec.meta.gen`.
- **Play data is a closed set.** Nothing a client sent reaches a committed file, a prompt or a log line unless it is a member of a closed set the code already knows: vocabulary ids at the route, every other id checked against the game version's own bundle at the export, lessons written by code from fixed words and checked again before a prompt. `packages/telemetry/src/aggregate/hostile.test.ts` proves it for files and prompts; for log lines it is held by review. A count of people is a count of address-days, not of persons: say so wherever such a number is shown.
- **A game's play data starts with its first play; what crosses games keeps its floors.** A game's file, its per-play traces and its brief are committed from one play; lessons, calibration and what verification reads use only games above the floors in `TELEMETRY_LIMITS`. A brief quotes the title and objective lines of the game's own bundle, so the step that opens public issues is a dry run until the repository variable `PLAY_DATA_ISSUES` is `1`. Detail: `docs/TELEMETRY.md`.
- **No secrets in the repo.** Keys reach code through the environment only. No account ids or personal details in code, docs or commit messages.

## What a creator can set and change

- **Difficulty.** The design sheet always asks: Relaxed, Balanced or Tough. Verification then plays the game with the test player of that profile (`PROFILE_FOR` in `packages/spec/src/human.ts`). `PIPELINE_HUMAN=0` switches the stage off.
- **Controls.** Bindings are data (`packages/spec/src/controls.ts`); a spec lists only the actions that differ from the defaults. A creator's save publishes the next version, changes only `spec.controls`, makes no model call and uses none of the three edits. The save hash ignores `controls`. A player's own bindings stay in their browser.
- **Words, the screen look and handling.** Sheet questions set how people talk and how much the game says (`spec.meta.text`), which HUD kit the game wears (`spec.meta.hud`, "Pick for me" by default; `docs/HUD.md`) and, in an open world, how it handles (`spec.feel`, "Choose for me" by default). Without an answer compile picks, the same way every time; the HUD answer reaches no prompt. A stored game without `meta.hud` gets a kit chosen from its own spec when it loads. A revision keeps all three, and the save hash ignores `meta.hud`.
- **Edits after generation.** A creator can ask for changes in their own words, within `REVISION_LIMITS`. The changed game is proved by the bots before it is published as the next version; any other ending leaves the published version untouched and gives the edit back. An edit never makes a fight harder unless asked, never publishes text that promises a rule the game lacks, and never cuts a gate unasked. `REVISIONS=0` switches editing off.

## Open worlds

A game with `spec.open` is one seamless world with missions, in a city or a survival family (`docs/OPENWORLD.md`; the optional systems are in `docs/FLESHOUT.md`).

- **Everything open-world is behind `spec.open`**, in `open/` folders. A game without it parses, builds, plays and verifies exactly as before.
- **The systems on top are opt-in, one spec field each**, and optional content never blocks the story: nothing optional may be required for a story mission or the finale unless a stage's objective names it.
- **Three cameras** (`spec.meta.camera`): anything drawn in the world must read in all three.
- **Handling is one optional field, `spec.feel`** (`docs/FEEL.md`): a model name and tiers, with every number in `packages/spec/src/feel.ts`. A game without it plays and is proved exactly as before (`packages/verify/src/dynamic/open/feel.identity.test.ts`). Compile writes it for new open worlds only; an edit or a republish keeps what a game holds. A new move needs a bot skill, or no mission may need it. `PIPELINE_FEEL=0` switches the choice off.
- **A new mission objective, fail condition or gate kind** needs its instruction, target and how-to line in `packages/sim/src/guide/`, a simpler form the ladder can fall back to (`packages/pipeline/src/stages/open-ladder.ts`) and a bot skill in `packages/verify/src/dynamic/open/`, or the pipeline cannot prove games that use it.
- **A generated open world ships only when the bots proved every story mission and the finale.** The ladder simplifies or cuts failing missions and fails the job honestly when it cannot. `PIPELINE_OPEN_WORLD=0` switches open worlds off.
- **The acceptance run** is off in the normal suite. Run it after changing the open-world sim, generator or bot, again with `GEN_ACCEPT_SIM=<SIM_VERSION>` (the reference games carry no simulation version), and with `GEN_ACCEPT_FEEL=1` after a change to handling in the sim, a model or the bot:

```bash
GEN_OPEN_ACCEPTANCE=1 scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/open.acceptance.test.ts
```

## Commands

```bash
pnpm install
pnpm test                          # vitest, all packages (about 10 minutes)
pnpm vitest run packages/sim       # one package's tests
pnpm --filter @gen/sim typecheck   # typecheck one package
pnpm typecheck                     # typecheck everything
pnpm dev                           # web app on :3000, API in process (PIPELINE=fake for no model calls)
pnpm --filter @gen/server dev      # API only on :8787
pnpm lambda:build                  # Lambda bundles
node scripts/comments.mjs check    # the comment budget
node scripts/docs-check.mjs        # every link, path, script and code name the docs mention exists
pnpm --filter @gen/pipeline variants list              # variant sets; also check <set> and build <set>
pnpm --filter @gen/telemetry brief <game id>           # what play data says is wrong in a game; repro replays the spot
scripts/heavy.sh --browser node packages/runtime/scripts/hud-sheets.mjs --out <dir>   # every HUD kit side by side
```

## Machine limits

The build machine has 15 GB of memory and has been killed by running too much at once.

- When several agents work at once, wrap every test, typecheck and headless-browser command in the machine-wide gate: `scripts/heavy.sh pnpm vitest run packages/sim`, `scripts/heavy.sh pnpm --filter @gen/sim typecheck`, `scripts/heavy.sh --browser node packages/runtime/scripts/shots.mjs`. Tests, type checks and browsers wait in separate pools.
- Run the package you changed. Run the whole suite at most once per task, and never beside `pnpm typecheck`.
- Do not raise the worker cap in `vitest.config.ts`.
- One headless browser at a time. Playwright is not a repo dependency: it resolves from the machine's global `NODE_PATH`.
- Start long commands one at a time and wait for them to finish.

## Branches and worktrees

- `main` is the integration branch and the deployed branch. Larger work gets a topic branch; agents in parallel each take a sub-branch in their own worktree under `.claude/worktrees/`, and the lead merges.
- A new worktree may start on an old commit. Start with `git checkout -B <your branch> <topic branch>`, then `git status`, then `pnpm install --offline --frozen-lockfile`.
- Commit in logical stages with clear messages, ending with the attribution lines your session specifies.
- Do not push from a feature worktree unless the lead said so.
- Never use bare `git stash` or `git stash pop`: the stash is shared by every worktree.

## Releasing

Deploys run only in GitHub Actions. A push to `main` that touches `packages/`, `infra/` or `library/` deploys AWS by itself. The site is deployed with `scripts/deploy-vercel.sh` (`VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` set; neither is in the repo), which ships a `git archive` of `HEAD`: commit first. Detail: `docs/OPERATIONS.md`.

**The API goes first, then the site**, because a newer site can send the API a field it refuses. A rollback runs the other way.

1. Push to `main`, wait for the AWS deploy, read `/api/health` (`"ok": true`, `"telemetry": true`, and `telemetryCounts` is there).
2. Push `infra/ops-request.json` with `"republish": "all"` and `"republishMark": false` in a push of its own: a check of every published game on the new build that publishes nothing. Read every line; a published game that fails holds the site back.
3. For a variant set that is new or built again (on the released tree, `built/` committed): push `infra/ops-request.json` with `"publishVariants"`, first as a dry run, then with `"publishVariantsApply": true`.
4. Only then deploy the site, and prove the play-data path (`docs/TELEMETRY.md`, "Proving the live path").

**Request files** start a workflow when a push changes them: `infra/deploy-request`, `infra/ops-request.json`, `.github/ops/logs-request.json`, `telemetry/export-request`, `packages/pipeline/smoke-request`, `evals/request`, `variants/text-request`. What each does is in `docs/OPERATIONS.md`, "Workflows".

- Push each in a small push of its own: a path filter reads only the first 300 changed files of a push.
- `evals/request`, the smoke request and `variants/text-request` spend money. They run only on the branch their `@branch <name>` line names. Comment the run lines out again in the commit that records the results (for the text request, the commit that holds the rebuilt set), because the file travels with merges.
- A round of eval runs is made on one `packages/` tree: land the code, then change nothing under `packages/` or in the library manifest until the last run is in, because a clean run on newer code leaves every earlier row unranked. The workflow does not commit `evals/index.json`; rebuild it with `pnpm --filter @gen/evals index`.
- Before merging, check that none of these files holds a request you did not mean to start on the target branch.

**Before a push to `main`:**

- **The replay gate**, after a change to the simulation, the generator, the checks, the bots or the balance pass. It verifies every stored game again with the checkout's code, without a model call. No game that passed may fail; explain every changed line in the commit that updates the baseline.

  ```bash
  scripts/replay-gate.sh run /path/outside/the/repo/after.tsv     # about 15 minutes
  scripts/replay-gate.sh compare docs/feedback/replay/main-before.tsv /path/outside/the/repo/after.tsv
  ```

- **The browser flows**, after a change to `apps/web`, `packages/runtime` or `packages/server`: `scripts/flows.sh` runs every flow against one local site with the fixture pipeline; `scripts/flows.sh revise gallery` runs only those. A new flow is one line in the script's `FLOWS` list and makes no model call.
- **Nothing lost in a merge**: `scripts/lost-lines.py <repo> <merged sha> --since <base ref>` lists every line a merged tip added that the merged tree lacks. Trace each to a later commit or a deliberate settlement.

## Reading CI without the GitHub UI

```bash
gh api "repos/{owner}/{repo}/actions/runs?branch=main&per_page=10" \
  --jq '.workflow_runs[] | [.name, .head_sha[0:7], .status, .conclusion, .id] | @tsv'
gh api repos/{owner}/{repo}/actions/runs/<run id>/jobs \
  --jq '.jobs[] | .name, .id, (.steps[] | "  \(.number) \(.name) \(.conclusion)")'
gh api repos/{owner}/{repo}/check-runs/<job id>/annotations --jq '.[] | "\(.path):\(.start_line) \(.message)"'
gh api repos/{owner}/{repo}/actions/jobs/<job id>/logs | grep -E 'FAIL|×|Error' | head -40
```

A job id is also its check-run id. The deploy, ops, export and smoke workflows write their results as annotations, at most ten notices a step; beyond that read the job's log.

## Workspace quirks

- Outbound HTTPS goes through a proxy, which injects the OpenAI, Vercel and SubQ keys; code never sees them. Node's built-in `fetch` uses the proxy only with `NODE_USE_ENV_PROXY=1`. Pass `proxy-injected` where an SDK insists on a key; the server offers the Savant model choice only when `SUBQ_API_KEY` is set.
- There is no Anthropic key in the build workspace: locally the pipeline falls back to OpenAI stand-in models. The Claude path runs in the `pipeline-smoke` and `evals` workflows.
- The AWS credentials in a build session are not valid for the account. AWS work goes through GitHub Actions.
- The stack lives in `us-east-2`; an organization policy denies its services elsewhere. Do not move it.

## Style

- TypeScript strict, ES modules, no default exports for library code.
- **Code carries no comments.** Names, types and small functions say what the code does. The why goes in the package README or `docs/`, once. Allowed: compiler and tool directives (`@ts-expect-error`, `eslint-disable`, `@vite-ignore`) and, rarely, one line where a reader would otherwise "fix" correct code. No file headers, no JSDoc prose, no section dividers, no notes about a past bug or who asked for a change. `node scripts/comments.mjs check` fails when a package's comment lines pass 0.5% of its lines (CI runs it); `node scripts/comments.mjs strip` removes them.
- **Docs say how the system works now, briefly.** No diaries: no milestone pages, ledgers, review logs, stream notes or per-change write-ups unless the owner asks. Git history is the log. When you change behaviour, change the one place that describes it; do not append a dated paragraph.
- **Docs are checked.** `node scripts/docs-check.mjs` (CI runs it) fails when a current page names a link, a path, a pnpm script or a code name the repo does not have. Name code by its path or its exported name in backticks, and prefer the name of a constant to its number.
- **A change is something a player or the owner can see.** Report what is different in play, on the site or in the data, with a screenshot, a clip, a number or a command that shows it. Process, checklists and prose about the work are not the result.
- Tests sit next to the code as `*.test.ts`. A feature is not done until a test or a headless playtest exercises it.
- Keep files focused. Prefer several small modules to one large one.

## Before you finish

- [ ] `pnpm --filter <package> typecheck` and the tests pass for every package you touched; new behaviour has a test or a playtest.
- [ ] `node scripts/comments.mjs check` and `node scripts/docs-check.mjs` pass.
- [ ] Any change to `@gen/spec` is additive and called out in your report.
- [ ] A change that would move how a stored game builds or plays sits behind a version, or is proven on every stored game by name.
- [ ] A change to the simulation, the generator, the checks, the bots or the balance pass has a replay gate run compared with the baseline.
- [ ] A change to the open-world sim, generator or bot passes the acceptance run, and a game without `spec.open` behaves as before.
- [ ] A change to `apps/web`, `packages/runtime` or `packages/server` passes `scripts/flows.sh`.
- [ ] Every enabled vocabulary id is still implemented; no raw numbers in prompts or schemas; no `Math.random` or clock reads in sim or worldgen.
- [ ] New player-facing text is plain and actionable, with no existing game names; a HUD element takes its words from the director; a new objective type, gate or item source has its instruction and target in the guide.
- [ ] No file in `library/files.lock` was changed or removed, and none of the request files listed under Releasing holds a request you did not mean to start.
- [ ] No secrets, account ids or personal details in code, docs or commit messages.
- [ ] The one page that describes what you changed is updated.
- [ ] Work is committed in logical stages on your branch; nothing is pushed from a feature worktree.
