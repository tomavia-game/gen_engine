# Painted fire and smoke: shots

The library's fire and smoke flipbooks (`fx:fire`, `fx:smoke`) on a vehicle in the open world, 3D (chase, overhead, first person) and 2D.

## What was taken when

- `*_art.webp` (3D chase, overhead and first person; 2D): commit `7cafc5f0` (the code; the tip only adds a test fix and these files) on `visuals-m2-fix-runtime`, after the fix of the culled mirrored flames. 3D: `scripts/wreck-shots.mjs --art HEAD --cameras chase,overhead,first --stages smoking,burning,fresh` (Saltmarrow fixture, high quality). 2D: `scripts/open2d-shots.mjs` with `game=open_saltmarrow&at=40,63&stage=<stage>&frames=150` (fresh wreck: `frames=40`), resized to 640 px.
- `*_none.webp`: the procedural stand-ins, taken earlier (commit `290341d0`); the fix does not touch them.
- `3d_sideon_mirror_before.webp` / `_after.webp`: the same burning car side-on in chase, zoomed, with the normal mirroring. Before (`8d1f022b`, the shader of `fb72baa9`): two flames, the rear one (drawn mirrored) is culled. After (`7cafc5f0`): three.
- `3d_first_inside_*_before.webp` / `_after.webp`: first person in the player's own vehicle as it smokes, burns and is a fresh wreck (`wreck-shots.mjs --inside`). Before (`ee47696b`): the burning car fills the whole screen with flame. After (`7cafc5f0`): flames stand on the bonnet ahead of the seat and the road stays readable.

## What they show

- Chase, burning: before the fix the chase shot showed two flame clusters on the car. After the fix it shows three: the two tall ones and a smaller one at the rear. From this angle the flames overlap, so the side-on pair shows the difference more clearly.
- The state flow's `painted fire mirror` step measures it: on `8d1f022b` the light the fire layer adds with normal mirroring is 0.885 to 0.907 of the unmirrored light; after the fix it is 0.996 to 1.001 (tolerance 0.04).
- 2D was not affected. Pixi mirrors a sprite with a negative scale and does not cull it, and the 2D shots show flames facing both ways.
