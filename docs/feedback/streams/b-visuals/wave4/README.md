# Wave 4: the burnt-out husk, and the blast and the husk on stored published open worlds

The owner's first example: a car that blows up had no picture for it. This folder shows a car destroyed by the
real sim on the real 3D renderer, in two stored published open worlds, in all three cameras, by day and at
night, frame by frame, with the husk 30 s after the blast (at rest, its fresh fire out) as the last frame.

Branch `visuals-w4-husk`. Commits: harness `784ec934`; the look `24c477e8`, tuned for the state flow in
`86d36e02` and `ef858949`; the bake's slices `2b980ade`, `f0b59cdc`, `ee6f3461`; harness fixes `3a9c07d1` to
`5040e0ab` and `62f8218b`. Each strip's title names the commit it was drawn at: Heat Run `ef858949` (its 2D strips
`f80ac7ee`, a test-only commit later), Canyon Heat `5040e0ab` (night) and `ee6f3461` (day).

## Command

One headless browser, about 2.5 minutes per camera and light:

```bash
scripts/heavy.sh --browser node packages/runtime/scripts/wreck-strip.mjs --game heatrun --light night,day
scripts/heavy.sh --browser node packages/runtime/scripts/wreck-strip.mjs --game redline --light night,day \
  --bundle <redline-canyon bundle.json>
scripts/heavy.sh --browser node packages/runtime/scripts/wreck-strip.mjs --game heatrun --cameras 2d --light day,night --json heatrun-2d.json
node packages/runtime/scripts/wreck-strip.mjs --sheet --game heatrun --veh street_sedan      # no browser
```

