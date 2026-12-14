# Review: telemetry stream hand-in faab7687 (against release a93d2e8e)

Read with `git diff a93d2e8e...faab7687` and `git show faab7687:<path>`. Nothing was run.

## BLOCKER

None found.

## MAJOR

### M1. A new player talking to an old API loses finished stages and inflates drop rates (version skew on `stage_done.read`)
- Files: `packages/spec/src/telemetry.ts` (stage_done gains `read: Dur.optional()`, still `.strict()`), `packages/telemetry/src/record/quests.ts` `done()` (sends `read` once the host has fed any input), `packages/runtime/src/telemetry/transport.ts` (unchanged: no retry; stops after 3 non-2xx in a row).
- What is wrong: the API at a93d2e8e parses batches with the strict `TelemetryBatch` without `read`. It answers 400 to every batch that carries a `stage_done` with `read`. The site and the API deploy separately: the AWS deploy runs automatically on a push to `main`, and Vercel is deployed by hand with `scripts/deploy-vercel.sh`. In production the player posts to the same-origin `/api/telemetry`, which `next.config.ts` rewrites to the Lambda API. So whenever the new player is live and the API is old, those batches are rejected. That happens if Vercel is deployed first, if the AWS deploy fails or CloudFormation rolls back, or if the API is rolled back later while browsers still hold the new player. The loss is skewed, not random. A session's seq 0 (begin and first stage, usually no finish) is accepted and marked, but the later batches that carry finishes are refused. After three such refusals the transport stops for the session. In the files those sessions show as "reached, never finished", so `dropRate`, the drop-off lessons and quits move in the wrong direction. These are wrong numbers, not just missing ones.
- The other direction is fine: an old cached player talking to a new server omits `read`, which is optional and passes the strict schema. The bounds on `read` are fine: `Dur` is 0 to 86,400, zod rejects NaN and Infinity, and the export clamps it to the stage's `dt` (`closed.ts` `clamp(ev.read, dt)`).
- Nothing in the stream's docs (TELEMETRY.md, OPERATIONS.md, h-telemetry.md) says the API must be deployed first.
- Concrete case: Vercel is deployed from this commit while the AWS deploy of the same push is still running or fails. For that whole window, every batch with a finish is refused.
- Confirm: at a93d2e8e, `parseTelemetryBatch` on `sampleTelemetryBatch` with one `{e:"stage_done",...,read:1}` event returns null. Alternatively, in a93d2e8e's `telemetry.test.ts`, post that batch and expect 400.
- Fix: write the order down as a release rule (AWS deploy finished and `/api/health` checked before the Vercel deploy), or have the recorder send `read` only once the server says it accepts it, for example through a health field.

### M2. Successive committed exports reveal one person's play by difference; the hand-in widens it (pre-existing pattern, unsure if in scope)
- Files: `packages/telemetry/src/aggregate/summary.ts` `missionRows` (new per-mission and per-stage `failed`, `abandoned`, `stuck`, `reached`, `finished`, `medianS`), `export.ts` (a game file is rewritten whenever the game is touched), `.github/workflows/telemetry-export.yml` (one commit per day).
- What is wrong: the floors (3 people for a file, 5 people and 3 games for "ok") gate whether a game's file exists. They do not gate the daily change. Once a game is over 3 people, a day on which exactly one session arrived produces a commit whose diff of `games/<id>.json` is that one session. The diff shows which stages it reached and finished, its falls, its boss attempts, its heat-grid cells and hotspots, and now also which mission stage it failed or gave up at and how often. Every version stays in git history. `state.json` and each game file's `cursor` also commit the arrival minute of the last batch read (`<13-digit minute ms>#<random>`), which dates that play. Nothing ties it to an identity, but a game's creator who knows who played that day can read off that person's play.
- The pattern predates the hand-in for stage rows and the heat grid. The hand-in adds the mission rows to it. I flag it because the brief asks about differences between runs. The owner has to decide whether this breaks "never personal".
- Confirm: in `export.test.ts`, run two exports where the second reads a single session of a promoted game, then diff the two `games/<id>.json` texts. Every changed count is that one session's.
- Possible fixes: publish a game file's change only once at least the floor of new people has arrived since the last written version (hold the rest in the pending store), and drop the minute from the committed cursor (commit an opaque cursor; keep the key private).

## MINOR

