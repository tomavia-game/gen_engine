# Stream E: revise a game after it is generated

Branch `claude/dazzling-turing-xmvez6-revise`. Budget share: $12. Request 3 in [../../FEEDBACK.md](../../FEEDBACK.md).

## Goal

"Have it where a user can revise a game after it is fully generated too, which will edit the code in place and let the user know when the edits are done, have max 3 edit prompts per game after generation for now."

A game here is a spec, not code, so "in place" means: the same game, the same address, a new version made by changing the parts of the spec the request points at. A revision ships only when the bots have proved the changed game, exactly like a new one.

## What exists today (starting points; check them)

- The plan review already revises a plan from a creator's change request (`runPlan` with `planChanges`, `packages/pipeline/src/plan.ts`, `stages/plan-state.ts`), and `checkNotes` checks creator text against the content limits.
- Repair already edits authoring sections and merges model replies by id (`packages/pipeline/src/stages/repair.ts`, `open-repair.ts`); `decompile` turns a spec back into authoring sections (`packages/pipeline/src/compile/`). The ladders (`stages/repair.ts`, `open-ladder.ts`), the tidy and text passes, and `PipelineOutput.changes` exist for a build and should serve a revision too.
- Server: routes in `packages/server/src/handler.ts`, the job runner in `jobs/run.ts`, the seam in `pipeline/index.ts` with the fixture pipeline in `pipeline/fake.ts`, storage adapters in `storage/`. Publishing copies a draft to `games/<id>/v<n>/`; the creator holds an edit token in the browser (`apps/web/lib/creator.ts`).
- The play page: `apps/web/app/g/[id]/page.tsx`, `apps/web/components/play/`.

## Deliverables

1. **Contract** (additive; types in a new `packages/spec/src/revision.ts`, single optional fields elsewhere): `RunRevision` beside `RunPipeline` on the pipeline seam; `POST /api/games/:id/revise { editToken, prompt }` returning a job; the job says it is a revision of which game and which number; the game record carries how many revisions were used, the limit, and a short history (when, the request, the version it made, what changed). The limit of three and the prompt length are constants in `@gen/spec`, shared by the server and the web app.
2. **The revision pipeline**: read the request against the current game; refuse what breaks the content limits (as notes are refused); sort it into what it touches (text and dialogue, difficulty and balance, enemies and bosses, items and shops, missions and quests, regions and districts, look and music; several at once is normal); decompile; have the model rewrite only the sections it touches, merged by id; compile; verify with playtests; repair with the existing ladders; resolve art for new slots; produce a bundle and a plain list of what changed. Keep everything the request did not ask to change: names, story, places, art choices, seed unless the change needs another.
3. **Never ship a worse game.** If the revised game cannot be proved, the current version stays and the creator is told why in plain words, with what they could ask for instead. A request the engine cannot do (a kind of game it does not make, a mechanic outside the vocabulary) is answered the same way, at once, without spending the attempt. Decide and document whether a failed attempt counts against the three; the default is that only a published revision counts.
4. **Server**: the route, the limit enforced under concurrency (two requests at once must not both pass), the spend guards that apply to new games, a revision job that runs on the worker within its limits, and the new version published through stream F's publish function.
5. **The play page** for the creator: a Revise box with the count left ("2 of 3 edits left"), the request's progress, and a clear notice when it is done: a banner on the page, the tab title, and a browser notification when the creator allowed one. Then the new version loads. A short history shows each edit and what changed. Players who are not the creator see none of it. Say plainly that a new version starts players fresh (open-world saves are per game and version).
6. **Tests and proof**: handler tests with the fixture pipeline (limit, token, concurrency, refusal); revision tests on the four fixture games with a fake model; one real-model round on a handful of requests of different kinds against stored games, with what happened written in this doc.

## Interfaces

- **F (gallery)** owns the publish function and automatic publishing; build against its shape from the first day and merge its branch as soon as the lead integrates it.
- **D (controls)** saves creator controls as a version without a model call; share one creator area on the play page with D.
- **G (difficulty)** will want "make the boss easier" to work well: a balance-only revision should re-run the balance step for the chosen difficulty and not rewrite the game.
- **A (evals)** will measure revision success per model; keep the revision's result record typed and small.

## Acceptance

- In the web flow with the fixture pipeline: make a game, revise it three times, see each notice, see the fourth refused with a plain message, and see the history. Checked in a headless browser.
- A revision that fails verification leaves the published version untouched (test).
- Real-model round: at least six requests across kinds; for each, what changed, what was kept, time and cost.

