> Filed by the round lead on 2026-12-15 19:47 UTC. An independent reader (read-only, no tests run) on the part of the visuals stream's head nobody had read: the four commits after `ffd9417a`. The lead merged `2deb2622` before this read (runtime typecheck 0, 1935 runtime tests). Sent back to stream B as musts before the push to `main`: MJ2 (fog in regional games), MJ1 (flash and pulse rate), m1 (a hidden ambusher changes the ghost) and m2 (textures disposed on leaving a building). The other minors go to the stream's list for after round C.

# Review: visuals delta ffd9417a..2deb26226 (packages/runtime)

Read-only review. Lines are at 2deb26226. Commits: b2c2a292 (#142 hit flash), 7be15fde (#132 keep the open world while indoors), 4f10c8ab (#143 fog haze), 2deb2622 (the cover fixes). I ran no tests, no typecheck and no browser. Everything below comes from reading code. Wherever a finding depends on how something looks or on how often it happens, that part is inferred and marked as such.

## BLOCKER
None found.

## MAJOR

MJ1. The flash-rate limits do not keep a large body under three flashes a second, and the boss telegraph pulse has no limit at all. (Medium confidence. The code path is certain; whether it crosses the photosensitivity threshold depends on the art's luminance and on hit rates, which I inferred.)
- assets/hitFlash.ts:34-36 and 103-106. The refractory time counts only *full* flashes, and it is 0.32 s on a large body. That allows a full flash every 0.32 s, which is 3.1 a second, just over the WCAG limit of 3 a second. Every hit in between still re-arms to 0.45 of the peak, so each one is another rise and fall in luminance. The limiter lowers how bright the flashes are. It does not limit how many there are.
- The sim gives non-player targets no hit immunity (packages/sim/src/combat/damage.ts:51 checks `invulnT` but never sets it), so a fast weapon or several projectiles can hit a boss many times a second.
- Scenario: a top-view boss that fills about 20% of the view takes darts every 0.13 s. hitFlash.test.ts's own barrage shows full flashes about every 0.4 s, plus 0.45 re-arms at 7.5 Hz. On top of each hit, the rim gets an outline flash of up to 0.95 (entities.ts, `hf.rim`).
- The telegraph pulse is `0.18 + 0.18 * sin(time * 24)` (render2d/entities.ts:541, render3d/entities.ts:578). That is a 3.8 Hz swing from 0 to 0.36 over the whole boss body, with no size cap. The pulse itself is older than this delta. However, this delta raised the 3D scale from 0.85 to 0.95 (render3d/entities.ts:588), so the 3D pulse is now about 12% stronger.
- This is not a regression for the hit flash. Before the delta, every hit re-armed a 0.9 flash with no limit.
- Fix: count every re-arm toward a rate cap. For example, ignore new hits for a minimum of 1/3 s per body at share ≥ smallShare, or hold the flash instead of re-arming it. Cap the telegraph pulse below 3 Hz (or by size), and keep the 3D scale at 0.85 for the telegraph.

MJ2. Fog weather almost disappears in the 2D renderer and in the regional 3D diorama, which have no distance haze to replace the old sprites. (Medium confidence. The numbers are certain; the "looks like no fog" conclusion is inferred without a picture.)
- render2d/weather.ts:65. This branch is not limited to the top view, so it applies to every 2D game with fog weather, side view included. The band moved from 0.55-1.05 of screen height to 0.94-1.1, so the puffs sit half off the bottom edge. Size went from 0.4-0.7 to 0.18-0.3, alpha from 0.22-0.36 to 0.1-0.18, and count from 16 to 12. A side-view or top-view "fog" level now shows a faint strip along the bottom edge only.
- render3d/weather.ts:46 and 98-105. In the regional diorama (Renderer3D without `open`), banks spawn in a ring 8 to 18 tiles from the focus, at alpha 0.07, 5 a second. The diorama's view is about 24 by 13.5 tiles, so it is about 6.75 tiles from centre to the top or bottom edge. Almost every bank therefore falls outside the view, apart from strips at the left and right edges.
- The distance haze (fogHaze.ts) is applied only in OpenWorld3D.applyDay. The lens problem #143 fixes exists only in the open world's chase and first-person cameras. Regional games, which have a fixed overhead camera, lost their fog and gained nothing.
- Fix: keep the new banks and haze for `spec.open` only, and leave the old 2D and diorama fog definitions alone. Or give the diorama its own haze.

## MINOR

m1. A hidden ambusher (or any alpha-0 body) can still be the player's "occluder", which gives the ambush away. (High confidence about the mechanism. This is the same class as the old m3, which 2deb2622 fixed for cover subjects only.)
- render2d/entities.ts:757-770. `occluder` skips `!root.visible` but not `anim === "hidden"`, `Flag.Hidden` or `body.alpha === 0`.
- Scenario: a hidden ambusher waits just south of the player, inside the player's width. The player's ghost switches from the faint 0.3 copy to the strong 0.55-0.62 contrast copy (hitFlash.ts `ghostLook`), with nothing visible in front of it.
- Fix: skip hidden and dying bodies and those with body alpha below 0.05, as `coverSubjects` now does.

m2. Coming back out of a building disposes textures that the kept open world still has bound. (Medium confidence. The three.js behaviour, which re-uploads a disposed texture on its next use, is from memory.)
- render3d/textures.ts:206-216 and Renderer3D.ts:321-327. `sweepAbove(p.gen)` disposes every bridge entry whose gen is above the world's, including entries the street was already using that the room touched again. Any library art shared by a room and the street qualifies: the player, an NPC slot also used by passers-by, a prop slot.
- The street's chunk materials and instanced card batches keep the disposed `THREE.Texture`. three.js re-uploads it on the next frame, so walking out causes an upload hitch. The bridge has also forgotten it, so the next `three()` call for that source makes a second GPU copy. The first copy is no longer tracked by any sweep or by `bytes`.
- Layers that watch `epoch` (vehicles, fxArt) are fine. Chunk materials do not watch it.
- Fix: at park time, record the bridge keys that are in use (gen == openGen). On resume, dispose only entries that are not in that set.

m3. Passers-by and animals in chase and first person use the overhead size rule, and their flash has no rate limit. (Medium confidence. This is not a regression: the old flash was the same ×2.2.)
- render3d/open/crowd.ts:240 and open/flesh/wild.ts:151 call `cardFlash(..., viewTiles2 = overhead)`. Entities3 multiplies `share` by 3 outside the overhead camera (render3d/entities.ts:567); these cards do not.
- Scenario: in first person, shooting a passer-by or an animal at arm's length with an automatic weapon. A card that fills a third of the screen flashes at the full multiplier (×2.17) on every hit, because cards keep no memo.
- Fix: pass the camera's factor to `cardFlash` (or a view share computed from the rig) and keep a small per-id memo.

m4. Crowd and animal cards measure luminance every frame for every body. (High confidence; the cost is small but runs per frame.)
- crowd.ts:240 and wild.ts:151 call `uvLuma` whenever `e.hurtT >= 0`. In the sim, `hurtT` starts at 999 and counts up forever (packages/sim/src/entity.ts:144, game.ts:370), so this is always true.
- The result is a template-string key, a WeakMap lookup and a Map lookup per passer-by per frame, only for `hitFlash` to return strength 0.
- When an image cannot be measured (it returns null and is not cached), the code redraws to the scratch canvas each time. The same retry-every-frame pattern exists in render2d `lumaOf` (entities.ts, `if (m === null) return g.luma` without recording the texture).
- Fix: measure only when `hurtT * TICK < HIT_FLASH.durSmall`, and remember a failed measurement for the frame and texture.

m5. Large bodies in 3D get no outline flash, so a boss hit in the diorama or the open world is a 0.32 tint for 0.1 s. (Medium confidence; it is a feel issue.)
- render3d/entities.ts:567-588 ignore `hf.rim`. The 2D renderer carries a large body's hit with the rim (render2d/entities.ts, the `hf.rim > 0.05` branch). The commit says "same rule in the diorama", but half of the rule is missing.
- Fix: drive the 3D aura or rim from `hf.rim`, or raise the 3D large-body peak.

m6. Full fog in the overhead camera can hide hostiles that are on screen. (Low-medium confidence; this is inferred and needs a picture.)
- fogHaze.ts:21 and OpenWorld3D.ts:719-731. With `fogTarget = 1` (fog weather with eerie, dark or night lighting), haze starts at dist + 4 and is complete about 6 tiles later (`FOG_SPAN_OVERHEAD`).
- Entity cards take scene fog (billboard materials keep `fog` on; only auras and rings turn it off). Bodies in the upper part of the overhead view can therefore be fog-coloured while they are still inside the frame.
- Fix: switch fog off on hostile cards, or keep the overhead haze span wider than the visible ground in front of the player.

m7. The fix for the old m1 keeps the snap "until the player is a subject" by checking `subjects.length`. That is correct only because `coverSubjects` returns [] when the player is absent (render2d/entities.ts, the `else return out` branch). (High confidence; no fault today.) An assert, or an explicit `playerPresent` flag on `update`, would stop a later change from breaking it silently.

m8. `ghostAlpha` and the dark side of `ghostTone` are now dead in shipped code (cover.ts:140-144; only tests call them). They are documented as "exists below and is not used". (Cosmetic.)

m9. The bounding-box test inside `occluder` calls `getBounds()` on the player and on each nearby candidate every frame (render2d/entities.ts:757-770). The candidates are already filtered by a cheap distance test. Fine now; it would be worth a look if crowds get dense in the 2D top view.

## The three fixes

1. The ghost is drawn again when something other than registered cover hides the player: **fixed**.
   - render2d/entities.ts, `ghostLook`: in the regional branch, `s.visible = g.root.visible` (no more `alpha > 0.01` gate), and the look comes from `ghostStyle`.
   - cover.ts:160-163: `ghostStyle` returns `GHOST_PLAIN` (0xe8f0ff, 0.3) unless faded ≥ 0.05 and wall < 0.05.
   - Renderer2D.updateCover passes `{0,0,0}` when there are no subjects, which also gives the pale ghost.
   - Independently, #142's `occluder` now gives a stronger contrast copy under a boss, enemy, creature or NPC (entities.ts:757-789). An "object" (a tall door or statue) gets the pale 0.3 ghost, as before ffd9417a.
   - Test: cover.test.ts "the ghost's look in the regional top view" checks `ghostStyle(0,0,·)` and `ghostStyle(0.04,0.04,·)` against the old pale look. It would fail if `ghostStyle` hid the uncovered ghost. It would **not** fail if entities.ts went back to `ghostAlpha` or brought back the `alpha > 0.01` visibility gate. The wiring is untested.
2. Wall strips are counted inside the area only: **fixed**.
   - cover.ts:171-188: `stripCover` skips rows with `r < 0 || r >= h` and walks columns `max(0, floor(x0)) .. < min(x1, w)`. top.ts `wallCover` now delegates to it.
   - Test: cover.test.ts "stripCover" uses a reading that is solid outside a 10 × 10 area. I worked the arithmetic by hand: without the `r >= h` check, a hero on the last row (foot 9.6) gets about 0.69 cover. The test **would fail without the fix**. It calls the extracted function, so a regression in top.ts's adapter (`isStrip`) would not be caught.
3. The old pale look stays behind wall strips: **done**.
   - cover.ts:161 takes the ink branch only when `wall < 0.05`. Otherwise it returns `GHOST_PLAIN`.
   - Test: `ghostStyle(0.5, 0, ·)` and `ghostStyle(0.9, 0.9, ·)` are expected to be pale. That **would fail** if the dark wall ghost came back through `ghostStyle`.
- Also fixed in 2deb2622, all verified by reading:
  - old m1: the snap is kept while there are no subjects (cover.ts:238). Tested by "the fader keeps its snap", which would fail without the fix.
  - old m2: `coverManaged` is set at build (Renderer2D.ts:282). Untested.
  - old m3: hidden foes are no longer cover subjects (entities.ts, `coverSubjects`). Untested.
- Still open from the earlier report: old m5 to m8 (not claimed).

## Other things checked and found sound
- **Games without the feature.** The ghost and cover changes are top-view only (`env.view === "top"`). The hit flash changes every game, deliberately: small dark bodies behave as before (0.9 for 0.15 s), small pale bodies now flash warm instead of white, and 3D small bodies go from 0.85 to 0.855.
- **Fog haze identity.** With no fog weather, `fogAmt` settles at exactly 0 (`easeFog` snaps within 1e-3). `hazeColor` and `hazeRange` return their inputs unchanged for amt ≤ 0, and the sky and clouds get the unmodified `l`. An open world without fog weather is unchanged; fogHaze.test.ts checks the identity. The 2D and 3D weather changes are inside the `"fog"` case only.
- **Area.parent.** Only open-world interiors set it (worldgen explore-rooms.ts:153, interior.ts:140, build.ts:88). The room-only terrain skirt (M = 0), the missing sky and the dark surround fog therefore never reach a regional game.
- **Park and resume.**
  - The parked group is removed from the scene, and only `this.open` is updated per frame, so no two scenes are drawn.
  - The Fx3 hooks are taken back and restored. `fx.number`, the ground hooks, `cam` (with a resize) and the scene fog and background are re-set in `attachOpen`.
  - A camera switch while indoors is applied on resume (`open.setCameraMode(this.cameraMode)`). The yaw carries over through `lastYaw`.
  - `applyDay` re-applies the shared lighting every frame. The day-light calculation is cached by hour, but it is still applied each frame.
  - `dropParked` disposes the world and its static blobs. It runs on park-over-park, on a drop fate and on `destroy`.
  - An enter-then-leave before the room loads is handled by `areaSeq`.
  - Death indoors with a respawn outside takes the resume path and flushes chunks at the player.
  - Loading a save from inside a building into the open world resumes the kept world. Block edits reconcile by `rev` (OpenWorld3D.applyEdits), and decals carry over. A same-area load already behaved this way.
- **Contracts.** No renderer change reads or writes sim state beyond the `SimState` and `EntityView` it is given. The new `Renderer3D.weatherCover()` is a test and check hook, not on the contract.

## Tests
- **hitFlash.test.ts.** These are behaviour tests of the pure rule: size monotonicity, warm on pale, refractory through `flashStep`, a hurt state seen on several frames, `meanLuma`. They are more than restated constants, but:
  - The barrage test checks mean strength, not the number of flashes per second, so it cannot catch MJ1.
  - Nothing tests the wiring in render2d/render3d: `share` from the camera, `lumaOf` caching, the rim, the death pop, or `occluder`.
  - `ghostLook` is checked only for ordering of tint and alpha.
- **cover.test.ts additions.** `stripCover` and the snap test are real behaviour tests that fail without the fix. The `ghostStyle` tests restate the function's table. They are useful as a lock, but they do not touch entities.ts.
- **park.test.ts.** It tests only the two pure decision functions, three-line rules. `park`/`resume`, `sweepAbove`, `dropParked`, `areaSeq` and the dispose paths are untested; they would need WebGL or a mocked TexBridge. TexBridge `sweepAbove` could be unit-tested without WebGL and is not.
- **fogHaze.test.ts.** These are real behaviour tests: the clear-weather identity, the clear ring in three focus distances, monotone closing, and grey day and night colours. They test the pure functions, not `applyDay`'s use of `focus` (for example, that first person gets boomLength 0).
- **weatherFog.test.ts.** It is the strongest of the set. It runs the real Weather3 and Particles for 12 s and checks that the banks are flat, on the ground, faint, grey and outside the ring, and that the screen cover is small in three camera poses. `viewShare` has a geometric test. It does not cover the 2D fog or the diorama's visibility (MJ2).

## Not read
- packages/runtime/dev/* and scripts/* beyond the file list (doorway, fog, hitFlash pages; the doorway, fog and hitflash checks; study-bundle.ts).
- docs/feedback pictures and JSON, and the README change.
- Whether `Tex.frame` in Pixi v8 is in source pixels for textures with resolution ≠ 1 (it affects `spriteLuma` on @2x art).
- OpenWorld3D.dispose and disposeChunk: whether they dispose material maps (this matters for m2's untracked copy).
- How three.js handles a disposed texture that is still bound; m2's re-upload claim is from memory.
- Actual hit rates of the shipped weapons, and the art luminance of shipped bosses (MJ1 severity).
- The context-restore path (`onRestored` only clears `lost`); I did not check whether a parked world survives a context loss.
- No tests, typecheck or browser were run.
