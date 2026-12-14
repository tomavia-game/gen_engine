# Review: visuals stream (B), head 3bcba88e, base cd61b29e

Read-only review. File:line refers to the file at 3bcba88e unless noted.

## Verdict

No BLOCKER found. Money caps hold, refusals are not rephrased or retried, a judged-bad picture is never written,
and stored games without the new art fall back to the procedural effects. Two MAJORs need a lead decision
before release: protected names and look text reach the image model unscrubbed, and a failed judge lets the image through.

## 1. Money and limits: they hold

Path: `startTitleCard` -> `startEarly` -> `generateSprites` -> `generateOne`, then `actOnPlan` -> `generateNow`.
With PIPELINE_STATE_IMAGES=1, `startStateImages` and `makeStateImages` also make edits.

- Every image goes through `AssetJob.takeImage(kind)` (resolve.ts ~500). It checks the count cap
  (`imagesUsed < maxImages()`, clamped 0..12, default 8) and the dollar cap (`meter.committed + imageHold(kind) <= maxUsd()`).
  It then reserves the hold on the meter. The title card, early sprites, late sprites and edits all use it.
  Takes happen one after another in a synchronous loop, so every hold is reserved before the next check. A plan
  that lists more needs than the allowance gets `allowance` or `dollar_cap` outcomes (resolve.ts generateSprites and act.ts actOnPlan).
- The hold is the dearest single attempt at any known image model (cost.ts `imageHoldUsd`). Retries cannot double it.
  The SDK is built with `maxRetries: 0` (openai.ts:52). `retryOnce` retries only 408/409/429/5xx and connection
  errors (retry.ts `isRetryable`), and those are booked at $0 (router.ts `paidOnFailure`). A timeout from our own
  abort is an `APIUserAbortError`. It does not match `isRetryable`, so it is not retried, and it is booked at
  `perImageFallback`. A "no data" response carries usage, is booked at that usage and is not retryable.
- A picture that fails a check or the judge is dropped once. Its cost stays booked, the library pick stays, and it
  is never asked for again (`reject`, then `neverAgain` in act.ts). A failed or refused call is recorded as
  `failed` and never asked again either (`failedSprites` and `neverAgain`).
- A provider failure does not fail the game. Every step of `generateOne` sits in a try/catch/finally, and the title card resolves to undefined.
- Spend is recorded per attempt, failed attempts included, by router.ts `image` / `bookFailed`.
- Holds are released exactly once (`settle` guards in `startTitleCard`, `generateOne` and `editImage`). A title card
  that never went out gives its count back (`if (!sent) this.imagesUsed--`).

NOTE: `maxUsd()` is `Number(env.MAX_USD_PER_GAME ?? 1.5) || 1.5`, so a configured value of 0 (stack.yaml allows MinValue 0)
means $1.50, not "no images". This line predates the stream. The cap gates images and the judge only; text calls can
still push a job's total past it. Also pre-existing.

MINOR: the "at most four image calls at once" claim does not cover state-image edits. `editImage` (stateImages.ts:146-161)
calls `run.models.image` directly, not through `AssetJob.gated`. They still count against the allowance and the dollar
cap, and the feature is off by default (PIPELINE_STATE_IMAGES=1).

## 2. Refusals and content limits

- Refusals: nothing rephrases, softens, splits or retries a refused image request. A 400 from the safety system has a
  status, so it is not retryable. The slot is marked `failed` and excluded from the late pass (act.ts
  `failedSprites`/`neverAgain`). imagebill.test.ts asserts exactly one call. Holds.
- MAJOR: protected names and look text reach image prompts unscrubbed, and the stream widened what goes in.
  - Before this stream only slots with `genPriority > 0` were generated (hero, bosses, three enemies; their prompt
    text is look tags only; see the old spend.ts at cd61b29e:33).
  - Now `spendQueue` takes every slot that `ineligible` allows (onscreen.ts): items, weapons, named NPCs, peds and creatures.
  - Item and weapon prompt text includes the thing's name: slots.ts `text: \`${i.name} ${i.look.tags}\`` and
    `text: \`${w.name} ${w.look?.tags ?? ""}\``, which reach `generateOne`'s prompt (resolve.ts, `...nothing cropped: ${n.text}`).
  - The early pass runs on the preview spec (run.ts:328-342, `assets.startEarly(preview.spec)`). That is before
    `renameProtected`, which runs only in stages/repair.ts:71.
  - So a weapon the model named after a franchise item is painted from that name. The spec is renamed later, but
    the picture stays in the game under the same slot key.
  - Neither STYLE_BIBLE nor the sprite prompt tells the image model "no existing characters or franchises".
  - Fix: run `scrubText` (protected.ts) over `n.text` and the title-card prompt before the call.
- NOTE: nothing new reads `job.mature.confirmed` for pictures. Image prompts come from model-written look tags, which
  the text stages tone down without the 18+ confirmation. The same holds for real people (NPC prompts carry look tags
  and role, not the name). This is the old exposure, now applied to more slot kinds.

## 3. The judge

- judge.ts `judgeSprite` uses the `small` vision role with a schema-bound description (`spriteLookSchema`). It is not
  told what the slot asked for. `judgeLook` turns the description into a catalogue asset and asks `wrongKindBy`
  (picker or lexicon verdicts only).
- A judged-bad picture is never written: `if (!verdict.ok) return this.reject(...)` runs before `putAsset` (resolve.ts generateOne).
- MAJOR (deliberate design, documented in the judge.ts header): the judge fails open.
  - If its call fails or times out, its answer does not fit the schema, the dollar cap leaves no room, or less than
    15 s remain, the image is kept as `not_judged` (judge.ts `judgeSprite` early returns and catch).
  - A vision refusal or an outage therefore ships every generated sprite on the mechanical checks alone.
  - The report counts these (`judged.notJudged`). If "every generated picture is judged before it is used" is a
    release claim, it is not strictly true. Decide whether that is acceptable.