## Notes and log

### Design (2026-12-14, first hour)

**The contract** is `packages/spec/src/revision.ts` (new) plus three single additions elsewhere: `Job.revision?: JobRevision`, `GameRecord.revisions?: RevisionInfo`, and `export * from "./revision"` in `index.ts`. The seam function is `RunRevision = (input: RevisionInput, host: PipelineHost) => Promise<RevisionOutput>`; the server reaches it through `PipelineImpl.runRevision` in `packages/server/src/pipeline/index.ts` (the fixture pipeline gets one too). Constants: `REVISION_LIMITS` (`perGame: 3`, `promptChars: 400`, `attemptsPerDay: 8`). A game without `revisions` and a job without `revision` behave as before.

**How a request ends** (`RevisionOutcome`): `published`, `refused` (content limits), `unsupported` (the engine cannot do it), `unchanged` (the game already is that way), `unproven` (the changed game could not be proved), `failed` (our fault). Only `published` uses one of the three. Every other outcome leaves the game exactly as it was and tells the creator why, with what they could ask for instead (`JobRevision.suggestions`).

**Decision: a failed attempt does not count against the three.** Reason: the creator did not get an edit, and the owner's limit is on edit prompts that edit. To keep failed attempts from being repeated without end (each costs model calls), every request counts against `attemptsPerDay` (8 per game per UTC day) whatever its outcome, and the daily spend cap applies as for new games. The per-IP games-per-day slot is not taken (a revision is bounded per game, and the game already took a slot); the access code is not asked for again (the edit token is proof of the creator who passed it).

**The route.** `POST /api/games/:id/revise { editToken, prompt }`:
1. 401 without a token, 403 with a wrong one, 404 for no game, 400 for an empty or too-long prompt.
2. 409 `revision_limit` when `used >= 3` ("You have used all 3 edits for this game."); 429 when the day's attempts are used up; 503 over the daily budget.
3. The lock (below); 409 `revision_running` when another revision of this game is in flight.
4. `checkNotes(prompt)` in the request, as for design-sheet notes and plan changes: a refusal is a 422 with the reason, costs no attempt of the three and releases the lock.
5. A job is written (`status: "running"`, `revision: { gameId, n }`, `prompt`, the game's edit-token hash, the game's model choice) and the worker is launched. The answer is `{ job, game }`.
`GET /api/games/:id` returns `revisions` (used, limit, history, `activeJobId`) only when the edit token is presented in `x-edit-token`; anyone else gets the record as before.

**The limit under concurrency.** No storage interface change: the lock is an atomic counter (`Storage.addToCounter`, already atomic in both adapters). A request adds 1 to `revlock#<gameId>#<bucket>` where the bucket is the current 20-minute window; if the result is not 1, or the previous bucket's counter is above 0, it takes its 1 back and answers 409. The worker gives the lock back when the job ends. A worker that dies leaves a lock that stops mattering after at most two buckets (the counter is keyed by time, so nothing depends on DynamoDB's lazy TTL deletion). The hard guarantee is at publish: the worker re-reads the game and publishes only when `revisions.used === n - 1`; otherwise the result is dropped. So two requests at once cannot both pass, and even a leaked lock cannot produce a fourth revision.

**The worker.** `runJob` sees `job.revision` and calls `runRevisionJob` (`packages/server/src/jobs/revise.ts`): load the game and its current bundle (`draftKey`), call `pipeline.runRevision`, and on `published`: write the bundle, call stream F's publish function for a published game (for an old unpublished draft the draft is replaced and the game stays private), then write `revisions` (used + 1, a history entry with the request, the version and the changes) on the game record. On any other outcome the game record and its files are not touched; the job ends `failed` with the plain reason in `error` and `revision.outcome` and `revision.suggestions` set. It never throws.

**Publishing is stream F's function.** The revision job calls `publishVersion(deps, { gameId, bundle, reason: "revised", mature? })` from `packages/server/src/publish.ts` (stream F, merged into this branch at `0bcc11c` on 2026-12-14). It claims the next version with a conditional write, writes `games/<id>/v<n>/` and updates the record from the bundle. This stream writes no publish code of its own; it only adds `revisions` to the record afterwards. (The first plan, extracting today's handler into a function here, was dropped before anything was pushed.)

