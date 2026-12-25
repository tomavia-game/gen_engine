# @gen/pipeline

Prompt to verified game bundle. Model stages write flat authoring sections; code compiles them into a `GameSpec`, verifies and repairs it, resolves its art and returns a `GameBundle`. The host (the server's worker, or a script) supplies configuration, storage, progress and screenshots through `PipelineHost` (`@gen/spec/pipeline`).

## Entry points

`@gen/pipeline` (`src/index.ts`):

- `runIntake(prompt, host)`: moderation plus the small model; safety verdict, mature themes, design axes, and the design sheet's questions (state `v: 3`); for a kind of game the engine cannot make yet (`stages/unsupported.ts`) a `notice` naming the closest game it can. `applyAnswers(state, answers, notes)` / `designChoices` in `authoring/axes.ts` turn the answers into typed choices. Camera, size, length and difficulty are then applied in compile, and `prompts/preferences.ts` renders the binding preferences block. The difficulty is always asked (its default is intake's reading, backed by plain words in the prompt through `difficultyFromPrompt`), keeps the sheet's own wording rather than the model's, and reaches the prompts in the axis's wording (`axisAnswer`), so a default game's prompts are unchanged. The bundle carries `report.human` as `GameBundle.human` when verification's human stage ran (`finishHuman` in `finish.ts`).
- `runPipeline(input, host)`: everything after the answers. `PipelineOutput.changes` lists, in plain words, what the build cut or simplified to make the game playable (`stages/changes.ts`). `runPipelineDetailed` also returns timings, per-call cost, routing and the authoring sections.
- `compile`, `decompile`: authoring sections to and from the canonical spec.
- `renameProtected`: replaces names of existing games, characters and franchises in game text.
- `createModels`, `resolveRouting`, `CostMeter`: the model router and cost meter.
- `entitySlots`, `worldSlotNeeds`: which art slots a spec needs.

