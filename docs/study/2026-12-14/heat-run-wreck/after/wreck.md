# Wreck scenario

Page https://gen-engine-ten.vercel.app/g/arhg8c3druvcv2ef; 2026-12-14T20:05:24.294Z.

Each target's intact shot was taken first; then it was set to 0.35 of its health (directly on the entity, logged as an injection), and the hits that took it from there were rams by play.

Blast frames: the player's own frame loop was held and the script stepped the sim one tick and drew the renderer one tick (1/60 s) at a time, so each frame is at an exact sim time after the explosion event (under software rendering one frame of the normal loop spans up to 250 sim ms). The loop was released after the last blast frame.

State shots are framed from 4 to 8 tiles, the view facing the target (in the car: reversed straight back from the ram; on foot: turned to face it).

## overhead

Target rust_scooter (bike) #3, rammed with rust_scooter (bike): 4 ram(s) from 0.35 of its health. Blast: noticed 1017 sim ms after the explosion in the normal loop.

| State | Seen | Sim s | Full frame | Close-up (2x) | Reads at default zoom (yes/no) | Note |
|---|---|---|---|---|---|---|
| intact | seen | 13.17 | [wreck-overhead-01-intact.png](wreck-overhead-01-intact.webp) | [wreck-overhead-01-intact-closeup.png](wreck-overhead-01-intact-closeup.webp) |  |  |
| dented | seen | 34.58 | [wreck-overhead-02-dented.png](wreck-overhead-02-dented.webp) | [wreck-overhead-02-dented-closeup.png](wreck-overhead-02-dented-closeup.webp) |  |  |
| smoking | seen | 46.83 | [wreck-overhead-03-smoking.png](wreck-overhead-03-smoking.webp) | [wreck-overhead-03-smoking-closeup.png](wreck-overhead-03-smoking-closeup.webp) |  |  |
| burning | seen | 61.33 | [wreck-overhead-04-burning.png](wreck-overhead-04-burning.webp) | [wreck-overhead-04-burning-closeup.png](wreck-overhead-04-burning-closeup.webp) |  |  |
| blast<100ms | not seen |  |  |  |  |  |
| blast~300ms | not seen |  |  |  |  |  |
| husk | seen | 64.167 | [wreck-overhead-05-husk.png](wreck-overhead-05-husk.webp) | [wreck-overhead-05-husk-closeup.png](wreck-overhead-05-husk-closeup.webp) |  | heading 0.652 |
| husk-side-1 | seen | 66.833 | [wreck-overhead-06-husk-side-1.png](wreck-overhead-06-husk-side-1.webp) | [wreck-overhead-06-husk-side-1-closeup.png](wreck-overhead-06-husk-side-1-closeup.webp) |  | heading 0.652 |
| husk-side-2 | seen | 69.417 | [wreck-overhead-07-husk-side-2.png](wreck-overhead-07-husk-side-2.webp) | [wreck-overhead-07-husk-side-2-closeup.png](wreck-overhead-07-husk-side-2-closeup.webp) |  | heading 0.652 |

No other vehicle stood within 4.5 tiles of the target before the blast.

## chase

Target street_sedan (car) #146, rammed with street_sedan (car): 6 ram(s) from 0.35 of its health. Blast: noticed 1583 sim ms after the explosion in the normal loop.

| State | Seen | Sim s | Full frame | Close-up (2x) | Reads at default zoom (yes/no) | Note |
|---|---|---|---|---|---|---|
| intact | seen | 85.33 | [wreck-chase-08-intact.png](wreck-chase-08-intact.webp) | [wreck-chase-08-intact-closeup.png](wreck-chase-08-intact-closeup.webp) |  |  |
| dented | not seen |  |  |  |  |  |
| smoking | seen | 95.17 | [wreck-chase-09-smoking.png](wreck-chase-09-smoking.webp) | [wreck-chase-09-smoking-closeup.png](wreck-chase-09-smoking-closeup.webp) |  |  |
| burning | not seen |  |  |  |  |  |
| blast<100ms | not seen |  |  |  |  |  |
| blast~300ms | not seen |  |  |  |  |  |
| husk | seen | 125.167 | [wreck-chase-11-husk.png](wreck-chase-11-husk.webp) | [wreck-chase-11-husk-closeup.png](wreck-chase-11-husk-closeup.webp) |  | heading -3.142 |
| husk-side-1 | seen | 129.25 | [wreck-chase-12-husk-side-1.png](wreck-chase-12-husk-side-1.webp) | [wreck-chase-12-husk-side-1-closeup.png](wreck-chase-12-husk-side-1-closeup.webp) |  | heading -3.142 |
| husk-side-2 | seen | 138 | [wreck-chase-13-husk-side-2.png](wreck-chase-13-husk-side-2.webp) | [wreck-chase-13-husk-side-2-closeup.png](wreck-chase-13-husk-side-2-closeup.webp) |  | heading -3.142 |