**The revision pipeline**: read the request against the current game; refuse what breaks the content limits (as notes are refused); sort it into what it touches (text and dialogue, difficulty and balance, enemies and bosses, items and shops, missions and quests, regions and districts, look and music; several at once is normal); decompile; have the model rewrite only the sections it touches, merged by id; compile; verify with playtests; repair with the existing ladders; resolve art for new slots; produce a bundle and a plain list of what changed. Keep everything the request did not ask to change: names, story, places, art choices, seed unless the change needs another.
3. **Never ship a worse game.** If the revised game cannot be proved, the current version stays and the creator is told why in plain words, with what they could ask for instead. A request the engine cannot do (a kind of game it does not make, a mechanic outside the vocabulary) is answered the same way, at once, without spending the attempt. Decide and document whether a failed attempt counts against the three; the default is that only a published revision counts.
4. **Server**: the route, the limit enforced under concurrency (two requests at once must not both pass), the spend guards that apply to new games, a revision job that runs on the worker within its limits, and the new version published through stream F's publish function.
5. **The play page** for the creator: a Revise box with the count left ("2 of 3 edits left"), the request's progress, and a clear notice when it is done: a banner on the page, the tab title, and a browser notification when the creator allowed one. Then the new version loads. A short history shows each edit and what changed. Players who are not the creator see none of it. Say plainly that a new version starts players fresh (open-world saves are per game and version).
6. **Tests and proof**: handler tests with the fixture pipeline (limit, token, concurrency, refusal); revision tests on the four fixture games with a fake model; one real-model round on a handful of requests of different kinds against stored games, with what happened written in this doc.

## Interfaces

- **F (gallery)** owns the publish function and automatic publishing; build against its shape from the first day and merge its branch as soon as the lead integrates it.
- **D (controls)** saves creator controls as a version without a model call; share one creator area on the play page with D.
- **G (difficulty)** will want "make the boss easier" to work well: a balance-only revision should re-run the balance step for the chosen difficulty and not rewrite the game.
- **A (evals)** will measure revision success per model; keep the revision's result record typed and small.

## Acceptance

- In the web flow with the fixture pipeline: make a game, revise it three times, see each notice, see the fourth refused with a plain message, and see the history. Checked in a headless browser.
- A revision that fails verification leaves the published version untouched (test).
- Real-model round: at least six requests across kinds; for each, what changed, what was kept, time and cost.

## Notes and log

### Design (2026-12-14, first hour)

**The contract** is `packages/spec/src/revision.ts` (new) plus three single additions elsewhere: `Job.revision?: JobRevision`, `GameRecord.revisions?: RevisionInfo`, and `export * from "./revision"` in `index.ts`. The seam function is `RunRevision = (input: RevisionInput, host: PipelineHost) => Promise<RevisionOutput>`; the server reaches it through `PipelineImpl.runRevision` in `packages/server/src/pipeline/index.ts` (the fixture pipeline gets one too). Constants: `REVISION_LIMITS` (`perGame: 3`, `promptChars: 400`, `attemptsPerDay: 8`). A game without `revisions` and a job without `revision` behave as before.

**How a request ends** (`RevisionOutcome`): `published`, `refused` (content limits), `unsupported` (the engine cannot do it), `unchanged` (the game already is that way), `unproven` (the changed game could not be proved), `failed` (our fault). Only `published` uses one of the three. Every other outcome leaves the game exactly as it was and tells the creator why, with what they could ask for instead (`JobRevision.suggestions`).

**Decision: a failed attempt does not count against the three.** Reason: the creator did not get an edit, and the owner's limit is on edit prompts that edit. To keep failed attempts from being repeated without end (each costs model calls), every request counts against `attemptsPerDay` (8 per game per UTC day) whatever its outcome, and the daily spend cap applies as for new games. The per-IP games-per-day slot is not taken (a revision is bounded per game, and the game already took a slot); the access code is not asked for again (the edit token is proof of the creator who passed it).

**The route.** `POST /api/games/:id/revise { editToken, prompt }`:
1. 401 without a token, 403 with a wrong one, 404 for no game, 400 for an empty or too-long prompt.
2. 409 `revision_limit` when `used >= 3` ("You have used all 3 edits for this game."); 429 when the day's attempts are used up; 503 over the daily budget.
3. The lock (below); 409 `revision_running` when another revision of this game is in flight.
4. `checkNotes(prompt)` in the request, as for design-sheet notes and plan changes: a refusal is a 422 with the reason, costs no attempt of the three and releases the lock.
5. A job is written (`status: "running"`, `revision: { gameId, n }`, `prompt`, the game's edit-token hash, the game's model choice) and the worker is launched. The answer is `{ job, game }`.
`GET /api/games/:id` returns `revisions` (used, limit, history, `activeJobId`) only when the edit token is presented in `x-edit-token`; anyone else gets the record as before.

