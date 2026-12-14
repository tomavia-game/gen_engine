# Review: visuals stream (B) hand-in 4da254d0, against the earlier review of 3bcba88e

Read-only. Every file:line is at 4da254d0 unless it says otherwise. The prior review is `8d41de49:docs/feedback/reviews/m2-visuals-tip.md`.
Stream commits read in full: 4a470305, c67a7ef7 (names), 05448220 and 9f3be240 (judge), f55f9fa1 and 0586d014 (rematch),
6e4bf353 (#194 tuft fade), 099afa64 (#193 signs), 0f89008c (sky floor), 3e3bd662 (tests after merge) and 849d5bb7 (doc).

## Verdict

I found no BLOCKER. Both MUST items are fixed, and each has a test that would fail without its fix. The stated caps hold.
No MAJOR either. The MINORs below are about wording, an ordering difference in the scrub, a two-level portrait chain,
and the HUD-corner reserve. The reserve changes how labels look in every stored city or life game.

## 1. MUST items and stated rules

### MUST 1, protected names in image prompts: FIXED (sure)
- The helper is `packages/pipeline/src/assets/imagePrompt.ts:19-26`. `imagePrompt` runs `scrubText` over the whole
  finished prompt and then appends `IMAGE_STANDING_LINE` once. `sendImage` calls `run.models.image` with that prompt.
- Every call site in the repository that reaches an image or image-edit model at game time
  (`git grep "\.image\("`, `images.generate|edit` across packages and apps):
  - Title card: `assets/resolve.ts:224` calls `sendImage`. The whole card prompt is joined (brief scene, tone, hero
    look or library hero line) before the call, so all of it is scrubbed.
  - Sprites (early pass and late pass, both through `generateOne`): `assets/resolve.ts:429` calls `sendImage`.
    `n.text` (item and weapon name plus look) is inside `prompt` before the scrub.
  - State-image edits: `visuals/stateImages.ts:151` calls `sendImage`. The input image is the game's own `gen:` sprite.
  - `prompts/mature.ts:167` (`withContentPolicy`) appends `MATURE_IMAGE_LINE` or `TONED_IMAGE_LINE` after the scrub.
    These are fixed constants with no model text in them, so nothing is concatenated after the scrub that could carry a name.
  - `providers/router.ts:376` and `providers/openai.ts:163/167` are the implementations below the helper.
  - The pipeline imports from `@gen/assets` only search, raster and process code. It never imports the art
    library's image client (`packages/assets/src/client.ts`), so library generation is offline tooling, not game time.
    The server makes no image call (its `fake.ts` writes a 1-px PNG).
- Tests: `assets/imageNames.test.ts`.
  - It drives the real `startTitleCard`, `generateNow` (that is, `generateOne`) and `editImage` with names from `names.ts`
    in an item name, a weapon name within a phrase, an NPC name and role, the hero look, and the card text and tone.
  - It runs with and without the mature wrapper.
  - It asserts that no name is in any prompt, that the standing line appears exactly once, and that the look words survive.
  - At 4a470305 `imagePrompt.ts` exported only the constant, so the test fails before c67a7ef7 (both the names check and the standing-line check).
  - A source scan (`imageNames.test.ts:101-119`) fails on any `models.image(` outside the helper, the providers, `mature.ts` and the test fakes.
- Refusals: providers, `retry.ts` and `protected.ts` are unchanged in the delta. A refused sprite is still caught at
  `resolve.ts:448-450` (`failed`, never asked again via `neverAgain`). The card resolves to undefined. An edit returns undefined and becomes `failed`.
  The scrub and the standing line are applied before the first call on every request, not in response to a refusal. No violation.
- Weak spot, MINOR, sure: the scan is a regex on `models.image\s*\(`. A destructured `const { image } = run.models`
  or `models["image"](` would pass it. There is none today.

### MUST 2, the judge's wording: FIXED (sure)
- Code: `visuals/judge.ts:113-143`. `judgeSprite` returns `not_judged` with a cause class: `no_budget`, `no_time`,
  `error`, `timeout` or `schema`. `resolve.ts:446` records `judged: "not_judged", cause`. `visuals/base.ts:136-138` marks the
  `made` row `checked: false`. The spec field is additive: `packages/spec/src/visuals.ts:252-256`, `checked?: boolean`.
- Creator page: `apps/web/lib/notes.ts:128-134` gives "N new picture(s) could not be checked and is/are used as drawn[: names]".
  The test is `apps/web/lib/notes.test.ts`, "says plainly when a new picture could not be checked". It checks the exact
  sentence with "Brass Key", the older record without marks, and that a fully judged record gets no line. It would fail without the change.
- Operator line: `visuals/act.ts:183-190` `warnUnjudged` writes a console.warn and a job note. Tested in `visuals/generate.test.ts`.
- Docs: `docs/PIPELINE.md:20` (stage table) and the judge paragraph now say "judged when the judge can run ... marked so".
  I found nothing in the docs, apps or pipeline that says every picture was judged, except the MINOR items below.

### At most 8 generated pictures per game: HOLDS as the default (sure)
- `resolve.ts:70` sets `DEFAULT_MAX_IMAGES = 8`, and `infra/stack.yaml:47-50` defaults to 8.
- `maxImages()` (`resolve.ts:153-155`) clamps the env value to 0..12, and the stack sets no MaxValue. An operator can
  therefore set up to 12. "At most 8" is the default, not a hard limit.
- The count includes the title card, sprites and edits (`takeImage`, `resolve.ts:534-542`). No path generates an image without `takeImage`.

### Dollar cap, a judge started after the cap: HOLDS (sure on the logic, not on prices)
- `takeHold("sprite") = imageHold + JUDGE_HOLD_USD` (`resolve.ts:99`). `canGenerate` and `noImageOutcome` check it (`:165`, `:172`).
- `takeImage` reserves both parts (`:537-540`). The judge runs with `held: true` (`:439`), and its part is released after
  the judge settles (`settleJudge`, `:424`, `:439`, `:453`).
- The test in `generate.test.ts` ("the cap holds the judge with the sprite") covers both cases. With room for one sprite
  and its judge, the sprite is made and judged and holds return to 0. With room for the sprite alone, nothing starts and the result is `dollar_cap`.
- What I could not establish: whether `JUDGE_HOLD_USD = 0.002` (`judge.ts:40`) bounds the real cost of the small vision call. I did not check the price table.

### A generated picture never overwrites a library file: HOLDS (sure)
- All writes go through `host.putAsset(gameId, ...)`: `resolve.ts:225` and `:442`, and `stateImages.ts:205`.
- `assetKey` (`packages/server/src/keys.ts:18-22`) builds `games/<gameId>/a/<hash>-<name>`.
- The library files modified in the delta (`_jobs/*.json`, `manifest.json`, `ledger.jsonl`) come from the art-stream merge. No image file under `library/` was modified.

### Earlier MINORs
- Fixed: portraits follow a rematch (`rematch.ts:56`, tested). A rematch no longer gives a character another
  character's picture (`rematch.ts:46,50`, using `castAssets` from `resolve.ts:581-583`). Both tests would fail before the fixes.
- Not addressed (not ruled MUST):
  - `editImage` still bypasses `gated` (the four-at-once limit).
  - The `FxArt3` texture cache does not track the epoch.
  - `maxUsd()` treats 0 as $1.50.

## 2. Faults the fixes introduced

MINOR, sure. `scrubText` (`packages/pipeline/src/protected.ts:58-60`) replaces names in list order, while
`renameProtected` replaces the longest first.
- `names.ts` lists "Mario" before "Super Mario" and "Mario Kart", "Koopa" before "Koopa Troopa", "Bowser" before "Bowser Jr", and "Zelda" before "Legend of Zelda".
- Scenario: a weapon named "Koopa Troopa shell". The prompt becomes "<invented> Troopa shell".
- No listed name survives, so the rule holds, but franchise fragments do ("Troopa", "Legend of", "Kart").
- Sorting by length, as `renameProtected` does, would fix it. No test covers overlapping names.

MINOR, moderately sure. Portrait follow stops at one level (`rematch.ts:56`).
- `followBoss` (`assets/slots.ts:240-247`) makes `npc:x` follow `boss:x`, and `portrait:x` follows `npc:x`.
- Scenario: a visual-check rematch of a boss slot that has alternates. `npc:x` moves, but it keeps the old slot's
  `scale` (a person scale computed from the old asset's height). `portrait:x` keeps the old picture.
- `actOnPlan` handles the chain (`act.ts:144-149`); the rematch does not.
- I did not confirm that the visual check ever targets a boss slot that has alternates.

MINOR, sure. The creator-page line can be cut.
- The notes total cap is 16 (`notes.ts:191`) and groups before "How it looks" take precedence.
- Scenario: a revision with 6 change lines, some revision lines and 6 reuse lines leaves 2 or fewer lines for visuals.
  Only "Checked ..." and "Made N new pictures ..." show, and "could not be checked" is dropped.
- That is not a false claim of judging, but the creator is not told. A new game (6+6+1 lines) leaves exactly 3, so the line fits.

No other new fault found. The judge-hold queue (`judgeHolds`, FIFO of equal holds) releases exactly once per take on every path.

## 3. Delta that changes stored games (stream's own paths)

1. #194 tuft fade (`render3d/billboard.ts:69-115`, `OpenWorld3D.ts:533,561,642-660`). This reaches every stored open-world
   game in the 3D renderer.
   - Decor cards dither out within 0.5-1.8 tiles of the eye. Block cards (plants, crops, trees, torches) dither out within 0.3-1.0 tiles.
   - Gatherable plants one tile away are drawn at about 80%, and tree trunks at the lens thin.
   - The stream's shots say the overhead and chase frames are byte-identical. I did not re-run them.
   - Batches now split per texture and band, which can mean more draw calls. Visual only; nothing feeds the sim.
2. #193 signs (`flesh/city.ts:190-223`, `flesh/labelFit.ts:247-345`).
   - Reaches every stored city game with `spec.jobs` or `spec.properties`: a sign within 18 tiles of the player is now
     drawn over the world (depth test off). It is dimmed to 0.4 overhead, or faded by the share of its three sightlines
     that `solidAt` blocks in chase and first person. A moved sign far away is now faded when occluded; before, it was drawn whole.
   - MINOR, sure: occlusion counts only terrain, buildings, solid blocks and rocks (`OpenWorld3D.ts:307-322`). A near sign
     therefore draws over vehicles, people, the player and tree cards in chase and first person.
   - I did not establish how signs behave while the player is inside an interior.
3. HUD-corner reserve (`labelFit.ts:260-267`, applied by default in `fitWorldLabels`, `:338-346`).
   - This also changes `flesh/life.ts:174`, the speech bubbles of every stored game with `open.life`. A bubble under the
     minimap cluster or the mission panel is moved, or hidden when no clear spot exists.
   - MINOR, sure: the boxes are fixed fractions (`HUD_EM = 0.026` of the height).
     - On a short landscape screen (390 px tall), the real em is clamped to 12 px, which is 0.031 of the height. A label can then sit under the HUD.
     - On a desktop window in portrait the reserve covers most of the screen (17 em at 0.026/aspect is about 88% of the width at aspect 0.5), so most labels hide.
     - Touch portrait shows a rotate overlay (`ui/styles.ts:343`), so phones are not affected.
4. Sky floor (`runtime/src/assets/skyFloor.ts`): re-export of the identical rule from `@gen/spec` (`slots.ts:89`). No change.
5. Pipeline changes affect new jobs only, not stored games:
   - the standing line and the scrub in every image prompt;
   - the judge hold, which means one fewer sprite when the dollar cap is tight;
   - the rematch rules;
   - the new `checked` row field.
   `notes.ts` does change the creator page of stored jobs whose record has `judged.notJudged > 0`: they now show the count line, which is true.

Merged work from other streams (art, gallery, open world, stream I `entityNeeds`, glass and window ids, islands goldens)
was skipped. The resolve.ts conflict resolution reads coherently: `sendImage`, `entityNeeds`, `namesIt`/`GENERIC` and `castAssets` all line up.

## 4. Repository rules in the delta
- Spec: additive only (`VisualBaseItem.checked`). Cosmetic: `visuals.ts:252` has `name?: string;  /**` on one line.
- No `Math.random` or clock reads were added in sim or worldgen. The stream touched neither.
- No raw numbers in prompts or schemas. The standing line has no names in it. No secrets or account ids in the files read.
- MINOR wording, sure:
  - `docs/feedback/MILESTONE-2.md:30` says "every generated picture is judged when the judge can run". The title card and
    state edits are never judged (state edits get mechanical checks only), so the sentence covers sprites only.
  - `docs/feedback/streams/b-visuals.md:327` still says "Every generated sprite is judged before it is used". Line 353 qualifies it.
- MINOR docs, sure: `docs/PIPELINE.md` does not describe `sendImage`, the scrub or the standing line. The "Refusals" and
  image-cost paragraphs also say nothing of it. Line 231 still says "$0.06" per hold, and line 222 says allowance "(4)"; both predate this stream.

## 5. Not read
- Prose docs beyond the lines quoted; the screenshot evidence (`docs/feedback/streams/b-visuals/*`); the dev harness;
  `scripts/firstperson-check.mjs`; `scripts/label-shots.mjs`.
- The other streams' merged commits: the art library, gallery/reference, open-ladder/repair, glass.ts, islands, revise.ts and the spec api/reference/tuning changes.
- The price tables (whether `JUDGE_HOLD_USD` covers a real judge call).
- `stages/visual.ts`, beyond the rematch call site.
- How signs and bubbles behave inside interiors.
- `labelFit.test.ts` and `billboard.test.ts`, beyond the reserve test names.
- I ran no tests, typechecks or browsers.
