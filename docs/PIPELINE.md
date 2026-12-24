# The generation pipeline

<!-- paths: packages/pipeline/src -->

`@gen/pipeline` turns a prompt and the creator's design-sheet answers into a verified `GameBundle`. It exports `runIntake`, `runPipeline` and `runRevision`, which a host (the server's worker or the CLI) calls through the `PipelineHost` seam in `packages/spec/src/pipeline.ts`. The entry point is `packages/pipeline/src/run.ts`. Paths below are under `packages/pipeline/src/` unless they start with `packages/`.

## Stages

| Stage | Model role | Produces | Source |
|---|---|---|---|
| Intake | moderation and `small`, in parallel | Safety verdict, mature themes, design axes, the design sheet's defaults, a one-line summary | `stages/intake.ts`, `authoring/intake.ts` |
| Brief | `top` | Title, tone, loop, fantasy, twist, player, cast, weapons, enemies, bosses, items, regions | `stages/design.ts` |
| Brief extras | `top` | The requirement checklist, design notes, the title-card scene | `stages/design.ts` |
| Skeleton | `mid`, four parallel calls | `fighters`, `people`, `regions`, `logic` | `stages/design.ts` |
| Encounters | `mid` | Enemy mixes per region, boss phases and attacks, waves, custom behaviours | `stages/fill.ts` |
| Narrative | `mid` | Dialogue graphs, from the NPC bibles and a code-computed briefing of what each character must tell the player | `stages/fill.ts`, `text/briefing.ts` |
| Rules | `mid` | Event-condition-action rules, once every id they may name exists | `stages/fill.ts` |
| Tables | `small` | Goal sentence, tagline, synopsis, intro lines, item text, win and lose text, the look | `stages/fill.ts` |
| Art matching | `small` | A pick from each entity slot's library shortlist, hue shifts | `assets/resolve.ts` |
| Title card, custom sprites | image | The card, and sprites where the visual plan finds a pick wrong, poor or missing, inside the image cap | `assets/resolve.ts`, `assets/onscreen.ts` |
| Text pass | `small`, then `mid` | Plain-text checks and a comprehension check; an editor writes weak lines again or drops them; what must be true is rebuilt from templates | `text/` |
| Compile | code | A `GameSpec` from the authoring sections | `compile/` |
| Verify | code (`@gen/verify`) | Static checks, solver, bot playtests, injection, auto-balance, the human stage | `adapters/verify.ts` |
| Repair | code, then `mid` | Fixes for the sections an issue points at; then the ladder | `stages/repair.ts`, `stages/fixes.ts` |
| Visual check | `small` with images | A verdict on the browser's screenshots and a few fixes (palette, lighting, another picture for a slot) | `stages/visual.ts` |
| Visual plan | code | Every visual state the game can reach and how each is drawn | `visuals/` |

Order: intake runs inside `POST /api/jobs`. Then the brief; the title card and brief extras start in the background; skeleton parts and encounters run in parallel; the skeleton is compiled and decompiled once so later stages see final ids; art matching starts in the background while narrative, rules and tables run; then the text pass, compile, verify and repair, the rest of the art, the visual check and the visual plan. Only the brief and the skeleton are required. Every other model stage falls back to code defaults when it fails, and a failed skeleton part is rebuilt from the brief.

With plan review on, `runPlan` (`plan.ts`) writes the brief (and for an open world the story bible), returns a `GamePlan` in plain words, and the build later starts from that state. A change request is checked like a prompt and rewrites the plan.

## Prompts, schemas, skills