Canyon Heat's bundle is not on this branch: `git show bf088dee:docs/study/2026-12-16/data/redline-canyon/bundle.json
> <scratch>/redline-canyon.bundle.json` (the script only reads it; it writes its own copy under `dev/dist/`).

The "before" pictures are the same harness with the renderer files of `784ec934` (the renderer as it was before
this wave) checked out for the run, `--tag before`.

## The games, the vehicles, what each bundle carries

| | Heat Run | Canyon Heat (the racing game, "redline-canyon", round C) |
|---|---|---|
| bundle | `packages/runtime/scripts/fixtures/heat-run.bundle.json` (no copy under `docs/study/`) | `docs/study/2026-12-16/data/redline-canyon/bundle.json` (not on this branch: taken from commit `bf088dee`, where the study branch holds it) |
| vehicle | `street_sedan`, kind car, art `veh_sedan`: **a traffic car** of the game (its start vehicle is a scooter) | `rust_runner`, kind car, art `veh_fb_rust_pickup`: **the start vehicle** |
| `fx:fire`, `fx:smoke` | **no** (the strips draw the procedural fire and smoke, as the game is published; `--fire-art` adds the library's) | **yes** (`fx_fire_loop`, `fx_smoke_seq`) |
| other effect slots | none | `fx:explosion`, `fx:scorch`, `fx:debris_metal` |
| wreck slots | `vehicle:_wreck_car` = `veh_wreck_car`, `_wreck_heavy` = `veh_wreck_truck`, `_wreck_bike` = `veh_wreck_bike`: **single-view** pictures, so a five-view car is **derived** from its own art | `vehicle:_wreck_car` = `veh_wreck_car_dirs`, `_wreck_heavy` = `veh_wreck_truck_dirs`, `_wreck_bike` = `veh_wreck_bike_dirs`: **directional class wreck art**, which the husk uses |

So Heat Run shows the new derived husk, and Canyon Heat shows that library wreck art is still used and still
reads (with the night rim, see below).

## How each frame is made

Harness `packages/runtime/dev/strip.ts`, script `packages/runtime/scripts/wreck-strip.mjs`. The bundle is served
with the repo's library; no network, no model or image call. The car is spawned into the real sim
(`spawnVehicle`) and damaged there (`damageVehicle`, cause "shot"): every stage, the fuse, the blast and the husk
are the sim's own, with its own `destruct` events. The world is frozen while a stage is photographed (the
renderer and its effects run on) and runs while the sim must move.

| Frame | What it is |
|---|---|
| 1 whole | the car as spawned, 60 frames after |
| 2 dented | sim damage to 50% hp (`destruct` "dented"), 120 frames of smoke |
| 3 smoking | damage to 20% hp (`destruct` "smoking"), 120 frames |
| 4 burning | damage to 0 (`destruct` "burning", the sim's 3 s fuse starts), 60 frames with the world frozen |
| 5 blast | the sim stepped one frame at a time until it fires the car's `destruct` "wreck"; the canvas of **that tick** (always fuse frame 180, with its `explosion` event in the same tick) |
| 6 husk | 1.5 s of sim time after the blast |
| 7 husk at rest | 30 s of sim time after the blast (replaces the old "60 s" frame, which only showed that the sim removes the husk at 45 s) |

Spots: day 13:00 at the nearest clear spot; night 01:00 at the least lit clear spot within about 25 tiles. The
car's spot is picked once per light by the first camera's run (chase) and shared by the other two, so the three
cameras show the same car in the same place. The car's whole body is clear of every solid of the sim and off the
carriageway, and kept away from tall cards; the player stands where the renderer sees most of the car (every
clear spot round it is tried with the car in place). **Ambient traffic is off in the harness's copy of each
bundle** (`--traffic` keeps it): passing cars drove into the frame at 30 s twice in this wave's runs, hid the husk
and shoved it.

## Why the husk moved (the old lamp spot)

Recorded with `--lamp-old` (`evidence/lampold-overhead.json`): the husk sat still at the blast point for 11 s;
then a passing traffic sedan (entity 30, 1.56 tiles away at 2 tiles a second) drove into it and pushed it 3.3
tiles up the street. **It was traffic, not the lamp post**: the old lamp spot (the pool's middle, 2.25 tiles from
the post) was in the carriageway. The harness now keeps the car off the carriageway and clear of every solid, turns
ambient traffic off, measures every mask where the sim has the husk at that moment, and fails loudly (with the
husk's moves and what was near) when the husk is more than a tile from the blast point.

## What the husk derivation does now (Task 1)

For a car with no wreck art of its own or of its class (Heat Run's sedan, and every game published before
state art), the burnt body is still baked from the car's own directional sheet (`assets/derive.ts`), so it
keeps the car's heading and works for every published game with no new art:

- **Plan per frame.** The bake reads a small copy of the sheet (at most 512 px wide) and plans each directional
  frame: the rows its body spans, the paint's typical value and whether it is colourful. That is what lets it
  tell glass from paint on a blue car, a white car and a black one.
- **Windows blown out.** Glass (greyer and darker than the paint, above the sills) becomes dark holes: the burnt
  interior, far darker than the shell but not pure black (a black hole at the silhouette's edge vanished against a
  dark street and the black scorch).
- **Tyres gone, body on its belly.** In a view with wheels the lowest band's grey pixels are tyres (the rubber
  burnt away to a dark bare wheel, never the scorch's black) or hubs (dulled to rusty metal); the 3D renderer
  sinks the husk by 3% of its frame height so it sits lower, on its belly.
- **Bare metal, rust, ash.** The paint burns off to dark bare metal (keeping the art's own panel shading; darker
  than a grey street by day, so the outline holds on cobbles), with large rust patches, pale ash on the upper
  panels (roof, bonnet, boot) and soot along the sills and in blotches; fine rust flecks where the paint burnt
  through. All from position hashes and the asset id: deterministic. By night the husk is lifted 6.5 times
  (`NIGHT_READ.huskLiftDerived`; painted wreck art 5 times, as before) so the metal reads grey off a black scorch.
- **Crumple.** The card's lean is half what it was (0.025 per unit of height): with the belly sink, the old lean
  tilted the front view's silhouette past the state flow's heading tolerance.
- **A pale ash rim by night.** From the same small copy, a thin pale band just inside each frame's silhouette;
  the 3D renderer draws it over the husk only when the ground under it is dark (`groundLight` from the night and
  the street lamps' light there; none by day, none under a lamp), warm-tinted so it reads as ash, not as a neon
  line. Painted wreck art (`vehicle:_wreck_<class>`, own `#wreck`) is still used where a game has it and gets
  the same rim from a rim-only bake (no char pass).
- **Debris on the scorch.** Six pieces of the husk's own burnt side view (doors and wings, never glass or wheels)
  lie round it inside the scorch, placed from the vehicle id alone (`wreckPlan.debrisLayout`).
- **Off the hot frame.** The bake is still queued when the car starts smoking and done in slices (3 ms budget):
  the copy, the small copy, the plan, the rim, then row bands sized to what is left of the budget at the measured
  cost of a pixel. See "Bake time": the longest slice is over the 3 ms budget, three times what it was.
