# The gallery as a reference library

Every finished game is published, and every published game leaves a **reference card**: a record of what the game is, which art it used, what it is made of and how verification went. When a new game is generated, the pipeline looks for published games that are close to it and, only if some are close enough, reuses art that worked and (when switched on) offers the writing stages set-ups that playtests proved. The creator's wishes always win, the story is always new, and when nothing is close nothing is used.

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
| `outcome` | verified or not, repair rounds, what the ladder cut, open warning codes, the playtest; the human check's verdict, difficulty and minutes (`human`, from `GameBundle.human`; no ids, no line); how people fared (`people`, filled at check time from the host's play data) |

**No story text,** with one narrow exception below. A card never holds a title, a name, a line of dialogue, quest text, the synopsis, the tone sentence, anything from the story bible, or an entity id (ids are derived from names). Entities appear by role, vocabulary id and position. Keywords lose proper nouns, protected names and every word of a name in the game; look tags lose the game's names. The type has no field for free text except look tags and the concept line. Sprite URLs are storage keys and are kept as they are; they are never printed into a prompt. Tests hold this on all four fixtures and end to end (`reference/card.test.ts`, `reference/e2e.test.ts`).

**The one exception: `taken`** (design review 1, ruling 21). `card.taken` holds the game's own proper names: the hero, the title, region then landmark names, named NPCs and bosses, quest titles (at most 16 per list, one line each). It exists only so later games can be told not to repeat them. It is never copied into a `ReferencePack` (`reference/names.test.ts` walks every string of packs built from cards with names), never shown to a model as something to use, and follows the mature rule. The leak tests exempt exactly the `taken` paths (`cardStrings(card)` leaves it out; `cardStrings(card, { withTaken: true })` includes it for the tests that check the exemption is the only one). Cards written before it existed have no `taken` and give no names.

## The reference check

`referenceCheck` (`packages/pipeline/src/reference/check.ts`) runs alongside the brief, as soon as the kind and axes of the new game are known.

**The switch** (`reference/mode.ts`, design review 1, ruling 20): `PIPELINE_REFERENCES` in the host's env.

| Value | What happens |
|---|---|
| `0` or `off` | No check: no card is loaded and no embedding is asked for. The game's own card is still built and returned, so the library keeps growing. |
| unset, `art` (the default) | Art reuse only. Asset resolution gets the whole pack; the stages get it without combinations (`packForMode`), so no prompt gets the "Proven in similar games" block and the reuse note never says set-ups were shown. |
| `all` | Art and the block. |

Art only is the default because the one measurement with real models so far was mixed (design review 1, item 20). Set-ups are switched on by default only once a measurement over the evals suite shows they do not make games worse.

