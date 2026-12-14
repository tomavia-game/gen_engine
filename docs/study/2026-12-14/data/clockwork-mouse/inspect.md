# Inspect: Tick Tock Climb

|  |  |
|---|---|
| kind | side-view regional (side_arena) |
| view / render / camera | side / 2d / (default) |
| genre (sheet) | precision_platformer |
| open family / size | - |
| seed (play page) | 1257617179 |
| difficulty / minutes | tough / 8 |
| mature / themes | false / - |
| game / job | 55vhr4mabxmnegie / dwx7p8qmrs8j6449 |
| cost | $0.86 |
| shipped balance | {"brass_owl.hp":0.38,"brass_owl.damage":0.13} |
| tagline | Wall jump and dash up a giant clock, then defeat the Brass Owl. |
| goal | Defeat the Brass Owl in Clock Face. |

Prompt: A precision platformer seen from the side. I am a clockwork mouse climbing up the inside of a giant grandfather clock: wall jumps, a mid-air dash, swinging pendulums, spinning gears and falling weights. Short hard rooms with quick restarts, a few beetles to stomp, and a mechanical owl boss at the top by the clock face.

What the build changed:

- Cut to make the game playable: The climb has 4 stages, ending at the Clock Face.
- Cut to make the game playable: Weight Shaft is a vertical climb past crushing weights.
- Places were cut to make the game playable: Pendulum Hall, Gear Works and Weight Shaft.
- A quest was cut to make the game playable: "Find 4 Gear Teeth".

## At a glance

- Verify now, static: NOT ok; 2 errors, 4 warnings, 0 code fixes it would apply.
- Verify now, full: NOT ok; 2 errors, 6 warnings; 1/2 playtests won; balance found {"brass_owl.hp":0.38,"brass_owl.damage":0.13} (shipped {"brass_owl.hp":0.38,"brass_owl.damage":0.13}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 41 slots, 1 generated, 0 missing, 3 flagged (poor match 3).

## Verify, static only

36 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | checklist.fail |  | brief.checklist[3] | Brief requirement "The climb has 4 stages, ending at the Clock Face." is not met: 1 region (need 4). | Change the game so that min_regions (n 4) holds, or revise the requirement. |
| error | checklist.fail |  | brief.checklist[4] | Brief requirement "Weight Shaft is a vertical climb past crushing weights." is not met: 0 side_vertical regions (need 1). | Change the game so that uses_layout side_vertical holds, or revise the requirement. |
| warn | enemy.unused |  | enemies[0] | Enemy tick_beetle never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[1] | Enemy spring_beetle never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | item.unobtainable |  | items[1] | Nothing gives the player brass_wings: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[2] | Nothing gives the player cog_toss: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

14836 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 1257617179 | mid | lost | 97 | 2 |  | clock_face 80.3,24: climb_the_clock stage 1: Defeat Brass Owl: defeat brass_owl: gave up on boss brass_owl after 2 failed attempts |
| 1257617179 | mid | won | 91.8 | 0 | climb_the_clock |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | checklist.fail |  | brief.checklist[3] | Brief requirement "The climb has 4 stages, ending at the Clock Face." is not met: 1 region (need 4). | Change the game so that min_regions (n 4) holds, or revise the requirement. |
| error | checklist.fail |  | brief.checklist[4] | Brief requirement "Weight Shaft is a vertical climb past crushing weights." is not met: 0 side_vertical regions (need 1). | Change the game so that uses_layout side_vertical holds, or revise the requirement. |
| warn | enemy.unused |  | enemies[0] | Enemy tick_beetle never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[1] | Enemy spring_beetle never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | item.unobtainable |  | items[1] | Nothing gives the player brass_wings: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[2] | Nothing gives the player cog_toss: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | playtest.lost |  | regions[0].beats[4] | The mid-skill bot lost (seed 1257617179) at region clock_face (boss beat) at x 80.3, y 24.0: gave up on boss brass_owl after 2 failed attempts. | Auto-balance will try to bring this fight into range. |
| warn | balance.boss_window |  | bosses[0] | After auto-balance (hp x0.38, damage x0.13) the fight with brass_owl is won in 92s at 141% of the player's health; the target is 40-120s and 30-70%. | Lower brass_owl's toughness or attack power, or give its phases fewer attacks. |
| info | balance.applied |  |  | Auto-balance multipliers: brass_owl.hp x0.38, brass_owl.damage x0.13. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 1257617179): 1 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| clock_face | clock_face | side | 130x32 | 1 | object 6, enemy 1, boss 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Clock Face (clock_face) START | side_arena / castle | 5 |  | owlet 3, cuckoo_turret 1.5 | brass_owl | chime_bells, owl_perch | intro > treasure > landmark > rest > boss |