- **2D fallback.** The 2D renderer bakes its top frame through the same pass (planned as one top view): holes,
  bare metal, rust and ash. It has no rim and no debris (its night is a light layer over the whole scene).

## Checks and bounds

Every noise floor is the same measure between two captures of one state, 30 frames apart (world frozen, effects
running). The script exits non-zero when any check fails.

- **sequence**: each adjacent pair of the seven frames differs, in the whole car's mask (mean colour difference)
  or in the region above it (smoke and fire), by more than 2 times the larger noise floor of the two.
- **blast**: the blast frame's crop is brighter than burning by at least 25 luminance (the state flow's margin).
- **husk 30 s stays**: the sim has the husk within 1 tile of the blast point.
- **husk 30 s outline**: luminance in a 2 px band just inside the husk's silhouette against a 2 px band just
  outside (the silhouette: the husk's body drawn with and without the vehicle layer, debris hidden, the largest
  part within half a car of where the sim has it, holes filled); at least **EDGE_MIN = 10** and over 2 times its
  noise.
- **husk 30 s not parked**: inside that silhouette, the husk against the same car whole at the same spot and
  light: mean luminance difference at least **PARKED_MIN = 20** and over 2 times its noise.
- **husk 30 s axis**: the silhouette's long axis within **20 degrees** (the state flow's tolerance) of the whole
  car's.

How the two bounds come from the daylight values: by day the whole car's own outline in Heat Run is 22.7 (chase),
31.6 (overhead) and 29.6 (first person); EDGE_MIN is a little under half the weakest of them, the least edge I
still see as an outline at this size, and 5 to 30 times the noise floor in most runs. Canyon Heat's rusty pickup
by day had an outline of only 7.9 to 22.4 at the first day spot, on orange-brown cobbles (its paint is the ground's
colour; the whole car itself would fail this bound there), and 39.5 to 58.5 at the spot of the final strips. By day the husk differs from the whole car by 39.0 to 45.6 luminance
inside its silhouette in Heat Run and 43.1 to 57.3 in Canyon Heat; PARKED_MIN is about half the weakest, and the
noise floors are at most 1.6 (the outline's, at most 1.0, but 8.2 in Heat Run's chase by day, where the husk's
smoke wisp crosses the outline between the two captures).

**What the bounds do not do**: they do not separate the old husk from the new one everywhere. At night the old
husk passes the outline bound in all three cameras of Heat Run (10.0, 15.8, 19.4) and "not parked" in chase and
first person (28.0, 27.6); it fails only "not parked" overhead (14.4). The difference is in the size of the
numbers (outline 10.0 to 60.6 in chase at night, 15.8 to 57.4 overhead, 19.4 to 33.6 in first person) and in the pictures.

Numbers by day after this wave: the husk's outline 29.5 (chase), 21.0 (overhead), 32.7 (first person); the husk
against the whole car 45.6, 39.0, 44.4. PARKED_MIN is about half the weakest (39.0).

## Numbers

Luminance 0 to 255. "Bake": the charred sheet as the renderer did it in that run (`CharStats`: work time, frames it was spread over, the longest slice one frame paid; after this wave, the longest of each kind of slice). Canyon Heat's bake is the rim-only bake of its wreck art (night only; none by day).


**Heat Run, after** (commit ef858949; street_sedan, car, a traffic car, art veh_sedan; burnt body derived from its own art; traffic off true)

