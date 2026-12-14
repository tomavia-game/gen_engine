# Review: hand-in 1 (gallery, 2776ad30) and hand-in 2 (art, 56a6670f)

Read-only review against a93d2e8e. I ran no tests and no type checks, and opened no browser. Every "confirm" line below is a suggestion; I did not run any of them.

---

## HAND-IN 1: gallery (2776ad30)

### G1. MAJOR: `--mark` writes a verdict onto a version that was never checked
- File: `packages/server/src/republish.ts:871-881` (the new mark loop).
- What is wrong: the mark is written after the whole check loop ends, with `check: { version: g.version, ... }`. Here `g` is the record as it is at write time, not the version that was verified. `RepublishOutcome` does not keep the checked version. A creator can publish a revision between the game's check and the mark. A `"republish": "all"` run checks up to 200 games one after another, so that window can last a long time. When it happens, the old version's verdict is stamped onto the new version. `handler.ts:516` shows `check` whenever `check.version === g.version`, so the creator of the mended game reads "our playtests can no longer finish it" about a version nobody checked. The comment "a new version starts unchecked" is then false.
- Case: game A at v1 fails the check. While the run checks the other games, the creator revises A to v2. The mark loop then writes `{version: 2, verdict: "fails"}`.
- Fix: keep `game.version` in the row, and in `updateGame` skip the write when `g.version !== row.checkedVersion`.
- Confirm: in `republish.test.ts`, wrap `pipeline.reverify` so that it calls `publishVersion(..., reason: "revised")` on the same id before it returns `{ ok: false }`. Then run with `mark: true` and read `getGame(id).check`.

### G2. MAJOR: the "could not be read" line is shown under a heading that says the opposite
- Files: `apps/web/lib/notes.ts:95-100` (unchanged), fed by `packages/spec/src/reference.ts` `libraryUnreadReuse()` and `packages/server/src/jobs/run.ts:157`.
- What is wrong: `Job.reuse.lines` is rendered with heading "Built on games like it" and lead "Your story and your ideas are new. These parts come from similar games in the gallery that played well:". With `library: "unreadable"`, the only line under that heading is "The library of published games could not be read, so nothing from earlier games was used." The creator is told the game was built on similar games and, in the same box, that nothing was used. Nothing in `apps/web` reads `reuse.library`.
- Impact: the live fault this hand-in exposes hit every job, so until the IAM fix is deployed every creator sees this box on the progress screen and on the play page.
- Fix: a separate note source (or a different heading and no lead) when `job.reuse.library === "unreadable"`. Add a `notes.test.ts` case for it.
- Confirm: `pnpm vitest run apps/web/lib`. Build a test job with `reuse: libraryUnreadReuse()` and print `jobNoteGroups(job)`.

### G3. MINOR: a slow but healthy library is reported to the creator as unreadable
- Files: `packages/pipeline/src/reference/check.ts:56-60`; `packages/server/src/references.ts:35-79`.
- What is wrong: a timeout now calls `onUnread("no answer in time")`, which sets `library: "unreadable"` and shows the creator's sentence. `loadReferenceCards` does more than read. It lists up to 1000 games, checks up to 40 orphan cards one at a time, makes up to 60 `getCounter` reads one at a time (new), and backfills up to 4 cards, each with an embedding call of up to 4 s. A cold worker with cards still to backfill can pass 6 s on a working library. Before this hand-in that was silent; now the creator is told the library "could not be read". The study's data also counts it as a fault.
- Suggestion: keep "no answer in time" in the build-record note but not in the creator's sentence, or start the timer only after the read and leave the backfill out of it.
- What keeps running: after a timeout, `loadReferenceCards` carries on with backfill writes (`putReference`, the new `refskip` counters). This was already the case before. A late rejection is not unhandled: `Promise.race` subscribes to the memoised promise, and `loadTakenNames` and `fake.ts` both attach handlers. I found no unhandled-rejection path.

