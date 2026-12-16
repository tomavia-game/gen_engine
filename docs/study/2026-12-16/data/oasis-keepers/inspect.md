# Inspect: Sunward Dunes

|  |  |
|---|---|
| kind | side-view regional (side_linear) |
| view / render / camera | side / 2d / (default) |
| genre (sheet) | action_platformer |
| open family / size | - |
| seed (play page) | 233912469 |
| difficulty / minutes | relaxed / 12 |
| mature / themes | false / - |
| game / job | spimq53fjhxww3kh / 624kdyrfa2dcy72v |
| cost | $0.25 |
| shipped balance | {"sand_jackal.damage":1.25,"thorn_vulture.damage":1.25,"simoom.hp":0.4,"simoom.damage":0.61} |
| tagline | Gather wood, clay and stone to grow your oasis, then dare the dunes and light the Signal Tower. |
| goal | Defeat Simoom in the Signal Tower Dunes. |

Prompt: A survival game in a desert. My caravan is gone and I have found a small oasis. Gather palm wood, clay and stone, craft tools, dig a well and plant date palms and melons, tame a camel to carry more, build mud-brick walls against sandstorms and night jackals, and finally cross the dunes to light the old signal tower.

What the build changed:

- You asked for "Four regions carry you from the oasis to the Signal Tower"; the game has two places: Oasis of the Seven Palms and Signal Tower Dunes, because the playtest could not finish the game with it.
- Places were cut to make the game playable: Claypan Gully and Mudbrick Rise.
- Quests were cut to make the game playable: "Gather Sun Shards for Tilla" and "Bring a Melon to Tub the Camel".
- The characters "Sori" and "Tub" were cut to make the game playable.
- The boss "Gritjaw" was cut to make the game playable.
- The enemy "Spitting Beetle" was cut to make the game playable.
- "Oasis of the Seven Palms" was made simpler to make the game playable: it lost its gauntlet.
- "Signal Tower Dunes" was made simpler to make the game playable: it lost its hazard section and is easier to get through.
- The boss "Simoom" was made easier to make the game playable: its attacks are softer.
- "Burrow Jackal" fights the plain way now: its own moves were removed to make the game playable.
- "Light the Signal Tower" lost 5 steps to make the game playable: "Dig the Old Well with 2 Palm Wood", "Talk to Sori at Sori's Camp", "Build the Mudbrick Wall with 2 Red Clay", "Defeat Gritjaw in Mudbrick Rise", "Use the Tower Altar at the Signal Tower".
- The game is shorter than asked: about 6 minutes for a first play, against the 12 minutes you chose.

## At a glance

