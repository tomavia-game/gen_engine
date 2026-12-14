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

(The lead of this stream writes here.)