## Quests

### Defeat Brass Owl (climb_the_clock)

main quest, starts by itself.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | defeat brass_owl | Defeat Brass Owl | Defeat the Brass Owl in Clock Face. | the Brass Owl (clock_face 112,21) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Brass Owl (brass_owl) | Keeper of the Twelfth Hour | clock_face | 1 | hover | 1 (to 67%): charge p1s1, spikes p1s1, leap p1s1; 2 (to 33%): shield_phase p1s1, laser_sweep p1s1, slam p1s1, summon p1s1; 3 (to 0%): enrage p1s1, dash_combo p1s1, rain p1s1, aimed_burst p1s1 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Tick Beetle (tick_beetle) | walker | 1 / 2 / 1 | none |  |  |
| Spring Beetle (spring_beetle) | hopper | 2 / 3 / 2 | none |  |  |
| Cuckoo Turret (cuckoo_turret) | turret | 3 / 2 / 2 | none |  | clock_face |
| Owlet (owlet) | flyer | 2 / 2 / 2 | none |  | clock_face |

## People

_(none)_

## Assets

41 slots, 1 generated, 0 missing, 3 flagged (poor match 3). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:spring_beetle | Spring Beetle | enm_bog_frog (Bog Frog) | library |  | 0 | enm_acorn_beetle 7.2 | poor match (library has enm_acorn_beetle at 7.2) |
| enemy:cuckoo_turret | Cuckoo Turret | enm_cannon_turret (Castle Cannon) | library |  | 1 | enm_gargoyle 4.5 | poor match (library has enm_gargoyle at 4.5) |
| weapon:cog_toss | Cog Toss | wpn_cannon_arm (Cannon Arm) | library |  | 0 | wpn_held_sunsteel_axe 2.3 | poor match (library has wpn_held_sunsteel_axe at 2.3) |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Whisk | chr_mouse_knight (Mouse Knight) | library |  | 7.1 |
| enemy:tick_beetle | Tick Beetle | enm_acorn_beetle (Acorn Beetle) | library |  | 7.2 |
| enemy:owlet | Owlet | enm_gargoyle (Gargoyle) | library |  | 4.7 |
| boss:brass_owl | Brass Owl | gen:boss:brass_owl (huge brass owl, glowing amber eyes, riveted feathers, gear-w) | generated |  |  |
| item:spring_boots | Spring Boots | itm_spring_shoes (Spring Shoes) | library |  | 7.3 |
| item:brass_wings | Brass Wings | itm_double_jump_feather (Double Jump Feather) | library |  | 6.9 |
| item:cog_toss | Cog Toss | itm_gear (Gear) | library |  | 6 |
| item:gear_teeth | Gear Teeth | itm_gear (Gear) | library |  | 8.9 |
| item:oil_drop | Oil Drop | itm_oil_flask (Oil Flask) | library |  | 11.8 |
| item:brass_pips | Brass Pips | itm_gold_coin (Gold Coin) | library |  | 8.2 |