| camera, light | blast (lum) vs burning, +diff | outline at 30 s: in / out, contrast (noise) | whole car's outline | not parked: luma, RGB (noise) | axis whole / husk, delta (silhouette share) | husk from blast (tiles) | bake: ms, frames, longest slice |
|---|---|---|---|---|---|---|---|
| chase, night | 193.2 vs 87.0, +106.2 | 78.7 / 18.1, 60.6 (1) | 1.6 | 41.7, 131.1 (0.9) | 3.8 / 2.6, 1.2 (82%) | 0 | 83.8, 22, 11.7 (copy 1.5, scan 1.2, plan 8.8, band 7.9) |
| overhead, night | 213.8 vs 103.3, +110.5 | 66.4 / 9, 57.4 (0.6) | 1.2 | 27.1, 92.7 (1.6) | 0.3 / 0.2, 0.1 (79%) | 0 | 66.8, 18, 6.8 (copy 1.5, scan 1.3, plan 5.4, band 6.3) |
| first, night | 195.7 vs 98.5, +97.2 | 68 / 34.4, 33.6 (0.1) | 54.3 | 34, 110.2 (1) | 3.9 / 2.7, 1.2 (84%) | 0 | 75.2, 19, 8.4 (copy 1.1, scan 1.1, plan 5.4, band 8.4) |
| chase, day | 211.8 vs 122.6, +89.2 | 33.6 / 63.1, 29.5 (8.2) | 22.7 | 45.6, 159.5 (1.4) | 37.4 / 26.4, 11 (83%) | 0 | 79.6, 20, 8.5 (copy 1.1, scan 1.0, plan 6.9, band 8.5) |
| overhead, day | 221.3 vs 138.9, +82.4 | 45 / 24, 21 (0.6) | 31.6 | 39, 147 (1.6) | 19.6 / 9.9, 9.7 (79%) | 0 | 99.3, 25, 8.9 (copy 1.4, scan 1.3, plan 5.6, band 7.9) |
| first, day | 214.8 vs 125.6, +89.2 | 41.8 / 74.5, 32.7 (1) | 29.6 | 44.4, 161.9 (0.2) | 3.9 / 3.1, 0.8 (85%) | 0 | 76.6, 19, 10.1 (copy 1.4, scan 1.4, plan 10.1, band 8.8) |

Sequence (each adjacent pair: body difference / noise, above-the-car difference / noise; a pair passes when either is over 2):

- chase, night: whole/dented 7.63 / 4.43; dented/smoking 2.86 / 3.62; smoking/burning 3.25 / 2.77; burning/blast 2.8 / 9.93; blast/husk 11.9 / 22.01; husk/husk30 3.02 / 2.03
- overhead, night: whole/dented 13.79 / 3.65; dented/smoking 5.63 / 2.4; smoking/burning 4.63 / 4.91; burning/blast 3.92 / 11.51; blast/husk 12.24 / 19.3; husk/husk30 2.92 / 2.4
- first, night: whole/dented 7.03 / 4.09; dented/smoking 1.84 / 4.33; smoking/burning 4.6 / 3.69; burning/blast 2.22 / 10.68; blast/husk 11.12 / 11.49; husk/husk30 3.42 / 2.3
- chase, day: whole/dented 29.12 / 1.72; dented/smoking 3.27 / 2.6; smoking/burning 3.96 / 2.16; burning/blast 2.78 / 17.79; blast/husk 30.71 / 27.71; husk/husk30 4.75 / 1.83
- overhead, day: whole/dented 16.94 / 1.03; dented/smoking 5.46 / 1.96; smoking/burning 1.44 / 1.9 **LOW**; burning/blast 2.61 / 13.51; blast/husk 30.67 / 14.98; husk/husk30 3 / 1.81
- first, day: whole/dented 28.94 / 3.17; dented/smoking 5.35 / 5.52; smoking/burning 2.61 / 1.49; burning/blast 1.9 / 7.87; blast/husk 44.36 / 16.83; husk/husk30 4.77 / 2.56

**Heat Run, after** (commit f80ac7ee; street_sedan, car, a traffic car, art veh_sedan; burnt body derived from its own art; traffic off true)

| camera, light | blast (lum) vs burning, +diff | outline at 30 s: in / out, contrast (noise) | whole car's outline | not parked: luma, RGB (noise) | axis whole / husk, delta (silhouette share) | husk from blast (tiles) | bake: ms, frames, longest slice |
|---|---|---|---|---|---|---|---|
| 2d, day | 186.9 vs 122.8, +64.1 | - | - | - | - | 0 | -, -, - |
| 2d, night | 200.6 vs 102.8, +97.8 | - | - | - | - | 0 | -, -, - |

Sequence (each adjacent pair: body difference / noise, above-the-car difference / noise; a pair passes when either is over 2):

- 2d, day: whole/dented 7.82 / 2.45; dented/smoking 8.06 / 4.98; smoking/burning 2.42 / 1.04; burning/blast 8.75 / 3.98; blast/husk 34.79 / 13.37; husk/husk30 2.42 / 1.81
- 2d, night: whole/dented 5.34 / 2.06; dented/smoking 6.38 / 5.36; smoking/burning 3.27 / 1.5; burning/blast 7.73 / 4.42; blast/husk 34.74 / 20.5; husk/husk30 1.58 / 1.67 **LOW**


**Heat Run, before** (drawn at commit f0b59cdc with the renderer files of 784ec934, the renderer before this wave; street_sedan, car, a traffic car, art veh_sedan; burnt body derived from its own art; traffic off true)