- Verify now, static: NOT ok; 1 errors, 6 warnings, 0 code fixes it would apply.
- Verify now, full: NOT ok; 2 errors, 7 warnings; 4/4 playtests won; balance found {"sand_jackal.damage":1.25,"thorn_vulture.damage":1.25,"simoom.hp":0.4,"simoom.damage":0.61} (shipped {"sand_jackal.damage":1.25,"thorn_vulture.damage":1.25,"simoom.hp":0.4,"simoom.damage":0.61}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 66 slots, 1 generated, 0 missing, 2 flagged (shared 2).

## Verify, static only

59 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | checklist.fail |  | brief.checklist[1] | Brief requirement "Four regions carry you from the oasis to the Signal Tower." is not met: 2 regions (need 4). | Change the game so that min_regions (n 4) holds, or revise the requirement. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node rafa_well_done of rafa_talk is never reached from a start or another node. | Link to "rafa_well_done" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node rafa_well_tail of rafa_talk is never reached from a start or another node. | Link to "rafa_well_tail" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[4] | Node rafa_wall_built of rafa_talk is never reached from a start or another node. | Link to "rafa_wall_built" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[5] | Node rafa_tower_lined of rafa_talk is never reached from a start or another node. | Link to "rafa_tower_lined" from a node's next or a choice, add it as a start, or delete it. |
| warn | item.no_use |  | items[1] | Nothing reads red_clay (currency): no shop, gate, objective, condition, rule or recipe uses it, so picking it up does nothing. | Sell something for it in a shop, or make it a collectible the HUD counts. |
| warn | item.no_use |  | items[2] | Nothing reads smooth_stone (currency): no shop, gate, objective, condition, rule or recipe uses it, so picking it up does nothing. | Sell something for it in a shop, or make it a collectible the HUD counts. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

15599 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 233912469 | mid | won | 166.3 | 0 | light_the_signal_tower |  |
| 233912469 | mid | won | 166.3 | 0 | light_the_signal_tower |  |
| 233912469 | mid | won | 14 | 0 | light_the_signal_tower |  |
| 233912469 | low | won | 332.6 | 1 | light_the_signal_tower |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | checklist.fail |  | brief.checklist[1] | Brief requirement "Four regions carry you from the oasis to the Signal Tower." is not met: 2 regions (need 4). | Change the game so that min_regions (n 4) holds, or revise the requirement. |
| error | inject.quest_stage |  | quests[0].stages[1] | From the situation where it begins, stage 2 of light_the_signal_tower ("Defeat Simoom") did not complete: time; the player ended at region signal_tower_dunes at x 116.8, y 31.4. | Make the stage's target reachable from where the previous stage leaves the player. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node rafa_well_done of rafa_talk is never reached from a start or another node. | Link to "rafa_well_done" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node rafa_well_tail of rafa_talk is never reached from a start or another node. | Link to "rafa_well_tail" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[4] | Node rafa_wall_built of rafa_talk is never reached from a start or another node. | Link to "rafa_wall_built" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[5] | Node rafa_tower_lined of rafa_talk is never reached from a start or another node. | Link to "rafa_tower_lined" from a node's next or a choice, add it as a start, or delete it. |
| warn | item.no_use |  | items[1] | Nothing reads red_clay (currency): no shop, gate, objective, condition, rule or recipe uses it, so picking it up does nothing. | Sell something for it in a shop, or make it a collectible the HUD counts. |
| warn | item.no_use |  | items[2] | Nothing reads smooth_stone (currency): no shop, gate, objective, condition, rule or recipe uses it, so picking it up does nothing. | Sell something for it in a shop, or make it a collectible the HUD counts. |
| warn | human.waves_hard |  | regions[1].waves | signal_tower_dunes's waves are too hard for a relaxed game: the newcomer profile met 4 of its 4 waves (2, 3, 3, 5 enemies), fell 1 times in them and lost 44% of its health in a late wave (a relaxed game allows 0.5 falls and 30%). | Lower signal_tower_dunes's difficulty, its wave count, or the power tiers of its enemy mix, or lengthen its wave time. |
| info | playtest.region_trivial |  | regions[0] | oasis_of_the_seven_palms cost the mid-skill bot almost nothing (0% health in 75s). | Raise oasis_of_the_seven_palms's difficulty or add a gauntlet or ambush beat if it should threaten the player. |
| info | balance.applied |  |  | Auto-balance multipliers: sand_jackal.damage x1.25, thorn_vulture.damage x1.25. |  |
| info | human.balanced |  | bosses[0] | For the newcomer profile simoom was hard (won by 0% of seeds, usual try 4, 0s); now health x0.4, damage x0.61: won by 100%, usual try 1, 32.2s. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 233912469): 2 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| oasis_of_the_seven_palms | oasis_of_the_seven_palms | side | 201x40 | 0 | pickup 3, object 8, npc 2, enemy 3 |
| signal_tower_dunes | signal_tower_dunes | side | 224x40 | 2 | pickup 4, enemy 15, object 5, boss 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Oasis of the Seven Palms (oasis_of_the_seven_palms) START | side_linear / desert | 2 | signal_tower_dunes | sand_jackal 3, thorn_vulture 2 |  | the_old_well, rafas_palm_shade | intro > treasure > npc > platforming > treasure > treasure > rest > shop > treasure > landmark > treasure > exit |
| Signal Tower Dunes (signal_tower_dunes) | side_linear / ruins | 5 | oasis_of_the_seven_palms | storm_wisp 3, burrow_jackal 2, mudback_brute 1.5 | simoom | signal_tower, storm_steps | intro > platforming > rest > landmark > landmark > waves > boss |

## Quests

### Defeat Simoom (light_the_signal_tower)

