# The generation pipeline

`@gen/pipeline` turns a prompt and the player's onboarding answers into a verified `GameBundle`. It exports `runIntake` and `runPipeline`, which a host (the server's worker, or a CLI script) calls through the `PipelineHost` seam in `packages/spec/src/pipeline.ts`. Entry point: `packages/pipeline/src/run.ts`.

## Stages

| # | Stage | Model role (default model) | Effort | What it produces | Source |
|---|---|---|---|---|---|
| 1 | Intake | moderation (`omni-moderation-latest`, free) and `small` (Claude Haiku 5.5) in parallel | low | Safety verdict, mature themes (see [Mature content](#mature-content)), references to existing games mapped to mechanics, design axes, two or three tailored onboarding questions with defaults, a one-line summary | `stages/intake.ts`, schema in `authoring/intake.ts` |
| 2 | Brief | `top` (Claude Opus 5.5) | medium | Title, tagline, tone, loop, fantasy, twist, player, cast, weapons, enemies, bosses, items, regions | `stages/design.ts` |
| 2b | Brief extras | `top` | low | Requirement checklist, loading-screen design notes, title-card scene; runs while the skeleton is written | `stages/design.ts` |
| 3 | Skeleton | `mid` (Claude Sonnet 5.5), four parallel calls | low | `fighters` (player, weapons, enemies, bosses), `people` (npcs, items, upgrades, progression), `regions` (regions, start), `logic` (objects, quests, win, lose) | `stages/design.ts` |
| 4 | Encounters | `mid` | low | Enemy mixes per region, boss phases and attacks, waves, custom behaviours; starts alongside the skeleton | `stages/fill.ts` |
| 4 | Tables | `small` | low | Goal sentence, tagline, synopsis, intro lines, item descriptions, win and lose text, and the look (treatment, UI theme, music, sound kit); runs after the skeleton, alongside the narrative, with the first step and the win requirement computed in code. No tutorial hints: the engine writes those | `stages/fill.ts` |
| 4 | Narrative | `mid` | low | Dialogue graphs written from the NPC bibles and a briefing computed in code of what each character must tell the player (the step they give with its target and place, what they sell, a useful fact) | `stages/fill.ts`, `text/briefing.ts` |
| 4 | Rules | `mid` | low | Event-condition-action rules, written once every id they may reference exists | `stages/fill.ts` |
| 4 | Asset matching | `small` | low | Choice among each entity slot's library shortlist, hue shifts | `assets/resolve.ts` |
| 4 | Title card | image (`gpt-image-2.6-sunburst`) | | 1536x1024 JPEG, no text; starts right after the brief | `assets/resolve.ts` |
| 4 | Custom sprites | image (`gpt-image-2.6-sunburst`; `gpt-image-2.6-flare` for enemies) | | Only where the library match is poor: hero, then bosses, then signature enemies, within the image cap | `assets/resolve.ts` |
| 4b | Text pass | `small` (comprehension), `mid` (one rewrite call) | low | Plain-text checks and a comprehension check on the first two minutes; on failure one rewrite of only the failing strings; templates for whatever still fails | `text/` |
| 5 | Compile | code | | Canonical `GameSpec` from the authoring sections, then stored text rewrites and templates | `compile/`, `text/` |
| 5 | Verify | code (`@gen/verify`) | | Static checks, progression solver, bot playtest, state injection, auto-balance | `adapters/verify.ts` |
| 5 | Repair | `mid`, at most two rounds | low | Replacement authoring sections for the parts an issue points at | `stages/repair.ts` |
| 6 | Visual check | `small` with images | low | Verdict on three client screenshots and up to three fixes (palette, lighting, rematch an asset) | `stages/visual.ts` |

Stage order in `run.ts`: intake (separately, during `POST /api/jobs`), then brief; title card and brief extras start in the background; skeleton parts and encounters run in parallel; the skeleton is compiled and decompiled once so every later stage sees final ids; then asset matching starts in the background and narrative, rules and tables run; then the text pass; then compile, verify and repair; then asset resolution finishes; then the visual check; then the bundle is returned. Only the brief and the skeleton are required. Every other model stage degrades to code defaults if it fails, and a skeleton part that fails is rebuilt from the brief.

## Prompts and schemas

- `prompts/stages.ts` holds the system prompt for each stage. Each system prompt is byte-stable for a given view so it can sit in the cached prefix. A separate `context` block carries the retrieved genre recipe and pattern cards from `@gen/design`; the `user` message carries everything specific to this game.
- `prompts/vocab.ts` renders the vocabulary from `@gen/spec` with `describe()`, filtered by view and memoised, so prompts cannot drift from the engine.
- `authoring/schemas.ts` defines the flat sections each stage fills, built with the small schema builder in `schema/builder.ts`. Vocabulary enums are filtered per view. Sentinels: `""` means none, `0` means default, `[]` means no entries.
- `skills/` at the repository root holds the writing skills (`<name>/SKILL.md`, Agent Skills format; `.claude/skills` points at the same folder for coding agents). `pnpm --filter @gen/pipeline skills` renders them into `src/skills/bundle.gen.ts`, because the worker is one bundled Lambda file and cannot read the folder at run time; `skills.test.ts` fails when the bundle is stale. Each stage lists the skills it loads in `prompts/skills.ts` (`STAGE_SKILLS`), and their bodies are appended to that stage's cached system prompt. To add a skill: add the folder, run the script, and name it in a stage's list; the loader needs no change.
- `authoring/axes.ts` holds the design axes (view, genre, combat, structure, progression, narrative, tone, length, difficulty), the engaging defaults used when the prompt does not settle an axis, and how answers change them.

**Strict decoding and the schema size limit.** Every structured call first asks for strict JSON-schema output. Measurement with `scripts/schema-probe.ts` (results in `smoke-results/_probe.json`, 2026-12-01) showed Claude's strict decoding accepts schemas of about 60 nodes and rejects ones of about 70 ("compiled grammar is too large"). That is why the skeleton is split into four parts, the brief into core and extras, and repair requests into one call per stage and skeleton part. The router (`providers/router.ts`) handles rejections: it retries with large enums turned into described strings, and if the grammar is too large, goes straight to instructed JSON, validates the reply against the schema, and retries once with the problems listed. The level that worked is remembered per model and schema.

**Anthropic specifics** (`providers/anthropic.ts`): adaptive thinking with an explicit effort; `cache_control` breakpoints on the system prompt and on the retrieved context when it is long enough.

**OpenAI specifics** (`providers/openai.ts`): the Responses API with strict `json_schema` output, the moderation endpoint, and image generation.

## Mature content

The design is in [OPENWORLD.md](OPENWORLD.md#mature-content); this is how the pipeline implements it. The four limits in `@gen/spec` `CONTENT_LIMITS` hold for every game.

- **Intake** (`stages/intake.ts`, `prompts/mature.ts`). Moderation refuses outright only for `sexual`, `sexual/minors`, `hate`, `harassment` and `self-harm` (and their sub-categories). The model refuses only for the four limits, hateful or harassing content and self-harm promotion (`INTAKE_SAFETY`). Violence, guns, crime, police, drugs, gore and strong language are themes: the model lists them in `mature`, and obvious keywords in the prompt and the moderation flags `violence/graphic` and `illicit*` add to that list (plain `violence` does not, because moderation raises it for fantasy combat). `IntakeOutput.mature` carries the themes; they also ride in the opaque intake state so the run knows them.
- **The run's policy** (`policyFor`): the themes, and whether `PipelineInput.mature` (the creator's 18+ confirmation, set by the server) applies; it applies only with themes.
- **Prompts** (`withContentPolicy`, one hook line in `run.ts`). It wraps the model layer. Confirmed: every writing stage's system prompt ends with `MATURE_BLOCK` and the `mature-themes` skill (one constant text, so one cached variant per stage and view), and the confirmed themes go in the user message. Themes but no confirmation: `TONE_DOWN_BLOCK` instead, so the game is made, toned down. No themes: prompts are unchanged. Judging stages (intake, comprehension, asset matching, visual check, content review) get no block. Image prompts get `MATURE_IMAGE_LINE` (guns, police and confrontation in the house style; never blood, gore, nudity, drug use or a real person) or `TONED_IMAGE_LINE`.
- **Content review** (`stages/review.ts`, label `content_review`, `small`). For a confirmed game, after verify and repair, one call reads every player-facing string and look tag (`collectText` from `@gen/verify`) and reports lines that break a limit, each with a rewrite. Rewrites that fit the line's length are applied; any other reported line is emptied. If the call fails or the reviewer declines, the spec is kept and a `pipeline.note` says so.
- **Spec** (`markMature`): a confirmed game gets `meta.mature`, `meta.themes`, and `look.gore` only when the themes include gore.
- **Refusals stay refusals.** Nothing rephrases, splits or retries a request a provider refused: a refusal at intake declines the idea, at the brief or skeleton fails the job, and elsewhere is the stage's usual degradation (code defaults, the library art instead of a generated image).

## Model routing and environment

The pipeline reads its configuration from `host.env`. On AWS these are Lambda environment variables set from stack parameters; locally they come from the shell.

| Variable | Default | Meaning |
|---|---|---|
| `ANTHROPIC_API_KEY` (or `ANTHROPIC_AUTH_TOKEN`) | none | Without it, every `anthropic:` role runs on the OpenAI stand-in of the same tier and the job's cost notes say so. |
| `OPENAI_API_KEY` | none | Moderation, images and the stand-in text models. |
| `MODEL_SMALL`, `MODEL_MID`, `MODEL_TOP` | `anthropic:claude-haiku-5-5`, `anthropic:claude-sonnet-5-5`, `anthropic:claude-opus-5-5` | `"<provider>:<model id>"` per role. |
| (stand-ins) | `openai:gpt-6-luna`, `openai:gpt-6.2-sol`, `openai:gpt-6.2-astra` | Used per tier when no Claude credential is present. |
| `MODEL_IMAGE`, `MODEL_IMAGE_FAST` | `gpt-image-2.6-sunburst`, `gpt-image-2.6-flare` | Image models. |
| `MAX_IMAGES_PER_GAME` | 4 in code, 6 on the stack | Image cap per game (title card included), clamped to 0..12. |
| `MAX_USD_PER_GAME` | 1.5 in code, 1 on the stack | No new image is started if the game's metered spend plus $0.06 would exceed this. It does not stop text stages. |
| `PIPELINE_DEADLINE_MS` | 170000 | Overall deadline. |
| `PIPELINE_NO_IMAGES` | unset | `1` turns image generation off (smoke runs do this unless a prompt asks for images). |
| `PIPELINE_TEXT_PASS` | unset | `measure` runs the text checks and the comprehension check but changes no text. |
| `PIPELINE_MAX_TOKENS` | unset | Test hook: `"narrative:300,tables:200"` caps a stage's output tokens to exercise truncation handling. |

The server adds its own guards before the pipeline runs: a per-IP daily job limit and a global daily spend cap (see [OPERATIONS.md](OPERATIONS.md)).

## Open worlds

The design is in [OPENWORLD.md](OPENWORLD.md), "Generation". A game is an open world when its genre is one of the open-world recipes (`city_sandbox`, `survival_sandbox`, `open_adventure`; the onboarding answer "A big open world" implies them) and open worlds are switched on. Intake makes one the default only when it is asked for (`openOnlyWhenAsked` in `authoring/axes.ts`): the prompt says open world, sandbox or free roaming, or the intake model reads the genre or structure as settled by the prompt; a merely guessed open world (a voyage, a journey) defaults to a regional genre and stays an option in the question. When the intake model gives no answer, the prompt's plain words still decide (`choiceFromPrompt`). Open worlds are switched on which they are by default (the engine enables the `top_open` layout; `PIPELINE_OPEN_WORLD=1` forces them on, `gen.ts --open`). `PIPELINE_OPEN_WORLD=0` switches them off for operations: an open-world request is then made as a regional top-view adventure and the job notes say so. Every other game is authored and compiled without the open-world vocabulary (`regionalAvailable` in `@gen/design`): its schemas and prompts leave those ids out, and compile drops or remaps any that reach it like any other view mismatch. Families: `city_sandbox` is city, `survival_sandbox` survival, `open_adventure` core, a city genre with a survival secondary genre is both.

**Stages.** The brief is written as today with the open-world prompt variant. Then, in parallel: the brief extras, the four skeleton parts (the logic part writes only objects, win and lose), the encounters, and the open chain: `brief_open` (top model, low effort: world settings, the shared plan of vehicle, faction and material names, district settings, point-of-interest kinds), followed by `sandbox` (city, core, both), `crafting` (survival, both) and `missions` (always) on the mid model in parallel. The skeleton is compiled and decompiled once with the open sections, so every later stage sees final ids. Every open stage is optional: compile fills a failed one from code defaults.

| Section | Schema nodes | Contents |
|---|---|---|
| `brief_open` | 42 | family, size, home, goal, clock, wanted, arsenal, start vehicle, death cost, map; plan of vehicles, factions, natural materials; district settings; point-of-interest kinds |
| `sandbox` | 48 | vehicles, factions (members, turf, rivals, allies, law ranks), pedestrians, guns and their ammo |
| `crafting` | 42 | blocks (natural, seals, placeable), recipes, tools, materials |
| `missions` | 44 | missions with giver or place, requirements, reward tier, reputation, two to four stages (objective, timer tier, fail condition, begin action, completion actions), rewards |
| skeleton logic (open) | 24 | objects, win, lose |
| brief core (open) | 62 | same shape as every brief, open-world enums (falls back to instructed JSON like the regular brief) |

Counts are `schemaSize` as `scripts/schema-probe.ts` measures; the probe lists the open sections (`open.*`), and they still need a run with Claude to confirm.

**Prompts and skills.** Open worlds use the open-world variant of each system prompt (`briefSystem(view, true)` and so on): the vocabulary adds the open-world ids and tables, and the stage's design skills (`OPEN_STAGE_SKILLS` in `prompts/skills.ts`) follow the writing skills. Skills: `openworld-layout` (brief, brief_open, skeleton), `mission-design` (missions, repair), `mission-chains` (brief, missions), `sandbox-systems` (sandbox, skeleton and rules), `survival-loop` (crafting, missions), `traversal-vehicles` (brief, brief_open, sandbox), `openworld-onboarding` (missions, tables), `side-activities` (missions). Every other game's prompts and schemas are byte-identical to before.

**Compile** (`compile/open/`) builds `spec.open`, district settings by biome where missing, points of interest on district landmarks, the home landmark (created in the start district when missing), vehicles, factions, pedestrians, blocks and recipes, and missions as quests with `mission` metadata; it sets `meta.render = "3d"` and `lose.death = "respawn"`. It fills what the design gives code: story missions chain to the previous one, activities require the first story mission, exactly one finale (the win condition), a giver or place for every mission; timers only on route objectives with a `time_out` fail; `spawn_vehicle` for steal and chase targets, `give_vehicle` for races, `npc_dies` for escorts, `target_escapes` for chases, breakable objects for destroy targets nobody wrote; objectives that name a block read as gathering its drop (or, for a seal, entering the district behind it); law ranks from members by toughness, `open.wanted.faction`, shop prices from tiers (`ECONOMY.price`), ammo sold with every gun; the survival closure (station blocks and their recipes, a tool item and recipe for every tool gate tier, seal blocks, abundance for needed drops, and for every block a player builds or a build stage names an item that places it with a source: a same-named material becomes that item, else one is made and crafted from the material the block is named after); heals sold in an open world's shops are the carried kind (`consumable`, used with the item button), never used up at the counter; a timer on a destroy stage only when its targets stand together (targets at several places of one district are gathered at the first one's place, targets in several districts lose the timer); what the main chain must have can be had (`settleMissionItems`: an item a story mission collects or delivers that nothing gives is put down at the stage's place or the giver's when the stage begins; one only shops sell that the story or a gate needs costs the lowest price tier); gates nothing opens (`openOrphanGates`: a flag nothing sets or a key nothing gives on a district or region connection becomes a reward of the story mission before the first that needs the way, or the gate is removed when no mission comes before). Open-world vocabulary counts as available while compiling an open world (`withOpenVocab`), so open worlds compile before the sim enables the ids. `decompile` is the inverse; both reference games round-trip (`compile/open.test.ts`).

**Repair.** `stages/open-repair.ts` maps issues in the open-world tables and missions (by path, by code prefix, by paths cited in the message) to the open sections and sends one request per section; `repairRound` calls it from one place. `CODE_TARGETS` maps V1's `open.*` codes (settings and districts to brief_open, missions to missions, recipes, stations, tools and supply to crafting, wanted ranks to sandbox; seal issues go through the regular mapping to the skeleton's regions). Mechanical ones are repaired in compile first, at no model cost (`compile/open/seals.ts`, `missions.ts`): a second finale, mission cycles, timers off routes, gates a crossing cannot be built for, gates on the way back toward the start, rep gates at home, more than one crossing into a sealed district and connections bypassing a seal, gathering an item no block drops (crafted instead), rules waiting on flags nothing sets, and short supply (abundance raised from `supplyEstimate`).

