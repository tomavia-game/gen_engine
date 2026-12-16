# Patches to existing documents (old and new text at `1f67d29f`)

Each old text is copied from `git show 1f67d29f:<file>`; line numbers are at `1f67d29f`. Where a line is a long table row or bullet, the old text is the exact substring to replace.

## Ruling 4: rollback order in `docs/feedback/MILESTONE-2.md`, line 48 (release rule 1)

Old:

```
1. The API before the site. The new player sends a field the old API refuses, and a refused batch ends that session's reporting: the AWS deploy has finished and `/api/health` has been read before the site is deployed, and the same order holds for a rollback.
```

New:

```
1. The API before the site. The new player sends a field the old API refuses, and a refused batch ends that session's reporting: the AWS deploy has finished and `/api/health` has been read before the site is deployed. A rollback goes the other way: the site is rolled back first, then the API (`docs/OPERATIONS.md`, "Release order").
```

Also wrong in the same sentence, not changed above because the ruling covers only the rollback: "a refused batch ends that session's reporting". At `1f67d29f` the player sends a batch refused with 400 once more without the newer optional fields, and the rest of that play goes in the older form (`withoutNewerFields` in `packages/runtime/src/telemetry/transport.ts`; `docs/OPERATIONS.md` line 133 and `docs/TELEMETRY.md` line 61 say the same). If the lead wants that fixed as well, use this new text instead:

```
1. The API before the site. The new player can send a field the old API refuses (today `read` on `stage_done`); the player then sends that batch once more without it, and the newer values are lost for that play (`withoutNewerFields` in `packages/runtime/src/telemetry/transport.ts`). So the AWS deploy has finished and `/api/health` has been read before the site is deployed. A rollback goes the other way: the site is rolled back first, then the API (`docs/OPERATIONS.md`, "Release order").
```

## Ruling 5a: `docs/OPERATIONS.md`, line 26 (Workflows table, `ops-request.yml` row)

Old:

```
| `ops-request.yml` | push to `v1` or `main` that changes `infra/ops-request.json` | deletes the games listed in that file from the table and the bucket |
```

New:

```
| `ops-request.yml` | push to `v1` or `main` that changes `infra/ops-request.json` | acts only on what changed in that file (`infra/ops-plan.mjs`): `deleteGames` deletes the listed games from the table and the bucket, with their reference cards; `publishDrafts` lists old private drafts or publishes them (see "Old drafts"); `republish` verifies listed games again on the current build (`"all"`: a check of every published game that never publishes), with `republishApply` publishing what is proved and `republishMark` recording the check's verdict for the creator (see "Republishing a game") |
```

## Ruling 5b: `docs/OPERATIONS.md`, line 146 (the bullet "Republishing a game", its last sentence)

Old:

```
As of 2026-12-14 the plumbing is tested on local storage with the fixture pipeline; the real verification function (`reverify` exported from `@gen/pipeline`) is stream G's and the workflow step has not run in Actions.
```

New:

```
The verification function is `reverify` in `packages/pipeline/src/rebalance.ts`, exported from `@gen/pipeline`. The workflow step has run against the live stack: on 2026-12-14 at 12:57 UTC a check of the two published games the owner named (Bit Bounce passed with new numbers, Heat Run after one code repair; nothing published), then at 12:58 UTC their republish with `"republishApply": true` (`docs/FEEDBACK.md`, the 12:57 and 12:58 UTC entries).
```

## Ruling 6: `packages/evals/README.md`, line 81

Old:

```
Edit `evals/request` (one run per line: `<suite> <model or line-up> [--reps N] [--items a,b]`) and push it to `main` or a `claude/dazzling-turing-xmvez6*` branch. `.github/workflows/evals.yml` checks each line (`scripts/request.ts`, `src/request.ts`; anything unknown rejects the line), runs the good ones one at a time, rebuilds the index, uploads `out/raw` as a seven-day artifact and commits `evals/` and `apps/web/public/eval-samples/` back with `[skip ci]`. Check a request locally with `npx tsx scripts/request.ts ../../evals/request` (prints the commands, runs nothing).
```

New:

```
Edit `evals/request` (one run per line: `<suite> <model or line-up> [--reps N] [--items a,b]`) and push it to `claude/dazzling-turing-xmvez6-evals`, the only branch on which a push starts the workflow; on any other branch, start `.github/workflows/evals.yml` by hand (manual dispatch). The request file travels with every merge, so it holds comments only whenever it is handed in or merged. The workflow checks each line (`scripts/request.ts`, `src/request.ts`; anything unknown rejects the line), runs the good ones one at a time, rebuilds the index, uploads `out/raw` as a seven-day artifact and commits `evals/` and `apps/web/public/eval-samples/` back with `[skip ci]`. Check a request locally with `npx tsx scripts/request.ts ../../evals/request` (prints the commands, runs nothing).
```