- `prompts/stages.ts` holds each stage's system prompt, byte-stable per view so it sits in the cached prefix. Anything specific to one game goes in the user message.
- `prompts/vocab.ts` renders the vocabulary with `describe()`, so prompts cannot drift from the engine. Authoring schemas (`authoring/schemas.ts`, built with `schema/builder.ts`) take their enums from `available()`. Sentinels: `""` none, `0` default, `[]` no entries.
- A `context` block carries the genre recipe and pattern cards from `@gen/design`. Stored data (names close published games took, their proven set-ups, lessons from play) is appended by one builder, `storedContext` in `context/stored.ts`, under one size cap; with nothing stored it adds nothing.
- The skills in `skills/` are rendered into `skills/bundle.gen.ts` by `pnpm --filter @gen/pipeline skills`, because the worker is one bundled file and cannot read the folder. `STAGE_SKILLS` and `OPEN_STAGE_SKILLS` in `prompts/skills.ts` say which stage loads which. To add a skill: add the folder, run the script, name it in a stage's list. A skill no stage names reaches no prompt: `play-data` is for coding agents, not for a stage.
- `authoring/axes.ts` holds the design axes, their defaults and how answers change them. When the intake model gives no answer, the sheet is built from the prompt's plain words (`choiceFromPrompt`) and says so.

**Schema size.** Every structured call first asks for strict JSON-schema output. Strict decoding rejects large schemas, which is why the skeleton is four parts, the brief is core plus extras and missions are one call per act. Keep a schema under about 60 nodes (`packages/pipeline/scripts/schema-probe.ts` measures). On a rejection the router (`providers/router.ts`) retries with large enums as described strings, then with instructed JSON validated against the schema and one corrective retry.

**Never put balance numbers in a prompt or schema.** Models write tiers and vocabulary ids.

## Models and environment

The pipeline reads configuration from `host.env`: Lambda environment variables on AWS, the shell locally.

| Variable | Meaning |
|---|---|
| `ANTHROPIC_API_KEY` | Without it every `anthropic:` role runs on the OpenAI stand-in of the same tier and the job's cost notes say so. |
| `OPENAI_API_KEY` | Moderation, images, the stand-in text models. |
| `MODEL_SMALL`, `MODEL_MID`, `MODEL_TOP` | `"<provider>:<model id>"` per role. Defaults are in `providers/router.ts`. |
| `MODEL_IMAGE`, `MODEL_IMAGE_FAST` | Image models. |
| `MODEL_PRESET` | `savant` puts the three text roles on SubQ Savant (`MODEL_SAVANT`). A job's `model: "savant"` sets it. Needs `SUBQ_API_KEY`. |
| `MAX_IMAGES_PER_GAME`, `MAX_USD_PER_GAME` | The image cap, and the spend past which no new image starts. Images in flight hold their price on the meter, so parallel images cannot overshoot. Text stages are not stopped. |
| `PIPELINE_DEADLINE_MS` | Overrides the overall deadline. |
| `PIPELINE_NO_IMAGES` | `1` turns image generation off. |
| `PIPELINE_STATE_IMAGES` | `1` lets the visual plan spend what is left of the image allowance on pose images. |
| `PIPELINE_TEXT_PASS` | `measure` runs the text checks and changes no text. |
| `PIPELINE_HUMAN` | `0` switches the human stage off; bosses are then balanced for the mid-skill bot. |
| `PIPELINE_OPEN_WORLD` | `0` makes open-world requests regional games. |
| `PIPELINE_ELEMENTS` | `1` offers gameplay elements to the encounters stage (on by default with Savant), `0` never ([ELEMENTS.md](ELEMENTS.md)). |
| `PIPELINE_REFERENCES` | `off`, `art` (default) or `all` ([REFERENCES.md](REFERENCES.md)). |
| `PIPELINE_TELEMETRY` | `0` ignores the play data the host offers. |

**The default models' path does not change by accident.** `elements/identity.test.ts` holds the prompts, schemas and compiled spec of two default games to recorded hashes. Re-record them only for a deliberate change to a prompt or to the design sheet's words. A feature that is off must add nothing to any request.

**SubQ Savant** speaks the Responses API, so it is the OpenAI client on SubQ's base URL with one provider profile, `SUBQ_PROFILE` in `providers/subq.ts`. That profile is the only place Savant differs:

