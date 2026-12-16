# @gen/web

The Next.js site (App Router) deployed on Vercel: write a prompt, answer the onboarding questions, watch the game being made, play it (every finished game goes to the gallery by itself), browse the gallery.

## Pages and routes

| Path | File | What |
|---|---|---|
| `/` | `app/(site)/page.tsx`, `components/create/` | Prompt form, onboarding questions, resume banner for a job in progress |
| `/make/[id]` | `app/(site)/make/[id]/page.tsx`, `components/make/` | Progress screen (`JobFlow`, `Progress`, `StageLedger`), and `ShotTaker`, which renders the draft off screen and uploads screenshots when the job asks for them (it posts `/shots/started` once the draft has loaded, so the server waits up to `SHOTS_LIMITS.slowWaitMs`) |
| `/g/[id]` | `app/g/[id]/page.tsx`, `components/play/` | Play page (loads the bundle from the CDN and mounts `GamePlayer`), the creator's gallery note, the publish dialog for old drafts, share image (`opengraph-image.tsx`) |
| `/gallery` | `app/(site)/gallery/page.tsx` | Every finished game, newest first |
| `/evals` | `app/(site)/evals/page.tsx`, `components/evals/` | Model evals: one leaderboard per category |
| `/evals/[suite]` | `app/(site)/evals/[suite]/page.tsx` | A suite's table, charts, outcomes, sample outputs, limits and runs |
| `/evals/models/[id]` | `app/(site)/evals/models/[id]/page.tsx` | One model or line-up across every suite, with its rank among peers |
| `/evals/method` | `app/(site)/evals/method/page.tsx`, `lib/evals/method-text.ts` | How the evals are run, generated from the results where possible |
| `/api/*` | `app/api/[...path]/route.ts` | The API in process (`@gen/server`), unless an API origin is configured |

Design sheet and plan review (`lib/sheet.ts`, `components/make/Onboarding.tsx`, `components/make/PlanReview.tsx`): the job's questions are shown in their groups (World, Play, Story, Systems). Questions marked `advanced` sit under "More options". A "many" question is shown as checkboxes, the camera as cards, and the text question as a note with a character counter. The note is sent as `notes`, not as an answer. "Show me the plan first" is on by default: the job stops in `review` and the plan screen builds the plan or sends a change request (`api.approveJob`). "Surprise me" sends every default with no note. `lib/mockApi.ts` mirrors all of this, including refusals of any note or change that contains "refuse". When the job carries a notice (`Job.notice`: the idea asks for a kind of game the engine cannot make yet), the sheet shows it in its own box above the questions, with the genre question that offers the closest games right under it (`layoutSheet(questions, { notice })` returns it as `lead`); the mock puts a notice on any prompt with "tower defense".

Progress screen and what changed (`lib/progress.ts`): a finished job whose build cut or simplified something (`Job.changes`) lists what changed (at most five lines, then "And N more changes like these."), and the creator opens the game with the Play button; a job with no changes opens its game by itself (`opensGameItself`). The mock shows changes for "[repair]" prompts.

The creator's notes on a finished job (`lib/notes.ts`, `components/make/JobNotes.tsx`): everything the creator is told about a finished job comes from one list, shown on the progress screen and in the creator's note on the play page. `jobNotes(job)` walks `NOTE_SOURCES` in order and returns groups (`{ id, heading, lead?, lines, tone? }`); `JobNotes` renders one parchment section per group, with the test id `build-<id>`. The rules live in one place: only for a finished job unless a source sets `whileRunning`; lines trimmed, blank lines and repeats dropped; at most `NOTE_GROUP_CAP` (6) lines a group (a source with `more` sums up the rest in its last line) and `NOTE_TOTAL_CAP` (16) over the list, earlier groups first; nothing when every source is empty. The sources, in order:

