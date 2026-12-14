# Review: gallery tip ced1d6de -> d9dd2d36 (stream commits only: 82c8067b, 4ccd64b1, d9dd2d36)

Read-only. Nothing was run. Line numbers are at d9dd2d36 unless stated otherwise. The merge 52b3b127 was not reviewed.

## Verdict

There are no BLOCKERs. R1, R2, R4, R6 and the look gate are CONFIRMED. R3 is CONFIRMED with one MINOR gap. preferArt is PARTLY right: the "good pick stays at the head" claim does not always hold, and two lines of docs/REFERENCES.md still describe the old order.

## Claims

### R1 CONFIRMED
- `packages/server/src/jobs/revise.ts:142` drops the fresh label: `const { embedding: _dropped, subject: _fresh, ...what } = fresh.what;`
- Line 148 takes the label from the old card: `...(old.what.subject ? { subject: old.what.subject } : {})`. When the old card has none, the field is absent.
- Keywords, concept and axes still come from `old`.
- Tests: `packages/server/src/revise.test.ts`, describe "the card of a revised game keeps the label of its subject". They use the real `buildReferenceCard` from `@gen/pipeline` (an existing server dependency). Three cases: a request card stays "request" through the revision and a republish; an unlabelled card stays unlabelled; a look card is later rebuilt to "text".

### R2 CONFIRMED
In `packages/server/src/references.ts` `upgradeCards` (160-196):
- Line 165: `for (const card of todo.slice(0, UPGRADE_LOOKS))`. The loop is bounded at 40 (line 29), so it cannot run without end.
- Line 166 breaks at `attempts >= budget`. Line 171 increments `attempts++` before the GET, so attempts count, not successes.
- Line 170: a marked card costs one `getCounter` and `continue`s before `attempts++`, so it uses no attempt.
- The mark (`refskip:<id>:v<n>`, line 26) is set when there is no bundle, when the build throws (JSON.parse included), or when the builder returns no label. A marked card is not retried until the TTL ends.
- Line 173: the draft fallback is there: `?? (await storage.getFile(game.draftKey))`.
- Everything inside the loop body is wrapped by the try/catch at 167/192, so a failed attempt cannot throw out of the load. `mark()` swallows its own error.
- The budget is `BACKFILL_PER_LOAD - made` (line 129).
- Tests in `references-removed.test.ts`: a throwing builder (4 calls, then 5, then 0); the draft fallback and a missing bundle; a race with a publish; the real builder.
- NOTE: the order of `todo` is fixed (listReferences comes back sorted by gameId). If 40 or more unlabelled cards at the head are marked, the cards behind them are never looked at until the marks expire. This is unlikely and only delays labels.

### R3 CONFIRMED, with one MINOR gap
- The cards are handed back first. `references.ts:126-142`: `tell(made)`, then `opts.upkeep(upgradeCards(...).then(ok, err))`, then `return cards`. The handed promise has both handlers, so it cannot reject. The only work in `ok` is `console.log` and `tell`.
- The host keeps it: `jobs/host.ts:114` sets `upkeep: (work) => (this.libraryUpkeep = work)`. `upkeepDone` (106-111) races it against 20 s and clears the timer.
- Where the job waits:
  - `jobs/run.ts:79`, in the `finally` of `planPhase`, covering every plan exit.
  - `run.ts:169` and `run.ts:199`. Both come after `host.update(... status "done"/"failed")`, so a slow upkeep delays only the record write and the end of the invocation. It never delays the job's status.
- Revision jobs never load the library: the revise pipeline does not call `prepareRun` or `loadReferences` (grep). No path is missing there.
- MINOR: `upkeepDone` returns at once when `libraryUpkeep` is still undefined, which happens when the load itself has not finished. A build that fails within seconds while the load is slow (the "late" case) ends its invocation with the load, the back-fill writes and the later upkeep all still pending. This was already true of the back-fill before this change.
  - Damage is limited. Every write is a single request, and the card write is conditional, so a thawed write cannot overwrite a newer card.
  - Fix: also keep the load promise and await it, within the same limit.
- NOTE: past 20 s (4 attempts with slow embeddings) the invocation also returns with work pending, for the same reason and with the same limited effect. The record then lacks `upgraded`.

