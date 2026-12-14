# The gallery as a reference library

Every finished game is published, and every published game leaves a **reference card**: a record of what the game is, which art it used, what it is made of and how verification went. When a new game is generated, the pipeline looks for published games that are close to it and, only if some are close enough, reuses art that worked and offers the writing stages set-ups that playtests proved. The creator's wishes always win, the story is always new, and when nothing is close nothing is used.

This document describes that system as built in the feedback round of 2026-12-14 (stream F; the working notes are in [feedback/streams/f-gallery.md](feedback/streams/f-gallery.md)).

## From a finished game to a card

```
runPipeline ──► PipelineOutput { bundle, report, reference (the card), reuse }
runJob      ──► publishVersion(reason "created")        packages/server/src/publish.ts
                  draft copy (content-addressed) ► claim version n (conditional write) ►
                  games/<id>/v<n>/ ► record with the versioned URLs ► card stored
later job   ──► host.loadReferences() ► referenceCheck ► ReferencePack or null
```

- **One publish function.** `publishVersion(deps, { gameId, bundle, reason, create?, thumbUrl?, mature?, reference? })` makes the next published version of a game. Job completion, revisions, saved controls, re-balances, the old publish route and the old-drafts script all call it. Versions are unique when publishes race: the record's version is claimed with a conditional write (`Storage.putGameIf`), and only the claimant writes `games/<id>/v<n>/`.
- **The card is built by the pipeline** (`packages/pipeline/src/reference/card.ts`, `buildReferenceCard`) and stored by the server at publish (`Storage.putReference`; DynamoDB items `pk="refs"`, local `db/refs/`). A failed job leaves no game and no card.
- **Games published before cards existed** get one lazily: each job that loads the library writes cards for up to four such games from their bundles (`packages/server/src/references.ts`, through the `buildReference` export of `@gen/pipeline`). Their axes and keywords are inferred from the spec.
- **The CLI** keeps a library in a folder: `pnpm --filter @gen/pipeline gen "<prompt>" --refs <dir>` loads the cards in `<dir>` and adds the new game's card to it.

## What a card holds, and what it never holds

Types: `packages/spec/src/reference.ts`.

