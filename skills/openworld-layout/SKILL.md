---
name: openworld-layout
description: Use when designing the map of an open-world game (the brief's regions, the open-world settings and the skeleton's regions): how many districts, their styles, biomes and danger, where home is, which districts are sealed and what opens them, how many named places each has, the special regions for the finale, and what lies off the roads: interiors, rooftops, secrets, the collectible and notes.
---

# Open-world layout

## Principle

An open world is one seamless map made of districts. Players find their way by names: "Canning Street", "Prawn Quay", "Sheepback Ridge". Every district must have its own look, its own danger and at least one named place worth going to, so that "go to the Customs Shed in Prawn Quay" is something a new player can picture and find. The map grows with the story: a sealed district opens when the story turns.

## What it decides

- The district list: every region with layout `top_open` is a district of the one world. Other regions (`top_dungeon`, `top_arena`, `top_interior`) are separate places entered through a door from a district.
- Each district's style (`downtown`, `oldtown`, `harbor`, `wilds`, `highlands`...), biome, difficulty, traffic and pedestrian tiers, water, safety and turf faction.
- The home landmark and the start district.
- The layout: one land, or islands joined by bridges.
- Which connections are gated, and by what.
- The named landmarks of each district and their point-of-interest kind.

## Hard rules

1. **As many districts as the plan gives, from three to seven.** Few districts mean each one is come back to and changes: give it more named places. Many mean a journey: give each one thing nobody finds elsewhere. Add a special region (a `top_dungeon` building, a `top_arena` yard, a `top_interior` house) connected from one district only when the finale happens inside. A chase, a race or a decision can end in a district.
2. **Contrast neighbours.** No two connected districts share a style. Pair biome and style: `oldtown` with `city`, `harbor` with `harbor`, `wilds` with `forest` or `meadow`, `highlands` with `mountain`, `wasteland` with `volcano` or `desert`.
3. **Home goes in the start district.** The start district is safe (`safe` on survival homes, a `safehouse` landmark in a city), has the home landmark, the first giver and a service. Its difficulty is 1 or 2.
4. **Seal a district when an act has a turning point to open it.** Never more seals than acts, and at most one in a world of three districts. A sealed district's incoming connection has a gate the story opens: a `flag` gate set by a story mission's reward in a city or adventure, a `tool` gate (pick tier 2, then 3) in survival, a `key` gate in front of the finale's region. Never seal the start district or its first neighbour.
5. **Two to four named landmarks per district,** each with a point-of-interest kind: a service (`shop`, `armory`, `garage`, `clinic`, `workshop`), a giver's spot (`hangout`, `camp`), a sight (`tower`, `landmark`), and where it fits `dock`, `race_start`, `ruin`, `cave`. A `lair` is for the opponent of a story that has one. Landmarks that are buildings the player enters get an interior.
6. **Names are plain and distinct.** District names are two or three easy words, called after who built the place or what people do there ("Prawn Quay", "The Burnt Orchard"); landmark names say what the place is ("Dvorak Motors", "the Customs Shed", "the Water Tower"). See names-and-titles. No two places share a word that would confuse an instruction.
7. **Difficulty climbs with distance from home:** home 1 to 2, neighbours 3 to 4, sealed districts 5 to 7, the finale region 8.
8. **Traffic and pedestrians match the style:** busy downtown (traffic 4, peds 4), quiet suburbs (2, 2), none in the wilds. Survival worlds have no traffic.
9. **One district holds each gang's turf at most two;** the home district is nobody's turf.

9a. **Islands only when asked for.** The open-world settings choose `land` (one ground, the default) or `islands`. Choose islands when the creator asks for islands, an archipelago, floating islands, or districts apart on water or in the sky. Then each district is its own island, every connection between two districts is a bridge (a gate stands on the bridge: a lifting bridge for a key or flag, a wall for a tool), and a connection gated by a vehicle is a channel with no bridge, crossed by boat. Sky islands (`sky_islands` biome) make the channels open sky. Never choose islands for a plain city or forest.

## Off the roads: interiors, roofs, secrets and notes

10. **Exploration is tiers by family.** City: interiors 2 to 3, roofs 2 to 4, secrets 2 to 3 and a collectible. Survival and adventure: interiors 1 to 2, roofs 0 to 1, secrets 2 to 4. The engine builds the rooms, ladders, zip lines and stashes; the game chooses how many.
11. **Roofs need climbing.** Walkable roofs only when the player has `climb` from the start or from an early mission.
12. **Nothing the story needs goes in a generated building or a stash.** Loot is money, ammo, food, heals or materials, never a key or a quest item. A mission target sits at a named landmark.
13. **One collectible** (an item of kind `collectible`) hidden around the world and counted on screen: name it as a set ("Brass Gull Pins"), and give it a reward in a side mission or a rule if any.
14. **Notes are short reads,** items of kind `note` whose description is the text: at most three short sentences in a character's hand that add to the story or point at a place ("The guard on the east gate is my cousin, and he will look away at midnight."). A note may set a flag, never hold the only copy of a step.
15. **A `discover` stage needs what it asks for:** enough landmarks of the place kind it names (home excluded), or secrets or interiors for `secret`.

## Checklist

- [ ] As many `top_open` districts as the plan gives, and a special region only when the finale happens inside?
- [ ] Neighbouring districts differ in style and biome?
- [ ] Layout islands only when the creator asked for islands, an archipelago or floating islands?
- [ ] Home landmark, first giver and a service in the start district?
- [ ] No more sealed districts than acts, each with a gate a story mission or tool tier opens?
- [ ] Two to four named landmarks per district, each with a point-of-interest kind?
- [ ] Every name plain enough to read in "Go to <landmark> in <district>"?
- [ ] Exploration tiers fit the family; roofs only with `climb`; nothing the story needs in loot or a generated room?
- [ ] Notes are three short sentences at most; the collectible is named as a set?

## Examples

- Before: districts "North", "South", "East", "West", all `downtown`.
  After: "Canning Street" (`oldtown`, home, safehouse and garage), "Prawn Quay" (`harbor`, a gang's turf, a race start), "Exchange Row" (`downtown`, the law's station), "Observatory Hill" (`residential`, quiet), "Brickworks Road" (`industrial`, sealed by a flag gate after story mission four).
- Before: a survival map where every district is open from the start.
  After: "Home Farm" (`wilds`, home clearing), "Osier Marsh" (`wilds`, swamp side area), "Sheepback Ridge" (`highlands`, rock and coal), "Number Four Shaft" (sealed by a pick tier 2 `tool` gate), "The Burnt Orchard" (sealed by a pick tier 3 `tool` gate), and no arena, because this story ends at home.
- Before: a landmark called "The Place Where It Happened".
  After: "the Water Tower" (`tower`): the player can be told "Drive to the Water Tower in Prawn Quay".
- Before (a note): "They know. The water remembers. It always remembers."
  After (a note): "The guard on the east gate is my cousin, and he will look away at midnight."
