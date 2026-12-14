# World labels at the screen edge (open world, 3D)

**Fault.** The open world's property and job signs (`render3d/open/flesh/city.ts`) and the speech
bubbles over talking people (`render3d/open/flesh/life.ts`) are camera-facing sprites hung from a point
in the world. Nothing kept their box on screen: with the anchor near an edge, half the card was off
screen and the player read "Quay L" or "y Loft".

**Fix.** `render3d/open/flesh/labelFit.ts`, a pure rule applied every frame after the camera moved
(`OpenExtra.finish`), in all three cameras:

- anchor behind the camera or off screen: the label is hidden;
- a label wider or taller than the safe area is shrunk to fit;
- a label crossing the 16 px (of 720) safe margin is shifted inward by moving its anchor inside the
  sprite (`Sprite.center`), so the world position and depth do not change;
- a shifted label that lands on another label moves above or below it, or hides when there is no room
  (nearest first keeps its place); labels the clamp did not move stay where they were;
- a sign the fit moved is drawn over the world (`depthTest` off), because it no longer sits where its
  depth says: tested against the world it was cut by the building it now overlaps (seen in a first run).

Wording is unchanged.

**#193 (second round): half hidden behind a building, or under the wanted panel.**

- *Signs against the world* (`signDraw`, `occlusion` in `labelFit.ts`, applied in `city.ts`): a sign
  within `SIGN_DRAW.read` (18 tiles) of the camera's focus is drawn over the world (depth test off), so
  the next building, or its own facade, never cuts it in half. When a building blocks its sightline
  (camera to the card's foot, middle and top, sampled every half tile against the world's own solid
  test, the last tile before the sign skipped because a sign hangs against its own front) it is dimmed
  to 0.4 in the overhead camera, or faded out from the street (chase, first person), as depth testing
  would hide it but whole and gradually (opacity eases at 8 per second). Signs further away keep depth
  testing, so the city's signs do not all show through walls. A sign the fit moved is drawn over at any
  distance, as before. `signover=0` in the harness restores the old rule.
- *HUD corners* (`FitView.reserved`, `hudReserved`): a label whose box overlaps a reserved screen
  rectangle (normalised 0..1) steps to the nearest side of it that keeps it whole and inside the margin,
  or hides when none does; stacked labels avoid the rectangles too. There is no channel through which the
  DOM HUD reports its layout to the renderer (`contracts.ts` has none), so `fitWorldLabels` uses fixed,
  conservative boxes read from `ui/open/styles.ts`: the minimap cluster bottom left (wanted panel,
  minimap, route, clock and money, menu buttons: 17 x 23 HUD em) and the mission panel top right
  (25 x 13 em), with one HUD em taken as 2.6% of the screen height. Speech bubbles (`life.ts`) use the
  same fit and avoid the corners too. `hudreserve=0` turns it off.

**Check.** `scripts/heavy.sh --browser node packages/runtime/scripts/label-shots.mjs` (open_saltmarrow,
the Quay Loft sign, 960 x 540): the camera is turned until the sign's anchor is within 8 px of the left
or right edge, in the chase and overhead cameras; each sign's drawn box is computed as three's sprite
shader places it, independently of `labelFit`. `before_*` are drawn with `labelfit=0` (the old path).
Result (`check.json`): before, the target box crosses the edge in all four (for example `-91..103`,
`858..1050`); after, all four PASS (box `12..206`, `770..948`, `12..204`, `756..948`), every visible sign
inside the viewport.

**What the pictures show.**

- `before_chase_left`: the sign is out of view (off the left edge and behind the near building);
  `after_chase_left`: "FOR SALE: 400 / Quay Loft" whole at the left edge, drawn over the building.
- `before_chase_right`: only "FO..." shows at the right edge; `after_chase_right`: the whole sign, though
  the mission beacon's "!" badge (`clarity.ts`, another layer) overlaps its right end.
- `before_overhead_right`: "Quay" cut at the right edge, the kicker hidden in the facade;
  `after_overhead_right`: the whole sign.
- `after_overhead_left`: the whole sign, with the mission beacon's light beam crossing "400".

Second round (`check.json`, all PASS): the four edge shots still pass; the two right-edge signs now sit
below the mission panel's corner (boxes `770..948 x 184..240`, `756..948 x 184..244`). New overhead
pair `*_overhead_hudcorner` (the Quay Loft sign's anchor put at 10% of the width and 72% of the height,
in the minimap cluster's corner; the reserved corners are outlined in red dashes on the pictures, the
harness has no HUD): before, the box `-53..246 x 293..387` crosses the left edge and lies in the corner,
and only "Quay Loft" shows, its "FOR SALE: 400" line cut by the facade in front of it; after, box
`12..311 x 122..215`, whole, inside the view, above the cluster's box, drawn over the world.

The script also looks for a sign whose sightline a neighbouring building blocks (every property and job
door, the player 3 to 9 tiles south, overhead): in open_saltmarrow none was found (largest occluded share
0), so the dimmed state is proven by the unit tests only, not by a picture. The facade cut that the issue
describes is what the `before_overhead_hudcorner` picture shows, and drawing near signs over the world
removes it.

Not covered: speech bubbles use the same code but are not in the shots (no talking person was put at
the edge); overlap between layers (a sign and the beacon) is not resolved; the HUD boxes are fixed estimates,
not the HUD's real layout (a point for stream D: a contract by which the HUD reports its panels).
