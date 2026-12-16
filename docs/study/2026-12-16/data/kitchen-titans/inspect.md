# Inspect: Ladle and Lid

|  |  |
|---|---|
| kind | side-view regional (side_arena) |
| view / render / camera | side / 2d / (default) |
| genre (sheet) | action_platformer |
| open family / size | - |
| seed (play page) | 183261282 |
| difficulty / minutes | tough / 7 |
| mature / themes | false / - |
| game / job | 8wt9e8n4v6ucvmqg / s8vwieptvsxbbdtx |
| cost | $0.30 |
| shipped balance | {"dough_golem.hp":2.5,"dough_golem.damage":0.51} |
| tagline | Block with your pot lid, swing your ladle, and beat three giant kitchen monsters. |
| goal | Defeat the Grand Souffle in the Grand Oven. |

Prompt: Just boss fights, one after another. I am a tiny line cook with a ladle and a pot lid shield fighting giant kitchen monsters: the Dough Golem, the Kettle Hydra and at last the Grand Soufflé. Each boss has clear attacks I can learn to dodge, and I pick one new utensil power after each win.

What the build changed:

- You asked for "Fight three giant kitchen monsters, one after another, with no walking between them"; the boss is Grand Souffle, because the playtest could not finish the game with it.
- You asked for "Potwasher Odd sells Health Pies between courses at the sink"; the game has no shop, because the playtest could not finish the game with it.
- You asked for "At the sink, blaming Chef Gristle or taking the blame changes the final oven"; no conversation in the game offers a choice, because the playtest could not finish the game with it.
- Places were cut to make the game playable: The Boiling Hall and The Dish Pit.
- A quest was cut to make the game playable: "Bring Odd the 3 Recipe Cards".
- The character "Potwasher Odd" was cut to make the game playable.
- The boss "Kettle Hydra" was cut to make the game playable.
- "The Pantry Pit" was made simpler to make the game playable: it lost its 2 lessons.
- "The Grand Oven" was made simpler to make the game playable: it lost its ambush and is easier to get through.
- The boss "Dough Golem" was made easier to make the game playable: it has less health and its attacks are softer.
- The boss "Grand Souffle" was made easier to make the game playable: its attacks are softer.
- "Sauce Slinger" and "Lid Lurker" fight the plain way now: their own moves were removed to make the game playable.

## At a glance

