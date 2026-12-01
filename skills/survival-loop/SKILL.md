---
name: survival-loop
description: Use when designing a survival open world's blocks, tools, recipes and stations, and the missions that walk the player up the ladder: gather, craft, build; three tool tiers that are also keys; recipe counts and abundance that make each tier take minutes; stations at home; night as pressure with light as the answer.
---

# Survival loop

## Principle

The survival loop is gather, craft, build, and every turn of it makes the player able to go somewhere new. Wood makes the first tools; those tools mine stone; stone makes better tools that break the seal on the next district, where the next material waits. Home holds the stations and the bed. Each tier should take a few minutes, never an hour, and the player always knows the next material, station and place.

## What it decides

- Natural blocks: `tree`, `plant`, `rock`, `ore` (with tier and the item each drops), where they grow and how plentiful they are.
- Built blocks the player places: walls (`built`), stations (`station`), lights (`light`), a bed (a `built` block that places a `bed` object).
- Seal blocks (`seal`) that close off sealed districts.
- Tools: `axe` and `pick` items at tiers 1 to 3.
- Recipes: output, count, inputs, station.

## Hard rules

1. **Three tool tiers, each a key.** Tier 1 (wood) mines `rock`; tier 2 (stone) mines the metal `ore` and breaks the tier 2 seal; tier 3 (metal) mines the rare `ore` and breaks the tier 3 seal. Each sealed district's connection has a `tool` gate of kind `pick` at the tier that breaks its seal.
2. **Every tier is craftable from what the tier below mines,** at a station the player can already make. Tier 1 needs only wood and plant fibre; tier 2 needs stone; tier 3 needs metal smelted at a furnace.
3. **Stations are blocks placed at home.** A workbench (crafted from planks, no station), a furnace (stone, at the workbench), an anvil (metal, at the furnace). Every station a recipe names is itself craftable.
4. **Small counts.** Recipe inputs 1 to 4 (up to 8 for a key item); outputs 1 to 4. Gather objectives ask for 3 to 14 of something. Abundance 3 to 4 for wood and stone, 2 to 3 for ores, 2 for the rare ore.
5. **Natural blocks name their districts:** trees and plants at home, rock and coal in the highlands, the metal ore in the first sealed district, the rare ore in the second.
6. **Home has a bed and light.** A `bed` block (placing it makes a `bed` object; sleeping skips the night and saves) and a `light` block (a torch, from wood and fibre) are both in the second story mission.
7. **Night is pressure with an answer.** Nights tier 2 or 3; night-only creatures in the wild districts; light and the home clearing keep them away.
8. **Missions mirror the ladder:** `gather` the material, `craft` the tool or station, `build` the station or walls at home, `reach` the newly opened district. One tier per story mission.
9. **The final key is crafted** from the rare ore and metal at the last station, and opens the lair (`key` gate).

## Checklist

- [ ] Three pick tiers, each mining something new and breaking one seal?
- [ ] Every recipe's inputs come from blocks the previous tier can mine, or from other recipes?
- [ ] Every station a recipe names is craftable and placeable?
- [ ] Counts small enough that a tier takes minutes?
- [ ] A bed and a light block early?
- [ ] Missions follow the ladder one tier at a time?

## Examples

- Before: the stone pick needs 30 stone and 20 logs.
  After: Stone Pick: 3 Stone and 2 Planks at the Workbench.
- Before: iron ore in the start district, so the second seal means nothing.
  After: Iron Seam (`ore`, pick tier 2) only in The Undermine, behind the Rootstone Seal (pick tier 2).
- Before: a furnace recipe at the furnace.
  After: Furnace: 8 Stone at the Workbench; Iron Ingot: 1 Iron Ore and 1 Coal at the Furnace.
- Before (mission): "Become strong enough."
  After: "Mine 14 stone", "Make a stone pick", "Make a furnace", "Place the furnace at your clearing".
