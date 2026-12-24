# Inspect: Red Maple Pass

|  |  |
|---|---|
| kind | top-view regional (top_town, top_overworld, top_dungeon) |
| view / render / camera | top / 2d / (default) |
| genre (sheet) | top_down_adventure |
| open family / size | - |
| seed (play page) | 1356509552 |
| difficulty / minutes | tough / 15 |
| mature / themes | false / - |
| game / job | p3ujdcwhd7pjtvrf / p7tefrkr9qq2kj5f |
| cost | $0.59 |
| shipped balance | {"spear_rusher.damage":0.5,"shield_bearer.damage":0.5,"pot_thrower.damage":0.5,"kuroda.damage":1.3} |
| tagline | Free three mountain bridges with sword and bow, then duel bandit lord Kuroda. |
| goal | Defeat Kuroda in the Kuroda Castle to free Red Maple Pass. |

Prompt: Feudal Japan in autumn. I am a wandering swordswoman who comes to a mountain village that pays tribute to a bandit lord. Talk to the villagers, fight bandits with a katana and a bow, buy better armour from the smith, free the three bridges to the castle, and duel the bandit lord Kuroda. I can spare him or not.

What the build changed:

- "Kuroda Castle" was made simpler to make the game playable: it is easier to get through.
- "Kuroda" hits harder than written (about a third more damage each hit): the playtest found it too easy for the difficulty you chose.
- "Spear Rusher", "Shield Bearer" and "Pot Thrower" hit softer than written (about half less damage each hit): the playtest found them too hard for the difficulty you chose.
- The game is shorter than asked: about 4 minutes for a first play, against the 15 minutes you chose.

## At a glance

- Verify now, static: ok; 0 errors, 7 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 9 warnings; 4/4 playtests won; balance found {"spear_rusher.damage":0.5,"shield_bearer.damage":0.5,"pot_thrower.damage":0.5,"kuroda.damage":1.3} (shipped {"spear_rusher.damage":0.5,"shield_bearer.damage":0.5,"pot_thrower.damage":0.5,"kuroda.damage":1.3}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 115 slots, 1 generated, 0 missing, 5 flagged (poor match 1, shared 4, kind 1).

## Verify, static only

146 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | dialogue.unused |  | dialogues[4] | Dialogue kuroda_fate is not opened by any NPC or start_dialogue action. | Set an NPC's dialogue to "kuroda_fate" or delete it. |
| warn | flag.never_set |  | rules[4].if[0] | Flag "chose_spare" is checked here but nothing ever sets it. | Add { do: "set_flag", ref: "chose_spare" } to the dialogue choice, rule or quest stage that should set it, or give a switch flag "chose_spare". |
| warn | flag.unused |  | quests[1].stages[0].then[0] | Flag "jiro_talked" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[4].nodes[0].choices[0].do[0] | Flag "kuroda_spared" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[4].nodes[0].choices[1].do[0] | Flag "kuroda_slain" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | rule.never_fires |  | rules[4] | Rule kuroda_spared never fires in any order of play: rule kuroda_spared must fire (on boss_defeated kuroda). | Check its trigger (boss_defeated kuroda) and conditions. |
| warn | item.unobtainable |  | items[8] | Nothing gives the player maple_candy: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

22002 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 1356509552 | mid | won | 125.1 | 1 | free_the_bridges |  |
| 1356509552 | mid | won | 138.9 | 1 | free_the_bridges |  |
| 1356509552 | mid | won | 51.4 | 0 | free_the_bridges |  |
| 1356509552 | high | won | 366.9 | 6 | free_the_bridges |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | dialogue.unused |  | dialogues[4] | Dialogue kuroda_fate is not opened by any NPC or start_dialogue action. | Set an NPC's dialogue to "kuroda_fate" or delete it. |
| warn | flag.never_set |  | rules[4].if[0] | Flag "chose_spare" is checked here but nothing ever sets it. | Add { do: "set_flag", ref: "chose_spare" } to the dialogue choice, rule or quest stage that should set it, or give a switch flag "chose_spare". |
| warn | flag.unused |  | quests[1].stages[0].then[0] | Flag "jiro_talked" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[4].nodes[0].choices[0].do[0] | Flag "kuroda_spared" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[4].nodes[0].choices[1].do[0] | Flag "kuroda_slain" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | rule.never_fires |  | rules[4] | Rule kuroda_spared never fires in any order of play: rule kuroda_spared must fire (on boss_defeated kuroda). | Check its trigger (boss_defeated kuroda) and conditions. |
| warn | item.unobtainable |  | items[8] | Nothing gives the player maple_candy: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | human.shop_named |  | npcs[1].shop[0].price | lacquered_bracer is named in the brief and costs 15 rice_coins at tomoe, but the practised profile took in only 3 rice_coins before the fight with kuroda (a tough game prices it at most 100% of that), so the purchase the game promises is out of reach. | Lower lacquered_bracer's price to 3 or less, or pay more rice_coins before kuroda. |
| warn | playtest.shop_unaffordable |  | npcs[1].shop[2].price | tomoe's cheapest item, rice_ball, costs 5 rice_coins, but the practised profile never held more than 3 rice_coins before the fight with kuroda, so a player reaching kaede_village cannot buy anything there in time. | Give enemies on the way a rice_coins drop or put rice_coins in chests before kuroda, or lower rice_ball's price. |
| info | balance.applied |  |  | Auto-balance multipliers: spear_rusher.damage x0.5, shield_bearer.damage x0.5, pot_thrower.damage x0.5. |  |
| info | human.balanced |  | bosses[0] | For the practised profile kuroda was outside its time window (won by 100% of seeds, usual try 1, 48s); now health x1, damage x1.3: won by 100%, usual try 2, 49.1s. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 1356509552): 3 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| kaede_village | kaede_village | top | 56x43 | 0 | npc 3, object 5 |
| maple_pass | maple_pass | top | 105x80 | 2 | object 9, enemy 16, npc 1, pickup 1 |
| kuroda_castle | kuroda_castle | top | 91x57 | 9 | enemy 5, object 11, boss 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Kaede Village (kaede_village) START | top_town / village | 1 | maple_pass |  |  | elders_house, tomoes_forge, tribute_shrine | intro > npc > landmark > npc > shop > rest > treasure > exit |
| Maple Pass (maple_pass) | top_overworld / autumn_woods | 4 | kaede_village, kuroda_castle [items bridge_seal x3] | bandit_footman 4, leaf_ambusher 2, bandit_archer 2.5, bridge_captain 1 |  | first_bridge, second_bridge, third_bridge | intro > teach > ambush > landmark > combat_room > rest > npc > landmark > secret > treasure > teach > landmark > exit |
| Kuroda Castle (kuroda_castle) | top_dungeon / castle | 7 | maple_pass | spear_rusher 3, shield_bearer 2.5, pot_thrower 2, bandit_archer 2 | kuroda | castle_gate, dark_cellars, moon_courtyard | intro > landmark > combat_room > landmark > puzzle > miniboss > rest > landmark > boss |

