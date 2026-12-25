# @gen/pipeline

<!-- paths: packages/pipeline/src -->

Prompt to verified game bundle. Model stages write flat authoring sections; code compiles them into a `GameSpec`, verifies and repairs it, resolves its art and returns a `GameBundle`. The host supplies the rest through `PipelineHost`. How it works: [docs/PIPELINE.md](../../docs/PIPELINE.md).

## Entry points (`src/index.ts`)

- `runIntake(prompt, host)`: is the idea allowed, which mature themes, the design axes and the design sheet's questions.
- `runPlan`, `checkNotes`: the plan review before a build, and the check of a creator's free text.
- `runPipeline(input, host)`: everything after the answers. `runPipelineDetailed` also returns timings, per-call cost, routing and the authoring sections.
- `runRevision(input, host)`: a creator's change to a finished game.
- `compile`, `decompile`: authoring sections to and from a spec.
- `reverify`, `rebalanceBundle`: prove a stored bundle again on this build, for a republish.
- `buildReference`, `referenceCheck`: reference cards and the check against published games.
- `createModels`, `resolveRouting`, `CostMeter`: the model router and the cost meter.

| Folder | Holds |
|---|---|
| `src/stages/` | Intake, design (brief, skeleton), fill, repair and the ladder steps (`fixes.ts`), promises, the tidy pass, the creator's list of changes, content review, visual check; open-world stages, repair mapping and ladder (`open*.ts`), story, flesh, consistency |
| `src/prompts/`, `src/skills/` | System prompts per stage, vocabulary rendering, which skills a stage loads, the mature-content blocks, the voice block (`voice.ts`); the bundled skills |
| `src/authoring/` | Authoring schemas, design axes and answer handling |
| `src/compile/` | `compile`, `decompile`, defaults, id and reference repair, the lock-and-key solver, pruning, versions (`gen.ts`, `sim.ts`), controls, the text style (`text.ts`), the HUD kit (`hud.ts`), the handling model (`feel.ts`); `compile/open/` for open worlds |
| `src/idea/` | The concept: its schema and prompt block (`concept.ts`), the parts it needs (`parts.ts`), how code scores and picks one (`pick.ts`), and which vocabulary is built (`switch.ts`). `compile/idea/` turns it into signature, shape, endings, memory, lasting changes and look; `compile/idea/late.ts` is the one place that asks the other packages for their builders |
| `src/drawings/` | What is drawn, the guide, the schema and the check for drawings by a model (`stages/drawings.ts`) |
| `src/text/` | The text pass: comprehension check, stable text keys, templates, briefings, the cold read, the speakers' cards and the line writer (`editor.ts`), rewriting a whole game (`rewrite.ts`), what is left empty (`whole.ts`), the cut to the older limits (`cut.ts`), text made true of the final game |
| `src/assets/` | The offline resolver, model matching, title card and custom sprites, what kind of thing a look names (`kind.ts`, `trade.ts`), reuse from a reference pack |
| `src/visuals/` | The visual plan: reach, coverage, the judge of generated images, acting on the plan |
| `src/reference/` | Reference cards and the reference check ([README](src/reference/README.md)) |
| `src/revise/` | Revisions: triage, the direct and section paths, confinement, the guards |
| `src/providers/` | Anthropic, OpenAI and SubQ clients, router, prices, cost meter, pace |
| `src/elements/` | The gameplay-element switch, prompt block and the identity test |
| `src/rebalance.ts`, `src/keep.ts` | Re-verifying a stored game and the never-harder rule |
| `src/variants/` | Variant sets: the `set.json` format, patches, `buildSet`, the built files ([`variants/README.md`](../../variants/README.md)) |
| `src/lessons.ts`, `src/calibration.ts` | Play data in prompts and in verification |
| `src/testing/` | Fake models and a virtual clock for tests |
| `examples/`, `smoke-results/` | Generated bundles and stored smoke results; the replay gate reads the latter |

## Invariants

