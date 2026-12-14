# Leaving a building: no black world while the sim runs (issue #132), and the room's dark surround

Command (one headless browser; about a minute and a half under software WebGL):

```bash
scripts/heavy.sh --browser node packages/runtime/scripts/doorway-check.mjs [--cameras overhead,chase] [--r2d] [--handin --tag after]
```

It serves its own harness (`packages/runtime/dev/doorway.html`): Fog and Rye's published bundle
(`docs/study/2026-12-14/data/cannery-row/bundle.json`, seed 735423814, its balance) with the repo's
library, the real sim and the real 3D renderer (or the 2D one with `--r2d`), low quality, 640 by 360,
13:00. The page drives them like the play page's controller (`player/controller.ts`): a
requestAnimationFrame loop feeds the wall time to the same `FixedStep`, steps the sim with no input and
calls `renderer.setArea` on each `area` event without waiting for it. After every frame it copies the
canvas and logs the share of the view that is not near black (any channel above 14 of 255), with the
sim tick. The script walks the player into The Blue Anchor Bar (a couple of tiles in front of the door,
then into it), lets the room settle, and walks back out.

Pass: the street is drawn (at least 0.7 of the street's settled non-black share) within 2 frames of the
exit event (the frame of the event or the next; counted in frames because software WebGL draws about 10
a second); the room within 0.6 s of sim time of the entry event (the room is built behind the
transition fade, whose fade-out waits 0.4 s of wall time at most, and the sim never runs faster than the
wall clock). With `--r2d` the exit has the entry's bound: the 2D renderer still rebuilds the street
behind the fade, but no longer reloads its art.

## Numbers (2026-12-14, software WebGL)

| | before | after |
|---|---|---|
| exit, overhead | 35 frames, 2.1 to 2.8 s sim, 32 near-black frames | 0 frames, 0 s, none |
| exit, chase | 35 frames, 2.05 to 2.8 s sim, 32 to 33 near-black frames | 0 frames, 0 s, none |
| enter (both) | 5 to 7 frames, 0.40 to 0.50 s sim (the fade) | the same (0.38 to 0.53 s) |
| exit, 2D renderer | 36 frames, 1.05 s sim, 27 near-black frames | 18 frames, 0.42 s sim, 7 (the fade) |
| GPU art inside the room (texture bridge plus the world's layers) | 13 MB, 19 textures | 36 to 39 MB, 45 to 51 textures |

On a real GPU the frames are about six times faster, but the before case was bound by the sim, not the
GPU: the renderer waited for the street's art to load and decode again and rebuilt the whole world while
the sim stepped on at the wall clock.

## Pictures

- `exit-0.5s-<camera>-before.webp` / `-after.webp`: the view 0.5 s of sim time after the player walks
  out of the bar. Before: black (the renderer is still reloading the street); after: the street at the
  door, the player on the step.
- `room-<camera>-before.webp` / `-after.webp`: the bar as it settles. Before, from overhead, the masonry
  skirt every area gets (so the map never ends in a cliff) and the sky's backdrop rings read as floor
  running on past the walls to the edge of the screen; after, the room stops at its walls and sits in a
  dark surround (the palette's shadow taken 70% toward black). The chase camera, inside the room, looks
  the same before and after.

## What changed (packages/runtime)

- `render3d/open/park.ts`: the rules (pure, tested in `park.test.ts`): an open world is parked when the
  player goes into one of its rooms (`area.parent`), resumed when they come out, kept for another of its
  rooms, dropped for anything else.
- `Renderer3D.setArea`: going in parks the `OpenWorld3D` (out of the scene, not updated, its effect hooks
  taken back: `OpenWorld3D.park/resume`) instead of disposing it, and keeps its art resident in the
  library and on the GPU (`TexBridge.sweep` keeps the world's generation; `sweepAbove` drops the room's
  textures on the way out). Coming out swaps the world back in on that frame, behind a fade from half
  dark. A fresh open world builds its chunks around the player on its first frame, not around the area's
  start. A newer area change makes an older one still loading give way.
- `Renderer2D.setArea`: inside a building the open world's art stays loaded.
- `render3d/terrain.ts` and `Renderer3D.build`: a room of an open world has no masonry skirt, no ground
  skirt and no sky or backdrop rings; its fog and background are dark.

Not done: the sim does not hold while a renderer is not ready (the issue's alternative). The controller
has no way to ask the renderer whether the new area is drawn (`contracts.ts` has no such call), so that
would need a contract change; with the world kept it is no longer needed for the exit, and the entry is
covered by the existing fade (at most about half a second).