**The limit under concurrency.** No storage interface change: the lock is an atomic counter (`Storage.addToCounter`, already atomic in both adapters). A request adds 1 to `revlock#<gameId>#<bucket>` where the bucket is the current 20-minute window; if the result is not 1, or the previous bucket's counter is above 0, it takes its 1 back and answers 409. The worker gives the lock back when the job ends. A worker that dies leaves a lock that stops mattering after at most two buckets (the counter is keyed by time, so nothing depends on DynamoDB's lazy TTL deletion). The hard guarantee is at publish: the worker re-reads the game and publishes only when `revisions.used === n - 1`; otherwise the result is dropped. So two requests at once cannot both pass, and even a leaked lock cannot produce a fourth revision.

**The worker.** `runJob` sees `job.revision` and calls `runRevisionJob` (`packages/server/src/jobs/revise.ts`): load the game and its current bundle (`draftKey`), call `pipeline.runRevision`, and on `published`: write the bundle, call stream F's publish function for a published game (for an old unpublished draft the draft is replaced and the game stays private), then write `revisions` (used + 1, a history entry with the request, the version and the changes) on the game record. On any other outcome the game record and its files are not touched; the job ends `failed` with the plain reason in `error` and `revision.outcome` and `revision.suggestions` set. It never throws.

**Publishing is stream F's function.** Until F's branch is integrated, `packages/server/src/publish.ts` holds `publishVersion(deps, game, keys)`: the body of today's `publishGame` handler moved into a function, which the handler and the revision job both call. It is the existing path extracted, not a second one; when F lands its function this file is replaced by F's and the two call sites adapt. Shape assumed: it takes the stored game and a finished bundle (or its draft keys) and returns the stored game with the next version.

**The revision pipeline** (`packages/pipeline/src/revise/`, entry `runRevision`):
1. *Read* (`triage.ts`, one small-model call): the request against a digest of the game gives the areas it touches, whether the engine can do it (`unsupported` with a reason and suggestions if not: another kind of game, a mechanic outside the vocabulary), and for difficulty requests a typed list of balance operations (target: the game, a boss, an enemy, a region; direction; one or two steps). Tiers and directions only, never numbers.
2. *Decompile* the current spec into authoring sections (`compile/decompile.ts`).
3. *Rewrite only what is touched* (`edit.ts`): each area maps to section keys (the same stage and key targets the repair stage uses). One mid-model call per stage or skeleton part, with the brief, the current entries, the digest and the request; the reply holds only the entries it changes or adds, plus a list of ids to remove; replies are merged by id (`mergeSection`), so everything the reply leaves out is kept as it was. Open-world sections (missions, sandbox, crafting, streets, wild) go the same way through the open-world section schemas. New prompt files only: no existing prompt, schema or compile path changes, so `identity.test.ts` is untouched.
4. *Balance-only requests* make no rewrite call: the operations are applied in code (the difficulty setting, enemy and boss tiers, and a bounded per-fight bias on the balance multipliers, constants in `tuning.ts`), then the balance step runs again. This is the path stream G's "make the boss easier" takes.
5. *Compile and prove*: `build` then `verifyAndRepair` with the existing ladders, the tidy and text passes and the content review; the seed is kept unless the ladder needs another.
6. *Never worse* (`accept.ts`): the revision is accepted only when the bot won (never a statically verified bundle), the ladder did not fall to the spine or last resort, and no region, main quest or story mission that the game had and the request did not ask to remove is gone. Otherwise the outcome is `unproven` with what the ladder had to cut, as the reason, and simpler requests as suggestions.
7. *Art* (`assets.ts`): every slot the old bundle resolved keeps its art unless the entity's look was changed; only new or changed slots are resolved (library first; no generated images in a revision for now, so a revision costs text calls only). The title card is kept.
8. *What changed* (`diff.ts`): a deterministic plain-word list from the two specs (added, removed, renamed, made easier or harder, text lines rewritten, places changed), plus what the ladder changed. If the list is empty the outcome is `unchanged`.
A no-op must be a no-op: decompile then compile of an unrevised game is checked to give the same spec on the four fixtures (test) and measured on stored real games; any drift found is fixed in decompile or reported in the diff, never hidden.

