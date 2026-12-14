# Review: play telemetry hand-in, 42a821fc..b232d717 (third read)

Read-only. Line numbers are at b232d717. The stream's own commits in the range are f04e86d7 (MJ2, MJ1 words, ERR, WORDS, part of DOC) and b232d717 (DAY, rest of DOC). The other commits in the range (ca42a303, 6736aff3, bceb2903, 4c010a91, caf23ba4) are stream B's republish and docs work. They touch no telemetry file, apart from one row of docs/OPERATIONS.md (MaxImagesPerGame), and I did not review them.

## 1. The MUST items

### MJ2: held play of other versions. FIXED.
- Code: packages/telemetry/src/aggregate/export.ts:564-583.
  - `humanReady` is computed per held version with `humanAtFloor(l.held.versions[ver])`: at least 3 began and 3 `people`, counted on the held (unreleased) accumulator of that version alone.
  - `autoReady` is per held automated version, at least 3 began.
  - Only the ready versions go into `join`, which is merged into the file. All other held versions go into `rest`, which is saved with `base: r.releases` (:674).
  - The old whole-game `newPeople` test is gone, and so is the latest-epoch requirement.
- Test: export.test.ts:299, "a play on another version does not ride along with a release...".
  - Scenario: 4 sessions on v1 make the file. Then 3 sessions on v2 plus 1 on v1. The test asserts that `versions["2"].people` is 3, that `versions["1"]` deep-equals the version before, and that the held store has only v1 with `{began:1, people:1}`. One more v1 session gives `games == []` and v1 unchanged. A third v1 session releases, the v1 people difference is 3, and nothing is left held.
  - I traced the old code on the same inputs. The latest epoch (v2) has 3 new people, so `human` was true and every held version was merged, which would change v1. So the test exercises the faulty case and would fail without the fix.
  - Small gap: the comparison is a parsed deep-equal, not byte-equal. stableJson is canonical, so this is equivalent.
- Dropped / double-counted / released twice:
  - On a normal run there is no double count. Released versions leave held (`rest` keeps only the others), and the `base`/`seen` checks are unchanged. A re-run after a failed push uses the unapplied (old) pending entry. The test shows the three v1 sessions spread over three runs are released together.
  - Dropping: yes, in one case. See MINOR n1.
- Automated sessions' own floor: now per version (3 began in that version's held auto), no longer game-wide. That is stricter. As before, a group can come from one sender (an automated session never has `newSender`). This is documented.

### MJ1: "address-days" wording. PARTLY.
Fixed in:
- the `releases` comment in spec/telemetry.ts:659-665;
- the comments in export.ts:14-17 and :545-556;
- telemetry/README.md;
- docs/TELEMETRY.md §"What a group is, exactly" (:30) and the constants table (:69, :71).

These name both cases (three days, three networks) and the creator case. Sentences that still claim separate senders or people are listed in MAJOR M1.

### DAY: day-only timestamps. FIXED, with two notes.
- `isoDay` (util.ts) is used for `generatedAt` in summary.ts, catalog.ts, lessons.ts and calibration.ts, and for `lastExportAt` (export.ts:528). The fixtures were updated.
- Test: export.test.ts:343-350. Every non-pending file of a release run (game file, index, lessons, LESSONS.md, calibration, state) is checked against `/\d{2}:\d{2}/` and `/\d{4}-\d{2}-\d{2}T/`. That catches an ISO timestamp anywhere. It does not catch a bare epoch-milliseconds number, apart from the last key, which the earlier lines check.
- Other committed values finer than a day or derived from play time:
  - `cursor.day` is the arrival day of the last batch read. It is day-level and documented.
  - `exports` is a run counter.
  - I found no per-hour counts. The batch schema has no time-of-day field, only durations.
  - Arrival-order effects of capped maps (`MAX_HOT_CELLS`) were not read.
- Note: the committed telemetry/state.json at b232d717 still holds `"key": "1797254280000#…"` and `"lastExportAt": "2026-12-14T13:21:42.222Z"`. The next run replaces both. TELEMETRY.md:44 ("History") names the key but not the ISO `lastExportAt`, which also stays in git history (MINOR n4).

