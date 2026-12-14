# Review: play telemetry, faab7687..42a821fc (second review, M1/M2 follow-up)

Read-only. Line numbers are at 42a821fc. Scope: packages/telemetry (export.ts, acc.ts, summary.ts, lessons.ts, the export tests' names and the grouped-release test), packages/server telemetry export (telemetryExportRun.ts, telemetryExport.ts, telemetryOutbox.ts, scripts/telemetry-export*.ts), packages/runtime/src/telemetry/transport.ts and session.ts (`automatedBrowser`), packages/spec/src/telemetry.ts diff, .github/workflows/telemetry-export.yml, docs/TELEMETRY.md and packages/telemetry/README.md diffs, the committed telemetry/ folder.

## BLOCKER

None found.

## MAJOR

**MJ1. A group of "three new people" can be one person (three sender-days or three addresses).** Sure (high).
- `people` is the route's `newSender` bit: a sender's first session of a game on one UTC day, where the sender is a keyed hash of the IP address plus the day (acc.ts:124-129, server/src/telemetry.ts:39-43, 98, docs/TELEMETRY.md:20, 53, 58: "the same address on five days is five people").
- The release test is `newPeople >= minPeopleForGame` (export.ts:560-562), and so is the game floor (`humanAtFloor`).
- Scenario: a game already has a file at release R. One person plays it on Monday, Tuesday and Wednesday (up to two sessions a day) and nobody else does. That adds 3 new "people", so release R+1 is written, and the difference between R+1 and R is exactly that one person's play. The same happens when one person plays in one evening from a phone on mobile data, then home wifi, then a laptop (three addresses), or behind rotating IPv6 temporary addresses.
- First export of a game: a creator who tests their own published game on three days creates the game's file from their play alone.
- The new heading in docs/TELEMETRY.md:26 ("Two versions of a file never differ by one person") and the GameSummary.releases doc in spec/telemetry.ts:660 claim more than the code does. No test covers it: the M2 test (export.test.ts:259) uses distinct sessions with newSender each time.
- Either the guarantee has to be worded as "three sender-days" and accepted by the owner, or the grouping needs a stronger unit (for example a larger group, or a minimum time span plus a larger count). This is an owner decision. I could not find code that closes it.

**MJ2. Play on another version rides along in a release, and the committed `acc` shows it per version.** Sure (high).
- `newPeople` counts only the held play in the latest epoch (export.ts:559-560).
- On release, *all* held versions are merged into the file (export.ts:576), and the file commits the whole per-version accumulator (summary.ts:515; `withoutEarlyPositions` strips positions only, not counts or outcomes).
- Scenario: a game is republished, which starts a new epoch at v2. Three people play v2. One person, who is not one of the three, finishes a session on v1 from a tab left open or a resumed save. The release is triggered by the three. `acc.versions["1"]` in the new file differs from the previous one by exactly that one person's session: began, won or lost, stage reaches, finishes and deaths.
- The docs' caveat (TELEMETRY.md:28, "a version of the game that only one of them played") understates this: that person is not one of the three and is not counted in the group at all. It also happens within one epoch (several versions after controls saves), which the caveat does cover.
- Suggested fix: hold back versions outside the counted epoch, or count new people per released version.

## MINOR

- **m1. state.json changes on any batch, one person's included.** Sure.
  - `writeState` runs whenever `read + skipped > 0`, even when nothing is released (export.ts:527, 533). The grouped-release test leaves state.json out of its comparison on purpose (export.test.ts:268, `expect(r2.wrote).toEqual(["state.json"])`).
  - So one session, or even one draft or unparseable batch (drafts count as `skipped`), produces a commit. That commit says that something arrived, up to day D (cursor.day), with export number N+1 and a full ISO `lastExportAt`. It names no game and no count.
  - This really happened: commit 5a3f79c2 committed only state.json.
  - The cost is low, but it is a committed file that moves because of fewer than three people, against the stated rule.
- **m2. Workflow annotations and logs print per-run counts that can describe one person's play.**
  - telemetryExportRun.ts:178-181 prints "read N batches, N new sessions; … N games with play held back" (one session gives "1 new sessions").
  - `problems` lines name a game whose held play could not be read or was dropped (export.ts:400-402, telemetryExportRun.ts:188), and `wrote games/X.json (removed)` names a game with held play. All game ids there passed the closed-set check.
  - Whether Actions logs are public depends on the repository's visibility, which I did not establish.
- **m3. "Automated" depends on `navigator.webdriver` alone** (runtime/src/telemetry/session.ts:92-94, 118).
  - Automated play is released per three sessions, which can come from one sender (the automated cap is 40 per sender per game per day). Its counts, held play included, are printed per game in annotations (telemetryExportRun.ts:187, `automatedLine`), and `won` can be one session's result.
  - A person whose browser reports webdriver (some automation or accessibility tooling) is treated as a script. This is stated in the docs, so it is a design choice. Noted only.
- **m4. The minute-level cursor key is already in git history.** Committed `telemetry/state.json` at 42a821fc still holds `"key": "1797254280000#…"` (the minute a batch arrived; commit 5a3f79c2). The delta stops new ones; the next run replaces it with `key: ""`. Removing the existing one would need a history rewrite. That is the owner's call.
- **m5. An unexpected error's text goes to an annotation.**
  - scripts/telemetry-export.ts:87 prints `err.message` for any error. Since this delta, the workflow turns it into an annotation before failing (workflow Export step).
  - The permission probe prints only `err.name` (telemetryExportRun.ts, `probeExportPermissions`). An AWS AccessDenied on a call the probe does not cover (the table Query of `listTelemetry`, GetItem, S3 or CDN reads) carries an ARN with the account id in its message.
  - Whether `configure-aws-credentials@v4` masks the account id by default: not established.
  - Messages from client data: game ids and versions are schema-validated (pattern and integer). I found no free client string in an error path, but I did not audit every thrown message.
- **m6. A beacon batch to an older API is lost silently** (transport.ts:114-123).
  - While the page hides, `sendBeacon` is used and its status is never seen. A batch with `read` sent this way to an older API is refused (400) and is never retried in the older form, so its other events (an `end`, other stage_done events) are lost.
  - This is the likely shape of a session's last batch when the first `read` appears just before the tab closes.
- **m7. One failed resend switches a new API to the older form.** `older = true` is set whenever the stripped resend is accepted (transport.ts:85). A 400 from a *new* API caused by the `read` value itself (out of range) would therefore strip `read` for the rest of that session against an up-to-date API. Low likelihood; how sure: medium.
- **m8. Two wording errors.**
  - The script's stop line says "stopped before moving its cursor" (telemetry-export.ts:87), but an error after `cursorStore.save` (export.ts:653) did move the private position. The replay logic handles that correctly; only the text is wrong.
  - The Apply step's error text still says "games under the floor lose this run's batches"; since this delta it is also games with files and held play (the header comment was updated, the error line was not).

## Answers to the questions

1. **Groups of three.**
   - Per-game files change only on release (export.ts:555-583).
   - index.json, lessons.json, LESSONS.md and calibration.json are rebuilt only when some game releases, from released `pub` accumulators only (export.ts:612-619). Held play of untouched or unreleased games is not summed. `automatedLeftOut` sums released automated play only (export.ts:634).
   - The row budget only stops the walk; held play stays private, so a budget cut cannot release a partial group.
   - A session whose batches span two exports: its later batches wait in held play until the next group and are released mixed into a group of at least three new people.
   - The holes are MJ1 (people means sender-days), MJ2 (other-version play rides along), m1 (state.json), m2 and m3 (log lines).
   - Timestamps finer than a day: `generatedAt` and `lastExportAt` are run times (ISO), not play times. The cursor is day-only from now on (publicCursor, export.ts:322), apart from m4.
   - Automated sessions never get `newSender` and fold into `acc.auto` (acc.ts:497-499), so they are never counted as people.
2. **Private position and outbox.** Read and found sound for the cases listed below.
   - A failed push leaves the private position one ahead (N+1) of state.json (N). The next run reads again from `prev` (export.ts:350). The outbox was not applied, so the pending store and the session guard are as they were: exactly once. Two failed pushes keep `prev` (the test at :342).
   - A good push with a failed or partial Apply loses that run's batches for games with held play, and the guard misses those sessions. This is documented. Held play a lost run already released is dropped by the `base` check (export.ts:400), so it is not counted twice.
   - `resume=next-day` applies only after a mismatch (export.ts:353). It skips the rest of the committed day. Files are not counted twice. With a restored (older) guard, a continuing session could add a first reach again. That is a possible small double count of single events, which I did not prove.
   - The mismatch stops the run with numbers only in the message. The workflow now prints notices and warnings before failing.
3. **Closed sets.**
   - The new log and annotation lines carry game ids only after the closed-set lookup succeeded, plus numbers, days and AWS error names. The exception is m5 (raw error messages).
   - No session id, IP or hash is written to a committed file or printed. The outbox (with session ids) is in runner.temp, is not uploaded, and `outboxPathProblem` refuses a path inside the repository. `telemetry/pending/` is gitignored.
   - Automated missions now use the closed set of their own version (summary.ts, `autoClosed`), which fixes a mismatch.
4. **Resend.**
   - At most one resend per batch. While the resend keeps failing, each 400 counts as one failure, and three failures stop reporting silently (bounded, no loop).
   - It does not drop events the old API accepts, except in the beacon path (m6). A refused batch still ends reporting silently after three failures, which matches the design.
5. **Workflow.**
   - Triggers: daily cron, manual dispatch (with `resume`), and a push to main touching telemetry/export-request.
   - The job runs only with `ref_name == main`, checks out the tip of main, and commits and pushes to `GITHUB_REF_NAME` (main) with `[skip ci]`. No paid model step.
   - The commit step runs only after the Export step succeeded, and the Export step exits non-zero on any failure, so a half-written tree is not committed.
   - The `resume` input reaches the script through env, not interpolation, and only "next-day" is accepted. Secrets come through the AWS action. For the account id see m5.
6. **Other.** The docs largely match the code, apart from the overstated heading (MJ1, MJ2). The permission probe covers deletes and the guard query; the PutItem for the private position runs before any file is written, so a refused put stops the run cleanly. The 25,000-row budget plus the settle window is consistent.

## Not read

- apps/web (no telemetry changes in the delta's file list).
- The rest of the runtime recorder.
- closed.ts, session.ts (the guard), calibration.ts, catalog.ts in full.
- aws.ts storage beyond the grep.
- docs/OPERATIONS.md.
- The bodies of most export tests (names only, plus the grouped-release test).
- The server telemetry route in full (only its doc comments and senderHash).
- The non-telemetry server and runtime changes in this range (references, republish, glass, etc.).
- I ran no tests and no typecheck.
