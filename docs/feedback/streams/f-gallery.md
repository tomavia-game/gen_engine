# Stream F: the automatic gallery and the reference library of games

Branch `claude/dazzling-turing-xmvez6-gallery`. Budget share: $10. Request 5 in [../../FEEDBACK.md](../../FEEDBACK.md).

## Goal

"Make the library functional for references for games going forward. Every created game right now should automatically go to the gallery, and when a user is generating a new game there should be a system set up to check the existing games to see what visuals/combinations/code can be used from those while still preserving and prioritizing what the user wants (storylines should always be new, if games are not too similar it is better to not use any existing code than give the user a bad result)."

## What exists today (starting points; check them)

- Publishing is a manual step today: `POST /api/games/:id/publish` with the creator's edit token copies the draft bundle to `games/<id>/v<n>/` and lists the game (`packages/server/src/handler.ts`, `storage/`); the gallery page reads `GET /api/games` (`apps/web/app/(site)/gallery/page.tsx`, `components/play/PublishDialog.tsx`). The live gallery holds two games.
- Asset resolution is library-first with model-refined picks (`packages/pipeline/src/assets/resolve.ts`); custom sprites made for one game are stored under `games/<id>/a/` and are not offered to later games (a gap STATUS lists).
- Retrieval of design knowledge into prompts already exists for pattern cards and genre recipes (`packages/design`, the `context` block described in `docs/PIPELINE.md`); gameplay elements show how proven pieces are offered to a stage and compiled by id (`docs/ELEMENTS.md`).
- The pipeline reaches storage only through `PipelineHost` (`packages/spec/src/pipeline.ts`), implemented by the server's `JobHost`, the CLI in `packages/pipeline/scripts/gen.ts` and the smoke script.

## Deliverables

1. **One publish function** on the server: it takes a game and a finished bundle and makes the next published version (versioned copy, record, gallery listing, reference card). Everything that creates a version calls it: job completion, stream E's revisions, stream D's creator controls, stream G's re-balance. Land this first and tell the lead; three streams are waiting for it.
2. **Automatic gallery**: a game is published when its job finishes. The play page stops asking the creator to publish and says the game is in the gallery. A failed job makes no game. Mature games keep their tag and their notice. Games made before this change stay as they are (no backfill of old drafts). Update the handler tests, `docs/OPERATIONS.md` and the web flow.
3. **A reference card per published game** (types in a new `packages/spec/src/reference.ts`), written at publish time and kept in an index the pipeline can query in production and locally: what the game is (kind, view, family, genre and the other axes, keywords, a short concept line, an embedding of the concept), what it used (art chosen per slot with the entity's look tags and hue, custom sprites made for it with their descriptions and URLs), what it is made of (vocabulary ids: archetypes, boss patterns, objectives, layouts, systems; proven custom behaviours; balance multipliers) and how well it did (how verification went, what the ladder cut; later, how people fared, from stream H's files). No story text: no names, dialogue, quest text or story bible ever enters a card.
4. **The reference check during generation**: once the new game's kind and concept are known, retrieve the closest published games and build a reference pack, only from games that are close enough.
   - *Visuals*: art choices that worked for the same kind of thing, and custom sprites worth reusing instead of making again.
   - *Combinations*: proven mixes and tunings (enemy mixes, boss phase sets with their balance, wave set-ups, recipe ladders, district set-ups).
   - *Spec parts*: bot-proven fragments a stage may adapt.
   The user's wishes always win: the prompt, the sheet answers and the notes override any reference. Storylines are always new. Below the similarity threshold nothing is used. A game made for a mature creator is never a reference for one that is not. What was reused is recorded on the job and shown to the creator on the progress screen in plain words.
5. **Where references enter**: asset resolution prefers proven choices and reuses sprites in code; writing stages get a reference block in their retrieved context only when a pack exists. With an empty library every request stays byte-identical (`identity.test.ts` must pass unchanged when there are no references).
6. **Host seam** (additive): how the pipeline loads cards and saves one, implemented for AWS and local storage and for the CLI host. An offline fallback for similarity (keywords and axes) when the embedding call fails.
7. **Cards for the games that exist**: the two live games and the study's games get cards (a script the ops workflow can run, or lazily at first use).
8. **Tests**: nothing is reused from a dissimilar game; no story text can flow from a card (assert on the types and on a fixture); the mature rule; automatic publish; the publish function's versions under concurrency.

## Interfaces

- **E (revise)**, **D (controls)**, **G (difficulty)** call your publish function. Publish its signature in this doc on the first day.
- **H (telemetry)** writes per-game play summaries into `telemetry/`; a card may read "how people fared" from them when present.
- **A (evals)** may add `GameRecord.model`; agree record fields with A. A will also measure reuse.
- **B (visuals)** changes asset resolution for state visuals; agree with B who edits which part of `assets/resolve.ts` before either of you does.

## Acceptance

- Web flow with the fixture pipeline: a finished game is in the gallery without a publish step.
- With a small library of stored games (the fixtures and the smoke results will do), a new game of a similar kind reuses art and a proven combination and says so; a dissimilar one reuses nothing; in neither is a single line of story text shared (test).
- A real-model pair of runs (similar concept, then a different one) with the job's reuse notes in this doc.
- Identity test unchanged with no references.

## Notes and log

(The lead of this stream writes here.)