| Folder | Holds |
|---|---|
| `src/stages/` | intake (and `unsupported.ts`), design (brief, skeleton), fill (encounters, tables, narrative, rules), repair, the tidy pass after a ladder cut (`tidy.ts`), the creator's list of changes (`changes.ts`), the open-world consistency pass (`consistency.ts`), content review for mature games (`review.ts`), visual check |
| `src/prompts/` | System prompts per stage, vocabulary rendering, which skills each stage loads (`skills.ts`), mature-content text and the hook that applies it (`mature.ts`, see docs/PIPELINE.md "Mature content") |
| `src/skills/` | The bundled writing skills (`bundle.gen.ts`, generated from `skills/<name>/SKILL.md` at the repo root) and the loader |
| `src/text/` | The text pass: comprehension check, text repair, stable text keys, templates, writer briefings; after repair, stale and unkept names (`stale.ts`) and mission text, counts and asks matched to the final stages (`final.ts`) |
| `src/authoring/` | Authoring schemas, design axes and answer handling |
| `src/compile/` | `compile`, `decompile`, defaults, id and reference repair (`ids.ts`: loose names matched by stems, never across materials), lock-and-key solver, pruning, survive stages fitted to waves (`waves.ts`) |
| `src/assets/` | Offline resolver, model matching, title card and custom sprites; `kind.ts`: what kind of thing an entity slot's look names (figure, head noun, vehicle kind, police art) and whether an asset is it, with the `kindMismatch` reason and fit `wrong_kind` when nothing is; `trade.ts`: the one table of trades, with their tools and clothes, that the picker reads for the hero and named characters (art of another trade is refused; a hero whose trade the library lacks is a flagged stand-in) and the visual plan reads for its report; `reference.ts`: proven art, reused sprites and world choices from a reference pack |
| `src/reference/` | What published games close to this one offer the writing stages: the "Proven in similar games" block (`block.ts`, ids and tiers only, in the `context` of the skeleton, encounters and open-world parts) and the creator's reuse note (`reuse.ts`) |
| `src/providers/` | Anthropic, OpenAI and SubQ clients (`subq.ts` holds `SUBQ_PROFILE`, how Savant is called, and `SUBQ_STAGE_TOKENS`; `pace.ts` measures its pace in a job; `stream.ts` reads its streamed replies), router, prices, cost meter |
| `src/testing/` | Fake models and a virtual clock for tests |
| open worlds | `src/authoring/open.ts` (sections), `src/compile/open/` (compile, closure, decompile, one ammo item per gun in `ammo.ts`, seals and promised districts in `seals.ts`), `src/stages/open.ts` (stages and the enable switch), `src/stages/open-repair.ts` (repair mapping), `src/text/open.ts` (objective lines); see [docs/PIPELINE.md](../../docs/PIPELINE.md#open-worlds) |
| `examples/` | Generated bundles (with Claude) and resolved fixture bundles |
| `smoke-results/` | Results of the CI smoke runs |

## Commands

```bash
pnpm --filter @gen/pipeline typecheck
pnpm vitest run packages/pipeline            # offline: fake models on a virtual clock
pnpm --filter @gen/pipeline gen "a raccoon heist in a mansion" --no-images   # one real generation, output in out/<slug>/
pnpm --filter @gen/pipeline gen "a raccoon heist in a mansion" --no-images --savant   # the same with every text stage on SubQ Savant
pnpm --filter @gen/pipeline gen "an open world crime city" --no-images --open --static   # an open world before the engine plays them, stopped after static checks
pnpm --filter @gen/pipeline ref-probe --bundles DIR "a prompt"   # which published game a prompt would be compared with, and the parts of each score (docs/REFERENCES.md); makes no game
pnpm --filter @gen/pipeline exec tsx scripts/smoke-report.ts smoke-results
pnpm --filter @gen/pipeline skills                # regenerate src/skills/bundle.gen.ts after editing skills/*/SKILL.md
pnpm --filter @gen/pipeline exec tsx scripts/text-dump.ts smoke-results/<run>   # every game's text as a readable file
pnpm --filter @gen/pipeline exec tsx scripts/replay.ts smoke-results/<run> [--seeds 1,2] [--ladder]   # replay verification (or the code repair ladder) on stored specs, no model calls
pnpm --filter @gen/pipeline exec tsx scripts/mechanic-hits.ts [--totals]   # every mechanic-promise hit (#50) on every stored spec, certain or not, with what the repair would do: docs/feedback/streams/d-controls-mechanic-hits.md
pnpm --filter @gen/pipeline exec tsx scripts/revise-roundtrip.ts [smoke-results/<run>] [--pin] [--paths]   # a no-op revision of each stored game: decompile, build, what differs and what the creator would be told
```

Stages, routing, environment variables, deadline, cost and measured numbers: [docs/PIPELINE.md](../../docs/PIPELINE.md).

## Gotchas

- Repair (`src/stages/repair.ts`, `fixes.ts`) must end in a game the bot finished. Add a cheaper fix as a code rung or a ladder step (a pure `Fix`, spec to spec, with a test in `ladder.test.ts`), never by relaxing `verdict`. Steps that remove regions, bosses, people or items are fine only because `text/stale.ts` rewrites the text afterwards; keep it in the path.
- Model repair replies are merged into sections by id (`mergeSection`); a reply that leaves entries out keeps them.
- A reference pack (`run.references`) is optional. With none, every request and asset pick is byte-identical to before references existed (`reference/stages.test.ts`, `assets/reference.test.ts`, `elements/identity.test.ts`). The block never prints look tags, asset ids, URLs, balance numbers or seconds: only vocabulary ids checked against their tables, tiers and authoring counts.

- Without `ANTHROPIC_API_KEY`, every text stage runs on OpenAI stand-in models (the build workspace has no Anthropic key). The Claude path is exercised by the `pipeline-smoke` workflow.
- `MODEL_PRESET=savant` (or `--savant`) runs every text stage on SubQ Savant. Its differences (instructed JSON with validation, room for thinking in the output allowance, call caps doubled and the deadline stretched by 1.8) live only in `SUBQ_PROFILE`, `Deadline`'s scale and live stretch (`providers/pace.ts`) and the plan check before the brief (`stages/pace-plan.ts`); never add `if savant` to a stage. `SUBQ_MAX_OPEN=2` keeps a local run to two open calls when other work shares the account. Results: `smoke-results/savant-a/`, summary in docs/STATUS.md.
- The `gen` script sets `NODE_USE_ENV_PROXY=1`; other scripts that call providers need it set in this workspace.
- Keep every authoring schema under about 60 nodes, or strict decoding rejects it and the call falls back to instructed JSON.
- Never put numbers for balance in prompts or schemas; models write tiers.
- `packages/pipeline/out/` is local output and is git-ignored.
- Skills are bundled, not read at run time: after editing a `SKILL.md`, run `pnpm --filter @gen/pipeline skills` or `skills.test.ts` fails.
- Player-facing text follows the skills in `skills/`; the text pass checks it and rewrites what fails. Do not add prompt guidance that asks for sparse, lyrical or mysterious prose.
- Open worlds are generated for an open-world request (the engine enables the `top_open` layout); `PIPELINE_OPEN_WORLD=0` switches them off, and an open-world request then becomes a regional top-view adventure. Open-world prompts and schemas are variants (`open = true`); every other game's prompts and schemas leave the open-world vocabulary out (`regionalAvailable` in `@gen/design`), so they are byte-identical to before open worlds, and compile drops open-world ids in those games like any other view mismatch.