### ERR: masked error text. FIXED.
- `safeErrorText` is at server/src/telemetryExport.ts:218. It is used in:
  - scripts/telemetry-export.ts:89 (the run's stop line);
  - scripts/telemetry-export-commit.ts:59 (the apply failure);
  - telemetryOutbox.ts:152 (the live-copy warning).
- The workflow sets `mask-aws-account-id: true`.
- Test: telemetryOutbox.test.ts:291 (ARNs, twelve-digit runs, newline, name injection, length, and the workflow flag).
- Other print paths I checked:
  - The commit script's `fail((err as Error).message)` at :40 only carries parseOutbox's fixed strings (telemetryOutbox.ts:178-188).
  - The probe prints `err.name` only.
  - The other lines print numbers, days, closed-set game ids and fixed text.
- What remains:
  - `safeErrorText` does not mask table or bucket names. These are already committed in infra/outputs.json, so they are not secrets under the repository rules.
  - stderr is not tee'd or masked. An uncaught throw before the `.catch` (loadConfig or createStorage at telemetry-export.ts:45-46) prints raw to the job log, not to an annotation.
- I found no path that prints an IP, a session id or a free client string.

### WORDS. FIXED.
- telemetry-export.ts:89: "the telemetry export stopped and committed nothing: ...".
- Workflow Apply `::error`: "... games with held play lose this run's batches ...". This line understates the loss; see n1.

### DOC: "What a run reveals" (TELEMETRY.md:36-44). LARGELY TRUE, with gaps.
True:
- state.json moves when any batch arrived, draft or unparseable batches included (export.ts:534).
- The day.
- The notice totals match telemetryExportRun.ts:177-183.
- The automated line sums released and held automated play (export.ts:567).
- The commit carries git's time, and the message carries the date only (workflow).

Gaps:
- (a) The section omits the `warning:` annotations that name a game in runs that released nothing: "The held-back numbers of X …", "games/X.json could not be read", "wrote games/X.json (removed)". The last one is also a committed change naming a game in a run that released nothing (export.ts:666-669).
- (b) "nobody else can see any of this" depends on the repository's visibility, which I could not establish with git reads.
- (c) "games with play held back" counts only games with no release in the run. A game that released one version and still holds another is not counted (export.ts:584-585).

## 2. New faults from the fixes

The documented rule (TELEMETRY.md:28, OPERATIONS.md:209) is: a version's people's play joins the file when that version has at least 3 new address-days and 3 new sessions since its last release. Scripted play needs 3 new automated sessions.

The code matches. Each later release of a version that is already past the floor still needs 3 new address-days and 3 began in that version's held accumulator. A version's block therefore appears with at least 3 and grows by at least 3, never by one session. A release can also carry the tails (later batches) of sessions released earlier, mixed into the group.

The only new fault I found is n1 (data loss, no leak).

## BLOCKER

None.

## MAJOR

**M1. MJ1 is incomplete: sentences that still claim separate senders or people.** Sure (high). Each would be read as a guarantee that one person cannot do this alone, and an address-day count gives no such guarantee.
- docs/TELEMETRY.md:20, rule 4's heading: "One sender cannot move a game's numbers alone." The same line's new tail, and :30, say the opposite.
- docs/TELEMETRY.md:74: "with … five senders needed, one sender is at most two of six finishes … the same address on five days is five people". This holds only within a day.
- docs/OPERATIONS.md:181: "written from three plays by three different senders on".
- docs/OPERATIONS.md:199: "from three plays by three senders on … ten plays by five senders: one sender is then at most 2 of 6". The same paragraph's last sentences carry the caveat.
- docs/OPERATIONS.md:207: "games whose file waits for 3 new people".
- docs/OPERATIONS.md:209 and packages/telemetry/README.md:74 say "address-days, not proven people" but do not name the two cases, as the ruling required.
- packages/telemetry/README.md:25 ("A game leaves the pending store at 3 people's sessions or 3 automated ones") and :33 ("enters the committed files from 3 sessions") are stale. The code now also needs 3 address-days, per version. :34 still says "(distinct senders, …)".
- packages/telemetry/src/aggregate/summary.ts:21-23: "one sender's sessions alone never make a game 'ok'".
- packages/spec/src/telemetry.ts:45, 50-52 ("why one sender cannot move a game's summary alone"). This one has a caveat sentence.
- acc.ts:126 and :212 ("distinct senders").

## MINOR

**n1. A failed Apply after a release now drops held play that was never released, and the docs say it cannot be dropped.** Sure (high).
- Scenario: game G holds v1 play (2 address-days, accumulated over earlier runs). Run N releases v2, and the push succeeds. Apply fails before G's `pending.put`, so G's private entry stays at base R. The file is at R+1.
- Next run: export.ts:400-405 sees `p.base !== file.releases` and drops all of G's held play, including v1's two address-days, which were never released. This run's v1 batches are lost as well.
- This is no leak and no double count.
- The texts that say otherwise:
  - TELEMETRY.md:32 says held play "is not … dropped earlier".
  - packages/telemetry/README.md:74 says such play "was already released".
  - The note at export.ts:404 says the same.
  - The Apply `::error` mentions only "this run's batches".
- Before the fix this happened only in the automated-only case. Now it happens on every partial release.

**n2. The notice's "games with play held back" undercounts** (export.ts:585, telemetryExportRun.ts:179). A game that released one version and holds another is left out. Sure.

**n3. A dead local.** export.ts:563 assigns `const eps = await epochsOf(game);` and never reads it. The call is still needed to fill the `epochs` cache read at :611. Cosmetic.

**n4. Clock times remain in the committed tree until the next run.** state.json at b232d717 still holds a full ISO `lastExportAt` and the minute key. The "History" bullet in TELEMETRY.md:44 names only the key. Sure.

**n5. The DAY test only covers one run's set of files** and does not look for epoch-millisecond numbers. It would not catch a new millisecond field. Low risk today: no such field exists.

## 3. Other changes in the stream's commits

- No change to what the browser records or what the route accepts. There are no runtime changes, and server route files were not touched.
- What is committed changes in three ways:
  - releases are per version, so the automated floor is per version too, which is stricter;
  - the first file of a game can now come from any version at the floor, not only the latest epoch;
  - `generatedAt` and `lastExportAt` carry the day only.
- docs/feedback/streams/h-telemetry.md: log rows were added. The M2 row's first sentence still describes the old rule; it is history.

## 4. Repository rules

- The spec delta is comments only (`releases`, and Calibration's `generatedAt`). Field types are unchanged, so it is additive.
- No secrets. The test's account id 123456789012 is AWS's documented placeholder.
- Commit messages carry no ids.
- Text truthfulness: M1, n1 and n2.

## 5. Not read

- Stream B's commits in the range.
- The runtime recorder and the server telemetry route (not changed).
- summarizeGame's handling of a released file whose latest epoch has no released people's play.
- Hot-cell capping order.
- closed.ts and session.ts.
- aws.ts, beyond the pending item's TTL (365 days, confirmed at aws.ts:385).
- The repository's visibility.
- I ran no tests and no typecheck.
