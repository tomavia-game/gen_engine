# @gen/web

The Next.js site (App Router) deployed on Vercel: write a prompt, answer the onboarding questions, watch the game being made, play it, publish it, browse the gallery.

## Pages and routes

| Path | File | What |
|---|---|---|
| `/` | `app/(site)/page.tsx`, `components/create/` | Prompt form, onboarding questions, resume banner for a job in progress |
| `/make/[id]` | `app/(site)/make/[id]/page.tsx`, `components/make/` | Progress screen (`JobFlow`, `Progress`, `StageLedger`), and `ShotTaker`, which renders the draft off screen and uploads screenshots when the job asks for them |
| `/g/[id]` | `app/g/[id]/page.tsx`, `components/play/` | Play page (loads the bundle from the CDN and mounts `GamePlayer`), publish dialog, share image (`opengraph-image.tsx`) |
| `/gallery` | `app/(site)/gallery/page.tsx` | Published games |
| `/api/*` | `app/api/[...path]/route.ts` | The API in process (`@gen/server`), unless an API origin is configured |

Design sheet and plan review (`lib/sheet.ts`, `components/make/Onboarding.tsx`, `components/make/PlanReview.tsx`): the job's questions are shown in their groups (World, Play, Story, Systems). Questions marked `advanced` sit under "More options". A "many" question is shown as checkboxes, the camera as cards, and the text question as a note with a character counter. The note is sent as `notes`, not as an answer. "Show me the plan first" is on by default: the job stops in `review` and the plan screen builds the plan or sends a change request (`api.approveJob`). "Surprise me" sends every default with no note. `lib/mockApi.ts` mirrors all of this, including refusals of any note or change that contains "refuse".

Mature content (`lib/mature.ts`): when a job has mature themes, the questions step (`components/make/Onboarding.tsx`) shows a plain-words notice and an unticked "I am 18 or older and want these themes written plainly" checkbox, sent as `mature: true` with the start request; unticked, the game is still made, toned down. A mature game's play page shows a content notice ("Contains: violence, guns, crime") with a Play button before the game mounts, and gallery cards and the play bar show a Mature tag. Players never confirm an age.

`lib/api.ts` is the typed client every screen uses (retries for transient failures). `lib/creator.ts` remembers this browser's jobs and edit tokens in `localStorage`. `components/player/Player.tsx` loads the runtime on the client only.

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
pnpm build                             # next build
scripts/deploy-vercel.sh               # deploy (see docs/OPERATIONS.md)
```

## Gotchas

- All workspace packages are compiled from source through `transpilePackages` in `next.config.ts`; add new `@gen/*` packages there.
- `agentRules: false` in `next.config.ts` stops `next dev` from writing its own `AGENTS.md` into this folder.
- The Vercel project's root directory is `apps/web`; it holds no secrets, only `NEXT_PUBLIC_SITE_URL`. Changing AWS outputs needs a Vercel redeploy so the new URLs are baked in.
- Only the browser that created a game holds its edit token, so only it can publish.