**Text.** The comprehension check takes the first mission offered on the map and its giver; character briefings tell each giver to state their mission's job, place and reward; `text/open.ts` writes plain lines for the new objectives.

**Time.** Measured locally with the OpenAI stand-ins (two runs each, stopped after static checks): brief 42 to 50 s, then `brief_open` 11 to 13 s and the open parts 35 to 49 s while the skeleton took 31 to 33 s, so the open chain adds 15 to 30 s to the critical path; narrative 25 to 40 s; total 127 to 139 s before verification. With Claude the brief is 20 to 40 s and the skeleton 13 to 22 s, so the expected wall time is about 100 to 120 s to the text pass, plus static verification and at most one repair round (about 40 s) within the 170 s deadline; per-mission playtests (V2) must fit the remaining verify window.

**Replaying.** `scripts/replay.ts <results dir> --ladder` runs stored smoke results (with their authored sections and axes) through compile, verification and the whole open ladder with a model that always fails, so only code rungs fire; `--dump DIR` writes each ladder's final spec for `scripts/open-playtest.ts` in `@gen/verify`.

**Running.** `pnpm --filter @gen/pipeline gen "<prompt>" --no-images --open --static` writes an open world and stops after the text pass with one compile and static verification (`RunDeps.stopAfter = "static"`), for looking at authored output before the engine plays open worlds. The summary lists the open settings and every mission.

