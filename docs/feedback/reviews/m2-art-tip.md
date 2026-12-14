# Review: art stream tip e1750ada (origin/claude/dazzling-turing-xmvez6-art)

Scope: `git diff origin/claude/dazzling-turing-xmvez6...e1750ada` (merge base 6c961ffd; integration HEAD 0c7eaa6b), 19 commits.
Read only; no tests or typechecks run. Released library state: a93d2e8e.

## Verdict

No BLOCKER. The fix holds: every library file that any AWS deploy of `main` ever shipped is on the tip at its
old name with the bytes it shipped with, apart from `character/chr_chef.webp`, which shipped twice under one name
before this stream. The runtime table routes every stored chef entry to a fresh file name. Findings below are MINOR or NOTE.

## 1. files.lock and lock.test.ts: CONFIRMED

- `library/files.lock` has 3,210 lines in the form `sha256 size path`. I recomputed sha256 and size for every blob
  under `library/` at e1750ada (leaving out manifest.json, ledger.jsonl, files.lock and _jobs/, as `libraryFiles`
  does) and diffed the result against the lock: they are identical, 3,210 = 3,210.
- The test reads the bytes. `lock.ts` `hashFile` does `readFileSync(path)` and then `createHash("sha256")`. `checkLock`
  reports `missing`, `changed` (size or sha differ) and `not locked` (lock.ts:63-75). In lock.test.ts, test 1
  expects `checkLock(library)` to be `[]`, and test 2 checks that every manifest `file` is in the lock.
- Coverage: the lock holds every file under library/ except the bookkeeping files. That covers everything a
  manifest entry or a stored game can name. It also holds `_spike/*`, which the deploy does not upload, so it does no harm.
- Nothing skips it. There is no `.skip`, `skipIf` or env switch in lock.test.ts or retired.test.ts. The root
  `vitest.config.ts` includes `packages/*/src/**/*.test.ts`, and `.github/workflows/ci.yml:42` runs `pnpm test`.
- The test also pins the war horse and trail to their release hashes (`3893c6143442`, `3df3cc28e79b`), which
  match the a93d2e8e blobs.

## 2. gen --redo / --lock, other write paths: CONFIRMED, with one MINOR

- runner.ts:404-413: before writing, each output goes through `freeFile(...)`, which returns a `_rN` name when the
  base name is locked and the bytes differ. `resetJob` (runner.ts:434-436) no longer deletes locked files.
  `appendLock` throws, changing nothing, on `missing` or `changed`, and appends only (lock.ts:83-92).
- Other paths that write files: `writeManifest` writes manifest.json only. gen-library `--contact`,
  `batch-sheets.ts` and `review-frames.ts` write to a work or out dir. In packages/assets there is no optimise,
  repack or "fix" mode that writes into library/. The only path that writes art into library/ is `runJob`, and it
  is guarded. (batch-sheets and review-frames take an arbitrary out dir, so a person could point them at library/,
  but the lock test would then fail.)
