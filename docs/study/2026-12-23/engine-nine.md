# Engine Nine (`engine-nine`, round F)

| | |
|---|---|
| Play page | none: made in the pipeline workflow, played on a local copy of the player |
| Bundle | `bundles/engine-nine.json` |
| Seed | 9153 (simulation version 4), balance: Vex health 0.72, damage 0.1 |
| Kind | open world, city family, chase camera, medium size, 10 story missions and 4 side ones |
| Made | 2026-12-24, 268 s, $1.95 (538,265 tokens in, 50,662 out, pictures switched off) |
| Models | default |

## The request

**Prompt.** An open-world city where I am a firefighter. Drive the fire engine to emergencies, put out burning buildings, carry people out before the roof falls, chase an arsonist across the city, and earn money for better gear and a faster truck. In the last mission the harbour refinery is on fire and the arsonist is inside.

**Answers.** Open world, chase camera, medium, standard, heroic, interiors, bystanders, side jobs, WASD.

## How generation went

Plan 115 s, build 153 s. On the first world Van Chase failed and Drums on the Piers ran out of time, so the build tried another world (seed 9153), and there everything passed. The change list, verbatim:

1. "Vex" hits softer than written (much less damage each hit): the playtest found it too hard for the difficulty you chose.
2. "Vex" takes fewer hits to beat than written (about a quarter less health): the playtest found it too hard for the difficulty you chose.
3. Not checked by the build: "Rescues race a roof-collapse timer, and you chase Vex's van across Glass Mile". Play the game to see whether it keeps this promise.

Honest as far as they go. Not told: fires are monsters, nobody is carried, the Ladder Kit has no roof (04). The build's own report also says that Vex at these numbers was never tested, while the line for the creator says our test player beat Vex on try 2.

## What was asked against what was made

| Asked | In the game |
|---|---|
| A firefighter in an open city | yes in words; drawn as a courier (06) |
| Drive the fire engine to emergencies | you drive, but the fire is somewhere else when you arrive (01) |
| Put out burning buildings | **no**: small fire monsters in the street (04) |
| Carry people out before the roof falls | **no**: walk beside someone against a clock (04) |
| Chase an arsonist across the city | yes: the van chase, on a clock |
| Money for better gear and a faster truck | yes: Benny's shop, the Red Racer for 400 coins, affordable |
| Last mission in the burning refinery | yes, with the arsonist inside |
| Heroic | weaker: the police hunt you for putting out fires (02) |

The mission list is the game asked for. The firefighting is not.

## Playthrough

### In Node with the bots

All ten story missions were done in one chain, in about 17 simulated minutes, and all four side missions. Two falls: run down by a patrol car in the van chase, and an Ember Imp in the refinery. The longest stretches were Drums on the Piers ("Defeat every enemy", 165 s) and clearing the refinery (170 s). Three stars can be lost, in about 40 s. The bot is wanted with three stars from 1:49 nearly to the end.

### In the real player

A local copy of the same player with this bundle, chase camera.

- **From the title.** The first frame is clear about the goal; Rosa stands half behind the truck. The script never got past "Talk to Captain Rosa": on the street side of the truck E means "get in" (07). A person can walk round the truck, so I stopped this run after 3:48.
- **From twelve saved states of the bot's run**, 45 to 60 seconds each, so parts of every story mission were seen on screen but only one was finished there (Tanks for City Hall).
  - *Bakery Blaze:* the drive is short and well marked. At the bakery nothing burns, and the objective changes to Maple Heights, 80 m away (01). There the first jet of water on an imp brought a star and an arrest, and the player was let go at the firehouse, 80 m from the fire (02).
  - *Roof at Maple School:* the school is a wall fountain; the imps are back in Lantern Row (01, 06). The hose was empty.
  - *Flares, Sky Tower, Refinery:* knocked down in each. This is partly the script, which stands still to shoot.
  - *Vex:* one knockdown, no damage done. The player came in with both water weapons empty and 1,791 coins unspent.

So the ending was not reached in the real player; it was in Node.

## Issues

Full text with evidence and steps: `issues/engine-nine.json`.

| Id | Severity | Area | What | Known as |
|---|---|---|---|---|
| engine-nine-01 | major | sim | The fire is never where you were sent | new, made by the fix of #75 |
| engine-nine-02 | major | pipeline | Putting out a fire is a crime | #241 |
| engine-nine-03 | major | pipeline | Rosa's first words send you to the wrong mission | #138 |
| engine-nine-04 | major | pipeline | No burning building, no falling roof, nobody carried | #321 |
| engine-nine-05 | minor | pipeline | The tracker names the wrong district | #76 |
| engine-nine-06 | major | assets | Nothing looks like firefighting | #309 |
| engine-nine-07 | minor | worldgen | The first E gets in the truck, not to Rosa | new |
| engine-nine-08 | minor | pipeline | A badge hunt without badges; steps already done | #128 |

![the bakery](img/engine-nine-02-bakery-statue-fire-elsewhere.webp)
![wanted for putting out a fire](img/engine-nine-03-wanted-for-hosing-fire.webp)

Seen, no issue of its own: a second Vex stands in the refinery's entry room while the boss waits at the end; Dot is said to go to the Water Tower and never does; the bread run takes four seconds.

## Earlier fixes, seen here

- **Hold:** foes no longer appear on top of the player (#75), at the price of 01; an unchecked promise is said to be unchecked (#297).
- **Do not hold:** criminals listed under the law (#241): the fix goes by names, and these share none. Pictures of places (#309): not in an open world. A boss shipped untested (#54): the build says so in its report, the creator is not told.

## What worked well

- The title and goal say what to do, and the first frame shows the beacon, the marker and the next step.
- The next-step card always gives where, how and what comes after.
- The missions build up over four districts to the refinery, and each opens something.

## Numbers

| Measure | Value |
|---|---|
| Bot: story missions / side missions done | 10 of 10 / 4 of 4 |
| Bot: simulated minutes for the story | about 17 |
| Bot: falls | 2 |
| Real player from the title | 3:48, still at the first step (07) |
| Real player from saved states | 12 states, 10:07 in all; 1 mission finished; 7 knockdowns |
| Console errors / failed requests / HUD findings | 0 / 0 / 1 (the act chip is drawn over the help and pause screens) |
| Issues: blocker / major / minor / polish | 0 / 5 / 3 / 0 |

## Not checked

- The play page and the gallery (no live job); phone size; sound; the other two cameras.
- What a live job's own pictures would have changed.
- An ending reached in the real player.