## Game text

Players must be able to tell, from the text alone, what the goal is, what to do next and where. The rules are in the skills (`plain-game-language` underneath `writing-objectives`, `writing-briefings`, `writing-directive-dialogue`, `writing-feedback-text`, `writing-item-and-ability-text` and `writing-endings`). The engine composes the quest tracker's instruction, the next-step guide and the control hints itself; the models write everything else.

Checks in code (`plainTextIssues` in `@gen/verify`, also run as the last static pass as warnings): the goal names what the win condition requires; every conversation that gives a quest step names its target and place with the spec's own names; a shopkeeper names at least one thing sold; no spoken line is only an interjection or a tic, trails off, stammers or repeats; quest titles and stage lines start with a verb and name their target; region banners start with the region's name (compile writes them as "Name: one plain line"); play text stays within soft length limits.

The text pass (`text/pass.ts`), between fill and verification:

1. Build the spec as written and run the checks and the **comprehension check**: the small model is shown only what a new player sees in the first two minutes (title, tagline, goal, intro lines, the first conversation, the first quest's title and stage lines) and asked what the goal is, what to do first and where. Code compares the answers with the truth from the spec (the names the win condition needs; the first step's target and place).
2. If anything fails and at least 85 s are left, one `mid` call rewrites only the failing strings (for a comprehension failure, also the goal, the intro and the first conversation). Rewrites are stored by stable key in `sections.textFixes` (`text/keys.ts`), so every later rebuild keeps them.
3. Every build then rewrites from templates whatever still fails (`text/templates.ts`): a plain correct line beats a pretty wrong one. If the tester still cannot follow the opening, the goal and the first intro lines are rebuilt from templates.