### m1. The per-game "automated play" line also signals people's play, and prints single automated sessions under the floor
- File: `packages/server/src/telemetryExportRun.ts` (the `for (const a of report.auto)` loop), `packages/telemetry/src/aggregate/export.ts` (`auto` built over `touched`).
- What `<game>` is: `parsed.data.g`, which the schema restricts to `^[a-z0-9]{8,32}$`. It is listed only for batches whose `closed` set loaded from that game's published bundle (`closedFromStorage` returns null for a game or version not published), and only for games in `touched` (batches admitted this run). A client therefore cannot make the line name a game that does not exist. It cannot inject a newline or `::` either: the line holds that id and four integers. That part is sound.
- Leak 1: `touched` holds every game with an admitted batch this run, people's batches included. The line prints "all runs so far" totals for any touched game that has *any* automated history, even when only people's batches arrived. So the appearance of the line in a run's annotations says "this game, still under the people floor, was played between these two runs". The workflow annotations show this to anyone who can read the repository's Actions.
- Leak 2: `auto` is a label the client sets (`navigator.webdriver`). One person whose browser reports automation gets their batch, session, win and stage counts printed for a game, at n = 1. The committed `automated` section needs 3 automated sessions; this line has no floor.
- Confirm: in `hostile.test.ts` "automated play", export a second batch set that contains only a people's session of `botonlygame1`. `report.auto` still lists the game.
- Fix: list only games with automated batches in this run (`a.batches` changed), and consider a floor of 1+ runs or just the delta.

### m2. The `automated.missions` rows use the people's version's closed set
- File: `summary.ts` `automatedOf(av, opts.closed)` with `opts.closed` from `export.ts` `shown = (withheld ? null : hv) ?? autoView(...) ?? hv`.
- What is wrong: when people's play is shown, `closed` is the closed set of the people's version, and the automated section lists that version's missions. If the bots played another version, for example a newer one in the same epoch, missions only that version has are missing from the automated rows, and stage lists can differ.
- Confirm: synth a game with people on v1 and auto on v2, where v2 adds a mission; check `automated.missions`.

### m3. Docs say a dispatch on another branch is a dry run; it does not run at all
- `.github/workflows/telemetry-export.yml` header ("A manual dispatch on another branch is therefore safe and shows in its log what an export would do") and `docs/OPERATIONS.md` line 195 ("A manual dispatch on another branch is a dry run"). The job has `if: github.ref_name == 'main'`, so on another branch nothing runs.
- Safe as code, but the text is stale. One edge: a tag named `main` passes the job `if`. It then runs as a dry run, because the write flag and both later steps test `github.ref == 'refs/heads/main'`. That is harmless.

## NOTES

- **N1. Export run: order, races, cursor.** I traced the outbox order and found it sound.
  - A failed push skips Apply, because the implicit `success()` applies. The next run starts from the committed cursor with the untouched pending entries (whose `seen` still guards them) and the old guard, so it makes the same export again. `telemetryOutbox.test.ts` tests this.
  - A queued run checks out the SHA from its trigger time, before the previous run's telemetry commit. It then reads from the old cursor against the private state the previous run applied, and its `git pull --rebase` conflicts on `state.json`. The step fails and Apply is skipped. This is safe, but it produces a red run after a back-to-back schedule and request.
  - A failed Apply after a good push loses under-the-floor games' batches for that run (documented). The outbox dies with the runner, so "applying again is safe" cannot be used in CI. A re-run of the job checks out the old SHA and fails on rebase.
  - The cursor is monotonic: rows are read in key order, and the walk breaks at the first unsettled row.
