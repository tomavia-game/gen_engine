# Working in this repo (same content as AGENTS.md)

gen_engine turns a prompt into a playable browser game. Models write a compact game spec in a fixed vocabulary; hand-built engine code validates it, generates its levels, playtests it with bots and plays it.

Before you change anything structural, read `docs/ARCHITECTURE.md` (the system) and `docs/STATUS.md` (what is solid and what is not). `docs/README.md` lists every page; each package's `README.md` has its entry points, invariants and commands. `docs/PLAN.md`, `docs/FEEDBACK.md`, `docs/feedback/` and `docs/study/` are archive: do not update them or send a reader there.

## Layout and boundaries

| Package | Owns | Imports from `@gen/*` |
|---|---|---|
| `packages/spec` | The contracts: vocabulary, `GameSpec`, `BuiltWorld`, the `Sim` API, API and asset types, versions, every table of numbers (`src/tuning.ts`), HUD kit ids (`src/hud.ts`), text style and limits (`src/textStyle.ts`), handling models (`src/feel.ts` for open worlds, `src/feel2d.ts` for side and top view), four fixture games | none (zod only) |
| `packages/design` | Genre recipes, the design sheet, pattern cards, gameplay elements, palettes, voices, names, and the choice of HUD kit (`chooseHud`) and handling model (`chooseFeel`) | spec |
| `packages/sim` | The deterministic simulation; open-world systems in `src/open/`; handling in `src/handling/`; the guide in `src/guide/` | spec |
| `packages/worldgen` | `buildWorld(spec, seed)`: regional layouts, the open world in `src/open/`, world checks | spec |
| `packages/verify` | Static and text checks, progression solver, playtest bots, the test player, balance | spec, sim, worldgen |
| `packages/runtime` | The browser player: 2D and 3D renderers, the HUD kits (`src/ui/kits/`), the message director (`src/ui/director.ts`), input, audio, saves, the play recorder's shell | spec, design, sim, worldgen, telemetry (the dev harness also uses pipeline and assets) |
| `packages/assets` | Art library tooling | spec |
| `packages/pipeline` | Model stages, prompts, compile, repair, asset resolution, the text pass, revisions, the reference check, variant sets (`src/variants/`) | spec, design, verify, worldgen, assets |
| `packages/telemetry` | Play data: the recorder, the aggregator, traces, briefs for coding agents (`src/brief/`) | spec (the scripts and the bot's session also use sim, worldgen, verify) |
| `packages/server` | HTTP API, job runner, storage, Lambda entries, publishing, revisions, variant publishing (`src/variants/`), the play-data routes and export | spec, pipeline, telemetry, worldgen |
| `packages/evals` | Model evals on the engine's own jobs, and the ranking rule | spec, design, assets, pipeline, worldgen |
| `apps/web` | The Next.js site: create, play, gallery, creator area, `/variants`, `/evals`, the private `/play-data` | spec, design, runtime, server, evals |

| Folder | Holds |
|---|---|
| `infra/` | CloudFormation stack, deploy script, request files |
| `library/` | Generated art, `manifest.json`, `files.lock`, `ledger.jsonl` |
| `telemetry/` | How people play. Written by the `telemetry-export` workflow, never by hand |
| `variants/` | Variant sets, one game in several versions to compare: `set.json` by hand, `built/` by the build (`variants/README.md`) |
| `evals/` | Results of eval runs. Append-only history: never rename or remove a field |
| `skills/` | `<name>/SKILL.md`. Pipeline stages load the ones for game text (`story-stakes` and `signs-of-ai-writing` first) and open worlds. For agents working here: `product-prose` before writing site copy, docs, commits or reports, `play-data` for acting on a game's brief |

- The simulation never imports DOM, renderer or browser code, so bots can play games headless in Node.
- The renderer, input, audio and HUD talk only through the interfaces in `packages/runtime/src/contracts.ts`.
- The server touches the pipeline in one place (`packages/server/src/pipeline/index.ts`), through the `PipelineHost` seam in `@gen/spec`.
- Packages are consumed as TypeScript source; only the Lambda bundles and the site are built. Use relative imports inside a package and `@gen/<name>` across packages. Add a workspace dependency with `"@gen/spec": "workspace:*"`.

## Rules that keep the system sound

### Stored games keep working

- **Contract first.** Published games are immutable JSON that must keep loading: never rename or remove a field of a spec, bundle, job, report or API type in `@gen/spec`. Make the smallest additive change, keep the fixtures and every test passing, and call it out in your report. A tuning constant that no stored record holds may change.
- **Generator and simulation versions.** `spec.meta.gen` and `spec.meta.sim` are the versions a game was proved with; absent means 1. A change in `@gen/worldgen` or `@gen/sim` that would alter how a stored game builds or plays goes behind the next version: raise `GEN_VERSION` or `SIM_VERSION`, add a named constant, read it at the one place the behaviour changes, add a test that a stored game without the field builds or plays exactly as before, and a line to `SIM_CHANGES` saying what a player notices. The only other way is proof on every stored game by name: no stored game loses a playtest in the replay gate. An edit, a re-verification and a republish keep the versions a game holds; only the named republish option moves a game to the current simulation version, and it proves the game first. Steps: `docs/SPEC.md`, "Versions".
- **A new version constant has a compiled proof.** `settleGenVersion` and `settleOpenGenVersion` must read a new generator constant, or its rule never runs: its test compiles a game and reads `spec.meta.gen`.
- **A republish never makes a published number harder** (`neverHarder` in `packages/pipeline/src/rebalance.ts`), unless the request is for a harder difficulty than the game's own.
- **A variant is a comparison copy.** A game with `variant` on its record has no reference card and no edit token, and stays out of pooled lessons, calibration, `"republish": "all"` and the drafts back-fill. It is on no gallery shelf and not on the home page (`GET /api/games?variants=0`); the gallery lists its set once, linking to `/variants`. Its proof is its set's build: build every set again on the tree that is released.
- **Library files never change in place.** A file in `library/files.lock` never changes its bytes and never disappears (`packages/assets/src/lock.test.ts`); a redrawn picture keeps its asset id and gets a new file name. If a file was ever overwritten, add a row to `packages/runtime/src/assets/retired.ts`.

### The same input gives the same game

- **Determinism.** The browser rebuilds the world from `(spec, seed)`, and it must be the world the bots verified. In `@gen/sim` and `@gen/worldgen` use the seeded RNG only: never the clock, never `Math.random`.
- **The open-world generator is exact across browsers.** `packages/worldgen/src/open/` uses integer hashing, `+ - * /`, `Math.sqrt` and `Math.floor` only. `hygiene.test.ts` fails on anything else, and golden hashes of both reference worlds make any change deliberate.
- **The default models' path does not change by accident.** Everything specific to SubQ Savant hangs off the provider being `subq` or `MODEL_PRESET=savant`, and gameplay elements are off unless that preset or `PIPELINE_ELEMENTS=1` is set. `packages/pipeline/src/elements/identity.test.ts` holds a default game's prompts, schemas and compiled spec to recorded hashes. Re-record them only for a deliberate change to a prompt or to the design sheet's words, which the intake prompt lists.

### Games are fair and proved

- **A compile pass is bounded.** No pass of compile, the text pass or a check asks the progress search, the static check or `buildWorld` once per item, stage or sentence: one question for all of them, a cap on states, one world at most. Each such pass has a `*.cost.test.ts` that counts.
- **Vocabulary is implemented or disabled.** The sim implements every id in `packages/spec/src/vocab.ts` that is not `enabled: false` (`packages/sim/src/coverage.test.ts`). If you cannot implement one, disable it and check that `packages/design` no longer recommends it.
- **Tiers, not numbers.** Models write tiers (integers 1 to 5) and intent. Numbers live in `packages/spec/src/tuning.ts` and in code, never in a prompt, an authoring schema or a spec.
- **Geometry fits the player.** Generated side-view geometry respects `sideEnvelope`; a required jump stays within about 80% of what the player can do at that point. Every side-view handling model must still make each jump the generator assumes (`packages/sim/src/handling/flat.test.ts`).
- **Fairness floors.** Every enemy and boss attack shows a telegraph for at least `FAIR.minTell`; enemy projectiles stay under `FAIR.maxProjectileSpeedRatio` times the player's speed; a boss recovers for `FAIR.minRecovery` after each attack and keeps at most `FAIR.maxMinions`. Open worlds add `OPEN_FAIR`: nothing hostile appears inside what the player can see or near a safehouse, a vehicle ram is announced, a respawn gives a grace period. Do not bypass the helpers in the sim that enforce these.
- **A game ships only when it was proved.** Bots and our test player of the chosen difficulty play every game. Numbers found too hard never ship, a boss nobody measured ships no harder than written, and no playtests is never a pass. The creator reads one playtest line that says what was run and never that a person can beat the game.
- **A change to the guide is a change to play.** The test player and the bots walk to the guide's target and act on the words of its `instruction` (`packages/sim/src/guide/`), so changing either needs the replay gate. The test player also reads the guide's `reason`, the how-lines and a mission's failure text at a speed set by their word count: reword one with the same number of words, or run the gate. Shorter words for the screen go in `brief`. `packages/verify/src/guide-targets.test.ts` holds the reference games' targets.

### Text and content

- **Game text is plain and tells the player what to do.** A player must always be able to read the goal, the next step and where it is. The simulation writes every instruction, target and control hint from the spec's names and the real world, and the HUD shows those, not model prose. Never add a mood-only or cryptic line where the player needs an instruction.
- **A line about the game is read from the game that ships.** What the creator or the player is told (counts, givers, places, what was eased or cut) is written after the last pass that can change it. A promise the game cannot keep is said, not dropped (`docs/PROMISES.md`).
- **Model-written text says only what the screen cannot show**, in few, whole, ordinary sentences. The pipeline settles what is at stake before any line is written, gives each speaker a card, and has a model read the result cold, as a stranger would. In a new game a failing line is written again whole or left out, never shortened, and a slot with nothing to say stays empty. The writing rules are in `skills/`, the limits in `spec.meta.text`, the checks in `plainTextIssues`, and the one list of signs of machine writing in `packages/verify/src/signs.ts`. A stored game keeps the text rules it was written under (`docs/PIPELINE.md`, "Game text").
- **Strings fixed in code follow the same signs.** `packages/verify/src/fixed-text.test.ts` reads them out of the simulation, the design sheet, the player and the site.
- **One place decides what the screen says.** The message director (`packages/runtime/src/ui/director.ts`, `MESSAGE_POLICY`) decides which text is shown and when. A HUD component or kit draws `director.screen(state)` and the notice lanes and never reads instruction, tutorial or event text itself (`packages/runtime/src/ui/kits/render.test.ts`).
- **No existing intellectual property in game text.** No names of existing games, characters or franchises. `renameProtected` and the verify text check enforce it against `packages/design/src/names.ts`. Pattern cards may cite reference games only in their internal `learnedFrom` field.
- **Mature themes and the four limits.** Violence, guns, crime, police, drugs, gore and strong language are written plainly once the creator confirms they are 18 or older (`job.mature.confirmed`); without it they are toned down. Four limits hold for every game (`CONTENT_LIMITS` in `packages/spec/src/content.ts`): no sexual content, nothing that sexualises minors, no targeting of real people, no real-world harm instructions. Never weaken them, and never add code that rephrases, splits or retries a request to get past a model provider's refusal.

### Privacy and secrets

- **Play data is a closed set.** Nothing a client sent reaches a committed file, a prompt or a log line unless it is a member of a closed set the code already knows (`docs/TELEMETRY.md`). `packages/telemetry/src/aggregate/hostile.test.ts` proves it for files and prompts; for log lines it is held by review. A count of people is a count of address-days, not of persons: say so wherever such a number is shown.
- **A game's play data starts with its first play; what crosses games keeps its floors.** A game's file, traces and brief are committed from one play; lessons, calibration and what verification reads use only games above the floors in `TELEMETRY_LIMITS`. A brief quotes the title and objective lines of the game's own bundle, so the step that opens public issues is a dry run until the repository variable `PLAY_DATA_ISSUES` is `1`.
- **No secrets in the repo.** Keys reach code through the environment only, and no workflow gives a secret a fallback written in the file (`packages/server/src/deploy.test.ts`). No account ids or personal details in code, docs or commit messages.

## What a creator can set and change

- **Difficulty.** The design sheet always asks: Relaxed, Balanced or Tough. Verification then plays the game with the test player of that profile (`PROFILE_FOR` in `packages/spec/src/human.ts`). `PIPELINE_HUMAN=0` switches the stage off.
- **Controls.** Bindings are data (`packages/spec/src/controls.ts`); a spec lists only the actions that differ from the defaults. A creator's save publishes the next version, changes only `spec.controls`, makes no model call and uses none of the three edits. A player's own bindings stay in their browser.
- **Words, the screen look and handling.** Sheet questions set how people talk and how much the game says (`spec.meta.text`), which HUD kit the game wears (`spec.meta.hud`, `docs/HUD.md`) and how it handles (`spec.feel`, `docs/FEEL.md`; asked for an open world, and for another game when its genre has one view). Without an answer compile picks, the same way every time. A stored game without `meta.hud` gets a kit chosen from its own spec when it loads. A revision keeps all three.
- **Saves.** The save hash ignores `controls` and `meta.hud`.
- **Edits after generation.** A creator can ask for changes in their own words, within `REVISION_LIMITS`. The changed game is proved by the bots before it is published as the next version; any other ending leaves the published version untouched and gives the edit back. An edit never makes a fight harder unless asked, never publishes text that promises a rule the game lacks, and never cuts a gate unasked. `REVISIONS=0` switches editing off.

**Handling is one optional field, `spec.feel`**: a model name and tiers, with every number in `packages/spec/src/feel.ts` and `packages/spec/src/feel2d.ts`. Open worlds, side view and top view each have their own models. Compile writes the field into every new game; a game without it plays and is proved exactly as before (`feel.identity.test.ts` and `feel2d.identity.test.ts` in `packages/verify`). A new move needs a bot skill, or no mission may need it. `PIPELINE_FEEL=0` switches the choice off.

## Open worlds

A game with `spec.open` is one seamless world with missions, in a city or a survival family (`docs/OPENWORLD.md`; the optional systems are in `docs/FLESHOUT.md`).

- **Everything open-world is behind `spec.open`**, in `open/` folders. A game without it parses, builds, plays and verifies exactly as before.
- **The systems on top are opt-in, one spec field each**, and nothing optional may be required for a story mission or the finale unless a stage's objective names it.
- **Three cameras** (`spec.meta.camera`): anything drawn in the world must read in all three.
- **A new mission objective, fail condition or gate kind** needs its instruction, target and how-to line in `packages/sim/src/guide/`, a simpler form the ladder can fall back to (`packages/pipeline/src/stages/open-ladder.ts`) and a bot skill in `packages/verify/src/dynamic/open/`, or the pipeline cannot prove games that use it.
- **A generated open world ships only when the bots proved every story mission and the finale.** The ladder simplifies or cuts failing missions and fails the job honestly when it cannot. `PIPELINE_OPEN_WORLD=0` switches open worlds off.

## Commands

```bash
pnpm install
pnpm test                          # vitest, all packages (about 10 minutes)
pnpm vitest run packages/sim       # one package's tests
pnpm --filter @gen/sim typecheck   # one package's types
pnpm typecheck                     # everything
pnpm dev                           # web app on :3000, API in process (PIPELINE=fake for no model calls)
pnpm --filter @gen/server dev      # API only on :8787
pnpm lambda:build                  # Lambda bundles
node scripts/comments.mjs check    # the comment budget
node scripts/docs-check.mjs        # every link, path, script and code name the docs mention exists
pnpm --filter @gen/pipeline skills                     # after editing a SKILL.md a stage loads
pnpm --filter @gen/pipeline variants list              # variant sets; also check <set> and build <set>
pnpm --filter @gen/telemetry brief <game id>           # what play data says is wrong in a game; repro replays the spot
scripts/heavy.sh --browser node packages/runtime/scripts/hud-sheets.mjs --out <dir>   # every HUD kit side by side
```

## Machine limits

The build machine has 15 GB of memory and running too much at once has killed it.

- When several agents work at once, wrap every test, typecheck and headless-browser command in the machine-wide gate: `scripts/heavy.sh pnpm vitest run packages/sim`, `scripts/heavy.sh pnpm --filter @gen/sim typecheck`, `scripts/heavy.sh --browser node packages/runtime/scripts/shots.mjs`.
- Run the package you changed. Run the whole suite at most once per task, and never beside `pnpm typecheck`.
- Do not raise the worker cap in `vitest.config.ts`.
- One headless browser at a time. Playwright is not a repo dependency: it resolves from the machine's global `NODE_PATH`.
- Start long commands one at a time and wait for them to finish. Playtests have wall-clock budgets, so a busy machine can fail one that a quiet machine passes.

## Branches and worktrees

- `main` is the integration branch and the deployed branch. Larger work gets a topic branch; agents in parallel each take a sub-branch in their own worktree under `.claude/worktrees/`, and the lead merges.
- A new worktree may start on an old commit. Start with `git checkout -B <your branch> <topic branch>`, then `git status`, then `pnpm install --offline --frozen-lockfile`.
- Commit in logical stages with clear messages, ending with the attribution lines your session specifies. Do not push from a feature worktree unless the lead said so.
- Never use bare `git stash` or `git stash pop`: the stash is shared by every worktree.

## Checks before a release

What a change needs before it is pushed to `main`:

| Change | Check |
|---|---|
| Simulation, generator, checks, bots, balance pass, or the guide's words | **The replay gate**: every stored game verified again without a model call. No game that passed may fail; explain every changed line in the commit that updates the baseline |
| Open-world simulation, generator or bot | **The acceptance run**, and again with `GEN_ACCEPT_SIM=<SIM_VERSION>`, because the reference games carry no simulation version |
| Handling: the sim, a model's row, the bot's use of it | The acceptance run with `GEN_ACCEPT_FEEL=1` for open worlds; the checks under "Proof" in `docs/FEEL.md` for side and top view |
| `apps/web`, `packages/runtime`, `packages/server` | **The browser flows**, which use the fixture pipeline. A new flow is one line in the script's `FLOWS` list and makes no model call |
| Words or layout on the HUD | `hud-sheets.mjs` with `--check` at every size (`docs/HUD.md`) |
| A merge | **Nothing lost**: the script lists every line a merged tip added that the merged tree lacks. Trace each to a later commit or a deliberate settlement |

```bash
scripts/replay-gate.sh run /path/outside/the/repo/after.tsv     # about 15 minutes
scripts/replay-gate.sh compare docs/feedback/replay/main-before.tsv /path/outside/the/repo/after.tsv
GEN_OPEN_ACCEPTANCE=1 scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/open.acceptance.test.ts
scripts/flows.sh                       # every flow; scripts/flows.sh revise gallery runs only those
scripts/lost-lines.py <repo> <merged sha> --since <base ref>
```

## Releasing

Deploys run only in GitHub Actions. A push to `main` that touches `packages/`, `infra/` or `library/` deploys AWS by itself. **The API goes first, then the site**, because a newer site can send the API a field it refuses; a rollback runs the other way. The steps, in short (`docs/OPERATIONS.md`, "Releasing", has each in full):

1. Push to `main`, wait for the AWS deploy, read `/api/health`.
2. Check every published game on the new build with an ops request that publishes nothing (`"republish": "all"`, `"republishMark": false`). A published game that fails holds the site back.
3. Publish variant sets that are new or built again, first as a dry run.
4. Only then deploy the site with `scripts/deploy-vercel.sh`, which ships a `git archive` of `HEAD`: commit first. Then prove the play-data path (`docs/TELEMETRY.md`, "Proving the live path").

The first deploy of a new stack needs the `CREATE_ACCESS_CODE` secret; a later deploy without it keeps the stack's code.

**Request files** start a workflow when a push changes them: `infra/deploy-request`, `infra/ops-request.json`, `.github/ops/logs-request.json`, `telemetry/export-request`, `packages/pipeline/smoke-request`, `evals/request`, `variants/text-request`. What each does, and how to run a round of evals, is in `docs/OPERATIONS.md`, "Workflows".

- Push each in a small push of its own: a path filter reads only the first 300 changed files of a push.
- `evals/request`, the smoke request and `variants/text-request` spend money. They run only on the branch their `@branch <name>` line names. The files travel with merges, so comment the run lines out again in the commit that records the results.
- Before merging, check that none of these files holds a request you did not mean to start on the target branch.

## Workspace quirks

- Outbound HTTPS goes through a proxy, which injects the OpenAI, Vercel and SubQ keys; code never sees them. Node's built-in `fetch` uses the proxy only with `NODE_USE_ENV_PROXY=1`. Pass `proxy-injected` where an SDK insists on a key; the server offers the Savant model choice only when `SUBQ_API_KEY` is set.
- There is no Anthropic key in the build workspace: locally the pipeline falls back to OpenAI stand-in models. Claude runs in the `pipeline-smoke`, `evals` and `text-variants` workflows.
- The AWS credentials in a build session are not valid for the account. AWS work goes through GitHub Actions; the commands to read a run without the GitHub site are in `docs/OPERATIONS.md`, "Checking health".
- The stack lives in `us-east-2`; an organization policy denies its services elsewhere. Do not move it.

## Style

- TypeScript strict, ES modules, no default exports for library code. Keep files focused: several small modules rather than one large one.
- **Code carries no comments.** Names, types and small functions say what the code does. The why goes in the package README or `docs/`, once. Allowed: compiler and tool directives (`@ts-expect-error`, `eslint-disable`, `@vite-ignore`) and, rarely, one line where a reader would otherwise "fix" correct code. `node scripts/comments.mjs check` fails when a package's comment lines pass 0.5% of its lines (CI runs it); `node scripts/comments.mjs strip` removes them.
- **Docs say how the system works now, briefly.** When you change behaviour, change the one place that describes it. No diaries, ledgers, review logs or per-change write-ups unless the owner asks: git history is the log.
- **Docs are checked.** `node scripts/docs-check.mjs` (CI runs it) fails when a current page names a link, a path, a pnpm script or a code name the repo does not have. Name code by its path or its exported name in backticks, and prefer the name of a constant to its number.
- **A change is something a player or the owner can see.** Report what is different in play, on the site or in the data, with a screenshot, a clip, a number or a command that shows it. Prose about the work is not the result.
- Tests sit next to the code as `*.test.ts`. A feature is not done until a test or a headless playtest exercises it.

## Before you finish

- [ ] The typecheck and the tests pass for every package you touched, and new behaviour has a test or a playtest.
- [ ] `node scripts/comments.mjs check` and `node scripts/docs-check.mjs` pass, and the one page that describes what you changed is updated.
- [ ] Every check in "Checks before a release" that your change calls for has run, or your report says it has not.
- [ ] Your report names every addition to `@gen/spec`.
- [ ] No file in `library/files.lock` changed, no request file holds a request you did not mean to start, and no secret, account id or personal detail is in code, docs or commit messages.
