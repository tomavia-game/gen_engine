# Gameplay elements

A gameplay element is a small piece of gameplay that a cheap model writes offline, the engine proves, a person reviews, and the repository keeps as data. The pipeline then combines elements into games: a stage is shown the few that suit a game and may pick one by id, and compile puts the proven piece in place. The model that writes elements is SubQ Savant (`subq-savant-1.4`); the idea is that a small model is good enough to author narrow, checkable pieces when the engine decides which ones survive.

One kind exists: the **behaviour element**, an enemy behaviour that no archetype covers.

## What a behaviour element is

`BehaviorElement` in `packages/design/src/elements/element.ts`:

| Field | Meaning |
|---|---|
| `id` | snake_case; also the behaviour's id. |
| `title`, `summary` | A short name, and one or two plain sentences: what the enemy does and how the player beats it. The summary is what a model reads when it chooses. |
| `archetypes` | The archetypes it may be layered on. Only those the sim proof passed on are kept. |
| `views` | `side`, `top` or both, again only those proven. |
| `tags` | Retrieval words: genre ids and words such as `ambush`, `ranged`, `shield`, `dark`. |
| `needs` | What the game must supply. Only `minion` so far: a `spawn_minion` step whose ref is `$minion` (`MINION_REF`) calls the host's own minion, else the game's smallest other enemy. |
| `behavior` | The spec's `Behavior` (the escape hatch in `packages/spec/src/spec.ts`), interpreted by `packages/sim/src/logic/behaviors.ts`. |
| `edited` | Present and true when a person changed the model's text or numbers by hand. |

The library is `packages/design/src/elements/behaviors.gen.ts` (generated data, never edited by hand) and its ledger `behaviors.ledger.json` (how many candidates were asked for, how many survived each check, what it cost, what the reviewer dropped and why).