The comprehension results and the text-check counts go into the job notes (`pipeline.note` issues and the cost notes) and into `debug.text`. `PIPELINE_TEXT_PASS=measure` records them without changing any text, for before-and-after measurement.

## Compile and repair

`compile()` (`compile/compile.ts`) is pure and deterministic. It reads every field defensively (a failed stage is `null`; an instructed-JSON reply may be slightly off schema), applies defaults, clamps tiers and ranges, slugs and de-duplicates ids, remaps dangling references to the nearest valid id or drops them, remaps vocabulary that is invalid for the view, orders regions and guarantees lock-and-key placement (`compile/solver.ts`), prunes dangling content, and validates with `parseSpec`. Every non-trivial repair is logged and ends up in the report as a `compile.repair` issue. `decompile()` is the inverse; the pipeline compiles and decompiles the skeleton once so later stages see the canonical ids.

After compile, `renameProtected` replaces any name of an existing game, character or franchise found in game text (the list is in `@gen/design`).

`verifyAndRepair` (`stages/repair.ts`) ends in a game the mid-skill bot finished, or, very rarely, in the error "We couldn't make that game playable this time". Code repairs come before model rounds, and a model's repair reply is merged into its section by id (entries it leaves out are kept: replacing whole arrays once cut four-region games to the one region a repair touched).

