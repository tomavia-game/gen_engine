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

## Second measure, after the soot change (merged `ba078f1c`; runs of 2026-12-14 09:00 and 09:04 UTC, 253 and 258 s)

The stage check now measures where a stage shows. (a) Body: the mean colour difference inside the vehicle's
own pixel mask (the intact instant drawn with and without the vehicle layer). (b) Fire: the share of pixels
changed by more than 45 in the region above the body (its box widened 15% and raised by its height, minus
the body). Each has a noise floor from two captures of one stage. A pair passes when (a) or (b) is over
2 x the larger floor of its two stages; smoking against burning needs both. The whole-box share is printed
as information. Both runs gave identical numbers (the world is frozen and the renderer deterministic).

Noise floors, chase: body intact 0.00, dented 1.72, smoking 2.58, burning 13.63, wreck 12.53; fire intact
1.45%, dented 1.58, smoking 15.60, burning 37.85, wreck 3.69.

| Chase pair | Body (a) | Fire (b) | Fire, mean colour (information) | Verdict |
|---|---|---|---|---|
| intact/dented | 13.04 (7.59 x) | 7.23% (4.57 x) | 3.53 (1.83 x) | pass |
| intact/smoking | 25.27 (9.78 x) | 30.85% (1.98 x) | 17.89 (2.99 x) | pass |
| intact/burning | 84.86 (6.23 x) | 69.80% (1.84 x) | 34.42 (2.30 x) | pass |
| intact/wreck | 45.56 (3.63 x) | 29.14% (7.90 x) | 18.40 (4.05 x) | pass |
| dented/smoking | 20.46 (7.92 x) | 33.13% (2.12 x) | 19.98 (3.34 x) | pass |
| dented/burning | 81.68 (5.99 x) | 74.06% (1.96 x) | 36.29 (2.42 x) | pass |
| dented/wreck | 39.56 (3.16 x) | 37.54% (10.17 x) | 20.43 (4.50 x) | pass |
| smoking/burning | 91.21 (6.69 x) | 63.08% (1.67 x) | 32.22 (2.15 x) | **fail** (needs both) |
| smoking/wreck | 35.75 (2.85 x) | 50.70% (3.25 x) | 29.69 (4.97 x) | pass |
| burning/wreck | 84.67 (6.21 x) | 68.14% (1.80 x) | 42.51 (2.84 x) | pass |

Overhead and first person pass every pair on the body (3.4 to 9.0 x). The soot change made dented read:
intact/dented is now 7.6 x the noise on the body (it was 0.74 x on the whole box).

The one failure is the fire share for smoking against burning: burning's flames flicker so much that two
captures of burning already differ in 37.85% of the region, and a share cannot exceed 100%, so 2 x is out of
reach once a floor passes 50% and nearly out of reach at 38%. The same region measured as a mean colour
difference (which does not saturate) clears it at 2.15 x. The rule was not changed to pass; switching (b)
to the mean colour difference, or averaging burning over more frames, is the lead's call.

## The rule as it stands (stream lead, 2026-12-14 09:05 UTC)

The follow-up run failed on one pair only: smoking against burning in the fire region by share of changed pixels, 1.67 times its noise floor. Burning's own flicker moves about 38% of that region between two captures, and a share cannot exceed 100%, so twice that floor is nearly out of reach whatever is drawn. The fire region therefore clears when either the share or the mean colour difference (no ceiling; 2.15 times its floor for that pair) is over twice its noise floor; smoking against burning still needs the body and the fire region both. With that rule the flow passes every step (run of 09:05 UTC, 275 s; numbers in `state-flow.json`, the after frames in this folder are from that run). The dented stage reads on the body at 7.6 times the noise since the soot change; before it, on the whole box, it was 0.74.

