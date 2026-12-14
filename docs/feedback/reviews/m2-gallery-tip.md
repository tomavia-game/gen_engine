# Review: gallery hand-in 879a7560..ced1d6de (G1-G4, `what.subject`, upgrading older cards)

Worktree: /home/user/gen_engine/.claude/worktrees/read-f at ced1d6de. Read-only review. I ran no tests. Line numbers are at ced1d6de.

## Findings, worst first

### R1 MAJOR: a revision overwrites `what.subject` with the fresh card's label but keeps the old keywords (missed in this change)
`packages/server/src/jobs/revise.ts:136-143` `revisedCard`: `const { embedding: _dropped, ...what } = fresh.what;` then `what: { ...what, axes: old..., keywords: old.what.keywords, concept: old.what.concept, embedding: old... }`. `fresh` comes from `finishGame(... card: { mature })` (`packages/pipeline/src/revise/run.ts:500`). That call passes no prompt and no previous card, so `fresh.what.subject` is "text" (or "look"). The stored card then pairs the old keywords with the new label:
- An old request-derived card is labelled "text". At the next republish `keepPrevious` is false (`card.ts:452` keeps only "request" or an unlabelled card that is not look-derived), so the request keywords are thrown away and rebuilt from text.
- An old look-derived card with no `subject` (a back-filled game that was later revised) is labelled "text" while it still holds look-tag keywords. The upgrade loop then skips it (`references.ts:121`, `subject !== undefined`), so the game stays a non-reference until someone republishes it. This is the case e613d1a1/ced1d6de set out to fix.
- Smallest fix: in `revisedCard`, take the subject from `old`: `subject: old.what.subject` when it is defined, and drop the field when `old` has none, so the upgrade loop still sees the card. Add a test in revise.test.ts.
- Verified by reading. No test covers `subject` on a revised card (grep finds none).

### R2 MAJOR (cost and latency, not a wrong result): the upgrade budget counts only successes; skipped or throwing cards are retried by every job with no limit
`references.ts:119` runs the loop while `made + upgraded < BACKFILL_PER_LOAD`. A `continue` or a `catch` (lines 124-128, 132, 136) uses none of the budget, and nothing marks the card. So every job walks every card that has no `subject`.
- Can `buildReference` return a card whose `subject` is undefined? No. `buildReferenceCard` always sets `subject` (`card.ts:446`, and `{ ...prev, subject: "request" }` at 463). The fake also always sets it (`fake.ts:341`). The check at line 128 is dead code.
- Persistent skips that do happen:
  (a) The bundle is missing at the versioned key. The upgrade reads only `versionKeys(...).bundle` (line 125). The back-fill (line 87), republish.ts:95 and controls/save.ts:26 all fall back to `game.draftKey`. publish.ts:182-184 says a game whose versioned copy could not be settled stays on the draft copy. Such a card is skipped forever, at a cost of one S3 GET per job.
  (b) `buildReference` throws on an older-engine bundle. This is the exact case the back-fill marks unbuildable. `buildReferenceCard` builds everything (`usedArt`, `made`, `outcomeOf`) before it looks at `previous`, so the throw repeats on every job. Each time costs a full bundle GET (open-world bundles are large), a `JSON.parse` and a build, all on the job's critical path, plus one `console.error` per card per job.
  (c) A storage error after the embedding (a throttled GetItem or PutItem). It is not persistent, but the embedding call is wasted and repeated.
- The docs claim each card "is looked at once" (`docs/REFERENCES.md:83`). That is false for these cards.
- Cost: with K such cards, every load pays K extra GETs, plus K parses and builds for case (b). The embedding count stays at most 4 per load, the same ceiling as the back-fill before this change: an embedding happens only on the success path, apart from case (c).
- Smallest fix: count attempts rather than successes (`tried++` before the GET, loop while `made + tried < BACKFILL_PER_LOAD`). Mark a throw or a missing bundle with a counter like the back-fill does, for example `refup:<id>:v<version>` with the same TTL. Add the `?? getFile(game.draftKey)` fallback.
- Test: the only upgrade test (`references-removed.test.ts` "are looked at once by the next jobs that read the library, within the budget, and then left alone") uses a mock `buildReference` that always succeeds. No test has a skipped or throwing card.