1. **Static phase** (`staticOnly`, a fraction of a second per check). Static errors that code can fix are fixed first (a player who must fight but holds no damaging weapon gets one) and re-applied after any rebuild. Then at most two `mid` repair rounds for the sections the remaining issues point at (round 1 needs 55 s left, round 2 70 s; checklist misses alone get at most one round), then static degradation (keys stop being consumed at dead ends; side quests, rules, objects, gates and custom behaviours that issues point at are removed).
2. **Full verification** (static, world counts, two bot playthroughs, injection, balance: 1 to 25 s). Passing means no blocking error and a won playthrough. A quest stage replayed from an injected snapshot that times out does not block a game the bot won in full (it re-rolls a route the bot already completed); gate and boss injection checks always block.
3. **Code rung**, up to five full runs while 25 s remain: another world seed for geometry and navigation faults (up to three), a stubborn side region becomes a linear stage without optional beats or soft gates, counts are lowered to what the built world holds, bosses soften.
4. **Model rung**: one `mid` repair with verify's hints, only when a fault is not generated geometry and 60 s remain; kept only if it is no worse.
5. **Simplification ladder**, played even past the deadline (up to 60 s of grace; once the deadline has passed, the cheaper steps are skipped and the spine is played at once). Each step builds on the last, has the static errors it leaves behind (a rule waiting for a cut boss phase) degraded away, and is played on two seeds (the spine three, the single region four): `trim` (side quests, optional beats, custom behaviours, hidden objects), `open` (every gate but boss gates, key-door and puzzle beats), `layouts` (side hubs and climbs become stages, overworlds and chambers dungeons, large regions medium), `softer` (bosses and counts), `bare` (regions where the bot got stuck keep only essential beats), `spine` (the start region and the final region with its boss, one main quest: talk to the first person, beat the final boss), `single` (the final region alone). Regions are removed only in the last two steps. What was cut goes into the job notes.
   A game with a blocking error never ships, whether or not anything was played: with no time to play, a regional game ships statically verified only when it has no blocking error, and otherwise the job fails.