- Verify now, static: NOT ok; 3 errors, 8 warnings, 0 code fixes it would apply.
- Verify now, full: NOT ok; 3 errors, 9 warnings; 2/3 playtests won; balance found {"dough_golem.hp":2.5,"dough_golem.damage":0.51} (shipped {"dough_golem.hp":2.5,"dough_golem.damage":0.51}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 75 slots, 2 generated, 0 missing, 5 flagged (poor match 5).

## Verify, static only

56 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | checklist.fail |  | brief.checklist[0] | Brief requirement "Fight three giant kitchen monsters, one after another, with no walking between them." is not met: 2 placed bosss (need 3). | Change the game so that has_boss (n 3) holds, or revise the requirement. |
| error | checklist.fail |  | brief.checklist[5] | Brief requirement "Potwasher Odd sells Health Pies between courses at the sink." is not met: 0 shopkeepers (need 1). | Change the game so that has_shop (n 1) holds, or revise the requirement. |
| error | checklist.fail |  | brief.checklist[6] | Brief requirement "At the sink, blaming Chef Gristle or taking the blame changes the final oven." is not met: 0 dialogue node with a choices (need 1). | Change the game so that has_choice (n 1) holds, or revise the requirement. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node gristle_repeat of chef_gristle_intro is never reached from a start or another node. | Link to "gristle_repeat" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node gristle_after of chef_gristle_intro is never reached from a start or another node. | Link to "gristle_after" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[1].nodes[2] | Node tam_repeat of taster_tam_oven is never reached from a start or another node. | Link to "tam_repeat" from a node's next or a choice, add it as a start, or delete it. |
| warn | item.unobtainable |  | items[5] | Nothing gives the player deep_pot: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[6] | Nothing gives the player quick_whisk: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[7] | Nothing gives the player extra_heart: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.no_use |  | items[1] | Nothing reads golden_crumb (currency): no shop, gate, objective, condition, rule or recipe uses it, so picking it up does nothing. | Sell something for it in a shop, or make it a collectible the HUD counts. |
| warn | text.promise_unkept |  | items[3].desc | "Chef Gristle gives them to you after you beat the Dough Golem." names "Chef Gristle" as where Whisk Boots comes from, but find it in a chest in the Pantry Pit. | Rewrite it as "Find it in a chest in the Pantry Pit.". |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

5785 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 183261282 | mid | won | 118.4 | 1 | hold_the_line |  |
| 183261282 | mid | softlock | 75.8 | 0 |  | the_pantry_pit 60.3,21: hold_the_line stage 2: Defeat Grand Souffle: defeat grand_souffle: cannot reach the_pantry_pit 171.5,20.0: no jump route from the ledge at x 57-61, y 21 to 171.5,20.0 within the jump envelope (max climb 3.6, max gap 9.8) |
| 183261282 | high | won | 251 | 2 | hold_the_line |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | checklist.fail |  | brief.checklist[0] | Brief requirement "Fight three giant kitchen monsters, one after another, with no walking between them." is not met: 2 placed bosss (need 3). | Change the game so that has_boss (n 3) holds, or revise the requirement. |
| error | checklist.fail |  | brief.checklist[5] | Brief requirement "Potwasher Odd sells Health Pies between courses at the sink." is not met: 0 shopkeepers (need 1). | Change the game so that has_shop (n 1) holds, or revise the requirement. |
| error | checklist.fail |  | brief.checklist[6] | Brief requirement "At the sink, blaming Chef Gristle or taking the blame changes the final oven." is not met: 0 dialogue node with a choices (need 1). | Change the game so that has_choice (n 1) holds, or revise the requirement. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[2] | Node gristle_repeat of chef_gristle_intro is never reached from a start or another node. | Link to "gristle_repeat" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[0].nodes[3] | Node gristle_after of chef_gristle_intro is never reached from a start or another node. | Link to "gristle_after" from a node's next or a choice, add it as a start, or delete it. |
| warn | dialogue.unreachable_node |  | dialogues[1].nodes[2] | Node tam_repeat of taster_tam_oven is never reached from a start or another node. | Link to "tam_repeat" from a node's next or a choice, add it as a start, or delete it. |
| warn | item.unobtainable |  | items[5] | Nothing gives the player deep_pot: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[6] | Nothing gives the player quick_whisk: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[7] | Nothing gives the player extra_heart: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.no_use |  | items[1] | Nothing reads golden_crumb (currency): no shop, gate, objective, condition, rule or recipe uses it, so picking it up does nothing. | Sell something for it in a shop, or make it a collectible the HUD counts. |
| warn | text.promise_unkept |  | items[3].desc | "Chef Gristle gives them to you after you beat the Dough Golem." names "Chef Gristle" as where Whisk Boots comes from, but find it in a chest in the Pantry Pit. | Rewrite it as "Find it in a chest in the Pantry Pit.". |
| warn | human.waves_thin |  | regions[0].waves | the_pantry_pit's waves are thin for a tough game: the practised profile met 3 of its 3 waves (3, 4, 3 enemies) and cleared the late ones in 35% of their 20 s, losing 0% of its health (a tough game wants at least 50% of the time or 10% of the health). | Raise the_pantry_pit's difficulty or size so each wave brings more enemies, give its enemy mix tougher kinds for the later waves (higher toughness tiers enter as the waves go on), or shorten its wave time. |
| info | human.balanced |  | bosses[0] | For the practised profile dough_golem was outside its time window (won by 100% of seeds, usual try 2, 21.1s); now health x2.5, damage x0.51: won by 100%, usual try 2, 47.6s. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 183261282): 2 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| the_pantry_pit | the_pantry_pit | side | 172x32 | 2 | npc 1, object 11, enemy 12, boss 1 |
| the_grand_oven | the_grand_oven | side | 152x32 | 2 | npc 1, object 6, boss 2 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| The Pantry Pit (the_pantry_pit) START | side_arena / dungeon | 5 | the_grand_oven | crumb_biter 3, whisk_wisp 2 | dough_golem | the_flour_ring, the_utensil_rack | intro > npc > rest > landmark > treasure > treasure > landmark > waves > boss > exit |
| The Grand Oven (the_grand_oven) | side_arena / temple | 8 | the_pantry_pit | bread_brute 2, lid_lurker 2, sauce_slinger 1.5, potato_popper 1.5 | grand_souffle | the_proofing_stone, the_serving_hatch | intro > npc > rest > landmark > gauntlet > landmark > boss |