### R3 MINOR to MAJOR: timing. The upgrade can make the first jobs after a deploy "late" and lose the taken-names list
- Deadlines: `loadTakenNames` waits `NAMES_LOAD_MS = 3000` (`reference/names.ts:34`). It is called first in `prepareRun` (`run.ts:247`) and starts the memoised load (`jobs/host.ts:99-107`). `referenceCheck` then waits `LOAD_TIMEOUT_MS = 6_000` (`check.ts:21`, race at 56-63) from its own start, so the load gets about 9 s in total.
- Bound on one embedding call: `DEFAULT_TIMEOUT_MS = 4_000` (`embed.ts:16`). `buildReference` passes no options (`pipeline/src/index.ts:92-95`).
- Worst case for one load: up to 4 rebuilds that each need an embedding (a "text" rebuild never has one; a kept "request" `what` keeps its own). Each rebuild is a sequential S3 GET, a parse, up to 4 s of embedding, a GetItem and a PutItem, about 16 s or more. Before that come `listReferences`, `listPublishedGames(1000)` and the back-fill. A provider at about 1 s per call already pushes the load past the 3 s names wait. At 2 s or more per call the check reports `state: "late"`.
- What happens then: "late" is recorded and logged, and the creator is not told (see R7), so the job goes on without references. Separately, `loadTakenNames` returns [] with only a log line (names.ts:142-144). That game is written without the list of names close games already took (ruling 21), and nothing on the record says so.
- Does the upgrade still finish? Yes. The memoised promise is not cancelled (`host.ts:100`), the job runs for minutes after this, and `this.library` is set when the load settles, so the build record shows `upgraded`. Verified by reading. I did not check a job that fails within seconds.
- This exposure already existed for the back-fill; the upgrade brings it back after every deploy until all older cards are done (number of cards / 4 jobs).
- Smallest fix: return the cards before upgrading. For example, `loadReferenceCards` returns the list and gives the upgrade loop to the host, which runs it after `loadReferences` resolves and awaits it before the job ends. Or pass a shorter embedding timeout from the load (`withEmbedding(card, env, { timeoutMs: 1500 })`).
- No test covers timing.

### R4 MINOR: lost update between `getReference` and `putReference`
- `putReference` is unconditional in both adapters: `aws.ts:181-183` (a plain `PutCommand`) and `local.ts:143-145` (`writeAtomic`). No storage method has a conditional put for cards.
- The window is one GetItem plus one PutItem (`references.ts:131-133`). If a publish's `storeReference` (`publish.ts:196-218`) writes card N+1 inside it, the upgrade overwrites it with `{ ...card(N), what }`.
- How bad: the stored card stays at version N until the next publish. Its `taken`, `used` and `made` belong to N, so names new in N+1 are not avoided, and its subject is now set, so it is never refreshed. The pack's sprite and art URLs still resolve: nothing in packages/server deletes game files (no `deleteFile` or DeleteObject). This is the same kind of staleness that `storeReference`'s carry-over already produces when no card is handed in (it bumps `version` but keeps `used`).
- The reverse ordering is harmless: the publish reads N, the upgrade writes N with a subject, and the publish writes N+1 without one, which a later load upgrades again.
- Smallest fix: store `version` as its own attribute and write with `ConditionExpression: attribute_not_exists(ver) OR ver <= :v` (or add `putReferenceIf`). Short of that, re-read after the write and log a mismatch.
- No test covers this.

### R5 MINOR: `lookDerived` (card.ts:428-432) is a heuristic that can mislabel, and the "request" label it gives is permanent
- How the code tells an unlabelled card apart: it recomputes `fallbackKeywords` from the current bundle, using the previous card's axes, and calls the card look-derived when at least 80% of its keywords fall in that set, or when it has no keywords at all.
  - A card written by the job that made the game holds request words, so overlap is normally under 0.8. Classified as request: reliable.
  - A back-filled card compared against the same bundle and the same algorithm gives overlap 1.0. Classified as look: reliable.
- It is unreliable when the bundle or the algorithm has changed since the card was written:
  - A game revised after its back-fill: the card carried the v1 look keywords (old `revisedCard`), and v2 has other enemies and bosses.
  - Cards back-filled before 6c04e20e (`cleanLook` changes) or 4609754a (protected-name changes).
  - In these cases the overlap can fall below 0.8. The card is then labelled "request" (`card.ts:463`), and every later republish keeps it whole. The game never becomes a reference.
- A request-derived card with no keywords is treated as look-derived and rebuilt from inferred axes. That loses the design-sheet axes, which is harmless enough.
- Fix: when in doubt, choose "text", because the only cost is losing request keywords. Or compare against the bundle of `previous.version` (versioned keys exist for it) rather than the current one. Tests (`card.test.ts`, new describe block) cover only the two clean cases.

