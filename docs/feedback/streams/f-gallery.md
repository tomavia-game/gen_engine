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

### The publish function (landed first; E, D and G call it)

`packages/server/src/publish.ts`, exported from `@gen/server`:

```ts
publishVersion(deps: { storage: Storage }, input: PublishInput): Promise<PublishResult>

interface PublishInput {
  gameId: string;
  bundle: GameBundle;            // finished: bot-verified, assets resolved; stored as given
  reason: "created" | "revised" | "controls" | "rebalanced" | "manual";
  create?: { jobId: string; editTokenHash: string };  // required only when the game has no record yet
  thumbUrl?: string;             // absent: the record keeps its picture
  mature?: { themes: MatureTheme[] };  // set when made with the 18+ confirmation; a game never loses the tag
  reference?: ReferenceCard;     // PipelineOutput.reference; absent: the stored card is kept, its version and balance refreshed
}
interface PublishResult { game: StoredGame; version: number; reference?: ReferenceCard }
```

What it does, in order: stores the bundle at its content-addressed draft key; claims version `n = current + 1` with a conditional write on the record (`Storage.putGameIf(game, expectedVersion)`; a lost claim re-reads and tries again, eight times, then throws `PublishError("contended")`); writes `games/<id>/v<n>/bundle.json` and `assets.json` (only the claimant of `n` gets here, so a version file is never written twice); moves the record's URLs to the versioned copy; stores the reference card. The record is playable at every instant (the claim points at the immutable draft copy). Title, tagline, synopsis, view, render and `open` are taken from the bundle each time; the creator's token hash, the job id, `createdAt` and `publishedAt` (the gallery order) are kept from the first version; `updatedAt` and a `history` of `{ version, at, reason }` (newest 20) are server-only fields on `StoredGame`. A game with no record and no `create` throws `PublishError("not_found")`. A card that cannot be stored is logged and does not fail the publish.

Callers: check the creator's edit token yourself before calling (the function does not see the request). Pass the whole new bundle; do not write `games/<id>/v<n>/` yourself. E passes `reference` from its revision's pipeline output when it has one; D and G pass none.

### Design

**Automatic gallery.** `runJob` calls `publishVersion(reason: "created")` when the pipeline returns, before the job is marked done; a pipeline that throws never reaches it, so a failed job makes no game, no listing and no card. `POST /api/games/:id/publish` stays for drafts made before this change and goes through the same function (`reason: "manual"`). Old drafts are not touched.

**Reference cards** (`packages/spec/src/reference.ts`). One card per published game (the newest version's), stored by the server at publish: `Storage.putReference / getReference / listReferences` (local: `db/refs/<gameId>.json`; AWS: items `pk="refs", sk=<gameId>` in the same table, read with one paginated Query, so no stack change). The pipeline builds the card (`PipelineOutput.reference`) because it holds everything the card needs (axes, the report, the ladder, the sprites it generated); the server sets the id, version, time and mature flag. The host seam gets two optional methods: `loadReferences()` and `saveReference(card)` (the CLI host and the back-fill script use the second).

No story text by construction: the card type has no field for a name or a line. It holds vocabulary ids, tiers, numbers, library asset ids, axis option ids, keywords of the creator's request (lowercase, proper nouns and protected names removed), look tags (the visual description art was matched with) and sprite URLs. Entities appear by role and archetype, never by id, because ids are derived from names. `concept` is assembled by code from axes and keywords. The `ReferencePack` that reaches prompts and asset resolution holds only ids, tiers, asset ids and look tags.

**Similarity.** `score = 0.55 * cosine(embedding) + 0.30 * axes + 0.15 * keywords` when both sides have an embedding (OpenAI `text-embedding-3-small`, 256 dimensions, one call per game, well under a cent); otherwise the offline score `0.65 * axes + 0.35 * keywords`. Axes: kind (regional or open) and view must match or the score is 0; family, genre, combat, structure and progression agree by weight. Thresholds live in one table in `packages/pipeline/src/reference/similarity.ts` (not in prompts): a card is used at `score >= 0.62`, at most three cards. Art choices are reused per entity only when the look tags also match (token overlap), so a close game never forces a wrong picture. A mature card is never used for a game made without the confirmation. Among equal scores, verified games with fewer repair rounds come first (later: how people fared, from stream H's files).

**Where references enter.** (1) Asset resolution, in code: a proven library choice for the same role and archetype with matching look tags is put first in the shortlist and marked as a good fit; a custom sprite from a close game with matching look tags is reused instead of generating one (saves an image call). Lives in a new `packages/pipeline/src/assets/reference.ts` with two small call sites in `resolve.ts`. (2) Writing stages: a "Proven in similar games" block (enemy mixes, boss phase sets, region pacing, the open-world set-up; ids and tiers only) added to the retrieved context of the encounters, skeleton and open-parts stages, only when the pack is non-empty. The block says the creator's wishes win and that names and story must be new. With no pack no prompt changes by a byte (`identity.test.ts`). (3) `PipelineOutput.reuse` (a `ReuseNote`: plain lines and counts) is stored as `Job.reuse` and shown on the progress screen and the play page.

**Contract touches** (all additive): new `packages/spec/src/reference.ts`; `PipelineHost.loadReferences?`, `saveReference?`; `PipelineOutput.reference?`, `reuse?`; `Job.reuse?`; `Storage.putGameIf`, `putReference`, `getReference`, `listReferences`; `StoredGame.updatedAt?`, `history?`.

**Order and workers.** M1 (lead): publish function, automatic publishing, storage, tests. Then four workers in parallel: W1 the web flow (play page, gallery copy, reuse lines, the fixture flow in a headless browser) and `docs/OPERATIONS.md`; W2 the card builder, keywords, the embedding call, the fake pipeline's card, the CLI host and the back-fill script; W3 similarity, retrieval and the pack with the rule tests (dissimilar, mature, no story text); W4 the entry points (asset resolution, the prompt block, the reuse note) and the identity check. The lead integrates, runs the real-model pair and writes `docs/REFERENCES.md`.

### Decisions

- A revision moves the game's URLs but not its place in the gallery (`publishedAt` is the first publish). Reason: revising should not be a way to jump the queue.
- The versioned copy is written from the bundle bytes, not copied from the draft key, so a publish needs no earlier draft.
- The card index is a DynamoDB partition, not a file on S3: no read-modify-write of a shared file, and no infrastructure change. One Query reads all cards; at about 8 KB a card this is fine for thousands of games, and the listing can move behind a vector index later without changing the seam.
- The pipeline builds the card and the server stores it, so a failed job leaves no card and the server never imports pipeline code outside its one seam.

### Log

- 2026-12-14: M1 landed: `publishVersion`, automatic publishing, conditional game writes and card storage in both adapters, 52 server tests (versions under six racing publishes, a failed job makes no game, an old draft stays private until published).

### Spend

| When | What | USD |
|---|---|---|
| | running total | 0.00 |