**The play page.** One creator area on the play page (`apps/web/components/play/creator/CreatorArea.tsx`, a drawer opened from the bar, shown only to the browser that holds the edit token) with sections; Revise is the first (`RevisePanel.tsx`), stream D adds its controls section beside it. The Revise section: "2 of 3 edits left", a text box with the character limit, the running request's stages (polled from the job), the done notice, and the history (each request with what changed). Done is announced three ways: a banner on the page with "Play the new version", the tab title, and a browser notification when the creator ticked "Tell me when it is done" (permission is asked then, never on load). The new version then loads in place. The panel says plainly that a new version starts players fresh. A running revision is remembered in the browser (`lib/creator.ts`) and reported by the server (`activeJobId`), so a reload picks it up.

**Order and workers** (Opus sub-agents, each in its own worktree, off the contract commit):
- W1 pipeline core: triage, the section rewrite and merge with removals, `runRevision`, the balance path, fake-model tests on the four fixtures, a CLI (`packages/pipeline/scripts/revise.ts`) for the real-model round.
- W2 pipeline edges: `diff.ts`, `accept.ts`, `assets.ts`, the no-op round-trip test and measurement on stored games.
- W3 server: the route, the lock, the job, `publish.ts`, the fixture pipeline's `runRevision` (hooks: "refuse", "impossible", "unproven", "explode"), handler tests (limit, token, concurrency, refusal, failure leaves the version untouched).
- W4 web: the creator area, the Revise panel, the API client and mock API, the notice, a headless-browser script for the acceptance flow.
The stream lead writes the contract, reviews and integrates, runs the real-model round and writes the results here.

### One function finishes a game (design review 1, ruling 1; proposed 2026-12-14, not built yet)

A revision must finish a game the way a new job does, so a revised game never loses the creator's saved controls, the human report, state slots or its reference card. Proposal sent to D, G, B and F: file `packages/pipeline/src/finish.ts` (new, mine; each of you owns the lines of your own step inside it):

    export interface FinishInput {
      run: Run;                       // stages/context.ts
      spec: GameSpec;                 // verified and repaired, after the content review
      report: VerifyReport;
      assets: { spec: GameSpec; resolved: ResolvedAssets };   // what AssetJob.finish or reviseAssets returned
      controls?: ControlsSpec;        // a new game: PipelineInput.controls
      previous?: GameBundle;          // a revision: the version being revised
      visual?: boolean;               // run the visual check (a new game; a revision skips it)
    }
    export async function finishGame(i: FinishInput): Promise<{ bundle: GameBundle; reference?: ReferenceCard; reuse?: ReuseNote; visual?: VisualResult }>