- The vehicle-for-person case: `body: "vehicle"` becomes a `Vehicle` asset with role vehicle. The picker or lexicon
  nature check rejects it for character slots (generate.test.ts covers animal and monster for a person; vehicle not
  tested directly, inferred from `natureMismatch`).

## 4. Matching (rematch.ts and the plan)

- Fixed: the slot no longer rotates to an unjudged alternate. Every alternate is rated by `classifyPick`, and the
  swap needs `>= max(current, poor)`. Alternates missing from the manifest are skipped (`byId.has(id) ? rate(id) : -1`).
  The spec follows through `applyToSpec`.
- MINOR: a rematch can give two different characters the same picture. `judgedRematch` never checks whether `next`
  is already another slot's asset. `wrongKindBy` checks only `sameCharacter` twins (kind.ts:344-349).
- MINOR: portraits do not follow a rematch. `judgedRematch` updates `slots[key]` and the spec but not `portrait:<id>`
  slots whose `sameAs` is the key. AssetJob.finish and actOnPlan do make them follow. After a rematch of `player` the
  dialogue portrait keeps the old picture. The old rotation had the same gap.
- A generated sprite (`gen:`) is classed `generated` and is never queued again. Generated slots carry no `alts`, so rematch leaves them alone.
- identity.test.ts is untouched and not re-recorded; no elements, prompt or schema file of the default text path
  changed in this stream. The authoring/open.ts and prompts/stages.ts `layout` lines come from the merged islands
  branch, not from visuals.
- NOTE: the default path's image behaviour did change, deliberately. It now allows 8 images instead of 4, makes them
  for items, weapons, NPCs, peds and creatures, and adds one small-model vision call per generated sprite.

## 5. Runtime

- State visuals come from sim state: `vehicleStage(e)`, `e.hp/e.maxHp`, flags. Renderer-local timers (`wreckAge`, flame
  phase, puff life) only animate. Nothing feeds back into the sim. The renderer's `rng(4242)` and `performance.now()`
  in CharCache are runtime-only.
- Old games without `fx:fire` / `fx:smoke` art:
  - 3D: `FxArt3.has("fire")` is false, so `stagePuff` falls back to `puff` and `painted` is false, so the procedural flames draw.
  - 2D: `get("fire", MIN_FLIP)` returns null, so `flameArt` and `puffArt` return false.
  - `fxArtSet` latches after 20 s even when art never loads. I found no undefined dereference.
- Three cameras: flip sprites turn about the vertical axis (flipSprites.ts vertex shader), and mirroring now flips u
  only (`QUAD_GLSL.qx` uses `abs(aPos.w)`), so mirrored sprites are no longer culled. First person inside the car uses
  `insideFlames` plus the near fade. The overhead and chase cameras use the same path.
- Memory:
  - `FlipLayer` grows its buffers by doubling, and nothing is created per frame. Both layers are disposed in `FxArt3.dispose`, which OpenWorld3D calls at :1085.
  - 2D flame and puff sprites are pooled with caps.
  - MINOR: `FxArt3.frames` caches `Frame3` (the textures) for good. After `TexBridge.sweep`/`destroy` (epoch++)
    the cache keeps textures the bridge disposed. three.js re-uploads them on use, but the bridge no longer owns
    them. Vehicles3 handles the epoch; FxArt3 does not. This affected explosion art before; fire and smoke now draw
    continuously from it.
  - Small: the `PlaneGeometry` base in the FlipLayer constructor is never disposed (its attributes are shared and freed with `geo`).
- Regional side view, which old published games use: camera.ts `floorPad` and `clamp` now shift short rooms (boss
  arenas) down by up to 12% of the view height, bounded by the area's bottom (`limit`, set in Renderer2D). It is
  visual only and guarded. NOTE: it changes how existing published regional games frame boss rooms.

## 6. Contract (packages/spec)

All additive:
- `VISUAL_STATE_WORDS` (new const).
- Optional `name` on `VisualCoverage.items[]` and `VisualBaseItem`.
- Optional `outcome`, `judged` and `made`.
- New type `VisualBaseOutcome`.
- `VisualStateImage.how` gains `"rejected"`, plus an optional `rejected` string.
- `DRAWN_FX.open` gains `fire` and `smoke`.

slots.ts `terrain` part union gains `"sky"`; that is from the merged islands branch, also additive. Nothing is renamed or removed.
Widening the `how` union is additive for stored JSON. Exhaustive switches on it elsewhere (apps/web) were not checked.

## 7. Plain bugs

Nothing beyond the items above. `gated`'s hand-off keeps `open` correct: the slot passes to a waiter, or the count goes down.
The title card's `timeoutMs` is recomputed after the queue, so its time limit starts when the call leaves the gate.

## What I did not read

- Prose docs, by instruction.
- The dev harness and `scripts/*.mjs`.
- skyVoid, skyClouds, windowCell, glass, worldMaterial, chunk.ts in depth: the islands sky and the night windows.
- labelFit, flesh/*.ts, ui/open/*.
- render2d/open/paint.ts, flesh2d.
- derive.ts beyond the `CharCache` API.
- trade.ts and cardhero.
- visuals/plan.ts, beyond the DRAWN_FX gating.
- The test files, beyond spot checks. I did not audit for tests that assert nothing.
- Anything outside the stream's own file list: changes-missions and open-ladder come from merged branches.
- I ran no tests or typechecks.