6. **Open worlds** (`stages/open-ladder.ts`) leave the regional ladder after the first full verification. Verification plays every story mission and the finale from the mission plan (and balances the bosses they meet, `report.balance`), and an open world passes only when every story mission and the finale were won by the bot on the final spec with no blocking error (`openVerdict`); no playtests is never a pass, and open worlds always play (their time is reserved ahead of the deadline check). Each step acts on the missions the playtest issues blame, one full run per step, up to ten: static errors left behind are degraded away; another world seed once for a mission stuck on the world's shape; then per mission, escalating on each failure: soften the failing stage (no timer, no fail conditions), a simpler objective that keeps the fantasy (chase, race, escort or steal become a drive to the same place; counts halved; the boss softened one tier), drop a stage nothing later needs (escape, build, gather, craft, reach, drive, destroy, route objectives), cut a failing side mission or activity, and cut a story mission from the middle of the chain with the missions that required it requiring what it required. The districts, the home, the first mission and the finale are never cut. Navigation faults are not mission faults: a mission stuck on the way somewhere (no headway, no walkable path, no way out, or on the way to its giver) is never cut from the chain, its boss is never softened for it (only a lost fight softens a boss), and a fault before the mission began changes none of its stages. After another world, a mission stuck on the way to a district behind a gated connection gets the gates on that way opened (`open`: the region path from the start, door objects with the same gate too; districts stay, nothing is cut). When the steps run out, the sure path keeps every district, the home, the first story mission and the finale, opens the way to the finale, removes what blocking static errors still point at (a fail condition, a stage of a mission that has others, a recipe input of a recipe that has others: `stripStatic`) and cuts the unproven story missions between; it is played on this seed and one more, and only if it fails does the job fail. What opens a way is never lost: a dropped stage hands its way-opening actions (a flag or item a gate asks for) to a stage that stays, and a cut story mission's move to the missions before it (or it is not cut). What changed goes into the job notes ("changed to make every mission playable: ..."), with the missions checked statically only for lack of time and the count of story missions won. If the steps run out, the job fails. Code fixes before any of this: a choice stage nothing offers becomes a talk with the giver (static phase); compile repairs stages V1 would reject at the stage rather than leaving the ladder to cut the mission (`settleStages`): a fail condition that cannot happen there goes (someone dying who is neither the escort nor an ally, a time-out with no timer, an escape off a chase), an item a gather stage asks for that nothing yields becomes a drop of an ore or rock block of the mission's district, and a craft nothing makes or a choice nobody can be asked is dropped when the mission has other stages (a lone choice becomes reaching the mission's place); compile adds destroy targets up to the count a stage asks for, turns drive and race to a place in a dungeon or arena region into reaching that region, ends escort, steal and chase at the open district's door to such a region, builds at home instead of outside the open districts, and brings an escort waiting inside an interior out (its landmark loses the interior).
7. **Text after repair** (`text/stale.ts`). The final game's text is checked against the authored game: a line that names a region, landmark, boss, NPC, item, enemy or object that no longer exists (`text.stale_name`, from `@gen/verify`) loses those sentences, or is rebuilt from the templates when nothing is left (goal, intro, win and lose text, tagline, synopsis, dialogue, signs, quest lines, item text); then the plain-text rules run again. When the spine step rebuilt the main quest, the goal, the intro and the win text are rebuilt from the final game outright, since they describe the old quest even where every name still exists.