- It always thinks, and thinking counts as output, so calls get a larger output allowance and longer caps.
- It is asked for instructed JSON, never strict schemas; every reply is validated and asked for once more with the problems listed.
- The account allows few open requests, so a job limits its open calls (`providers/limit.ts`) and lowers the limit as its measured pace slows.
- Calls stream. A call that is writing is let finish; one that goes quiet is stopped.
- The job measures Savant's pace (`providers/pace.ts`) and stretches its caps and deadline from it, never past the worker's wall and never shrinking once measured. Before the brief it projects whether the game fits (`stages/pace-plan.ts`): an open world that would not fit is made as a regional game with a note, and a job that cannot fit at all fails at once with a plain message (`pace.slow_model`).
- Intake is asked for a short form (`stages/intake-savant.ts`) because it answers inside the API request.
- Screenshot checks, moderation and images never go to SubQ.

## Mature content

The four limits in `CONTENT_LIMITS` hold for every game.

- **Intake** refuses only for the four limits, hate, harassment and self-harm promotion. Violence, guns, crime, police, drugs, gore and strong language are themes it lists in `IntakeOutput.mature`.
- **Prompts** (`prompts/mature.ts`, `withContentPolicy`). With themes and the creator's 18+ confirmation every writing stage gets `MATURE_BLOCK` and the `mature-themes` skill. With themes and no confirmation it gets `TONE_DOWN_BLOCK`. Without themes prompts are unchanged. Judging stages get no block.
- **Content review** (`stages/review.ts`). For a confirmed game one call reads every player-facing string after repair and reports lines that break a limit, each with a rewrite; a line with no fitting rewrite is emptied.
- **Spec.** A confirmed game gets `meta.mature`, `meta.themes`, and `look.gore` only with the gore theme.
- **Refusals stay refusals.** Nothing rephrases, splits or retries a request a provider refused. A refusal at intake declines the idea, at the brief or skeleton it fails the job, elsewhere the stage falls back as usual.

Kinds of game the engine cannot make yet are found in the prompt by a list in code (`stages/unsupported.ts`): the design sheet shows a notice (`Job.notice`) naming the closest game it can make.

## Game text

The engine writes the tracker's line, the marker and the control hints itself (`packages/sim/src/guide/`), and `text/whole.ts` writes the line under an item whose effect is a rule (what a potion restores, what an ability lets you do). Models write the rest, and it carries only what the screen cannot show: what happened, what somebody wants and why. A slot with nothing to say stays empty.

**The story comes first.** `skills/story-stakes/SKILL.md` is loaded where the story is decided (brief, story bible, missions): somebody did something to somebody, told in one breath (`story` in the brief), with nothing hanging on papers unless the creator asked for that, and nobody harmless to fight. `storyFaults` (`stages/fit.ts`) asks for the brief once more when code can see that it broke either rule.

**The aim** is few lines, each one idea in a short whole sentence that a stranger follows without having heard anything else, said by somebody who wants, fears or resents something. `skills/signs-of-ai-writing/SKILL.md` holds the signs of machine writing as they look in a game, from Wikipedia's field guide, including the ones a model falls into when it is told to avoid the others: clipped pairs with a sting, dropped articles, a domestic aside on every line, and calm testimony with its reason attached. Every stage that writes for the player loads it. `skills/names-and-titles/SKILL.md` covers names, and `skills/product-prose/SKILL.md` covers what an agent writes about this product.

**Text style.** `spec.meta.text` (`packages/spec/src/textStyle.ts`) holds a voice (`plain`, `clipped`, `dry`, `warm`, `gruff`), a density (`lean`, `bare`; `full` shows a game as before the field existed and is for comparison only) and the rules it was written under. A voice is the mood of the place; how each person talks is on their own card. Compile writes the style into every new game (`compile/text.ts`): the design sheet's answers to "How should people talk?" and "How much should the game say?" when given, else `pickTextStyle` in `packages/design/src/voices.ts` from genre, tone and amount of story, so the same job always gets the same style. A revision and a republish keep what a game holds.