### G4. MINOR: one transient failure blocks a game's card for 7 days
- File: `packages/server/src/references.ts:786-801`.
- What is wrong: any throw in the backfill sets `refskip:<id>` for `UNBUILDABLE_TTL_S` (7 days). That covers a throttled `getFile`, a `putReference` error, and a throw from `getCounter` itself. Republishing the game as a new version does not clear the mark. A game that could be a reference is then left out for a week because of one storage blip.
- Suggestion: mark only on a missing bundle or a parse/build error, not on storage errors, and clear the mark in `publishVersion`.

### G5. NOTE: evals cannot tell an unread library from no reuse
- File: `packages/evals/src/suites/games/index.ts:36`, `collect.ts:252-258`.
- `library` is dropped when the reuse note is copied, so an unread library becomes `reuseGames: 0`, the same as "nothing close". This matters only if an eval's refs folder fails to read. Not a regression.

### G6. NOTE: on privacy, I found no leak
- `errorName` keeps only a plain identifier. The names and check logs use it. The note, report, build record and job carry only the class name. The one deliberate `console.error(..., err)` in `jobs/host.ts:542` logs the whole error. The backfill `console.error` in `references.ts:799` also logs whole storage errors, but that predates this hand-in. The test fixtures use `000000000000` and `some-role` (placeholders, not real ids). The `run.ts:281` catch still logs `err.message`, but the load errors no longer reach it, because `referenceCheck` catches them.

### G7. NOTE: tests
- `references-unread.test.ts`, `check.test.ts` (the new cases) and `e2e.test.ts` (the unread case) would fail without the change: the host returned `[]`, and `onUnread` did not exist.
- Gaps:
  - No test for G1 (a revision during a mark run).
  - No web test that the unread note is not shown under the "Built on games like it" lead (G2).
  - No test that a timeout on a healthy library is not reported to the creator (G3).
  - No test that a republished version clears `refskip`.
- `references-removed.test.ts` "every write of a publish, failing in turn" and `stages/changes.base.test.ts` test older behaviour, not this hand-in.
- `storage/iam.test.ts` depends on `infra/stack.yaml`, which arrives from the merge. At 2776ad30 both roles list `${Table.Arn}/index/gsi1`, so it should pass.

### Read and found sound (hand-in 1)
- Every caller of the load now catches:
  - `loadTakenNames` catches and returns `[]`.
  - `referenceCheck` catches inside its race, and `run.ts` adds a `.catch` on top.
  - `fake.ts` catches.
  - `finish.ts` only reads `run.libraryUnread`.
  - `JobHost` is the only server host with `loadReferences`.
  - No API route or republish path calls it.
  - A storage fault therefore does not fail a job.
- The plan phase reaches the load only through `loadTakenNames`.
- The contract changes are additive and optional: `GameCheck`, `GameRecord.check`, `ReuseNote.library`. Records without them read as before.
- `check` is returned only to the holder of the edit token, never in the listing. It is dropped on every publish, on both the draft path and the version path.
- `--mark` never goes with `--apply` (script, ops plan and workflow) and never publishes.
- The new game's reference card is built independently of `reuse`. An unread library does not change the card.
- No new code carries a name, a line of dialogue or a mission title between games.
- AWS storage keeps `check` (the game is stored as a JSON doc) and drops the `undefined` (`removeUndefinedValues`).

### Not read (hand-in 1)
- How republish handles reference cards and reused sprites when a game is deleted or republished (`rebuiltCard`, the deletion path). These are unchanged here; I read only the diff around them.
- `docs/feedback/*`, `OPERATIONS.md` beyond the `--mark` paragraph, and the internals of `revise.ts` other than `checkLine`.

---

## HAND-IN 2: art (56a6670f)

