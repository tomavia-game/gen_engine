---
name: mission-chains
description: Use when planning the order of an open-world game's missions (in the brief and in the missions section): five or six story missions that each open a place, a weapon, a tool or a faction, a difficulty ramp across districts, quiet missions after hard ones, and a finale that uses what the player learned.
---

# Mission chains

## Principle

The story missions are the spine of an open world. Each one is offered by a giver once the previous one is done, sends the player somewhere new, and leaves the world bigger: a district opens, a gun or tool is earned, a gang becomes an ally. The chain climbs from the safe home district to the sealed ones and ends in a finale that asks for everything the player learned.

## What it decides

- The order of the five or six story missions and the finale.
- What each story mission unlocks and where it takes the player.
- Which givers offer which missions.
- When side missions and activities appear.

## Hard rules

1. **Five or six story missions, then one finale.** Each story mission requires the one before it (a `quest` gate on the previous mission). The finale requires the last story mission.
2. **Every story mission opens something visible:** a sealed district (its reward sets the `flag` a district gate needs, or gives the tool tier a `tool` gate needs), a weapon or tool (`give_item`), a vehicle (`give_vehicle`), or a faction's goodwill (a reputation reward). Say it in the description.
3. **Start next door, then go outward.** Mission one happens in the start district. Each later mission adds one district: home, a neighbour, a second neighbour, the first sealed district, the second sealed district, the finale region.
4. **Teach one system per mission,** in this order where they exist: moving and taking a mission; driving or gathering; the wanted level or crafting; combat with the first gun or tool; the map and a far landmark; the finale.
5. **Alternate loud and quiet.** After a chase or an escape, a walk, an escort, a delivery or building at home. Never three timed missions in a row.
6. **Difficulty follows the districts:** a mission's targets sit in districts of rising difficulty; the finale is in the hardest region.
7. **One or two givers carry the chain.** The first giver offers most story missions; a second giver (a gang boss, a ghost, a captain) may offer the late ones. Givers stand at named landmarks.
8. **Side missions and activities wait for mission one.** They require the first story mission, so the opening stays focused. At most three activities and two side missions.
9. **The finale uses the systems the player learned** and introduces none: reach the finale region through the last gate and defeat the boss, with the crafted key, the best gun or the fast car the chain gave.

## Checklist

- [ ] Five or six story missions plus a finale, each requiring the previous one?
- [ ] Every story mission's reward opens something, and the description says what?
- [ ] Mission one is in the start district; each later one reaches a new district?
- [ ] No more than one new system per mission?
- [ ] A quiet mission follows each loud one?
- [ ] Side content requires mission one?
- [ ] The finale needs only what the chain gave?

## Examples

- Before: six missions all in the start district, each paying only money.
  After: 1 steal a van next to home (gives a pistol); 2 pick up cargo and escape (the dock gang's goodwill); 3 chase a runner across downtown; 4 escort a witness (sets the flag that opens the industrial district); 5 destroy relays in the industrial district (sets the flag that opens the tower); finale: reach the tower and defeat its boss.
- Before (survival): the finale mission asks the player to find the boss before any tool tier.
  After: 1 wood tools at home; 2 a shelter and a bed; 3 stone tools and a furnace; 4 break the stone-tier seal and make iron tools; 5 break the iron-tier seal and craft the key; finale: open the lair with the key and defeat the boss.
- Before: an activity offered at the very start.
  After: the race activity requires mission one.
