# gen_engine v1 plan

> **Historical record.** This is the plan written on 2026-12-01 before the build started. It is kept to show what was intended and why. For the system as built read [ARCHITECTURE.md](ARCHITECTURE.md); for what works and what is next read [STATUS.md](STATUS.md). Statements below that turned out to be false are corrected inline in notes marked *As built*; everything else is left as written, including targets that have not been re-measured.

Prompt in, playable game out. Models fill in a compact game spec; engine code we own checks it and plays it.
"One-shot" describes what the user sees. Behind it the pipeline may run up to two repair rounds.

## Decisions (from the owner, 2026-12-01)

| Topic | Decision |
|---|---|
| Scope | Polish 2D fully first (side view and top-down), then add a 3D mode. Longer build time is accepted. |
| Art style | One base family: painted storybook. Variety comes from palettes, recolouring and render treatments. |
| Library budget | About $120 on OpenAI image generation. Measured cost is about $0.045 per image, so the cap is not the constraint; quality control is. |
| AWS deploy | GitHub Actions with repo secrets `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`. Region `us-east-2` (the account's organization policy blocks these services in every other region tested). |
| Keys in this workspace | OpenAI and Vercel are saved as network secrets on the `gen_engine` cloud environment (injected by the proxy; code passes a placeholder). No Claude key is available in the build session. |
| Branching | Work on `v1`, staged commits, merge to `main`, deploy. *As built: `v1` is deployed directly through `infra/deploy-request`; `main` still holds only the initial stub.* |

## Targets

- Progress screen while the pipeline runs, under 3 minutes end to end.
- Play in the browser: keyboard and gamepad on desktop, touch controls for side and top-down games.
- Publish to a link with a generated thumbnail. Anyone with the link plays without an account.
- Game experience first: controls, camera, feedback and pacing are tuned once in engine code and inherited by every game.
- Low marginal cost: library-first assets, small models for small jobs, code-first repair. Target $0.30 to $0.70 per game.

## Architecture

```
prompt ──> pipeline (LLM stages) ──> GameSpec (JSON) ──> worldgen (seeded) ──> BuiltWorld
                                         │                                        │
                                         └── verify: static, bots, injection <────┤
                                                                                  v
                                   runtime = sim (deterministic, headless) + renderer (Pixi 2D | three 3D) + UI + audio
```

### Packages (pnpm workspace, TypeScript, source-consumed)

| Package | Owns | May import |
|---|---|---|
| `@gen/spec` | Contracts: vocabularies, GameSpec schema, BuiltWorld, sim API, asset manifest, tuning tables, fixtures | zod |
| `@gen/design` | Curated creative data: palettes, pattern cards from reference games, protected-names list | spec |
| `@gen/sim` | Deterministic simulation implementing `Sim` | spec |
| `@gen/worldgen` | `buildWorld(spec, seed)` generators for every layout | spec |
| `@gen/verify` | Static checks, playtest bots, state injection, auto-balance, code-first repair | spec, sim, worldgen |
| `@gen/runtime` | Browser player: renderers, HUD and menus, input, audio, asset loading | spec, design, sim, worldgen |
| `@gen/assets` | Library tooling: generation, slicing, QC, manifest, search index | spec |
| `@gen/pipeline` | Stages 1 to 6, provider clients, prompts, authoring schemas and compile, repair loop | spec, design, verify, worldgen, assets |
| `@gen/server` | Framework-agnostic API handler, job runner, storage adapters (AWS, local), Lambda entry points | pipeline, spec |
| `apps/web` | Next.js app on Vercel: create, onboarding, progress, play, share | runtime, spec, server (dev only) |

The simulation never imports DOM or renderer code. That is what makes headless playtests and a second renderer possible.

### Contracts (written first, in `@gen/spec`)

- `vocab.ts`: every id a model may write, with the description shown to it. The sim must implement every enabled id.
- `spec.ts`: canonical `GameSpec`. Flat conditions and actions (`{test, ref, op, n}`, `{do, ref, n, at, text}`), tiers instead of raw numbers.
- `world.ts`: `BuiltWorld`, the generator output shared by sim and renderers.
- `sim.ts`: `Sim`, `InputFrame`, `SimState` read model, `SimEvent` union, `Injection` hooks.
- `assets.ts`: asset manifest and resolved-slot format.
- `tuning.ts`: tier tables and the jump envelope helper used by both sim and worldgen.
- `fixtures/`: two hand-written reference games every package tests against.

## Engine

### Simulation
- Fixed 60 Hz, seeded RNG, plain-data state, save/load, injection hooks.
- Side controller: acceleration curves, coyote time, jump buffering, variable jump height, apex hang, fast fall, corner correction, wall slide and jump, double jump, air dash with invulnerability, glide, ground pound, ladders.
- Top controller: eight-way movement with acceleration, dodge roll with invulnerability, sprint, twin-stick or auto aim, pits and water.
- Combat: melee arcs with combos, projectiles (spread, pierce, bounce, homing, arc), bombs, orbit and aura weapons, elements with status effects, knockback, hit-stop, invulnerability frames.
- 20 enemy archetypes and 18 boss attack patterns from the vocabulary, each with a visible telegraph. Fairness floors (minimum warning, projectile speed ratio, recovery windows, gap widths) are enforced in code.
- Game logic: quests and objectives, dialogue graphs with conditional entry points and choices, event-condition-action rules, inventory, keys and gates, shops, XP with upgrade drafts, checkpoints, waves, region transitions.
- Custom behaviours: small interpreted state machines. Sandboxed by construction; dropped if a playtest shows them failing.

### World generation
- One generator per layout: `side_linear`, `side_vertical`, `side_hub`, `side_arena`, `top_dungeon`, `top_overworld`, `top_arena`, `top_chambers`, `top_town`.
- Regions are built from the model's ordered pacing beats using hand-authored parametric chunks. Jumps are sized from `sideEnvelope`, so geometry always fits the player's abilities at that point in the progression.
- Lock-and-key ordering is guaranteed by construction: a key or ability is always placed before the gate that needs it.
- Decoration pass: biome props, landmarks as set pieces, lights, backdrop layers.

### Runtime (2D)
- PixiJS renderer. Terrain is drawn as merged shapes with seamless painted textures, edge shading and cap strips, not as visible square tiles.
- Parallax backdrops tinted by the region palette, atmospheric haze, weather particles.
- Lighting: ambient darkness plus additive lights from the player, props, projectiles and telegraphs.
- Sprite animation from pose sheets where available, procedural motion otherwise (squash and stretch, bob, lean, weapon swing arcs with trails).
- Juice driven by sim events: screen shake, hit flash, hit-stop, particles, damage numbers, slow motion.
- Treatments as post-process: painted, pixel, silhouette, noir, dream, neon. Recolour shader rotates an asset's dominant hue band. *As built: `neon` is disabled in the vocabulary.*
- HUD and menus in React over the canvas, themed: health, cooldowns, quest tracker, boss bar, dialogue with portraits and choices, shop, level-up draft, pause, title, results.
- Input: keyboard and mouse, gamepad, touch (virtual stick and context buttons).
- Audio: synthesised sound effects in four kits and a generative music engine with twelve moods. No audio files.

### Runtime (3D, phase 2)
- three.js renderer over the same top-view simulation: third-person follow camera, extruded textured terrain and walls, real lights, shadows and fog, depth of field.
- Characters and props are the painted library sprites as billboards (the HD-2D look), so one library serves both renderers. CC0 model packs are evaluated afterwards for true 3D props.

## Asset library

- Model: `gpt-image-2.6-sunburst` for characters and anything needing consistency, `gpt-image-2.6-flare` for textures and icon sheets. Transparent PNG out, WebP in the library.
- Spike results (2026-12-01): single sprites, 3x3 prop sheets, 4x4 icon sheets, six-pose character sheets and seamless textures all came back usable on the first try, 9 to 41 seconds each.
- Taxonomy: 30 biomes, each with terrain textures, cap strips, backdrop layers and about 14 props; shared sets of heroes, NPCs, enemies, bosses, items, weapons, projectiles, effects and portraits. Target well over 1,000 components.
- Animated characters get a pose sheet (idle, walk A, walk B, jump, attack, hurt) and optionally a walk-cycle sheet.
- Pipeline: prompt from taxonomy plus a fixed style bible, generate, slice by alpha components, trim, set pivots, measure dominant hue, write manifest entry, reject on automatic checks (cell count, bleed, empty cells), spot-check by eye.
- Stored in `/library` in git, synced to S3 by CI, served from CloudFront. Generated-per-game assets are added to the library for reuse. *As built: per-game images are stored with the game only; nothing is added back to the library.*

## Pipeline

| Stage | Model | Output |
|---|---|---|
| 1 Intake | OpenAI moderation (free) + Claude Haiku 5.5 | Safety verdict, reference handling, axes, style family, 2 to 3 tailored onboarding questions with defaults |
| 2 Design brief | Claude Opus 5.5 | Loop, fantasy, twist, cast, regions outline, boss concept, requirement checklist. Fed retrieved pattern cards. |
| 3 Spec skeleton | Claude Sonnet 5.5 | Entities, regions and beats, quests, rules, asset tags. *As built: four parallel calls (fighters, people, regions, logic) because strict decoding rejects schemas above about 60 nodes; rules are written later, during the fill.* |
| 4 Fill, in parallel | Sonnet 5.5 (narrative, encounters), Haiku 5.5 (tables, asset matching), OpenAI images | Dialogue, boss phases and enemy mixes, text, resolved assets, title card |
| 5 Verify | Code, plus Haiku 5.5 for the visual check | Static checks, headless playtest, state injection, three screenshots judged |
| Repair | Code first, then Sonnet 5.5, at most two rounds | JSON patch to the authoring sections |
| 6 Publish | Code | Immutable spec version, asset manifest, thumbnail |

- Models write flat authoring sections with enums; `compile()` produces the canonical spec. Model ids are configurable per role, and OpenAI text models can stand in for any role (used for development, where no Claude key is available).
- Prompt caching on the stable prefix (vocabulary tables, pattern cards, asset catalogue). Token and image usage recorded per job.
- Requests naming existing games are treated as mechanical references: the design uses the pattern cards for feel, never the names, characters or levels. Generated text is checked against a protected-names list.
- Time budget: brief about 30 s, skeleton about 40 s, parallel fill about 50 s (title card starts right after the brief), verify about 15 s, repair 20 to 40 s per round. *As built: one overall deadline of 170 s with optional work skipped when behind; see PIPELINE.md for measured times.*

## Verification

- Static: schema, reference resolution, view compatibility, dialogue reachability and flag use, lock-and-key solver over the region graph, checklist items.
- Headless playtest: goal-directed bots follow quest objectives, fight, talk, use objects. Reports completion, deaths, time, softlocks and unreachable targets.
- State injection: jump to each boss phase, gate and quest stage and assert the outcome.
- Auto-balance: scale enemy and boss numbers until a mid-skill bot finishes within target damage and time windows.
- Visual check: the client renders three moments with the real renderer and uploads screenshots for a small vision model to judge.

## Backend and infra

- `@gen/server` exposes one handler: `POST /api/jobs`, `GET /api/jobs/:id`, `POST /api/jobs/:id/answers`, `POST /api/jobs/:id/shots`, `POST /api/games/:id/publish`, `GET /api/games/:id`. *As built: answers are posted to `/api/jobs/:id/start` (`/answers` is kept as an alias), and there are also `GET /api/games` (the gallery) and `GET /api/health`.*
- AWS (CloudFormation in `/infra`): API Lambda with a function URL, worker Lambda invoked asynchronously, DynamoDB single table (jobs, games, rate limits, daily budget), S3 behind CloudFront for the library, spec versions, per-game assets and thumbnails.
- Vercel hosts the Next.js app and rewrites `/api/*` to the API Lambda. It holds no secrets. The same handler runs inside Next.js with local file storage for development.
- Abuse and cost guard: per-IP daily limit and a global daily spend cap, both configurable.
- CI: GitHub Actions workflow builds the Lambda bundles, deploys the stack, syncs `/library`, and records stack outputs in `infra/outputs.json`. *As built: it runs on pushes to `main` and, for `v1`, when `infra/deploy-request` changes.*

## Work breakdown

1. Contracts, fixtures, plan (lead). Done first so everything else can run in parallel.
2. Parallel, one worktree each: sim kernel and player; worldgen; runtime renderer; runtime UI, input and audio; pipeline; server, web app and infra; design data (pattern cards); asset library generation.
3. After the kernel lands: combat, AI and bosses; game logic; then verification bots.
4. Integration on `v1`: wire everything, generate real games end to end, play them in headless Chromium, fix what the bots and screenshots show.
5. 3D mode. *As built: in progress on `v1-render3d`, not merged.*
6. Merge to `main`, deploy AWS and Vercel, docs pass. *As built: AWS and Vercel are deployed from `v1`; `main` is not merged.*

## Risks

| Risk | Mitigation |
|---|---|
| No Claude key in the build session | Provider abstraction; develop and test with OpenAI models; tune Claude prompts against the deployed worker or once `GAME_ANTHROPIC_API_KEY` is present |
| Structured-output schema limits | Flat authoring schemas with required fields and enums; fall back to instructed JSON with validation and one retry |
| Generated geometry feels random | Hand-authored chunks, pacing beats, envelope-checked jumps, bots as a gate |
| Under-3-minute budget | Parallel fill, early title card, effort tuning, code-first repair, progress shown per stage |
| Library sprites look mismatched in one scene | Single style bible, palette grade, hue recolour, visual check |
| AWS deploy cannot be run from the build session | CI deploy on push with repo secrets; the web app also runs fully in local mode |
