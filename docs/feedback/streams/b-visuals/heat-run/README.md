# Heat Run: vehicle destruction, before and after, and the pixel proof

Command (one headless browser; about five minutes under software WebGL):

```bash
scripts/heavy.sh --browser node packages/runtime/scripts/state-flow.mjs --out /tmp/gen-flows/state [--handin]
```

It serves its own harness (`packages/runtime/dev/wreck.html`: the real sim and 3D renderer on Heat Run's
published bundle, `packages/runtime/scripts/fixtures/heat-run.bundle.json`, with the repo's library), low
quality, 640 by 360, the world frozen (traffic, people and the clock stop; the renderer and its effects run
on). The vehicle is the game's `street_sedan`, which has five directional views and only a single-view
wreck slot (`vehicle:_wreck_car`), exactly the case that drew a "rotated copy" before.

## Frames

`before_<camera>_<stage>.webp` is `origin/main` (`b9869a3`) with the same harness moments and the old sim's
semantics (burning is `Flag.Wrecking`, the blast removes the vehicle); `after_<camera>_<stage>.webp` is this
branch, taken by the flow with `--handin`. `sheet_<camera>.webp` puts them side by side. Overhead and first
person have intact, burning, blast and after the blast; chase also has hit (the dented stage) and smoking.

What the sheets show: before, the burning car turns into the single wreck picture seen from one fixed side
(the "rotated copy") and the blast leaves nothing; after, it burns in its own heading with flames and smoke,
flashes into a fireball, and leaves a charred hulk in its heading on a scorch mark.

## Numbers of the run of 2026-12-14 08:41 UTC (286 s in all: chase 172 s, overhead 57 s, first 56 s)

Stage difference: the percentage of pixels of a box around the vehicle (projected through
`worldToScreen`) whose RGB difference exceeds 45, between crops averaged over 10 frames. The noise floor of
a stage is the same measure between two such averages of that stage; a pair must differ by at least twice
the larger noise floor of its two stages (threshold printed is the geometric mean of noise and difference).

| Camera | Noise floors (%) | Smallest pair | Result |
|---|---|---|---|
| chase (box 190x228) | intact 5.31, dented 3.85, smoking 6.98, burning 17.54, wreck 6.58 | intact/dented 3.95 (0.74 x noise) | **FAIL**: intact/dented, intact/smoking (10.15, 1.45 x), dented/smoking (9.31, 1.33 x) |
| overhead (96x115) | intact 2.40, burning 21.01, wreck 12.85 | intact/burning 69.12 (3.29 x) | PASS |
| first (182x218) | intact 0.83, burning 12.21, wreck 7.09 | intact/burning 29.24 (2.40 x) | PASS |

All chase pairs with burning or wreck pass (2.0 to 4.7 x noise; smoking/burning sits exactly at 2.0 x).
The mean absolute difference per channel gave the same picture (chase intact/dented 1.87 against an intact
noise of 2.94).

Blast (chase): luminance of the crop 122.7 while burning, 181.1 two frames after the blast (+58.4, at least 25
required), falling to 112 by 0.4 s; 0.5 s after the blast the crop differs from burning in 39.5% of pixels
(threshold 8.3); the scorch pool holds two marks, visible; the ground under the wreck has a luminance of
122.8 before and 24.4 after.

Heading (intact and wreck at the same camera yaw): chase heading 1 frame 1 of 5, no mirror, both; long axis
37.1 and 27.0 degrees (10.2 apart; tolerance 20). Chase heading 2: frame 0, 89.2 and 73.8 degrees (15.4).
Overhead: frame 1, 20.1 and 13.6 (6.5). First person: frame 1, 39.8 and 23.2 (16.6). The wreck's source is
`derived` (the car's own five views charred), never the single view. The silhouettes come from the same
instant drawn with and without the vehicle layer, so smoke and the scorch cancel; the remaining 5 to 17
degrees are the wreck's crumple (squash 0.88, lean 0.05 rad).

Negative control: with the legacy single-view wreck forced into the vehicle layer (the harness patches its
own instance; the renderer's code is unchanged), the heading check fails: frame 0 of 1, source `single`,
long axis 88.5 against 35.6 degrees (52.8 apart).

## Finding

At low quality in the chase camera the dented stage does not read: its light grey smoke (3 to 5.5
particles a second at low quality) changes fewer pixels than the scene's own movement around the car (the
animated guide arrow on the road and the street behind), and smoking is only 1.3 to 1.5 times the noise.
The chase sheet's "hit" row shows it: the after frame looks like intact. Stages from burning on are clear in
every camera. The flow fails on this on purpose until the dented and smoking stages are made to read (or a
hit flash is added at the dented change); the threshold was not loosened.
