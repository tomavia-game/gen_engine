---
name: survival-loop
description: Use when designing a survival open world's blocks, tools, recipes and stations, its food, animals, crops and fishing, and the missions that walk the player up the ladder: gather, craft, build; three tool tiers that are also keys; recipe counts and abundance that make each tier take minutes; stations at home; hunger, cooking and taming; night as pressure with light as the answer.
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
- Needs (hunger, warmth), food and cooking, crops and seeds, animals and what taming them gives, fishing.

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

## Food, animals, crops and fishing

10. **Needs are pressure, never death.** Hunger and warmth are tiers (0 off, 1 gentle); they drain to a floor and slow the player, never kill. Hunger above 0 needs a food the player can get early; warmth asks for fire and shelter at night.
11. **Food is a chain.** A prey animal drops raw food (item kind `food`, tier 1); an ordinary recipe at a campfire station cooks it into better food (tier 3). A plant or tall grass drops seeds (kind `seed`, its `ref` the crop block); the crop block (kind `crop`, not solid, a grow tier) gives the food and seeds back. A seed always has a source besides its own crop.
12. **Animals have jobs:** `prey` to hunt (always with drops), `herd` tamed with a food and giving an item each day (milk, wool), `pet` tamed with a food and fighting beside the player (a bite tier), `steed` tamed with a food and becoming a mount (it names a vehicle of kind `mount`), `fish` caught with a rod (always with drops). Animals live in wild districts, never in streets; night animals only where nights matter.
13. **Fishing needs a rod and water:** a tool item with ref `rod`, fish with drops, and a landmark of kind `fishing` by the water.
14. **The bot cannot farm or fish.** A story stage may ask to hunt, gather, cook or tame, but never depends only on growing a crop or catching a fish: those are rewards on the side.

## Checklist

- [ ] Three pick tiers, each mining something new and breaking one seal?
- [ ] Every recipe's inputs come from blocks the previous tier can mine, or from other recipes?
- [ ] Every station a recipe names is craftable and placeable?
- [ ] Counts small enough that a tier takes minutes?
- [ ] A bed and a light block early?
- [ ] Missions follow the ladder one tier at a time?
- [ ] Hunger has an early food; raw food cooks into better food at a campfire?
- [ ] Every tamable animal has a food the player can get; every steed names a mount; prey and fish have drops?
- [ ] No story stage needs a crop or a fish alone?

## Examples

- Before: the stone pick needs 30 stone and 20 logs.
  After: Stone Pick: 3 Stone and 2 Planks at the Workbench.
- Before: iron ore in the start district, so the second seal means nothing.
  After: Iron Seam (`ore`, pick tier 2) only in The Undermine, behind the Rootstone Seal (pick tier 2).
- Before: a furnace recipe at the furnace.
  After: Furnace: 8 Stone at the Workbench; Iron Ingot: 1 Iron Ore and 1 Coal at the Furnace.
- Before (mission): "Become strong enough."
  After: "Mine 14 stone", "Make a stone pick", "Make a furnace", "Place the furnace at your clearing".
- Before (food): one item "Food" bought at the start, and hunger tier 4.
  After: hunger tier 2; Red Deer (`prey`) drops Raw Venison (food tier 1); Roast Venison (food tier 3) from Raw Venison at the Campfire; Wheat Seeds from tall grass grow into Wheat (food tier 2).
- Before (taming): "Tame the Dragon" with no food named.
  After: Ridge Goat (`herd`, tamed with Wheat, gives Milk each day); Wild Pony (`steed`, tamed with Wheat, becomes the Pony mount); a story stage "Tame a Wild Pony in Flintback Hills".