1. Load the cards (`host.loadReferences`). No method, an error or an empty library ends here with no model call.
2. How people fared: the host's play data (`host.playData()`, design review 1, ruling 22) puts `outcome.people` on the cards it has trustworthy rows for (`reference/people.ts`). It only reorders cards that are already close. No method, null, an error or `PIPELINE_TELEMETRY=0` give the plain ranking; nothing is bundled with the code.
3. Hard rules: a card of another kind or view scores 0. **A card made with the 18+ confirmation scores 0 for a game made without it.**
4. Score: with an embedding on both sides `0.55 × cosine + 0.30 × axes + 0.15 × keywords`; otherwise (the embedding call failed, or old cards without one) `0.65 × axes + 0.35 × keywords`. The cosine is rescaled, because concept lines share a template. Every number is in `REFERENCE_TUNING` (`reference/similarity.ts`) with the measurements behind it.
5. Cards scoring at least `useAt` (0.62), at most three, become a `ReferencePack`; otherwise the result is null and the run is byte-identical to one without references (`elements/identity.test.ts`, `reference/stages.test.ts`).
6. **Set-ups only from games that passed the human check** (`reference/pack.ts`): enemies, bosses (with their balance multipliers and how the bot's fight went), regions and the open-world set-up come only from cards whose `outcome.human.verdict` is `"ok"` (`REFERENCE_SETUPS_VERDICT`). `"hard"` and `"trivial"` are the wrong difficulty and `"unproven"` proved nothing. A card with another verdict, or from a game verified before the human check, still lends art, world slots and sprites.

Measured on the fixtures: close requests score 0.70 to 0.93 offline and 0.69 to 0.85 with embeddings; a neighbouring genre 0.31 and 0.56; everything else at most 0.26.

**Same subject, not only the same kind of game.** The axes are the design sheet's answers, so two games with the same answers and nothing else in common (a robot in a clock tower, a knight on an ice mountain) would pass on the axes alone. A card is used only when it is also about the same subject: its keywords overlap the request's by at least 0.25, or both have an embedding and their plain cosine is at least 0.94 (`REFERENCE_TUNING.subject`). Measured on six platformer requests with identical axes: the pair about the same subject had keyword overlap 0.64 and cosine 0.975; the fourteen pairs about different subjects had overlap 0.00 to 0.19 and cosine 0.84 to 0.92. A card written for a game that had no stored request (keywords from look tags) does not pass this gate, so games published before cards existed lend nothing until a game about the same thing is made after them; their names are still avoided, which uses a lower bar.

## Where a pack enters

- **Art, in code** (`packages/pipeline/src/assets/reference.ts`, three one-line calls in `resolve.ts`). For an entity with the same role and vocabulary id whose look tags overlap enough, the proven library asset becomes the pick when the offline pick is poor, or goes first in the shortlist when it is good. A sprite generated for a close game is reused instead of drawing a new one when the look tags nearly match (a stricter bar), which saves an image call. Its bytes are copied: fetched from the source game's URL and stored in the new game with `host.putAsset`, so the slot and manifest entry carry the new game's URL and removing the source game does not break the copy. Only http(s) URLs are fetched (8 s timeout); a failed fetch, a reply that is not an image or one over 4 MB means the sprite is not reused and the slot gets a newly drawn one. World slots prefer a proven choice among their own candidates. All existing guards still apply (species and sex of cast, one asset per named character).
- **Writing stages** (`reference/block.ts`), only with `PIPELINE_REFERENCES=all`. The skeleton, encounters and open-world stages get a "Proven in similar games" block in their retrieved context: enemy archetypes with tiers, enemy mixes per region, boss phase sets, region pacing, district set-ups, vehicle tiers, the recipe ladder's shape, mission objective sequences. Ids and tiers only: no look tags, no asset ids, no balance numbers. The block itself says the set-ups are optional, that the creator's request and choices win, and that every name, character, place, line and story beat must be new. The brief and the story bible get nothing.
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
- Every job says what the reference check did. For a host that keeps a library, the run writes one note and keeps the same facts as a field (`ReferenceCheckSummary` in `packages/spec/src/reference.ts`, at `BuildRecord.references`): the mode, the cards read, the cards compared (same kind and view, the mature rule), the closest card with its score and the bar, and one of five states: `off`, `unread`, `empty`, `none_close`, `used`. A finished game that used a pack gets a second note with what it took (art, world slots, sprites, set-ups offered). A run that fails in verification carries the note and the field on its error, so a failed job's record has them too. Examples: `references: mode art; 8 cards read, 2 compared; closest <id> 0.60 (bar 0.62); nothing was close enough` and `references: mode art; 8 cards read, 2 compared; closest <id> 0.69 (bar 0.62); close enough: <id> 0.69; took art 4, world 9, sprites 1, set-ups 0`.
- The server adds what its own load found (`StoredBuildRecord.library`, from `references.ts` `LibraryLoad`): published games listed, cards stored, cards handed to the pipeline, cards written by this job for published games that had none, and published games still without a card; or `{ unread: <class name> }`. It also writes one line per job to the worker's log, finished or failed, so a log request can count it: `[gen/server] job <id> references (done): library published 8, stored 8, handed over 8, written 0, missing 0; check: mode art; 8 cards read, ...`.
- Where a card's subject comes from (`what.subject`). A card written by the job that made its game takes its keywords from the creator's request (`request`). A card built from a bundle alone (the lazy back-fill, a republish) takes them from what the game says it is about: the brief's fantasy line, the tagline, the synopsis and the twist, names removed (`text`); only a game whose text gives fewer than four words falls back to look tags (`look`), and such a card never passes the subject gate. A republish hands the builder the card it replaces: when that card's subject came from the request it is kept whole (a bundle no longer holds the request); a look-derived one is replaced. This is what lets a republished game be a reference. Cards stored before the field existed are brought up to date by the jobs that read the library, at most four a load (the back-fill's budget): the pipeline looks at each once against its game's bundle, labels a request-derived subject and rebuilds a look-derived one; the build record counts them (`library.upgraded`) and the log line says `brought up to date N`. No operator step is needed after a deploy.
- A library that is only slow (it did not answer within the six seconds the run waits) is its own state, `late`: on the record and in the log line, never told to the creator. The creator's sentence is kept for a real failure.
- To see before making a game which published game a prompt would be compared with and why it does or does not reach the bar: `pnpm --filter @gen/pipeline ref-probe --bundles DIR "prompt"` (`packages/pipeline/scripts/ref-probe.ts`). It builds a card per public bundle, runs intake and the real check, and prints the summary line and the parts of each score. It also prints every card against every other (no two published games should reach the bar against each other) and each card's keywords. `--requests FILE` (a JSON object of game id to the prompt that game was made from, kept outside the repo) builds the cards as their jobs wrote them.
- A library that cannot be read does not stop a game, and is not silent. When the host's load throws or does not answer in time, the check returns nothing and the run goes on, but the run writes it down: a note `references: the library of published games could not be read (<error class name or "no answer in time">)` in the report and the build record, and the job's reuse note says "The library of published games could not be read, so nothing from earlier games was used." with `library: "unreadable"` (`ReuseNote.library`). "Nothing was close enough" leaves no note at all, so the two can be told apart on the page and in the study's data. Only the error's class name is kept, never its message. This exists because of a live fault: until 2026-12-14 the worker's role could not query the table's index, every live job's load failed, and the server turned that into an empty list that only the worker's log mentioned. `packages/server/src/storage/iam.test.ts` now reads the stack template against the storage adapter, and `references-unread.test.ts` holds the visible result.
- Story stages never see a pack, and a pack cannot carry story text. The only names any stage sees from the library are the taken names, as names to avoid.

## One builder for stored context

Everything stored data adds to a prompt goes through `storedContext(run, stage)` (`packages/pipeline/src/context/stored.ts`, design review 1, ruling 12): the taken-names block (brief and story bible), the "Proven in similar games" block (skeleton, encounters, open-world parts) and any later source such as stream H's lessons. Sources register once (`registerStoredSource({ id, stages, priority, build })`); blocks are joined highest priority first (names 100, references 50, others 10) under one cap of 2,400 characters per request, and a block that does not fit is left out whole. With every block empty the result is "" and the request is byte-identical (`context/stored.test.ts`, `reference/stages.test.ts`, `elements/identity.test.ts`).
- A failure anywhere (cards do not load, the embedding call fails, a card cannot be built or stored) degrades to a run without references; it never fails a job or a publish.

## Limits and what is next

- **Set-ups in prompts are off by default and unmeasured.** The one on/off measurement (four games per arm, 2026-12-14) offered no set-ups, because no library card had a human verdict yet; it showed only that art reuse and avoided names did no large harm. `PIPELINE_REFERENCES=all` stays an opt-in until an `all` arm is measured against cards with verdict `ok` (the numbers are in `docs/feedback/streams/f-gallery.md`).

- All cards are read with one query per job. Fine for thousands of games; beyond that the listing should move behind an index, which the `loadReferences` seam allows without touching the pipeline.
- A removed game's card is deleted by the ops workflow. Games made after sprite copying hold their own copy of every reused sprite; games made before it (the gallery stream's first deploy) may still point at another game's sprite URL, so check the card's game id in other bundles before removing a game made before then.
- Mission outcomes on a card are coarse (every surviving mission is "proven" when verification passed), and recipe stations are recorded only as "station".
- Ranking by how people fared reads `host.playData()`; the server's implementation is stream H's (a copy of the export read at run time). Until it lands, no data is given and the ranking is the plain one.
- Set-ups need a card with a human verdict; until stream G's human check stores `GameBundle.human` on new games, packs carry art only even with `PIPELINE_REFERENCES=all`.
- The model's art shortlist shows a proven asset first but does not label it as proven.