main quest, starts by itself.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk rafa | Talk to Rafa | Talk to Rafa at Rafa's Palm Shade in Oasis of the Seven Palms. | Rafa (oasis_of_the_seven_palms 59,27) |  |  |
| 2 | defeat simoom | Defeat Simoom | Defeat Simoom in the Signal Tower Dunes. Take the exit at the right end of Oasis of the Seven Palms. | the way to the Signal Tower Dunes (oasis_of_the_seven_palms 201,25) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Simoom (simoom) | The Storm at the Tower | signal_tower_dunes | 1 | hover | 1 (to 67%): fan p1s1, charge p1s2, spikes p1s1; 2 (to 33%): slam p2s1, rain p1s2, summon p1s1; 3 (to 0%): enrage p1s1, spiral p2s2, dash_combo p2s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Sand Jackal (sand_jackal) | chaser | 1 / 3 / 1 | none |  | oasis_of_the_seven_palms |
| Thorn Vulture (thorn_vulture) | flyer | 1 / 2 / 2 | none |  | oasis_of_the_seven_palms |
| Burrow Jackal (burrow_jackal) | ambusher | 2 / 3 / 2 | none |  | signal_tower_dunes |
| Mudback Brute (mudback_brute) | brute | 3 / 1 / 4 | none |  | signal_tower_dunes |
| Storm Wisp (storm_wisp) | orbiter | 2 / 4 / 1 | electric |  | signal_tower_dunes |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Rafa (rafa) | mentor | Oasis of the Seven Palms | rafa_talk |  |  |
| Tilla (tilla) | shopkeeper | Oasis of the Seven Palms | tilla_talk | melon 3, heart_charm 10 |  |

## Assets

66 slots, 1 generated, 0 missing, 2 flagged (shared 2). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:sand_jackal | Sand Jackal | enm_desert_jackal (Desert Jackal) | library |  | 23.4 | enm_desert_jackal 23.4 | shared with enemy:burrow_jackal |
| enemy:burrow_jackal | Burrow Jackal | enm_desert_jackal (Desert Jackal) | library |  | 9.4 | enm_burrow_mound 10.6 | shared with enemy:sand_jackal |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Kessa | chr_desert_nomad (Desert Nomad) | library |  | 7.7 |
| enemy:thorn_vulture | Thorn Vulture | enm_vulture (Vulture) | library |  | 16.4 |
| enemy:mudback_brute | Mudback Brute | gen:enemy:mudback_brute (Heavy grey lizard with a cracked mud-plate shell and a club ) | generated |  |  |
| enemy:storm_wisp | Storm Wisp | enm_dust_devil (Dust Devil) | library |  | 9.9 |
| boss:simoom | Simoom | bos_letter_swarm (Letter Swarm) | library | 10 | 5.2 |
| npc:rafa | Rafa | npc_mole_digger (Mole Digger) | library |  | 3.6 |
| npc:tilla | Tilla | chr_fb_saloon_keeper (Saloon Keeper) | library |  | 9.9 |
| item:palm_wood | Palm Wood | itm_fibre_bundle (Fibre Bundle) | library |  | 14.1 |
| item:red_clay | Red Clay | itm_clay_ball (Clay Ball) | library | -6 | 12.3 |
| item:smooth_stone | Smooth Stone | itm_stone_chunk (Stone Chunk) | library |  | 6.6 |
| item:sand_stride_boots | Sand Stride Boots | itm_dash_boots (Dash Boots) | library | 15 | 3.8 |
| item:melon | Melon | itm_melon_bomb (Melon Bomb) | library |  | 13.5 |
| item:sun_shard | Sun Shard | itm_comet_shard (Comet Shard) | library | -5 | 7 |
| item:heart_charm | Heart Charm | itm_heart_container (Heart Container) | library | 18 | 5.2 |
| weapon:palm_saber | Palm Saber | wpn_pirate_cutlass (Pirate Cutlass) | library | 4 | 2.2 |
| weapon:sun_spear | Sun Spear | wpn_spear (Spear) | library |  | 6.1 |