### A1. BLOCKER: library art replaced in place under the same id and file, and the war horse's frame layout changed
- Files: `library/manifest.json` (entries `veh_fb_war_horse`, `tex_road_haunted_trail`), `library/vehicle/veh_fb_war_horse.webp`, `library/texture/haunted/tex_road_haunted_trail.webp` (binary changed), `packages/assets/src/taxonomy/fb_survival_spooky.ts:125`.
- What is wrong: all 3,189 ids from a93d2e8e still exist, but two were redrawn in place. Same id and same `file`, with a new sheet (`#0` became `#1`).
  - `veh_fb_war_horse`: w 1470 became 1388, h 359 became 347, and every frame rectangle moved. Old `dir[4]` was x 949, w 135. New `dir[4]` is x 888, w 114, and `top` now starts at x 1004.
  - A stored bundle keeps the old `Asset` entry with the old frames (`ResolvedAssets.assets`). The runtime scales the frames by `tex.width / a.w` (`packages/runtime/src/assets/library.ts:209-215`). With the new file, old frames are cut at the wrong places: frame 1 takes 17 px of frame 2, and the last `dir` frame takes part of the top view. Every published game with the black war horse as a mount gets a mis-cut sprite with wrong anchors.
  - `infra/deploy.sh:158-164` uploads library files with `max-age=31536000, immutable`, on the rule "new art gets new names", and nothing invalidates the CDN. Browsers and the edge that already hold the old file will keep it for a year, so new games (new frames) are mis-cut the other way.
  - The haunted trail texture has no frames. It just changes the look of every stored haunted game, against "stored games keep their art".
- Fix: give the redrawn art new ids and new file names (for example `veh_fb_war_horse_2`, `tex_road_haunted_trail_2`), restore the old files and entries byte for byte, and let the picker prefer the new ones.
- Confirm: `git show a93d2e8e:library/vehicle/veh_fb_war_horse.webp | identify -` against the working file. Then load a stored bundle that references `veh_fb_war_horse` in the dev harness (one browser, under `scripts/heavy.sh --browser`).

### A2. MAJOR: the tie rule in `settingOf` gives non-station games a setting from a stray word
- File: `packages/pipeline/src/assets/setting.ts:53-58`.
- What is wrong: before, a tie returned no setting. Now a setting that the words name, but that only ties, wins. The scifi word list matches very common words: `futur\w*` ("future"), `neon`, `space\w*` ("parking space", "spacious"), `colony`, `mars`, `planets?`.
- Case: a present-day courier game with districts downtown and harbor (modern 2 + 1 = 3). Its synopsis says "neon-lit streets" or "fight for a better future", so scifi gets 3. That ties 3:3, and the game now resolves to `scifi`. Before it got none.
  - `open.ts` then puts every other setting, `modern` included, into `avoid` (`otherSettings`) and prefers scifi townsfolk, set pieces and rides. A modern city game loses its modern pieces.
  - The station test's negative case only checks that `space_station` terrain is not used. It does not check the setting.
- Fix: limit the tie-break to biome-only votes against a word hit that is not in a weak list (drop `neon`, `futur\w*`, `space\w*`), or require `onStation`.
- Confirm: write a small script that runs `settingOf` over the stored specs in `packages/pipeline/smoke-results/` and `docs/study/2026-12-14/data/*/bundle.json` at both commits and diffs the results.

### A3. MINOR: false positives in `onStation`
- File: `packages/pipeline/src/assets/setting.ts:71`.
- The train, police and radio station cases are safe: "station" must follow space, orbital, ring, star, moon and the like. But all of these match:
  - "Lone Star station" (`star station`), in a frontier game with a town district.
  - "Evening Star dock", "Half Moon port".
  - "Star City".
  - "orbital" on its own: "call in an orbital strike" in a city crime game.
  - "spaceship" in passing.
  - "Mars colony" or "lunar colony" on a planet's surface.
- In each case every city, downtown, harbor and suburbs district draws station decks, hull facades and station props. Regional games are affected too (`slots.ts:98`).
- Confirm: a unit test of `onStation` over these phrases.