| camera, light | blast (lum) vs burning, +diff | outline at 30 s: in / out, contrast (noise) | whole car's outline | not parked: luma, RGB (noise) | axis whole / husk, delta (silhouette share) | husk from blast (tiles) | bake: ms, frames, longest slice |
|---|---|---|---|---|---|---|---|
| chase, night | 187.5 vs 86.6, +100.9 | 33.7 / 23.7, 10 (1.1) | 1.6 | 28, 98.2 (1.8) | 3.8 / 2.3, 1.5 (77%) | 0 | 22.6, 8, 3.3 |
| overhead, night | 213.8 vs 103.0, +110.8 | 25.2 / 9.4, 15.8 (1.5) | 1.2 | 14.4, 59.6 (2.1) | 0.3 / 0.3, 0 (79%) | 0 | 20.3, 7, 4.1 |
| first, night | 196.4 vs 98.4, +98.0 | 22.6 / 42, 19.4 (2) | 54.3 | 27.6, 96.2 (1.9) | 3.9 / 2.5, 1.4 (79%) | 0 | 20.7, 7, 3.7 |
| chase, day | 211.0 vs 122.5, +88.5 | 28.2 / 62.7, 34.5 (3.4) | 22.7 | 47.1, 155.6 (1.6) | 37.4 / 27.6, 9.8 (85%) | 0 | 20.0, 6, 4.5 |
| overhead, day | 221.3 vs 138.8, +82.5 | 40.2 / 25, 15.2 (1.2) | 31.6 | 42.7, 146 (1.5) | 19.6 / 13.7, 6 (73%) | 0 | 19.2, 7, 3.4 |
| first, day | 212.7 vs 125.3, +87.4 | 38.8 / 73, 34.2 (1.5) | 29.6 | 49.2, 165.8 (0.4) | 3.9 / 4.2, 0.3 (84%) | 0 | 19.0, 6, 3.4 |

Sequence (each adjacent pair: body difference / noise, above-the-car difference / noise; a pair passes when either is over 2):

- chase, night: whole/dented 7.63 / 4.43; dented/smoking 2.86 / 3.62; smoking/burning 2.99 / 2.71; burning/blast 2.36 / 9.69; blast/husk 12.31 / 22.27; husk/husk30 2.66 / 1.94
- overhead, night: whole/dented 13.79 / 3.65; dented/smoking 5.63 / 2.4; smoking/burning 4.37 / 4.85; burning/blast 3.98 / 11.44; blast/husk 17.61 / 20.29; husk/husk30 3.01 / 2.33
- first, night: whole/dented 7.03 / 4.09; dented/smoking 1.84 / 4.33; smoking/burning 4.22 / 3.67; burning/blast 2.14 / 10.75; blast/husk 14.74 / 11.94; husk/husk30 2.76 / 2.26
- chase, day: whole/dented 29.12 / 1.72; dented/smoking 3.27 / 2.6; smoking/burning 3.92 / 2.16; burning/blast 3.46 / 17.99; blast/husk 41.47 / 27.91; husk/husk30 5.29 / 1.82
- overhead, day: whole/dented 16.94 / 1.03; dented/smoking 5.46 / 1.96; smoking/burning 1.39 / 1.9 **LOW**; burning/blast 2.68 / 13.5; blast/husk 37.47 / 14.99; husk/husk30 3.4 / 1.81
- first, day: whole/dented 28.94 / 3.17; dented/smoking 5.35 / 5.52; smoking/burning 2.28 / 1.48; burning/blast 1.34 / 7.91; blast/husk 47.46 / 16.81; husk/husk30 5.67 / 2.56


**Canyon Heat, after** (night drawn at 5040e0ab, day at ee6f3461 at the night's spot: by day the first spot was behind a lamp post and a cafe set from the chase camera; both before the last look commit ef858949, whose changes to the derived husk do not reach a class wreck, except the crumple's lean, 0.05 in these strips; rust_runner, car, the start vehicle, art veh_fb_rust_pickup; burnt body class wreck art veh_wreck_car_dirs; traffic off true)

