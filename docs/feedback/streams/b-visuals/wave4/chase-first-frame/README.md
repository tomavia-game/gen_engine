# The chase camera's first frame (#252)

**Fault.** In redline-canyon ("Canyon Heat", chase camera, round C) the first frame showed only the
crown of Remy's head at the bottom edge, and the door of Dee's Garage the guide names was not in view.

**Cause.** `packages/runtime/src/render3d/open/rig.ts`, the chase camera's start:

- `CameraRig.snap` (old lines 261-266) turned the heading the overhead camera picked (`bestYaw`,
  which faces the door the player stands at) round by half a turn, "to look at the street ahead". At a
  door that puts the chase camera's boom into the building behind the player; the boom collision
  (`boom`, `placeRig`) then pulls the camera in to 0.91 tiles over the right shoulder (the floor is 12%
  of the boom), looking past the hero, who drops below the bottom edge. Or the camera ends inside the
  wall: the before picture at Dee's Garage is a full screen of brick.
- `CameraRig.setMode` kept whatever heading the camera had when the player (or a saved choice arriving
  after the first frame) switched from overhead to chase, with the same pressed-in boom at a wall.
- A respawn or teleport in the same area was followed frame by frame: an earlier pulled-in boom eased
  out over half a second, and a blend running at the time flew across the map.

The settled framing itself was right; it was never reached at those moments.

**Fix** (`rig.ts`, pure functions with unit tests in `rig.test.ts`):

- `settledChase(pose, blocked)`: the chase pose with the boom collision applied at once (`boomed`).
- `startYaw(candidates, boomAt)` and `nearYaws(yaw)`: after a snap the chase camera takes the heading
  nearest to the one it wants (the overhead pick, facing the door; or the heading carried from the last
  area) whose boom is free (at least `FREE_BOOM` = 90% of its length), else the longest boom.
- `snapRule(prev, next, dt, speed)`: `snap` on the first frame, an area change, or a jump farther than
  `JUMP_TILES` (4) plus twice what the speed covers in the frame (a respawn, a teleport); `blend` on a
  camera switch or getting in or out of a vehicle (the existing 0.45 s blend toward the settled pose,
  and a switch to chase first turns to the nearest free heading); `follow` otherwise. A snap starts at
  the settled pose: no blend, no boom easing out, the rest tilt.
- First person keeps its start (the street ahead, the eye over the player); overhead is unchanged.
- `chasesettle=0` in the harness restores the old start, for the before pictures.

**Settled framing.** On foot with the boom free, at the rest tilt (-0.2 rad), the hero's feet sit at
80% of the view height from the top and the top of the head at 63%, a little left of the middle (46%
across; the camera is over the right shoulder). The vertical field of view is fixed, so this is the
same on 844x390 and 16:9. That is lower than the 60-70% the task suggested; it is #29's framing (the
hero a small figure low in the frame, the street ahead readable), kept, and it is above the HUD's bottom
band (taken as the bottom 12% of the view: the place and route chips and the hint line, 2.9 HUD em at
12 px on a 390 px tall phone is 9%).

**Check.** `scripts/heavy.sh --browser node packages/runtime/scripts/chase-first-frame.mjs` on
redline-canyon's stored bundle (seed 554479978, the start anchor at 177.5,199.5 next to Dee's Garage;
library art from the repo, the game's own generated art not fetched). It snaps the renderer as the first
frame does and projects the hero's feet and head (1.2 tiles) through the renderer's camera on frames 1,
2 and 30; the pictures mark the 12% band (red) and the two points (yellow). Result (`check.json`):

| case | before (`chasesettle=0`) | after |
|---|---|---|
| start, chase snap, 844x390 and 1280x720, frame 1 | feet 0.80, head 0.63, boom 6.1 (pass) | feet 0.80, head 0.63, boom 6.1 (pass), frame 30 identical |
| start, overhead first, then the switch to chase, frame 30 | feet 2.20, head 1.42: under the bottom edge, boom 0.91 (FAIL) | feet 0.80, head 0.63, boom 6.1 (pass) |
| the 12 place doors nearest the start, each as a start, frame 1 | 8 of 12 fail (feet 2.20, head 1.42, boom 0.91; one 1.73/1.12) | 12 of 12 pass, frame 1 equals frame 30 |
| overhead, frame 1 | | feet 0.54, head 0.49 (pass, unchanged) |
| first person, frame 1 | | the eye over the player (pass, unchanged) |

The harness does not reproduce the live frame at the start anchor itself: there the old flip happens to
land on a free heading (boom 6.1). It does reproduce it whenever the first chase frame comes from a
switch (as when the first frames are drawn before the camera choice arrives) and at 8 of the 12 doors,
Dee's Garage's own door included. The after start at the anchor now faces the garage (yaw 2.36, the
door and its sign in view) instead of the street away from it (yaw 4.71).

**What the pictures show** (640 px wide webp):

- `before_frame1_*`: Remy whole on the sidewalk, looking down the street along the garage's wall, the
  "Garage Loft" sign large near the camera at the top left (the camera stands close by the door).
  `after_frame1_*`: Remy whole on the sidewalk beside the Rust Runner, seen from further out, the garage
  front with its sign over the door in view and the street to the left. `*_frame30_*` are the same
  views 29 frames later (identical numbers).
- `before_switch_frame30_844x390`: the right half of the screen is a brick wall a metre away, the left
  half the street and the Rust Runner; Remy is not in the picture. `after_switch_frame30_*`: Remy whole,
  as in the after start.
- `before_door_dees_garage_frame1_1280x720`: the whole screen is blurred brick: the camera is pressed
  into the wall. `after_door_dees_garage_frame1_1280x720`: the camera faces the garage door and its sign
  from the street; the parked Rust Runner stands where Remy is and hides most of him (the yellow marks
  are his projected head and feet), so this picture shows the camera's place, not the hero.
- `after_overhead_frame1_1280x720`, `after_first_frame1_1280x720`: the overhead and first-person starts.

Not covered: the live page's exact sequence (title, intro, a 2D renderer swapped for 3D) was not
replayed; the HUD is not in the harness, so "above the HUD" is the 12% band, not the HUD's real boxes.
A camera pressed against a wall in ordinary play (the player backs into a corner) still pulls in as
before: only snaps and switches choose a free heading.
