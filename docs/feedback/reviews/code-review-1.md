# Code review 1: who may change a game after it is made

2026-12-14, 08:05 UTC. An independent reader went through the merged revise, controls and publish code on the integration branch at `9fa27ed1` (compared with production at `b9869a3`). It read code only; none of the sequences below was run. The lead checked the six major findings against the code before ruling (each one holds as described).

No way was found for someone without a game's edit token to revise it, change its controls or read its edit history. Six major findings, ten minor.

## Rulings

"M1" means it is fixed and tested before Milestone 1 goes to `main`, or the feature it belongs to ships switched off.

| # | Finding | Owner | Ruling |
|---|---|---|---|
| 1 | Every published revision drops the game's saved controls, and the human playtest report | E (with D, G) | Accepted, M1. The shared finishing function applies `input.controls ?? previous.spec.controls` and carries or recomputes `bundle.human`. A test in the revise package, and a step in the browser flows: set controls, revise, the bindings are still there. |
| 2 | Neither a revision nor a controls save uses the stale-writer check; they can overwrite each other and a re-balance | E, D | Accepted, M1. A revision stores the version it started from and passes it as `expectedVersion`; `stale` ends as superseded and is not counted. A controls save passes `expectedVersion` and answers 409 with a plain "the game changed while you were saving, reload" message. Tests for the three sequences in the report. |
| 3 | Game record writes are conditioned only on the version number and reads are eventually consistent, so the edit count and history can be rolled back, by a race or with no attacker at all | F (storage and publish), E (count) | Accepted, M1. `getGame` reads consistently in the AWS adapter. Every write of the game record goes through one conditional path with a write counter that each write increments and conditions on; the local adapter does the same under its lock. The edit count changes by a conditional update. Tests with two interleaved writers holding an old copy. If this is not proven by the freeze, the revise route ships switched off. |
| 4 | A controls save changes the spec hash, so every player's browser save of that game is rejected and then overwritten | D | Accepted, M1. D's `91040d2` (the save hash leaves controls out; an unchanged save publishes nothing) is the fix and goes in with D's hand-in. A revision starting players afresh stays the stated rule. `docs/OPERATIONS.md` is corrected where it says saves are kept per version. |
| 5 | Only a published revision counts toward the three; attempts that never publish are capped only per day; revisions pass no per-address limit; revision jobs record no failure class | E (with F's `classifyFailure`) | Accepted, M1 for the count, M2 for the address cap. Count at the route with a conditional increment when the job is created; give the edit back only when the job ends `failed` and its failure is classed model, timeout, storage or internal. At most nine revision jobs may ever start for one game (three counted, six given back), then the drawer says editing is not working and to make a new game. Revision jobs started from one address in a day are capped at three times the daily game limit, so the owner's one number scales both. The access code is not asked again: the edit token shows the creator was allowed in. **Counting set, final (08:15 UTC):** counted are published, unchanged and unproven; not counted are refused and unsupported (turned away at the pipeline's first step, before any edit work), superseded, and a job ended by an engine or provider fault. `REVISION_COUNTED` is the one place the set is written; the drawer says when an edit was not counted and why. A refused prompt is never reworded, split or sent again by the code. |
| 6 | The ops workflow gives the production keys to every step including dependency install; `publishDrafts: "apply"` and `deleteGames` run again on every later push; `--only` is cut off after 500 drafts; the docs contradict each other on publishing drafts | F | Accepted, M1 (it runs with the repository's secrets on `main`). Keys only in the `env` of the steps that call AWS. The workflow acts only on what changed in this push compared with the commit before. Publishing all old drafts needs the count from the dry run as a second key, so it cannot happen by a leftover line. `--only` is applied before the limit. `docs/OPERATIONS.md` says one thing: old drafts stay private unless the owner runs the back-fill. The `v1` trigger is the owner's existing set-up and stays; it is named in the final report. |
| m1 | A controls save on an old draft overwrites the record unconditionally | D | Accepted, M1: the conditional write. |
| m2 | The revision lock can be given back twice (a slow job declared stale, a launch that threw after it was accepted) | E | Accepted, M1: release once, recorded on the job; a job declared failed cannot turn back to done. |
| m3 | A dead worker's lock is cleared only by a GET | E | Accepted, M1 (E's `activeRevision` in the revise route does this; hand it in). |
| m4 | Controls saves are unlimited and each is a new version | D | Accepted, M1: a daily cap per game, and nothing is published when nothing changed (already in `91040d2`). |
| m5 | The edit token is accepted in the query string | E, D | Accepted, M2: the revise and controls routes take it from the header only; older routes keep what they accept so old links work. |
| m6 | A revision of a game confirmed 18+ may add a mature theme without a new confirmation | lead | Ruled as designed: the confirmation is the creator's age, as in the plan review. An unconfirmed game stays toned down, and the four limits hold for every revision. |
| m7 | Revisions skip the visual check | E, J | Noted for Milestone 2: the creator's page is open during a revision and could take the screenshots, once the "started" signal is in. Decide on round B's evidence. |
| m8 | After a revision the reference card describes the old content under the new version number | F | Accepted, M1 if reuse ships on, else M2: rebuild the card when a revision publishes. |
| m9 | The publish function's settle step can overwrite `revisingJobId` | F | Covered by ruling 3. |
| m10 | The docs give the worker limit as 600 s; the stack says 900 | F | Accepted: correct the doc. |

## The report as written

### Critical

None found. Nobody without a game's edit token can revise it, change its controls or read its edit history (see "Checked and sound").

### Major

**1. Every published revision drops the game's saved controls (question E).**
- `spec.controls` is written in one place only: `applyControls` in `packages/pipeline/src/run.ts:277`, which is the new-game path.
- The revision pipeline rebuilds the spec from its sections: `packages/pipeline/src/revise/run.ts:169-192` (`sectionsOf` → `decompile` → `build`).
- `decompile` (`packages/pipeline/src/compile/decompile.ts`) carries no `controls`. `carryOver` (`revise/pin.ts:112`) carries only the mature tag and gore.
- Nothing in `packages/pipeline/src/revise/` mentions controls. The bundle is published as is (`revise/run.ts:265` → `server/src/jobs/revise.ts:88`).
- Sequence: create a game with controls set on the design sheet, or `POST /controls` → `POST /revise` → the new version has no `spec.controls`.
- The diff lines won't mention it, and the tests use the fake pipeline, so nothing catches it. The revision also drops `bundle.human` (`revise/run.ts:265`).
- Smallest fix: in `runRevisionDetailed`, before building `bundle`, set `after = applyControls(after, before.controls)`. Add a test to `confined.test.ts`.

**2. Neither a revision nor a controls save uses the stale-writer check, so they overwrite each other and a re-balance (question C).**
- `expectedVersion` is passed only by `republish.ts:63`. It is missing at `jobs/revise.ts:88` and `controls/save.ts:57`.
- Sequence A (controls lost): revision starts and reads the bundle at vN (`jobs/revise.ts:113`) → creator saves controls, vN+1 → revision publishes vN+2 from the vN base. The controls are lost (and would be anyway, per #1).
- Sequence B (a counted edit is silently undone): the controls handler reads the record at vN (`handler.ts:380`). A revision then publishes vN+1. `newestBundle` loads vN, because it uses the stale `game.version` (`save.ts:20`), and publishes vN+2 with the vN content. The revision's content is gone, but `revisions.used` and the history say it is live.
- Sequence C: republish publishes a "rebalanced" vN+1 while a revision is running → the revision publishes over it with no check.
- Atomicity: the version claim itself is atomic in AWS. It is a conditional `PutCommand` on `ver` (`storage/aws.ts:112-133`), and the stale check compares against the same value. The defect is that callers don't pass `expectedVersion`.
- Fix: store the version the revision starts from on `job.revision` and pass it as `expectedVersion`; treat `stale` as superseded (not counted). In `saveGameControls`, pass `expectedVersion: game.version` and map `stale` to 409.

**3. Writes to the game record check only the version number, and AWS reads are eventually consistent, so the edit count can be rolled back (questions B and C).**
- `putGameIf` conditions only on `ver` (`aws.ts:123`). The writes that change `revisions` and `revisingJobId` never change `ver`: `updateGame` (`jobs/revise.ts:38-47`) and the route's write (`handler.ts:328-329`).
- So any writer holding an older copy of the record at the same version wins: `publishVersion` spreads `...cur` (`publish.ts:133`); its settle step rewrites the claimed copy (`publish.ts:167-169`); the route writes `{...fresh, revisingJobId}`.
- `getGame` uses a plain `GetCommand` without `ConsistentRead` (`aws.ts:93-95`).
- Sequence 1, which needs only the edit token, free and repeatable: revision #3's `publishVersion` claims and settles vK+1, record still `used: 2` (`jobs/revise.ts:88`). A `POST /controls` sent at that moment reads that record (`used: 2`). The worker writes `used: 3` with the condition `ver = K+1` (`jobs/revise.ts:98`). The controls claim with the condition `ver = K+1` succeeds and writes `used: 2`. History entry 3 is erased. A fourth revision is accepted. Controls saves are free and unthrottled, so a script can hammer them around each revision's end.
- Sequence 2, no attacker needed: the worker writes `used = n`, then gives the lock back (`jobs/revise.ts:149`). The client then sees "done". The creator sends "revise again" at once. The route's read "under the lock" (`handler.ts:303`) is eventually consistent and can return the pre-`withRevision` copy. `overLimit` passes. The route's conditional write (`handler.ts:329`, same `ver`) puts the old `used` back. The new job gets the same `n`, and `apply`'s check (`jobs/revise.ts:63`) passes.
- The "hard limit" re-check in `apply` is a separate read followed by a publish with no condition, so it isn't atomic either.
- Fix: add a write counter (`rev`) that every record write increments and conditions on, and use `ConsistentRead: true` in `getGame`. Better still, make the count change an `UpdateCommand` that sets `used` with the condition `used = n-1`.

**4. Saving controls (or any new version) wipes every open-world player's browser save (question F).**
- `SaveSlot` keys saves by game id only (`packages/runtime/src/player/saves.ts:43`). It rejects a save whose `specHash` (a hash of the whole spec, line 31, including `controls`) differs from the running game's (line 88).
- On the next write the old save doesn't parse, so it is not kept as the backup and is overwritten (lines 124-131).
- `contentVersion`, which exists so that a controls save keeps play data, is used nowhere in the runtime or the web app (grep: only `spec/src/api.ts`).
- Sequence: a player has a save at vN → the creator saves controls → vN+1 → the player reloads: no Continue, and their first save destroys the old one. Unlimited controls saves make this repeatable.
- For revisions this is the stated policy (`apps/web/lib/revise.ts` `FRESH_START`). But `docs/OPERATIONS.md:131` says saves are "one slot per game and version", which the code does not do.
- Fix: leave `spec.controls` out of `specHash` (or hash the spec without it), and key saves by `contentVersion`.
- A player in the middle of the old version keeps playing it: the bundle is fetched once, and `games/<id>/v<n>/` is immutable and never deleted except by `deleteGames`. No route or page loads an old version; `/g/<id>` always gets the newest.

**5. What counts toward the three edits differs from the lead's ruling, and failed attempts have no lifetime cap (questions B and D).**
- What counts today: only a revision that publishes. `withRevision` sets `used = n` (`jobs/revise.ts:52`), called only after a successful publish (line 98).
- Not counted: `refused`, `unsupported`, `unchanged`, `unproven` (bots could not prove it), `failed`, `superseded`, launch failure and a stale-killed job. This is the team's recorded decision (`docs/feedback/streams/e-revise.md:48`, `spec/src/revision.ts:23,54`).
- Under the ruling, `refused`, `unsupported`, `unchanged` and `unproven` should count; only `failed` from a fault should not.
- The only other limit is `attemptsPerDay = 8` per game per UTC day. It is incremented under the lock, before the content check, and also when the check fails on a provider error (`handler.ts:306`).
- Consequences: a game whose edits never publish can run 8 paid revisions (full playtests) every day, forever. No per-IP limit and no access code apply (`handler.ts:280-298`). Turning the access code on to stop abuse does not stop holders of existing tokens. The global spend cap is the only bound. When it is reached it blocks every creator.
- Revision jobs never set `Job.failure` (only `runJob` calls `classifyFailure`, `jobs/run.ts:139`). The server therefore records nothing that tells an engine or provider fault apart from other `failed` endings, which the exemption needs.
- Other counting paths: the client cannot send a count; only `prompt` and `editToken` are read. Controls saves and republish never count. A request refused by the route's check (422) uses one daily attempt but no edit.
- Fix: count at the route, with a conditional increment when the job is created. Refund only when the outcome is `failed` and the error is classified as model, timeout, storage or internal (reuse `classifyFailure` on revision jobs).

**6. The ops workflow exposes the production AWS keys widely and can publish creators' private drafts (questions G and I).**
- `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` are set at job level (`ops-request.yml:35-37`). Every step therefore gets them, including the third-party actions and `pnpm install --frozen-lockfile` (lines 91 and 106), where any dependency's install script can read the production keys. Fix: set them in `env:` only on the steps that call AWS, and install with `--ignore-scripts`.
- The workflow also triggers on the old `v1` branch (line 21) with the same production secrets.
- `"publishDrafts": "apply"` publishes every old private draft (up to 500, from a table scan) to the public gallery as v1 (`backfill.ts:25-45`, reason `backfill`). Those creators chose not to publish. `docs/OPERATIONS.md:118` says "No draft is published on anyone's behalf", while line 122 documents this tool. The default is not dry-run when the key says "apply"; the script's own default is dry-run. The key stays in the file, so every later push to `ops-request.json` runs it again and publishes any remaining drafts.
- `deleteGames` also runs again on every push for every id still listed. Re-deleting an already deleted id does nothing, so that repeat is harmless as long as ids are never reused.
- Fix: have the workflow act only on keys that changed in this push (diff against `HEAD^`), or require a one-time `requestId`.
- Shell injection: none found. Values reach the shell through `env:`, never `${{ }}` inside `run:`. `MODE`, `ONLY` and `IDS` are regex-checked before use; the Bash `=~` anchors don't match inside newlines. The `deleteGames` ids are regex-checked.
- Small injection points: a `note` with newlines can emit extra `::workflow commands` (line 47). An array value containing a newline can add extra keys to `GITHUB_OUTPUT` (lines 67-71). The keys that matter are written afterwards or validated, so no effect was found. Both need push access to `main`, which already allows editing the workflow.
- `--only` is applied after the 500-item limit (`backfill.ts:25-26`), so a listed id beyond the first 500 drafts is silently skipped.

### Minor

- **Controls save on an old draft overwrites the record unconditionally.** `save.ts:52` uses `putGame`. If it races `publishDrafts` or a manual publish, it can set `published` back to false at version 0 and drop the game from the gallery. If it races a draft's revision, it can erase `revisions.used`. Fix: use `putGameIf(draft, game.version)`.
- **The lock can be given back twice.** `failStale` (`handler.ts:246-263`, through `revisionInfo` → `endRevision`) releases the lock of a slow but still-alive job. The worker then releases again (`jobs/revise.ts:149`), because `host.job.revisionLock` is still set. The counter goes to -1 and blocks revisions for the rest of that 20-minute window. The worker's final `host.update` also flips the job from failed back to done, and a second, concurrent paid revision becomes possible. The same double release happens if `launcher.launch` throws after Lambda actually accepted the invoke (`handler.ts:339-345`).
- **A dead worker's lock is cleared only by a GET.** The revise route (`handler.ts:297`) does not run the stale-job cleanup that `GET /api/games/:id` with the token runs. A direct POST can therefore get 409 for up to 40 minutes. Not permanent: the time-bucket key always clears it.
- **Controls saves have no rate limit or spend cost** (`handler.ts:378-386`). Each one is a new version: a full bundle copy in S3 plus a reset of players' saves (#4). It is also the cheap lever used in #3.
- **The edit token is accepted in the query string** (`?editToken=`, `handler.ts:58`), so it can end up in access logs or a Referer. This predates the merge; the web app uses the `x-edit-token` header.
- **New mature themes need no new confirmation.** A revision of a game made with the 18+ confirmation writes newly asked-for themes plainly (`revise/run.ts:79-83`). The route ignores `checked.themes` (`handler.ts:308`). This matches the plan-review rule.
- **Revisions skip the visual check** (`jobs/revise.ts:107`). Static checks, playtests, repair, content review and the "never worse" check do run (`revise/run.ts:192-253`), in the same order as for a new game.
- **After a revision the reference card describes the pre-revision content but carries the new version number** (`publish.ts:180-190`; `apply` passes no `reference`).
- **The settle step can overwrite `revisingJobId`** set by the route between a publish's claim and settle (`publish.ts:169`). It shows up as a missing `activeJobId`; the lock itself stays held.
- **Docs disagree with the code on the worker time limit.** `OPERATIONS.md:135` says 600 s; `infra/stack.yaml:424` says 900, and the lock and stale-job logic assume 15 minutes.

### Checked and sound

- **Authorisation.** Revise, controls and publish each load the game named in the URL and require its token. `tokenMatches` compares SHA-256 hashes with `timingSafeEqual` and caps length at 200 (`util.ts:23-28`). Tokens are 192-bit random. Only the hash is stored, on both the game and the revision job. `publicJob` strips `editTokenHash`, `ip`, `revisionLock` and `controls`. `publicGame` lists its fields one by one (no `jobId`, `editTokenHash` or `revisingJobId`). Revision history and prompts are returned only with a matching token. API responses are `no-store`. A token is echoed back only to a caller who presented it. `GET /api/jobs/:id` needs no token (as before): anyone holding a job id can read its prompt and `failure`. Job ids are 80-bit random and are given out only to the creator (revision job ids only through `activeJobId` to the token holder).
- **No client-trusted values.** The server ignores any client-sent count, version or flag.
- **Content checks.** A revision prompt is length-checked (400 characters, `validate.ts:131`). It goes through `checkNotes`, which runs intake's moderation and small-model check (`pipeline/src/plan.ts:148-156`), and through triage and content review in the pipeline. A game not confirmed 18+ stays toned down (`revise/run.ts:82`, `game.mature` is set only on confirmation in `jobs/run.ts:116`). The spend cap is checked and the worker's spend is recorded (`host.ts:88-92`).
- **No refusal workarounds.** No code rephrases, splits or retries a request after a refusal. A refusal ends as `refused`; the only retry is a contended publish (`jobs/revise.ts:86-96`).
- **`Job.failure`.** It holds only the stage, an error class name (letters only, at most 40), an HTTP status, issue codes (matched by a strict regex prefix), a kind and seconds. No message, prompt, host or stack (`jobs/failure.ts`). Full errors go only to `console.error`; no token or prompt is logged by server code.
- **Publishing.** Version claims are atomic in both adapters (`local.ts:109-115` under a per-game lock). Old drafts stay private for every reason except "manual" and "backfill" (`publish.ts:118`). Versioned files are written only by the process that claimed that version.
- **Lock.** Atomic counters with consistent reads. A worker that dies cannot block revisions for more than about 40 minutes. Lambda async retries are 0 (`stack.yaml:457`). Errors on the route give the lock back (`handler.ts:333-336`).
- **Republish.** Dry run by default; uses `expectedVersion`; ids are regex-checked in both the workflow and the script.