- **Repair ends in a game the bot finished.** Add a cheaper fix as a code rung or a ladder step (a pure `Fix`, spec to spec, with a test), never by relaxing the verdict. A step may remove regions, people or items only because `text/stale.ts` rewrites the text afterwards.
- **Model repair replies merge by id** (`mergeSection`): entries a reply leaves out are kept.
- **A feature that is off adds nothing.** With no reference pack, no play data, no elements and no controls, every request and the compiled spec are byte-identical; `elements/identity.test.ts` holds two default games to recorded hashes.
- **The concept leads.** Every stage after `stageConcept` is given the chosen concept (`withConceptBlock`), and the player's own words win over it. A field the concept settles is kept on a second compile and through a revision (`Authoring.idea.fields`).
- **A shape is written once and built by the engine.** The model fills the shape and the goal line of each of its steps; `compile/idea/settle.ts` mends what a model gets wrong (a target that lies outside the place, a way in nobody can open, a clue on something that is picked up); `applyShape` from `@gen/spec` then writes the main quest, once in each compile. Last tasks that depend on how the game was played go through `routeFinales` (`compile/idea/finales.ts`). `SHAPES_PROVED_IN_OPEN_WORLDS` in `src/idea/switch.ts` is the one switch for shapes in open worlds.
- **The ladder protects the signature.** What surrounds the power is simplified first, then its knobs, then another power takes its place and the creator is told (`stages/idea-ladder.ts`). A game without one is the last step.
- **A drawn game asks for no picture.** Only the family `storybook` uses painted art.
- **Savant lives in its profile.** Its differences are in `SUBQ_PROFILE`, the pace and the plan check before the brief. Never add `if savant` to a stage.
- **Tiers, not numbers** in prompts and schemas, and schemas small enough for strict decoding.
- **Skills are bundled.** After editing a `SKILL.md` run the `skills` script, or `skills.test.ts` fails.
- **A republish never ships a harder number.** `neverHarder` in `rebalance.ts` keeps, per balance key, the lower of the published and the fresh multiplier, with the creator's own bias divided out and put back.
- **A refusal stays a refusal.** Nothing rephrases, splits or retries a request a provider refused.

## Commands

```bash
pnpm --filter @gen/pipeline typecheck
pnpm vitest run packages/pipeline                                   # offline: fake models on a virtual clock
pnpm --filter @gen/pipeline gen "a raccoon heist in a mansion" --no-images          # one real generation into out/<slug>/
pnpm --filter @gen/pipeline gen "an open world crime city" --no-images --open --static
pnpm --filter @gen/pipeline ref-probe --bundles DIR "a prompt"      # which published game a prompt would be compared with
pnpm --filter @gen/pipeline sameness DIR                            # how alike a set of specs or bundles is
pnpm --filter @gen/pipeline skills                                  # regenerate src/skills/bundle.gen.ts
pnpm --filter @gen/pipeline variants list                           # variant sets; also check <set> and build <set>
pnpm --filter @gen/pipeline exec tsx scripts/text-variants.ts <bundle> --out DIR      # a stored game's text rewritten under other styles (model calls)
pnpm --filter @gen/pipeline exec tsx scripts/replay.ts smoke-results/<run> --ladder   # replay stored results, no model calls
pnpm --filter @gen/pipeline exec tsx scripts/text-dump.ts smoke-results/<run>         # every game's text as a readable file
pnpm --filter @gen/pipeline exec tsx scripts/smoke-report.ts smoke-results
pnpm --filter @gen/pipeline exec tsx scripts/revise-roundtrip.ts smoke-results/<run>  # a no-op revision of each stored game
```

`PIPELINE_CONCEPT=0` makes a game the older way, without a concept; `PIPELINE_CONCEPT=all` offers every enabled power and shape even where the simulation here has not built it, for work on prompts; `PIPELINE_DRAWINGS=0` leaves every drawing to the engine.

Without `ANTHROPIC_API_KEY` every text stage runs on OpenAI stand-in models. The `gen` script sets `NODE_USE_ENV_PROXY=1`; other scripts that call providers need it set in the build workspace. `packages/pipeline/out/` is git-ignored.
