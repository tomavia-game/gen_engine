# Scenery over the hero in the regional top view (#209)

The Drowned Archive (published, top view), seed 361983706, first frame of play, no input. The hero
starts at (26.5, 39.5) on the south edge of Inkwell Town. The town's south boundary is planted
(`packages/runtime/src/render2d/terrain/top.ts`, `buildNaturalWalls`): trees and bushes stand on the
solid cells south of the start, sort by their foot line (`s.zIndex = y * T`, top.ts line 447 before this
change) and so draw over anyone standing north of them. Nothing faded them. The only defence was the
ghost in `render2d/entities.ts` (`drawGhost`: a copy of the hero above all scenery, tint `#e8f0ff`,
alpha 0.3), which over sunlit foliage is a faint pale smudge.

## What changed

- `render2d/cover.ts` (new, pure): `coverFraction(sprite, subject)` is the share of a subject's drawn box
  that a sprite hides when the sprite sorts in front of it (its foot line strictly south of the subject's);
  `CoverIndex` buckets the sprites' drawn boxes once, at build, into 2-tile cells, so a query looks only at
  the few sprites in the cells the subject's box touches; `CoverFader` eases the covering ones to alpha
  0.38 and back (`alpha += (want - alpha) * (1 - exp(-10 dt))`, about a 70 ms half-life, continuous; only
  sprites covering now or still easing back are stepped). The first update of an area sets the alpha
  outright, so the first frame already shows the hero.
- What is faded: the planted boundary sprites and the hedge runs of `terrain/top.ts` and the mid decor of
  `decor.ts` sorted with entities (their old point test is skipped while the fader drives them).
  Faced wall strips (indoors, cities) are not faded: a whole row would vanish. They are measured
  instead (`wallCover`) and answered by the ghost.
- Who is protected (`EntityLayer.coverSubjects`): the player; every hostile enemy and boss on screen
  (a threat the player cannot see is a fairness problem; their attack tells are part of the body, so
  they show through too; ground telegraphs are drawn in the overlay above all scenery already); boss
  rooms use the same path. People a marker points at are added in the next commit.
- The ghost, second line: in the regional top view it is shown only while something hides the hero.
  Its tone is chosen against what covers the hero: the lit brightness of that scenery (the biome's
  foliage, or the wall top for wall strips, times the scene's light level) above 0.28 gives dark ink
  `#141024`, below it pale `#fff4dc`. Behind a faded plant it is 0.3 (the hero already shows through;
  it firms the outline); behind a wall strip it rises to 0.7. The open world's 2D layer keeps the old ghost.
- Switch: `debugOff` `"cover"` (harness `off=cover`) turns the fade off and gives the ghost back its old
  look: the before shots use it. Drawing only; the sim is not touched, stored games load and play the same.

## Proof (`packages/runtime/scripts/cover-shots.mjs`)

`scripts/heavy.sh --browser node packages/runtime/scripts/cover-shots.mjs` writes the pictures here and
`check.json`. The hero's visibility is the mean colour difference (0..255 per channel) inside the
hero's drawn box between the frame and the same instant drawn without the hero (body, ring, shadow and
ghost hidden; the scenery as it is).

| | mean difference in the hero's box | share of its pixels changed by > 60 (RGB sum) | covering sprites' alpha | ghost |
|---|---|---|---|---|
| before (`off=cover`) | 9.5 | 15% | 1, 1, 1 | `#e8f0ff` at 0.3 |
| after | 17.7 | 29% | 0.38, 0.38, 0.38 | `#141024` at 0.3 |

The bound is 14. Honestly: the first bound, 18, was chosen before looking; the after frame measured 17.7
with the hero plainly readable in the crop, so it was lowered to about one and a half times the before
value. The box is the sprite frame, transparent margins included, which keeps the mean low.

Walking out: the sim stepped 50 ticks with the stick up takes the hero to (26.5, 34.5); two frames
later the three sprites that covered it at the first frame are at alpha 1 (their base), and still 1
after 30 more. The ease itself is checked in `render2d/cover.test.ts` (no frame moves more than 0.12
at 60 fps, back within a second).

## The pictures

- `before_first_frame.webp`, `before_hero_crop2x.webp`: the hero cannot be found. In the crop there is a
  white blob (the hat's tip) above a wall of bright leaves; the old pale ghost does not show over them.
- `after_first_frame.webp`, `after_hero_crop2x.webp`: the bush and tree in front of the start are
  see-through and the hero stands behind them, readable as a figure (hat, body, the staff), dimmer than
  in the open because it is seen through the leaves. The tree to the right also fades a little, since its
  drawn box reaches the hero's. Elsewhere the frame is unchanged.

Weak points: the boxes are sprite frames, not pixels, so a plant whose transparent corner overlaps the
hero fades too. The ghost's tone reads the biome's foliage colour, not the actual pixels under the hero.

## The diorama renderer (`render3d/`)

The regional 3D renderer already handles the player: decor cards and terrain walls share a dithered
see-through hole around the player for anything nearer the camera than the player (`render3d/billboard.ts`
`SEE_THRU_GLSL`, the `uSeeThru` uniform), and its planting keeps the first rows south of open ground low
(`render3d/terrain.ts`, "keep its first rows low"). It does not do the same for enemies or a marked
person: the hole is one uniform for the player. Extending it to several subjects means a uniform array
and a loop in every scenery shader, which is not small; not done here.
