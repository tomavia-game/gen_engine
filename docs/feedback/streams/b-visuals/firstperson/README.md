# First person inside a grass tuft (open world, 3D, #194)

**Fault.** The open world's scenery is drawn as camera-facing cards (`render3d/billboard.ts`, batched in
`render3d/open/OpenWorld3D.ts` `rebuildCards`): decor (grass, bushes, rock piles, small props, landmarks)
and blocks drawn as cards (plants, crops, trees, torches). Nothing stopped a card from being drawn at the
lens. In first person (eye 1.05 tiles up, near plane 0.08) a card the player stands in or right behind
covers most of the screen with one texture. The study game "Last Light Ice" starts in first person, so it
is the first thing a player sees.

**Fix.** A fade by each fragment's own distance to the eye, in the cards' fragment shader
(`nearCard()` in `render3d/billboard.ts`): fragments nearer than `from` tiles are not drawn, fragments
beyond `to` are drawn whole, and between the two a smoothstep thins them with the same fixed screen-space
dither as the moving things' fade band (the cards are alpha-tested, not blended). Two bands:

| Layer | Band (tiles from the eye) | Why |
|---|---|---|
| Decor (`area.decor`, nobody uses it) | `SCENERY_NEAR_FADE` 0.5 to 1.8 | a decor card taller than the eye a tile away must not fill the view either |
| Blocks drawn as cards (plants, crops, trees, torches) | `CARD_NEAR_FADE` 0.3 to 1.0 | they are gathered from the next tile (0.8 to 1.3 from the eye) and must stay nearly whole at arm's length |

Not faded: items to pick up, interactables, people, animals, vehicles (`render3d/entities.ts`,
`open/crowd.ts`), signs and markers (`open/flesh/*`). They make their materials without the option.
The shadow pass ignores the fade: a tuft at the feet still casts its shadow.

Tall things: the fade is per fragment, not per card, so a tree trunk at the lens thins where it is near
and its crown, further away, stays (see the after shot: the trunk that filled the view is gone, the
trees beyond are whole). Nothing switches at a hard edge: the alpha is continuous in distance.
The chase camera stands 6.2 tiles back and the overhead camera much further, so neither reaches a band
at normal distance; a chase camera pushed into foliage against a wall gets the same thinning.

`nearfade=0` in the harness (`CARD_NEAR.on = false`) draws cards as before, for the before shots.

**Check.** `scripts/heavy.sh --browser node packages/runtime/scripts/firstperson-check.mjs` on the
study game's bundle (built with `npx tsx scripts/build-open3d.ts --spec
docs/study/2026-12-14-b/data/ice-shelf/bundle.json ice_shelf`; its art is resolved offline from the
library, so the pictures are not the exact art the study played). 960 x 540, first person, noon.
Coverage = share of screen pixels that differ (sum of RGB differences over 60) from the same view with
every card within 1.8 tiles of the eye removed (`reference_first_tuft.webp`).

Result (`check.json`, PASS):

- tuft (`prop:mountain:tall`, the card among 16 near the start that filled the most of the view, eye a
  third of a tile behind it): coverage before **0.383** of the view, after **0.001**; top third (horizon
  and sky) **0.396 -> 0.001**. The share of pixels near the tuft's mean colour falls 0.581 -> 0.399 only,
  because trunks, rocks and ground of that brown fill the rest of the view; the coverage is the measure.
- overhead and chase at the same spot: before and after byte-identical (mean absolute difference 0.000;
  noise floor between two fresh pages 0.000).
- walk: four frames half a tile apart north through the densest bush field near the start, after only:
  cards within 1.8 tiles cover 0.174, 0.222, 0.150, 0.015 of the view.

**What the pictures show.**

- `before_first_tuft`: a trunk-and-bark card covers the left two thirds of the view.
  `after_first_tuft`: the same spot; the card is gone and the rock spire, trees, flowers and sky behind it
  show. The flower card at the left edge, about a tile and a half away, is drawn whole.
- `walk_1` to `walk_4`: snow bushes come closer and thin out as the eye reaches them; no card appears or
  vanishes between frames. A card inside the band shows the dither as a visible stipple (`walk_2`: the
  bush a tile and a half ahead has a speckled rim, and a faint stippled arc shows in the sky where a tall
  card the eye stands inside is almost gone). That is the cost of thinning alpha-tested cards; it is fine
  grained and stable while standing still, but it is noticeable on a still frame.
- `before_overhead` / `after_overhead`, `before_chase` / `after_chase`: identical.

**Weak or not done.** The stipple described above (a blended fade would need these cards sorted and
drawn transparent). The bands are tuned by reasoning about the eye height and one study game; a game with
very large decor (a landmark card next to the start) will show that card thinned within 1.8 tiles.