## Quests

### Free the Three Bridges (free_the_bridges)

main quest, starts by itself. Kuroda's bandits hold the bridges, and the village pays them tribute.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk elder_sato | Talk to Elder Sato at Kaede Village | Talk to Elder Sato at Elder's House in Kaede Village. | Elder Sato (kaede_village 31,35) |  |  |
| 2 | reach first_bridge | Reach the First Bridge in Maple Pass | Reach the First Bridge in the west of Maple Pass. Take the north exit from Kaede Village. | the way to Maple Pass (kaede_village 30,1) |  |  |
| 3 | collect bridge_seal x3 | Find 3 Bridge Seals in Maple Pass | Collect 3 Bridge Seals in Maple Pass (0 of 3). Take the north exit from Kaede Village. | the way to Maple Pass (kaede_village 30,1) |  |  |
| 4 | reach moon_courtyard | Reach the Moon Courtyard in Kuroda Castle | Reach the Moon Courtyard in the northeast of the Kuroda Castle. Take the north exit from Kaede Village. | the way to the Kuroda Castle (kaede_village 30,1) |  |  |
| 5 | defeat kuroda | Defeat Kuroda in the Moon Courtyard | Defeat Kuroda in the Kuroda Castle. Take the north exit from Kaede Village. | the way to the Kuroda Castle (kaede_village 30,1) |  |  |

### Bring Fumi's Letter to Jiro (fumis_errand)

