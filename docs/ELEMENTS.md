# Gameplay elements

A gameplay element is a small piece of gameplay that a cheap model writes offline, the engine proves, a person reviews, and the repository keeps as data. The pipeline shows a stage the few that suit a game; the model may pick one by id, and compile puts the proven piece in place. SubQ Savant writes them.

One kind exists: the **behaviour element**, an enemy behaviour no archetype covers.

## What a behaviour element is

`BehaviorElement` in `packages/design/src/elements/element.ts`:

| Field | Meaning |
|---|---|
| `id` | Also the behaviour's id. |
| `title`, `summary` | A short name, and one or two plain sentences: what the enemy does and how the player beats it. The summary is what a model reads when it chooses. |
| `archetypes`, `views` | Where it may be used. Only those the sim proof passed on are kept. |
| `tags` | Retrieval words: genre ids and words such as `ambush`, `ranged`, `shield`, `dark`. |
| `needs` | What the game must supply. Only `minion` so far: a step whose ref is `MINION_REF` calls the host enemy's own minion, else the game's weakest other enemy. |
| `behavior` | The spec's `Behavior`, interpreted by `packages/sim/src/logic/behaviors.ts`. |
| `edited` | True when a person changed the model's text or numbers by hand. |

The library is `packages/design/src/elements/behaviors.gen.ts` (generated, never edited by hand) with its ledger `behaviors.ledger.json`.

An element lives inside what the interpreter already allows, so it cannot bypass the fairness floors: every attack step telegraphs and projectile speed is capped. The validator also holds it to `ELEMENT_LIMITS`: a bounded number of states and steps, every state reachable, no global flags and no items (two enemies with one element would share them), a shield or hiding that always ends, no endless `always` loops, and `say` only on a state entered once.

## How an element is proved

`proveElement` in `packages/pipeline/src/elements/proof.ts`:

1. **Structure**: `validateBehaviorElement` in `@gen/design`.
2. **The game's static checks**: the behaviour is put in a fixture game and `staticCheck` runs, which is where its `say` lines meet `plainTextIssues`.
3. **The sim proof** on every view and archetype it claims (`proveBehavior` in `packages/verify/src/elements/prove.ts`). The enemy is watched in a walled arena, then hunted by the playtest bot on several seeds. It passes when the behaviour never throws, leaves its first state, does something the player can see, lands no hit without a telegraph of at least `FAIR.minTell`, and is beaten by the bot on most seeds. Same element, same verdict.

`packages/pipeline/src/elements/library.test.ts` runs the proof over the committed library with no model call.

## Selection and compile

- **The switch** (`packages/pipeline/src/elements/switch.ts`): on with `PIPELINE_ELEMENTS=1` or by default under `MODEL_PRESET=savant`; `PIPELINE_ELEMENTS=0` turns them off everywhere. Off, every prompt, schema and compiled spec is byte-identical (`packages/pipeline/src/elements/identity.test.ts`).
- **Selection** (`selectBehaviorElements` in `packages/design/src/elements/select.ts`) is deterministic: never an element for the other view, for archetypes the game lacks, or one that reads light and dark unless the game is tagged `dark`.
- **The encounters stage** gets a `context` part with one instruction and a few elements (`packages/pipeline/src/elements/prompt.ts`). To use one the model writes a `behaviors` entry with the element's id, the enemy's id and empty `states`; at most `ELEMENTS_PER_GAME`. The system prompt and schema are untouched.
- **Compile** (`packages/pipeline/src/compile/elements.ts`) turns such an entry into the element's states on that enemy, with ids made unique and the minion filled in. An unknown id, an unproved view or archetype, or no possible minion drops the entry with a repair note.
- **The repair ladder** keeps a library element where its first step would cut a custom behaviour, and cuts it one step later if the game still fails.

## Generating more

Run by hand with `packages/pipeline/scripts/elements.ts`, never in tests or at request time:

```bash
NODE_USE_ENV_PROXY=1 scripts/heavy.sh pnpm --filter @gen/pipeline exec tsx scripts/elements.ts generate --batches 10 --per 4 --run r1
scripts/heavy.sh pnpm --filter @gen/pipeline exec tsx scripts/elements.ts write --runs r1
NODE_USE_ENV_PROXY=1 scripts/heavy.sh pnpm --filter @gen/pipeline exec tsx scripts/elements.ts pick --games out/savant/g1 --fixtures --times 2
```

`generate` asks Savant for candidates on one theme per batch and proves each. `write` gathers what passed, drops duplicates and what the reviewer rejected in `packages/pipeline/scripts/elements.review.json`, and writes the library and ledger. `pick` replays the encounters request on stored games to check that a model picks elements, and verifies the result with playtests.

## Adding a second kind

1. Add the type, a data file, validation and a selector in `packages/design/src/elements/`. Keep the data inside an existing spec contract (a boss phase, a rule, a room beat).
2. Add its sim proof in `packages/verify/src/elements/`: watch it, play it with the bot, require that it is visible, fair and beatable.
3. Add a theme list, schema and system prompt to the generator script, and a ledger.
4. Offer it in the stage that owns that part of the spec, in `context`, behind the same switch, and resolve ids in compile. Extend the identity test if a new stage is touched.
