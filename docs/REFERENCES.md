# The gallery as a reference library

<!-- paths: packages/pipeline/src -->

Every finished game is published, and every published game leaves a **reference card**: what the game is, which art it used, what it is made of and how verification went. When a new game is made, the pipeline looks for published games close to it and, only if some are close enough, reuses art that worked. The creator's wishes always win, the story is always new, and when nothing is close nothing is used.

## From a finished game to a card

- **One publish function.** `publishVersion` (`packages/server/src/publish.ts`) makes the next published version of a game. Job completion, revisions, saved controls, re-balances and the old-drafts script all call it. The version is claimed with a conditional write (`putGameIf`), and only the claimant writes `games/<id>/v<n>/`.
- **The pipeline builds the card** (`buildReferenceCard` in `reference/card.ts`) and the server stores it at publish. A failed job leaves no game and no card.
- **Games published before cards existed** get one lazily: a job that loads the library writes cards for a few of them from their bundles (`packages/server/src/references.ts`).
- **A variant is never a reference.** A game published from a variant set (`variant` on its record) gets no card, and loading the library skips it, so comparison copies of one game cannot steer later games.
- **The CLI** keeps a library in a folder: `pnpm --filter @gen/pipeline gen "<prompt>" --refs <dir>`.

## What a card holds

Types: `packages/spec/src/reference.ts`.

| Part | Contents |
|---|---|
| `what` | Kind, view, open-world family, the design sheet's answers as option ids, keywords of the request, a concept line assembled by code and its embedding |
| `used` | Per entity: role, vocabulary id, look tags, library asset and hue; world slot choices; sprites generated for the game; palettes |
| `made` | Abilities, weapons, enemies, bosses (phases, patterns, tiers, balance, how the bot's fight went), regions, objective types, systems, the open-world set-up |
| `outcome` | Verified or not, repair rounds, what the ladder cut, the human check's verdict, difficulty and minutes |

**No story text.** A card never holds a title, a name, a line of dialogue, quest text, the synopsis, anything from the story bible or an entity id. Entities appear by role, vocabulary id and position; keywords and look tags lose the game's names. Tests hold this on all four fixtures (`reference/card.test.ts`, `reference/e2e.test.ts`).

**One exception: `taken`.** It holds the game's own proper names so that later games can be told not to repeat them. It is never copied into a pack and never shown to a model as something to use.

## The reference check

`referenceCheck` (`reference/check.ts`) runs beside the brief. `PIPELINE_REFERENCES` chooses the mode (`reference/mode.ts`):

| Value | What happens |
|---|---|
| `0` or `off` | No check. The game's own card is still built, so the library keeps growing. |
| unset or `art` | Art reuse and avoided names only. |
| `all` | Also shows the writing stages the set-ups close games proved. |

1. Load the cards through the host (`loadReferences`). No method, an error or an empty library ends the check.
2. A card of another kind or view scores 0. **A card made with the 18+ confirmation scores 0 for a game made without it.**
3. Score from the concept embedding, the axes and the keywords, or from axes and keywords alone when no embedding is available. Every number is in `REFERENCE_TUNING` (`reference/similarity.ts`).
4. A card must also be about the same subject, not only the same kind of game (`REFERENCE_TUNING.subject`).
5. The few cards at or above `useAt` become a `ReferencePack`. Otherwise the result is null and the run is byte-identical to one without references.
6. Set-ups come only from cards whose human check said `ok` (`REFERENCE_SETUPS_VERDICT`); any other card lends art only.
7. Play data from the host only reorders cards that are already close (`reference/people.ts`).

## Where a pack enters

- **Art, in code** (`assets/reference.ts`). For an entity with the same role and vocabulary id and close look tags, the proven library asset replaces a poor, wrong-kind or missing pick, and is offered behind a good one. A sprite generated for a close game is reused when the look nearly matches: its bytes are copied into the new game, so removing the source game breaks nothing. A slot whose look names a colour, element, size or material takes only art whose look names the same (`reference/attributes.ts`).
- **Writing stages** (`reference/block.ts`), only in mode `all`: a "Proven in similar games" block of ids and tiers, labelled optional. No look tags, asset ids, balance numbers or names. The brief and the story bible never get it.
- **Names already used** (`reference/names.ts`). The brief and the story bible are told which names near cards took, as names to avoid. A name the creator wrote is never avoided. A remaining collision becomes a note in the report, never a rename in code.
- **The creator is told** (`reference/reuse.ts`): `Job.reuse` says how many published games were looked at and what was reused.

Everything stored data adds to a prompt goes through one builder, `storedContext` (`context/stored.ts`): sources register with a priority, share one size cap, and a block that does not fit is left out whole.

## Failure and records

- A failure anywhere (cards do not load, the embedding call fails, a card cannot be stored) degrades to a run without references. It never fails a job or a publish.
- Every job records what the check did (`ReferenceCheckSummary` on the build record): the mode, cards read and compared, the closest card with its score and the bar, and one state of `off`, `unread`, `late`, `empty`, `none_close`, `used`.
- A library that could not be read is told to the creator in one sentence; one that was only slow is not.
- `pnpm --filter @gen/pipeline ref-probe --bundles DIR "prompt"` shows which published game a prompt would be compared with and the parts of each score, without making a game.

## Limits

- Set-ups in prompts (`all`) are off by default and have not been measured against cards with a human verdict.
- All cards are read with one query per job. The `loadReferences` seam allows an index later.
- Removing a game through `infra/ops-request.json` deletes its card.