### R4 CONFIRMED
- `storage/aws.ts:185-201`: `ConditionExpression: "doc = :was"` with `":was": JSON.stringify(expected)`. `ConditionalCheckFailedException` returns false, and any other error rethrows. The rethrow is caught by the loop's catch and logged without a mark.
- `storage/local.ts:147-152` applies the same rule: it reads and compares `JSON.stringify`. It is not under `withLock`. That is only a NOTE, since the local adapter is dev-only.
- `upgradeCards` treats false as "not upgraded" (line 191), not as an error.
- Can the strings differ for the same card? No.
  - Every card write uses `JSON.stringify(card)` in the adapter (aws.ts:182 and 192; there is no other writer of `pk="refs"`).
  - The read is a plain `JSON.parse(it.doc)` (aws.ts:216, and getReference).
  - V8 stringify, then parse, then stringify gives the same string: key order is kept, numbers use the shortest round-trip form, and escapes are stable.
  - The `expected` object is the very object from `listReferences`. I checked that nothing mutates it in between. `withPeople` copies (`people.ts:28-31`). `takenNames`, `admissible` and `similarity` only read. `buildReferenceCard` spreads `prev` and does not assign to it (`card.ts:449-462`).
  - So the write is not refused every time in production.
- The fake-Dynamo test (`aws.test.ts`) covers refused, accepted and absent.
- I cannot confirm offline that `doc` is not a DynamoDB reserved word. I do not believe it is. If it were, every upgrade would throw a ValidationException, which is caught and logged. At worst that costs 4 attempts per load and loses no data.
- IAM: a conditional PutItem needs only `dynamodb:PutItem`, which WorkerRole already has. The upkeep runs only in JobHost on the worker. The edit to `iam.test.ts` only adds a comment about the test's limit.

### R6 CONFIRMED
- `references.ts:26`: `` `refskip:${gameId}:v${version}` ``. Both the back-fill (96, mark) and the upkeep (170, 172) use it.
- `clearUnbuildable` is deleted along with its import and call in `publish.ts` (82c8067b). `git grep` at d9dd2d36 finds it only in review docs.
- The old unversioned `refskip:<id>` items expire on their TTL. That is harmless.

### Look gate CONFIRMED
- `pipeline/src/reference/similarity.ts:189`: `const subject = card.what.subject !== "look" && (...)`. `cap()` is applied to the returned score in both branches (193, 196).
- `closest` filters on `similarity >= useAt` before the people bonus, which only re-ranks. `check.ts` uses `buildPack`, which goes through `closest`. So the cap governs the final decision.
- Test: `subject.test.ts` "a card that says its keywords are look tags never passes, whatever overlaps". It checks below `useAt`, `buildPack` null, and that "request" and "text" leave scores unchanged.

### preferArt (d9dd2d36) PARTLY
- What "good" means in code (`assets/reference.ts:183`): the slot has an asset and its fit is not poor, wrong_kind or none, so "ok" or "good". Poor, wrong-kind and missing picks are still replaced (184-189).
- MINOR: the commit says the good pick "stays at the head". The code uses `const head = cur.candidates[0]` (line 195). In `resolveNeeds` (`offline.ts`), `chosen` can be a "fresh" candidate further down (the group/cast dedupe), so `candidates[0]` is not always the pick. In that case the order becomes [asset used by a sibling slot, proven, ... pick ...].
  - Fix: take as head the candidate whose `asset.id === cur.slot.asset`.
- No leak into a non-reference game. `preferArt` returns at once when `!pack?.art.length` (166). `run.references = packForMode(await referencesReady, refMode)` (`run.ts:308`), and `referenceCheck` returns `buildPack(...)`, which is null below the bar.
- NOTE (pre-existing): `this.art.set(...)` (199) counts the proven asset as "taken" even when the good pick keeps the slot, so "took art N" can overstate. This commit makes that more likely.
- Tests are updated: the proven asset comes second, and nothing moves when the pick is the proven asset.

## Other checks
- Contract: there is no change under `packages/spec/` in 82c8067b, 4ccd64b1 or d9dd2d36. The only seam change is the server-internal `Storage.putReferenceIf`. It is additive, and both implementers have it.
- identity.test.ts: untouched by the stream commits (`git diff --stat` is empty).
- Privacy:
  - The new log line (4ccd64b1) prints only counts.
  - The new `console.error`s print a game id and an error. A JSON.parse SyntaxError may quote a fragment of a bundle into the worker log. The back-fill already did this; NOTE only.
  - Nothing new reaches a prompt or a public file.
- MINOR, docs:
  - `docs/REFERENCES.md:64` still says the proven asset "goes first in the shortlist when it is good".
  - `docs/REFERENCES.md:103` still says "The model's art shortlist shows a proven asset first".
  - Both are stale after d9dd2d36.
  - Otherwise the doc matches the code: six states with `late`, the upkeep, attempts counting, the mark by version, the draft fallback, the conditional write, and the revision label. It does not mention the 40-card look limit (NOTE).
- Tests: none asserts nothing. `references-unread.test.ts` holds the end-to-end record and log line for `upgraded: 1`. `e2e.test.ts` adds the "late" case through real waits (60 s timeout).