| What a game holds | Limits | When a line is wrong |
|---|---|---|
| No `meta.text` | The rules it was written under, byte for byte (`text/stored.test.ts`, `packages/verify/src/text-stored.test.ts`) | Rebuilt from templates |
| `meta.text` without `rules` | `TEXT_LIMITS` | Cut to the limit (`text/cut.ts`) |
| `rules: 2` (`TEXT_RULES`, every new game) | `SENTENCE_LIMITS`: ceilings with room for whole sentences | Written again whole, or left out. Never shortened |

**Writing.** Every call that writes text gets the voice block appended to its user message (`prompts/voice.ts`): the voice card and the room for each kind of text. Calls that name things also get `varietyBlock` (`packages/design/src/variety.ts`): surnames and first names from several peoples, and a habit for places, titles, the first job and the opponent, and ways of speaking to share out among the cast, dealt from the job's id and seed so that two jobs get different hands and one job always gets the same. What the creator named wins.

**Where a line sits.** Under `TEXT_RULES` code settles which visit a line belongs to, right after compile, and the writer fills it in.

- `settleVisits` (`text/visits.ts`): a talk that hands something over, starts a job or sets a flag plays once, and a later visit gets a line of its own. Somebody who waits for a delivery has a line for a player who comes too early, somebody who is escorted has one for that job, each answer to a choice gets a reply, and a choice already made is not offered again. Everybody the player must talk to, or who gives a job, has a line.
- `text/cards.ts`: what asks for a job is on its card, `quests[].desc`. Every main job with a giver gets one sentence; a bare game leaves it empty when the title says enough. A card nobody wrote is left empty. A rewrite drops a card that would make the law watch a car it did not watch before.
- `text/shown.ts`: the text a player never sees (`win.text` beside story endings) says what the shown one says and is not sent to a model. A stage line that strays from the tracker's place or target takes the tracker's words, and the engine writes the hints it can settle.
- `ENEMY_ANSWERS` (`packages/verify/src/advice.ts`) holds how each kind of enemy is beaten. A tip that says otherwise is untrue, and nobody warns the player about their own people.

A default line is written and read for facts as one heard on every visit, before, during and after that person's jobs.

**Checks.** `plainTextIssues` in `@gen/verify` checks the result: the goal names what winning needs; no line is filler, trails off or is cut mid-phrase; stage lines start with a verb and name their target; no line names a place the game lacks, promises a move the view lacks, or has a foe give directions. For a game with a text style (`packages/verify/src/text-style.ts`) it adds `text.over_limit`, `text.recites` (a spoken line that reads out a title or names too many of the game's things), `text.long_talk` and `text.same_shape`, and drops the checks that asked for more words. Under `TEXT_RULES` it also adds `text.sign` (the signs in one line), `text.rhythm` (too many clipped lines in one game), `text.repeats` (one phrase in many mouths), `text.retold` (one fact told twice), `text.even` (nearly every line the same length), `text.restates`, `text.stock_title`, `text.reasons` (too many lines with a "because" or a "so"), `text.joined` (more than one line in ten hangs a second thought on a fact with "and" or "but"), `text.paperwork`, `text.tip_shares` (a fight tip that is not a line of its own), `text.phase_banner` (a boss-phase banner that does not say what to do), `text.count_mismatch` (a number that is not the step's), `text.untrue` (what `packages/verify/src/untrue.ts` can tell is false: a speaker who sends the player where they both stand or tells of a job that is still ahead, a request no job has, a losing text that tells of winning, of an end or of who did it, a shield banner that names what is not there, advice that does not work), `text.coaches` (a boss who explains the fight) and `text.goal_unfit` (a goal that defeats somebody harmless, or does not say what it is for). The player's name may be said three times in a game: in one first meeting, by the opponent and in one alarm (`overnamed`). The counts over a whole game are in `packages/verify/src/habits.ts` and what is checked against the game's own data in `packages/verify/src/slips.ts`; the limits were set so that human dialogue passes. The signs live in one place, `packages/verify/src/signs.ts`, with plain human lines in `signs.test.ts` that must never be flagged; anything else that wants to judge a line imports `signsIn` from there.

