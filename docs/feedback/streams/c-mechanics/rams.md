# What a ram does (the mechanics half of "a car being blown up")

Measured headless on Heat Run's own bundle (`arhg8c3druvcv2ef`, its spec, world and seed) with `packages/verify/scripts/rams.ts`, on this branch's simulation (the one live since Milestone 1 for everything in this file). The Street Sedan (top speed 16 tiles a second, 300 hit points) is driven at top speed into a parked vehicle, stick held straight, again and again. Before this round the rammer took no damage at all from hitting a parked or slower vehicle, nobody was ever turned by a hit, and a destroyed vehicle vanished.

## Into a parked Rust Scooter (less than half the sedan's mass), from behind

| Ram | Sedan's speed, tiles/s | Sedan's damage (state) | Scooter thrown at | Scooter's damage (state) |
|---|---|---|---|---|
| 1 | 16.0 to 9.8 | 5% (intact) | 13.8 | 53% (dented) |
| 2 | 16.0 to 9.8 | 5% (intact) | 13.8 | the rest: it burns |
| 3 | 16.0 to 9.8 | 5% (intact) | 13.8 | burning (no more damage) |
| 4 | 16.0 to 9.8 | 25% (dented): the scooter blew up beside it | | a burnt wreck |

A light vehicle is thrown ahead faster than the car follows; the car keeps six tenths of its speed. Two hard rams set a scooter on fire. The study's slower rams on the live site took four (dented after one, smoking after two, burning after four): damage grows with the speed of the hit above a threshold, so gentle bumps cost little.

## Into a parked twin (the same mass), from behind

| Ram | Rammer's speed | Rammer's damage (state) | Twin pushed at | Twin's damage (state) |
|---|---|---|---|---|
| 1, 2 | 16.0 to 6.0 | 13% each (intact) | 10.0 | 13% each (intact) |
| 3, 4, 5 | 16.0 to 6.0 | 13% each (dented) | 10.0 | 13% each (dented) |
| 6 | 16.0 to 6.0 | 13% (smoking) | 10.0 | 13% (smoking) |
| 7 | 16.0 to 5.1 | 10% (smoking: it now tops out lower) | 8.5 | 10% (smoking) |
| 8 | 16.0 to 5.1 | 10% (burning) | 8.5 | 10% (burning) |

Both pay the same, as equal masses should. What the player feels: after one or two rams nothing but the hit; from the third the body shows dents; at the sixth the engine smokes and the car is slower (85% of its top speed); the eighth sets both on fire, with three seconds to get out before the blast.

## The same, half a car's width off centre

The damage and speeds are as above; the difference is the turn. The struck car is spun 68 to 134 degrees by each hit (a tap on the rear quarter turns it round); the rammer, with the stick held straight, ends the hit pointing the way it was (the car the player drives takes four tenths of a spin and steers out of it).

## Into a parked Cargo Van (2.6 times the sedan's mass)

| Ram | Sedan's speed | Sedan's damage (state) | Van pushed at | Van's damage |
|---|---|---|---|---|
| 1 | 16.0 to 1.6 | 23% (intact) | 5.6 | 2% |
| 2, 3 | 16.0 to 1.6 | 23% each (dented) | 5.6 | 2% each |
| 4 | 16.0 to 1.6 | 23% (smoking) | 5.6 | 2% |
| 5 | 16.0 to 1.3 | the rest: it burns | 4.7 | 1% |

Ramming something heavy stops the car almost dead and costs it a quarter of its hit points each time; the van barely notices. Five rams wreck the sedan and leave the van intact.

## A wreck in the road

After the blast the vehicle stays as a burnt wreck: solid, not enterable, not damaged again. It can be pushed: a sedan driven into a scooter's wreck from a standstill pushed it 21.7 tiles in three seconds and never dropped under 8 tiles a second (half its top speed). A wreck weighs six tenths of the vehicle it was. It is removed after 20 seconds once the player cannot see it (45 seconds at the latest), and at most ten exist.

## What is not in these numbers

Wall hits: a glancing hit under 40 degrees swings the car along the wall and keeps most of its speed (82% for the sedan at 30 degrees); a square hit stops it and costs 13% at top speed. AI drivers that are not ramming on purpose never damage or spin the player's vehicle; the player pays only for the share of a crash their own speed brought.
