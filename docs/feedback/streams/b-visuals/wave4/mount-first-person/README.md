# First person on a mount (#239)

**Fault.** In first person every vehicle was driven with a car's steering wheel and dashboard: a horse
in dry-gulch ("Dust and Iron", first person, round C) showed two hands on a black wheel and nothing of
the horse. Cause: `packages/runtime/src/render3d/viewmodel.ts`, `heldKind`: `if (state.open?.vehicle)
return "wheel"` for every vehicle kind, and the ridden vehicle itself is hidden in first person.

**Fix.** `seatView(kind)` (pure, `viewmodel.ts`) decides what first person shows for each vehicle kind
in the vocabulary (`VEHICLE_KINDS`):

| kind | first person shows |
|---|---|
| car, fast_car, heavy | the steering wheel and dashboard, as before |
| bike, hover | handlebars (a bar with two grips), no dashboard |
| mount | both fists low and apart holding the reins, and the animal's ears, head and mane from behind |
| boat, cart, any unknown kind | nothing: no hands, no vehicle part (a bow or a cart's shafts would be more than this view needs; nothing is better than a wrong wheel) |

The mount's neck is cut from its own directional art: the rear-facing frame (`frames.dir[4]`, the
"away" view), its top 40% (`NECK_CROP`: ears, head and mane above the saddle), drawn as a card low in
the view with its bottom off screen (`Renderer3D.mountArt` gives the frame; the card is lit like the
hands). It nods and bobs with the gait, faster and deeper with the mount's speed, and leans a little
into a turn. A mount without directional art shows the reins only. `seatview=0` in the harness shows
the wheel in every vehicle, the old path, for the before shot.

Not changed: the HUD's vehicle card under the view still shows a speedometer and "Condition" on a
horse (the words are #90's).

**Check.** Unit tests (`viewmodel.test.ts`): every kind in `VEHICLE_KINDS` has a decided view and only
cars, fast cars and heavies get a wheel (fails on the old code: a mount was "wheel"); on a mount the
neck card comes from the rear frame, stands low (its top below the middle of the view) and bobs when the
mount moves; getting into a car swaps it for the wheel and removes it; a mount without art shows reins
and no wheel; a boat shows no hands.

`scripts/heavy.sh --browser node packages/runtime/scripts/seat-shots.mjs` (dry-gulch's stored bundle and
redline-canyon's, library art from the repo, the games' own generated art not fetched; 960 x 540, first
person, mounted with the harness's `veh=`). Result (`check.json`, all PASS):

- `before_horse_dry_gulch.webp` (Dusty Mare, `seatview=0`): held "wheel": two hands on a black wheel
  over a black dashboard, as the issue's picture.
- `after_horse_dry_gulch.webp` (Dusty Mare, its art is the library's pack mule): the mule's two long
  ears, its head and brown mane from behind at the bottom of the view, the fists at the lower corners;
  the neck card's top sits at 59% of the view height from the top, so the street ahead is clear.
- `after_horse2_dry_gulch.webp` (Ranch Horse, a dark war horse): the same view with a black-maned head.
- `after_car_redline_canyon.webp` (Rust Runner, a car): the wheel and dashboard, unchanged.

What the pictures also show: another mule stands in the street ahead in the dry-gulch shots (a game
vehicle near the start, not the ridden one). The reins are thin one-pixel lines and hard to see at this
size; the hands, the ears and the mane carry the read.
