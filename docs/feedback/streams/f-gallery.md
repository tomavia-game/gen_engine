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

### Evidence (rows of docs/feedback/ACCEPTANCE.md)

| Row | What was run | Result | Where |
|---|---|---|---|
| 5.1 | Handler tests on local storage and on DynamoDB/S3 fakes; the web flow with the fixture pipeline in a headless browser (`apps/web/scripts/auto-gallery-check.mjs`) | A finished job's game is `published: true, version 1` and listed with no publish step; a failed job leaves no game, listing or card; six racing publishes get versions 2 to 7, each with its own bundle. Browser: the ready line says the game is in the gallery, the play page has no Publish button, `/gallery` lists the game. Not yet shown on the live site (needs the deploy). | `packages/server/src/api.test.ts`, `publish.test.ts`, `storage/aws.test.ts`, `backfill.test.ts` |
| 5.2 | Card and pack tests on the four fixtures; end-to-end runs with the fake model layer; a real-model pair on the OpenAI stand-ins with a local library (`gen.ts --refs`) | Every published game gets a card (new ones at publish, older ones lazily). Real pair: game A "a side-scrolling platformer where a small robot climbs a clock tower..." left a card; game B (same idea, other words) scored 0.93 against it and its job says: "Looked at 1 published game like this one. Used art that already worked there for 1 character or object. Used the same ground and scenery art for 42 parts of the world. Showed the designer set-ups that playtests had proven there. The story, names and dialogue are new." 14 set-ups were offered; B's first three enemies have A's archetypes and tiers (walker 1/1/1, flyer 1/2/1, charger 3/4/2), and B kept four enemies where A had six. | `packages/pipeline/src/reference/*.test.ts`; `docs/feedback/evidence/f-gallery/` (summaries, B's reuse note, A's card) |
| 5.3 | `reference/e2e.test.ts`, "the request wins over a reference that contradicts it" | With a close card whose set-ups are the opposite of the request (all brutes at tier 5, another boss, sprites described as something else), the designer is shown the block with "The creator's request and choices always win over them", the shipped game's enemies, bosses, regions, quests, dialogue and text equal those of a run with no library, and no sprite is reused. | `packages/pipeline/src/reference/e2e.test.ts` |
| 5.4 | Type and fixture tests; the end-to-end test; the real pair with a control run | The card type has no field for a name or a line; on all four fixtures no name, id or text line of the game is in any card string; the prompt block holds ids and tiers only (a planted name in look tags is never printed). Real pair: titles, synopses, quests and dialogue differ; A and B share the hero name "Nib" and the place name "Weight Shaft". A's card holds neither (checked by search), and a control run of B's prompt with no library also named its hero "Nib" (and reused "Ada" and "Winder Row" from B): the same model given nearly the same request picks the same names by itself. | `reference/card.test.ts`, `block.test.ts`, `e2e.test.ts`; `evidence/f-gallery/pair-*-summary.txt` |
| 5.5 | `similarity.test.ts`, `e2e.test.ts`; the real pair's third game | A side platformer against a library of an open-world city and a top-view dungeon: no pack. Real: game C "a cozy top-down farming village adventure..." against a library holding A and B: no reuse note, no reference line in its log, nothing reused. | same |
| 7.4 | `reference/people.test.ts` on a non-empty index | With play data, an equally close game people finished ranks above one they left; low-confidence rows, unknown games, the empty file and an unreadable file change nothing; play data never lifts a game over the threshold. | `packages/pipeline/src/reference/people.ts`, `people.test.ts` |

### Log

- 2026-12-14: M1 landed: `publishVersion`, automatic publishing, conditional game writes and card storage in both adapters, 52 server tests (versions under six racing publishes, a failed job makes no game, an old draft stays private until published).