### A4. MINOR: `wholeWindows` merges neighbouring windows and shutters into one lit block
- File: `packages/runtime/src/render3d/open/glass.ts:117-180`.
- What is wrong:
  - Cells are grouped after a 3-cell dilation, so glass up to 6 cells apart forms one group. On the 64-cell grid that is about 9% of the image copy, about 19% of a tile.
  - Two sash windows with a narrow pier, or a window with painted shutters (which the colour rule finds as "glass", being far from the wall's median), make a group within the 60% span. Its rectangle easily reaches the 25% coverage test, so the whole rectangle is lit, the pier or shutters included.
  - Filling raises the window share. A facade near 50% can become a curtain wall (`share > 0.5`), and one near 75% loses its windows altogether (returns null).
  - This is runtime code, so it changes the night look of every stored game.
- On the maths, I found no problem:
  - No division by zero: `glass >= 4` gives `w, h >= 1`, so `rx, ry >= 0.5`.
  - The corner probes stay in range: `ix <= (x1 - x0) / 4`.
  - It costs about 200k operations once per facade load, nothing per frame.
- The cameras: the mask is in texture space, so the result is the same in overhead, chase and first person. A merged block reads worst in first person.
- Gap: the new test has one window per tile only. Add two windows 4 to 5 cells apart and one window with shutters, and assert that the pier between them stays wall.

### A5. NOTE: best explanation for the lit rectangle half a window beside the window on upper floors (unsure)
- I found no shear or offset in the mask code. `glassFacade` and `writeGlassAlpha` use the same grid, and layers.ts computes the mask on the same pixels it uploads. The stream reports the frame is byte-identical with and without the mask change, so the lit area there is probably not the mask. Two causes in `packages/runtime/src/render3d/open/worldMaterial.ts`:
  1. **Most likely cause of "upper floors only": bays are half an image copy wide.**
     - The texture is sampled at `u * FACADE_W/2` (line 81), one image copy per two tiles. Lighting is decided per bay at `floor(u * FACADE_W)` (line 120), two bays per image copy, with the boundary at the copy's centre.
     - The new facades were drawn as "one centred opening" per storey, so that window straddles the bay boundary, and each half is lit or not by its own hash (`cell = (bay, fl)`).
     - On the ground floor `share = min(0.9, uLit + 0.35)` (line 112), so both halves almost always light and the window looks right. On upper floors `share = uLit`, so often only one half lights: a lit rectangle shifted by half a window. That fits "ground floor in place, upper floors displaced".
     - Fix: decide per image copy (`floor(u * FACADE_W/2)`) for art with a mask.
  2. **Alternative: the facade's mask was rejected.**
     - `glassFacade` returns null when the window share is under 3% (one small centred window on a 64x64 grid can be about 2%). The layer then carries `ALPHA_PLAIN`, and the shader lights its own rhythm for homes and shops (line 124): bay centres at copy-u 0.16 to 0.34 and 0.66 to 0.84. That is a quarter of a copy, about half a window pitch, beside a window at 0.5.
     - This matches "byte-identical with and without the mask fix" but not "upper floors only".
- Confirm:
  - (a) Run `glassFacade` on that facade's webp drawn at the layer size used in layers.ts, and print whether it returns null and its share.
  - (b) Change line 120 to `floor(vUvw.x * FACADE_W/2)` and take the same frame again (one browser, under `scripts/heavy.sh --browser`).

### A6. NOTE: tests
- `glass.test.ts` "makes a window whole" fails without `wholeWindows`: the bars are classed as frame and the curtain is under the 48-unit distance. That is good.
- `study-a-station.test.ts` (positive part) fails without the station steps.
- `study-a-seam.test.ts` covers #59 and #60, which are not changed in this hand-in. It is a regression test of earlier work.
- Gaps:
  - Nothing tests the `settingOf` tie rule directly, and nothing covers its effect on a non-station game (A2).
  - No `onStation` false-positive test (A3).
  - No manifest test that every id in the last release keeps its `file`, `w`, `h` and `frames` (A1). Such a test would have caught A1.

### Read and found sound (hand-in 2)
- The picker change in `open.ts` adds the station step only when `onStation`, and `themeArtBiome` returns early only when `onStation`. With `onStation` false, every other setting's streets resolve exactly as before. A2 is the only regression for other games.
- Picks are deterministic for a given spec: regexes over meta text, and the tie order comes from region order. The browser does not re-run the picker. Stored bundles carry their `slots` and their `Asset` entries, so a picker change does not change a stored game, but A1 changes the files those entries point to.
- No id was removed or renamed, and no asset was added.

### Not read (hand-in 2)
- `library/_jobs`, `library/ledger.jsonl`, the webp contents other than the one study frame, `packages/server/src/storage` (from the merge), and `docs/feedback/streams/i-art.md` beyond the window section.
