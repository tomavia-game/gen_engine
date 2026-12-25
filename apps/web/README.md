# @gen/web

<!-- paths: apps/web -->

The Next.js site (App Router) on Vercel: write a prompt, fill in the design sheet, watch the game being made, play it, browse the gallery. Every finished game is published by itself.

## Pages

| Path | Code | What |
|---|---|---|
| `/` | `app/(site)/page.tsx`, `components/create/` | The prompt form, the access code, the model switch, a banner for a job in progress |
| `/make/[id]` | `components/make/` | The design sheet, the plan review, the progress screen, and the off-screen screenshots for the visual check |
| `/g/[id]` | `app/g/`, `components/play/` | The play page: loads the bundle from the CDN and mounts `GamePlayer`. The creator's area lives in `components/play/creator/` |
| `/gallery` | `app/(site)/gallery/` | The published games that are not variants, newest first, in pages. Below the shelves, one row per variant set that links to its block on `/variants` |
| `/variants` | `app/(site)/variants/` | The published variant sets: an index of the sets, then one block per set with its versions side by side, each a link to its play page. A variant's play page has links to its siblings and to its set's block |
| `/evals` and below | `app/(site)/evals/`, `components/evals/`, `lib/evals/` | Model evals, static pages built from the committed results in `evals/` |
| `/feedback` | `app/(site)/feedback/` | The private list of player feedback, behind a key |
| `/play-data`, `/play-data/[id]` | `app/(site)/play-data/` | The owner's private play data, behind the same key: whether play is arriving, every game's plays and worst finding, and one game's brief and traces |
| `/api/*` | `app/api/` | The API in process, unless an API origin is configured |

| File in `lib/` | Does |
|---|---|
| `api.ts` | The typed client every screen uses |
| `creator.ts` | This browser's jobs and edit tokens, in `localStorage` |
| `sheet.ts` | The design sheet's groups and answers |
| `controls.ts` | The sheet's Controls section |
| `notes.ts` | Everything the creator is told about a finished job, from one ordered list (`NOTE_SOURCES`) |
| `progress.ts` | The progress screen and the list of what a build changed |
| `revise.ts` | The Revise panel |
| `mature.ts`, `models.ts` | The 18+ notice and the model switch |
| `mockApi.ts` | An in-memory API serving the fixture games, for UI work |

## Where the API comes from

`next.config.ts` decides at build time:

- `NEXT_PUBLIC_MOCK_API=1` (the `dev:mock` script): the in-memory mock.
- `next dev` without `API_ORIGIN`: `@gen/server` in process with local storage. Set `PIPELINE=fake` to avoid model calls.
- A production build: `/api/*` is rewritten to the API Lambda, whose URL comes from `API_ORIGIN` or `infra/outputs.json`. `API_ORIGIN=local` forces in-process serving.

## Rules

- **Only the browser that created a game holds its edit token.** Only it sees the creator's note, can revise the game, save its controls or publish an old draft.
- **The site says what the server said.** The playtest line, the list of changes and the reuse note are shown as the job carries them. To tell the creator something new, add one entry to `NOTE_SOURCES` and a test case; no component changes.
- **Mature themes** show a plain notice and an unticked 18+ checkbox on the sheet; unticked, the game is still made, toned down. A mature game's play page shows a content notice before play.
- **Play data** is recorded only on the play page, only when the API reports it on. The page says so in one line and shows whether reports are arriving.
- **The eval pages rank by one rule**, `rankMetric` from `@gen/evals`. `lib/evals/data.ts` is the only reader of the results; an invalid file fails the build.
- **The API is released before the site** ([docs/OPERATIONS.md](../../docs/OPERATIONS.md#releasing)).
- Workspace packages are compiled from source through `transpilePackages` in `next.config.ts`: add a new `@gen/*` package there.
- Vercel holds no secrets. Changing the AWS outputs needs a redeploy so the new URLs are baked in.

## Commands

```bash
PIPELINE=fake pnpm dev                 # from the repo root, on :3000
pnpm --filter @gen/web dev:mock
pnpm --filter @gen/web typecheck
pnpm vitest run apps/web
scripts/flows.sh                       # every browser flow against one local site, no model calls
scripts/flows.sh revise gallery        # only those (the names are in the script's FLOWS list)
scripts/deploy-vercel.sh               # deploy
```

A browser flow lives in `apps/web/scripts/` or `packages/runtime/scripts/`, takes `--base` and `--out`, prints one `PASS` or `FAIL` line per step, makes no model call and is one line in the `FLOWS` list of `scripts/flows.sh`.