### World slots (48 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_desert_nomad (Desert Nomad) | 0 |
| proj:storm_wisp | prj_lightning_orb (Lightning Orb) | 3 |
| proj:simoom | prj_fireball (Fireball) | 3 |
| portrait:rafa | npc_mole_digger (Mole Digger) | 0 |
| portrait:tilla | chr_fb_saloon_keeper (Saloon Keeper) | 0 |
| object:palm_pickup | obj_pickup_wood (Wood Pickup) | 0 |
| objtype:pickup:desert | obj_pickup_wood (Wood Pickup) | 0 |
| object:palm_crate | prop_beach_crate (Crate) | 11 |
| objtype:breakable:desert | obj_breakable_wood (Wood Breakable) | 0 |
| backdrop:desert:far | bg_desert_far (Desert Far Layer) | 0 |
| backdrop:desert:mid | bg_desert_mid (Desert Mid Layer) | 0 |
| backdrop:desert:near | bg_desert_near (Desert Near Layer) | 0 |
| backdrop:ruins:far | bg_ruins_far (Ruins Far Layer) | 0 |
| backdrop:ruins:mid | bg_ruins_mid (Ruins Mid Layer) | 0 |
| backdrop:ruins:near | bg_ruins_near (Ruins Near Layer) | 0 |
| cap:desert | cap_desert (Desert Cap) | 0 |
| cap:ruins | cap_ruins (Ruins Cap) | 0 |
| landmark:rafas_palm_shade | prop_stone_well_2 (Stone Well) | 11 |
| landmark:signal_tower | prop_ruins_ruined_tower (Ruined Tower) | 0 |
| landmark:storm_steps | prop_poi_buried_statue_head (Buried Statue Head) | 11 |
| landmark:the_old_well | prop_stone_well_2 (Stone Well) | 0 |
| objtype:checkpoint:desert | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:ruins | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:chest:desert | obj_chest_wood (Wood Chest) | 0 |
| objtype:door:ruins | obj_door_wood (Wood Door) | 0 |
| prop:desert:bush | prop_desert_agave (Agave) | 2 |
| prop:desert:container | prop_desert_clay_urn (Clay Urn) | 2 |
| prop:desert:hanging | prop_desert_hanging_chimes (Hanging Chimes) | 1 |
| prop:desert:light | prop_desert_brass_lamp (Brass Lamp) | 2 |
| prop:desert:rock | prop_desert_ox_skull_rock (Ox Skull Rock) | 2 |
| prop:desert:sign | prop_desert_desert_signpost (Desert Signpost) | 1 |
| prop:desert:small | prop_desert_desert_flowers (Desert Flowers) | 2 |
| prop:desert:structure | prop_desert_desert_tent (Desert Tent) | 11 |
| prop:desert:tall | prop_desert_date_palm (Date Palm) | 3 |
| prop:desert:wall | prop_mud_brick_wall (Mud-Brick Wall) | 2 |
| prop:ruins:bush | prop_ruins_rubble_bush (Rubble Bush) | 2 |
| prop:ruins:container | prop_ruins_amphora (Amphora) | 2 |
| prop:ruins:hanging | prop_ruins_broken_chain (Broken Chain) | 1 |
| prop:ruins:light | prop_ruins_ancient_brazier (Ancient Brazier) | 2 |
| prop:ruins:rock | prop_ruins_fallen_column (Fallen Column) | 2 |
| prop:ruins:sign | prop_ruins_ancient_tablet (Ancient Tablet) | 1 |
| prop:ruins:small | prop_ruins_broken_tiles (Broken Tiles) | 2 |
| prop:ruins:structure | prop_poi_crater_ruin (Crater Ruin) | 11 |
| prop:ruins:tall | prop_ruins_ancient_tree (Ancient Tree) | 2 |
| terrain:desert:ground | tex_desert_ground (Desert Ground) | 0 |
| terrain:desert:platform | plat_desert (Desert Platform) | 0 |
| terrain:ruins:ground | tex_ruins_ground (Ruins Ground) | 0 |
| terrain:ruins:platform | plat_ruins (Ruins Platform) | 0 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Gather wood, clay and stone to grow your oasis, then dare the dunes and light the Signal Tower.
Synopsis: You are Kessa, a caravan scout the storm left behind at a lonely oasis. Gather Palm Wood, Red Clay and Smooth Stone to rebuild the oasis, then cross the dunes and light the Signal Tower. Simoom, the living dust devil, is hoarding the light.
Goal: Defeat Simoom in the Signal Tower Dunes.

## Intro
- Talk to Rafa at Rafa's Palm Shade.