Steps, in this order, each a small exported function so it can be tested alone:
    1. bundle = { spec, assets, balance: report.balance }                       (as run.ts today)
    2. visual check when asked                                                  (as run.ts today)
    3. D: controls: applyControls(spec, i.controls ?? i.previous?.spec.controls) so a revision keeps the creator's saved controls
    4. G: human: bundle.human = report.human when verification produced one; for a revision that did not re-run your stage, i.previous?.human is kept only if nothing balance-relevant changed (I pass that as a flag), else dropped
    5. B: state slots and the visual report: whatever your step adds to bundle.assets / the report after resolution; for a revision, slots of things whose look did not change are kept from i.previous (reviseAssets already keeps a slot whose search signature is unchanged; tell me if state slots need more than that)
    6. F: reference card and reuse note built from the finished bundle, returned as PipelineOutput.reference / RevisionOutput.reference (I add `reference?` to RevisionOutput and pass it to publishVersion, so a revised game's card describes the revised game)

Each stream owns the lines of its own step; this stream owns the file and the proof (a revision test whose fixture bundle has saved controls, a human report and state slots, and all survive; `run.test.ts` and `identity.test.ts` unchanged). `RevisionOutput` gains `reference?`, passed to `publishVersion`.

### Design review 1: this stream's rulings and what is done about each

| Ruling | What it asks | State |
|---|---|---|
| 1 | One finishing function shared by `run.ts` and the revision; until then `carryOver` keeps controls | Proposed above; the interim (controls, human report and state slots survive both paths, with a test) is in the fifth work package |
| 2 | A balance edit is judged by G's fight harness with the game's difficulty profile, accepted only inside `HUMAN_PASS`; open-world edits are played in both directions; proof on the Bit Bounce fixture | In the fifth work package |
| 5, 10 | `publishVersion` takes the version the caller started from; the old-draft rule lives only inside it | Waits for F's change; the call site is prepared in the sixth work package |
| 6 | Decide and test what a revision does to saved progress; tell the creator before confirming | Sixth work package |
| 12 | One creator area on the play page | Done: `CREATOR_SECTIONS` in `apps/web/components/play/creator/CreatorArea.tsx` |
| 16 | The stored spec is edited, not rebuilt; a game whose unedited rebuild differs does not take the rebuild path; a change outside the triaged areas is not published; report the rate over stored games | Fifth work package (direct edits for balance, text, look; the two guards; the rate) |
| 17 | Count every prompt that starts a revision job except engine or provider faults; prompts turned away before any work do not count; the page says "This uses one of your 3 edits" | Sixth work package. This replaces the first decision below ("only a published revision counts") |
| 31 | Remove the stale paragraph about this stream's own publish file | Sixth work package |
| 36 | Repeat the real-model checks on the live site with Claude after the Milestone 1 deploy | After the deploy |

### Decisions

| Decision | Reason |
|---|---|
| Only a published revision counts against the three; attempts are capped per day instead | See above. |
| Content refusal happens in the request (422); "unsupported" is the worker's first step (a few seconds) | Keeps the seam to one new function and the API request far from its 30 s limit. |
| The lock is a time-bucketed atomic counter; the publish step re-checks `used` | No change to the storage interface that F is also editing; the limit holds even if a lock leaks. |
| `revisions` is returned only with the edit token | The history holds the creator's own words; players see none of it. |
| No generated images in a revision for now | Keeps a revision to text-model cost and time; the library covers new slots. |
| An unpublished old draft is revised as a draft | Revising must not publish a game its creator kept private. |

### Evidence (rows of docs/feedback/ACCEPTANCE.md)

| Row | What was run | Result | Where |
|---|---|---|---|
| 3.1 | Browser test: `scripts/heavy.sh --browser node apps/web/scripts/revise-flow.mjs --serve fake` (the Next.js app, the real server code, the fixture pipeline). Real-model revisions: round 1 below (balance, text, content three times, art, one open world) | Browser: 13 of 13 steps pass (2026-12-14, on the branch with F's automatic publishing and D's controls merged). Real models: 7 of 7 supported requests published and won by the bot, but round 1 changed more than was asked (see the round's table); round 2 on the direct path is pending | `apps/web/scripts/revise-flow.mjs`; screenshots in `apps/web/scripts/out/revise-flow/` (not committed) |
| 3.2 | `packages/pipeline/src/revise/confined.test.ts` (after a revision that retunes one enemy every differing spec path is inside that enemy and every other art slot is identical; a regional and an open-world fixture); `packages/server/src/revise.test.ts` (same id, next version on success; every other outcome leaves version, URLs and stored bundle bytes untouched); `revise/accept.test.ts` (the never-worse rule) | pass. Open: the same confinement for balance, text and look requests on older games (the direct path, in work) | those files |
| 3.3 | The browser test: stages while running, the banner "Your edit is done." with what changed, the tab title "Edit done · <title>", a browser notification, the new version loading in place (version 1 to 4), the count after a reload; `apps/web/lib/revise.test.ts` for the failed notices and for resuming a running revision from `activeJobId` or the browser's memory | pass (13 of 13; 75 web tests) | `apps/web/scripts/revise-flow.mjs`, `apps/web/lib/revise.test.ts`, `apps/web/lib/mockApi.test.ts` |
| 3.4 | `revise.test.ts`: three revisions pass, the fourth is 409 `revision_limit`; two requests at once give one 200 and one 409. Browser test: the button shows "3 left", the panel "3 of 3 edits left" down to "You have used all 3 edits for this game.", and the server's 409 says the same | pass | `packages/server/src/revise.test.ts`, `apps/web/scripts/revise-flow.mjs` |

### Spend

Running total: $1.11 of $12: $0.24 for the pipeline worker's sanity revision, $0.87 for round 1 (eight revisions). All on OpenAI stand-ins.

### Log

- 2026-12-14: contract and design written and pushed.
- 2026-12-14: stubs with the final signatures of `revise/diff.ts`, `accept.ts` and `assets.ts` committed (`ba796be`); four workers started off that commit in their own worktrees (local branches `revise-w1` to `revise-w4`). The lead was told the design is up.
- 2026-12-14: roster received. F pushed the publish function; its branch is merged here and the server worker builds on it. Agreed with D: one creator drawer owned by this stream, D's "Save as this game's controls" becomes a section in it; this stream's hook exposes `reloadGame()` for any feature that makes a new version.
- 2026-12-14: server work package merged (`revise-w3`): the route, the lock (`packages/server/src/revise/lock.ts`), the job (`jobs/revise.ts`) on F's `publishVersion`, `fakeRunRevision` (hooks in the request text: "impossible", "unproven", "nothing", "explode"; "refuse" is refused by the notes check), stages for a revision job. `packages/server`: 70 tests pass, 18 of them new (`revise.test.ts`: limit, token, two requests at once, refusal, every non-published outcome leaves version, URLs and stored bytes untouched, the publish-time re-check, the lock given back). Differences from the design: the day's attempt is counted after the lock is taken, so a 409 `revision_running` does not use one; `PipelineImpl.runRevision` is optional (a pipeline without it fails the job plainly). One edit in F's `publish.ts` (F and the lead told): the record keeps `revisions` and `revisingJobId` across any publish.
  Known weak points of the server part: the version is published and `revisions` is written in a second write, so a worker that dies between the two gives the creator one extra edit; the old manual publish route is not blocked while a revision runs.
- 2026-12-14: pipeline-edges work package merged (`revise-w2`): `revise/diff.ts` (plain lines of what changed, at most 12), `revise/accept.ts` (the never-worse rule: played and won, no last-resort ladder step, nothing lost that the request did not remove, no checklist promise broken), `revise/assets.ts` (a slot keeps its art when its search signature, biome and palette are unchanged; new slots from the library; no images generated), `revise/pin.ts` (`pinText` keeps the published wording of every line the rewrite did not touch; `carryOver` keeps the mature marks). 31 tests in `packages/pipeline/src/revise`; identity and compile tests unchanged (131 pass together).
  Measured no-op drift (`packages/pipeline/scripts/revise-roundtrip.ts`, 88 stored real games, decompile then build, art ignored): identical games 1 before, 35 after; every text line the same 60 before, 61 after; `diffSpecs` silent 52 before, 55 after. Fixed in `decompile.ts` (additive: axes read back from the spec, checklist ids, camera, the mature notice). What is left is compile behaviour that changed after those games were made (a mission pays once, one ammo item per gun, `met_` dialogue flags, open-world closure): a revision of an older game also applies those engine fixes, and the diff says so in its lines. Games from the current code round-trip with their text unchanged.
  Weak: `enforcePlainText` is not idempotent on one templated stage line longer than the stage limit (`open_saltmarrow`, `m3_runner`; tolerated in the round-trip test, the fix belongs in `text/templates.ts`); a new enemy in a revision can pick the same library picture as a kept one; the boss easier/harder wording uses a rough score.
- 2026-12-14: pipeline core merged (`revise-w1`): `runRevision` and `runRevisionDetailed` (`revise/run.ts`), triage (`triage.ts`, prompts in the new `prompts/revise.ts`), the section rewrite with removals and merge by id (`edit.ts`), the balance path (`balance.ts`, `confirm.ts`), the CLI `packages/pipeline/scripts/revise.ts`, and "Revising a game" in `docs/PIPELINE.md`. On the merged branch: pipeline, spec and server typecheck; 125 tests pass in the revise, identity and server suites (17 files).
  How "make the boss easier" survives auto-balance: tiers move in code (`applyBalanceOps`), and because auto-balance re-centres a boss fight whatever its tiers, the targeted boss's health and damage multipliers are then scaled by `REVISION_BALANCE` per step (new constant in `packages/spec/src/tuning.ts`, additive), kept inside auto-balance's own bounds, stored in `bundle.balance` under `bias.<boss>.*` (keys the sim does not read) and applied again by every later revision; a confirming playtest without auto-balance follows, and a harder bias the bot cannot beat is backed off.
  Row 3.2's test is `revise/confined.test.ts`: after a revision that retunes one enemy, every differing spec path lies inside that enemy and every art slot of other things is identical (regional fixture with real verification, open-world fixture with static verification).
  Reported weak points, given to a fifth work package (`revise-w5`): `pinText` checks a line's old wording anywhere in the sections and not at its own place; the open-world streets and wild sections are not reachable by any area; removals under the real acceptance rule are untested; a text request with a rename makes up to eight rewrite calls (one real run: 34 s, $0.24); a failed rewrite call is skipped silently.
- 2026-12-14: real-model round 1 started (eight requests on stored games, OpenAI stand-ins; Claude is not reachable from this machine).
- 2026-12-14: web work package merged (`revise-w4`): `apps/web/components/play/creator/` (`CreatorArea.tsx` with `CREATOR_SECTIONS`, `RevisePanel.tsx`, `useRevision.ts`), `lib/revise.ts`, the API client and the mock API, and the headless script `apps/web/scripts/revise-flow.mjs`. Web: 75 tests pass, typecheck and production build pass. A second section is one entry `{ id, title, render(ctx) }` in `CREATOR_SECTIONS` (told to D).
  Headless run by the lead on the merged branch (`scripts/heavy.sh --browser node apps/web/scripts/revise-flow.mjs --serve fake`): 11 of 13 steps passed: the game made through the UI, "3 left" on the button, three edits each with the running stages, the banner "Your edit is done.", the tab title "Edit done · Emberwake · gen_engine", the version going 1 to 2 to 3 to 4, a notification, the fourth refused with "You have used all 3 edits for this game.", three history entries, the count after a reload, and no creator area in a fresh browser. The two failures were the script's own check that focus is on `body` after the drawer closes; after a new version loads the game holds focus, which is right. The check now asserts focus is not left in the drawer. Rerun after merging the integration branch (D's controls in the same files): 13 of 13. One earlier run failed at its first step on a cold dev server (the page was not interactive yet); the script now waits for the page to settle.

### Real-model round 1 (2026-12-14, OpenAI stand-ins, stored games of 2026-12-01 to 03, `packages/pipeline/scripts/revise.ts`)

| Request | Game | Outcome | Seconds | Dollars | What changed | What should not have |
|---|---|---|---|---|---|---|
| "Make the final boss easier." (balance) | Four Crowns (regional) | published, bot won | 40 | 0.049 | Queen Rime biased easier, confirmed by a playthrough | A model repair round ran on the rebuilt game: three regions "got easier", two text lines rewritten, and a line saying the boss is harder beside the one saying easier |
| "Make the shopkeeper sound grumpier and change the goal line so it mentions tea." (text) | Under the Hill (regional) | published | 32 | 0.140 | New goal line, the shopkeeper's lines | Two quests added, a quest's steps and the shop's prices changed (repair round on the rebuilt game) |
| "Add a second kind of enemy to the first area: a slow armoured beetle." (content) | Hoard Audit (regional) | published, first verify | 18 | 0.129 | "Added an enemy: the Copperplate Beetle." | One other text line |
| "Add a healing item the player can find in the first area." (content) | Sprout Guard (regional) | published, first verify | 22 | 0.145 | "Added an item: the Nectar Drop." | A region "got easier" |
| "Add a side quest to find three lost letters." (content) | Last Post Fen (regional) | published, first verify | 29 | 0.075 | "Added a quest: Find 3 Lost Letters", two characters' lines | One other text line |
| "Make the hero look like a blue flame and give the last region a colder colour palette." (art) | Ember Climb (regional) | published | 41 | 0.122 | New colours for the last region; two things look different | The hero is not among the things that changed look; a region got a new layout (repair round) |
| "Add online multiplayer so two people can play together." | Brickwild (open world) | unsupported, at once | 1.5 | 0.001 | Nothing. Reason: "The engine does not support online or multiplayer play.", with three things to ask for instead | |
| "Make the last boss harder and rename the first story mission to First Blood Money." (text and balance, 18+) | Kill the Lights (open world) | published, 10 story missions and the finale won by the bot | 76 | 0.159 | The mission renamed everywhere, the boss biased harder and confirmed | An ammo item removed, a shop changed, four characters' lines and twelve other lines rewritten (the rebuild applies later engine fixes to an old game); the boss line twice, once with a wrong article |

What round 1 showed: every request ended the right way and every published game was won by the bot, in 18 to 76 seconds for $0.05 to $0.16. But requests that touch no structure (balance, text, look) still went through decompile, rebuild and the repair ladder, and on these older games that changed things nobody asked for. That breaks "keep everything the request did not ask to change". Fix under way in the fifth work package: balance, text and look requests edit the spec directly (no rebuild, no repair round), so everything outside the touched fields is identical by construction; structural requests keep the section path and report an old game's engine fixes as such, apart from the creator's changes. Round 2 repeats these requests on that code.
- 2026-12-14: integration branch merged again (stream D's controls: conflicts in PlayClient, the API client, the mock API, the handler, the fixture pipeline, storage types and validation; both sides kept). Web and server typecheck; 171 web and server tests pass. D's "Controls" button stays in the bar beside "Edit game" for now; moving it into the drawer is one entry in `CREATOR_SECTIONS`.