The text pass (`text/pass.ts`), between fill and verification:

1. Build the spec as written, run the checks and the **comprehension check** (`text/comprehension.ts`): a small model sees only what a new player sees in the first two minutes (for a game with a text style that includes the tracker line and the marker) and is asked for the goal, the first step and the place. Code compares its answers with the truth from the spec.
2. Under `TEXT_RULES` a **cold read** (`coldRead` in `text/editor.ts`) comes first when time allows: one `mid` call gets the steps in order and every line with its speaker's name and the moment it is heard (`momentOf` in `text/moment.ts`: what the player has just done or chosen, what is still ahead, and whether an ending is won or lost), and names the lines that fail and why (it contradicts its moment, nobody can follow it, it testifies, two people sound alike). Beside it runs a **facts read** (`factsRead` in `text/truth.ts`), which leaves style alone: it gets the facts and every line of the game, also item text, choices and endings, with who says it, where the two stand and when it is heard, and gives a verdict on each line with the fact it breaks. The lines that fail either read or the checks are then written again from nothing, or left out, by a call that has the facts and each person's card. `makeTrue` has every new line read for facts again before it is kept. A line that stays false is left out, or gets the plainest true sentence where the game needs one ("You fell." for a loss). Lines there was no time to read are counted in the job's notes. Other games get one `mid` call for the failing strings. Rewrites are stored by stable key (`text/keys.ts`) so every later rebuild keeps them.
3. `enforcePlainText` (`text/templates.ts`) rebuilds what must be true (goal, stage lines) from templates. Then `settleWhole` (`text/whole.ts`) empties what the screen already says, takes the player's name and wrong counts out, splits joined thoughts, keeps the opponent to four lines and the game to three calls, writes the boss-phase banners from the phase's attacks (`text/phases.ts`), except one that tells what a choice changed, and drops any optional line that still shows a sign; games under the older rules go through `cutToStyle`.

After repair the text is read against the game that ships (`text/stale.ts`, `text/final.ts`): sentences naming something that was cut, promising something the player can no longer get, or describing a stage that changed are dropped or rebuilt.

What reaches the screen, and when, is decided in the player by the message director (`packages/runtime/src/ui/director.ts`, policy per density in `MESSAGE_POLICY`); it applies to every game, and one without a text style is shown as `lean`. `packages/verify/scripts/text-measure.ts` plays the first minutes headless and counts words read, messages per minute and elements on screen at once. To write all the words of an existing game again, open world or regional, without touching how it plays (keys come from the environment; about $0.10 for a regional game and $0.30 for an open world per style on the stand-in models):

```bash
cd packages/pipeline
NODE_USE_ENV_PROXY=1 npx tsx scripts/text-variants.ts <bundle.json> --out <dir> --styles gruff/lean --cap 2
npx tsx scripts/text-habits.ts <bundle or folder>...    # names, title words, openers and phrases shared across games
```

It first takes away the slots a game does better without (`spareSlots` in `text/whole.ts`: visits where nothing has changed, second speeches, lines under titles that already say who is in trouble, all but one stranger), settles the story in one sentence with the one thing that happened between the opponent and the player, and writes a card for each speaker (who they are, what they want, how much they talk, what they tend to) and up to three fight tips, each a line of its own, heard once, from what the engine knows works. Then it goes over every line, keeping an old one that already passes, reads the result cold twice, has the lines that fail written again, and ends with the facts read, which is repeated on each new line (`text/rewrite.ts`). The cards are saved beside the result as `<style>-people.txt`.

## Compile and repair

`compile` (`compile/compile.ts`) is pure and deterministic. It reads every field defensively, applies defaults, clamps tiers, slugs and de-duplicates ids, remaps dangling references to the nearest valid id or drops them, remaps vocabulary that is wrong for the view, orders regions, guarantees lock-and-key placement (`compile/solver.ts`), and validates with `parseSpec`. `decompile` is its inverse for stored games. `renameProtected` then replaces any protected name in game text.