| camera, light | blast (lum) vs burning, +diff | outline at 30 s: in / out, contrast (noise) | whole car's outline | not parked: luma, RGB (noise) | axis whole / husk, delta (silhouette share) | husk from blast (tiles) | bake: ms, frames, longest slice |
|---|---|---|---|---|---|---|---|
| chase, night | 197.3 vs 85.9, +111.4 | 60.3 / 29.6, 30.8 (0.7) | 16.6 | 29.5, 90.9 (0.4) | 43.6 / 18.1, 25.5 (72%) | 0 | 11.8, 2, 9.1 |
| overhead, night | 204.7 vs 97.8, +106.9 | 50.6 / 23.2, 27.4 (0.4) | 6.2 | 22.8, 71 (1) | 25.8 / 8.9, 16.9 (71%) | 0 | 13.7, 2, 10.9 |
| first, night | 208.8 vs 97.7, +111.1 | 73.3 / 33.6, 39.7 (0.2) | 26.8 | 41.1, 129.6 (0.4) | 2.8 / 2.8, 0 (64%) | 0 | 17.4, 2, 14.2 |
| chase, day | 205.3 vs 132.1, +73.2 | 42.9 / 91.5, 48.6 (0) | 56.7 | 57.3, 162.7 (0.3) | 43.8 / 20.3, 23.5 (73%) | 0 | 0.0, 0, 0.0 (copy 0.0, scan 0.0, plan 0.0, band 0.0) |
| overhead, day | 188.4 vs 130.0, +58.4 | 57.2 / 37.9, 19.3 (0.5) | 39.5 | 43.1, 124.7 (1.1) | 26.1 / 9.4, 16.8 (67%) | 0 | 0.0, 0, 0.0 (copy 0.0, scan 0.0, plan 0.0, band 0.0) |
| first, day | 203.8 vs 129.1, +74.7 | 48.3 / 92.7, 44.4 (0.3) | 58.5 | 45.5, 134.9 (0.3) | 2.7 / 3.4, 0.7 (67%) | 0 | 0.0, 0, 0.0 (copy 0.0, scan 0.0, plan 0.0, band 0.0) |

Sequence (each adjacent pair: body difference / noise, above-the-car difference / noise; a pair passes when either is over 2):

- chase, night: whole/dented 14.29 / 5.42; dented/smoking 10.44 / 3.89; smoking/burning 6.38 / 1.58; burning/blast 7.99 / 8.83; blast/husk 41.09 / 14.21; husk/husk30 10.45 / 2.49
- overhead, night: whole/dented 8.4 / 6.2; dented/smoking 6.11 / 6.37; smoking/burning 6.78 / 2.54; burning/blast 7.19 / 6.81; blast/husk 22.6 / 7.17; husk/husk30 7.24 / 2.16
- first, night: whole/dented 90.77 / 6.43; dented/smoking 41.04 / 3.92; smoking/burning 21.83 / 2.88; burning/blast 24.77 / 11.29; blast/husk 43.32 / 18.8; husk/husk30 8.36 / 2.55
- chase, day: whole/dented 22.1 / 2.97; dented/smoking 8.06 / 13.09; smoking/burning 4.78 / 1.36; burning/blast 5.43 / 7.36; blast/husk 20.84 / 5.62; husk/husk30 4.43 / 2.97
- overhead, day: whole/dented 12.55 / 4.47; dented/smoking 7.57 / 7.92; smoking/burning 3.9 / 0.96; burning/blast 5.67 / 3.03; blast/husk 20.21 / 5.28; husk/husk30 2.01 / 1.97
- first, day: whole/dented 141.38 / 6.48; dented/smoking 12.9 / 12.73; smoking/burning 15.16 / 1.37; burning/blast 20.93 / 4.23; blast/husk 99.81 / 4.04; husk/husk30 9.55 / 2.5


## Looked at: would a player who did not see the explosion know this is a burnt-out car?

My reading of each strip's last frame (the husk 30 s after the blast), as a picture, not rounded up:

**Heat Run (`street_sedan`, derived husk)**

- **overhead, night**: just. A small car-shaped body with a pale ash outline on a large black burn star; at this
  size (about 40 px) the outline is what says "car" and the scorch says "burnt"; the inside of the body (dark metal
  with rust) is too small to read.
