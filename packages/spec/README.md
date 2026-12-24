# @gen/spec

The contracts every other package shares. No logic beyond zod parsing and small pure helpers; depends only on `zod`. The game spec itself is explained in [docs/SPEC.md](../../docs/SPEC.md).

## Rules

- **Additive only.** Never rename or remove a field of a spec, bundle, job, report or API type: published games are immutable JSON that must keep loading. A new field on an existing schema is optional and not defaulted, so stored games keep their exact shape. A tuning constant no stored record holds may change.
- A new vocabulary id is implemented by `@gen/sim` (its coverage test checks) or carries `enabled: false`.
- A rule that would move how a stored game builds or plays goes behind `meta.gen` or `meta.sim` ([docs/SPEC.md](../../docs/SPEC.md), "Versions").
- The fixtures stay valid: every package tests against them.

## Entry points

`@gen/spec` re-exports every file; `@gen/spec/fixtures` gives `FIXTURES` (`REGIONAL_FIXTURES`: `side_emberwake`, `top_lanternfox`; `OPEN_FIXTURES`: `open_saltmarrow`, `open_sundered_vale`); `@gen/spec/<file>` imports one file.

| File | Holds |
|---|---|
| `src/vocab.ts` | Every id a model may write, its prompt description, views and `enabled` flag; `available()`, `describe()` |
| `src/spec.ts` | `GameSpec` and its parts, `parseSpec`, `openTables`, `fleshTables`, the generator and simulation versions |
| `src/tuning.ts` | Tier tables, movement constants, `FAIR` and `OPEN_FAIR`, difficulty multipliers, `RAMP`, the human profiles (`HUMAN`, `HUMAN_PASS`, `HUMAN_OPEN`), the open-world blocks (`OPEN`, `VEHICLE`, `WANTED`, `BLOCKS`, `MISSION` and others), `sideEnvelope`, `missionTimer` |
| `src/world.ts` | `BuiltWorld`, `Area`, `Tile`, spawns, decor, exits, the open area (districts, roads, buildings, climbs) |
| `src/sim.ts` | `Sim`, `InputFrame`, `Button`, `UiCommand`, `SimState` and its views, `SimEvent`, `Injection` |
| `src/assets.ts`, `src/slots.ts` | `Asset`, `AssetManifest`, `ResolvedAssets`; the `slot` key builders |
| `src/verify.ts` | `Issue`, `PlaytestResult`, `VerifyReport`, `VerifyOptions` |
| `src/api.ts` | `Job`, `StageStatus`, `GameRecord` (with `variant` on a published variant), `GameBundle`, `GamePlan`, `ApiHealth`, `PLAN_LIMITS`, `SHOTS_LIMITS`, the play-data page's responses |
| `src/pipeline.ts` | `PipelineHost`, `RunIntake`, `RunPipeline`, `BuildRecord` |
| `src/controls.ts` | The action table (`CONTROL_ACTIONS`), defaults per kind of game (`CONTROL_DEFAULTS`), the sparse `ControlsSpec`, `controlIssues`, `fitControls` |
| `src/revision.ts` | `REVISION_LIMITS`, the revise request, outcome and record types |
| `src/human.ts` | `Difficulty`, the profile for each (`PROFILE_FOR`), `HumanReport`, the words of the playtest line (`TEST_PLAYER`, `TEST_PLAYER_NOTE`) |
| `src/telemetry.ts` | The play-data wire format, `TELEMETRY_LIMITS` and the committed file formats: a game's summary, its traces, its brief, the probe file |
| `src/reference.ts` | `ReferenceCard` and what a new game may take from one |
| `src/visuals.ts`, `src/destruction.ts` | Visual states of things (`VISUAL_STATES`), effects drawn in code (`DRAWN_FX`), vehicle damage stages (`DAMAGE_STAGES`) |
| `src/words.ts`, `src/sentences.ts`, `src/vehicle-words.ts` | How a spec name reads in a sentence (articles, `inPlace`, `plural`), sentence clipping, the words for a game's vehicles. Shared by the sim's guide and the pipeline's templates |
| `src/runs.ts` | Run worlds of a one-life game: `runSeed(seed, r)` |
| `src/content.ts` | `CONTENT_LIMITS`: the four limits every game keeps |
| `src/feedback.ts` | The play page's feedback form types and limits |
| `src/textStyle.ts` | `TextStyle` (the optional `spec.meta.text`: voice and density), `TEXT_RULES` and `SENTENCE_LIMITS` (new games), `TEXT_LIMITS` (games without `rules`), `MESSAGE_POLICY` per density, `TEXT_TELLS` and `textTells`, `textStyleOf`, `writtenTextStyle` |
| `src/feel2d.ts` | Handling models for side-view and top-view regional games: `SIDE_FEEL_MODELS`, `TOP_FEEL_MODELS`, their tables, `flatHandlingOf`, `feelFitsGame` ([docs/FEEL.md](../../docs/FEEL.md)) |
| `src/feel.ts` | Handling models for open worlds ([docs/FEEL.md](../../docs/FEEL.md)): `FEEL_MODELS`, `FeelSpec` (the optional `spec.feel`), one table per axis (`FEEL_MOVE`, `FEEL_CAMERA`, `FEEL_WEAPONS`, `FEEL_IMPACT`), `resolveFeel`, `handlingOf`, `FeelView` |
| `src/hud.ts` | `HUD_KITS`, `HUD_AUTO_KITS`, `HudSpec` (the optional `spec.meta.hud`: kit, accent, nav, density, offers), `isHudKit` ([docs/HUD.md](../../docs/HUD.md)) |

## Conventions the types do not show

**World** (`src/world.ts`). Units are tiles. x grows right and y grows down in both views; side view has gravity along +y. An entity's position is the centre of its feet. `tiles` is a row-major collision grid. `Decor` never collides and the sim ignores it. `Area.route` is the generator's intended route: bots may use it as a hint, and verification still proves it with real physics. In an open area `elev` is visual only: the simulation is flat.

**Input** (`InputFrame`). `buttons` is a bitmask of what is held; the sim derives presses and releases. Aim `0,0` means "use facing". `look` is the camera's heading in radians, 0 along +x and growing toward +y, the same as `EntityView.dir`; when present the player faces and aims along it and movement strafes. At most one `UiCommand` per tick.

**State** (`SimState`). Cooldown fills run 0 to 1 and 1 means ready. Hit-stop is `timeScale` 0. `ObjectiveTarget.area` is always the player's current area: when the real target is elsewhere the point is the exit to take and `label` says where it leads. In modes `menu`, `offer` and `failed` the world is frozen. A `Telegraph` is the warning a renderer must draw for every attack; fairness depends on it being visible.

**Tuning** (`src/tuning.ts`). A tier table holds five entries, tier 1 first; open-world tables for a 0 to 5 tier hold six. Speeds are tiles per second, times are seconds.

## Commands

```bash
pnpm --filter @gen/spec typecheck
pnpm vitest run packages/spec
```