### R6 MINOR: G4 `clearUnbuildable` (references.ts:28-31) is a read then a relative add
- Negative adds work in both adapters. AWS uses `ADD n :by` (`aws.ts:320-332`); local adds `base + by` under a lock (`local.ts:221-231`). Negative adds are already used elsewhere (`revise/lock.ts:26`).
- The TTL on a decrement does nothing. AWS keeps the old expiry (`SET #ttl = if_not_exists(#ttl, :ttl)`); local keeps the old expiry while it has not passed.
- Races:
  - Two publishes clearing at once both read 1 and both add -1, giving -1. Every `> 0` check then reads it as unmarked, and the next `mark` brings it to 0, which is still unmarked, so it is tried every job until the next failure.
  - A `mark` by a load that built the old bundle, landing between the get and the add, leaves 1. The new version stays marked for up to 7 days.
- A counter that has passed its expiry but has not yet been deleted reads as 0 (`aws.ts:339`), and a `mark` on it keeps the past expiry, so the mark has no effect until DynamoDB deletes the item. This was there before, but it applies to this mark.
- Smallest fix: key the mark by version (`refskip:<id>:v<version>`). A new version then needs no clear at all, and the race goes away.
- Test: `references-removed.test.ts` "a publish of a new version clears the mark, so the new bundle gets its chance" (local adapter only).

### R7 NOTE: docs are stale for "late"
`docs/REFERENCES.md:81` still says "one of five states" (there are six). Line 86 still says the load "throws or does not answer in time" leads to `could not be read ("no answer in time")` and `library: "unreadable"`. Since e781f572 that is no longer what happens. Line 83's "each is looked at once" is wrong too (R2).

### R8 NOTE: the "look" exclusion is a measured claim, not code
The spec comment says a "look" card "does not pass the subject gate" (`spec/src/reference.ts:151-156`, `similarity.ts:66-67`). `similarity()` (`similarity.ts:178-195`) never reads `what.subject`. If look tags happen to overlap a request (keyword overlap ≥ 0.25), the card passes. To make the claim hold: `subject = card.what.subject !== "look" && (...)`.

## Your suspicions, one by one

1. **Confirmed (R2).** `buildReference` never returns `subject` undefined (`card.ts:446`, `card.ts:463`, `fake.ts:341`), so line 128 is dead code. The real persistent cases are a missing versioned bundle (there is no draft fallback at line 125) and a throwing build on an old bundle; both are retried by every job with no limit. Embedding calls stay at most 4 per load in the steady state. The deadline and the "late" outcome are covered in R3.
2. **Confirmed (R3).** One embedding call is bounded at 4 s (`embed.ts:16`). The reference check waits 6 s (`check.ts:21`) after the names wait of 3 s (`names.ts:34`). A slow provider makes the first jobs after a deploy "late" and also drops their taken-names list without any record. The upgrade still completes in the background and is counted on the record.
3. **Confirmed but minor (R4).** No conditional put exists (`aws.ts:182`, `local.ts:144`). A version-N card on a game at N+1 has stale `taken`/`used`/`made`, but its files still exist.
4. **Refuted for the live path.** `JobHost` is created only in `jobs/run.ts:122` and `jobs/revise.ts:149`, which run on the worker. The path makes these calls: Query on the table and `gsi1` (listReferences, listPublishedGames); GetItem (getGame, getReference, getCounter); PutItem (putReference); UpdateItem (addToCounter); s3:GetObject on `games/*` (the bundle). `WorkerRole` (`infra/stack.yaml`, Sid Table and Objects) grants all of them, plus ListBucket so a missing key reads as NoSuchKey rather than AccessDenied (`aws.ts:546`). `ApiRole` grants the same for `clearUnbuildable` when a publish runs in the API (controls save).
   - The test would fail if an action name disappeared from a role: `iam.test.ts` "`${role}` is given every action a function can make" uses `toContain(action)` on the role's text.
   - The test would not catch a wrong resource (for example `games/*` missing from Objects), an action granted only in a Deny or in an unrelated statement, or the action string appearing only in a comment. It checks names, not statements. NOTE.
