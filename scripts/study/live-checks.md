# Two live checks after the Milestone 1 deploy: drowned-archive

These checks run on round A's `drowned-archive`. The game was stored before the deploy, so its record has no `rev` field, and the first conditional write to that old record is what is under test. They run on the study lead's machine, which holds `study-runs/a/drowned-archive/secret.json` (the edit token). Neither check makes a new game, so neither spends one of the eight daily slots. Neither POST is ever retried. A rerun only reads the result again.

The scripts' own reads and writes go to the API's own address, `apiUrl` in `infra/outputs.json`, not through the site's security checkpoint. Check that address first:

```bash
curl -s "$(node -p 'require("./infra/outputs.json").apiUrl')api/health"   # {"ok":true,...}
```

## 1. Controls save (first)

```bash
NODE_USE_ENV_PROXY=1 node scripts/study/controls-save.mjs study-runs/a/drowned-archive --via api --action interact --key KeyR
```

`drowned-archive` is a top-view game on the usual controls, and R is free there. The script works as follows:

1. It reads the game (version N, its `spec.controls` from the CDN bundle).
2. It posts `{ editToken, controls }` with Talk and use moved to R.
3. It reads the game again.

**Success:** the script prints `POST /controls -> HTTP 200`, then `version N -> N+1; change in the bundle: true`, and exits 0. `controls-save.json` then has `ok: true` and `after.controls.keyboard.interact = ["KeyR"]`.

**Failure:**
- Any other status, for example 409 "The game changed while you were saving" or a 500, is in `response.status` and `response.body` exactly as the server sent it.
- Status 200 with `newVersion: false` means the server answered but no new version came out.
- `changeInBundle: false` means the new bundle does not hold the change.

Run the browser way only if the lead wants it as well. It starts the game, pauses it, opens Controls, presses "Change" and the key, then "Save as this game's controls". Because it writes a second version, use another key:

```bash
NODE_USE_ENV_PROXY=1 scripts/heavy.sh --browser node scripts/study/controls-save.mjs study-runs/a/drowned-archive --via web --action item --key KeyG --again
```

## 2. One revision (after the save has finished)

Use a config that holds only this revision, so round A's own config stays as it was:

```bash
echo '{"revisions":["Add more water to the lower floors."]}' > /tmp/drowned-rev.json
NODE_USE_ENV_PROXY=1 node scripts/study/revise.mjs study-runs/a/drowned-archive --via api --config /tmp/drowned-rev.json
```

`--via web` instead types the request into the play page's Revise panel, as a person would. That needs `secret.json`'s `localStorage` entries, which round A's API-made games do not have. The script then uses the token alone, so the play page shows the Revise panel only if that is enough.

**Success:**
- `revision 1: published v<N+2>` (one version above the controls save), followed by the "what changed" lines.
- `revisions.json`: entry 1 has `outcome: "published"`, `version`, `changes`, `cost` and `seconds`, and `bundle-v<N+2>.json` has been saved.
- The new bundle still has `spec.controls.keyboard.interact = ["KeyR"]`. A revision must not drop the saved controls. Check with `node -p 'require("./study-runs/a/drowned-archive/bundle-latest.json").spec.controls'`.

**Failure:**
- A refusal before the job: `httpStatus`, `httpError` and `httpBody` are recorded exactly as the server sent them, and the outcome is `failed`, `refused` or `limit`.
- A job that ended without publishing: the outcome is `unproven`, `unchanged` or `failed`, with `error` and `suggestions`.

## What to copy into the report

1. The game id, and the versions before the save, after it, and after the revision.
2. From `controls-save.json`: `response.status`, `response.body`, `newVersion`, `changeInBundle`, and `before.controls` and `after.controls` (or just their interact rows).
3. From `revisions.json`: `outcome`, `httpStatus`, `httpBody` if present, `version`, `changes`, `seconds`, `cost` and `error`.
4. Whether the revised bundle kept the saved controls.
5. Any server error, quoted exactly as the server sent it (status and body). Do not paraphrase it.