No other vehicle stood within 4.5 tiles of the target before the blast.

## Every shot

| Shot | Close-up | Camera | State | Sim s | ms after blast | View distance | Target hp / max | Flags | Position, heading | Note |
|---|---|---|---|---|---|---|---|---|---|---|
| [wreck-overhead-01-intact.png](wreck-overhead-01-intact.webp) | [close](wreck-overhead-01-intact-closeup.webp) | overhead | intact | 13.167 |  | 6.4 | 120 / 120 | 0 | 94.5,169.5 dir -1.571 | target rust_scooter (bike) #3, rammed with rust_scooter (bike) |
| [wreck-overhead-02-dented.png](wreck-overhead-02-dented.webp) | [close](wreck-overhead-02-dented-closeup.webp) | overhead | dented | 34.583 |  | 4.4 | 42 / 120 | 0 | 94.5,169.5 dir -1.571 | after ram 1 |
| [wreck-overhead-03-smoking.png](wreck-overhead-03-smoking.webp) | [close](wreck-overhead-03-smoking-closeup.webp) | overhead | smoking | 46.833 |  | 6.6 | 26 / 120 | 0 | 94.29,166.13 dir -0.852 | after ram 2 |
| [wreck-overhead-04-burning.png](wreck-overhead-04-burning.webp) | [close](wreck-overhead-04-burning-closeup.webp) | overhead | burning | 61.333 |  | 6.5 | 0 / 120 | 262144 | 95.66,168.27 dir 0.652 | after ram 4 |
| [wreck-overhead-05-husk.png](wreck-overhead-05-husk.webp) | [close](wreck-overhead-05-husk-closeup.webp) | overhead | husk | 64.167 |  | 6.5 | 0 / 120 | 8388608 | 95.66,168.27 dir 0.652 | wreck heading 0.652 rad |
| [wreck-overhead-06-husk-side-1.png](wreck-overhead-06-husk-side-1.webp) | [close](wreck-overhead-06-husk-side-1-closeup.webp) | overhead | husk-side-1 | 66.833 |  | 5.8 | 0 / 120 | 8388608 | 95.66,168.27 dir 0.652 | from 129 deg round it; wreck heading 0.652 rad |
| [wreck-overhead-07-husk-side-2.png](wreck-overhead-07-husk-side-2.webp) | [close](wreck-overhead-07-husk-side-2-closeup.webp) | overhead | husk-side-2 | 69.417 |  | 6.7 | 0 / 120 | 8388608 | 95.66,168.27 dir 0.652 | from -111 deg round it; wreck heading 0.652 rad |
| [wreck-chase-08-intact.png](wreck-chase-08-intact.webp) | [close](wreck-chase-08-intact-closeup.webp) | chase | intact | 85.333 |  | 4.2 | 300 / 300 | 0 | 36.5,171.5 dir 3.142 | target street_sedan (car) #146, rammed with street_sedan (car) |
| [wreck-chase-09-smoking.png](wreck-chase-09-smoking.webp) | [close](wreck-chase-09-smoking-closeup.webp) | chase | smoking | 95.167 |  | 5.2 | 85 / 300 | 0 | 33.19,170.96 dir -2.705 | after ram 1 |
| [wreck-chase-10-wreck.png](wreck-chase-10-wreck.webp) | [close](wreck-chase-10-wreck-closeup.webp) | chase | wreck | 122.417 |  | 4 | 0 / 300 | 8388608 | 9.85,170.72 dir -3.142 | after ram 6 |
| [wreck-chase-11-husk.png](wreck-chase-11-husk.webp) | [close](wreck-chase-11-husk-closeup.webp) | chase | husk | 125.167 |  | 4 | 0 / 300 | 8388608 | 9.85,170.72 dir -3.142 | wreck heading -3.142 rad |
| [wreck-chase-12-husk-side-1.png](wreck-chase-12-husk-side-1.webp) | [close](wreck-chase-12-husk-side-1-closeup.webp) | chase | husk-side-1 | 129.25 |  | 5.5 | 0 / 300 | 8388608 | 9.85,170.72 dir -3.142 | from 138 deg round it; wreck heading -3.142 rad |
| [wreck-chase-13-husk-side-2.png](wreck-chase-13-husk-side-2.webp) | [close](wreck-chase-13-husk-side-2-closeup.webp) | chase | husk-side-2 | 138 |  | 6.6 | 0 / 300 | 8388608 | 9.85,170.72 dir -3.142 | from -102 deg round it; wreck heading -3.142 rad |
