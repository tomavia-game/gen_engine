# Motion after (branch c-motion)

Same script, same drive (packages/runtime/scripts/motion-check.mjs, virtual time). Each cell is before -> after. Heading jumps: frames per second where the vehicle's apparent heading on screen steps by more than 10 degrees (a directional view change, or in 2D the sim turning the car that fast, as a wall deflection does; crash frames excluded). Camera lag: camera heading against the vehicle's sim heading during the 3 s full-lock turn (the max includes the car being swung by walls it slides along). Judder: frames showing nearly the same position as the frame before / jumping ahead, of all frames, cruising straight at a 50 Hz display (60 and 144 Hz were 0/0 before and after). Input delay: frames from the keydown to the first sim step that sees it / to the drawn vehicle moving / to the camera responding (the 2D camera has a dead zone by design).

## heat_run (street_sedan, seed 2100714861)

| View | Heading jumps/s turn | Heading jumps/s slalom | Largest apparent heading step (deg) | 50 Hz dup/skip, jitter (rel.) | Camera yaw lag mean / max (deg) | Overshoot (deg) | Camera yaw 2nd diff RMS (deg/frame²) | Delay W (sim/drawn/cam) | Delay A (sim/drawn/cam) |
|---|---|---|---|---|---|---|---|---|---|
| chase | 1.16 -> 0.77 | 2.51 -> 0 | 45 -> 45 | 10/10 of 49, 0.84 -> 0/0 of 49, 0 | 98.57 / 130.09 -> 12.61 / 50.16 | 0 -> 0 | 0.28 -> 0.35 | 0/0/0 -> 0/0/0 | 0/0/2 -> 0/0/1 |
| first | not drawn -> not drawn | not drawn -> not drawn | - -> - | 10/10 of 49, 0.84 -> 0/0 of 49, 0 | 98.57 / 130.09 -> 5.37 / 41.92 | 0 -> 0 | 0.28 -> 0.36 | 0/0/0 -> 0/0/0 | 0/0/2 -> 0/0/0 |
| overhead | 1.55 -> 1.16 | 2.51 -> 0 | 45 -> 45 | 10/10 of 49, 0.84 -> 0/0 of 49, 0 | 73.14 / 141.65 -> 31.86 / 89.05 | 0 -> 0 | 0.47 -> 0.19 | 0/0/0 -> 0/0/0 | 0/0/2 -> 0/0/2 |
| 2d | 0 -> 0 | 0.33 -> 0 | 10.46 -> 9 | 10/10 of 49, 0.85 -> 0/0 of 49, 0 | - -> - | - -> - | - -> - | 0/0/6 -> 0/0/6 | 0/0/- -> 0/0/- |

Crashes during the drive (city walls and traffic; a full-lock turn and a slalom do not fit a street): before 3/3/5/7, after 3/3/4/7 (chase/first/overhead/2d).

## open_saltmarrow (hatchback, seed 7307)

| View | Heading jumps/s turn | Heading jumps/s slalom | Largest apparent heading step (deg) | 50 Hz dup/skip, jitter (rel.) | Camera yaw lag mean / max (deg) | Overshoot (deg) | Camera yaw 2nd diff RMS (deg/frame²) | Delay W (sim/drawn/cam) | Delay A (sim/drawn/cam) |
|---|---|---|---|---|---|---|---|---|---|
| chase | 1.83 -> 1.83 | 1.95 -> 0.56 | 45 -> 45 | 10/10 of 49, 0.84 -> 0/0 of 49, 0 | 59.35 / 141.22 -> 13.27 / 50.38 | 0 -> 0 | 0.28 -> 0.42 | 0/0/0 -> 0/0/0 | 0/0/2 -> 0/0/1 |
| first | not drawn -> not drawn | not drawn -> not drawn | - -> - | 10/10 of 49, 0.84 -> 0/0 of 49, 0 | 59.35 / 141.22 -> 6.31 / 42.14 | 0 -> 0 | 0.28 -> 0.52 | 0/0/0 -> 0/0/0 | 0/0/2 -> 0/0/0 |
| overhead | 2.29 -> 1.97 | 2.14 -> 1.4 | 45 -> 45 | 10/10 of 49, 0.84 -> 0/3 of 49, 0.32 | 59.34 / 147.05 -> 36.42 / 107.65 | 0 -> 0 | 0.42 -> 0.21 | 0/0/0 -> 0/0/0 | 0/0/2 -> 0/0/2 |
| 2d | 2.29 -> 0 | 0.28 -> 0 | 23.05 -> 9 | 10/10 of 49, 0.84 -> 0/0 of 49, 0 | - -> - | - -> - | - -> - | 0/0/6 -> 0/0/0 | 0/0/- -> 0/0/- |

Crashes during the drive (city walls and traffic; a full-lock turn and a slalom do not fit a street): before 4/4/4/6, after 3/3/4/4 (chase/first/overhead/2d).

## Captures for blind judging

`motion-<camera>-A.webp` and `-B.webp` (chase, first, overhead, 2d): 12 consecutive frames of Heat Run's slalom, before and after; `motion-key.json` says which is which.
