# @gen/pipeline

Prompt to verified game bundle. Model stages write flat authoring sections; code compiles them into a `GameSpec`, verifies and repairs it, resolves its art and returns a `GameBundle`. The host (the server's worker, or a script) supplies configuration, storage, progress and screenshots through `PipelineHost` (`@gen/spec/pipeline`).

## Entry points

`@gen/pipeline` (`src/index.ts`):

- `runIntake(prompt, host)`: moderation plus the small model; safety verdict, design axes, onboarding questions.
- `runPipeline(input, host)`: everything after the answers. `runPipelineDetailed` also returns timings, per-call cost, routing and the authoring sections.
- `compile`, `decompile`: authoring sections to and from the canonical spec.
- `renameProtected`: replaces names of existing games, characters and franchises in game text.
- `createModels`, `resolveRouting`, `CostMeter`: the model router and cost meter.
- `entitySlots`, `worldSlotNeeds`: which art slots a spec needs.

| Folder | Holds |
|---|---|
| `src/stages/` | intake, design (brief, skeleton), fill (encounters, tables, narrative, rules), repair, visual check |
| `src/prompts/` | System prompts per stage, vocabulary rendering, which skills each stage loads (`skills.ts`) |
| `src/skills/` | The bundled writing skills (`bundle.gen.ts`, generated from `skills/<name>/SKILL.md` at the repo root) and the loader |
| `src/text/` | The text pass: comprehension check, text repair, stable text keys, templates, writer briefings |
| `src/authoring/` | Authoring schemas, design axes and answer handling |
| `src/compile/` | `compile`, `decompile`, defaults, id and reference repair, lock-and-key solver, pruning |
| `src/assets/` | Offline resolver, model matching, title card and custom sprites |
| `src/providers/` | Anthropic and OpenAI clients, router, prices, cost meter |
| `src/testing/` | Fake models and a virtual clock for tests |
| `examples/` | Generated bundles (with Claude) and resolved fixture bundles |
| `smoke-results/` | Results of the CI smoke runs |

## Commands

```bash
pnpm --filter @gen/pipeline typecheck
pnpm vitest run packages/pipeline            # offline: fake models on a virtual clock
pnpm --filter @gen/pipeline gen "a raccoon heist in a mansion" --no-images   # one real generation, output in out/<slug>/
pnpm --filter @gen/pipeline exec tsx scripts/smoke-report.ts smoke-results
pnpm --filter @gen/pipeline skills                # regenerate src/skills/bundle.gen.ts after editing skills/*/SKILL.md
pnpm --filter @gen/pipeline exec tsx scripts/text-dump.ts smoke-results/<run>   # every game's text as a readable file
pnpm --filter @gen/pipeline exec tsx scripts/replay.ts smoke-results/<run> [--seeds 1,2] [--ladder]   # replay verification (or the code repair ladder) on stored specs, no model calls
```

Stages, routing, environment variables, deadline, cost and measured numbers: [docs/PIPELINE.md](../../docs/PIPELINE.md).

## Gotchas

- Repair (`src/stages/repair.ts`, `fixes.ts`) must end in a game the bot finished. Add a cheaper fix as a code rung or a ladder step (a pure `Fix`, spec to spec, with a test in `ladder.test.ts`), never by relaxing `verdict`. Steps that remove regions, bosses, people or items are fine only because `text/stale.ts` rewrites the text afterwards; keep it in the path.
- Model repair replies are merged into sections by id (`mergeSection`); a reply that leaves entries out keeps them.

- Without `ANTHROPIC_API_KEY`, every text stage runs on OpenAI stand-in models (the build workspace has no Anthropic key). The Claude path is exercised by the `pipeline-smoke` workflow.
- The `gen` script sets `NODE_USE_ENV_PROXY=1`; other scripts that call providers need it set in this workspace.
- Keep every authoring schema under about 60 nodes, or strict decoding rejects it and the call falls back to instructed JSON.
- Never put numbers for balance in prompts or schemas; models write tiers.
- `packages/pipeline/out/` is local output and is git-ignored.
- Skills are bundled, not read at run time: after editing a `SKILL.md`, run `pnpm --filter @gen/pipeline skills` or `skills.test.ts` fails.
- Player-facing text follows the skills in `skills/`; the text pass checks it and rewrites what fails. Do not add prompt guidance that asks for sparse, lyrical or mysterious prose.