`verifyAndRepair` (`stages/repair.ts`) ends in a game the bot finished or in an honest failure. Code comes before models, and a model's repair reply is merged into its section by id, so entries it leaves out are kept.

1. **Static phase.** Fix in code what code can fix. Then at most two `mid` repair rounds for the sections the remaining issues point at. Then static degradation: content that issues point at is removed.
2. **Full verification**: static, world counts, bot playthroughs, injection, balance. Passing means no blocking error and a won playthrough.
3. **Code rung**: another world seed, a stubborn region made linear, counts lowered to what the world holds, softer bosses.
4. **Model rung**: one `mid` repair with verify's hints, kept only if it is no worse.
5. **The ladder** (`stages/fixes.ts`). A new regional game is first played with the standard handling (`plainHandlingFix`); if that passes it ships so, and the creator is told. Otherwise it keeps its model, and each step is built on the last and played: trim optional content, open the gates of the regions the bot was stuck in, open every gate, simpler layouts, softer bosses and counts, bare regions, the spine (start region, final region and boss), then the final region alone. Regions are cut only in the last two steps. The ladder may run a bounded grace past the deadline.
6. **Text after repair**, then a tidy pass (`stages/tidy.ts`).

A game with a blocking error never ships.

**Promises.** The brief's checklist lists what the request asked for, each line with a machine check (`evaluateChecklist`). `PROMISE_RULES` in `stages/promises.ts` maps each kind of check to the repairs that address a miss and the ladder steps that must not break it while a gentler one exists. One promise fails the job when unmet: "no fighting". `peaceFix` removes fights in code, so that failure means the repaired game could not be proved. Every other unmet promise ships with a plain note in `Job.changes`.

**Budgets.** `Deadline` (`util/clock.ts`) tracks the overall budget; every per-call cap, the verification reserve and the ladder's grace are in `util/budget.ts` (`REGIONAL_BUDGET`, `OPEN_BUDGET`). Each model call gets a timeout from what is left. Optional stages are skipped when behind schedule, the content review and the visual check first.

**Cost.** `CostMeter` (`providers/cost.ts`) records every call; prices are in `providers/prices.ts`. An unknown model is priced like the dearest known model of its tier, so cost is never understated. The host receives cumulative cost with each progress update and charges the increase to the daily spend counter.

## Open worlds

A game is an open world when its genre is one of the open-world recipes and `PIPELINE_OPEN_WORLD` is not `0`. Intake makes one the default only when the prompt asks for it. A prompt that names a well-known sandbox game is read as that kind of open world (`namedSandbox` in `@gen/design`).

**Stages.** After the brief: the story bible (`stages/story.ts`: premise, cast, three acts, choices, endings) and `brief_open` (world settings, districts, points of interest). Then, beside the skeleton: `sandbox` (vehicles, factions, pedestrians, guns), `crafting` (blocks, recipes, tools), `streets` and `wild` for the opt-in systems the game has (`stages/flesh.ts`, chosen in code by `fleshPlan` in `authoring/flesh.ts`), and the missions, one call per act. Every open stage is optional: compile fills a failed one from code defaults.

**Compile** (`compile/open/`) builds `spec.open`, districts, points of interest, the home, the tables, and missions as quests with `mission` metadata. It fills what the design leaves to code: story missions chain, there is exactly one finale, every mission has a giver or place, every item a stage asks for has a playable source, every gun can be loaded, the tool tiers close (a station and a recipe for each), timers sit only on route objectives. Mechanical faults are repaired here at no model cost.

**Proof and the open ladder** (`stages/open-ladder.ts`). Verification plays every story mission and the finale. An open world passes only when the bot won each of them on the final spec with no blocking error (`openVerdict`); no playtest is never a pass. Each ladder step acts on the missions the playtests blame: another world seed, open the way through gates, soften the failing stage, a simpler objective that keeps the fantasy (`simplify`), drop a stage nothing later needs, cut a side mission, cut a story mission from the middle of the chain, and last the sure path (every district, the first mission and the finale). Districts, the home, the first mission and the finale are never cut. Optional content is cut before a mission.