- 2026-12-14: old drafts: `publishDrafts` and `scripts/publish-drafts.ts` (dry run by default) and the `publishDrafts` key of `infra/ops-request.json`; tested on local storage, not run against the live stack. Whether old drafts should be published is left to the owner.
- 2026-12-14: workers W1 (web flow), W2 (cards, similarity, pack) and W3 (asset reuse, prompt block, reuse note) merged; the lead wired the check into `run.ts`, added lazy cards for already published games, ranking by play data, and `docs/REFERENCES.md`.
- 2026-12-14: the publish route returns an already published game unchanged; the ops workflow deletes a removed game's card; `publishVersion` keeps unknown record fields (E's revision count survives D's and G's publishes).

### Design review 1 and study round A (what was done for each item)

| Item | Result | Proof |
|---|---|---|
| Ruling 5, two writers | `publishVersion` takes `expectedVersion`; a writer whose bundle derives from a version the game has left gets `PublishError("stale")` and nothing is written. D, E and G pass it. | `packages/server/src/publish.test.ts`: "refuses a writer whose bundle derives from a version the game has left", "when both writers race, exactly one wins" |
| Ruling 10, old drafts | Decided only inside `publishVersion`: an unpublished record is replaced in place for every reason except `manual` and `backfill`. D and E were told to delete their own branches. | `publish.test.ts`: "an old private draft stays private for every reason but a publish" |
| Ruling 11, content epochs | `GameRecord.contentVersion` (the newest version not made by a controls save); H groups play data with it and with `StoredGame.history`. | `publish.test.ts`: "records the writer once and the content version" |
| Ruling 12, one notes list | `apps/web/lib/notes.ts` (`NOTE_SOURCES`) feeds the progress screen and the creator's note; one entry per stream. The playtest and visuals groups wait for G's and B's job fields. | `apps/web/lib/notes.test.ts`; seen in a browser with the mock for changes and reuse |
| Ruling 12, one prompt builder | `packages/pipeline/src/context/stored.ts`, `storedContext(run, stage)`: every block from stored data (taken names, references; H registers lessons in one line), one cap of 2,400 characters per stage, whole blocks dropped by priority, "" when empty. | `context/stored.test.ts`; identity test unchanged |
| Ruling 18, republish | `republishGames`, `scripts/republish.ts` (dry run by default), `republish` key in `infra/ops-request.json`, through `PipelineImpl.reverify`. G writes `reverify`; until it is integrated the real pipeline has none and the script says so. Never run in Actions. | `packages/server/src/republish.test.ts` (fixture pipeline) |
| Ruling 20, reuse measured before it ships on | `PIPELINE_REFERENCES`: `0` off, `art` art only (the default), `all` art plus the proven set-ups in prompts. Set-ups (and balance) come only from cards whose human verdict is `ok`. A reused sprite's bytes are copied into the new game. The on/off measurement over the evals suite is A's to run (two regional prompts, `all` against `0`), charged to this stream up to $5; until its numbers are in, the default stays art only. | `reference/mode.test.ts`, `pack.test.ts`, `assets/reference.test.ts`, `e2e.test.ts` |
| Ruling 21, new names | Cards record the names a game took (`taken`), used only as an avoid list for the brief and the story bible, wider than reuse (score at least 0.35), mature rule applied; a remaining collision is asked again once and then noted. Real re-run: with game A's card in the library, the similar prompt gave "Cuckoo Kickback" with hero Plick, boss Drowsibeak and places Thimble Ward, Bucket Rise, Number Parade, Cuckoo Porch: no name shared with A (which had Nib, Jamwheel, Tick Street, Weight Shaft, Dial Row, Noon Crown), and no collision note. | `reference/names.test.ts`, `stages.test.ts`; `evidence/f-gallery/pair-b2-summary.txt` |
| Ruling 22, play data through the host | `people.ts` reads `host.playData()` (H's seam), no build-time import; `PIPELINE_TELEMETRY=0` skips it. | `reference/people.test.ts` |
| Ruling 23, the writer | `GameRecord.model` set at creation from the job; A shows it. | `publish.test.ts` |
| Study finding 3, failed jobs | `Job.failure` (stage, kind, issue codes, status, a known class name, seconds); the page shows one plain sentence per kind. No message, prompt or reply is copied. | `packages/server/src/jobs/failure.test.ts`, `apps/web/lib/failure.test.ts` |
| Study finding 9, what was cut | K and D have the shape for plain `Job.changes` entries; the list shows them first. | messages to K and D, 2026-12-14 |
| Browser flow for the lead's combined run | `apps/web/scripts/auto-gallery-check.mjs` now also makes a second game and checks its creator is told what it built on. 17 steps pass on a fresh dev server. A stale `.next/dev` left by a killed dev server makes the home page reload in a loop; delete it before starting. | run of 2026-12-14 on port 3130 |

### Code reviews 1 and 2, and study issues (what was done for each item)

| Item | Result | Proof |
|---|---|---|
| Review 1, major 3: record writes | Every write of a game record is conditional on a write counter (`StoredGame.rev`, set by the adapters); `getGame` is a consistent read; `updateGame` (`packages/server/src/games.ts`) is the shared read-change-write loop. A writer holding an older copy at the same version loses. | `publish.test.ts`, "one conditional write path for the game record" |
| Review 1, major 5: revision failures | A revision job that throws records `Job.failure`; endings the pipeline chose carry none. | `revise.test.ts`, the per-outcome test |
| Review 1, major 6: ops workflow | AWS keys only on the three steps that call AWS; install without them and with package scripts off; only what changed in the request since the previous commit is acted on (`infra/ops-plan.mjs`); publishing every old draft needs the dry run's count; `--only` before the limit. Never run in Actions in this form. | `ops-plan.test.ts`, `backfill.test.ts` |
| Lead: the create form | Begin cannot be pressed before the page's script has loaded and keeps its look; text typed before it is kept. | browser flow, five steps with scripts held back (22 of 22 pass) |
| Lead: check of live games | `republish` without apply writes nothing and reports per game: passes, passes with new numbers, fails (with codes when the pipeline gives them), skipped, with seconds; `"all"` checks every published game and can never publish. Not yet run against the real verification (G's `reverify` is not integrated at the time of writing), so its duration is unknown. | `republish.test.ts` |
| Review 2, item 2: same subject | A card is used only with keyword overlap of at least 0.25 or plain cosine of at least 0.94. Measured: same subject 0.64 and 0.975; different subjects with identical axes 0.00 to 0.19 and 0.837 to 0.915. Cards back-filled for older games do not pass, so the two live games lend nothing until a game about the same thing is made. | `reference/subject.test.ts` |
| Review 2, item 3: the creator's colour | A slot whose look names a colour, element, size or material is not matched to art whose look lacks or contradicts it; hue is carried only when the looks agree on colour. | `assets/reference.test.ts` (the red and blue dragon pair), `reference/attributes.test.ts` |
| Review 2, items 4 and 10: the creator's names | A taken name the creator wrote (prompt, note, text answers, plan changes) is never avoided; a taken name over four words or thirty characters, or with other than letters, digits, spaces, apostrophes and hyphens, is dropped when stored and when read; the block is cut to 900 characters. | `reference/names.test.ts` |
| Review 2, item 8: mixes | The encounters block read a pack-wide index into a per-card list; fixed. | `reference/subject.test.ts`, three cards |
| Review 2, item 12 | A reused sprite's id is a hash of its bytes, not the source game's id; two- and three-letter names are stripped from look tags. | `assets/reference.test.ts`, `card.test.ts` |
| Review 2, item 11: removed games | A card whose game is gone or unpublished is left out of every load; a back-filled card is written only after re-checking the game at the moment of writing. | `packages/server/src/references-removed.test.ts` |
| Review 2, items 6, 9, 5 | Cards are loaded once per job and the check gives up on a library that does not answer in 6 s; a publish that fails after the version is claimed no longer fails the job (the game stays playable from its stored copy); a republish rebuilds the card from the new bundle and keeps the stored request. Not done from item 6: a marker for cards that cannot be built. | same file; `reference/check.test.ts` |
| Study #112, #113, #48, #47 | The fill stage is closed before verification; the plan phase shows a running stage with a note; the changes list names opened locks, lost parts of places, cut cast, eased fights and renames; every job leaves a build record (a table item `build#<jobId>`, 30 days, operator-only). | `run.test.ts`, `review.test.ts`, `stages/changes.test.ts`, `jobs/record.test.ts`; entries in `docs/study/ROOT-CAUSES.md` |

### The on/off measurement of reuse (ruling 20), run by stream A on 2026-12-14

Set-up: the OpenAI line-up, one side and one top prompt of the games suite, images off, a library of two cards made from the same two prompts (similarity 0.94 to 0.98), two repetitions per arm, four games per arm. Files: `docs/feedback/streams/a-refs-measurement/` on the evals branch.

| | `PIPELINE_REFERENCES=0` | `all` |
|---|---|---|
| shipped | 3 of 4 (one boss-stage softlock no ladder step fixed) | 4 of 4 |
| errors in what the model wrote | 3.0 | 1.5 |
| errors shipped | 0 | 0 |
| warnings shipped | 19.3 | 10.3 |
| cuts | 8.25 | 5.5 |
| seconds | 154.7 | 134.5 |
| dollars | 0.606 | 0.577 |

What this shows and what it does not. The "Proven in similar games" set-ups were never offered in the `all` arm: neither library card carried a human verdict, because the build measured produced no human report in the bundle, and set-ups come only from cards with verdict `ok`. So the `all` arm differed from `0` only by world art reuse (0, 56, 36 and 57 slots in the four games, and one character once) and the names-already-used block. With four games per arm only differences of about 8 cuts, 7 to 10 warnings, 45 s or $0.06 could show, and every difference above is inside that. Reading: art reuse and avoided names did no large harm; set-ups in prompts are still unmeasured.

Decision: the default stays `PIPELINE_REFERENCES=art`. `all` may be considered only after an `all` arm runs against a library whose cards have a human verdict of `ok` (A's command for it is in its README, about $2.30); this stream's share cannot pay for that run any more (see Spend).

### The gallery with many games (asked by the lead before round B)

One headless pass on the merged tree with the fixture pipeline, 52 games made through the API in a minute (regional side and top, open worlds, mature games) and one failed job.

- Found: the gallery page showed the newest 48 games and the API refused a limit over 50, so with every finished game published the older ones could no longer be reached from the gallery at all. Fixed: `GET /api/games?limit=n&before=t` returns `next` while older games exist (`Storage.listPublishedGames(limit, before)`; the AWS adapter also follows query pages now, which the reference library's check of live games needs past 1 MB), and the gallery shows 24 games a page with "Older games" and "Newest games" links. Checked in the browser: 24, 24 and 4 cards over three pages, 52 games reached, none twice.
- Order is newest first by first publish, so a revision does not move a game. Cards show the view, the Mature tag (9 of 52 here), the difficulty label (all 52) and the writer's tag only for a non-default model. No broken images.
- A failed job leaves no game, no listing and no card. Its job record still carries the `gameId` it was given at the start, which points at nothing; the page does not link to it.
- Two games first published in the same millisecond at a page boundary could put one of them on neither page (the cursor is a time). It stays reachable by its link.

### What is proven, what is weak, what was not done

Proven: the table above. Weak or open:

- **Not on the live site yet.** Everything was run locally; row 5.1's live check and the first lazy cards for the two live games happen after the deploy. The `publishDrafts` workflow steps have never run in Actions.
- **Claude was not used for the pair.** The real-model pair ran on the OpenAI stand-ins (the default local routing). A smoke-workflow run on Claude with a library would need the smoke script to keep one; `smoke.ts` has no `--refs` yet.
- **Same names from the same model (fixed by ruling 21, see above; the text below is the first measurement).** Two close requests can get the same hero name with or without a library (see 5.4). Design review 1 (ruling 21) answered it: cards now record the names a game took (`taken`, kept only to be avoided), the brief and story bible of a game near a published one are told not to use them, the brief is asked again once when its hero or title is taken, and a name the finished game still shares is a report note. **Expected when the pair is re-run** (the lead re-runs it; no paid calls were made for this change): B, made with A's card in the library, no longer names its hero "Nib" or a place "Weight Shaft", and its report has no `name also used by another published game` note; the control run with no library may still say "Nib", since no names are given to it.
- **Reuse was modest in the real pair**: one entity's art and no sprite (the library already had good matches, so A generated no sprites to reuse). Sprite reuse is proven only with the fake model layer, where the library is empty.
- **The model's art shortlist** shows a proven asset first without labelling it; vehicle and pedestrian slots do not get proven-art matching.
- **`bundle.human`** (stream G's per-difficulty proof) is not read into cards yet.

### Spend

| When | What | USD |
|---|---|---|
| 2026-12-14 | Real-model pair on the OpenAI stand-ins: game A $0.63, game B $0.72, game C $0.60, control run of B without a library $0.50 | 2.45 |
| 2026-12-14 | About 15 embedding calls (worker's measurements and the pair) | under 0.01 |
| 2026-12-14 | Re-run of game B with taken names (ruling 21) | 0.53 |
| 2026-12-14 | Stream A's on/off measurement of reuse, charged here as agreed (library $1.11, off $2.42, all $2.31) | 5.84 |
| | running total (about 30 embedding calls on top, under a cent) | 8.83 |

### The live library was unreadable until 2026-12-14 (found by the lead)

What happened: the worker's role allowed `dynamodb:Query` on the table but not on its index `gsi1`. `loadReferenceCards` lists the published games through that index, so on the live stack every job's load threw `AccessDeniedException`; `jobs/host.ts` caught it and returned an empty list. Every live job from the Milestone 1 deploy until the lead's fix (`dedb2165`) ran with no reference cards and no taken names, and only the worker's log said so. Local storage has no roles, so no test or browser flow could see it.

What this makes false: nothing proven locally (tests, the local real-model pairs, the on and off measurement) changes. What it removes is any claim that references worked on the live site: no live job had used a reference card before the fix. The automatic gallery and the automatic publish are not affected (they do not use the index from the worker), and each live game still got its own card written.

Audit of the worker's role against every storage call a job makes for this stream (asked by the lead): table actions used are GetItem (job, game with a consistent read, card, counter, build record), PutItem (job, conditional game writes, card, build record, shots), UpdateItem (counters, including `refskip:*`), Query (cards under `refs`, shots, play data, and the index for published games) and DeleteItem; all five are granted on the table and now on the index. Objects: `PutObject` and `GetObject` under `games/*` cover the draft, the version files, the copy from draft to version (a copy needs read on the source and write on the target, both under `games/*`) and reused sprites (their bytes are fetched over the public address and written under the new game). No `Scan` runs in a job (only the operator's publish-drafts script, with the deploy role). Nothing else is missing.

Decision: a failed load must be visible, not an empty list. The host now logs and throws; the pipeline already went on without references when the host threw. The run records why (`run.libraryUnread`: the error's class name, or "no answer in time"), adds a note that reaches the report and the build record, and returns a reuse note with `library: "unreadable"` and one plain line, which the job carries and the creator's page already shows. Reason for the class name only: the error's message names a role and an account. `ReuseNote.library` is an additive field in `@gen/spec`. Tests: `packages/server/src/references-unread.test.ts` (a whole job through the API with the fault injected, and the quiet case), `reference/check.test.ts` (thrown, unnamed, late, empty), `reference/e2e.test.ts` (the real pipeline under fake models).

### The record always says what the reference check did (asked by the lead after the fault)

After the fix a live job's record still could not tell "read, nothing close" from "never read": no `reuse`, no note, and the pipeline's own log lines do not reach the worker's log. Decisions:

- One summary per job (`ReferenceCheckSummary`, additive in `@gen/spec`: `BuildRecord.references`), written as one note line and kept as a field; five states (`off`, `unread`, `empty`, `none_close`, `used`). The old note `references: <id> <score>` is replaced by this line. Reason for both a line and a field: the line is what a person reads in a record or a report, the field is what a script counts.
- The server records its own load beside it (`StoredBuildRecord.library`: published, stored, handed over, written this job, missing) and logs one line per job, finished or failed. Reason: the cards written lazily for older games could not be seen by anyone without AWS access; now each job's record counts them.
- A probe (`ref-probe`) answers "which prompt reaches which published game today" without making a game.

What the probe found on the eight published games (2026-12-14, cards built locally from the public bundles, ids only): two honest paraphrases of published games (one regional side-view, one city open world) each scored exactly 0.60 against their game, the cap of the subject gate, with keyword overlap 0.21 and 0.00 and raw cosine 0.904 and 0.905 (the gate needs 0.25 or 0.94). The cause is the card, not the prompt: a card built from a bundle alone has look-tag keywords. Given a request for the same game, the same paraphrase scored 0.69 (keyword overlap 0.32) and a pack was built (art 21, world 23, sprites 1). So: the six round B games, whose cards were written by their jobs with the request, can be references; the two republished older games (cards rebuilt from the bundle) cannot, as `similarity.ts` already says of games without a stored request. Not changed here: lowering the gate would bring back the fault it was added for (same sheet answers, different subject); what would make older games usable is keeping the request on the game record so a rebuilt card has it, which is a contract change for the lead to rule on.

Spend for the probe runs: about $0.02 (five intake calls on the small model and embeddings). Running total: $8.85 of $10.

### After the review of Milestone 2 and the lead's rulings (2026-12-14, evening)

Review findings fixed, each with a test: a republish check records its verdict only while the game is still at the version checked (G1, `republish.test.ts`); an unread library has its own heading on the creator's page, with no lead (G2, `apps/web/lib/notes.test.ts`); a library that did not answer in time is the state `late`, kept in the record and the log and not told to the creator (G3, `reference/check.test.ts`); only a missing bundle or a build error marks a game's card as unbuildable, a failed storage call does not, and a publish clears the mark (G4, `references-removed.test.ts`).

Ruling 1 (a republished game must be able to be a reference, no contract change first). Done as ruled: a rebuilt card keeps the subject of the card it replaces when that came from the request; otherwise the subject comes from the game's own fantasy line, tagline and synopsis, and the card says which (`what.subject`: `request`, `text`, `look`; an optional field of the card, additive). Decision on names: keywords still never hold a word of any name in the game (the no-story-text rule), so the builder reads up to four times as many words from the text as it keeps and removes names after. Measured with `ref-probe` on the eight published bundles, cards built from the bundles alone (ids only):

| What was asked | Closest card | Score | Keyword overlap | Result |
|---|---|---|---|---|
| a paraphrase of `pkui4nxjqzkerj8t` | `pkui4nxjqzkerj8t` | 0.83 (was 0.60) | 0.39 (was 0.21) | close enough; pack: art 21, world 23, sprites 1 |
| a paraphrase of `py2vam2ki6zbnduu` | `py2vam2ki6zbnduu` | 0.84 (was 0.60) | 0.30 (was 0.00) | close enough; pack: art 40, world 80, sprites 1 |
| a prompt about another subject | `ecdsffnywgtx937j` | 0.09 | 0.00 | nothing close |
| each of the eight cards against the other seven (56 pairs) | | 0.60 at most | under 0.25 | no pair reaches the bar |

The pairs that reach the cap of 0.60 are the three city open worlds against each other and the two side-view games against each other: same sheet answers, different subject, held under the bar by the subject gate as intended. So the optional field on the game record is not needed.

Ruling 2 (old drafts). Known gap, left as it is for Milestone 2: the creator of a draft made before automatic publishing can list it from the play page (`POST /api/games/:id/publish`, reason `manual`), and no check runs first; the stored bundle is published as it was proved on the engine that made it. Reason for leaving it: the republish check takes up to 25 seconds for an open world and the API function has 30 seconds and a third of the worker's memory, so it would have to be a worker job with its own page state. No old draft exists on the live site today.

Spend: about $0.05 more for probe runs (intake calls and embeddings). Running total: $8.90 of $10.

### After the review of the tip `ced1d6de` (2026-12-14, late)

- R1: a revised card keeps the old card's subject label with its keywords, and no label when the old card had none (`revisedCard`); tests in `revise.test.ts` through the real card builder, including the republish that follows.
- R2 and R3: the upkeep of older cards (`upgradeCards`) starts after the cards are handed to the run and is not waited for by it; attempts count toward the budget, not successes; the draft is the fallback bundle; a card that cannot be upgraded is marked for a week. A flaw my own test found on the way: marked cards sat at the head of the list and used up the budget, so the rest were never reached; a marked card now costs one small read and no attempt. The job waits for the upkeep, at most twenty seconds, before it writes its build record. Decision: the back-fill of missing cards stays on the waited path as before (its new cards are for this job to use); only the upgrade moved.
- R4: `Storage.putReferenceIf` (additive on the storage seam): a card is rewritten only over the card exactly as it was read. On DynamoDB the stored JSON string is the condition, which needs no new attribute on old items.
- R6: the unbuildable mark is keyed by game and version, so a new version starts unmarked and nothing clears marks; `clearUnbuildable` is gone.
- A card labelled `look` never passes the subject gate (`similarity.ts`), with a test.
- The guess that tells a request-derived unlabelled card from a look-derived one (`lookDerived` in `card.ts`: at least 80% of its keywords are the bundle's look-tag keywords) runs only on cards without a label. The lead went through the eight live cards and it comes out right for each; after the first pass every card has a label and the guess runs on nothing new.
- A limit of the roles test, written in the test: it finds each action's name in the role's text, not in its statement, and does not check resources against keys.
- Decision after stream I's report (a chef led the shortlist for a librarian hero whose own pick was good, and the small model took it): when a slot already has a good pick, the proven asset no longer leads its shortlist; it is offered right behind the pick (`assets/reference.ts` `preferArt`). Reason: the owner's rule is that the creator's request comes first and no reuse is better than a bad result; a good pick was matched to this game's own look, and the reviewing model tends to take the first entry. A proven asset still takes a slot whose pick is poor, of the wrong kind or missing. This lowers art reuse where the library already had a good answer, which is the case where reuse adds least.
- After the second reader (`docs/feedback/reviews/m2-gallery-tip2.md`): the card write's condition names its attribute through an alias; the job waits for the load itself as well as the upkeep before its record is written (one limit for both); the proven asset goes behind the candidate the slot actually took, wherever it sits in the shortlist.
- Known limit, not changed: the upkeep looks at 40 unlabelled cards a load. With 40 or more marked cards at the head of the list, the unlabelled cards behind them wait until the marks expire (a week). It needs 40 published games whose cards can be neither labelled nor rebuilt, which is not a state the library can reach from today's eight; if it ever does, the answer is to label a card "unknown" instead of marking it.
- What `took art` counts (asked by the lead for the proof job): `ReferenceUse.counts` counts a slot only when the asset the finished game shows in it is the proven one (`resolved.slots[key].asset === proven asset`). A proven asset that only sat in a shortlist and was not taken is not counted. One case to read with care: when the slot's own good pick was already the same library asset as the proven one, it is counted, because the game does show art that worked in the close game, though the reference did not change the outcome. So `took art` is "slots showing art a close game proved", not "slots the reference changed"; the `ref:` slots in the bundle are the sprites, which are counted apart.
- With stream K's change in `reverify` (a stored game is brought forward by the newer checks' code repairs, and when its playtest then fails it is played as stored with those findings carried as known conditions), a game that verifies only that way comes back as a pass. Decision: the republish list says so in its headline (`…, with known conditions`), keeps the two condition notes first and never cuts them, and the summary counts such passes; before, the conditions were only indented log lines after up to twelve boss lines and could be cut off. The verdict a `--mark` run records is still a pass: a stored game is not refused for a condition it already had.

