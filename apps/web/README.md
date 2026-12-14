# @gen/web

The Next.js site (App Router) deployed on Vercel: write a prompt, answer the onboarding questions, watch the game being made, play it (every finished game goes to the gallery by itself), browse the gallery.

## Pages and routes

| Path | File | What |
|---|---|---|
| `/` | `app/(site)/page.tsx`, `components/create/` | Prompt form, onboarding questions, resume banner for a job in progress |
| `/make/[id]` | `app/(site)/make/[id]/page.tsx`, `components/make/` | Progress screen (`JobFlow`, `Progress`, `StageLedger`), and `ShotTaker`, which renders the draft off screen and uploads screenshots when the job asks for them |
| `/g/[id]` | `app/g/[id]/page.tsx`, `components/play/` | Play page (loads the bundle from the CDN and mounts `GamePlayer`), the creator's gallery note, the publish dialog for old drafts, share image (`opengraph-image.tsx`) |
| `/gallery` | `app/(site)/gallery/page.tsx` | Every finished game, newest first |
| `/api/*` | `app/api/[...path]/route.ts` | The API in process (`@gen/server`), unless an API origin is configured |

Design sheet and plan review (`lib/sheet.ts`, `components/make/Onboarding.tsx`, `components/make/PlanReview.tsx`): the job's questions are shown in their groups (World, Play, Story, Systems). Questions marked `advanced` sit under "More options". A "many" question is shown as checkboxes, the camera as cards, and the text question as a note with a character counter. The note is sent as `notes`, not as an answer. "Show me the plan first" is on by default: the job stops in `review` and the plan screen builds the plan or sends a change request (`api.approveJob`). "Surprise me" sends every default with no note. `lib/mockApi.ts` mirrors all of this, including refusals of any note or change that contains "refuse". When the job carries a notice (`Job.notice`: the idea asks for a kind of game the engine cannot make yet), the sheet shows it in its own box above the questions, with the genre question that offers the closest games right under it (`layoutSheet(questions, { notice })` returns it as `lead`); the mock puts a notice on any prompt with "tower defense".

Progress screen and what changed (`lib/progress.ts`): a finished job whose build cut or simplified something (`Job.changes`) lists what changed (`buildChanges`: deduplicated, at most `CHANGES_SHOWN` lines, then "And N more changes like these."), and the creator opens the game with the Play button; a job with no changes opens its game by itself (`opensGameItself`). The mock shows changes for "[repair]" prompts.

What the game reused (`reuseLines` in `lib/progress.ts`, `components/make/ReuseNotes.tsx`): when a finished job carries `Job.reuse` (parts taken from similar published games), its plain lines are listed under "Built on games like it", next to what changed on the progress screen and in the creator's note on the play page. Nothing is shown when the field is absent. The mock reports reuse for "[reuse]" prompts.

Automatic gallery: every finished game is published when its job finishes (`published: true`, version 1) and is listed in the gallery; there is no publish step. In the creator's browser the play page shows "In the gallery" in the bar (a link to `/gallery`) and, on their first visit, a note (top centre, closable) saying anyone with the link can play it, with the reuse lines. A game made before this change can still be an unpublished draft (`published: false`, version 0): it opens only in the browser that made it, which sees a Private tag and a Publish button (`PublishDialog`, `POST /api/games/:id/publish`). The mock makes such a draft for "[draft]" prompts.

Play page: the game's own end card (won or lost, with Play again) is the only one; `PlayClient` mounts none of its own, and Share stays in the bar.

Mature content (`lib/mature.ts`): when a job has mature themes, the questions step (`components/make/Onboarding.tsx`) shows a plain-words notice and an unticked "I am 18 or older and want these themes written plainly" checkbox, sent as `mature: true` with the start request; unticked, the game is still made, toned down. A mature game's play page shows a content notice ("Contains: violence, guns, crime") with a Play button before the game mounts, and gallery cards and the play bar show a Mature tag. Players never confirm an age.

Model choice (`lib/models.ts`): when `GET /api/health` lists `"savant"` in `models`, the home form shows a switch, "Write it with SubQ Savant", off by default, with one line under it ("A small, low-cost model writes your game. It takes longer, up to thirteen minutes for an open world, and the game may come out simpler."). The choice is remembered in `localStorage` under `gen.model.v1` (`getModelChoice` / `saveModelChoice` in `lib/creator.ts`), survives "Change it" and reloads, and counts only while the server offers it: a remembered "on" is ignored when health stops listing Savant. `api.createJob` sends `model: "savant"` only for an offered choice and never sends `model: "default"`, so a default job's body is unchanged; a retry of a failed job keeps its model. A job that runs on Savant (`job.model === "savant"`) shows a quiet "Written with SubQ Savant" tag (`components/ModelTag.tsx`) on the questions step, the plan review and the progress screen; the creator's own play page shows "SubQ Savant" in the bar, from the job entry this browser saved (no API field). Default jobs show nothing. To see it locally once the server part is in: `SUBQ_API_KEY=proxy-injected PIPELINE=fake pnpm dev`; with the mock, `pnpm --filter @gen/web dev:mock` offers Savant by default (`MOCK_API_MODELS=` offers none, `MOCK_API_ACCESS_CODE=<code>` makes the mock ask for an access code).

`lib/api.ts` is the typed client every screen uses (retries for transient failures; `GET /api/health` is read once per client and shared by the access code field and the model switch). `lib/creator.ts` remembers this browser's jobs and edit tokens in `localStorage`. `components/player/Player.tsx` loads the runtime on the client only.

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
- Only the browser that created a game holds its edit token, so only it sees the creator's note and tags, and only it can publish an old draft.