**Consistency** (`stages/consistency.ts`) runs after the first static check and again on the game that ships: money a mission asks for and never gave, a count the world cannot meet, a choice nothing sets and a broken tool ladder are fixed in code, one finding at a time.

## The visual plan

Before a game ships the pipeline lists which visual states its mechanics can reach and how each is covered. The classing makes no model call.

- `VISUAL_STATES` in `packages/spec/src/visuals.ts` lists every state (vehicle damage stages, explosions, statuses, broken objects, mined blocks, boss phases) with its runtime stand-in.
- `reachableStates` (`packages/verify/src/visuals/reach.ts`) walks the spec. Its tables are keyed by every vocabulary id, so a new id does not compile until someone says what it shows.
- `planVisuals` (`visuals/plan.ts`) classes each state as `matched` (library art), `generated`, `derived` (the runtime's stand-in) or `missing`. `baseCoverage` (`visuals/base.ts`) classes every entity slot's pick as matched, `poor`, `wrong_kind`, generated, reused or none. The result is `VisualCoverage` on `Job.visuals`.
- `wrongKind` (`visuals/kind.ts`) says an asset is a different kind of thing than the spec asks for (a person drawn as an animal, a revolver as a sword), whatever its text score.
- `actOnPlan` (`visuals/act.ts`) spends what is left of the image allowance on new base sprites in one order (`assets/onscreen.ts`): the hero and bosses, then wrong kind, poor and unresolved, each by how much it is on screen. Vehicles, projectiles, world pieces and portraits are never generated.
- Every generated image is checked mechanically (`visuals/imageCheck.ts`) and described by the small vision model, then judged by the picker's own rules (`visuals/judge.ts`). A failed image is dropped once and never asked for again in other words.
- Every image prompt goes through `sendImage` (`assets/imagePrompt.ts`), which scrubs protected names first.
- `pnpm --filter @gen/pipeline exec tsx scripts/visual-plan.ts` prints the plan of the fixtures and every stored result.

## Controls

`PipelineInput.controls` carries the bindings from the design sheet, already checked by the host. No model sees them. `applyControls` (`compile/controls.ts`) fits them to the kind of game that was built and writes `spec.controls` once, on the final spec. Without controls the spec is untouched.

## The handling model

Compile writes `spec.feel` into every new game (`settleFeel` in `compile/feel.ts`): the design sheet's answer when the creator chose a model, else `chooseFeel` in `@gen/design`, which scores the models of the game's own kind against its content and lets the seed pick among the close ones, so the same job always gets the same model. No model sees the answer. An edit, a re-verification and a republish pass the stored value through, and a game stored without the field stays without it. `PIPELINE_FEEL=0` switches the step off for new games ([FEEL.md](FEEL.md)).

## The HUD kit

Compile's last step writes `spec.meta.hud = { kit }` (`settleHud` in `compile/hud.ts`): the design sheet's answer, else the pick of `chooseHud` in `@gen/design`, the same one every time. No model sees either. A revision keeps the kit players saw (`keepHud`), and re-verifying and republishing do not touch `meta` ([HUD.md](HUD.md)).

## Variant sets

`src/variants/` builds a set of variations of one base game for the owner to compare. `buildSet` parses each variant, resolves its art and proves it the way a stored game is proved for a republish (`reverify`: static checks, bots, balance, the test player; no model call), and writes only what is proved to the set's `built/` folder. The server publishes the built files as separate games. The format and the commands are in [`variants/README.md`](../variants/README.md).

## Play data

`PipelineHost.playData()` returns the telemetry export's latest lessons, calibration and index. `lessons.ts` checks each lesson again (a known subject, enough sessions and games, plain text) before a few of them join the design context of the brief and skeleton; `calibration.ts` feeds the human stage. A host without `playData`, or `PIPELINE_TELEMETRY=0`, gives byte-identical requests ([TELEMETRY.md](TELEMETRY.md)). Nothing reaches a prompt or the human stage below the floors in `TELEMETRY_LIMITS`, and a variant game is never pooled.

## Revising a game

`runRevision` (`revise/run.ts`) changes a finished game the way its creator asked and proves the changed game like a new one.

1. **Read** (`revise/triage.ts`). One small call reads the request against a digest of the spec: the areas it touches (`REVISION_AREAS`), whether the engine can do it, renames, the things it is about, and typed balance operations for difficulty requests. No number appears in its prompt. What the engine cannot make is listed once in `revise/capabilities.ts`. If the call fails, a keyword reading in code decides.
2. **Two paths.** A request that touches only balance, text and look takes the direct path (`revise/direct.ts`): the stored spec is edited in place, so everything else is byte-identical by construction. A structural request takes the section path (`revise/edit.ts`): decompile, rewrite the concerned sections, merge by id, build, verify and repair. It is offered only for a game whose unedited rebuild is itself; an older game is told it can change text, difficulty and look only.
3. **Boss bias** (`revise/balance.ts`, `revise/confirm.ts`). Auto-balance pulls every boss back into its window, so a boss the request names keeps a bias on top, stored in the bundle's balance. A harder boss must still pass for the game's own difficulty profile, or the edit is not published.
4. **Confinement** (`revise/confine.ts`). Every spec path that differs is mapped to its areas. A change outside what was asked that nothing asked for explains is not published.
5. **Guards.** An edit never makes a fight harder unasked (`revise/never-harder.ts`), never cuts a gate of the published game unasked, and is not published when its new text promises a rule the game lacks (`revise/truth.ts`).
6. **Asked against made** (`revise/asked.ts`). The request is split into parts and each is judged against the built change, by code where code can know. A part not made is the first line of the change list.

Any ending but a proved new version leaves the published game untouched. A revised game keeps its HUD kit and its text style; one without a text style keeps the text rules it was written under. Limits and counters are the server's ([OPERATIONS.md](OPERATIONS.md#revisions)).

## Running

```bash
pnpm --filter @gen/pipeline gen "a heist where a raccoon sneaks into a mansion" --no-images
#   --out DIR  --seed N  --answer <question id>=<option id>  --deadline MS  --mature  --open  --static  --savant
```

It writes the intake, bundle, report and debug record to `packages/pipeline/out/<slug>/`. `--static` stops after the text pass and static verification.

**With Claude**: the `pipeline-smoke` workflow runs each prompt in `packages/pipeline/smoke-request` and commits the results to `packages/pipeline/smoke-results/`, only on the branch the file's `@branch <name>` line names. The file travels with merges, so without that line a merge would start the same paid prompts again. One prompt per line, with optional prefixes `[images]`, `[mature]`, `[answers key=value ...]`, `[review]`, `[intake]` and `[example] <dir>:`. A line `@env NAME=value` sets the environment for the prompts below it.

**Replaying without models**: `pnpm --filter @gen/pipeline exec tsx scripts/replay.ts <results dir> --ladder` runs stored results through compile, verification and the ladders with a model that always fails, so only code rungs fire. Use it before paying for a smoke run. `scripts/replay-gate.sh` does this for every stored game before a release.

**Revising from the CLI**: `pnpm --filter @gen/pipeline exec tsx scripts/revise.ts <bundle or result> "Make the final boss easier"`.

## Changing prompts safely

1. Change a vocabulary description in `packages/spec/src/vocab.ts`, not by restating it in a prompt.
2. Keep each schema small; split it when strict decoding rejects it.
3. Run `pnpm vitest run packages/pipeline`. `run.test.ts` drives the whole pipeline with fake models on a virtual clock. `elements/identity.test.ts` holds a default game's requests and compiled spec to recorded hashes (the spec apart from `meta.hud` and `feel`).
4. Dump a game's text with `packages/pipeline/scripts/text-dump.ts` and read it as a first-time player.
5. Run the same smoke prompts before and after, and play a result.
