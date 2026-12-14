# Reference cards and the reference check

What a published game is made of, kept so later games can learn from it, and the check that
finds close games during generation (design: `docs/feedback/streams/f-gallery.md`; types:
`packages/spec/src/reference.ts`). Pure code: no model calls except one optional embeddings call.

| File | What |
|---|---|
| `keywords.ts` | `keywordsOf(prompt)`: lowercase content words, names and protected names removed; `conceptLine(...)`: the line the embedding is made from, assembled from axis ids and keywords |
| `axes.ts` | `axesRecord(run.axes)` (string axes; the mood becomes `tone`, the free-text tone never enters) and `inferAxes(spec)` for games made before cards |
| `card.ts` | `buildReferenceCard({ bundle, report, axes, prompt, mature, repair })`, `cardStrings(card)` (without `taken`; `{ withTaken: true }` for the tests), `takenOf(spec)` |
| `names.ts` | Names already used (ruling 21): `takenNames(cards, query)`, `loadTakenNames(...)` (in `prepareRun`), `takenNamesBlock(names)` (cut to `NAMES_BLOCK_MAX`), `briefCollisions`, `collisionNotes`; `withoutCreatorNames` (a name the creator wrote in the prompt, note, a free-text answer or a plan change is never avoided) and `admissibleTakenName` (letters, digits, spaces, apostrophes, hyphens; at most four words and thirty characters; applied when cards are built and read) |
| `names.ts` | Names already used (ruling 21): `takenNames(cards, query)`, `loadTakenNames(...)` (in `prepareRun`), `takenNamesBlock(names)`, `briefCollisions`, `collisionNotes` |
| `attributes.ts` | `attributesOf(look)`, `attributesAgree(need, candidate)`, `coloursAgree(a, b)`: colour, element, size and material named in a look; reused art (assets/reference.ts) must name every value the slot's look names, and a proven pick's hue is kept only when the colours agree |
| `embed.ts` | `embedText`, `withEmbedding`: `text-embedding-3-small`, 256 dimensions; undefined on any failure |
| `similarity.ts` | `REFERENCE_TUNING` (every number), `similarity`, `closest`, `lookMatch` |
| `query.ts`, `pack.ts` | `queryOf(...)`, `buildPack(query, cards)` (null below the threshold) |
| `check.ts` | `referenceCheck({ host, axes, open, prompt, mature })`: load, pre-filter, rank by play data, embed only when it can matter, pack |
| `mode.ts` | `referenceMode(env)` (`PIPELINE_REFERENCES`: `off`, `art` by default, `all`) and `packForMode(pack, mode)`, the pack the stages see |
| `people.ts` | `playIndex(host)` (the index from `host.playData`, none under `PIPELINE_TELEMETRY=0`) and `withPeople(cards, index)` |
| `testkit.ts` | Fixture bundles, reports, requests and cards for tests |

Rules the tests hold:

- **No story text** (except `taken`, the game's own names, kept only so later games avoid them and never copied into a pack). A card never holds a title, name, line, quest text, story bible content or
  entity id. Entities appear by role, vocabulary id and position; look tags lose any proper name
  of the game and every capitalised word; keywords lose every word of any name in the spec.
  Generated sprites get a positional id (`ref:<n>`, `ref:<gameId>:<n>` in a pack) and their look
  as name and description. Sprite URLs are storage keys and are kept as they are. A sprite reused
  in a new game is copied and named by its bytes (`ref:<12 hex of sha256>`), so the new game's
  public bundle never names the game it came from.
- **Reused art keeps what was asked for.** A slot whose look names a colour, element, size or
  material only takes proven art or a sprite whose look names the same (`attributes.ts`).
- **Close enough or nothing.** Different kind or view scores 0; below `useAt` nothing is used.
- **The mature rule.** A card made with the 18+ confirmation scores 0 for a request without it.
- **Set-ups only from games that passed the human check.** A card records the human profile's
  verdict, difficulty and minutes (`outcome.human`, nothing else from the report). Only a card
  whose verdict is `"ok"` lends enemies, bosses (with their balance and bot fight), regions and the
  open-world set-up to a pack; any other card lends art, world slots and sprites only.
- **The switch.** `PIPELINE_REFERENCES=0` (or `off`) makes no check: no card is loaded and no
  embedding is asked for; the game's own card is still built. Unset or `art`: the pack the stages
  see has no combinations, so no prompt gets the "Proven in similar games" block and the reuse
  note offers none. `all`: art and the block.
- **Play data through the host.** `withPeople` reads the index `host.playData()` returns; there is
  no bundled file. No method, null, an error or `PIPELINE_TELEMETRY=0` give the plain ranking.
- **Offline fallback.** Without embeddings (or when the call fails) the score is axes and keywords.
- **Deterministic.** Same input, same card; no clock, no randomness.

In a pack, region `mix[].enemy` and `boss` index the pack's own `enemies` and `bosses`.
