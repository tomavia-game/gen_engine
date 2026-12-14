# Side-view boss room: the floor on the bottom edge (regional, 2D)

**Fault (#126, camera half).** `Camera.clamp` (`packages/runtime/src/render2d/camera.ts`) keeps the view
inside the sim's camera bounds. During a boss fight those are the boss's arena, the room rect, and a
side-view room's rect ends at the floor line (`worldgen/src/side/chunks.ts`: `y: gy - 14, h: 14`). A room
of 14 tiles is about as tall as the view (14.6 tiles at 16:9, 13.2 on a phone held sideways): at 16:9 it
is centred, floor 0.31 tiles above the bottom edge; on the phone it is taller than the view, so the clamp
holds the view's bottom on the bounds' bottom: floor exactly on the edge, feet and ground telegraphs cut.
No bottom HUD band was accounted for anywhere.

**Fix.** In side view, for a room no taller than 1.25 views (`SHORT_ROOM`), the clamp lets the view reach
`FLOOR_MARGIN` (0.12) of its height, plus `Camera.hudBottom` CSS pixels (a bottom HUD band, 0 by default),
below the bounds. What shows there is the area's own ground under the floor; the view never reaches past
the area's bottom (`Camera.limit`, set by `Renderer2D`). The follow still lifts the view when the player
climbs to the ceiling. Unchanged: top view, the x axis, the whole area (bounds that end at the area's
bottom) and rooms taller than 1.25 views. No sim or worldgen change.

**Unit tests** (`src/render2d/camera.test.ts`, 25): rooms 0.8, 1, 1.1 and 1.24 views tall at four screen
sizes keep the floor at least the margin above the edge (and the old clamp did not), a HUD band adds its
height, the area's bottom is never passed, a grounded player settles with the floor clear (through
`update`), and top view, whole areas and tall rooms match the old clamp exactly. Against the old
`camera.ts`, 21 fail and the 4 no-change tests pass.

**Shots** (`scripts/heavy.sh --browser node packages/runtime/scripts/bossroom-shots.mjs`): the regional
harness, real sim and renderer, the fight started and the player standing still two seconds; the floor line
under the player (top of the first solid tile below its feet) projected with `worldToScreen`. `before_*`
use `floorfix=0` (the old clamp).

| Room, screen | before | after (need) |
|---|---|---|
| Brass Owl (Tick Tock Climb, the #126 game), 1280 x 720 | 15 px (0.31 tiles) | 86 px (86) PASS |
| Brass Owl, 844 x 390 | 0 px | 47 px (47) PASS |
| Rime Warden (side_emberwake fixture), 1280 x 720 | 114 px | 185 px PASS |
| Rime Warden, 844 x 390 | 59 px | 106 px PASS |

What the pictures show: `before_clockwork_phone` has the floor on the bottom edge with the player's feet
cut; `after_clockwork_phone` and `after_clockwork_desktop` show the floor with about 1.6 tiles of stone
under it. The side_emberwake fixture did not have the fault (its arena's bounds end two tiles below its
floor; the player there stands on a pillar, which is the floor line measured); the fix moves its view down
about 1.4 tiles, which still frames the fight (`after_emberwake_desktop`). The Tick Tock Climb bundle is
stream D's copy of the study game (`scripts/fixtures/study/clockwork-mouse.bundle.json`, the same file and
path as on D's branch); the harness now builds the world of a bundle that has none.

Not done: nothing sets `hudBottom` yet (the touch buttons on a phone sit over the bottom strip; see the
note for stream D).
