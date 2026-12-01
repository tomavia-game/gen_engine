---
name: sandbox-systems
description: Use when designing the systems of a city or adventure open world (vehicles, factions, the wanted level, money and shops) and the rules that make them meet: traffic as a resource, witnesses and the law's ranks, gang turf and rivals, reputation that changes who shoots at you, and garages as a pressure valve.
---

# Sandbox systems

## Principle

A sandbox is fun when its systems touch each other. Stealing a car is a crime the law can see; the law's response escalates with each star; a garage or breaking line of sight brings it down; gangs hold turf and remember who helped their rivals; money from jobs buys the guns and cars that make the next job easier. Each system has a clear rule the player can learn and use.

## What it decides

- Vehicles: name, kind, look, speed, handling, toughness, traffic commonness, price tier, siren, where they appear.
- Factions: the law (with ranks per wanted star), one or two gangs (turf, attitude, rivals), allies.
- Pedestrian looks per district.
- Guns and their ammo; what shops sell; the starting vehicle.
- Rules that react to these systems (banners, hints).

## Hard rules

1. **Traffic is a resource.** Give ordinary vehicles traffic 2 to 4 so there is always something to take; the player starts with `hotwire` in a city. Mission and special vehicles (a race car, a runner, the law's cars) have traffic 0 or 1.
2. **The law has ranks for every star up to its maximum.** Members weakest first: a `chaser` officer, a `shooter`, a `shielded` riot unit, a `sniper`. Ranks pair a member with a siren vehicle from two stars on. Law vehicles have siren true and price 0.
3. **Gangs hold turf and have a rival.** Each gang holds one or two districts (never the home district), starts neutral, and names the other gang as its rival. Members are ordinary archetypes (`chaser`, `charger`, `shooter`). Turf districts list the gang's members in their enemy mix.
4. **Reputation changes who shoots at you.** Missions for a gang raise its reputation one or two tiers and lower its rival's. Make one gang the finale's enemy.
5. **A garage is the pressure valve.** Put a `garage` landmark in or next to the home district: it repairs and clears the wanted level for a price.
6. **Every gun has ammo, and shops sell it.** A gun that uses ammo names an ammo item; the armory that sells the gun sells its ammo; an enemy who carries that gun may drop it.
7. **Prices and rewards are tiers.** Shop prices, vehicle prices and mission rewards are tiers 1 to 5; never write amounts of money.
8. **Vehicles fit the theme and the distances:** see the traversal-vehicles skill. A city has a bike or car to start, a fast car to earn, a heavy vehicle to steal, the law's cars.
9. **Rules announce what changed and what to do:** "The Dock Patrol is after you. Break line of sight and leave the search circle." Use the open-world triggers (`vehicle_entered`, `wanted_changed`, `crime`, `rep_reached`) for hints and banners, at most three such rules.

## Checklist

- [ ] Ordinary vehicles with traffic 2 to 4, mission vehicles with 0 or 1?
- [ ] A law faction with a rank for every star, weakest first, and siren vehicles?
- [ ] One or two gangs with turf, a rival and a neutral start; home is nobody's turf?
- [ ] A garage near home?
- [ ] Every gun's ammo exists and is sold where the gun is sold?
- [ ] Prices and rewards written as tiers?

## Examples

- Before: a law faction with one member and no ranks.
  After: "Dock Patrol" (`law`): ranks 1 Patrol Officer (`chaser`), 2 Patrol Officer with a Patrol Cruiser, 3 Patrol Gunner (`shooter`) with a Patrol Cruiser, 4 Riot Officer (`shielded`) with a Patrol Van, 5 Patrol Marksman (`sniper`) with a Patrol Van.
- Before: two gangs both hostile everywhere.
  After: "Iron Herons" hold Gull Docks, "Velvet Hand" hold The Mirror Mile and Slag Yards; both start neutral and are rivals; helping the Herons lowers the Velvet Hand's reputation.
- Before: an armory selling a shotgun and no shells.
  After: Ott's Armory sells the Shotgun (price tier 3) and Shells (price tier 1).
