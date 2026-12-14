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

Wording is unchanged. The 3D layer does not know the DOM HUD's boxes, so only the margin is kept.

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

Not covered: speech bubbles use the same code but are not in the shots (no talking person was put at
the edge); overlap between layers (a sign and the beacon) is not resolved; signs the fit did not move
still intersect facades in the overhead camera as before.