## Quests

### Defeat Grand Souffle (hold_the_line)

main quest, starts by itself.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk chef_gristle | Talk to Chef Gristle | Talk to Chef Gristle in the Pantry Pit. | Chef Gristle (the_pantry_pit 20,22) |  |  |
| 2 | defeat grand_souffle | Defeat Grand Souffle | Defeat the Grand Souffle in the Grand Oven. Take the exit at the right end of the Pantry Pit. | the way to the Grand Oven (the_pantry_pit 172,20) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Dough Golem (dough_golem) | The Unrisen | the_pantry_pit | 1 | stalk | 1 (to 67%): sweep_melee p1s1, fan p1s1; 2 (to 33%): slam p1s1, charge p1s1; 3 (to 0%): fan p1s1, slam p1s1, charge p1s1 |
| Grand Souffle (grand_souffle) | The Last Course | the_grand_oven | 1 | hover | 1 (to 67%): fan p1s1, ring p1s1, sweep_melee p1s1; 2 (to 33%): slam p1s1, rain p1s1; 3 (to 0%): dash_combo p1s1, teleport_strike p1s1, spiral p1s1 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Crumb Biter (crumb_biter) | swarm | 1 / 4 / 1 | none |  | the_pantry_pit |
| Whisk Wisp (whisk_wisp) | flyer | 2 / 3 / 2 | none |  | the_pantry_pit |
| Sauce Slinger (sauce_slinger) | shooter | 2 / 2 / 3 | none |  | the_grand_oven |
| Potato Popper (potato_popper) | exploder | 2 / 3 / 4 | fire |  | the_grand_oven |
| Bread Brute (bread_brute) | brute | 3 / 2 / 4 | none |  | the_grand_oven |
| Lid Lurker (lid_lurker) | shielded | 3 / 2 / 3 | none |  | the_grand_oven |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Chef Gristle (chef_gristle) | mentor and quest giver | The Pantry Pit | chef_gristle_intro |  |  |
| Taster Tam (taster_tam) | comic relief and hint giver | The Grand Oven | taster_tam_oven |  |  |

## Assets

