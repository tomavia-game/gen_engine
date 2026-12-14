# Reference cards and the reference check

What a published game is made of, kept so later games can learn from it, and the check that
finds close games during generation (design: `docs/feedback/streams/f-gallery.md`; types:
`packages/spec/src/reference.ts`). Pure code: no model calls except one optional embeddings call.

| File | What |
|---|---|
| `keywords.ts` | `keywordsOf(prompt)`: lowercase content words, names and protected names removed; `conceptLine(...)`: the line the embedding is made from, assembled from axis ids and keywords |
| `axes.ts` | `axesRecord(run.axes)` (string axes; the mood becomes `tone`, the free-text tone never enters) and `inferAxes(spec)` for games made before cards |
| `card.ts` | `buildReferenceCard({ bundle, report, axes, prompt, mature, repair })`, `cardStrings(card)` (without `taken`; `{ withTaken: true }` for the tests), `takenOf(spec)` |
| `names.ts` | Names already used (ruling 21): `takenNames(cards, query)`, `loadTakenNames(...)` (in `prepareRun`), `takenNamesBlock(names)`, `briefCollisions`, `collisionNotes` |
| `embed.ts` | `embedText`, `withEmbedding`: `text-embedding-3-small`, 256 dimensions; undefined on any failure |
| `similarity.ts` | `REFERENCE_TUNING` (every number), `similarity`, `closest`, `lookMatch` |
| `query.ts`, `pack.ts` | `queryOf(...)`, `buildPack(query, cards)` (null below the threshold) |
| `check.ts` | `referenceCheck({ host, axes, open, prompt, mature })`: load, pre-filter, embed only when it can matter, pack |
| `testkit.ts` | Fixture bundles, reports, requests and cards for tests |

Rules the tests hold:

- **No story text** (except `taken`, the game's own names, kept only so later games avoid them and never copied into a pack). A card never holds a title, name, line, quest text, story bible content or
  entity id. Entities appear by role, vocabulary id and position; look tags lose any proper name
  of the game and every capitalised word; keywords lose every word of any name in the spec.
  Generated sprites get a positional id (`ref:<n>`, `ref:<gameId>:<n>` in a pack) and their look
  as name and description. Sprite URLs are storage keys and are kept as they are.
- **Close enough or nothing.** Different kind or view scores 0; below `useAt` nothing is used.
- **The mature rule.** A card made with the 18+ confirmation scores 0 for a request without it.
- **Offline fallback.** Without embeddings (or when the call fails) the score is axes and keywords.
- **Deterministic.** Same input, same card; no clock, no randomness.

In a pack, region `mix[].enemy` and `boss` index the pack's own `enemies` and `bosses`.
