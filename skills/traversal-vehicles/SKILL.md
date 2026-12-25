---
name: traversal-vehicles
description: Use when choosing how players travel in an open world (vehicle kinds, the starting vehicle, world size) and when designing races, chases and drives: vehicles by theme (cars, horses, boats, hover-bikes), distances worth driving, mounts in fantasy worlds.
---

# Traversal and vehicles

## Principle

Getting around is half of an open world. The vehicles fit the theme and the distances: a scooter to start in a city, a horse in a kingdom, a skiff between islands, a hover-bike on a colony. Each kind drives differently, and the missions use those differences: a heavy van to steal, a fast car to chase with, a mount that hops hedges.

## What it decides

- Which vehicle kinds exist and what each looks like in this theme.
- The starting vehicle, parked at home.
- World size.
- Which missions use vehicles, and how.

## Hard rules

1. **Kinds by theme.** Modern city: `bike`, `car`, `fast_car`, `heavy`, maybe `boat`. Fantasy: `mount` (horse, giant lizard, great bird), `cart`, `boat`. Pirates or islands: `boat` first, a `mount` on land. Science fiction: `hover` and `fast_car`. Survival worlds usually have none.
2. **Three to eight vehicles,** each with a job: one to start, one or two common in traffic, one fast to earn, one heavy, the law's cars when there is a law, one mission target.
3. **The starting vehicle is modest and parked at home:** a `bike` or `car` with speed 2, a calm `mount`. The fast one is earned or bought (price tier 3 or 4).
4. **Water kinds need water.** Use `boat` or `hover` only when districts have water (`coast`, `river`, `lake`). A `vehicle` gate (needs a boat) only when a district is reached over water.
5. **Size the world to the vehicles:** M for most games; L only when the player has a fast vehicle early; S for a game on foot or on a slow mount.
6. **Use vehicles in missions with their strengths:** `steal` a `heavy` van, `chase` a `fast_car`, `race` on the fast car or the best mount, `drive` deliveries on anything, `escort` on foot or riding together.
7. **Look tags are concrete:** colour, body, one detail: "mint green city scooter", "low red sports car with a white stripe", "grey cart horse with a braided mane". Never a real brand or model name.
8. **Tiers only.** Speed, handling and toughness are tiers 1 to 5: fast cars speed 4 to 5 and toughness 2; heavy vehicles speed 2 and toughness 4 to 5; bikes handling 5 and toughness 1.
9. **Mounts can be tamed.** In a survival or fantasy world a wild `steed` animal, tamed with a food the player can get, becomes an owned `mount` vehicle: name the vehicle after the animal ("Wild Pony" becomes "Pony"). It is the reward of a mission or a find in act one or two, never the only way to reach a district.
10. **On foot counts too.** Where roofs can be climbed, ladders, drainpipes, zip lines and jumps between roofs are a traversal of their own: a chase or a tail may cross them, but a story stage never needs a roof to finish.

## Checklist

- [ ] Every vehicle kind fits the theme and has a job?
- [ ] A modest starting vehicle at home, a faster one to earn?
- [ ] Water vehicles only where there is water?
- [ ] World size matches how fast the player travels?
- [ ] Missions use the kinds' strengths?
- [ ] Look tags concrete, with no brand names?
- [ ] A tamed steed names a mount vehicle, and no district can only be reached on it?

## Examples

- Before (fantasy kingdom): cars and a police van.
  After: "Old Bess" (`mount`, speed 2, the starting horse), "Swift Courser" (`mount`, speed 4, price tier 3), "Hay Cart" (`cart`, a delivery job), "Ferry Skiff" (`boat`, crosses the lake to the island district).
- Before: a race on foot across an L world.
  After: an M world; the race gives the player a fast car at the start line with a begin action `give_vehicle`.
- Before (look): "a famous Italian sports car".
  After: "low yellow two-seat sports car with black stripes".
- Before (survival): a horse given at the start in a world of slow walks.
  After: the Wild Pony (`steed`) roams Sheepback Ridge; tamed with Wheat it becomes the Pony (`mount`, speed 3), the reward of act two's first mission.