- **N2. Time limits (pre-existing).** `runExport` has no bound on rows per run, and the job has `timeout-minutes: 20`, which the new Apply step now shares. A backlog larger than one run can read (first run over 90 days of retention, up to 20,000 batches a day, or a long outage) times out before anything is committed. The cursor never moves, so every later run times out the same way. A per-run row budget that stops at a cursor would fix this.
- **N3. Storage calls added** (`packages/server/src/storage/aws.ts`): `putTelemetryGuard` makes a Query on `pk = telguard` (keys only, ConsistentRead), PutItem for `chunk#NNN` and `state`, and DeleteItem for stale chunks. `getTelemetryGuard` makes a Query with ConsistentRead. Only the export script and the commit script call them. Both run in GitHub Actions with the repository's AWS keys, not under ApiRole or WorkerRole, so nothing in `infra/stack.yaml` has to allow them. The route's calls (`addToCounter` and `getCounter` = UpdateItem and GetItem) and `putTelemetry` are unchanged and already covered by ApiRole. The WorkerRole change (adding `${Table.Arn}/index/gsi1`) matches the adapter's only `IndexName`. No new S3 call. `iam.test.ts` checks indexes only, as stated, and checks no actions.
- **N4. Route reorder** (`packages/server/src/telemetry.ts`). The caps are enforced where the docs say: 2 human or 40 auto sessions per sender per game per day, 300 human or 200 auto per game per day, 6,000 batches per game per day, 20,000 a day, seq ≤ 399 by schema plus the `telsq#` mark. The sender's session counter is spent before the per-game and global caps. A person whose first batch is then dropped by those caps loses the day's `newSender` bit for that game, because their next session has n = 2. This is an undercount, the safe direction.
- **N5. Floors against one caller (pre-existing, acknowledged in the route header).** If `TrustForwardedFor` is on, or the API origin is reached directly, a caller can present a new address per request. The 3-people, 5-people and 3-games floors are then bounded only by the per-game cap of 300 human sessions a day. I did not check the production value of the stack parameter.
- **N6. Session guard.** `missionOk` advances the per-mission counters before `upTo("mission", cap)` can refuse, so a refused event still uses a per-mission slot. This is harmless. Once a session reaches `SESSION_CAPS.keys` (600), its `end` is no longer admitted (`once` fails), so that session's win or loss is lost. Only a hostile or extremely long session reaches it.
- **N7. Private outbox.** It is written under `$RUNNER_TEMP`. The export script refuses a path inside the repository. Apply deletes it on success. It is never uploaded, and no line prints its content: error lines print only an op name or the cursor. `export.log` and `apply.log` sit in the checkout root but `git add -A telemetry` does not take them. Sound.
- **N8. Determinism.** Mission rows come in spec order from the closed set. `report.auto` is sorted. `readingByDifficulty` iterates in `DIFFS` order. `stableJson` writes every committed file. The only clock values are `generatedAt` and `lastExportAt`, plus the cursor minute (see M2). The `game.sample.json` fixture pins the shape. Sound.
- **N9. Out of scope, seen in passing.** `logs-request.yml` "record" prints a stored build record (a creator's game as written) gzip+base64 into an Actions log. The workflow comment warns about this, but logs are as visible as the repository.

## Tests

- There are good new tests for:
  - the outbox: no write during the export, same writes in order, applied twice, stale outbox refused, dry run
  - the guard's key and legacy migration (local and AWS)
  - the route reorder (1,000 sessions from one address spend 2 per-game sessions)
  - mission rows, mission lessons and floors
  - reading time (recorder, clamp, calibration floors)
  - one session flooding mission events
- The `dropped` counts in `hostile.test.ts` went up (11 to 12, 36 to 39) because mission events naming a stage the quest does not have are now dropped. The test asserts that the event is gone, so this is not a loosening.
- Behaviours with no test that would fail without them:
  1. The text of the per-game "automated play of ..." log line, and that it appears only for games with automated play. `report.auto` is tested; the line `exportTelemetryRun` prints is not.
  2. The export script's refusal of a `TELEMETRY_PRIVATE_OUTBOX` inside the repository (`scripts/telemetry-export.ts`).
  3. The workflow's Apply step being skipped after a failed commit step. This is YAML and cannot be tested in vitest, but nothing checks the `if` either.
  4. Compatibility of a new batch with the previous server (M1). No test can cover this without the old schema; a release rule is the answer.

## Read and found sound

- `packages/server/src/telemetryOutbox.ts`
- `packages/server/scripts/telemetry-export-commit.ts`
- `packages/server/src/storage/local.ts`, `types.ts` (changed parts), `iam.test.ts`
- `packages/telemetry/src/aggregate/acc.ts`, `closed.ts` (changed parts), `calibration.ts` (changed parts), `lessons.ts` (changed parts)
- `packages/telemetry/src/record/quests.ts`, `recorder.ts`, `counters.ts` (changed parts)
- `packages/server/src/telemetryOutbox.test.ts`
- `infra/stack.yaml` (changed part)

## Not read

- `packages/telemetry/src/aggregate/testing.ts`, `fixtures/game.sample.json`, `fixtures/calibration.sample.json`, `session.size.test.ts` and `missions.test.ts` bodies (names only), `recorder.test.ts` bodies
- `record/testkit.ts`
- `docs/feedback/*` beyond grep
- `telemetry/README.md`
- `scripts/ops/read-build-record.sh`
- `infra/ops-request.json`
- the pipeline's consumers of the new calibration fields
- `senderHash` (IPv6 handling)
