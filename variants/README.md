# Variants

A variant set is one base game and a few variations of it, published as separate games so the owner can play them side by side and say which they like. Each set is a folder here.

```
variants/<set>/set.json        what the set is (written by hand)
variants/<set>/<file>.json     whole replacement specs, when a variant needs one
variants/<set>/built/<key>.json   the proven bundle of one variant (written by the build)
variants/<set>/built/report.json  what the build found for every variant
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
| `title` | Optional short title for the gallery; the base game's title when absent. It does not change the title the game shows in play. |
| `patch` | Optional. Merged into every variant of the set before the variant's own patch. This is where a camera goes: `{ "meta": { "camera": "first" } }` (`overhead`, `chase` or `first`; open worlds only). |
| `rules` | Optional. `"current"` (default) builds every variant as a new game, at the current simulation and generator versions, so rules that only new games get are switched on. `"stored"` keeps the versions the base holds. |
| `example` | Optional. `true` marks a set the ops action never publishes. |
| `variants` | Two to eight entries. |

A variant:

| Field | Meaning |
|---|---|
| `key` | What the owner says back: one capital letter, optionally one digit (`A`, `B`, `C2`). Unique in the set. |
| `label` | Plain label, at most 24 characters. |
| `note` | Optional line under the label on `/variants`, at most 120 characters: what is different, in a player's words. |
| `patch` | Optional. Merged into the spec after the set's patch. |
| `spec` | Optional. A file in the set's folder holding a whole spec or bundle that replaces the base for this variant. The set's patch and the variant's patch still apply on top. |

A variant with neither `patch` nor `spec` is the base as it is, which gives the owner something to compare against.

**A patch is a JSON merge patch** (RFC 7386): objects merge key by key, `null` removes a key, and an array replaces the whole array. To change one entry of a list (one NPC's lines, one quest's stages) use a whole `spec` file instead.

The patched spec must parse (`parseSpec`). The `hud` value in the example above is a placeholder: a field a stream adds to the spec (`feel`, `meta.hud`, `meta.text`) is written in a patch exactly as compile would write it into a new game.

## What a published variant is

- Its own game in the gallery, titled `<title> · <tag> <key> · <label>` (`Saltmarrow · HUD B · Tactical`), with a Variant mark on its card and its play page, and a picture that shows the tag and key.
- Its game id is derived from the set's id and the key, so it never changes: publishing again makes the next version of the same game, and nothing is published when the bundle is the same.
- Listed on `/variants`, one block per set with the question, the variants in key order.
- Never a reference for later games: no reference card is stored or back-filled for it, and its names are not on the list of taken names.
- Play telemetry records it like any game and writes its own file under `telemetry/games/`. The lessons and the calibration pooled from all games leave it out.
- Nobody holds an edit token for it, so it cannot be revised and its controls cannot be saved.

## Build and prove

```bash
scripts/heavy.sh pnpm --filter @gen/pipeline variants build hud-city          # every variant of a set
scripts/heavy.sh pnpm --filter @gen/pipeline variants build hud-city --only B,C
pnpm --filter @gen/pipeline variants check hud-city                           # parse and static checks only, seconds
```

For each variant the build makes the spec, parses it, resolves its art against `library/manifest.json`, and verifies it the way a stored game is verified for a republish (`reverify` in `packages/pipeline/src/rebalance.ts`: the static checks, the bots, the balance pass and the test player of the game's difficulty; no model call). A proven variant is written to `built/<key>.json`; one that is not proven is reported with the checks' codes, its old file is removed, and it is never published. Commit the `built/` folder.

Each built file records a hash of what it was made from (the base, the patches, the replacement spec). The publish refuses a file whose hash no longer matches its set and asks for a rebuild.

## Publish

Locally (a data folder, nothing live):

```bash
STORAGE=local DATA_DIR=/path/to/data pnpm --filter @gen/server variants publish hud-city          # dry run
STORAGE=local DATA_DIR=/path/to/data pnpm --filter @gen/server variants publish hud-city --apply
STORAGE=local DATA_DIR=/path/to/data pnpm --filter @gen/server variants unpublish hud-city --apply
```

On the live site, by pushing `infra/ops-request.json` to `main` in a push of its own, after the deploy that carries the built files has finished:

```json
{ "note": "variants: dry run", "publishVariants": ["hud-city", "feel-city", "text-city"] }
```

prints one line per variant with what it would do. Then

```json
{ "note": "variants: publish", "publishVariants": ["hud-city", "feel-city", "text-city"], "publishVariantsApply": true }
```

publishes them. `"publishVariants": "all"` means every set here that is not an example. To take sets down again:

```json
{ "note": "variants: take down the HUD set", "unpublishVariants": ["hud-city"], "unpublishVariantsApply": true }
```

A set taken down leaves the gallery and `/variants`; its records and files stay, so play data already sent is still exported, and publishing it again brings it back. `deleteGames` with the ids the take-down prints removes them for good.

Like every ops request, only what changed in the file is acted on: to repeat a request, push the file without the key first.
