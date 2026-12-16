# A car destroyed, frame by frame: day, night, under a lamp, 2D

> Wave 4 changed `wreck-strip.mjs` (any stored bundle, the husk at 30 s as the last frame, the checks of the husk
> at rest, traffic off, one spot per light; `--husk30` and the 60 s frame are gone). The command lines below are
> this folder's history; the current ones are in `../wave4/README.md`.

Command (one headless browser; about three minutes per 3D camera and light, half a minute for 2D):

```bash
scripts/heavy.sh --browser node packages/runtime/scripts/wreck-strip.mjs \
  [--cameras overhead,chase,first,2d] [--light day,night,lamp] [--out DIR] [--tag before] [--json NAME]
```

The game is Heat Run (its published bundle, `packages/runtime/scripts/fixtures/heat-run.bundle.json`) with
the library's painted fire and smoke (`fx:fire`, `fx:smoke`, as `state-flow.mjs --fire-art`). The vehicle is
`street_sedan`, kind `car` (the game's ordinary saloon, five directional views). Low quality, 640 by 360.

## How each frame is made

Harness `packages/runtime/dev/strip.ts`. Nothing is forced on the way to the renderer, unlike
`dev/wreck.ts`: the car is spawned into the real sim (`spawnVehicle`) beside the player and damaged there
(`damageVehicle`, cause "shot"), so every stage, the fuse, the blast, the husk and its removal, and every
`destruct` event, are the sim's own. The world is frozen while a stage is photographed (the renderer and its
effects run on) and runs while the sim must move (the fuse, the minute after).