75 slots, 2 generated, 0 missing, 5 flagged (poor match 5). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:crumb_biter | Crumb Biter | enm_aphid (Aphid) | library | -26 | 1.9 | enm_shell_snail 6.6 | poor match (library has enm_shell_snail at 6.6) |
| enemy:sauce_slinger | Sauce Slinger | enm_boiler_bot (Boiler Bot) | library |  | 1.8 | enm_sand_worm 5.4 | poor match (library has enm_sand_worm at 5.4) |
| enemy:potato_popper | Potato Popper | enm_bomb_bot (Fuse Bot) | library |  | 0.8 | enm_posse_deputy 5.9 | poor match (library has enm_posse_deputy at 5.9) |
| enemy:bread_brute | Bread Brute | enm_steam_giant (Steam Giant) | library | 10 | 0.8 | enm_ice_troll 2.2 | poor match (library has enm_ice_troll at 2.2) |
| enemy:lid_lurker | Lid Lurker | enm_inkpot (Inkpot Creature) | library |  | 1.7 | enm_cactus_walker 8.8 | poor match (library has enm_cactus_walker at 8.8) |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Pip | chr_line_cook (Tiny Line Cook) | library |  | 13.9 |
| enemy:whisk_wisp | Whisk Wisp | enm_flame_wisp (Flame Wisp) | library |  | 11.2 |
| boss:dough_golem | Dough Golem | bos_dough_golem (Dough Golem) | library |  | 18.3 |
| boss:grand_souffle | Grand Souffle | bos_grand_souffle (Grand Souffle) | library |  | 5.3 |
| npc:chef_gristle | Chef Gristle | chr_chef (Chef Hero) | library |  | 2.6 |
| npc:taster_tam | Taster Tam | npc_raincoat_boy (Raincoat Boy) | library |  | 2.2 |
| item:health_pie | Health Pie | itm_pie (Pie) | library |  | 5.8 |
| item:golden_crumb | Golden Crumb | itm_red_gem (Red Gem) | library | 36 | 4.6 |
| item:recipe_card | Recipe Card | itm_trading_card (Trading Card) | library |  | 6.5 |
| item:whisk_boots | Whisk Boots | itm_iron_boots (Iron Boots) | library |  | 5.4 |
| item:heavy_ladle | Heavy Ladle | itm_soup_ladle (Soup Ladle) | library |  | 11.1 |
| item:deep_pot | Deep Pot | itm_fire_pot (Fire Pot) | library |  | 6.6 |
| item:quick_whisk | Quick Whisk | itm_wire_whisk (Wire Whisk) | library |  | 18.2 |
| item:extra_heart | Extra Heart | itm_pie (Pie) | library |  | 9.6 |
| weapon:ladle | Ladle | gen:weapon:ladle (Ladle long wooden ladle, chipped handle, wide bowl head, dri) | generated |  |  |
| weapon:pot_lid | Pot Lid | gen:weapon:pot_lid (Pot Lid dented tin pot lid, wooden knob handle, spiral scrat) | generated |  |  |