### World slots (28 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_mouse_knight (Mouse Knight) | 0 |
| proj:cuckoo_turret | prj_wooden_arrow (Wooden Arrow) | 3 |
| proj:brass_owl | prj_bullet (Bullet) | 3 |
| proj:cog_toss | prj_shuriken (Shuriken) | 3 |
| object:chime_bell_pylon | obj_pylon_wood (Wood Pylon) | 0 |
| objtype:pylon:castle | obj_pylon_wood (Wood Pylon) | 0 |
| object:face_rest | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:castle | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| backdrop:castle:far | bg_castle_far (Castle Far Layer) | 0 |
| backdrop:castle:mid | bg_castle_mid (Castle Mid Layer) | 0 |
| backdrop:castle:near | bg_castle_near (Castle Near Layer) | 0 |
| cap:castle | cap_castle (Castle Cap) | 0 |
| landmark:chime_bells | prop_castle_battlement_wall (Battlement Wall) | 11 |
| landmark:owl_perch | prop_castle_battlement_wall (Battlement Wall) | 11 |
| objtype:chest:castle | obj_chest_wood (Wood Chest) | 0 |
| objtype:door:castle | obj_door_wood (Wood Door) | 0 |
| prop:castle:bush | prop_castle_potted_fern (Potted Fern) | 2 |
| prop:castle:container | prop_castle_royal_chest (Royal Chest) | 2 |
| prop:castle:furniture | prop_castle_banquet_table (Banquet Table) | 1 |
| prop:castle:hanging | prop_castle_iron_chandelier (Iron Chandelier) | 1 |
| prop:castle:light | prop_castle_candelabra (Candelabra) | 2 |
| prop:castle:rock | prop_castle_cannon (Cannon) | 2 |
| prop:castle:sign | prop_castle_heraldic_sign (Heraldic Sign) | 2 |
| prop:castle:small | prop_castle_dropped_helmet (Dropped Helmet) | 2 |
| prop:castle:tall | prop_castle_castle_pillar (Castle Pillar) | 2 |
| prop:castle:wall | prop_castle_shield_crest (Shield Crest) | 1 |
| terrain:castle:ground | tex_castle_ground (Castle Ground) | 0 |
| terrain:castle:platform | plat_castle (Castle Platform) | 0 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Wall jump and dash up a giant clock, then defeat the Brass Owl.
Synopsis: You are Whisk, a small clockwork mouse in a red scarf.
Goal: Defeat the Brass Owl in Clock Face.

## Intro
- Defeat the Brass Owl in Clock Face.
- Defeat the Brass Owl in Clock Face.

## Quests
* Defeat Brass Owl (main) (starts by itself)
    1. Defeat Brass Owl    [defeat brass_owl]

## Regions
* Banner: Clock Face: The Brass Owl guards the clock.

## Conversations

## Items
- Spring Boots (ability): Grants a mid-air dash.
- Brass Wings (ability): Grants a double jump.
- Cog Toss (weapon): Throw cogs at the Brass Owl from a distance. Break the Chime Bells with it to drop the Owl's shield.
- Gear Teeth (collectible): Hidden in secret nooks. Find all 4 to complete the Find 4 Gear Teeth quest.
- Oil Drop (heal): Restores your health.
- Brass Pips (currency): Currency.

## Bosses
* Brass Owl, Keeper of the Twelfth Hour
    intro: I am the Brass Owl, Keeper of the Twelfth Hour. Stay off my ground when I charge in a line. Jump over me!
    phase 1 (charge, spikes, leap): Watch my eyes glow before I charge. Jump over me or dash through!
    phase 2 (shield_phase, laser_sweep, slam, summon): Then my shield falls and you can hit me!
    phase 3 (enrage, dash_combo, rain, aimed_burst): The clock ticks faster now. Keep moving and jump the pins!
    defeat: My shield cracks and the clock chimes again. The Clock Face is yours, Whisk.

## Toasts, banners and hints from rules and quests
(none)

## Endings
Win: You defeated the Brass Owl. You won!
Lose: The Brass Owl knocked you off the Clock Face.

## What the comprehension tester saw
Title screen: "Tick Tock Climb" - Wall jump and dash up a giant clock, then defeat the Brass Owl.

Goal shown on the title screen: Defeat the Brass Owl in Clock Face.

Opening lines:
- Defeat the Brass Owl in Clock Face.
- Defeat the Brass Owl in Clock Face.

Quest log: "Defeat Brass Owl"
- step 1: Defeat Brass Owl

No one talks to you at the start.

```