| Frame | Trigger |
|---|---|
| 1 whole | the car as spawned, 60 frames after |
| 2 dented | sim damage to 50% hp (the sim fires `destruct` "dented"), 120 frames of smoke |
| 3 smoking | damage to 20% hp (`destruct` "smoking"), 120 frames |
| 4 burning | damage to 0 (`destruct` "burning", the sim's 3 s fuse starts), 60 frames with the world frozen |
| 5 blast | the sim stepped one frame at a time until it fires this car's `destruct` "wreck" (always frame 180 of the fuse, with its `explosion` event in the same tick); the canvas is copied on that very frame and the next three, and the brightest in the car's box is kept (always the event frame itself, +0) |
| 6 husk | 1.5 s of sim time after the blast |
| 7 one minute later | 60 s of sim time after the blast (3600 sim ticks, the renderer drawn every 4th with their time) |

Not in the strip but measured: the husk 30 s after the blast (after the fresh embers and smoke).

Night is 01:00. "Night, away from lamps" is the least lit clear spot within about 25 tiles (lamp light from
the 3D renderer's own lamp list), "under a lamp" the pool of light under the nearest street lamp. The player
stands on the side from which no tall card (tree, lamp, prop) stands between the camera and the car's smoke
column. The 2D renderer has no lamp list here: its night spot is the first clear one (it happens to be lit by
a lamp post), so its night is not a dark-street case.

**The sim takes the husk away at 45 s** (`VEHICLE.wreckLingerMax`, packages/spec tuning; the sim fires
`destruct` "gone" and the renderer fades it), even in full view. So frame 7 shows the scorch mark and nothing
else, in every camera. "A wreck that stays" holds for 45 s; past that it is a sim decision (stream C), not
something the renderer can change. The strip's caption says so.

## Files

`strip_<camera>_<light>.webp` is this branch; `before/strip_<camera>_<light>_before.webp` the renderer before
the night fixes (commit `ce27138e`, the same harness). `strip-after*.json` and `before/strip-before.json` hold
every number. Commit of the after strips: shown in each strip's title.

## Checks (all PASS in every camera and light, before and after)

- **sequence**: each adjacent pair of frames differs, in the car's own pixel mask (mean colour difference) or in
  the region above it, by more than 2 times the larger noise floor of the two (two captures of one state).
- **blast**: the blast frame's crop is brighter than burning by at least 25 luminance. Measured +63 to +115.
- **husk**: the husk differs from the whole car over the noise margin, and its silhouette (drawn with and
  without the vehicle layer) keeps at least 50% of the whole car's pixels with its long axis within 20 degrees
  (3D: 77 to 140%, 2 to 15 degrees). In 2D the silhouette can only be taken against the ground before the
  spawn, so it holds the scorch mark and passing cars too: printed, not checked.

## Readability: contrast against the ground (luminance 0 to 255)

Smoke: the column above the car in the smoking frame against the same pixels in the whole-car frame (the
smoke is the only change there): mean absolute difference, and its 90th percentile (the dense part of the
puffs). Noise floor of that region: 0 to 4.4. Husk: mean luminance of the husk's own pixels against a ring of
ground round it (scorch included, as the eye sees it).

**Thresholds.** Smoke reads when the mean is at least 10 and the 90th percentile at least 30: by day the
smoke gives 31 to 64 (mean) and 129 to 146 (p90), about ten times the noise; a third of the weakest day mean
and a quarter of the weakest day p90 is the least I would call readable. Husk: its silhouette must exist at
all (half the car's pixels differ from the ground by more than 40, sum of RGB), and its body must not be a
black hole in the street (body at least 0.4 times the ground) nor lost in it (contrast at least 10).

| Smoke (smoking stage) | before: mean / p90 | after |
|---|---|---|
| overhead, day | 31.0 / 129 | 31.0 / 129 (unchanged) |
| chase, day | 64.0 / 146 | 64.0 / 146 (unchanged) |
| **overhead, night** | **3.2 / 7.6: invisible** | **20.1 / 56.4** |
| chase, night | 30.1 / 145 (against lit windows) | 41.4 / 94 |
| 2D, day | 7.4 / 36.9 | 7.4 / 36.9 |
| 2D, night (lamp-lit spot) | 8.7 / 38.0 | 8.7 / 38.0 (a lift was tried and removed, see below) |

| Husk 30 s after the blast | before: body / ground (contrast), silhouette | after |
|---|---|---|
| overhead, day | 43.4 / 38.3 (5.1), 70% | 48.8 / 37.7 (11.1), 65% |
| chase, day | 48.3 / 86.4 (38.0), 75% | 50.6 / 86.6 (36.1), 75% |
| **overhead, night** | **no silhouette: no pixel of it differs from the ground** | **30.4 / 14.3 (16.1), 100%** |
| **chase, night** | **4.6 / 30.7 (26.0): a black shape, 0.15 of the ground** | **17.8 / 27.6 (9.8), 0.64 of the ground, 55%** |
| overhead, under a lamp | not run | no silhouette found (unexplained, see below) |
| chase, under a lamp | not run | 31.5 / 96.1 (64.6), 34% |
| 2D, day | 66.7 / 123.5 (56.8) | 67.4 / 123.6 (56.2) |
| 2D, night (lamp-lit spot) | 84.2 / 119.9 (35.7) | 86.0 / 120.0 (34.0) |

The husk 1.5 s after the blast read before too (its fresh embers): overhead night 49.7 / 23.2 (26.5), now
87.1 / 26.8 (60.3); chase night 50.5 / 30.1 (20.4), now 87.8 / 31.0 (56.8).

The after numbers at night are from the final renderer (commit in the night strips' titles; numbers in
`strip-after-night.json`); a first pass with a fixed lift of 3.5 gave overhead 26.8 / 14.1 at 30 s (71%
silhouette) and chase 13.8 / 28.9, and lifted the fresh husk too far (92 against a ground of 27), so the lift
now rises with the husk's age to 5. Day numbers are in `strip-after.json` (identical before and after; its night entries are the first pass),
2D in `strip-after-2d.json`, first person in `strip-after-first.json`.

Daylight is unchanged where it should be: every daylight number of frames 1 to 7 is identical before and
after (the night functions are the identity at night 0, and 13:00 to 15:30 is night 0). The husk at 30 s by
day gained the smoulder's thin wisp (overhead contrast 5.1 to 11.1).

## What changed in the renderer

- `wreckPlan.nightSmoke` (3D, both the painted flipbook puffs and the procedural ones, through
  `vehicles.ts`): by night (daynight's `night`, 0 to 1) the smoke colour goes half way to a moonlit grey
  (`NIGHT_READ.smokeFloor`), never darker per channel, and over a burning car a third of the way to a warm
  orange, lit from below. Smoke sprites are unlit while the ground is lit: at night the ground fell to about a
  third of its noon value while dark oil smoke kept its own, which was then the ground's.
- `wreckPlan.huskTint`: by night the husk's body tint rises over the 4 s its fresh embers take to die, to 5
  times (cards are lit by the scene; the fresh husk is lit by its own embers and needs less).
- `wreckPlan.smoulder`: after the fresh embers (4 s) the husk smoulders for 120 s, longer than the sim keeps
  it: a pale wisp of 2.2 falling to 0.8 puffs a second, one or two small painted embers on the body, a few
  procedural ember particles, and a faint warm glow sprite. By day the glow is lost and the wisp is thin.
- 2D (`render2d/open/vehicles.ts`): the smoulder (its wisp and embers come through the shared `stageFx` and
  `flamePlan`) and a faint warm light on the husk at night. The smoke lift was tried in 2D and taken out:
  the 2D light layer multiplies smoke and ground alike, so 2D smoke keeps its daylight contrast at night
  (8.7 / 38 against 7.4 / 36.9 by day); the lift made it worse (3.8 / 10.8) on the lamp-lit 2D street.

Cost: no draw call is added. The wisp goes through the smoke flipbook layer (or the procedural particles),
the embers through the fire flipbook layer and the particles, the glow through the glow sprites, all already
drawn every frame (one instanced draw each). Reasoned from the code, not measured in the strip run.

## What the strips honestly show

- By day the seven frames read without the captions, in both cameras: whole, a grey wisp, dark smoke with a
  small flame, the car on fire, a white fireball, a charred orange-brown husk on a black scorch star, then the
  scorch alone.
- At night away from lamps the overhead smoke was not there before; now it is a grey column. The cost: by
  night dark oil smoke and the dented stage's light wisp look alike (both grey); the stages still differ on
  the body (the soot) and in the flame.
- The fresh husk at night (frame 6) reads as an ember-lit burnt shell, orange-brown on the black scorch star.
  At 30 s (not in the strip) it went from invisible (overhead) or a black hole (chase) to a dim shape with a
  glow, a wisp and two embers: overhead 16 levels over the scorch with its whole silhouette, chase 0.64 of the
  street's value with only 55% of its silhouette standing out by luminance. I would call it just readable, not
  obvious, and I have not seen the 30 s frame as an image.
- Under a lamp in the overhead camera the 30 s husk still gave no silhouette at all, in both passes, and the
  chase-under-a-lamp numbers at 30 s did not move with the lift; I did not find out why in the time (the husk is
  in the sim until 45 s in both). Treat the lamp-lit husk as not proven.
- Nothing remains of the car after 45 s: the sim removes the husk.

## Weak or not done

- The husk at 30 s is measured, not shown: the strip keeps the seven frames asked for.
- 2D night is on a lamp-lit spot; a dark 2D street was not found by the script.
- The smoulder's draw-call cost is reasoned, not measured.

## The husk 30 s after the blast, looked at (`--husk30`)

```bash
scripts/heavy.sh --browser node packages/runtime/scripts/wreck-strip.mjs --cameras overhead,chase \
  --light night,lamp --no-strip --husk30 --json husk30.json [--diag DIR]
```

Same harness and run as the strips; the renderer is unchanged. The option saves the frame 30 s after the
blast at the capture size (640 by 360) as `husk30_<camera>_<light>.webp` and a 3x crop around where the car
is drawn then (`_crop3x`), and records in `husk30.json` (key `husk30`) the car's screen position at the spawn
and at 30 s, how many pixels of the crop the vehicle layer changes, and what else is within 6 tiles.
`--diag DIR` also writes the crop drawn with and without the vehicle layer. The checks all passed again.

What each frame shows, as a picture (my reading):

- **overhead, night, away from lamps**: no, not as a car. In the full frame there is a black scorch star to
  the right of the player with a small grey-blue lump on it and two orange embers; in the crop the lump has
  a rounded roof-like top. It reads as "something burnt here", not as a burnt-out car: at this camera
  height the husk is a few dozen pixels and its outline is lost against the dark star.
- **chase, night, away from lamps**: yes, just. Down the street ahead of the player there is a low grey
  car-shaped body (bonnet, roof, boot) with one small flame on it and a faint wisp. The flame is what says
  "burnt"; without it the shape would pass for a dark parked car.
- **overhead, under a lamp**: no. The scorch star sits by the lamp where the car blew up, but the husk is not
  on it: a dark lump with one ember lies about three tiles south-east of the star on the screen, away from
  the light, and reads as debris.
- **chase, under a lamp**: no: there is no husk in the picture. Where the car is at 30 s, the frame shows a
  building's lit facade (the crop is all brick and windows); the street by the lamp holds only the dark
  scorch.

### Why the lamp case found no silhouette: the husk is not where it blew up

At the spawn both lamp runs put the car at (60.75, 184.5), 0.45 of a lamp radius beside the post at
(63, 184.5). At 30 s the sim has the husk at (60.54, 181.21) in the overhead run and at (60.42, 177.96) in
the chase run: 3.3 and 6.5 tiles north of where it was spawned and burnt (the scorch mark stays at the blast
point). The player has not moved and the camera is the same, so on the screen the husk is somewhere else:
overhead from (444.7, 195.3) to (501.9, 259.8), chase from (304.8, 204.4) to (441.5, 188.3). The strip's
husk mask is clipped to the box of the whole car at the spawn, so in overhead it held nothing (no
silhouette) and in chase it measured whatever lies at the old spot (the 31.5 / 96.1 of the table above is
not the husk, which is why it did not move with the lift). In the chase run the husk ends up behind a
building: the vehicle layer changes 0 pixels around its projected position. In the night runs, away from
lamps, the car never moves (same position at the spawn, at 30 s and at the end).

Ruled out: the removal (the husk is in the sim and drawn as `dead` at 30 s, removed at 45 s as before); the
mask threshold (at the husk's real position the vehicle layer changes 147 / 359 / 457 pixels of the crop at
thresholds 40 / 20 / 10 in overhead); a passing vehicle (no other entity within 6 tiles of the husk at 30 s);
the light itself (the husk is not under the lamp any more).

Not found in the time: why the sim moves it. Likely, not verified: the lamp spot is 2.25 tiles from the
post, inside a car's length, so the car is spawned overlapping the post's collider and the sim pushes the
husk out over the following seconds (when exactly it moves was not recorded). That is the harness's spot
choice meeting the sim (stream C), not the renderer: the lamp-lit husk at 30 s is still not measured, and
`dev/strip.ts` should pick a lamp spot that keeps the car's whole length clear of the post.