An element lives entirely inside what the interpreter already allows: nothing in `@gen/spec`, `@gen/sim` or `@gen/worldgen` changed for it. The interpreter makes every attack step telegraph (`startTell`, at least `FAIR.minTell` and the enemy's own tell time) and caps projectile speed, so elements cannot bypass the fairness floors. On top of that the validator holds elements to `ELEMENT_LIMITS`:

- 2 to 6 states, every one reachable from the first, at most 6 steps per list and 4 transitions per state;
- movement at 0.3 to 1.6 times the archetype's speed, at most 3 aimed shots or 12 ring shots, heals of at most 30 percent, attacks on a tick no faster than every 1.2 seconds;
- no global flags (`set_flag`, `clear_flag`, `flag_set`, `flag_clear`) and no items (`give_item`): two enemies with one element would share them;
- a shield or hiding always ends: a state where the enemy may be shielded or hidden is left by a timer, the player's distance or its minions dying (hits do not land then, so `hit` and `hp_below` never fire), and the shield or hiding is dropped somewhere;
- no `always` loops and no `always` chain longer than the interpreter's hop budget;
- `say` only on entering a state the enemy enters once (a line in a loop pops up every round), at most two, plain, under 80 characters, without engine words or protected names; light and dark conditions only in elements tagged `dark`.

## How an element is generated

`packages/pipeline/scripts/elements.ts`, run by hand:

```bash
NODE_USE_ENV_PROXY=1 scripts/heavy.sh pnpm --filter @gen/pipeline exec tsx scripts/elements.ts generate --batches 10 --per 4 --run r1
scripts/heavy.sh pnpm --filter @gen/pipeline exec tsx scripts/elements.ts write --runs r1[,r2...]
```

`generate` calls Savant through the pipeline's model layer (`createModels` with `MODEL_PRESET=savant`, a `CostMeter`, the real clock) with a strict schema built with `schema/builder.ts`. Each batch asks for a handful of candidates on one theme (ambush, ranged pressure, shields and openings, summoners, low health, rhythm, light and darkness, guarding, reactions, tricks) and lists the titles already written so the model does not repeat itself. The system prompt teaches the interpreter's exact semantics: what each step and condition does, what `n` means for each, how movement hands back to the archetype, that attacks always warn and pause the behaviour, and the rules above in words. The only numbers in it are the ranges the `Behavior` schema itself needs for `n` and `every`. SubQ does not enforce schemas, so the answer is read defensively (`validate` from the schema builder, then a mechanical conversion: refs become the placeholder or empty, text is kept only on `say`). Every candidate and its verdict go to `packages/pipeline/out/elements/<run>.json` (not committed).

`write` gathers the candidates that passed, drops duplicates (same id, or the same state machine up to state names), drops what the reviewer rejected in `packages/pipeline/scripts/elements.review.json` (each with a reason), and writes the library and its ledger. The views and archetypes written are the ones the proof passed on.

## How an element is proven

`proveElement` in `packages/pipeline/src/elements/proof.ts`:

1. **Structure.** `validateBehaviorElement` (`@gen/design`): zod parse with the spec's own schema, ids, every transition target exists, reachability, the limits above, plain text and no protected names.
2. **The game's static checks.** The behaviour is put in a fixture game and `staticCheck` (`@gen/verify`) runs; any error or text issue on the behaviour rejects it (this is where the `say` lines meet `plainTextIssues`).
3. **The sim proof**, on every view and archetype the element claims: `proveBehavior` in `packages/verify/src/elements/prove.ts`. The host enemy (toughness 3, five times a normal enemy's health so the fight lasts long enough for the behaviour to play out) stands in a walled arena built on a fixture game (`side_emberwake` or `top_lanternfox` with its logic stripped; dark when the behaviour reads light). It is watched for 16 seconds with the player standing still, half far away and half close by, then the playtest bot hunts it on seeds 1, 2 and 3 for up to 45 seconds each. It passes when the behaviour never throws or gets disabled by the sim, leaves its first state, does something the player can see (a telegraph of its own, a line, a minion, a shield or hiding that changes, a light, sparks, a heal, or two different ways of moving), lands no hit on the player without a telegraph of at least `FAIR.minTell` before it (contact damage is the archetype's and is counted, not failed), and is killed by the bot on more than half the seeds without the bot dying first. The proof only watches: events, live entities, and an observer in `HIT_VETOES` that never vetoes. Same element, same verdict.

`packages/pipeline/src/elements/library.test.ts` runs the same proof over the committed library with no model call (a few seconds).

## How elements are selected and compiled

**The switch** (`packages/pipeline/src/elements/switch.ts`): elements are on when `PIPELINE_ELEMENTS=1`, or by default under `MODEL_PRESET=savant`; `PIPELINE_ELEMENTS=0` turns them off everywhere. Off, every prompt, schema and compiled spec is byte-identical to what it was before elements existed: `packages/pipeline/src/elements/identity.test.ts` runs the fake-model pipeline on both regional fixtures up to the static stage and compares hashes of every request and of the compiled spec with hashes recorded on the commit before the pipeline learned about elements (it stops there because the playtests and balance pass after it keep to wall-clock budgets, so their result differs between machines), with no flag and with `MODEL_PRESET=savant PIPELINE_ELEMENTS=0`. (A later deliberate change to any prompt changes those hashes; re-record them then, from a run with elements off.)

**The repair ladder** (`packages/pipeline/src/stages/fixes.ts`, `repair.ts`): the ladder's first simplification step, trim, cuts side quests, optional beats and every custom behaviour. With elements on it keeps a behaviour that is a library element as compile wrote it (`isLibraryBehavior`: the element's id, or `<id>_<n>`, with the element's states in order), because a proven element is rarely what makes a game unplayable, and a `plain` step right after `open` cuts what was kept if the game still fails. With elements off the steps are exactly what they were.

**Selection** (`selectBehaviorElements` in `packages/design/src/elements/select.ts`): deterministic. Never an element for the other view, never one whose archetypes the game's enemies lack, never one needing a minion when the game has a single enemy, and never one that reads light or dark unless the query carries the `dark` tag (in a lit level `in_light` is always true, so such an element would be stuck in one state). Archetype fit counts most, then genre ids and tags; ties keep library order.

**The encounters stage** (`packages/pipeline/src/stages/fill.ts`, `src/elements/prompt.ts`): when elements are on, the request gets a `context` part (the system prompt and the schema are untouched) with one stable instruction and up to six elements chosen from the brief (view, the brief's enemy archetypes, genre, the axes' tags, `dark` when a region sounds dark). To use one, the model writes a `behaviors` entry with the element's id, the enemy's id and empty `states`; at most two per game, on different enemies whose archetype the element lists. The instruction says plainly that it replaces the system prompt's advice to leave `behaviors` empty: with a softer wording Savant ignored the list in the first whole game. No authoring field was added.

**Compile** (`packages/pipeline/src/compile/elements.ts`, called from the behaviours section of `compile.ts` when `Authoring.elements` is set): an entry with empty states whose id names a library element becomes that element's states on the named enemy. The behaviour id table makes ids unique, so a second enemy with the same element gets `<id>_2` with its own copy. `$minion` is filled from the host's own minion, else the game's weakest other enemy that is not a nest; when there is none, or the host's archetype or the game's view was not proven, or the id is unknown, the entry is dropped with a note in the repairs. An entry with states is compiled exactly as before. `decompile` now writes behaviours out in full, so compile, decompile, compile keeps them field for field.

The rest of the pipeline treats an element like any custom behaviour: verification plays the game with it, and the simplification ladder's first step cuts custom behaviours when a game fails.

## Checking that a model picks them

```bash
NODE_USE_ENV_PROXY=1 scripts/heavy.sh pnpm --filter @gen/pipeline exec tsx scripts/elements.ts pick --games out/savant/g1 --fixtures --times 2
```

`pick` replays the pipeline's own encounters request (elements on) with Savant on stored games (a `gen --out` folder) and on the regional fixtures' briefs, compiles the answer with the stored sections, verifies the game with playtests, and writes what was offered, written, used and dropped, and the verdict, to `packages/pipeline/out/elements/pick_*.json`. It costs about a cent a run. The results so far are in `docs/STATUS.md` under "Gameplay elements".

## Adding a second kind

1. Add the type next to `BehaviorElement` with its own `kind`, a data file `<kind>.gen.ts`, validation and a selector in `packages/design/src/elements/`. Keep the data inside an existing spec contract (a boss phase, a rule, a room beat): if a kind needs a new spec field, that is a spec change and goes through the contract-first rules in AGENTS.md.
2. Add its sim proof in `packages/verify/src/elements/` (watch it, play it with the bot, require that it is visible, fair and beatable), and a `prove<Kind>` beside `proveElement`.
3. Add a theme list, a schema and a system prompt that teaches the exact semantics to `scripts/elements.ts`, and a ledger.
4. Offer it in the stage that owns that part of the spec, in `context`, behind the same switch, and resolve ids in compile. Extend `identity.test.ts` if a new stage is touched.
