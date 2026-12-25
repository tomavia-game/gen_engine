---
name: mission-chains
description: Use when planning the story of an open-world game and the order of its missions (in the brief, the story bible and each act's missions): the acts and their turning points, story missions that each open a place, a weapon, a tool or a faction, a rival, choices that the endings read, calls between missions, a difficulty ramp across districts, quiet missions after hard ones, and a finale of the form this story asks for (an escape, a last stand, a race against time, a theft, a decision or a fight).
---

# Mission chains

## Principle

The story missions are the spine of an open world, and every world has a spine of its own shape. The plan gives it: how many acts, how many missions in each, what kind of work the story is mostly made of and how it ends. Each act ends on a turning point that changes what the player wants. Each mission is offered once the previous one is done, sends the player somewhere new and leaves the world bigger: a district opens, a gun or tool is earned, a gang becomes an ally. A rival crosses the player on the way, a choice or two decides how it ends, and the finale asks for what the player learned. Two games of this studio never have the same spine, so never fill in the one you know.

## What it decides

- The acts of the plan: title, one-line intro, turning point, and which story missions belong to each.
- The order of the story missions and the finale; what each unlocks and where it takes the player.
- The rival, the choices and the endings that read them.
- Which givers offer which missions, and who calls between them.
- When side missions and activities appear.

## Hard rules

1. **The acts and story missions the plan gives, then one finale.** A short story has one act and four missions; a long one has four acts. An act of one mission is a sudden turn, and an act of five is a long siege: say in the act what makes it that long. Acts are numbered from 1 without gaps; every story mission and the finale has its act; the finale is in the last act; every act has at least one story mission. Each story mission requires the one before it; no mission ever requires one from a later act.
2. **Each act but the last ends on a turning point** the player sees in a mission: the rival takes something, an ally betrays them, a door to a sealed district opens. The next act's intro is one short sentence of what changed; a bare game has none.
3. **Every story mission opens something visible:** a sealed district (its reward sets the `flag` a district gate needs, or gives the tool tier a `tool` gate needs), a weapon or tool (`give_item`), a vehicle (`give_vehicle`), a property, a companion, or a faction's goodwill. The world shows it; the description does not list it.
4. **Start next door, then go outward.** The first missions stay in the start district and its neighbours. A sealed district opens at a turning point, and there are never more sealed districts than acts. A world of three districts has at most one seal. The finale is where the story ends: the far side of the map, or home, when home is what is attacked.
5. **Teach one system per mission,** in this order where they exist: taking a mission and driving or gathering; the wanted level or crafting; the first gun or tool; the map and a far landmark; then one new system at a time (stealth, a tail, a purchase, a side job, taming). Never two new systems in one mission.
6. **Alternate loud and quiet.** After a chase, a fight or an escape comes a talk, a delivery, a tail, building at home or a purchase. Never three timed missions in a row.
7. **One rival.** The rival is a named character who stays alive until the finale. They appear in act one (a scene or a call), cross the player at the turning points, and are answered in the finale. Answered is not always beaten in a fight: they are left behind, exposed, robbed, outrun, forgiven or chosen against.
8. **Choices the endings read.** At most two choices in the whole story, each a flag set by a dialogue choice of a named character, and a `choice` stage that waits for it. Later lines, barks and the endings react to the flag, so the choice is seen. Two or three endings (four at most): those that read a flag first, the last with no condition so one always applies. A `set_ending` action names an ending that exists.
9. **Calls carry the story between missions.** A giver, an ally or the rival may call when a stage begins or a mission ends: one line in the game's voice, news or a warning or a taunt, from someone alive. A call is never the step itself; the engine writes the step. At most three calls in the whole game.
10. **Side content waits for mission one and belongs to an act:** one or two side missions or activities per act, each requiring a story mission of that act. Side jobs, properties, companions and animals are never required by a story mission unless a stage names them (`job`, `buy`, `tame`), and then they are open and affordable by that point.
11. **The finale has the form the plan names** and introduces no new system. Use the things the chain gave: the key, the gun, the fast car, the people who were helped.
    - Escape: set it off or pick it up far from home, then `escape` the pursuit and `reach` the place where everybody waits.
    - Last stand: get back in time, then `defend` the thing or `survive` the attack there.
    - Against time: a `race`, or a `drive`, `reach` or `deliver` with a timer, through places the player knows by now.
    - Theft: `steal` the vehicle or `collect` the thing from the place everybody watches, then bring it to where it belongs.
    - Decision: a `talk` with each of the two, then a `choice` that somebody lives with.
    - Fight: `defeat` the opponent, only when the whole story is about them. With any other form there is no boss in the game.

## Checklist

- [ ] The acts and story missions of the plan, neither more nor fewer; a turning point at the end of every act but the last; the finale in the last?
- [ ] Each story mission requires the previous one, and none requires a later act?
- [ ] At least half of the story missions are mainly the kinds of work the plan leads with?
- [ ] The finale ends the way the plan says, with a boss only when the plan has one?
- [ ] Every story mission's reward opens something the player can see?
- [ ] A sealed district opens at a turning point, never more of them than acts; no mission brings two new systems?
- [ ] A quiet mission follows each loud one?
- [ ] A rival who appears in act one and lives until the finale?
- [ ] Each choice is a dialogue choice that sets a flag, and an ending reads it; the last ending has no condition?
- [ ] Calls are news, warnings or taunts, never the step?

## Examples

- Before: six missions all in the start district, each paying only money, no acts.
  After (a plan of three acts, led by tail and steal, ending in a fight): Act 1 "Paying for the Gearbox": steal a van next to home (gives a pistol); pick up cargo and lose the patrol; tail a courier to the docks (the rival's crew); turning point: the rival torches your garage with your mechanic inside. Act 2 "The Loft": buy the Net Loft as a new safehouse; chase the man who lit the fire across downtown; choose whether to hand him to the dockers or the captain; hide the girl who saw it (opens the industrial district). Act 3 "Forty Floors Up": destroy the relays; sneak into the tower yard; finale: defeat the rival at the top of the tower.
  After (a plan of one act with four missions, led by escort, ending in an escape): walk the baker's boy past the checkpoint; hide the family in the ice house; find out which of the three drivers talks to the police; take the ferry papers from his glove box. Finale: drive everybody to the slip while the police close the bridges, and lose them before the ferry leaves.
  After (a plan of two acts, four and two, led by gather and build, ending in a last stand): four missions put a wall, a well and a bell on the hill; the river takes the lower village; one mission brings the old people up, one decides who gets the last boat. Finale: keep the bell standing until the water turns.
- Before (endings): one ending, "You won."
  After: "The Dockers' Captain" (if the flag sided_with_dockers is set): "The dockers threw him off the pier and made you their captain." Then "I Gave Him to the Police" (no condition): "He went to prison, and the dockers have stopped saying hello."
- Before (call): the rival calls "Go to the Customs Shed and steal the van."
  After (the rival calls): "I know it was you. Bring my van back tonight or I start on your friends."
- Before (survival): the finale asks for the boss before any tool tier.
  After: Act 1: wood tools, a shelter and a bed, the first hunt and a campfire meal; Act 2: stone tools and a furnace, tame a pony, break the stone-tier seal; Act 3: iron tools, break the iron-tier seal and craft the lamp lens; finale: carry the lens to the lighthouse before the ships reach the rocks.