- **chase, night**: yes, though with a caveat. A dark, rust-streaked car body with a pale ash outline, sitting low on
  a black scorch, a thin wisp over it; nobody would take it for the blue car parked. The pale outline looks drawn
  on (like a sticker's edge) rather than lit, and the window holes no longer stand out from the shell at night.
- **first person, night**: yes, the same as chase seen nearer down the street: dark burnt body, rust low on it, pale
  edge, black scorch round it.
- **chase, day**: yes. A dark, rust-brown burnt body sitting low on a black scorch star, the window band darker still; it is plainly not the blue car, though the window holes do not stand out as much as in the first version of this look.
- **overhead, day**: yes. A small rust-and-dark shell in the middle of a large black scorch star.
- **first person, day**: yes, small: a dark rust-brown burnt body low on a scorch at the end of the street.
- **2D, day and night** (extra, the fallback renderer, seen from above): yes. A dark shell with rust, a grey bonnet and dark window holes on a scorch star. The 2D night spot is lit by a street lamp (the 2D harness has no dark-spot search), and its husk at 1.5 s and at 30 s look nearly the same (the sequence check calls that pair LOW at night).

**Canyon Heat (`rust_runner`, class wreck art `veh_wreck_car_dirs`)**

- **overhead, night**: just. A dim pale outline of a small wreck on a dark burn mark; without the outline the dark
  brown wreck would be lost on the dark street at this size.
- **chase, night**: yes. The library's burnt-out sedan (crushed roof, empty windows, rust) with a pale rim and one
  small ember, on a scorch.
- **first person, night**: yes. A pale-rimmed burnt wreck on the road with a wisp of smoke.
- **chase, day**: yes. A dark rusted wreck sitting on a black scorch in the square.
- **overhead, day**: yes. A small brown burnt wreck in the middle of a large black scorch star.
- **first person, day**: yes, small: a dark burnt wreck low on a scorch at the far side of the square.

**What Canyon Heat shows that Heat Run does not**

- **The wreck is a different car.** The start vehicle's art is a rusty pickup (`veh_fb_rust_pickup`, "faded orange
  sedan" in the spec); the class wreck art is a sedan. When it blows up, a pickup turns into a burnt sedan. It reads
  as a burnt-out car, but not as *that* car, and the long-axis check fails in chase (25.5 degrees at night, 23.5 by
  day; first person 0.0 and 0.7, overhead 16.9 and 16.8 pass): the heading is kept (the same directional frame), the
  body is not.
- **The painted explosion (`fx:explosion`) has a dark star in its middle**: the blast frame shows a black
  starburst blot in the centre of the white flash, in every camera, which reads like a hole in the picture.
- **The burning frame hides the car**: the burning body is the class wreck art drawn at half light under the
  painted flames; at night it is a fire on the ground with no car in it.
- **The 1.5 s frame shows two burnt pieces**: the painted debris (`fx:debris_metal`) includes a large dark piece and
  a wheel that lie beside the husk and read as a second wreck for a moment.
- The camera is never inside the wreck: in these strips the player is on foot; the first person camera in a burning
  vehicle is the other worker's (rig and mount view).

## Contact sheet

`husk_before_after.webp` (Heat Run, `street_sedan`): rows overhead night, chase night, first person night,
overhead day; columns the whole car, the husk 30 s after the blast before this wave, and after. The crops are 3x,
round where the sim has the husk, from the same spot and camera in both runs.

What it shows: at night the old husk is a dim dark car on a dark street (it would pass for a parked car); the new
one is a dark, rust-streaked body with a pale ash outline on the black scorch: it stands out as an object and as
burnt, though the outline is the strongest cue and looks drawn on. By day the old husk is a dark lump in the
scorch; the new one is a rust-and-dark shell with dark window holes.

## Bake time

Heat Run's sedan sheet (1760 by 270), measured in the browser runs (software WebGL, other workers' browsers
running on the same machine, so single numbers vary by a few ms):

| | before this wave | after |
|---|---|---|
| the whole sheet at once (state flow `syncMs`; what the frame a car first burnt paid before review 5 f8) | 25.5 ms | 24.6 ms |
| the bake as the renderer does it, state flow (work time, frames) | 18.8 ms over 6 frames | 80.4 ms over 18 frames |
| its longest slice on one frame, state flow (budget 3 ms) | 3.6 ms | 10.9 ms |
| the same in the six strips per light and camera: work time; frames; longest slice | 19.0 to 22.6 ms; 6 to 8; 3.3 to 4.5 ms | 66.8 to 99.3 ms; 18 to 25; 6.8 to 11.7 ms |
| longest slice by kind, strips after (copy; small copy; plan; one band) | | 1.1 to 1.5; 1.0 to 1.4; 5.4 to 10.1; 6.3 to 8.8 ms |