- **MINOR (re-pointing, not overwriting):** `freeFile` checks for identical bytes only under the name it is given,
  and `runJob` always passes the base name (`fileFor(e)`), never the current `_rN`. As a result:
  - A `--reprocess` of `fb_veh_war_horse` or `fb_tex_road_haunted_trail` that reproduces the `_r1` bytes skips
    `_r1` (it is locked) and writes a duplicate `_r2`.
  - A reprocess of `chr_chef` reproduces bytes equal to the locked `chr_chef.webp` (the two files are
    byte-identical), so the manifest moves back to the retired name.

  Neither case overwrites a file, and lock.test ("point at a new one") plus retired.test ("the old file is no
  entry's file") would fail. Suggested fix: in `freeFile`, return the first locked `_rN` whose hash equals the bytes.

## 3. Byte-for-byte restore: CONFIRMED for the horse and trail; for the chef, the a93d2e8e bytes are present but are not the original picture

| path | a93d2e8e blob | e1750ada blob |
|---|---|---|
| vehicle/veh_fb_war_horse.webp | c7c22549 | c7c22549 (same) |
| texture/haunted/tex_road_haunted_trail.webp | c1076074 | c1076074 (same) |
| character/chr_chef.webp | 7549ecfe | 7549ecfe (same) |
| vehicle/veh_fb_war_horse_r1.webp | (none) | c3c34975 (the cf7efadd redraw) |
| texture/haunted/tex_road_haunted_trail_r1.webp | (none) | 800f1217 (the cf7efadd redraw) |
| character/chr_chef_r1.webp | (none) | 7549ecfe (the same bytes as chr_chef.webp) |

**Chef.** The in-place overwrite of the chef is older than a93d2e8e. Commit a8dde98a ("chr_chef redrawn under the
same id"), which is an ancestor of a93d2e8e and of main, replaced blob 6c100101 (1627x320, sheet `chr_chef#0`) with
7549ecfe (1258x320, `chr_chef#1`).

AWS deploys of main (from `gh api .../deploy-aws.yml/runs`):
- d90af967, b9869a3a and f6758bc6 shipped 6c100101.
- a93d2e8e, 5353c09e, c7aadbbf and dedb2165 shipped 7549ecfe.

So both versions went out under one name, and the a93d2e8e bytes are already the second sheet. The tip keeps them
at `chr_chef.webp` and adds an identical `chr_chef_r1.webp`. The original 1627 sheet is not restored: per the
README it was withdrawn for likeness.

Which stored games draw correctly after the tip (both only through `replaceRetiredFiles`):
- Round A games (e.g. sky-shepherd, stored entry 1627 wide, frames from `chr_chef#0`) are rewritten to
  `chr_chef_r1.webp` with the 1258 frames. They draw correctly, but they show the new chef, not the one they were made with.
- Round B games (e.g. drowned-archive, stored 1258 at `chr_chef.webp`) are rewritten to `_r1` with the same frames.
  They draw correctly.

Without the table, round B games would still cut correctly wherever the CDN serves the new bytes. Round A games
would be broken. And any edge or browser cache still holding the 6c100101 bytes under the immutable header would
break round B games. Moving both rounds to a name that was never cached is what makes the fix safe.

**Whole-library check of deploys.** I took every library blob from every deployed main sha plus origin/main and
compared each with the tip. Every path is present, and the only path whose bytes differ is chr_chef.webp.
- NOTE: `vehicle/veh_wreck_hover_dirs.webp` was also overwritten in place on the integration branch (aa052aa
  1946 px, then 9a1484c 1803 px, commit 56f66a92). The old version was never in a deployed sha, so no stored game
  can name it. Nothing to do.

## 4. Where stored asset entries become loaded art: CONFIRMED for every path that draws a stored game

Paths that apply the replacement:
- `GamePlayer.tsx:27`: `useMemo(() => replaceRetiredFiles(props.assets), ...)`. It is passed to the controller in
  `live` (:35), and from there to `renderer.init` (controller.ts:136/143 reads `this.props.assets`), to renderer
  switches (the same `live` props), to the `ctrl.assets` getter and to `<Hud assets>` (:84). No `props.assets`
  is used anywhere else.
- `apps/web` reaches the runtime only through `GamePlayer` (components/player/Player.tsx). The share page,
  gallery, home page and opengraph image use stored thumbnails, not library sprites.
- The dev harnesses all apply it: harness.ts:90, harness3d.ts:44, harnessOpen.ts:47, open2d.ts:74, wreck.ts:71 and
  dev-ui/main.tsx:50. `dev/player.tsx` and every Playwright script (player-check, open-shell, controls-check,
  motion-check, flesh-shots and the live study player play-live.mjs) go through GamePlayer.

Paths that do not apply it, all NOTE:
- `scripts/study/node/assets.ts`, an audit that reads stored assets (it does not draw).
- `runtime/src/ui/assets.ts` and `assets/slots.ts` take whatever `ResolvedAssets` they are given; they are
  downstream of GamePlayer.
- A slot's own `url` (per-game sprites) is not touched. That is correct, because those files are not library files.

The function itself (retired.ts:74-84):
- It does not mutate its input, keeps `id`, and returns the same object when nothing matches.
- It is idempotent, because the replacement file is never a key of the table, and a test asserts this.
- Unrelated entries keep their identity (`toBe(OTHER)`).
- retired.test also checks the table row against the live manifest entry and checks that the file exists.

NOTE: round A games stay broken on the live site until the web app carrying this runtime is deployed to Vercel.

## 5. Manifest: CONFIRMED

- 3,201 entries (the base had 3,189): 12 new, none removed, no duplicate ids.
- `file` changed only for chr_chef, veh_fb_war_horse and tex_road_haunted_trail, each to `_r1`. No other entry changed.
- Every manifest file is in the lock and present. No two entries share a file (the base had none shared either).
- For the 3 `_r1` files and the 12 new files I read the WebP header sizes: they equal the manifest w/h, and every
  frame lies inside the image.

## 6. resolve.ts head-noun rule: PARTLY

- Rule (resolve.ts:232-235): `const head = lookHead(n.text); if (head && offline && namesIt(offline.asset, head) && !namesIt(chosen.asset, head)) continue;`.
  It only stops the model from replacing an offline pick that names the head noun. It never makes a pick worse.
- **MINOR:** unlike `cardHeroMismatch`, this rule does not skip `GENERIC` heads ("man", "woman", "girl"...), and it
  runs for every slot kind. A look such as "old woman, shawl..." keeps an offline pick tagged `woman` against a
  better model choice tagged `female`/`adult`, and an accidental match such as "night guard" vs a "Guard Dog" also
  holds. `namesIt` matches name words and tags exactly. A plural is stripped with `/s$/`, which is crude
  ("glass" becomes "glas") but checks `t === word` first. Suggest reusing `GENERIC` here.
- **MINOR (cosmetic):** `namesIt` was inserted between the doc comment `/** A fit that marks a slot for a custom sprite. */`
  and `needsSprite`, so that comment now sits on the wrong declaration (resolve.ts:57-62).
- Default path: identity.test.ts and everything under `pipeline/src/elements`, `prompts` and `authoring` are
  unchanged in the diff, so the hashes stand. Asset resolution itself changes for every model, which is intended:
  `entityNeeds` replaces `entitySlots` in matchEntities, the sprite queue, reference reuse, the visual plan and the
  evals, so the asset_match user message now carries the refined need text.
- NOTE: `packages/evals/src/suites/match/games.ts:13` still imports `entitySlots`, which is now unused. This is
  harmless because `noUnusedLocals` is not set.

## 7. Twelve new assets: CONFIRMED (the ledger is per generation job)

- All 12 have a manifest entry with tags and a file. Each file is in the lock, and each has a `_jobs` record.
- Ledger: one line per image request. The 8 icons share `fb_recur_icons#0`. The parka heroine, reindeer, coupe_2 and
  barge (#0, #1, #2) have their own lines, plus the horse #1 and trail #1 redraws: 9 lines in all.
- I checked names, tags and descriptions against `packages/design/src/names.ts`. The only hits are the common words
  " and " and "inside" (in "lit from inside"), and both are in the excluded-common-words list. No existing IP.

## 8. Setting detection A2/A3/A4: CONFIRMED; none of it is in sim or worldgen

- A2 (setting.ts):
  - `neon|futures?|space|planets?` moved from `WORDS` to `HINTS`, worth 1 (`HINTED`), added only when the setting
    is not otherwise named.
  - The tie-break returns only a setting in `named`. A hint alone (1) stays under the threshold of 2.
  - Tested in setting.test.ts ("on a tie, only a setting the game's words name...", including "parking space" and
    "save the planet").
- A3: `STATION` regex plus `onStation`/`namesStation`, which require a place in orbit
  (`space|orbital|orbiting|ring|asteroid|deep space` + station/habitat/colony/port/dock), a spaceport, being aboard
  a starship/spaceship/spacecraft, or a generation ship or space elevator. It is tested with 10 yes and 14 no
  phrases.
  - MINOR edge: "ring docks" or "ring port" in a present-day harbour game would count as a station.
- A4: `runtime/src/render3d/open/glass.ts`, `panesOfOne`: pieces join only within `PANE_GAP`, within `PANE_COLOUR`,
  and with `BAR_SHARE` of the gap being glazing, not plain wall. Tested in glass.test.ts (the brick pier between
  two windows stays wall; the frame next to painted shutters is not lit).
  - This is renderer-only. It changes how the night windows of stored open worlds look, but nothing about their
    simulation.
- **No file under packages/sim or packages/worldgen changes in this diff** (`git diff --stat` on both is empty).

## 9. packages/spec: CONFIRMED, no change

The diff under packages/spec is empty. `Asset` and `ResolvedAssets` are used as they are.

## 10. Secrets and URLs: CONFIRMED clean; one NOTE

- There are no keys, tokens, account ids or email addresses in the diff.
- NOTE: `docs/study/2026-12-14-b/data/ice-shelf/live/log.jsonl` and `report.md` contain the public site's hostname
  and a game page URL. The same hostname is already in docs/OPERATIONS.md on main and in about 67 files on the
  integration branch, so nothing new is exposed.

## Summary of ratings

- BLOCKER: none.
- MAJOR: none.
- MINOR:
  - (2) `freeFile` does not recognise an existing locked `_rN` with the same bytes. A reprocess duplicates to
    `_r2`, or moves chef back to the retired name; tests catch both.
  - (6) The head-noun rule does not skip generic person heads and can hold an accidental match; a doc comment is misplaced.
  - (8) The "ring dock(s)/port" phrasing counts as a station.
- NOTE:
  - The hover wreck was overwritten in place but never deployed.
  - Round A chef games show the new chef, not their original one.
  - Round A games stay broken until the web app is deployed.
  - Unused `entitySlots` import in evals.
  - The public hostname appears in the study logs.