### World slots (54 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_line_cook (Tiny Line Cook) | 0 |
| proj:sauce_slinger | prj_rock (Rock) | 3 |
| proj:dough_golem | prj_rock (Rock) | 3 |
| proj:grand_souffle | prj_rock (Rock) | 3 |
| portrait:chef_gristle | chr_chef (Chef Hero) | 0 |
| portrait:taster_tam | npc_raincoat_boy (Raincoat Boy) | 0 |
| proj:pot_lid | prj_fire_pot_shot (Fire Pot Shot) | 3 |
| object:pantry_sign | obj_sign_crypt (Bone Sign) | 2 |
| objtype:sign:dungeon | obj_sign_crypt (Bone Sign) | 2 |
| object:pantry_checkpoint | obj_checkpoint_crypt (Bone Checkpoint) | 0 |
| objtype:checkpoint:dungeon | obj_checkpoint_crypt (Bone Checkpoint) | 0 |
| object:utensil_rack_chest | obj_chest_crypt (Bone Chest) | 0 |
| objtype:chest:dungeon | obj_chest_crypt (Bone Chest) | 0 |
| object:pantry_recipe_chest | obj_chest_crypt (Bone Chest) | 0 |
| object:oven_checkpoint | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:temple | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| backdrop:dungeon:far | bg_dungeon_far (Dungeon Far Layer) | 0 |
| backdrop:dungeon:mid | bg_dungeon_mid (Dungeon Mid Layer) | 0 |
| backdrop:dungeon:near | bg_dungeon_near (Dungeon Near Layer) | 0 |
| backdrop:temple:far | bg_temple_far (Temple Far Layer) | 0 |
| backdrop:temple:mid | bg_temple_mid (Temple Mid Layer) | 0 |
| backdrop:temple:near | bg_temple_near (Temple Near Layer) | 0 |
| cap:dungeon | cap_dungeon (Dungeon Cap) | 0 |
| cap:temple | cap_temple (Temple Cap) | 0 |
| landmark:the_flour_ring | prop_dungeon_stone_block (Stone Block) | 0 |
| landmark:the_proofing_stone | prop_temple_offering_stone (Offering Stone) | 11 |
| landmark:the_serving_hatch | prop_temple_bell_tower (Bell Tower) | 11 |
| landmark:the_utensil_rack | prop_dungeon_hanging_chains (Hanging Chains) | 11 |
| objtype:door:dungeon | obj_door_crypt (Bone Door) | 0 |
| objtype:door:temple | obj_door_wood (Wood Door) | 0 |
| prop:dungeon:bush | prop_dungeon_dungeon_weeds (Dungeon Weeds) | 2 |
| prop:dungeon:container | prop_dungeon_dungeon_barrel (Dungeon Barrel) | 2 |
| prop:dungeon:furniture | prop_dungeon_jailer_table (Jailer Table) | 1 |
| prop:dungeon:hanging | prop_dungeon_hanging_chains (Hanging Chains) | 1 |
| prop:dungeon:light | prop_dungeon_candle_stub (Candle Stub) | 2 |
| prop:dungeon:rock | prop_dungeon_brick_rubble (Brick Rubble) | 2 |
| prop:dungeon:sign | prop_dungeon_cell_plaque (Cell Plaque) | 1 |
| prop:dungeon:small | prop_dungeon_bones (Bones) | 2 |
| prop:dungeon:tall | prop_dungeon_dungeon_pillar (Dungeon Pillar) | 2 |
| prop:dungeon:wall | prop_dungeon_wall_shackles (Wall Shackles) | 1 |
| prop:temple:bush | prop_temple_bonsai_pot (Bonsai Pot) | 2 |
| prop:temple:container | prop_temple_fruit_offering (Fruit Offering) | 2 |
| prop:temple:furniture | prop_temple_prayer_cushions (Prayer Cushions) | 1 |
| prop:temple:hanging | prop_temple_temple_bells (Temple Bells) | 1 |
| prop:temple:light | prop_temple_candle_stand (Candle Stand) | 2 |
| prop:temple:rock | prop_temple_fallen_bell (Fallen Bell) | 2 |
| prop:temple:sign | prop_temple_prayer_plaque (Prayer Plaque) | 1 |
| prop:temple:small | prop_temple_incense_sticks (Incense Sticks) | 2 |
| prop:temple:tall | prop_temple_carved_pillar (Carved Pillar) | 2 |
| prop:temple:wall | prop_temple_carved_mural (Carved Mural) | 1 |
| terrain:dungeon:ground | tex_dungeon_ground (Dungeon Ground) | 0 |
| terrain:dungeon:platform | plat_dungeon (Dungeon Platform) | 0 |
| terrain:temple:ground | tex_temple_ground (Temple Ground) | 0 |
| terrain:temple:platform | plat_temple (Temple Platform) | 0 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Block with your pot lid, swing your ladle, and beat three giant kitchen monsters.
Synopsis: You are Pip, a tiny line cook in a tall hat. Chef Gristle left the feast in the oven too long, and three giant kitchen monsters now guard it. Block their cooking with your pot lid, send it back at them, and finish each course with your ladle.
Goal: Defeat the Grand Souffle in the Grand Oven.

## Intro
- Talk to Chef Gristle at the Flour Ring.

## Quests
* Defeat Grand Souffle (main) (starts by itself)
    1. Talk to Chef Gristle    [talk chef_gristle]
    2. Defeat Grand Souffle    [defeat grand_souffle]

## Regions
* Banner: The Pantry Pit: the Dough Golem guards the Flour Ring.
    sign: Block with your pot lid when a boss glows. A good block sends its food back.
* Banner: The Grand Oven: the Grand Souffle guards the Serving Hatch.

## Conversations
### Chef Gristle (mentor and quest giver, The Pantry Pit)
  entry [default] -> gristle_first
  gristle_first: Chef Gristle: Defeat the Grand Souffle in the Grand Oven. Defeat the Dough Golem in The Pantry Pit, past the Flour Ring. Block its sticky buns with your pot lid and they bounce back. Then swing your ladle!
  gristle_tip: Chef Gristle: The Flour Ring is flat and wide, so keep moving. When the Golem punches the floor, jump. Then swing your ladle three times.
  gristle_repeat: Chef Gristle: The Dough Golem is still in the Pantry Pit, rolling dough waves at you. Block one with your lid and it flies right back.
  gristle_after: Chef Gristle: You sent the Dough Golem back to the bowl! Dash past the steam.