side quest, starts by itself. Fumi misses her son Jiro, who joined the bandits.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | deliver fumis_letter -> jiro | Bring Fumi's Letter to Jiro at the Second Bridge | Bring Fumi's Letter to Jiro in Maple Pass. Take the north exit from Kaede Village. | the way to Maple Pass (kaede_village 30,1) |  |  |
| 2 | talk fumi | Return to Fumi in Kaede Village | Talk to Fumi in Kaede Village. | Fumi (kaede_village 14,32) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Kuroda (kuroda) | Lord of the Red Maples | kuroda_castle | 2 | stalk | 1 (to 66%): dash_combo p2s2, sweep_melee p3s1, aimed_burst p2s2; 2 (to 33%): charge p3s2, fan p2s2, summon p2s2; 3 (to 0%): enrage p3s3, teleport_strike p3s3, wall p2s2, sweep_melee p3s2 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Bandit Footman (bandit_footman) | chaser | 2 / 3 / 2 | none |  | maple_pass |
| Leaf Ambusher (leaf_ambusher) | ambusher | 2 / 4 / 3 | none |  | maple_pass |
| Bandit Archer (bandit_archer) | shooter | 2 / 3 / 3 | none |  | maple_pass, kuroda_castle |
| Bridge Captain (bridge_captain) | guard | 4 / 3 / 4 | none |  | maple_pass |
| Spear Rusher (spear_rusher) | charger | 3 / 4 / 4 | none |  | kuroda_castle |
| Shield Bearer (shield_bearer) | shielded | 4 / 2 / 4 | none |  | kuroda_castle |
| Pot Thrower (pot_thrower) | lobber | 3 / 2 / 4 | fire |  | kuroda_castle |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Elder Sato (elder_sato) | Village headman who gives the main quest | Kaede Village | elder_sato_talk |  |  |
| Tomoe (tomoe) | Blacksmith and shopkeeper | Kaede Village | tomoe_talk | lacquered_bracer 15, iron_armour 30, rice_ball 5 |  |
| Fumi (fumi) | Widow with a letter errand | Kaede Village | fumi_talk |  |  |
| Jiro (jiro) | Young bandit who reveals Kuroda's past | Maple Pass | jiro_talk |  |  |

## Assets