5. **(a)** The whole previous `what` (axes, keywords, concept, embedding, kind, view, render, family) is kept, with `subject` set to "request" (`card.ts:452`, `card.ts:463`). Telling the two kinds of unlabelled card apart is a heuristic; see R5. It is reliable for the two clean cases (a card written by the job that made the game, and a look card rebuilt from the same bundle) and unreliable once the bundle or the algorithm has changed.
   **(b)** The text keywords come from `spec.brief.fantasy`, `spec.meta.tagline`, `spec.meta.synopsis` and `spec.brief.twist` (`card.ts:419-423`; `brief` is a real spec field, `spec.ts:872-877`). `keywordsOf` drops capitalised mid-sentence words and every word of a protected name (`keywords.ts:57-85`). `withoutNames(…, specNames(spec))` then drops every word (after stemming) of the title, hero, NPCs, bosses, regions, landmarks, quests, factions, enemies, items, weapons and so on (`card.ts:44-57`).
   - The remaining gap: a sentence-initial invented name that is not a spec name and never appears capitalised mid-sentence survives as a keyword. That only affects similarity.
   - Story text never reaches another game's prompt. `what.keywords` and `what.concept` are read only by `similarity.ts` (keywordScore), `embed.ts` and `check.ts:84` (the concept goes to the embeddings API, not a game prompt), `names.ts` (through `similarity`, to pick whose names to avoid), and `revise.ts:142` (carried over). `pack.ts` copies only art, world, sprites and set-ups. The only library text that reaches a prompt is the taken names (`takenNamesBlock`, `context/stored.ts`). I found this by grepping `keywords` and `concept` across packages/pipeline/src, server and apps/web.
6. **Refuted (G1 is correct).** `row.version` is set at `republish.ts:90`, right after the game is read. The only outcomes that get a verdict (unchanged, would_republish, would_repair, not_proved) are all pushed after that line. `updateGame` returns `cur` without writing when the callback returns null (`games.ts:22-23`). Test: `republish.test.ts` "with mark, a verdict is never recorded on a version other than the one that was checked (review of Milestone 2, G1)".
7. **Confirmed correct.** "late" is produced only at `check.ts:61` and "unread" only at `check.ts:69`. The creator's note is made only for "unread" (`finish.ts:111` → `libraryUnreadReuse`, `library: "unreadable"`), and `apps/web/lib/notes.ts` shows the "library" group only when `job.reuse.library` is set. "late" is still written: `run.ts:313` pushes `referenceCheckNote` (which handles "late", `spec/reference.ts:322`), `run.ts:416` puts it on the record, and `record.ts:104` writes the log line. Tests: `check.test.ts` "a host that does not answer in time"; `notes.test.ts` "a job whose library could not be read says so under its own heading…". No end-to-end test shows that a "late" job carries no ReuseNote.
8. **Partly confirmed (R6).** Negative adds are supported by both adapters, and the TTL is ignored on a decrement. Under a race the counter can go to -1 or stay at 1.
9. **Refuted: the contract change is additive and safe.** `what.subject?` is optional, `LibraryLoad.upgraded?` is optional (server-only), and `state` is widened with "late". Old records with `unread` / "no answer in time" still render through `libraryUnreadNote`. No exhaustive switch over `ReferenceCheckSummary.state` exists. The consumers are `referenceCheckNote` (handles "late"), `finish.ts:111` and `finish.ts:113` (=== checks), and `fake.ts`. apps/web never reads the state (the only "empty"/"none_close" hits there are unrelated). I found no zod schema for the summary.
10. **Tests:**
   - Upgrade loop: `references-removed.test.ts` "cards written before a card said where its subject came from › are looked at once…". It only checks the loop's bookkeeping against a mock `buildReference`; no skip, throw, race or timing case.
   - Subject sources: `card.test.ts` "where a card's subject comes from…" (5 tests, real builder). These hold the request/text/look choice, the absence of names, and the two clean `lookDerived` cases.
   - G1: `republish.test.ts` (above).
   - G3: `check.test.ts` and `notes.test.ts` (above).
   - G4: `references-removed.test.ts` "a storage call that fails marks nothing…" (a throttled getFile marks nothing) and "a publish of a new version clears the mark…" (local adapter).
   - Republish keeps a request card: `references-removed.test.ts` "republishing rebuilds the card" (the test changed in this diff). It uses the fake builder, whose rule (`previous.what.subject ?? "request"`) is not the real one, so it asserts the mock's behaviour.
   - No tests for: R1 (revised card's subject), R4 (lost update), R6 races, the draft fallback, the "late" path ending with no creator note, or the IAM resource scoping.
