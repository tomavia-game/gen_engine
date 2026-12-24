# Variants

A variant set is one base game and a few variations of it, published as separate games so the owner can play them side by side and say which they like. Each set is a folder here.

```
variants/<set>/set.json        what the set is (written by hand)
variants/<set>/<file>.json     whole replacement specs, when a variant needs one
variants/<set>/built/<key>.json            the proven spec, balance and playtest line of one variant (written by the build)
variants/<set>/built/assets.<hash>.json    the art of those variants, stored once for all that share it
variants/<set>/built/report.json           what the build found for every variant
```

The folder name is the set's id: lowercase letters, digits and hyphens, 3 to 24 characters (`hud-city`, `feel-city`, `text-vale`).

## set.json

```json
{
  "name": "First-person city HUD",
  "tag": "HUD",
  "question": "Which HUD do you like on a first-person city game?",
  "base": { "fixture": "open_saltmarrow" },
  "title": "Saltmarrow",
  "patch": { "meta": { "camera": "first" } },
  "variants": [
    { "key": "A", "label": "As it is today" },
    { "key": "B", "label": "Tactical", "note": "Small map, ammo by the crosshair.", "patch": { "meta": { "hud": { "style": "tactical" } } } },
    { "key": "C", "label": "Rewritten", "spec": "c.json" }
  ]
}
```

| Field | Meaning |
|---|---|
| `name` | Plain name of the set, at most 40 characters. Heads the set's block on `/variants`. |
| `tag` | One short word, at most 8 characters, that goes into every title: `HUD`, `Feel`, `Text`. |
| `question` | One line for the owner, at most 140 characters. |
| `base` | `{ "fixture": "<id>" }` (an id from `packages/spec/src/fixtures`: `side_emberwake`, `top_lanternfox`, `open_saltmarrow`, `open_sundered_vale`) or `{ "path": "<file>" }`, a spec or a bundle in the repo, path from the repo root. |
| `title` | Optional short title for the gallery, at most 30 characters; the base game's title when absent. It does not change the title the game shows in play. |
| `patch` | Optional. Merged into every variant of the set before the variant's own patch. This is where a camera goes: `{ "meta": { "camera": "first" } }` (`overhead`, `chase` or `first`; open worlds only). |
| `rules` | Optional. `"current"` (default) builds every variant as a new game, at the current simulation and generator versions, so rules that only new games get are switched on. `"stored"` keeps the versions the base holds. |
| `example` | Optional. `true` marks a set that is never published on the live site: `"all"` leaves it out and the publish refuses it by name. `example-levels` is the one kept here; the `variants` browser flow builds and publishes it on a local site. |
| `variants` | Two to eight entries. |

A variant:

| Field | Meaning |
|---|---|
| `key` | What the owner says back: one capital letter, optionally one digit (`A`, `B`, `C2`). Unique in the set. |
| `label` | Plain label, at most 24 characters. |
| `note` | Optional line under the label on `/variants`, at most 120 characters: what is different, in a player's words. |
| `patch` | Optional. Merged into the spec after the set's patch. |
| `spec` | Optional. A file in the set's folder holding a whole spec or bundle that replaces the base for this variant. The set's patch and the variant's patch still apply on top. A spec without art of its own keeps the art of a base that is a bundle, so the variants of a set look the same. |

A variant with neither `patch` nor `spec` is the base as it is, which gives the owner something to compare against.

**A patch is a JSON merge patch** (RFC 7386): objects merge key by key, `null` removes a key, and an array replaces the whole array. To change one entry of a list (one NPC's lines, one quest's stages) use a whole `spec` file instead.

The patched spec must parse (`parseSpec`), and every field a patch sets must still be there after parsing: a field the spec does not know is refused, not dropped silently. The `hud` value in the example above is a placeholder; write a field such as `feel`, `meta.hud` or `meta.text` exactly as compile writes it into a new game.

## What a published variant is

- Its own published game with its own play page, titled `<title> · <tag> <key> · <label>` (`Saltmarrow · HUD B · Tactical`), with a Variant mark on its play page and a picture that shows the tag and key.
- Not on the gallery's shelves or the home page. The gallery lists each set once, below the shelves, with a link to the set's block on `/variants`.
- Its game id is derived from the set's id and the key, so it never changes (`variants list` prints it). Publishing a rebuilt variant makes the next version of the same game; publishing the same build again changes nothing; a new label, note or question updates the game without a new version.
- Listed on `/variants`, one block per set with the question, the variants in key order. The page starts with an index of the sets.
- Never a reference for later games: no reference card is stored or back-filled for it, and its names are not on the list of taken names.
- Left out of the check of every published game (`"republish": "all"`) and of the old-drafts back-fill. Its proof is its set's build.
- Play telemetry records it like any game and writes its own file under `telemetry/games/`. The lessons and the calibration pooled from all games leave it out.
- Nobody holds an edit token for it, so it cannot be revised and its controls cannot be saved.