The burnt-out pass costs no more than the old char done at once (24.6 against 25.5 ms), but sliced it is worse:
the plan's slice (reading the 512-pixel copy once, cold) and the first row band (the pass's first run, before
the JS engine has compiled it, which then makes every later band small) each take 5 to 10 ms, so one frame pays
up to about 11 ms where it paid under 4. The state flow's "bake off the hot frame" step still passes (the longest
slice is under the whole bake at once), but the 3 ms budget is not met. Not fixed in this wave.

## State flow

`scripts/heavy.sh --browser node packages/runtime/scripts/state-flow.mjs --fire-art`, at `ef858949`: **PASS, 0
failed** (334 s); every line in `evidence/state-flow.txt`, numbers in `evidence/state-flow.json`. The heading
steps: chase h1 delta 12.65, chase h2 18.40, overhead h1 7.46, first h1 16.66 (tolerance 20); before this wave
(chase only, `evidence/state-flow-chase-before.txt`) chase h1 9.27 and h2 18.30. The first version of this look
failed chase h2 (29.6): black tyres and sills lost the lower body on the black scorch and the belly sink with the
card's lean tilted the front view. Its fix is in the look (bare dark wheels, lighter sills, holes not black, a 3%
belly, half the lean). The flow's own harness (`dev/wreck.ts`) now also leaves the husk's debris out of its
with-and-without-the-vehicle pair, as the strip harness does (the pieces are not the body); that did not change
any number in the run that tried it.

## Files

- `strip_<game>_<camera>_<light>.webp`: the strips (game `heatrun` or `redline`; camera `overhead`, `chase`,
  `first`, `2d`; light `day` or `night`); `_before` the renderer before this wave (Heat Run only).
- `husk_before_after.webp`: the contact sheet.
- `<game>-after.json`, `heatrun-before.json`, `heatrun-2d.json`: every number of every run.
- `crops/`: the 3x crops of the whole car and the husk at 30 s that the sheet is made from.
- `evidence/lampold-overhead.*`: the old lamp spot's run that shows why the husk moved.

## Weak or not done

- **The night look leans on the rim.** At night the derived husk's body is dark metal with rust; what makes it read
  is the pale ash outline, which looks drawn on rather than lit. Brighter ash and black window holes read better
  at night (an earlier pass of this wave) but cost the state flow's heading check by day; this is the trade I made.
  Overhead at night, in both games, it is "just" readable, not obvious.
- **Bake slices over budget** (see "Bake time"): up to about 11 ms on one frame against 3 ms.
- **Canyon Heat's class wreck is a different body** (a sedan wreck for a pickup): the long-axis check fails in chase
  by day and by night; that is the library's art, not the renderer. Its strips were drawn before the last look
  commit (lean 0.05 then, 0.025 now); nothing else on its path changed.
- **Checks that fail in the final runs** (the script exits 1 for each game): Heat Run overhead by day, sequence
  smoking/burning (1.44 and 1.90 times the noise: the procedural fire, as Heat Run is published, flickers between
  the two captures); Heat Run 2D at night, sequence husk 1.5 s / husk 30 s (1.57 and 1.67: in 2D the husk barely
  changes after its fresh fire); Canyon Heat chase night and day, axis (25.5, 23.5).
- **The pixel bounds do not tell the old husk from the new everywhere** (see "Checks and bounds"); the pictures and
  the size of the numbers do.
- **Traffic is off in the harness**: a real street has passing cars, which can hide the husk or shove it (they did,
  twice, in this wave's runs). In play the sim still moves a husk that is rammed.
- **2D night is lamp-lit** (no dark-spot search in the 2D harness), and 2D has no rim or debris.
- **Under a street lamp** (the old `lamp` light) was not re-run in this wave: the strips are day and night away from
  lamps, as asked. The rim is designed to be off under a lamp (tested in `wreck.test.ts`), not shown.
- Heat Run's bundle has no painted fire or smoke, so its strips show the procedural ones (as published); Canyon
  Heat's show its painted ones.

## What I ran and what I reasoned

Ran: every strip and number here (the commands above, one browser at a time through the gate), the old lamp spot
(`--lamp-old`), the state flow at `ef858949` and a chase-only state flow on the old renderer, the runtime typecheck
and the whole runtime test suite (102 files, 1952 tests). Reasoned, not measured: that the night rim is off under a
lamp in play (from the unit test of `groundLight` and `rimStrength`, not from a picture); the cause of the slow
plan and first band (JIT warm-up, inferred from the whole-sheet time).