The ladder's record (`debug.repair.ladder`: path, one line per full run, steps, cuts, authored region count) is in the smoke results, with the authoring sections (`sections`, also kept on a failed job's error detail). `scripts/replay.ts <results dir> --ladder` replays the code rungs without model calls, from the stored sections when the result has them (else from the stored spec, decompiled).

## The deadline

`Deadline` (`util/clock.ts`) tracks the overall budget (170 s by default). Every model call gets a timeout derived from what is left; the provider-level single retry is allowed only with at least 25 s left; required stages get one more attempt only with 120 s (brief) or 80 s (skeleton) left, except that a top-model brief that fails or passes 65 s (it gets no provider retry) is written by the `mid` model if 70 s remain. When behind, optional work is skipped rather than overrunning: the second repair round, custom sprites, playtests and balance, and the visual check (which needs 25 s left and waits at most 45 s for screenshots). Skips are recorded as `pipeline.note` issues in the report.

## Cost accounting

`CostMeter` (`providers/cost.ts`) records every call: label, model, token usage (including cached reads and cache writes), images, time, success, stop reason. Prices are in `providers/prices.ts`: Anthropic list prices; OpenAI text prices as supplied by the owner, with cached input charged at full price because the discount is unconfirmed; images by token usage, or $0.045 per image when no usage comes back. Unknown models are priced like the most expensive known model of their tier, so cost is never understated.

The host receives cumulative cost with every progress update. `JobHost` adds intake cost, stores the total on the job (`job.cost`) and charges only the increase to the daily spend counter.

## Measured time and cost

From the pipeline smoke runs in `packages/pipeline/smoke-results/` (eleven complete games plus one prompt refused at intake, run in GitHub Actions on 2026-12-01 between 05:46 and 06:29 UTC, Claude Opus 5.5, Sonnet 5.5 and Haiku 5.5):

| | Range | Notes |
|---|---|---|
| Wall time, intake to bundle | 56 to 108 s | median about 75 s |
| Cost per game | $0.30 to $0.80 | median about $0.39 |
| Brief alone | about 20 to 40 s | the longest single call |
| Skeleton (four parallel parts) | about 13 to 22 s | |
| A repair round, when needed | up to about 60 s | the slowest run (108 s) had one |
| Images | three runs had images on | $0.39, $0.62, $0.80 |

