# Review: stream B visuals at ffd9417a (delta b00393eb..ffd9417a, packages/runtime)

Read-only review. Lines are at ffd9417a. The merge ffd9417a has parents f6f2090b and b00393eb, so the delta is exactly the stream's work.

## BLOCKER
None found.

## MAJOR

M1. The player's ghost is gone whenever an entity, not scenery, hides the player (boss, large enemy, NPC, tall object). This is a regression. (High confidence about the code path; how often it is visible depends on sprite sizes.)
- entities.ts:720-735 (`ghostLook`), Renderer2D.ts:514-528 (`updateCover`), cover.ts:140-144 (`ghostAlpha`).
- Before (b00393eb), every top-view frame drew the ghost at `0.3 * body.alpha`, tinted 0xe8f0ff, in the overlay above the entity layer. Its own comment says it shows "a soft figure behind a wall or canopy" or anything else drawn over the player.
- Now, in a regional top-view area, `ghostCover` is always set. The ghost alpha is `ghostAlpha(wall, faded)`. `wall` counts only faced wall strips and breakables (`wallCover`, top.ts:290-308). `faded` counts only the registered scenery items (`playerCover`). Both are 0 when the thing in front of the player is another entity, so the alpha is 0 and `s.visible = false` (entities.ts:734).
- Scenario: a top-view boss fight with the hero just north of the boss's foot line and inside its width. The boss sorts in front (zIndex = foot) and covers the hero. Before, a faint ghost of the hero showed over the boss. Now nothing shows, and the hero is invisible behind the boss. The same happens behind a tall object (door, statue) or a big enemy.
- The cover fade does not help here: it fades only terrain and decor sprites, and the boss is itself a "subject", not a fadable item.
- Fix: keep the old 0.3 pale ghost when nothing registered covers the player (for example, `ghostCover` null when wall and faded are both 0), or add entity-on-player cover to `ghostAlpha`.

## MINOR

m1. The first-frame snap is not guaranteed after an area change. (Medium-high confidence; low impact because the area fade is lifting at the same time.)
- Renderer2D.ts:393-394 hands `this.lastView` to `entities.sync` before lines 437-441 update it to this frame's camera. On the first frame of a new area, the player's `root.visible` (entities.ts:279) is tested against the previous area's view. If the spawn lies outside that rect, `coverSubjects` returns [] (entities.ts:765-766).
- `CoverFader.update` then spends `snapNext` with no subjects (cover.ts:192-193). The next frame eases instead of snapping, so the bush over the hero fades over about 0.2 s instead of being set outright.
- The first load of a game is fine, because `lastView` starts at ±1e9.
- Separately, `snap()` is never called anywhere: a respawn or teleport inside an area also eases.

m2. On the first frame of every regional top-view area, the old decor point-fade and the new fader both write alpha. (High confidence about the mechanism; cosmetic.)
- decor.ts:143 is gated by `coverManaged`. But `decor.update` runs (Renderer2D.ts:442) before `updateCover` sets `coverManaged = true` (Renderer2D.ts:519), so on frame 1 the old fade runs once.
- The old test fires when the player point is within the sprite's x range ±0.3 tiles. The fader needs ≥12% of the hero's box. With the hero 0.3 tiles beside a mid sprite, the old fade moves its alpha from 1 to 0.91. The fader never adopts that sprite, and the old fade is off from then on, so it stays at 0.91 for the life of the area.
- Fix: set `coverManaged` at build, or before `decor.update`.

m3. Hidden ambushers are cover subjects, so a bush fades in front of an invisible enemy. (High confidence about the mechanism; small gameplay tell.)
- entities.ts:768-770 counts every on-screen hostile, including ones with `Flag.Hidden` or anim "hidden". The ambusher's `setHidden` keeps it Hostile, and its body alpha is 0 (entities.ts:524).
- Scenery in front of a waiting ambusher turns see-through with nothing visible behind it, which gives the ambush away.
- Fix: skip `Flag.Hidden` non-players.

m4. `wallCover` counts the area outside the map as wall strips. (Low-medium confidence: it needs a walkable cell on the map edge of an indoor or city area.)
- `tileAt` returns Solid outside the map (context.ts:61-62), and `isStrip` (top.ts:283) treats Solid as a strip whenever `!natural`. No strip is drawn outside the map.
- A hero walking the bottom row, or within 0.35 tiles of the left or right edge, of an indoor or city area whose edge row is floor gets `wall` up to about 0.5. The dark ghost then shows at up to 0.7 over a hero that nothing hides.

m5. The side view and the open world's 2D fallback change slightly. This contradicts "top only". (High confidence; small effect.)
- (a) `drawMarker` (entities.ts:803-808) now places every interact marker from `body.y`, `anchor.y` and `|body.scale.y|`, in all Renderer2D views. In the side view the "!" marker now bobs with the walk cycle and squash, and shifts by the sprite's anchor.
- (b) `Renderer2D.drawnTop` (Renderer2D.ts:531) answers in every view. In side-view games the objective pin now rises to `min(ty - th, drawnTop - 0.15)`: above a sprite taller than its collider, and above a visible interact marker. The same applies on the open world's 2D map.
- Neither change is harmful, but neither is behind `view === "top"`. The cover fade and the ghost restyle are behind `cur.cover`, which is built only in the regional top branch (Renderer2D.ts:274-281).