### Taster Tam (comic relief and hint giver, The Grand Oven)
  entry [default] -> tam_first
  tam_first: Taster Tam: The Grand Souffle waits here in the Grand Oven. Be ready. It leaps high and lands where its shadow is, so watch the floor, not the crust.
  tam_tip: Taster Tam: When it throws sugar volleys, hold your pot lid up. A timed block sends the sugar right back at it. I want a bite of it after.
  tam_repeat: Taster Tam: The Souffle is still up there, Cook. Watch its shadow on the floor to know where it lands. Then block its sugar volleys.

## Items
- Health Pie (heal): Restores one heart.
- Golden Crumb (currency): Currency. Bosses drop crumbs and piles hide in the arenas.
- Recipe Card (collectible): Collectible. Find all 3, one per arena, and Odd trades the set for a heart.
- Whisk Boots (ability): Lets you dash. Chef Gristle gives them to you after you beat the Dough Golem.
- Heavy Ladle (upgrade): Upgrade from the Utensil Rack. Your ladle swings hit harder.
- Deep Pot (upgrade): Upgrade from the Utensil Rack. Raises your max health.
- Quick Whisk (upgrade): Upgrade from the Utensil Rack. Makes your ladle swings quicker.
- Extra Heart (upgrade): (no description)

## Upgrades
- Heavy Ladle: Your ladle hits harder. Each swing does more damage.
- Deep Pot: You can take one more hit before you fall.
- Quick Whisk: You swing faster, so you can punish a boss opening with more hits.
- Extra Heart: Adds one heart to your health bar.

## Bosses
* Dough Golem, The Unrisen
    intro: The Unrisen rolls forward. Block my sticky buns and send them back to me!
    phase 1 (sweep_melee, fan): I punch the floor up close! Jump my dough wave, then hit me while I puff.
    phase 2 (slam, charge): Now I roll! When I wind up, jump over me as I charge across the Flour Ring.
    phase 3 (fan, slam, charge): Last rise! I puff before every swing, so block early and punish after.
    defeat: I'm flat as a pancake. Take the Whisk Boots and rise to the next hall.
* Grand Souffle, The Last Course
    intro: I rise for the last course! Block my sugar volleys and send them back at me.
    phase 1 (fan, ring, sweep_melee): I fan sugar at you, then swing wide. Block the fan and hop back from my swing.
    phase 2 (slam, rain): I slam the oven floor and drop sugar rain. Jump the shockwave, then leave the marks.
    phase 3 (dash_combo, teleport_strike, spiral): Last rise! I blink beside you and dash fast. Watch for the glow, then block.
    defeat: I fall, and the feast is safe. Good service, Pip.

## Toasts, banners and hints from rules and quests
(none)

## Endings
Win: You defeated the Grand Souffle. You won!
Lose: The Souffle flattened you. Its shadow shows where it will land, so jump away before it drops, and block its sugar volleys back at it.

## What the comprehension tester saw
Title screen: "Ladle and Lid" - Block with your pot lid, swing your ladle, and beat three giant kitchen monsters.

Goal shown on the title screen: Defeat the Grand Souffle in the Grand Oven.

Opening lines:
- Talk to Chef Gristle at the Flour Ring.

Quest log: "Defeat Grand Souffle"
- step 1: Talk to Chef Gristle
- step 2: Defeat Grand Souffle

Your first conversation (with Chef Gristle):
Chef Gristle: Defeat the Grand Souffle in the Grand Oven. Defeat the Dough Golem in The Pantry Pit, past the Flour Ring. Block its sticky buns with your pot lid and they bounce back. Then swing your ladle!
Chef Gristle: The Flour Ring is flat and wide, so keep moving. When the Golem punches the floor, jump. Then swing your ladle three times.

```