| Part | Contents |
|---|---|
| `what` | kind (regional or open), view, render, open-world family, the onboarding axes as option ids, keywords of the creator's request, a concept line assembled by code, the concept's embedding |
| `used` | per entity: role, vocabulary id (archetype, movement, weapon kind...), look tags, library asset id and hue; world slot choices; sprites generated for the game with the manifest entry needed to draw them; look ids and palettes |
| `made` | abilities, weapons, enemies (archetype and tiers), bosses (phases, patterns, tiers, balance multipliers, how the bot's fight went), regions (layout, biome, pacing beats, enemy mix, waves, district), objective types, systems, the open-world set-up (vehicles, recipe ladder shape, mission objective sequences) |
| `outcome` | verified or not, repair rounds, what the ladder cut, open warning codes, the playtest; later, how people fared (stream H's `telemetry/index.json`) |

**No story text,** with one narrow exception below. A card never holds a title, a name, a line of dialogue, quest text, the synopsis, the tone sentence, anything from the story bible, or an entity id (ids are derived from names). Entities appear by role, vocabulary id and position. Keywords lose proper nouns, protected names and every word of a name in the game; look tags lose the game's names. The type has no field for free text except look tags and the concept line. Sprite URLs are storage keys and are kept as they are; they are never printed into a prompt. Tests hold this on all four fixtures and end to end (`reference/card.test.ts`, `reference/e2e.test.ts`).

**The one exception: `taken`** (design review 1, ruling 21). `card.taken` holds the game's own proper names: the hero, the title, region then landmark names, named NPCs and bosses, quest titles (at most 16 per list, one line each). It exists only so later games can be told not to repeat them. It is never copied into a `ReferencePack` (`reference/names.test.ts` walks every string of packs built from cards with names), never shown to a model as something to use, and follows the mature rule. The leak tests exempt exactly the `taken` paths (`cardStrings(card)` leaves it out; `cardStrings(card, { withTaken: true })` includes it for the tests that check the exemption is the only one). Cards written before it existed have no `taken` and give no names.

## The reference check

`referenceCheck` (`packages/pipeline/src/reference/check.ts`) runs alongside the brief, as soon as the kind and axes of the new game are known.

1. Load the cards (`host.loadReferences`). No method, an error or an empty library ends here with no model call.
2. Hard rules: a card of another kind or view scores 0. **A card made with the 18+ confirmation scores 0 for a game made without it.**
3. Score: with an embedding on both sides `0.55 × cosine + 0.30 × axes + 0.15 × keywords`; otherwise (the embedding call failed, or old cards without one) `0.65 × axes + 0.35 × keywords`. The cosine is rescaled, because concept lines share a template. Every number is in `REFERENCE_TUNING` (`reference/similarity.ts`) with the measurements behind it.
4. Cards scoring at least `useAt` (0.62), at most three, become a `ReferencePack`; otherwise the result is null and the run is byte-identical to one without references (`elements/identity.test.ts`, `reference/stages.test.ts`).

Measured on the fixtures: close requests score 0.70 to 0.93 offline and 0.69 to 0.85 with embeddings; a neighbouring genre 0.31 and 0.56; everything else at most 0.26.

## Where a pack enters

- **Art, in code** (`packages/pipeline/src/assets/reference.ts`, three one-line calls in `resolve.ts`). For an entity with the same role and vocabulary id whose look tags overlap enough, the proven library asset becomes the pick when the offline pick is poor, or goes first in the shortlist when it is good. A sprite generated for a close game is reused instead of drawing a new one when the look tags nearly match (a stricter bar), which saves an image call. World slots prefer a proven choice among their own candidates. All existing guards still apply (species and sex of cast, one asset per named character).
- **Writing stages** (`reference/block.ts`). The skeleton, encounters and open-world stages get a "Proven in similar games" block in their retrieved context: enemy archetypes with tiers, enemy mixes per region, boss phase sets, region pacing, district set-ups, vehicle tiers, the recipe ladder's shape, mission objective sequences. Ids and tiers only: no look tags, no asset ids, no balance numbers. The block itself says the set-ups are optional, that the creator's request and choices win, and that every name, character, place, line and story beat must be new. The brief and the story bible get nothing.
- **Names already used** (`reference/names.ts`, ruling 21: storylines are always new). Before any brief is written, `prepareRun` loads the cards (one storage call, at most 3 s, else it goes on without) and keeps the names of near cards on `run.takenNames`. Near for names is wider than for reuse: any admissible card (same kind and view, the mature rule) scoring at least `NAMES_NEAR_AT` (0.35) offline, at most six cards, at most 40 names, hero and title of every card first. Avoiding a name costs nothing, so the bar takes neighbours too, which is where a model's own habits repeat a name. The brief (the run's, the plan's and the plan revision) and the open-world story bible get this block in their context, and only when the list is not empty:

  ```
  # Names already used
  Names already used by other published games. This game needs its own: do not use any of these for the hero, a character, a place, a quest or the title: <names>.
  Its story and characters must also be its own, not a retelling.
  ```

  No reasons and no game is named. When the brief still uses a taken name for the hero or the title, it is asked once more with the collision named in its user message, if at least 120 s are left on the deadline. On the finished spec, the hero, title, region names and quest titles are compared again (whole names, ignoring case); a remaining collision becomes a report note (`name also used by another published game: <name> (hero)`), never a rename in code, since names sit inside dialogue and quest text. `PIPELINE_REFERENCES=0` switches names off too; in the default art-only mode names are still avoided.
- **The creator is told** (`reference/reuse.ts`). `PipelineOutput.reuse` becomes `Job.reuse`; the progress screen and the play page show its lines under "Built on games like it", for example "Looked at 2 published games like this one." and "Reused 1 sprite made for an earlier game instead of drawing a new one."

## Why it is safe to leave on

- The user's prompt, sheet answers and notes are in the same prompts with their usual precedence wording; the block is labelled optional.
- Below the threshold nothing is used, and each art choice needs its own look-tag match on top of the game-level score, so a close game cannot force a wrong picture.
- Story stages never see a pack, and a pack cannot carry story text. The only names any stage sees from the library are the taken names, as names to avoid.

## One builder for stored context

Everything stored data adds to a prompt goes through `storedContext(run, stage)` (`packages/pipeline/src/context/stored.ts`, design review 1, ruling 12): the taken-names block (brief and story bible), the "Proven in similar games" block (skeleton, encounters, open-world parts) and any later source such as stream H's lessons. Sources register once (`registerStoredSource({ id, stages, priority, build })`); blocks are joined highest priority first (names 100, references 50, others 10) under one cap of 2,400 characters per request, and a block that does not fit is left out whole. With every block empty the result is "" and the request is byte-identical (`context/stored.test.ts`, `reference/stages.test.ts`, `elements/identity.test.ts`).
- A failure anywhere (cards do not load, the embedding call fails, a card cannot be built or stored) degrades to a run without references; it never fails a job or a publish.

## Limits and what is next

- All cards are read with one query per job. Fine for thousands of games; beyond that the listing should move behind an index, which the `loadReferences` seam allows without touching the pipeline.
- A removed game's card is deleted by the ops workflow, but a pack built from it earlier may already have put its sprite URLs into another game's bundle; removing a game deletes those files, so a reused sprite would then be missing in the other game (what the player then draws in its place has not been checked). Removing games is rare and manual; check the card's game id in other bundles before removing a game that is weeks old.
- Mission outcomes on a card are coarse (every surviving mission is "proven" when verification passed), and recipe stations are recorded only as "station".
- Ranking by how people fared is prepared (`outcome.people`) but not fed yet: stream H's play summaries arrive with a later deploy.
- The model's art shortlist shows a proven asset first but does not label it as proven.
