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

## Changed plan (lead, 11:10 UTC): what is run after the Milestone 1 deploy, in this order

On the new build `drowned-archive`'s fights are real (the quest-skip fix, #35) and its last boss cannot be beaten by the bot as stored, so a revision there cannot be proved, for a fault the game already had. The checks therefore are:

1. **Controls save on `drowned-archive`** (section 1 above, unchanged): an old game takes a new feature; the first conditional write on a record with no `rev`.
2. **A request on `drowned-archive` that must NOT cost an edit.** `{"revisions":["Add more water to the lower floors."]}` through `revise.mjs --via api`. Expected outcome: `unproven` (or `unsupported`), and the game's count of used edits unchanged (stream E's rule: a revision is not counted, and not refused as the creator's fault, for a problem the published game already had).
3. **A real revision that publishes, on `pumpkin-watch`** (or `cannery-row` if that fails): `{"revisions":["Make the crows a little slower."]}`. Expected: `published`, version + 1, one edit used.
4. **The three counters before and after each of 2 and 3**: the game's `revisions` as the creator sees them (edits used of `REVISION_LIMITS.perGame`, attempts today of `attemptsPerDay`, and the game's `version`):

```bash
revs() { node -e '
  const fs=require("fs"); const d=process.argv[1];
  const t=JSON.parse(fs.readFileSync(d+"/secret.json","utf8")).editToken, id=JSON.parse(fs.readFileSync(d+"/state.json","utf8")).gameId;
  const api=require("./infra/outputs.json").apiUrl;
  fetch(api+"api/games/"+id,{headers:{"x-edit-token":t}}).then(r=>r.json()).then(j=>console.log(JSON.stringify({version:j.game.version,published:j.game.published,revisions:j.game.revisions})));
' "$1"; }
NODE_USE_ENV_PROXY=1 revs study-runs/a/drowned-archive     # before and after step 2
NODE_USE_ENV_PROXY=1 revs study-runs/a/pumpkin-watch       # before and after step 3
```

   The token is read from `secret.json` and never printed.
5. **Heat Run's wreck scenario in three cameras** (acceptance row 2.2), with stream B's frame list: the command is in `docs/study/README.md` (play-live, `--scenario wreck`); output to `study-runs/live-wreck/after/`, WebP copies to `docs/study/2026-12-14/heat-run-wreck/after/` beside `before/`.
6. **The republished Bit Bounce in the real player** (row 6.2 is not claimed: stream G's scripted player has no win on the fixed build): `scripts/heavy.sh --browser node scripts/study/play-live.mjs --url https://gen-engine-ten.vercel.app/g/z3kzksdssb3vbgi4 --out study-runs/live-bitbounce/after --mode guide --budget 30`; record how far a scripted person gets: deaths, survival time in the boss fight, the boss's health left at each death.
7. **The gallery check** rides on round B's first game: it appears in the gallery with no further step, and every round B game can be reached through the gallery's pages.

## Added by the lead at 11:23 UTC

8. **The play-data notice on the title screen.** Photograph the title screen of one game with a browser save and one without, at 1280x800 and at 1366x650: the notice card must not sit on the Continue or start button (`play-live.mjs --size 1280x800` and `--size 1366x650`, title shots only; the game with a save is an open world played for a minute first in the same browser context).
9. **Round B's no-fighting game (08, hotel-heron's successor):** read the job's change list word for word; it must not blame playability for what the peace repair removed.
10. **Every round B boss fight:** walk into the boss during its first seconds after the intro and write down whether touching it hurts (a merge fault left bosses harmless by touch until their first attack ended).
11. **The creator's bar on a phone** (lead, 11:58 UTC): open one of the study's own games as its creator at 390x780 with touch (`play-live.mjs <run-dir> --title-only --touch --size 390x780`) and look at the bar above the game: the game's name must not sit under a button and the difficulty label must not be cut. File it for the owner of the bar's layout if the live site shows it.