## Build and prove

```bash
pnpm --filter @gen/pipeline variants list                                     # every set, its keys and game ids; built, stale or not built
pnpm --filter @gen/pipeline variants check hud-city                           # parse and static checks as the build judges them, seconds
scripts/heavy.sh pnpm --filter @gen/pipeline variants build hud-city          # every variant of a set
scripts/heavy.sh pnpm --filter @gen/pipeline variants build hud-city --only B,C
```

For each variant the build makes the spec, parses it, resolves its art against `library/manifest.json`, and verifies it the way a stored game is verified for a republish (`reverify` in `packages/pipeline/src/rebalance.ts`: the static checks, the bots, the balance pass and the test player of the game's difficulty; no model call). A proven variant is written to `built/<key>.json`; one that is not proven is reported with the checks' codes, its old file is removed, and it is never published. The command exits non-zero when any variant is not proven. Commit the `built/` folder.

Build when nothing else heavy runs on the machine. The playtests have wall-clock budgets, so a busy machine cuts them short. A variant the bots finished but the test player had no time to judge is played once more; if that fails too it is reported as `human.unproven` and not written. Build it again later, or pass `--unjudged` to accept it with the line that says it was not played through.

A 2D game takes about 20 seconds per variant and 200 KB; an open world about 70 seconds and 400 KB, most of it art that the set stores once.

Each built file records a hash of what it was made from (the base, the patches, the replacement spec). The publish refuses a file whose hash no longer matches its set and asks for a rebuild. The hash does not see a change to the simulation, the generator or the checks, so build every set again on the tree that is released.

## Text variants written by the default models

`packages/pipeline/scripts/text-variants.ts` rewrites a stored game's text in other styles and writes each as a replacement spec into a set. A build workspace has no Anthropic key, so there the stand-in models write it. To have the default models write it, push `variants/text-request` in a push of its own (`.github/workflows/text-variants.yml`): one line per set, run only on the branch its `@branch` line names, capped by its `@cap` line. The run's annotations name the models, the cost and the word count of each variant, and the workflow commits the specs to the branch. Fetch them, build the set again, and comment the request's lines out in the commit that holds the rebuilt files.

## Publish

Locally (a data folder, nothing live):

```bash
export STORAGE=local DATA_DIR=/path/to/data PUBLIC_BASE_URL=http://localhost:3000
pnpm --filter @gen/server variants publish hud-city          # dry run
pnpm --filter @gen/server variants publish hud-city --apply
pnpm --filter @gen/server variants unpublish hud-city --apply
```

`PUBLIC_BASE_URL` is the address of the local site, because a game's record holds the addresses of its files. The site started with `DATA_DIR=/path/to/data PIPELINE=fake pnpm dev` then shows the games, `/variants` and their art from `library/`. `--examples` lets a local run publish an example set, and `--root <folder>` on either command reads and writes `variants/` under another folder.

On the live site, by pushing `infra/ops-request.json` to `main` in a push of its own, after the deploy of the code that knows variants has finished and with the `built/` folders committed. Add the keys to the file and leave the keys already there as they are (only a key that changed is acted on):

```json
{ "note": "variants: dry run", "publishVariants": ["hud-city", "feel-city", "text-city"] }
```

prints one line per variant with what it would do (`ops-request.yml`, step "Publish or take down variant sets"; the script and the publish function are the ones the local commands run, on the live store). Then

```json
{ "note": "variants: publish", "publishVariants": ["hud-city", "feel-city", "text-city"], "publishVariantsApply": true }
```

publishes them. `"publishVariants": "all"` means every set here that is not an example. To take sets down again:

```json
{ "note": "variants: take down the HUD set", "unpublishVariants": ["hud-city"], "unpublishVariantsApply": true }
```

`"unpublishVariants"` without `"unpublishVariantsApply": true` is a dry run too. A set taken down leaves the gallery and `/variants`; its records and files stay, so play data already sent is still exported, and publishing it again brings it back at the version it had. `deleteGames` with the ids the take-down prints removes them for good.

Like every ops request, only what changed in the file is acted on: to repeat a request, push the file without the key first.
