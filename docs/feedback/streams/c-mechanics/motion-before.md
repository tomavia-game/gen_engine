# Motion before (branch claude/dazzling-turing-xmvez6-mechanics at 3e0b725)

Measured with `packages/runtime/scripts/motion-check.mjs` in virtual time (exact 60 Hz frames unless stated). Heading jumps count frames where the vehicle's apparent heading on screen steps by more than 10 degrees (a directional view change or a snap). Camera yaw lag is measured against the sim heading during a 3 s full-lock turn at speed; city walls interrupt the turn (crashes column), so the max includes the car sliding along a wall.

### heat_run (seed 2100714861, street_sedan, before)

| View | Heading jumps/s turn | ... slalom | Largest heading step (deg) | Position jitter RMS (tiles/frame², rel.) | Camera jitter (rel.) | Dup/skip frames, jitter (rel.) 60 Hz | 144 Hz | 50 Hz | Cam yaw lag mean/max (deg) | Overshoot (deg) | Cam yaw d2 RMS (deg) | Delay W sim/drawn/cam (frames) | Delay A sim/drawn/cam | Crashes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| chase | 1.16 | 2.51 | 45 | 6.2e-15 (0) | 0 | 0/0 of 59, jitter 0 | 0/0 of 143, jitter 0 | 10/10 of 49, jitter 0.84 | 98.57 / 130.09 | 0 | 0.28 | 0/0/0 | 0/0/2 | 3 (turn, slalom) |
| first | not drawn | not drawn | - | 6.2e-15 (0) | 0 | 0/0 of 59, jitter 0 | 0/0 of 143, jitter 0 | 10/10 of 49, jitter 0.84 | 98.57 / 130.09 | 0 | 0.28 | 0/0/0 | 0/0/2 | 3 (turn, slalom) |
| overhead | 1.55 | 2.51 | 45 | 6.2e-15 (0) | 0 | 0/0 of 59, jitter 0 | 0/0 of 143, jitter 0 | 10/10 of 49, jitter 0.84 | 73.14 / 141.65 | 0 | 0.47 | 0/0/0 | 0/0/2 | 5 (turn, slalom, brake) |
| 2d | 0 | 0.33 | 10.46 | 6.3e-15 (0) | 0 | 0/0 of 59, jitter 0 | 0/0 of 143, jitter 0 | 10/10 of 49, jitter 0.85 | - | - | - | 0/0/6 | 0/0/- | 7 (turn, settle, slalom) |

### open_saltmarrow (seed 7307, hatchback, before)

| View | Heading jumps/s turn | ... slalom | Largest heading step (deg) | Position jitter RMS (tiles/frame², rel.) | Camera jitter (rel.) | Dup/skip frames, jitter (rel.) 60 Hz | 144 Hz | 50 Hz | Cam yaw lag mean/max (deg) | Overshoot (deg) | Cam yaw d2 RMS (deg) | Delay W sim/drawn/cam (frames) | Delay A sim/drawn/cam | Crashes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| chase | 1.83 | 1.95 | 45 | 0.0e+0 (0) | 0 | 0/0 of 59, jitter 0 | 0/0 of 143, jitter 0 | 10/10 of 49, jitter 0.84 | 59.35 / 141.22 | 0 | 0.28 | 0/0/0 | 0/0/2 | 4 (turn, slalom, brake) |
| first | not drawn | not drawn | - | 0.0e+0 (0) | 0 | 0/0 of 59, jitter 0 | 0/0 of 143, jitter 0 | 10/10 of 49, jitter 0.84 | 59.35 / 141.22 | 0 | 0.28 | 0/0/0 | 0/0/2 | 4 (turn, slalom) |
| overhead | 2.29 | 2.14 | 45 | 0.0e+0 (0) | 0 | 0/0 of 59, jitter 0 | 0/0 of 143, jitter 0 | 10/10 of 49, jitter 0.84 | 59.34 / 147.05 | 13.68 | 0.42 | 0/0/0 | 0/0/2 | 4 (turn, slalom) |
| 2d | 2.29 | 0.28 | 23.05 | 0.0e+0 (0) | 0 | 0/0 of 59, jitter 0 | 0/0 of 143, jitter 0 | 10/10 of 49, jitter 0.84 | - | - | - | 0/0/6 | 0/0/- | 6 (turn, settle, slalom, brake) |