| id | Heading | Reads |
|---|---|---|
| `changes` | What we changed to make it playable | `job.changes` |
| `revision` | What your change did | `job.revision.changes` (published revisions) |
| `reuse` | Built on games like it | `job.reuse.lines` (the mock reports reuse for "[reuse]" prompts) |
| `playtest` | How it plays | `job.playtest.line`: one plain sentence from the human playtest for the chosen difficulty (stream G) |
| `visuals` | How it looks | `job.visuals.lines`: waiting for stream B's `Job.visuals` |
| `model` | Who wrote it | `job.model` ("savant") and `job.cost.notes` (the stand-in models' note), in plain words |

To add a note, add one entry to `NOTE_SOURCES` (`{ id, heading, lead?, tone?, reads, from(job) }`, where `from` returns the plain sentences from the job field it reads) and a case in `lib/notes.test.ts`; no component changes. Put it where it belongs in the order: what changed first, then reuse, playtest, visuals and the model notice. A field that is announced but not on `Job` yet is read with `pending(job, "<field>")` until it lands. `buildChanges` and `reuseLines` in `lib/progress.ts` read single groups.

Automatic gallery: every finished game is published when its job finishes (`published: true`, version 1) and is listed in the gallery; there is no publish step. In the creator's browser the play page shows "In the gallery" in the bar (a link to `/gallery`) and, on their first visit, a note (top centre, closable) saying anyone with the link can play it, with the job's notes (`JobNotes`). A game made before this change can still be an unpublished draft (`published: false`, version 0): it opens only in the browser that made it, which sees a Private tag and a Publish button (`PublishDialog`, `POST /api/games/:id/publish`). The mock makes such a draft for "[draft]" prompts.

Difficulty (stream G): the design sheet always asks it up front in Play (Relaxed, Balanced, Tough, each saying who it is for). Gallery cards and the play bar show the level a game was made and playtested for as a small tag (`difficultyLabel` in `lib/site.ts`, from `GameRecord.difficulty`); older records have none and show nothing. The mock asks the difficulty too (the default is "tough" for prompts with "hard", "relaxed" for "for my kid" and the like) and fills the record and the line. `docs/feedback/streams/g-shots/sheet-shots.mjs` drives the sheet, the progress line, the play bar and a gallery card with `PIPELINE=fake` in a headless browser.

Play page: the game's own end card (won or lost, with Play again) is the only one; `PlayClient` mounts none of its own, and Share stays in the bar.

Controls (`lib/controls.ts`, `components/make/ControlsSection.tsx`, `components/play/ControlsSave.tsx`; docs/feedback/streams/d-controls.md): the sheet has a folded "Controls" section after "More options". It shows the actions of the kind of game the answers lead to (`sheetKind`: an open world when the view, layout or genre answer says so, else the genre's fixed view, else the view answer, else side; `controlKindOfAnswers` in `@gen/spec` is shared with the server), with tabs for keyboard and mouse, controller and touch, presets, and rebinding by pressing the new key, mouse button or pad button. A clash swaps the two and says so; remaining issues are listed and keep "Show me the plan" / "Generate" disabled; "Reset to the usual controls" clears them. Only what differs from the defaults is sent, as `controls` on the start request; "Surprise me" sends none. On the play page the creator gets a "Controls" button that says where to change them (Pause, Controls), and the player gets `onSaveControls`, so the pause menu offers "Save as this game's controls" (`api.saveControls`, POST /api/games/:id/controls with the edit token in the `x-edit-token` header), after which the page reloads the game's record and plays the new version. The mock API mirrors both. Hooks for headless checks: `controls-section`, `controls-summary`, `controls-tab-<keyboard|gamepad|touch>`, `controls-preset-<id>`, `controls-row-<action>`, `controls-slot-<action>-<slot>`, `controls-clear-<action>-<slot>`, `controls-status`, `controls-issues`, `controls-reset`, `controls-stick-<left|right>`, `controls-size-<small|medium|large>`; on the play page `controls-open` and `controls-dialog`.

The controls acceptance flow (`scripts/controls-flow.mjs`, ACCEPTANCE rows 2.5 and 2.6) runs in headless Chromium against the real API with the fixture pipeline: on a side-view sheet it rebinds Jump to Z and Attack to X by pressing keys (and checks that a click on another control while a key is awaited binds nothing, that a taken key swaps with a plain line, and that the section fits a 390 px phone with 44 px targets), sees the server refuse a clash with a 400 naming both actions, builds the game, checks `spec.controls` in the bundle, that Z jumps and Space does not (through `__genPlayer.state`) and that the pause menu's list names Z; rebinds Jump to C in Pause, Controls, reloads, saves as the game's controls (next version, same running player; a second save makes no version), and opens the game in a fresh browser (the saved key works and shows, no creator tools); then an open world's Driving rows (accelerate and brake, which follow Move; handbrake, horn and exit, editable rows of their own) with their keys on the sheet and in Pause, Controls, and finally a second browser with a save on that open world that reloads after the creator saved new controls: Continue is still offered and loads the save, and the new keys are in force (the save is written through the runtime's own writer, `__genPlayer.saves.handle`, instead of waiting two minutes of play). The sheet's status line offers Undo (`controls-undo`) for the last rebind or removed key. It makes three jobs, so a site at `--base` needs `MAX_JOBS_PER_IP_PER_DAY` of at least three left; `--serve fake` uses a fresh `DATA_DIR` in the system temp folder. About five and a half minutes. One `PASS`/`FAIL` line per step, exit code 1 on any failure, screenshots in `scripts/out/controls-flow/`. Standalone, or against a site already started with `PIPELINE=fake` (it then starts nothing; `GEN_ACCESS_CODE` when the site sets `CREATE_ACCESS_CODE`):

```bash
scripts/heavy.sh --browser node apps/web/scripts/controls-flow.mjs --serve fake
node apps/web/scripts/controls-flow.mjs --base http://localhost:3000 --out DIR
```

Mature content (`lib/mature.ts`): when a job has mature themes, the questions step (`components/make/Onboarding.tsx`) shows a plain-words notice and an unticked "I am 18 or older and want these themes written plainly" checkbox, sent as `mature: true` with the start request; unticked, the game is still made, toned down. A mature game's play page shows a content notice ("Contains: violence, guns, crime") with a Play button before the game mounts, and gallery cards and the play bar show a Mature tag. Players never confirm an age.

Model choice (`lib/models.ts`): when `GET /api/health` lists `"savant"` in `models`, the home form shows a switch, "Write it with SubQ Savant", off by default, with one line under it ("A small, low-cost model writes your game. It takes longer, up to thirteen minutes for an open world, and the game may come out simpler."). The choice is remembered in `localStorage` under `gen.model.v1` (`getModelChoice` / `saveModelChoice` in `lib/creator.ts`), survives "Change it" and reloads, and counts only while the server offers it: a remembered "on" is ignored when health stops listing Savant. `api.createJob` sends `model: "savant"` only for an offered choice and never sends `model: "default"`, so a default job's body is unchanged; a retry of a failed job keeps its model. A job that runs on Savant (`job.model === "savant"`) shows a quiet "Written with SubQ Savant" tag (`components/ModelTag.tsx`) on the questions step, the plan review and the progress screen; the creator's own play page shows "SubQ Savant" in the bar, from the job entry this browser saved (no API field). Default jobs show nothing. To see it locally once the server part is in: `SUBQ_API_KEY=proxy-injected PIPELINE=fake pnpm dev`; with the mock, `pnpm --filter @gen/web dev:mock` offers Savant by default (`MOCK_API_MODELS=` offers none, `MOCK_API_ACCESS_CODE=<code>` makes the mock ask for an access code).

Creator area and revising a game (`components/play/creator/`, docs/feedback/streams/e-revise.md): the browser that holds a game's edit token gets, once the server has sent `revisions` for the game (none when `REVISIONS=0`), an "Edit game" button in the play bar with a small tag ("2 left", "working" while an edit runs) that opens one drawer (`CreatorArea.tsx`, a native modal `<dialog>` on the right: focus moves in, Escape closes, and while it is open no key reaches the game). Anyone else gets no button, no drawer and no request for `revisions`. The drawer holds sections listed in `CREATOR_SECTIONS` (`{ id, title, render(ctx) }`); Revise is the first, and a second section (stream D's controls) is one more entry there, shown as tabs once there are two. The Revise section (`RevisePanel.tsx`, state in `useRevision.ts`, pure logic in `lib/revise.ts`) shows the count of edit prompts used in words ("2 of 3 edits left", "You have used all 3 edits for this game."; published, unproven and unchanged edits count, as on the server), a request box with a live count against `REVISION_LIMITS.promptChars`, example requests, a "Tell me when it is done" checkbox that asks for notification permission only when ticked, next to the submit button before anything is sent "If this edit is published it uses one of your 3 edits." and, for an open world, that players' saved progress starts over with the new version (a regional game, which keeps no saves, is told only that players get the new version next time), the running edit's stages and percent (the progress screen's `StageLedger`), a plain notice with the reason and suggestions when an edit does not go through, saying whether it used an edit ("That used one of your edits. Your game is unchanged." for unproven and unchanged, "Your game is unchanged. That edit was not counted: <reason>." for every edit that did not publish (only a published edit uses one of the three), the reason in plain words; after `revision_broken` or `revisions_off` the form stays closed), errors from the request (409, 422, 429, 503) next to the box, and the history of published edits, newest first, each with how it ended ("Made version 3.", "Not made: …"). When an edit is published a banner on the page says "Your edit is done." with what changed and "Play the new version" (refetches the record with the token and loads the new bundle in place; the `Player` is keyed by version), the tab title reads "Edit done · …" until the creator looks at the tab or loads the version, and a notification is sent when they asked for one and the drawer is closed or the tab hidden. The count and history come from `GET /api/games/:id` with the token in `x-edit-token` (`api.getGame(id, { editToken })`); the running edit is resumed after a reload from `revisions.activeJobId` or what `lib/creator.ts` remembers (`gen.revisions.v1`). The mock (`lib/mockApi.ts`) has the same route, counts the same way, and has the fixture pipeline's hooks: "refuse" (422), "impossible" (unsupported, with suggestions), "unproven", "nothing" (unchanged), "explode" (failed); anything else publishes.

The acceptance flow runs in headless Chromium (`scripts/revise-flow.mjs`): it makes a game through the UI, checks what the panel says before sending, asks for an "impossible" edit (no edit used) and an "unproven" one (one used, listed), then two published edits (banner, tab title, the new version loading), sees the fourth refused, checks the history, a reload and a fresh browser with no creator area, and saves screenshots to `scripts/out/revise-flow/` (ignored by git). `--serve fake` starts `next dev` with the real API and the fixture pipeline, `--serve mock` with the mock, and without `--serve` it uses the site at `--base`:

```bash
scripts/heavy.sh --browser node apps/web/scripts/revise-flow.mjs --serve fake   # from the repo root, about two minutes
```

`lib/api.ts` is the typed client every screen uses (retries for transient failures; `GET /api/health` is read once per client and shared by the access code field and the model switch). `lib/creator.ts` remembers this browser's jobs and edit tokens in `localStorage`. `components/player/Player.tsx` loads the runtime on the client only.

Model evals (`lib/evals/`): every `/evals` page is static, built from the committed results in `evals/` at the repository root (`evals/index.json` and the run files; format in `packages/evals/src/record.ts`). `lib/evals/data.ts` is the only reader (`EVALS_DIR` moves the root); with no `index.json` the pages build and show "No runs yet", and an invalid file fails the build. Ranking, formatting by unit, leaderboards and chart geometry are pure modules with tests next to them. Every metric is rendered from its `MetricDef`, so a suite's new column needs no site change. Sample images are served from `public/eval-samples/`. `lib/evals/subjects.json` lists the subjects the evals plan to measure (for "not run" on the method page); regenerate it with `pnpm exec tsx apps/web/scripts/evals-subjects.ts` when `SUBJECTS` changes (a test fails until you do).

```bash
pnpm exec tsx packages/evals/scripts/demo-data.ts /tmp/evals-demo          # made-up results, never commit them
cp -r /tmp/evals-demo/samples/demo apps/web/public/eval-samples/            # demo samples, temporarily
EVALS_DIR=/tmp/evals-demo API_ORIGIN=local pnpm --filter @gen/web build && EVALS_DIR=/tmp/evals-demo pnpm --filter @gen/web start -p 3117
scripts/heavy.sh --browser node apps/web/scripts/evals-check.mjs --base http://localhost:3117 --out /tmp/evals-shots
```

Ranking on the pages follows one rule, `rankMetric` in `@gen/evals/rank` (`lib/evals/rank.ts` builds the leaderboards on it): only runs with at least three repetitions on the newest clean run's code and art library are ranked, rows whose spreads across repetitions overlap share a rank ("="), and every other run is listed under "Not ranked" with its reason. `evals-check.mjs` never starts a server and makes no model call; it prints one `PASS ` or `FAIL ` line per step and exits 1 on any failure. It passes with the committed results (build without `EVALS_DIR`), the demo data, and an empty results folder (`EVALS_DIR=<empty dir>` at build time).

## Where the API comes from

`next.config.ts` decides at build time:

- `NEXT_PUBLIC_MOCK_API=1` (`pnpm dev:mock`): an in-memory mock of the API (`lib/mockApi.ts`) serving the fixture games, for UI work.
- `next dev` without `API_ORIGIN`: `@gen/server` in process, with local storage in `.data/` and the library served from `library/`. Set `PIPELINE=fake` to avoid model calls.
- A production build: `/api/*` is rewritten to the API Lambda, whose URL comes from `API_ORIGIN` or from `infra/outputs.json` (any output key matching `api`). The CDN base comes from `NEXT_PUBLIC_CDN_BASE` or the outputs file. `API_ORIGIN=local` forces in-process serving.

## Commands

```bash
PIPELINE=fake pnpm dev                 # from the repo root; http://localhost:3000
pnpm --filter @gen/web dev:mock
pnpm --filter @gen/web typecheck
pnpm vitest run apps/web
# with the app running: walk prompt -> sheet -> play page -> gallery in a headless browser, screenshots in --out
scripts/heavy.sh --browser node apps/web/scripts/auto-gallery-check.mjs --base http://localhost:3000 --out /tmp/gen-gallery
pnpm build                             # next build
scripts/deploy-vercel.sh               # deploy (see docs/OPERATIONS.md)
```

## Gotchas

- All workspace packages are compiled from source through `transpilePackages` in `next.config.ts`; add new `@gen/*` packages there.
- `agentRules: false` in `next.config.ts` stops `next dev` from writing its own `AGENTS.md` into this folder.
- The Vercel project's root directory is `apps/web`; it holds no secrets, only `NEXT_PUBLIC_SITE_URL`. Changing AWS outputs needs a Vercel redeploy so the new URLs are baked in.
- Only the browser that created a game holds its edit token, so only it sees the creator's note and tags, and only it can revise the game or publish an old draft.