115 slots, 1 generated, 0 missing, 5 flagged (poor match 1, shared 4, kind 1). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:bridge_captain | Bridge Captain | enm_fb_rogue_guard (Rogue Guard) | library |  | 1.5 | enm_horned_beetle 12 | poor match (library has enm_horned_beetle at 12); shared with enemy:shield_bearer |
| enemy:spear_rusher | Spear Rusher | enm_fb_highway_robber (Highway Robber) | library |  | 4 | enm_ember_knight 6.9 | shared with enemy:pot_thrower |
| enemy:shield_bearer | Shield Bearer | enm_fb_rogue_guard (Rogue Guard) | library |  | 9 | enm_ember_knight 10.6 | shared with enemy:bridge_captain |
| enemy:pot_thrower | Pot Thrower | enm_fb_highway_robber (Highway Robber) | library |  | 5.4 | enm_lamp_spitter 8.6 | shared with enemy:spear_rusher |
| weapon:firecracker_pot | Firecracker Pot | itm_fire_pot (Fire Pot) | library |  |  |  | kind: item asset for a weapon slot |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Akane | chr_samurai_girl (Samurai Girl) | library |  | 2.1 |
| enemy:bandit_footman | Bandit Footman | enm_fb_mountain_bandit (Mountain Bandit) | library |  | 2.8 |
| enemy:leaf_ambusher | Leaf Ambusher | enm_fb_bandit_bowman (Bandit Bowman) | library | -30 | 2 |
| enemy:bandit_archer | Bandit Archer | enm_fb_poacher_archer (Poacher Archer) | library | -10 | 4.1 |
| boss:kuroda | Kuroda | bos_fb_bandit_king (Bandit King) | library |  | 4.2 |
| npc:elder_sato | Elder Sato | npc_village_elder (Village Elder) | library |  | 4 |
| npc:tomoe | Tomoe | npc_blacksmith (Blacksmith) | library |  | 13 |
| npc:fumi | Fumi | npc_hermit_woman (Hermit Woman) | library |  | 4.5 |
| npc:jiro | Jiro | chr_m_dockworker (Dockworker) | library |  | 2.4 |
| item:rice_coins | Rice Coins | itm_copper_coin (Copper Coin) | library |  | 15.4 |
| item:bridge_seal | Bridge Seal | itm_wax_letter (Wax Letter) | library |  | 9.4 |
| item:lacquered_bracer | Lacquered Bracer | gen:item:lacquered_bracer (Lacquered Bracer black lacquered forearm guard with a red ma) | generated |  |  |
| item:iron_armour | Iron Armour | itm_leather_armour (Leather Armour) | library |  | 11.6 |
| item:stone_lantern | Stone Lantern | itm_jack_o_lantern (Jack-O'-Lantern) | library |  | 10.5 |
| item:fumis_letter | Fumi's Letter | itm_sealed_letter (Sealed Letter) | library |  | 7.6 |
| item:rice_ball | Rice Ball | itm_rice_ball (Rice Ball) | library |  | 18.7 |
| item:heart_charm | Heart Charm | itm_cash_satchel (Cash Satchel) | library |  | 5.1 |
| item:maple_candy | Maple Candy | itm_star_candy (Star Candy) | library |  | 8.4 |
| weapon:katana | Katana | wpn_katana (Katana) | library |  | 9 |
| weapon:short_bow | Short Bow | wpn_short_bow (Short Bow) | library |  | 8.1 |

### World slots (90 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_samurai_girl (Samurai Girl) | 0 |
| proj:bandit_archer | prj_wooden_arrow (Wooden Arrow) | 3 |
| proj:pot_thrower | prj_fireball (Fireball) | 3 |
| proj:kuroda | prj_rock (Rock) | 3 |
| portrait:elder_sato | npc_village_elder (Village Elder) | 0 |
| portrait:tomoe | npc_blacksmith (Blacksmith) | 0 |
| portrait:fumi | npc_hermit_woman (Hermit Woman) | 0 |
| portrait:jiro | chr_m_dockworker (Dockworker) | 0 |
| proj:short_bow | prj_wooden_arrow (Wooden Arrow) | 3 |
| proj:firecracker_pot | prj_fire_pot_shot (Fire Pot Shot) | 3 |
| object:tribute_shrine_sign | prop_village_village_signpost (Village Signpost) | 2 |
| objtype:sign:village | obj_sign_wood (Wood Sign) | 2 |
| object:village_checkpoint | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:village | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| object:pass_checkpoint | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:autumn_woods | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| object:first_seal_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:autumn_woods | obj_chest_wood (Wood Chest) | 0 |
| object:second_seal_chest | obj_chest_wood (Wood Chest) | 0 |
| object:lantern_pickup | obj_pickup_wood (Wood Pickup) | 0 |
| objtype:pickup:autumn_woods | obj_pickup_wood (Wood Pickup) | 0 |
| object:third_seal_chest | obj_chest_wood (Wood Chest) | 0 |
| object:pass_sign | prop_autumn_woods_harvest_sign (Harvest Sign) | 2 |
| objtype:sign:autumn_woods | obj_sign_wood (Wood Sign) | 2 |
| object:castle_door | obj_door_wood (Wood Door) | 0 |
| objtype:door:castle | obj_door_wood (Wood Door) | 0 |
| object:castle_checkpoint | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:castle | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| object:courtyard_portal | obj_portal_wood (Wood Portal) | 0 |
| objtype:portal:village | obj_portal_wood (Wood Portal) | 0 |
| backdrop:autumn_woods:far | bg_autumn_woods_far (Autumn Woods Far Layer) | 0 |
| backdrop:autumn_woods:mid | bg_autumn_woods_mid (Autumn Woods Mid Layer) | 0 |
| backdrop:autumn_woods:near | bg_autumn_woods_near (Autumn Woods Near Layer) | 0 |
| backdrop:castle:far | bg_castle_far (Castle Far Layer) | 0 |
| backdrop:castle:mid | bg_castle_mid (Castle Mid Layer) | 0 |
| backdrop:castle:near | bg_castle_near (Castle Near Layer) | 0 |
| backdrop:village:far | bg_village_far (Village Far Layer) | 0 |
| backdrop:village:mid | bg_village_mid (Village Mid Layer) | 0 |
| backdrop:village:near | bg_village_near (Village Near Layer) | 0 |
| landmark:castle_gate | prop_castle_castle_gate (Castle Gate) | 0 |
| landmark:dark_cellars | prop_poi_cellar_stair (Cellar Stair) | 11 |
| landmark:elders_house | prop_poi_manor_house (Manor House) | 11 |
| landmark:first_bridge | prop_autumn_woods_covered_bridge (Covered Bridge) | 0 |
| landmark:moon_courtyard | prop_castle_courtyard_fountain (Courtyard Fountain) | 0 |
| landmark:second_bridge | prop_autumn_woods_covered_bridge (Covered Bridge) | 0 |
| landmark:third_bridge | prop_autumn_woods_covered_bridge (Covered Bridge) | 0 |
| landmark:tomoes_forge | prop_poi_timber_inn (Timber Inn) | 11 |
| landmark:tribute_shrine | prop_poi_manor_house (Manor House) | 11 |
| objtype:chest:village | obj_chest_wood (Wood Chest) | 0 |
| objtype:door:autumn_woods | obj_door_wood (Wood Door) | 0 |
| objtype:door:village | obj_door_wood (Wood Door) | 0 |
| objtype:sign:castle | obj_sign_wood (Wood Sign) | 2 |
| objtype:switch:castle | obj_switch_wood (Wood Switch) | 0 |
| prop:autumn_woods:bush | prop_autumn_woods_bramble (Bramble) | 2 |
| prop:autumn_woods:container | prop_autumn_woods_acorn_sack (Acorn Sack) | 2 |
| prop:autumn_woods:light | prop_autumn_woods_brazier (Brazier) | 2 |
| prop:autumn_woods:rock | prop_autumn_woods_leafy_boulder (Leafy Boulder) | 2 |
| prop:autumn_woods:sign | prop_autumn_woods_harvest_sign (Harvest Sign) | 1 |
| prop:autumn_woods:small | prop_autumn_woods_acorns (Acorns) | 2 |
| prop:autumn_woods:tall | prop_autumn_woods_bare_oak (Bare Oak) | 2 |
| prop:autumn_woods:water | prop_autumn_woods_creek_stones (Creek Stones) | 1 |
| prop:castle:container | prop_castle_royal_chest (Royal Chest) | 2 |
| prop:castle:furniture | prop_castle_banquet_table (Banquet Table) | 4 |
| prop:castle:hanging | prop_castle_iron_chandelier (Iron Chandelier) | 1 |
| prop:castle:light | prop_castle_candelabra (Candelabra) | 3 |
| prop:castle:rock | prop_castle_cannon (Cannon) | 2 |
| prop:castle:sign | prop_castle_heraldic_sign (Heraldic Sign) | 1 |
| prop:castle:small | prop_castle_dropped_helmet (Dropped Helmet) | 6 |
| prop:castle:structure | prop_castle_castle_gate (Castle Gate) | 11 |
| prop:castle:tall | prop_castle_castle_pillar (Castle Pillar) | 5 |
| prop:castle:wall | prop_castle_shield_crest (Shield Crest) | 1 |
| prop:village:bush | prop_village_cottage_hedge (Cottage Hedge) | 2 |
| prop:village:container | prop_village_apple_barrel (Apple Barrel) | 2 |
| prop:village:furniture | prop_village_market_bench (Market Bench) | 1 |
| prop:village:light | prop_village_candle_window_lamp (Candle Window Lamp) | 2 |
| prop:village:rock | prop_village_hay_cart (Hay Cart) | 2 |
| prop:village:sign | prop_village_village_signpost (Village Signpost) | 1 |
| prop:village:small | prop_village_bucket (Bucket) | 2 |
| prop:village:structure | prop_village_village_tavern (Village Tavern) | 11 |
| prop:village:tall | prop_village_village_oak (Village Oak) | 2 |
| prop:village:water | prop_village_village_well (Village Well) | 1 |
| terrain:autumn_woods:floor | tex_autumn_woods_floor (Autumn Woods Floor) | 0 |
| terrain:autumn_woods:path | tex_autumn_woods_path (Autumn Woods Path) | 0 |
| terrain:autumn_woods:wall | tex_autumn_woods_wall (Autumn Woods Wall) | 0 |
| terrain:castle:floor | tex_castle_floor (Castle Floor) | 0 |
| terrain:castle:path | tex_castle_path (Castle Path) | 0 |
| terrain:castle:wall | tex_castle_wall (Castle Wall) | 3 |
| terrain:village:floor | tex_village_floor (Village Floor) | 0 |
| terrain:village:path | tex_village_path (Village Path) | 0 |
| terrain:village:wall | tex_village_wall (Village Wall) | 3 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Free three mountain bridges with sword and bow, then duel bandit lord Kuroda.
Synopsis: You are Akane, a lone swordswoman who comes to Kaede Village to free it from bandit tribute. Take the Bridge Seals from the captains of Maple Pass, dodge and strike bandits, and block arrows back with the Lacquered Bracer. Then open the Kuroda Castle and defeat Kuroda, the bandit lord who was once the village guard.
Goal: Defeat Kuroda in the Kuroda Castle to free Red Maple Pass.

## Intro
- Kuroda, the bandit lord, holds the three bridges. Defeat him in the Kuroda Castle.
- Start in Kaede Village. Talk to Elder Sato at Elder's House.
- Without the bridges free, the village must keep paying tribute.

## Quests
* Free the Three Bridges (main) (starts by itself): Kuroda's bandits hold the bridges, and the village pays them tribute.
    1. Talk to Elder Sato at Kaede Village    [talk elder_sato]
    2. Reach the First Bridge in Maple Pass    [reach first_bridge]
    3. Find 3 Bridge Seals in Maple Pass    [collect bridge_seal x3]
    4. Reach the Moon Courtyard in Kuroda Castle    [reach moon_courtyard]
    5. Defeat Kuroda in the Moon Courtyard    [defeat kuroda]
* Bring Fumi's Letter to Jiro (starts by itself): Fumi misses her son Jiro, who joined the bandits.
    1. Bring Fumi's Letter to Jiro at the Second Bridge    [deliver fumis_letter -> jiro]
    2. Return to Fumi in Kaede Village    [talk fumi]

## Regions
* Banner: Kaede Village: talk to Elder Sato, and buy gear from Tomoe at Tomoe's Forge.
    sign: East: Maple Pass. Free the 3 bridges. Tomoe's Forge sells the Lacquered Bracer.
* Banner: Maple Pass: beat the Bridge Captains for 3 Bridge Seals.
    sign: Free the First, Second and Third Bridges. Each chest holds a Bridge Seal. 3 Seals open Kuroda Castle.
* Banner: Kuroda Castle: defeat Kuroda in the Moon Courtyard.

## Conversations
### Elder Sato (Village headman who gives the main quest, Kaede Village)
  entry [quest free_the_bridges done] -> done
  entry [quest free_the_bridges active & flag met_sato is] -> repeat
  entry [default] -> first
  first: Elder Sato: Traveller, reach the First Bridge in Maple Pass and beat its Bridge Captain. Kuroda's men hold three bridges. We pay tribute and we are tired.
  second: Elder Sato: Each Captain carries a Bridge Seal. Bring 3 Seals to open Kuroda Castle. Tomoe's Forge sells gear. Take it.
  repeat: Elder Sato: Akane, reach the First Bridge in Maple Pass. Beat each Bridge Captain and take the 3 Bridge Seals. Buy gear at Tomoe's Forge first.
  done: Elder Sato: Akane, the bridges are free and the village can breathe. Thank you. I carry an old shame, and you carried it for me.
### Tomoe (Blacksmith and shopkeeper, Kaede Village) sells: Lacquered Bracer 15, Iron Armour 30, Rice Ball 5
  entry [flag met_tomoe is] -> repeat
  entry [default] -> first
  first: Tomoe: Swordswoman, I sell the Lacquered Bracer, Iron Armour and Rice Balls. Pay in Rice Coins. Archers punish standing still, so keep moving.
  second: Tomoe: The Bracer lets you shield block, and a timed block sends arrows back. Iron Armour makes you tougher. A Rice Ball heals you in a pinch. Good work, use it well.
  repeat: Tomoe: Swordswoman, the Bracer lets you block and parry arrows. Iron Armour makes you tougher. Rice Balls heal you. Pay in Rice Coins. Then go to Maple Pass.
### Fumi (Widow with a letter errand, Kaede Village)
  entry [quest fumis_errand done] -> after
  entry [flag met_fumi is] -> repeat
  entry [default] -> first
  first: Fumi: Dear Akane, please bring this letter to my son Jiro at the Second Bridge in Maple Pass. I hope he is safe.
      {give_item fumis_letter}
  second: Fumi: Watch for Bandit Footmen in Maple Pass. They rush you in pairs. Dash aside, then strike them as they pass.
  repeat: Fumi: Dear Akane, Fumi's Letter must reach Jiro at the Second Bridge in Maple Pass. Come back and tell me he is well. I will give you a Heart Charm.
  after: Fumi: Dear Akane, thank you for finding Jiro. Take this Heart Charm. It raises your max health. Now head on to Maple Pass and finish the bridges.
### Jiro (Young bandit who reveals Kuroda's past, Maple Pass)
  entry [flag met_jiro is] -> repeat
  entry [default] -> first
  first: Jiro: Swordswoman, Kuroda was once Kaede Village's own guard. The Elder sent him away. That is how he became a bandit lord.
  second: Jiro: Head on to Kuroda Castle next. You need 3 Bridge Seals to get in. A Bridge Captain fights only when you step on the bridge. Dodge its slow swings, then strike.
  repeat: Jiro: Swordswoman, you need 3 Bridge Seals to enter Kuroda Castle. Dodge the Captain's swings, then hit back. Tell my mother I am fine.

## Items
- Rice Coins (currency): Spend at Tomoe's Forge on gear and Rice Balls. Bridge Captains drop them.
- Bridge Seal (quest): Collect 3 to open the Castle Gate in Kuroda Castle. Bridge Captains drop them.
- Lacquered Bracer (ability): Lets you block and parry arrows back. Buy it from Tomoe at Tomoe's Forge.
- Iron Armour (upgrade): Permanent armour upgrade that takes less damage. Buy it from Tomoe at Tomoe's Forge.
- Stone Lantern (ability): Lights the Dark Cellars in Kuroda Castle so you can see. Found at the Third Bridge.
- Fumi's Letter (quest): Deliver it to Jiro at the Second Bridge in Maple Pass. Then talk to Fumi.
- Rice Ball (consumable): Heals you. Buy it from Tomoe at Tomoe's Forge.
- Heart Charm (upgrade): Raises your max health. Fumi gives it after Jiro gets her letter.
- Maple Candy (heal): Heals you a little. Eat it when you are hurt in a fight.

## Upgrades
- Iron Armour: You take less damage from every hit.
- Heart Charm: Your maximum health goes up.

## Bosses
* Kuroda, Lord of the Red Maples
    intro: I once guarded this village, Akane. Now I guard these hills. Raise your guard and bounce my arrows back at me!
    phase 1 (dash_combo, sweep_melee, aimed_burst): Block just as my arrows reach you and they fly back. Dash away from my sword combo.
    phase 2 (charge, fan, summon): My archers shoot from the edge. Block their arrows or cut them down first.
    phase 3 (enrage, teleport_strike, wall, sweep_melee): Enough waiting. Watch where I appear, then dash away from the strike.
    defeat: My arrows found their way home. You win, Akane. The choice is yours: spare me or end it.

## Toasts, banners and hints from rules and quests
- [rule item_collected lacquered_bracer] toast: You got the Lacquered Bracer. Hold block as an arrow hits to send it back.
- [rule enter_region kuroda_castle] hint: Light the Dark Cellars with your Stone Lantern.
- [rule boss_phase kuroda] banner: Kuroda fires fans of arrows. Block to send them back.
- [rule boss_phase kuroda] banner: Kuroda is enraged. Watch for his teleport strike.
- [rule boss_defeated kuroda] toast: You spared Kuroda. He will guard Kaede Village again.
- [free_the_bridges stage 3] toast: You have 3 Bridge Seals. Go to Kuroda Castle.
- [fumis_errand rewards] toast: Fumi gave you a Heart Charm. Max health up.

## Endings
Win: You defeated Kuroda in the Kuroda Castle and freed Red Maple Pass. Kaede Village can stop paying tribute.
Lose: Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he recovers.

## What the comprehension tester saw
Title screen: "Red Maple Pass" - Free three mountain bridges with sword and bow, then duel bandit lord Kuroda.

Goal shown on the title screen: Defeat Kuroda in the Kuroda Castle to free Red Maple Pass.

Opening lines:
- Kuroda, the bandit lord, holds the three bridges. Defeat him in the Kuroda Castle.
- Start in Kaede Village. Talk to Elder Sato at Elder's House.
- Without the bridges free, the village must keep paying tribute.

Quest log: "Free the Three Bridges"
- step 1: Talk to Elder Sato at Kaede Village
- step 2: Reach the First Bridge in Maple Pass

Your first conversation (with Elder Sato):
Elder Sato: Traveller, reach the First Bridge in Maple Pass and beat its Bridge Captain. Kuroda's men hold three bridges. We pay tribute and we are tired.
Elder Sato: Each Captain carries a Bridge Seal. Bring 3 Seals to open Kuroda Castle. Tomoe's Forge sells gear. Take it.

```