## Quests
* Defeat Simoom (main) (starts by itself)
    1. Talk to Rafa    [talk rafa]
    2. Defeat Simoom    [defeat simoom]

## Regions
* Banner: Oasis of the Seven Palms: watch for Sand Jackals and Thorn Vultures.
* Banner: Signal Tower Dunes: Simoom waits at the top of the Signal Tower.

## Conversations
### Rafa (mentor, Oasis of the Seven Palms)
  entry [default] -> rafa_first
  rafa_first: Rafa: Defeat Simoom in the Signal Tower Dunes. Scout, the Old Well is dry and the palms are thirsty. Use the Old Well in this oasis; bring Palm Wood from the palms to pay for the digging.
  rafa_about: Rafa: I lost my caravan to that storm too. Digging keeps my hands busy and my mind quiet.
  rafa_well_done: Rafa: Defeat Simoom in the Signal Tower Dunes.
  rafa_well_tail: Rafa: Red Clay from the gully pays for the wall.
  rafa_wall_built: Rafa: The wall stands.
  rafa_tower_lined: Rafa: The tower is lined and Simoom nests on top of it. My caravan will see that light from far off.
### Tilla (shopkeeper, Oasis of the Seven Palms) sells: Melon 3, Heart Charm 10
  entry [default] -> tilla_shop
  tilla_shop: Tilla: Tilla's basket has Melons and Heart Charms. A Melon heals you. A Heart Charm makes you stronger.
  tilla_basket: Tilla: The seed basket is open too, dear. What should the oasis grow?
      > "Plant date palms" {toast}
      > "Plant melons" {grant_upgrade extra_heart, toast}
  tilla_palms: Tilla: Melons and Heart Charms are still for sale: a Melon heals you, a Heart Charm makes you stronger. Your date palms shield you from the storm in the dunes.
  tilla_melons: Tilla: Melons and Heart Charms are still for sale: a Melon heals you, a Heart Charm makes you stronger. The extra heart from your melons stays with you.

## Items
- Palm Wood (currency): Palm Wood.
- Red Clay (currency): Red Clay.
- Smooth Stone (currency): Smooth Stone.
- Sand Stride Boots (ability): Grants dash.
- Melon (heal): Restores health when eaten. Tub the camel will follow one anywhere.
- Sun Shard (collectible): Collect all 5 Sun Shards to earn an extra heart from Tilla.
- Heart Charm (upgrade): Adds one extra heart. Tilla sells it at her stall in the Oasis of the Seven Palms.

## Upgrades
- Extra Heart: Adds one heart of health.
- Keen Edge: Your saber and spear hit harder.
- Quick Step: Your dash recharges faster.
- Deep Pockets: You pull in pickups from farther away.

## Bosses
* Simoom, The Storm at the Tower
    intro: You brought a saber to a storm? I scattered your caravan, and I will scatter you!
    phase 1 (fan, charge, spikes): My wind blades fan out at you. Dash sideways, then close in while I rest!
    phase 2 (slam, rain, summon): I call the lightning down. Watch the marked spots and keep moving!
    phase 3 (enrage, spiral, dash_combo): Enough! My whirl dashes three times. Dodge on each tell, strike between!
    defeat: The wind drops. The Signal Tower stands clear, and your caravan can see its light.

## Toasts, banners and hints from rules and quests
(none)

## Endings
Win: You defeated Simoom. You won!
Lose: Simoom's storm threw you off the Storm Steps. Dash when it charges and jump its spikes, then climb back up.

## What the comprehension tester saw
Title screen: "Sunward Dunes" - Gather wood, clay and stone to grow your oasis, then dare the dunes and light the Signal Tower.

Goal shown on the title screen: Defeat Simoom in the Signal Tower Dunes.

Opening lines:
- Talk to Rafa at Rafa's Palm Shade.

Quest log: "Defeat Simoom"
- step 1: Talk to Rafa
- step 2: Defeat Simoom

Your first conversation (with Rafa):
Rafa: Defeat Simoom in the Signal Tower Dunes. Scout, the Old Well is dry and the palms are thirsty. Use the Old Well in this oasis; bring Palm Wood from the palms to pay for the digging.
Rafa: I lost my caravan to that storm too. Digging keeps my hands busy and my mind quiet.

```