m6. The pin is raised by up to about 2.3 tiles for an NPC with an interact marker, and in regional games the "on" pin is not dodged. (Medium confidence; mostly an existing limit made worse.)
- Waypoint.tsx:89 dodges only when `s.open`. For a target in the top quarter of the screen, the pin can now sit on the objective card (top left) or the top-centre column.
- When the drawn top is above the visible area, `project(...)` gives y < em, so `placeWaypoint` (waypoint.ts:44) falls to edge mode. The pin becomes an arrow at the top inset pointing up, with a "N m" label, while the person's body is on screen. It is clamped and dodged, so it never leaves the screen.
- `drawnTop` does include the interact marker at its highest bounce (entities.ts:787: 0.25 + 0.18 + marker height). This matches drawMarker and the contract comment.

m7. Ghost darkening. Whenever ≥5% of the hero is under faded scenery in a bright scene, a 0.3 dark-ink copy (tint 0x141024) covers the whole hero, including the uncovered part. Behind wall strips it reaches 0.7, which makes the hero a near-black silhouette. This is a design choice and is documented, but it changes how every top-view hero looks near hedges and walls. (High confidence.)

m8. `boxOf` (entities.ts:745-755) ignores the flip carried in `body.scale.x`. `spriteBox` handles mirroring, but `boxOf` does not, so the box is mirrored wrong for frames with an anchor x other than 0.5. This is harmless for centred character frames. (Low impact.)

## Read and found sound
- (a) Cover items. The natural-wall planted sprites and hedges (top.ts:281) and every top-view mid decor sprite (decor.ts:125) are registered. Faced wall strips and breakables are not faded on purpose, and `wallCover` reports them (breakables are removed on `breakAt`). The hedge base Graphics sorts at -1e9. Top-view worldgen never uses the decor "front" layer (worldgen/src/top/decor.ts:56). No other fixed-zIndex sprite sits above entities in the regional top view.
- (b) Subjects. The list is the player first, then hostiles, bosses and marked people (the guide target, or NPCs and passers-by with a visible marker). It is filtered to the screen rect, excludes dying entities, and is cleared each frame (`out.length = 0`). It is bounded by on-screen entities.
- (c) Areas. A new `CoverFader` is built per area. `teardownArea` drops `cur`, and the old sprites are destroyed with the terrain and decor. No index or fader outlives its area, and `snapNext` starts true.
- (d) Base alpha below 1 is handled (`Math.min(base, SEE_THROUGH)`, restore to `base`). In practice all bases are 1. Items are never destroyed or recreated within an area, so the fader cannot write into a freed sprite.
- (e) Sway changes only `skew.x` (0.025 to 0.05 rad). Hedges and scenery are static, so a box captured at build is good enough.
- (f) No other writer of these sprites' alpha. Terrain and decor `update` set only `visible`. Lighting and day-night use the light render texture. Hide-in-grass changes the player's body alpha, not the scenery.
- (g) Ghost. It is hidden for a dead or invisible player (`subjects` is empty, so alpha 0), hidden while driving (root not visible), and scaled by body alpha for invulnerable flicker or hide-in-grass. It is drawn only in the top view. The open world's 2D map gets `ghostCover` null, so its old look is kept.
- Cost. No new O(all sprites) work per frame. Each frame does: one walk over the entity gfx map (as `sync` already does), a bucket query and a small sort per subject, one small box object per subject, two Set clears, and a fader pass over active items only. `wallCover` scans at most 2 rows across the box width. The existing per-frame loops over all decor items, hedges, scenery and variation sprites remain, but they are not new.
- 3D. Renderer3D and the open-world 3D renderer do not implement `drawnTop`. The controller returns null, `pinAnchorY` falls back to the old anchor, and no 3D file changed.
- Contracts. The rule is respected: `drawnTop` is optional on `Renderer` and `HudProps`, and the HUD reaches it only through the controller. The sim is untouched.
- Commit 5e5e0bd9 touches only dev/strip.ts, scripts/wreck-strip.mjs and docs. Nothing in packages/runtime/src or apps/web imports dev/ or scripts/ (git grep). harness.ts (58d90c0c) imports from src, not the other way round.
- Index vs brute force. `CoverIndex.covering` equals `coveringSprites` by construction (same predicate, de-duplicated with stamps that reset on wrap), and the test checks this.
- No secrets, account ids or personal data in the code delta.

## Tests (cover.test.ts, pinAnchor.test.ts)
Tested: the index equals the brute force (6 subjects, edges); bucket cost; outright alpha on the first update; base 0.9 is kept for a non-covering sprite and restored after a disabled pass; monotone ease back within 60 frames; `spriteBox` mirroring; `ghostTone` and `ghostAlpha`; `pinAnchorY` with and without a drawn top.

Untested:
- the Renderer2D wiring: `updateCover` order, the first frame after an area change (m1), the double writer on frame 1 (m2);
- `coverSubjects` (hidden ambushers m3, off-screen filtering);
- `wallCover` (m4, edge rows);
- `entities.drawnTop` and the marker position;
- the ghost when an entity hides the player (M1);
- `placeWaypoint` with a raised anchor near the top edge (m6);
- a covering sprite with base below SEE_THROUGH;
- the fader with an empty subject list on the snap frame.

The "first frame" test covers only the bare fader, not the hero-visible path through `coverSubjects`. scripts/cover-shots.mjs is a manual browser proof; I did not run it.

## Not read
- The docs and feedback pictures, check.json and husk30.json.
- The body of scripts/cover-shots.mjs past its header, and the rest of wreck-strip.mjs.
- lights.ts, camera.ts, decorPlan.ts and the open-world render2d code beyond the call sites.
- The HUD CSS for `.gx-wp` (the pin's exact pixel extent).
- How often top-view games ship bosses or objects tall enough for M1. The severity there is reasoned from code, not measured.
- No tests, typecheck or browser were run.