## Other sentences that contradict the tree at `1f67d29f`

### `packages/evals/README.md`, line 16

Old:

```
Claude models run only in the `evals` workflow (push `evals/request`); the runner refuses them without a key, because the pipeline's router would quietly use a stand-in.
```

New:

```
Claude models run only in the `evals` workflow (see "Claude runs: the `evals` workflow" below); the runner refuses them without a key, because the pipeline's router would quietly use a stand-in.
```

Why: a push of `evals/request` starts the workflow only on `claude/dazzling-turing-xmvez6-evals` (`.github/workflows/evals.yml`, `on.push.branches`).

### `docs/OPERATIONS.md`, line 25 (`pipeline-smoke.yml` row)

Old:

```
push to one of the branches listed in the workflow (`openworld`, `reliability`, `fixing_text-pipeline`, `v1-pipeline`, and the feedback round's branches `claude/dazzling-turing-xmvez6*`)
```

New:

```
push to one of the branches listed in the workflow (`openworld`, `reliability`, `fixing_text-pipeline`, `v1-pipeline`, `claude/cool-pascal-05g0qz`, and the feedback round's branches `claude/dazzling-turing-xmvez6*`)
```

Why: `.github/workflows/pipeline-smoke.yml` at `1f67d29f` lists `[v1-pipeline, fixing_text-pipeline, reliability, openworld, claude/cool-pascal-05g0qz, 'claude/dazzling-turing-xmvez6*']`.

### `docs/OPERATIONS.md`, Workflows table: no row for `evals.yml` (insert after line 29, the `verify-secrets.yml` row)

Old (line 29, unchanged, shown as the anchor):

```
| `verify-secrets.yml` | push to `v1` or `main` that changes the workflow; manual dispatch | checks the four secrets exist and work, the optional SubQ key when it is set, and which regions allow the stack's services, without printing them |
```

New (line 29 followed by one added row):

```
| `verify-secrets.yml` | push to `v1` or `main` that changes the workflow; manual dispatch | checks the four secrets exist and work, the optional SubQ key when it is set, and which regions allow the stack's services, without printing them |
| `evals.yml` | push to `claude/dazzling-turing-xmvez6-evals` that changes `evals/request`; manual dispatch | runs each line of `evals/request` with the repository's model keys, Claude included, and commits the result files under `evals/` and `apps/web/public/eval-samples/` back with `[skip ci]` (see `packages/evals/README.md`); the request file holds comments only whenever it is merged |
```

Why: `.github/workflows/evals.yml` exists at `1f67d29f` and starts paid runs; the table lists every other workflow.

### `docs/feedback/FLOWS.md`, line 31 (the `model` row)

Old:

```
It makes 2 games a run, against the default 8 per address a day
```

New:

```
It makes 2 games a run; `scripts/flows.sh` lifts the daily limit per address for its run (`MAX_JOBS_PER_IP_PER_DAY=100`), and against a site with the default of 8 a day it uses 2 of them
```

Why: `scripts/flows.sh` at `1f67d29f` starts the site with `MAX_JOBS_PER_IP_PER_DAY=100` ("Every flow makes games from this one address: the daily limit per address is lifted for the run").

### Checked and found consistent with the tree (no patch)

- `docs/TELEMETRY.md`: the path, the floors (`TELEMETRY_LIMITS` values 3, 3, 10, 5, 3), the route caps (`packages/server/src/config.ts` defaults), `withoutNewerFields`, `SESSION_GUARD_MAX_BYTES` (2,000,000, in `packages/server/src/telemetryExportRun.ts`), the release order (API first, rolled back after it), the test files named in "Checking it".
- `docs/OPERATIONS.md` line 133 ("Release order") and line 138 (rollback, site first): match the ruling.
- `docs/OPERATIONS.md` line 61 (the Revisions row: published, unproven and unchanged keep the edit): true for the merged code at `1f67d29f` (`REVISION_COUNTED` in `packages/spec/src/revision.ts`); stream E's head rewrites this row and the "Revisions" section itself, so it is not patched here.
- `docs/feedback/FLOWS.md`: the rules for a flow script and the eight flows match `scripts/flows.sh`; `motion-check.mjs --flow` and `scripts/study/make-web.mjs` exist.