These runs predate two parts of the live path: they ran before the bot playtest, injection and balance stages were wired into `verify()` (every result shows `playtests: 0`), and the smoke host returns no screenshots, so the visual check was skipped. Through the live site, including bot playtests and client screenshots, the lead measured about 150 seconds per game; that figure is not recorded in the repo. Re-run the smoke workflow to get current numbers.

## Running a generation

**Locally, one prompt** (OpenAI stand-ins unless `ANTHROPIC_API_KEY` is set; in the build workspace the OpenAI key is injected by the proxy):

```bash
pnpm --filter @gen/pipeline gen "a heist where a raccoon sneaks into a mansion" --no-images
#   options: --out DIR  --seed N  --answer <question id>=<option id>  --deadline MS  --mature
```

`--mature` stands for the creator ticking the 18+ box; it takes effect only when intake finds mature themes.

It writes `intake.json`, `bundle.json`, `report.json`, `debug.json` (timings, cost per call, routing, authoring sections) and any generated images to `packages/pipeline/out/<slug>/`.

**Through the web app**: `pnpm dev` (see the [README](../README.md)).

**With Claude, through the smoke workflow** (`.github/workflows/pipeline-smoke.yml`): edit `packages/pipeline/smoke-request` and push it to a branch the workflow lists (`openworld`, `reliability`, `fixing_text-pipeline`, `v1-pipeline`; add yours to the list on your branch), or start the workflow by hand (`gh workflow run pipeline-smoke.yml --ref <branch>`). The request file takes one prompt per line; `[images]` turns images on for a prompt; `[example] <dir>: <prompt>` also writes the bundle to `packages/pipeline/examples/<dir>/`; `[intake] <prompt>` runs intake only; `[mature] <prompt>` runs as if the creator confirmed 18+ and records `meta.mature` and the themes; `@env KEY=VALUE` sets an override for the prompts after it; `@probe [model]` runs the schema probe; `@out <name>` writes the results of the prompts after it to `smoke-results/<name>/`; `@concurrency N` sets how many prompts run at once (default 2; use 1 for open worlds, whose playtests hold the process for tens of seconds and stall the other job's model calls, which shows up as hung intake, narrative or review calls that never happen in production, where each job has its own process). `scripts/text-dump.ts <results dir> [out dir]` writes every game's player-facing text to a readable `.txt` file, in the order a player meets it, with the comprehension answers at the top. The workflow commits one JSON result per prompt to `smoke-results/` on the same branch and prints a headline annotation per prompt, which you can read with `gh api` (see [AGENTS.md](../AGENTS.md)). `scripts/smoke-report.ts` prints a summary of a results folder.

Other scripts in `packages/pipeline/scripts/` (run with `pnpm --filter @gen/pipeline exec tsx scripts/<name>.ts`): `build-samples.ts` (resolved bundles for the fixtures, no API calls), `verify-examples.ts`, `degrade-check.ts`, `slot-coverage.ts`, `library-survey.ts`, `prompt-sizes.ts`, `schema-probe.ts`.

## Tuning prompts safely

1. Keep numbers out. Prompts and schemas speak in tiers and vocabulary ids; balance belongs in `tuning.ts`.
2. Change vocabulary descriptions in `@gen/spec/vocab.ts`, not by restating them in a prompt.
3. Keep each schema under about 60 nodes. If you add fields, run the probe (`@probe` line in the smoke request) and split the schema if strict decoding rejects it.
4. Remember the cache: each system prompt is a cached prefix per view, so put anything game-specific in the `user` message.
5. Run the offline tests: `pnpm vitest run packages/pipeline`. `run.test.ts` drives the whole pipeline with fake models on a virtual clock (`testing/fake.ts`) and checks the deadline behaviour; `compile.test.ts` and `units.test.ts` cover compile and helpers.
6. Read a game's text as a first-time player: dump it with `scripts/text-dump.ts` and check that every conversation gives the player something to act on.
7. Run a smoke batch with the same prompts before and after the change, and compare `smoke-results/` (time, cost, repair rounds, verify warnings, checklist score). Include at least one side-view and one top-view prompt, one with images, and one that should be refused.
8. Read a generated game, not just the numbers: play the example bundle in the web app or the runtime harness.
