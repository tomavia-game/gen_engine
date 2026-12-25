---
name: mission-chains
description: Use when planning the story of an open-world game and the order of its missions (in the brief, the story bible and each act's missions): three acts with turning points, nine or ten story missions that each open a place, a weapon, a tool or a faction, a rival, choices that the endings read, calls between missions, a difficulty ramp across districts, quiet missions after hard ones, and a finale that uses what the player learned.
---

# Mission chains

## Principle

The story missions are the spine of an open world, and the spine has a shape: three acts, each ending on a turning point that changes what the player wants. Each mission is offered once the previous one is done, sends the player somewhere new and leaves the world bigger: a district opens, a gun or tool is earned, a gang becomes an ally. A rival crosses the player at every turn, a choice or two decides how it ends, and the finale asks for everything the player learned.

## What it decides

- The three acts: title, one-line intro, turning point, and which story missions belong to each.
- The order of the nine or ten story missions and the finale; what each unlocks and where it takes the player.
- The rival, the choices and the endings that read them.
- Which givers offer which missions, and who calls between them.
- When side missions and activities appear.

## Hard rules

1. **Three acts, nine or ten story missions, then one finale.** Act one has three or four story missions, act two three or four, act three two or three and the finale. Acts are numbered from 1 without gaps; every story mission and the finale has its act; the finale is in the last act; every act has at least one story mission. Each story mission requires the one before it; no mission ever requires one from a later act.
2. **Each act ends on a turning point** the player sees in a mission: the rival takes something, an ally betrays them, a door to a sealed district opens. The next act's intro is one short sentence of what changed; a bare game has none.
3. **Every story mission opens something visible:** a sealed district (its reward sets the `flag` a district gate needs, or gives the tool tier a `tool` gate needs), a weapon or tool (`give_item`), a vehicle (`give_vehicle`), a property, a companion, or a faction's goodwill. The world shows it; the description does not list it.
4. **Start next door, then go outward. Each act opens one sealed district.** Act one stays in the start district and its neighbours; act two crosses the first seal; act three the second, and the finale is in the hardest region.
5. **Teach one system per mission,** in this order where they exist: taking a mission and driving or gathering; the wanted level or crafting; the first gun or tool; the map and a far landmark; then one new system at a time (stealth, a tail, a purchase, a side job, taming). Never two new systems in one mission.
6. **Alternate loud and quiet.** After a chase, a fight or an escape comes a talk, a delivery, a tail, building at home or a purchase. Never three timed missions in a row.
7. **One rival.** The rival is a named character who stays alive until the finale. They appear in act one (a scene or a call), cross the player at each turning point, and are beaten or answered in the finale.
8. **Choices the endings read.** At most two choices in the whole story, each a flag set by a dialogue choice of a named character, and a `choice` stage that waits for it. Later lines, barks and the endings react to the flag, so the choice is seen. Two or three endings (four at most): those that read a flag first, the last with no condition so one always applies. A `set_ending` action names an ending that exists.
9. **Calls carry the story between missions.** A giver, an ally or the rival may call when a stage begins or a mission ends: one line in the game's voice, news or a warning or a taunt, from someone alive. A call is never the step itself; the engine writes the step. At most three calls in the whole game.
10. **Side content waits for mission one and belongs to an act:** one or two side missions or activities per act, each requiring a story mission of that act. Side jobs, properties, companions and animals are never required by a story mission unless a stage names them (`job`, `buy`, `tame`), and then they are open and affordable by that point.
11. **The finale uses the systems the player learned** and introduces none: reach the finale region through the last gate and end it there the way this story asks for (a fight with the rival, an escape with what was taken, a theft, a rescue, a choice), with the key, the best gun or the fast car the chain gave. A boss is one way to end a story, not the only one.

## Checklist

- [ ] Three acts, each with a turning point and at least one story mission; the finale in the last?
- [ ] Nine or ten story missions plus a finale, each requiring the previous one, none requiring a later act?
- [ ] Every story mission's reward opens something the player can see?
- [ ] Each act opens one sealed district; no mission brings two new systems?
- [ ] A quiet mission follows each loud one?
- [ ] A rival who appears in act one and lives until the finale?
- [ ] Each choice is a dialogue choice that sets a flag, and an ending reads it; the last ending has no condition?
- [ ] Calls are news, warnings or taunts, never the step?

## Examples

- Before: six missions all in the start district, each paying only money, no acts.
  After: Act 1 "Paying for the Gearbox": steal a van next to home (gives a pistol); pick up cargo and lose the patrol; tail a courier to the docks (the rival's crew); turning point: the rival torches your garage with your mechanic inside. Act 2 "The Loft": buy the Net Loft as a new safehouse; chase the man who lit the fire across downtown; choose whether to hand him to the dockers or the captain; hide the girl who saw it (opens the industrial district). Act 3 "Forty Floors Up": destroy the relays; sneak into the tower yard; finale: defeat the rival at the top of the tower.
- Before (endings): one ending, "You won."
  After: "The Dockers' Captain" (if the flag sided_with_dockers is set): "The dockers threw him off the pier and made you their captain." Then "I Gave Him to the Police" (no condition): "He went to prison, and the dockers have stopped saying hello."
- Before (call): the rival calls "Go to the Customs Shed and steal the van."
  After (the rival calls): "I know it was you. Bring my van back tonight or I start on your friends."
- Before (survival): the finale asks for the boss before any tool tier.
  After: Act 1: wood tools, a shelter and a bed, the first hunt and a campfire meal; Act 2: stone tools and a furnace, tame a pony, break the stone-tier seal; Act 3: iron tools, break the iron-tier seal and craft the key; finale: open the lair with the key and defeat the boss.
