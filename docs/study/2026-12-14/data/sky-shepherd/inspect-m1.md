# Inspect: Woolwind

|  |  |
|---|---|
| kind | open world (core) |
| view / render / camera | top / 3d / chase |
| genre (sheet) | open_adventure |
| open family / size | core / L |
| seed (play page) | 1719460051 |
| difficulty / minutes | relaxed / 30 |
| mature / themes | false / - |
| game / job | mzx2mip3axz69yff / 8zda3vkwymuw8ixp |
| cost | $1.43 |
| shipped balance | {} |
| tagline | Ride giant sky-goats between floating islands, herd lost lambs home and calm the storm. |
| goal | Defeat Rumble at Storm Crown. |

Prompt: A gentle open-world adventure across floating sky islands joined by rope bridges and wind roads. I am a young shepherd who tames and rides giant woolly sky-goats, helps the island villagers with their troubles, finds lost lambs and old shrines, and at last rides to the Storm Crown island to calm the thunder spirit that is scattering the herds.

What the build changed:

- Cut to make the game playable: No fighting: Juniper carries only the Shepherd's Crook and never attacks.
- "Over the Long Rope Bridge" was made simpler to be playable: Drive to the Long Rope Bridge in the Blossom Terraces; Talk to Rook at the Long Rope Bridge; Reach the Long Rope Bridge in the Blossom Terraces; Bring Dot to Home Fold.
- "Three Bells Ringing" was made simpler to be playable: Find the lost lambs at the Petal Shrine; Lead the lambs to Home Fold; Talk to Granny Wren at Wren's Cottage.
- "Fix the Sails at Pip's Mill" was made simpler to be playable (what was caught or grown is now found on the spot): Talk to Pip at Pip's Mill; Find 3 Wool Tufts at Storm Crown; Talk to Pip at Pip's Mill.
- "Wind Road Roundup" was made simpler to be playable: Escort Dot to the Great Windmill; Defeat the 2 Gust Sprites at the Great Windmill; Drive to Home Fold in Meadowfold.
- "Dot in the Mist" was made simpler to be playable: Reach the Moss Shrine on Mistpine Isle; Talk to Dot in Rook's pen on Mistpine Isle; Take Dot to Moss Shrine on Mistpine Isle; Talk to Old Moss at the Moss Shrine.
- "Calm the Storm Crown" was made simpler to be playable: Reach the Thunder Peak at Storm Crown; Ring the 3 Calm Bells at Thunder Peak; Survive Rumble's storm at Thunder Peak.

## At a glance

- Verify now, static: NOT ok; 2 errors, 19 warnings, 0 code fixes it would apply.
- Verify now, full: NOT ok; 3 errors, 23 warnings; 9/10 playtests won; balance found {} (shipped {}).
- Plain-text issues: 1 (text.no_verb).
- World check: ok.
- Mission plan: a winning path; 10 missions on it.
- Assets: 190 slots, 0 generated, 0 missing, 11 flagged (poor match 5, shared 5, figure: not the species or sex the look tags say 1).

## Verify, static only

14911 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | open.win_not_finale |  | win | Finishing the last mission "Calm the Storm Crown" must win the game and nothing else may, but the win is defeating boss rumble, which is not the last stage of the finale calm_the_storm_crown. | Set win to { kind: "quest", ref: "calm_the_storm_crown" }; if a boss ends the story, make defeating it the finale's last stage. |
| error | checklist.fail |  | brief.checklist[2] | Brief requirement "No fighting: Juniper carries only the Shepherd's Crook and never attacks." is not met: the game has fighting: the Shepherd's Crook, which hurts; an ending won by beating Rumble; the boss Rumble; "Wind Road Roundup" asks you to defeat Gust Sprite. | Change the game so that uses_weapon_kind none holds, or revise the requirement. |
| warn | flag.never_set |  | rules[3].if[0] | Flag "chose_guardian" is checked here but nothing ever sets it. | Add { do: "set_flag", ref: "chose_guardian" } to the dialogue choice, rule or quest stage that should set it, or give a switch flag "chose_guardian". |
| warn | flag.never_set |  | rules[4].if[0] | Flag "chose_sleep" is checked here but nothing ever sets it. | Add { do: "set_flag", ref: "chose_sleep" } to the dialogue choice, rule or quest stage that should set it, or give a switch flag "chose_sleep". |
| warn | flag.unused |  | quests[3].stages[2].then[0] | Flag "windmill_reach_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[6].rewards[1] | Flag "lambs_home_six" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[7].rewards[1] | Flag "mistpine_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].stages[3].then[1] | Flag "storm_crown_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | rules[0].do[0] | Flag "windmill_road_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[4].flag | Flag "petal_shrine_woken" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[5].flag | Flag "breeze_shrine_woken" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[6].flag | Flag "moss_shrine_woken" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[10].flag | Flag "calm_bell_c_rung" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.unobtainable |  | items[8] | Nothing gives the player climbing_gloves: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[9] | Nothing gives the player magnet_bell: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[10] | Nothing gives the player swift_boots: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[13] | Nothing gives the player roast_hare: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[15] | Nothing gives the player roast_quail: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[17] | Nothing gives the player boar_roast: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[19] | Nothing gives the player fried_egg: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | text.no_verb |  | quests[0].stages[3].text | Stage line "Tame an animal" does not start with a verb. | Start with a verb and name the target. |
| info | progress.search_truncated |  |  | The progression search stopped at 20000 states; softlock and never-fires results are skipped. | Simplify branching (fewer conditional dialogue paths or shared keys), or raise maxStates. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

27831 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 1719460051 | mid | won | 42.6 | 0 | a_goat_named_barley |  |
| 1719460051 | mid | won | 80.4 | 0 | over_the_long_rope_bridge |  |
| 1719460051 | mid | won | 31.9 | 0 | petal_shrine_morning |  |
| 1719460051 | mid | won | 58 | 0 | three_bells_ringing |  |
| 1719460051 | mid | won | 52.5 | 0 | pips_mill |  |
| 1719460051 | mid | won | 92.6 | 0 | wind_road_roundup |  |
| 1719460051 | mid | won | 56.8 | 0 | breeze_shrine |  |
| 1719460051 | mid | won | 89.1 | 0 | old_moss_listens |  |
| 1719460051 | mid | won | 23.6 | 0 | dot_in_the_mist |  |
| 1719460051 | mid | softlock | 71.6 | 0 |  | storm_crown 29,56: calm_the_storm_crown: win the game: the finale is finished and the game is not won: the win condition is boss rumble |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | open.win_not_finale |  | win | Finishing the last mission "Calm the Storm Crown" must win the game and nothing else may, but the win is defeating boss rumble, which is not the last stage of the finale calm_the_storm_crown. | Set win to { kind: "quest", ref: "calm_the_storm_crown" }; if a boss ends the story, make defeating it the finale's last stage. |
| error | checklist.fail |  | brief.checklist[2] | Brief requirement "No fighting: Juniper carries only the Shepherd's Crook and never attacks." is not met: the game has fighting: the Shepherd's Crook, which hurts; an ending won by beating Rumble; the boss Rumble; "Wind Road Roundup" asks you to defeat Gust Sprite. | Change the game so that uses_weapon_kind none holds, or revise the requirement. |
| error | playtest.open_finale_no_win |  | win | Mission "Calm the Storm Crown" (calm_the_storm_crown, finale, seed 1719460051): the bot finished the last mission and the game went on: the finale is finished and the game is not won: the win condition is boss rumble. | Set win to { kind: "quest", ref: "calm_the_storm_crown" } so finishing the finale wins; if a boss ends the story, make defeating it the finale's last stage. |
| warn | flag.never_set |  | rules[3].if[0] | Flag "chose_guardian" is checked here but nothing ever sets it. | Add { do: "set_flag", ref: "chose_guardian" } to the dialogue choice, rule or quest stage that should set it, or give a switch flag "chose_guardian". |
| warn | flag.never_set |  | rules[4].if[0] | Flag "chose_sleep" is checked here but nothing ever sets it. | Add { do: "set_flag", ref: "chose_sleep" } to the dialogue choice, rule or quest stage that should set it, or give a switch flag "chose_sleep". |
| warn | flag.unused |  | quests[3].stages[2].then[0] | Flag "windmill_reach_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[6].rewards[1] | Flag "lambs_home_six" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[7].rewards[1] | Flag "mistpine_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[10].stages[3].then[1] | Flag "storm_crown_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | rules[0].do[0] | Flag "windmill_road_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[4].flag | Flag "petal_shrine_woken" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[5].flag | Flag "breeze_shrine_woken" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[6].flag | Flag "moss_shrine_woken" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[10].flag | Flag "calm_bell_c_rung" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.unobtainable |  | items[8] | Nothing gives the player climbing_gloves: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[9] | Nothing gives the player magnet_bell: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[10] | Nothing gives the player swift_boots: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[13] | Nothing gives the player roast_hare: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[15] | Nothing gives the player roast_quail: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[17] | Nothing gives the player boar_roast: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[19] | Nothing gives the player fried_egg: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | text.no_verb |  | quests[0].stages[3].text | Stage line "Tame an animal" does not start with a verb. | Start with a verb and name the target. |
| warn | world.shop_unaffordable |  | npcs[1].shop[0].price | tamsin sells clover_bundle for 20 wool_tufts, but the player never holds more than 1 wool_tufts in this world, and nothing drops more. | Lower the price to 1 or less, or give an enemy a wool_tufts drop. |
| warn | world.shop_unaffordable |  | npcs[1].shop[1].price | tamsin sells honey_bun for 60 wool_tufts, but the player never holds more than 1 wool_tufts in this world, and nothing drops more. | Lower the price to 1 or less, or give an enemy a wool_tufts drop. |
| warn | playtest.open_stage_unplayed |  | quests[5].stages[1] | Mission "Fix the Sails at Pip's Mill" (pips_mill), stage 2 "Find 3 Wool Tufts at Storm Crown" (collect wool_tufts) passed in the moment it began (seed 1719460051): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| warn | playtest.open_stage_unplayed |  | quests[9].stages[0] | Mission "Old Moss Listens" (old_moss_listens), stage 1 "Reach the Hermit's Hut on Mistpine Isle" (reach hermits_hut) passed in the moment it began (seed 1719460051): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| info | progress.search_truncated |  |  | The progression search stopped at 20000 states; softlock and never-fires results are skipped. | Simplify branching (fewer conditional dialogue paths or shared keys), or raise maxStates. |

## Plain-text issues

| code | path | message | hint |
|---|---|---|---|
| text.no_verb | quests[0].stages[3].text | Stage line "Tame an animal" does not start with a verb. | Start with a verb and name the target. |

## World

buildWorld(spec, 1719460051): 8 areas. Checker: ok.

|  |  |
|---|---|
| size | 320 x 320 |
| districts | 4 |
| pois | 11 |
| poiKinds | {"safehouse":1,"shop":1,"hangout":3,"ruin":3,"landmark":1,"tower":1,"lair":1} |
| buildings | 23 |
| roads | 170 |
| interiors | 7 |
| climbs | 0 |
| secrets | 34 |

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| open | meadowfold | top | 320x320 | 0 | object 12, npc 5, vehicle 2 |
| int_wrens_cottage | meadowfold | top | 18x13 | 0 | npc 1, object 1 |
| int_pips_mill | windmill_reach | top | 18x13 | 0 | npc 1 |
| int_hermits_hut | mistpine_isle | top | 18x13 | 0 | npc 1, object 1 |
| int_b16 | meadowfold | top | 10x8 | 0 |  |
| int_b13 | meadowfold | top | 10x8 | 0 |  |
| int_b0 | meadowfold | top | 10x8 | 0 |  |
| storm_crown | storm_crown | top | 60x64 | 1 | npc 1, object 5, boss 1 |

Open-world reach: 89924 tiles reachable with every gate closed, 89925 with gates opened.

## Districts

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | district |
|---|---|---|---|---|---|---|---|
| Meadowfold (meadowfold) START | top_open / village | 1 | blossom_terraces |  |  | home_fold, tamsins_stall, wrens_cottage | village, density 2, traffic 1, peds 2, safe |
| Blossom Terraces (blossom_terraces) | top_open / meadow | 2 | meadowfold, windmill_reach | thistle_hopper 4 |  | petal_shrine, long_rope_bridge | farmland, density 1, traffic 0, peds 1 |
| Windmill Reach (windmill_reach) | top_open / sky_islands | 4 | blossom_terraces, mistpine_isle | gust_sprite 4, thistle_hopper 1.5 day |  | great_windmill, breeze_shrine, pips_mill | highlands, density 1, traffic 0, peds 1 |
| Mistpine Isle (mistpine_isle) | top_open / forest | 3 | windmill_reach, storm_crown [key wind_chime] | storm_wisp 3, hail_cloud 2, gust_sprite 1 night |  | moss_shrine, hermits_hut | wilds, density 1, traffic 0, peds 0 |
| Storm Crown (storm_crown) | top_arena / mountain | 6 | mistpine_isle | spark_puff 3, storm_wisp 2, hail_cloud 1.5 | rumble | thunder_peak, calm_bells |  |

## Missions and quests

Mission plan: won (paced, incomplete); order: a_goat_named_barley > over_the_long_rope_bridge > petal_shrine_morning > three_bells_ringing > pips_mill > wind_road_roundup > breeze_shrine > old_moss_listens > dot_in_the_mist > calm_the_storm_crown.

### A Goat Named Barley (a_goat_named_barley)

story mission, act 1, from Granny Wren, reward tier 1, rep island_villagers +1. Talk to Granny Wren at Wren's Cottage, then buy a Clover Bundle at Tamsin's Stall. Feed it to Barley to tame your first sky-goat.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk granny_wren | Talk to Granny Wren at Wren's Cottage | Talk to Granny Wren in Wren's Cottage in Meadowfold. | Wren's Cottage (open 232,221) |  |  |
| 2 | reach tamsins_stall | Reach Tamsin's Stall in Meadowfold | Reach Tamsin's Stall in Meadowfold. | Tamsin's Stall (open 233,259) |  |  |
| 3 | talk tamsin | Talk to Tamsin and take a Clover Bundle | Talk to Tamsin at Tamsin's Stall in Meadowfold. | Tamsin (open 233,258) |  |  |
| 4 | tame | Tame an animal | Tame a Cloud Sheep in the Blossom Terraces: feed it Clover Bundle. | the Blossom Terraces (open 76,236) |  |  |

### Over the Long Rope Bridge (over_the_long_rope_bridge)

story mission, act 1, from Granny Wren, reward tier 2, requires quest a_goat_named_barley, rep island_villagers +1. Drive to the Long Rope Bridge in the Blossom Terraces, then take Dot to Home Fold in Meadowfold. Ride to the Long Rope Bridge in Blossom Terraces, meet Rook, and lead a lost lamb home to Home Fold.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive  -> long_rope_bridge | Drive to the Long Rope Bridge in the Blossom Terraces | Ride to the Long Rope Bridge in the Blossom Terraces. Get on a mount first. | the Long Rope Bridge (open 151,184) |  |  |
| 2 | talk rook | Talk to Rook at the Long Rope Bridge | Talk to Rook at Petal Shrine in the Blossom Terraces. | Rook (open 145,243) |  |  |
| 3 | reach long_rope_bridge | Reach the Long Rope Bridge in the Blossom Terraces | Reach the Long Rope Bridge in the Blossom Terraces. | the Long Rope Bridge (open 151,184) |  |  |
| 4 | escort dot -> home_fold | Bring Dot to Home Fold | Go back for Dot. | Dot (open 133,140) |  | npc_dies dot |

### Petal Shrine Morning (petal_shrine_morning)

story mission, act 1, from Fennel, reward tier 1, requires quest over_the_long_rope_bridge, rep island_villagers +1. Walk to the Petal Shrine in Blossom Terraces and wake it. You get the first Shrine Charm and Fennel's tips on where lambs hide.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | discover secret | Find 1 secret stash in Blossom Terraces | Search the hidden stash in Meadowfold. Its entrance is in Meadowfold. | the way to Meadowfold (open 251,240) |  |  |
| 2 | reach petal_shrine | Reach the Petal Shrine in Blossom Terraces | Reach Petal Shrine in the Blossom Terraces. | Petal Shrine (open 145,244) |  |  |
| 3 | activate petal_charm_altar | Wake the Petal Shrine | Use the Petal Shrine Altar in the Blossom Terraces. | the Petal Shrine Altar (open 143,240) |  |  |

### Three Bells Ringing (three_bells_ringing)

story mission, act 1, from Granny Wren, reward tier 2, requires quest petal_shrine_morning, rep island_villagers +2. Reach the Petal Shrine in the Blossom Terraces, take Dot to Home Fold in Meadowfold, then talk to Granny Wren at Wren's Cottage. Herd two more lambs past the Thistle Hoppers to Home Fold.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach petal_shrine | Find the lost lambs at the Petal Shrine | Reach Petal Shrine in the Blossom Terraces. | Petal Shrine (open 145,244) |  |  |
| 2 | escort dot -> home_fold | Lead the lambs to Home Fold | Go back for Dot. | Dot (open 133,140) |  | npc_dies dot |
| 3 | talk granny_wren | Talk to Granny Wren at Wren's Cottage | Talk to Granny Wren in Wren's Cottage in Meadowfold. | Wren's Cottage (open 232,221) |  |  |

### Tamsin's Bun Run (a1_buns_for_tamsin)

activity mission, act 1, from Tamsin, reward tier 1, repeatable, requires quest a_goat_named_barley, rep island_villagers +1. Carry Honey Buns from Tamsin's Stall over the Long Rope Bridge. Tamsin pays you in Wool Tufts.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | collect honey_bun x2 | Take 2 Honey Buns from Tamsin's Stall | Collect 2 Honey Buns (0 of 2). Collect 2 more Honey Buns. 1 is in Meadowfold. | a Honey Bun (open 233,259) |  |  |
| 2 | deliver honey_bun -> fennel x2 | Bring the Honey Buns to Fennel at the Long Rope Bridge | Bring 2 Honey Buns to Fennel at the Long Rope Bridge in the Blossom Terraces (0 of 2). | Fennel (open 151,183) | 2 | time_out |

### Fix the Sails at Pip's Mill (pips_mill)

story mission, act 2, from Pip, reward tier 2, requires quest three_bells_ringing, rep island_villagers +1. Talk to Pip at Pip's Mill, find 3 Wool Tufts at Storm Crown, then talk to Pip at Pip's Mill. Pip gives you the Goat Hop Charm so you can hop island gaps.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk pip | Talk to Pip at Pip's Mill | Talk to Pip in Pip's Mill in Windmill Reach. | Pip's Mill (open 240,143) |  |  |
| 2 | collect wool_tufts x3 | Find 3 Wool Tufts at Storm Crown | Collect 3 Wool Tufts (0 of 3). Collect 3 more Wool Tufts. 0 are in Windmill Reach. | Wool Tufts (open 210,150) |  |  |
| 3 | talk pip | Talk to Pip at Pip's Mill | Talk to Pip in Pip's Mill in Windmill Reach. | Pip's Mill (open 240,143) |  |  |

### Wind Road Roundup (wind_road_roundup)

story mission, act 2, from Pip, reward tier 3, requires quest pips_mill, rep island_villagers +1. Ride the wind roads to the Great Windmill, hop the gaps and dodge Gust Sprites to bring Dot home. You earn Lamb Bells.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | escort dot -> great_windmill | Escort Dot to the Great Windmill | Go back for Dot. | Dot (open 133,140) |  | npc_dies dot |
| 2 | defeat gust_sprite x2 | Defeat the 2 Gust Sprites at the Great Windmill | Defeat 2 Gust Sprites in Windmill Reach (0 of 2). | a Gust Sprite (open 210,152) |  |  |
| 3 | drive  -> home_fold | Drive to Home Fold in Meadowfold | Ride to Home Fold in Meadowfold. Get on a mount first. | Home Fold (open 243,240) | 2 | time_out |

### Wake the Breeze Shrine (breeze_shrine)

story mission, act 2, from Pip, reward tier 2, requires quest wind_road_roundup, rep island_villagers +1. Reach the Breeze Shrine in Windmill Reach and wake it.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach breeze_shrine | Reach the Breeze Shrine in Windmill Reach | Reach Breeze Shrine in Windmill Reach. | Breeze Shrine (open 267,141) |  |  |
| 2 | activate breeze_charm_altar | Wake the Breeze Shrine | Use the Breeze Shrine Altar in Windmill Reach. | the Breeze Shrine Altar (open 266,138) |  |  |

### Wind Road Race (a2_wind_road_race)

activity mission, act 2, from place pips_mill, reward tier 1, repeatable, requires quest pips_mill. Race Cloudhorn from Pip's Mill along the wind roads through 5 checkpoints before time runs out. Pays Wool Tufts every win.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | race pips_mill -> great_windmill x5 | Race to the Great Windmill in Windmill Reach | Race to checkpoint 1 of 5. | checkpoint 1 (open 233,141) | 3 | time_out |
| 2 | drive  -> pips_mill | Drive to Pip's Mill in Windmill Reach | Ride to Pip's Mill in Windmill Reach. Get on a mount first. | Pip's Mill (open 240,144) |  |  |

### Old Moss Listens (old_moss_listens)

story mission, act 3, from Old Moss, reward tier 2, requires quest breeze_shrine, rep island_villagers +1. Find Old Moss at the Hermit's Hut on Mistpine Isle. He explains that Rumble is lonely, and you learn to climb the misty ledges.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach hermits_hut | Reach the Hermit's Hut on Mistpine Isle | Reach Hermit's Hut on Mistpine Isle. | Hermit's Hut (open 139,119) |  |  |
| 2 | talk old_moss | Talk to Old Moss at the Hermit's Hut | Talk to Old Moss in Hermit's Hut on Mistpine Isle. | Hermit's Hut (open 139,119) |  |  |
| 3 | discover | Find 1 hidden place on Mistpine Isle | Find a new place: one is in Meadowfold. | a new place (open 233,259) |  |  |
| 4 | reach moss_shrine | Reach the Moss Shrine on Mistpine Isle | Reach Moss Shrine on Mistpine Isle. | Moss Shrine (open 133,141) |  |  |

### Dot in the Mist (dot_in_the_mist)

story mission, act 3, from Old Moss, reward tier 3, requires quest old_moss_listens, rep island_villagers +2. Free Dot from Rook's pen and bring her to the Moss Shrine. You get the third Shrine Charm and the Wind Chime.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach moss_shrine | Reach the Moss Shrine on Mistpine Isle | Reach Moss Shrine on Mistpine Isle. | Moss Shrine (open 133,141) |  |  |
| 2 | talk dot | Talk to Dot in Rook's pen on Mistpine Isle | Talk to Dot at Moss Shrine on Mistpine Isle. | Dot (open 133,140) |  |  |
| 3 | escort dot -> moss_shrine | Take Dot to Moss Shrine on Mistpine Isle | Go back for Dot. | Dot (open 133,140) |  | npc_dies dot |
| 4 | talk old_moss | Talk to Old Moss at the Moss Shrine | Talk to Old Moss in Hermit's Hut on Mistpine Isle. | Hermit's Hut (open 139,119) |  |  |

### Lost Pages (a3_lost_pages)

side mission, act 3, from place hermits_hut, reward tier 1, requires quest old_moss_listens. Find hidden Shepherd's Journal Pages on Mistpine Isle. They show where the last lambs sleep. You earn Wool Tufts.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | discover secret x2 | Find 2 hidden stashes on Mistpine Isle | Search the hidden stash in Meadowfold (0 of 2). Its entrance is in Meadowfold. | the way to Meadowfold (open 251,240) |  |  |
| 2 | collect shepherds_journal_page x2 | Collect 2 Shepherd's Journal Pages | Collect 2 Shepherd's Journal Pages (0 of 2). Collect 2 more Shepherd's Journal Pages. 0 are on Mistpine Isle. | Shepherd's Journal Page (open 139,120) |  |  |

### Calm the Storm Crown (calm_the_storm_crown)

finale mission, act 3, from place moss_shrine, reward tier 5, requires quest dot_in_the_mist, rep island_villagers +3. Reach the Thunder Peak at Storm Crown, use the First Calm Bell at the Calm Bells, then survive until the end.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach thunder_peak | Reach the Thunder Peak at Storm Crown | Reach Thunder Peak in the south of Storm Crown. Its entrance is on Mistpine Isle. | the way to Storm Crown (open 7,155) |  |  |
| 2 | activate calm_bell_a x3 | Ring the 3 Calm Bells at Thunder Peak | Use the First Calm Bell at Storm Crown (0 of 3). Its entrance is on Mistpine Isle. | the way to Storm Crown (open 7,155) |  |  |
| 3 | survive  x30 | Survive Rumble's storm at Thunder Peak | Survive for 30 seconds. |  |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Rumble (rumble) | Spirit of the Storm Crown | storm_crown | 2 | hover | 1 (to 50%): ring p2s2, rain p2s2, summon p1s2; 2 (to 0%): wall p2s2, laser_sweep p3s2, ring p2s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Thistle Hopper (thistle_hopper) | hopper | 1 / 2 / 1 | none |  | blossom_terraces, windmill_reach |
| Gust Sprite (gust_sprite) | flyer | 1 / 3 / 1 | none |  | windmill_reach, mistpine_isle |
| Storm Wisp (storm_wisp) | chaser | 2 / 3 / 1 | electric |  | mistpine_isle, storm_crown |
| Hail Cloud (hail_cloud) | lobber | 2 / 1 / 2 | ice |  | mistpine_isle, storm_crown |
| Spark Puff (spark_puff) | turret | 2 / 1 / 2 | electric |  | storm_crown |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Granny Wren (granny_wren) | main quest giver | Meadowfold | granny_wren_talk |  | a_goat_named_barley, over_the_long_rope_bridge, three_bells_ringing |
| Tamsin (tamsin) | shopkeeper | Meadowfold | tamsin_talk | clover_bundle 20, honey_bun 60 | a1_buns_for_tamsin |
| Pip (pip) | second giver | Windmill Reach | pip_talk |  | pips_mill, wind_road_roundup, breeze_shrine |
| Old Moss (old_moss) | shrine keeper | Mistpine Isle | old_moss_talk |  | old_moss_listens, dot_in_the_mist |
| Barley (barley) | ally, Juniper's first sky-goat | Meadowfold | barley_talk |  |  |
| Fennel (fennel) | informant | Blossom Terraces | fennel_talk |  | petal_shrine_morning |
| Rook (rook) | rival | Blossom Terraces | rook_talk |  |  |
| Dot (dot) | the smallest lamb, can be saved | Mistpine Isle | dot_talk |  |  |
| Rumble (rumble) | boss, Spirit of the Storm Crown | Storm Crown | rumble_talk |  |  |

## Assets

190 slots, 0 generated, 0 missing, 11 flagged (poor match 5, shared 5, figure: not the species or sex the look tags say 1). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:thistle_hopper | Thistle Hopper | enm_alien_blob (Space Blob) | library | -25 | 1.2 | enm_thistle_hopper 20.2 | poor match (library has enm_thistle_hopper at 20.2) |
| enemy:storm_wisp | Storm Wisp | enm_cloud_puff (Cloud Puff) | library |  | 5.7 | enm_dusty_moth 7 | shared with enemy:hail_cloud, enemy:spark_puff |
| enemy:hail_cloud | Hail Cloud | enm_cloud_puff (Cloud Puff) | library |  | 4.6 | enm_m_gloom_wolf 9.5 | shared with enemy:storm_wisp, enemy:spark_puff |
| enemy:spark_puff | Spark Puff | enm_cloud_puff (Cloud Puff) | library |  | 8.4 | enm_thunder_bird 9.5 | shared with enemy:storm_wisp, enemy:hail_cloud |
| boss:rumble | Rumble | bos_shadow_lord (Shadow Lord) | library |  | 1.5 | bos_storm_roc 10.4 | poor match (library has bos_storm_roc at 10.4) |
| npc:pip | Pip | npc_child (Village Child) | library |  | 3.7 | chr_sky_pilot 5.4 | shared with ped:kite_flyer |
| npc:barley | Barley | npc_king (Old King) | library |  | 2.8 | npc_talking_goat 5 | figure: not the species or sex the look tags say |
| npc:dot | Dot | npc_sheep_farmer (Sheep Villager) | library |  | 1.8 | npc_hedgehog_shopkeeper 4.3 | poor match (library has npc_hedgehog_shopkeeper at 4.3) |
| weapon:shepherds_crook | Shepherd's Crook | wpn_steel_shortsword (Steel Shortsword) | library |  | 1.9 | wpn_shepherd_crook 17.5 | poor match (library has wpn_shepherd_crook at 17.5) |
| ped:kite_flyer | kite_flyer | npc_child (Village Child) | library |  | 5.3 | chr_origami_fox 9.2 | shared with npc:pip |
| creature:cliff_quail | Cliff Quail | crt_hover_ray (Hover Ray) | library |  | 1 | crt_quail 11.1 | poor match (library has crt_quail at 11.1) |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Juniper | chr_farm_girl (Farm Girl) | library |  | 6 |
| enemy:gust_sprite | Gust Sprite | enm_wind_spirit (Wind Spirit) | library |  | 17.4 |
| npc:granny_wren | Granny Wren | npc_old_woman (Grandmother) | library |  | 4.7 |
| npc:tamsin | Tamsin | npc_candy_vendor (Candy Vendor) | library |  | 2 |
| npc:old_moss | Old Moss | npc_hermit (Hermit) | library | 80 | 3.8 |
| npc:fennel | Fennel | chr_ranger_girl (Ranger Girl) | library |  | 5.8 |
| npc:rook | Rook | npc_sky_captain (Airship Captain) | library | -168 | 3.2 |
| npc:rumble | Rumble | npc_ghost_lady (Ghost Lady) | library |  |  |
| item:clover_bundle | Clover Bundle | itm_fibre_bundle (Fibre Bundle) | library | 60 | 12 |
| item:lamb_bell | Lamb Bell | itm_brass_bird (Brass Bird) | library |  | 5.7 |
| item:shrine_charm | Shrine Charm | itm_moon_stone (Moon Stone) | library |  | 7.4 |
| item:wind_chime | Wind Chime | itm_crystal_key (Crystal Key) | library |  | 6.7 |
| item:wool_tufts | Wool Tufts | itm_pearl (Pearl) | library |  | 3.7 |
| item:honey_bun | Honey Bun | itm_berry_pie (Berry Pie) | library |  | 2.9 |
| item:goat_hop_charm | Goat Hop Charm | itm_lantern_charm (Lantern Charm) | library |  | 5.8 |
| item:shepherds_journal_page | Shepherd's Journal Page | itm_torn_page (Torn Page) | library |  | 13.3 |
| item:climbing_gloves | Climbing Gloves | itm_climbing_gloves (Climbing Gloves) | library |  | 18.7 |
| item:magnet_bell | Magnet Bell | itm_magnet_charm (Magnet Charm) | library |  | 8.2 |
| item:swift_boots | Swift Boots | itm_speed_token (Speed Token) | library | -106 | 4 |
| item:wheat | Wheat | itm_wheat_bundle (Wheat Bundle) | library |  | 22 |
| item:raw_hare | Raw Hare | itm_raw_meat (Raw Meat) | library |  | 15.8 |
| item:roast_hare | Roast Hare | itm_roast_leg (Roast Leg) | library |  | 13.8 |
| item:raw_quail | Raw Quail | itm_raw_meat (Raw Meat) | library |  | 17.7 |
| item:roast_quail | Roast Quail | itm_roast_chicken (Roast Chicken) | library |  | 6.9 |
| item:raw_boar_meat | Raw Boar Meat | itm_raw_meat (Raw Meat) | library |  | 19.4 |
| item:boar_roast | Boar Roast | itm_roast_leg (Roast Leg) | library |  | 6.9 |
| item:egg | Egg | itm_eggs (Eggs) | library |  | 11 |
| item:fried_egg | Fried Egg | itm_fried_egg (Fried Egg) | library |  | 14.4 |
| item:torn_letter | Torn Letter | itm_folded_note (Folded Note) | library |  | 16.5 |
| item:miners_scrap | Miner's Scrap | itm_folded_note (Folded Note) | library |  | 15.1 |
| item:millwrights_tag | Millwright's Tag | itm_folded_note (Folded Note) | library |  | 15.1 |
| vehicle:bramble | Bramble | veh_brown_horse (Brown Horse) | library |  | 2.5 |
| vehicle:cloudhorn | Cloudhorn | veh_grey_horse (Grey Horse) | library |  | 5 |
| vehicle:wool_cart | Wool Cart | veh_covered_wagon (Covered Wagon) | library |  | 8.3 |
| vehicle:breeze_skiff | Breeze Skiff | veh_hover_bike (Hover Bike) | library |  | 2.3 |
| vehicle:_wreck_heavy | _wreck_heavy | veh_wreck_truck (Burnt Truck) | library |  |  |
| vehicle:_wreck_car | _wreck_car | veh_wreck_car (Burnt Car) | library |  |  |
| ped:village_shepherd | village_shepherd | npc_farmer (Farmer) | library |  | 9 |
| ped:mill_worker | mill_worker | npc_baker (Baker) | library |  | 9.8 |
| creature:meadow_hare | Meadow Hare | crt_brown_rabbit (Brown Rabbit) | library |  | 12.8 |
| creature:pine_boar | Pine Boar | crt_wild_boar (Wild Boar) | library |  | 16.7 |
| creature:cloud_sheep | Cloud Sheep | crt_sheep (Sheep) | library |  | 13.1 |
| creature:hen_pheasant | Hen Pheasant | crt_hen (Hen) | library |  | 3.6 |
| creature:pine_marten | Pine Marten | crt_bear_cub (Bear Cub) | library |  | 2.7 |
| creature:wild_sky_goat | Wild Sky-Goat | crt_white_goat (White Goat) | library |  | 12.3 |

### World slots (134 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_farm_girl (Farm Girl) | 0 |
| proj:hail_cloud | prj_ice_shard (Ice Shard) | 3 |
| proj:spark_puff | prj_lightning_orb (Lightning Orb) | 3 |
| proj:rumble | prj_dark_orb (Dark Orb) | 3 |
| portrait:granny_wren | npc_old_woman (Grandmother) | 0 |
| portrait:tamsin | npc_candy_vendor (Candy Vendor) | 0 |
| portrait:pip | npc_child (Village Child) | 0 |
| portrait:old_moss | npc_hermit (Hermit) | 0 |
| portrait:barley | npc_king (Old King) | 0 |
| portrait:fennel | chr_ranger_girl (Ranger Girl) | 0 |
| portrait:rook | npc_sky_captain (Airship Captain) | 0 |
| portrait:dot | npc_sheep_farmer (Sheep Villager) | 0 |
| portrait:rumble | npc_ghost_lady (Ghost Lady) | 0 |
| object:home_safehouse | prop_log_cabin (Log Cabin) | 2 |
| objtype:safehouse:village | prop_safehouse_walk_up (Safehouse Walk-Up) | 2 |
| object:home_fold_bed | prop_quilt_bed (Quilt Bed) | 1 |
| objtype:bed:village | prop_quilt_bed (Quilt Bed) | 1 |
| object:wool_chest | prop_storage_crate (Storage Crate) | 0 |
| objtype:storage:village | prop_storage_crate (Storage Crate) | 0 |
| object:meadow_sign | prop_village_village_signpost (Village Signpost) | 2 |
| objtype:sign:village | obj_sign_wood (Wood Sign) | 2 |
| object:petal_charm_altar | obj_altar_wood (Wood Altar) | 0 |
| objtype:altar:meadow | obj_altar_wood (Wood Altar) | 0 |
| object:breeze_charm_altar | obj_altar_wood (Wood Altar) | 0 |
| objtype:altar:sky_islands | obj_altar_wood (Wood Altar) | 0 |
| object:moss_charm_altar | obj_altar_wood (Wood Altar) | 0 |
| objtype:altar:forest | obj_altar_wood (Wood Altar) | 0 |
| object:wind_chime_door | obj_portal_wood (Wood Portal) | 0 |
| objtype:portal:forest | obj_portal_wood (Wood Portal) | 0 |
| object:calm_bell_a | obj_switch_wood (Wood Switch) | 0 |
| objtype:switch:mountain | obj_switch_wood (Wood Switch) | 0 |
| object:calm_bell_b | obj_switch_wood (Wood Switch) | 0 |
| object:calm_bell_c | obj_switch_wood (Wood Switch) | 0 |
| poi:safehouse:village | prop_log_cabin (Log Cabin) | 1 |
| landmark:home_fold | obj_laser_gate_wood (Wood Laser Gate) | 11 |
| poi:shop:village | prop_pawn_shop (Pawn Shop) | 3 |
| landmark:tamsins_stall | prop_village_market_stall (Market Stall) | 11 |
| poi:hangout:village | prop_diner (Diner) | 0 |
| landmark:wrens_cottage | prop_village_thatched_cottage (Thatched Cottage) | 11 |
| terrain:village:road | tex_road_dirt_road (Dirt Road) | 1 |
| terrain:village:facade | tex_facade_timber_frame (Timber Frame Facade) | 0 |
| terrain:village:roof | tex_city_roof (City Roof) | 3 |
| poi:ruin:meadow | prop_ruined_watchtower (Ruined Watchtower) | 0 |
| landmark:petal_shrine | prop_meadow_blossom_tree (Blossom Tree) | 11 |
| poi:landmark:meadow | prop_meadow_gazebo (Gazebo) | 3 |
| landmark:long_rope_bridge | obj_moving_platform_wood (Wood Moving Platform) | 11 |
| terrain:meadow:road | tex_road_dirt_road (Dirt Road) | 0 |
| terrain:meadow:facade | tex_meadow_wall (Meadow Wall) | 0 |
| terrain:meadow:roof | tex_city_roof (City Roof) | 3 |
| poi:tower:sky_islands | prop_ruined_watchtower (Ruined Watchtower) | 1 |
| landmark:great_windmill | prop_sky_islands_sky_windmill (Sky Windmill) | 11 |
| poi:ruin:sky_islands | prop_ruined_watchtower (Ruined Watchtower) | 0 |
| landmark:breeze_shrine | prop_sky_islands_wind_chimes (Wind Chimes) | 11 |
| poi:hangout:sky_islands | prop_diner (Diner) | 0 |
| landmark:pips_mill | prop_sky_islands_weather_vane (Weather Vane) | 11 |
| terrain:sky_islands:road | tex_sky_islands_path (Sky Islands Path) | 0 |
| poi:ruin:forest | prop_ruined_watchtower (Ruined Watchtower) | 0 |
| landmark:moss_shrine | prop_forest_forest_shrine (Forest Shrine) | 11 |
| poi:hangout:forest | prop_diner (Diner) | 0 |
| landmark:hermits_hut | prop_forest_pine_tree (Pine Tree) | 11 |
| terrain:forest:road | tex_road_dirt_road (Dirt Road) | 0 |
| backdrop:forest:far | bg_forest_far (Forest Far Layer) | 0 |
| backdrop:forest:mid | bg_forest_mid (Forest Mid Layer) | 0 |
| backdrop:forest:near | bg_forest_near (Forest Near Layer) | 0 |
| backdrop:mountain:far | bg_mountain_far (Mountain Far Layer) | 0 |
| backdrop:mountain:mid | bg_mountain_mid (Mountain Mid Layer) | 0 |
| backdrop:mountain:near | bg_mountain_near (Mountain Near Layer) | 0 |
| backdrop:sky_islands:far | bg_sky_islands_far (Sky Islands Far Layer) | 0 |
| backdrop:sky_islands:mid | bg_sky_islands_mid (Sky Islands Mid Layer) | 0 |
| backdrop:sky_islands:near | bg_sky_islands_near (Sky Islands Near Layer) | 0 |
| backdrop:village:far | bg_village_far (Village Far Layer) | 0 |
| backdrop:village:mid | bg_village_mid (Village Mid Layer) | 0 |
| backdrop:village:near | bg_village_near (Village Near Layer) | 0 |
| landmark:calm_bells | prop_mountain_rope_bridge_anchor (Rope Bridge Anchor) | 11 |
| landmark:poi_1 | prop_black_spire_gate (Black Spire Gate) | 11 |
| landmark:thunder_peak | prop_mountain_mine_entrance (Mine Entrance) | 11 |
| objtype:checkpoint:mountain | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:chest:village | obj_chest_wood (Wood Chest) | 0 |
| objtype:door:mountain | obj_door_wood (Wood Door) | 0 |
| objtype:door:village | obj_door_wood (Wood Door) | 0 |
| prop:forest:bush | prop_forest_berry_bush (Berry Bush) | 2 |
| prop:forest:furniture | prop_forest_log_bench (Log Bench) | 1 |
| prop:forest:furniture:hangout | prop_forest_stump_table (Stump Table) | 0 |
| prop:forest:light | prop_forest_firefly_jar (Firefly Jar) | 2 |
| prop:forest:rock | prop_forest_fallen_log (Fallen Log) | 2 |
| prop:forest:small | prop_forest_acorns_and_pebbles (Acorns And Pebbles) | 2 |
| prop:forest:tall | prop_forest_birch_tree (Birch Tree) | 2 |
| prop:forest:water | prop_forest_cattail_reeds (Cattail Reeds) | 1 |
| prop:meadow:bush | prop_meadow_lavender_bush (Lavender Bush) | 2 |
| prop:meadow:light | prop_meadow_candle_lantern (Candle Lantern) | 2 |
| prop:meadow:rock | prop_meadow_field_stone (Field Stone) | 2 |
| prop:meadow:sign | prop_meadow_meadow_sign (Meadow Sign) | 2 |
| prop:meadow:small | prop_meadow_clover_patch (Clover Patch) | 2 |
| prop:meadow:tall | prop_meadow_blossom_tree (Blossom Tree) | 2 |
| prop:meadow:water | prop_meadow_pond_reeds (Pond Reeds) | 1 |
| prop:mountain:bush | prop_mountain_alpine_shrub (Alpine Shrub) | 2 |
| prop:mountain:container | prop_mountain_backpack (Backpack) | 2 |
| prop:mountain:light | prop_mountain_beacon_post (Beacon Post) | 2 |
| prop:mountain:rock | prop_mountain_cracked_rock (Cracked Rock) | 2 |
| prop:mountain:sign | prop_mountain_trail_sign (Trail Sign) | 2 |
| prop:mountain:small | prop_mountain_mountain_flowers (Mountain Flowers) | 2 |
| prop:mountain:tall | prop_mountain_mountain_pine (Mountain Pine) | 2 |
| prop:sky_islands:bush | prop_sky_islands_blossom_bush (Blossom Bush) | 2 |
| prop:sky_islands:furniture | prop_sky_islands_brass_telescope (Brass Telescope) | 1 |
| prop:sky_islands:furniture:hangout | prop_sky_islands_cloud_bench (Cloud Bench) | 1 |
| prop:sky_islands:light | prop_sky_islands_sky_lantern (Sky Lantern) | 2 |
| prop:sky_islands:rock | prop_sky_islands_cloud_puff (Cloud Puff) | 2 |
| prop:sky_islands:small | prop_sky_islands_sky_flowers (Sky Flowers) | 2 |
| prop:sky_islands:tall | prop_sky_islands_sky_pine (Sky Pine) | 2 |
| prop:village:container | prop_village_apple_barrel (Apple Barrel) | 2 |
| prop:village:furniture | prop_village_market_bench (Market Bench) | 1 |
| prop:village:furniture:hangout | prop_village_tavern_table (Tavern Table) | 0 |
| prop:village:light | prop_village_candle_window_lamp (Candle Window Lamp) | 2 |
| prop:village:sign | prop_village_village_signpost (Village Signpost) | 2 |
| prop:village:small | prop_village_bucket (Bucket) | 2 |
| prop:village:tall | prop_village_village_oak (Village Oak) | 2 |
| terrain:forest:floor | tex_forest_floor (Forest Floor) | 0 |
| terrain:forest:path | tex_forest_path (Forest Path) | 0 |
| terrain:forest:roof | tex_city_roof (City Roof) | 3 |
| terrain:forest:wall | tex_forest_wall (Forest Wall) | 0 |
| terrain:meadow:floor | tex_meadow_floor (Meadow Floor) | 0 |
| terrain:meadow:path | tex_meadow_path (Meadow Path) | 0 |
| terrain:meadow:wall | tex_meadow_wall (Meadow Wall) | 0 |
| terrain:mountain:floor | tex_mountain_floor (Mountain Floor) | 0 |
| terrain:mountain:path | tex_mountain_path (Mountain Path) | 0 |
| terrain:mountain:wall | tex_mountain_wall (Mountain Wall) | 0 |
| terrain:sky_islands:floor | tex_sky_islands_floor (Sky Islands Floor) | 0 |
| terrain:sky_islands:path | tex_sky_islands_path (Sky Islands Path) | 0 |
| terrain:sky_islands:roof | tex_city_roof (City Roof) | 3 |
| terrain:sky_islands:wall | tex_sky_islands_wall (Sky Islands Wall) | 0 |
| terrain:village:floor | tex_village_floor (Village Floor) | 0 |
| terrain:village:path | tex_village_path (Village Path) | 0 |
| terrain:village:sidewalk | tex_city_sidewalk (City Sidewalk) | 3 |
| terrain:village:wall | tex_village_wall (Village Wall) | 1 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Ride giant sky-goats between floating islands, herd lost lambs home and calm the storm.
Synopsis: You are Juniper, a young sky shepherd who rides woolly sky-goats between floating islands. Herd lost lambs home to Home Fold, earn Lamb Bells to open new islands, and ring the Calm Bells to soothe Rumble on Storm Crown.
Goal: Defeat Rumble at Storm Crown.

## Intro
- Defeat Rumble at Storm Crown to calm the storm.
- Start in Meadowfold. Talk to Granny Wren at Wren's Cottage.
- The scattered lambs need you to bring them home.

## Quests
* A Goat Named Barley (main): Talk to Granny Wren at Wren's Cottage, then buy a Clover Bundle at Tamsin's Stall. Feed it to Barley to tame your first sky-goat.
    1. Talk to Granny Wren at Wren's Cottage    [talk granny_wren]
    2. Reach Tamsin's Stall in Meadowfold    [reach tamsins_stall]
    3. Talk to Tamsin and take a Clover Bundle    [talk tamsin]
    4. Tame an animal    [tame ]
* Over the Long Rope Bridge (main): Drive to the Long Rope Bridge in the Blossom Terraces, then take Dot to Home Fold in Meadowfold. Ride to the Long Rope Bridge in Blossom Terraces, meet Rook, and lead a lost lamb home to Home Fold.
    1. Drive to the Long Rope Bridge in the Blossom Terraces    [drive  -> long_rope_bridge]
    2. Talk to Rook at the Long Rope Bridge    [talk rook]
    3. Reach the Long Rope Bridge in the Blossom Terraces    [reach long_rope_bridge]
    4. Bring Dot to Home Fold    [escort dot -> home_fold]
* Petal Shrine Morning (main): Walk to the Petal Shrine in Blossom Terraces and wake it. You get the first Shrine Charm and Fennel's tips on where lambs hide.
    1. Find 1 secret stash in Blossom Terraces    [discover secret]
    2. Reach the Petal Shrine in Blossom Terraces    [reach petal_shrine]
    3. Wake the Petal Shrine    [activate petal_charm_altar]
* Three Bells Ringing (main): Reach the Petal Shrine in the Blossom Terraces, take Dot to Home Fold in Meadowfold, then talk to Granny Wren at Wren's Cottage. Herd two more lambs past the Thistle Hoppers to Home Fold.
    1. Find the lost lambs at the Petal Shrine    [reach petal_shrine]
    2. Lead the lambs to Home Fold    [escort dot -> home_fold]
    3. Talk to Granny Wren at Wren's Cottage    [talk granny_wren]
* Tamsin's Bun Run: Carry Honey Buns from Tamsin's Stall over the Long Rope Bridge. Tamsin pays you in Wool Tufts.
    1. Take 2 Honey Buns from Tamsin's Stall    [collect honey_bun x2]
    2. Bring the Honey Buns to Fennel at the Long Rope Bridge    [deliver honey_bun -> fennel x2]
* Fix the Sails at Pip's Mill (main): Talk to Pip at Pip's Mill, find 3 Wool Tufts at Storm Crown, then talk to Pip at Pip's Mill. Pip gives you the Goat Hop Charm so you can hop island gaps.
    1. Talk to Pip at Pip's Mill    [talk pip]
    2. Find 3 Wool Tufts at Storm Crown    [collect wool_tufts x3]
    3. Talk to Pip at Pip's Mill    [talk pip]
* Wind Road Roundup (main): Ride the wind roads to the Great Windmill, hop the gaps and dodge Gust Sprites to bring Dot home. You earn Lamb Bells.
    1. Escort Dot to the Great Windmill    [escort dot -> great_windmill]
    2. Defeat the 2 Gust Sprites at the Great Windmill    [defeat gust_sprite x2]
    3. Drive to Home Fold in Meadowfold    [drive  -> home_fold]
* Wake the Breeze Shrine (main): Reach the Breeze Shrine in Windmill Reach and wake it.
    1. Reach the Breeze Shrine in Windmill Reach    [reach breeze_shrine]
    2. Wake the Breeze Shrine    [activate breeze_charm_altar]
* Wind Road Race: Race Cloudhorn from Pip's Mill along the wind roads through 5 checkpoints before time runs out. Pays Wool Tufts every win.
    1. Race to the Great Windmill in Windmill Reach    [race pips_mill -> great_windmill x5]
    2. Drive to Pip's Mill in Windmill Reach    [drive  -> pips_mill]
* Old Moss Listens (main): Find Old Moss at the Hermit's Hut on Mistpine Isle. He explains that Rumble is lonely, and you learn to climb the misty ledges.
    1. Reach the Hermit's Hut on Mistpine Isle    [reach hermits_hut]
    2. Talk to Old Moss at the Hermit's Hut    [talk old_moss]
    3. Find 1 hidden place on Mistpine Isle    [discover ]
    4. Reach the Moss Shrine on Mistpine Isle    [reach moss_shrine]
* Dot in the Mist (main): Free Dot from Rook's pen and bring her to the Moss Shrine. You get the third Shrine Charm and the Wind Chime.
    1. Reach the Moss Shrine on Mistpine Isle    [reach moss_shrine]
    2. Talk to Dot in Rook's pen on Mistpine Isle    [talk dot]
    3. Take Dot to Moss Shrine on Mistpine Isle    [escort dot -> moss_shrine]
    4. Talk to Old Moss at the Moss Shrine    [talk old_moss]
* Lost Pages: Find hidden Shepherd's Journal Pages on Mistpine Isle. They show where the last lambs sleep. You earn Wool Tufts.
    1. Find 2 hidden stashes on Mistpine Isle    [discover secret x2]
    2. Collect 2 Shepherd's Journal Pages    [collect shepherds_journal_page x2]
* Calm the Storm Crown (main): Reach the Thunder Peak at Storm Crown, use the First Calm Bell at the Calm Bells, then survive until the end.
    1. Reach the Thunder Peak at Storm Crown    [reach thunder_peak]
    2. Ring the 3 Calm Bells at Thunder Peak    [activate calm_bell_a x3]
    3. Survive Rumble's storm at Thunder Peak    [survive  x30]

## Regions
* Banner: Meadowfold: Granny Wren waits at her cottage with your first task.
    sign: Home Fold is here. Bring lost lambs back to earn Lamb Bells. 3 Lamb Bells open Windmill Reach.
* Banner: Blossom Terraces: Three lost lambs and Thistle Hoppers are on these terraces.
* Banner: Windmill Reach: Pip keeps the mill and gives you the Goat Hop Charm.
* Banner: Mistpine Isle: Old Moss waits here, and Dot the small lamb is lost nearby.
* Banner: Storm Crown: Rumble the storm spirit is lonely. Ring the 3 Calm Bells.

## Conversations
### Granny Wren (main quest giver, Meadowfold)
  entry [quest three_bells_ringing done] -> done3
  entry [quest three_bells_ringing active] -> bells_active
  entry [quest petal_shrine_morning done] -> bells_offer
  entry [quest over_the_long_rope_bridge active] -> bridge_active
  entry [quest a_goat_named_barley done] -> bridge_offer
  entry [quest a_goat_named_barley active] -> barley_active
  entry [default] -> first
  first: Granny Wren: You are at Wren's Cottage, so you have found me, Juniper. Next, go to Tamsin's Stall in Meadowfold. Barley is waiting for you, little lamb-tender.
  first2: Granny Wren: Reach Tamsin's Stall in Meadowfold and talk to Tamsin. Buy a Clover Bundle there. Feed it to Barley to tame him, and he will carry you across the sky.
  barley_active: Granny Wren: Reach Tamsin's Stall in Meadowfold. She has a Clover Bundle for you. Then tame a goat to ride.
  bridge_offer: Granny Wren: Drive to the Long Rope Bridge in the Blossom Terraces. Lost lambs wander there. The bridge sways, so ride slow.
  bridge_active: Granny Wren: Ride to the Long Rope Bridge in the Blossom Terraces and bring the lambs home. Take your time, little lamb-tender.
  bells_offer: Granny Wren: Three bells open the way to Windmill Reach. I am proud of you.
  bells_active: Granny Wren: Each lamb you bring to Home Fold earns one. Mind the Thistle Hoppers on the way.
  done3: Granny Wren: Windmill Reach is open now. Pip waits at Pip's Mill. Bring Dot home safe too, she is my favourite.
### Tamsin (shopkeeper, Meadowfold) sells: Clover Bundle 20, Honey Bun 60
  entry [quest a1_buns_for_tamsin active] -> bun_active
  entry [quest a_goat_named_barley active] -> tame_step
  entry [default] -> shop
  tame_step: Tamsin: Take this Clover Bundle, dear shepherd. Next step: tame an animal. Hold out the clover to a wild goat and it will follow you.
      {give_item clover_bundle}
  shop: Tamsin: I sell Clover Bundles, which tame goats, and Honey Buns, which heal you after a fall. Pay in Wool Tufts. Want a job too?
      > "Hear about the Bun Run (Honey Bun job)"
      > "Just shopping"
  buns: Tamsin: Find 2 Honey Buns at Tamsin's Stall, then take them to Fennel on Blossom Terraces. You get Wool Tufts. I would go, but the bridges are so high.
  bun_active: Tamsin: Find 2 Honey Buns at Tamsin's Stall and deliver them to Fennel on Blossom Terraces. Thank you, dear shepherd!
### Pip (second giver, Windmill Reach)
  entry [quest wind_road_roundup done] -> shrine_offer
  entry [quest wind_road_roundup active] -> round_active
  entry [quest pips_mill done] -> round_offer
  entry [quest pips_mill active] -> mill_active
  entry [default] -> first
  first: Pip: Drive to Pip's Mill in Windmill Reach. I will fix the sails and give you the Goat Hop Charm to hop gaps. Hurry, Shepherd Juniper!
  mill_active: Pip: Find 3 Wool Tufts and bring them to me. They patch the sails. You will get the Goat Hop Charm, Shepherd Juniper!
  round_offer: Pip: Drive to the Great Windmill in Windmill Reach. Lambs are stuck near it. Bring them home and the wind roads open. Dodge the Gust Sprites!
  round_active: Pip: Drive to the Great Windmill in Windmill Reach, then bring the lambs home. Hop gaps with the Goat Hop Charm.
  shrine_offer: Pip: Reach the Breeze Shrine in Windmill Reach and wake it. You get a Shrine Charm for the Storm Crown gate. Quick, Shepherd Juniper!
### Old Moss (shrine keeper, Mistpine Isle)
  entry [quest dot_in_the_mist active & flag chose_forgive_rook not & flag chose_send_rook_home not] -> forgive
  entry [quest dot_in_the_mist active] -> dot_after
  entry [quest old_moss_listens done] -> dot_offer
  entry [quest old_moss_listens active] -> find_place
  entry [default] -> first
  first: Old Moss: Reach Hermit's Hut on Mistpine Isle. Come talk to me there. I will tell you about the storm. Rumble is lonely, not angry.
  find_place: Old Moss: Find a new place on the map. Explore Mistpine Isle until one appears. Storm Wisps chase you, so sprint. Hail Clouds mark where hail lands.
  dot_offer: Old Moss: Escape the pursuit first. Rook's Storm Wisps are after you. Then talk to Dot. You will free her and I will help.
  forgive: Old Moss: Dot is free. Rook asks for a second chance. Choose to forgive Rook or send him home.
      > "Forgive Rook (he cheers you on at the Calm Bells)" {set_flag chose_forgive_rook}
      > "Send him home (he stays at the Long Rope Bridge)" {set_flag chose_send_rook_home}
  forgave: Old Moss: Good, young one. Now take Dot to Moss Shrine on Mistpine Isle.
  sent: Old Moss: As you wish, young one. Now take Dot to Moss Shrine on Mistpine Isle.
  dot_after: Old Moss: Take Dot to Moss Shrine on Mistpine Isle. Then wake the shrine and listen.
### Barley (ally, Juniper's first sky-goat, Meadowfold)
  entry [quest a_goat_named_barley done] -> after
  entry [default] -> first
  first: Barley: Bleat! Head on to the Blossom Terraces next, my shepherd. Bring clover, please.
  after: Barley: Head on to the Blossom Terraces, my shepherd. Rook is there. Snort.
### Fennel (informant, Blossom Terraces)
  entry [quest petal_shrine_morning done] -> after
  entry [quest petal_shrine_morning active] -> active
  entry [default] -> first
  first: Fennel: Guess what, Juni! Find a hidden stash in a building or on a roof. It holds a Shepherd's Journal Page. Then wake the Petal Shrine for a Shrine Charm.
  active: Fennel: Guess what? The stash is still hidden. Search a building or roof, then reach Petal Shrine.
  after: Fennel: Guess what, Juni! Rook's pen has been quiet. I will keep watching it for you.
### Rook (rival, Blossom Terraces)
  entry [flag chose_forgive_rook is] -> forgiven
  entry [quest dot_in_the_mist done] -> asks
  entry [quest over_the_long_rope_bridge active] -> again
  entry [default] -> first
  first: Rook: I got to the other bells before you.
  again: Rook: Reach the Long Rope Bridge in the Blossom Terraces. Then bring the lamb to Home Fold.
  asks: Rook: I took Dot, and I was wrong. Will you give me a second chance, kid?
  pick: Juniper: Forgive Rook, or send him home?
      > "Forgive him (he cheers you on at the Calm Bells)" {set_flag chose_forgive_rook}
      > "Send him home (he stays at the Long Rope Bridge)"
  yes: Rook: Thanks, kid. I will wait at the Calm Bells on Storm Crown and cheer you on.
  no: Rook: Fair enough. I will go back to the Long Rope Bridge. Sorry, kid.
  forgiven: Rook: Go ring the Calm Bells on Storm Crown, friend. I will be right behind you.
### Dot (the smallest lamb, can be saved, Mistpine Isle)
  entry [quest dot_in_the_mist done] -> done
  entry [default] -> first
  first: Dot: Juni! Talk to Old Moss at Hermit's Hut. He will help us. Then take me home.
  done: Dot: Juni, I am home soon. Granny's lap is next. Thank you.
### Rumble (boss, Spirit of the Storm Crown, Storm Crown)
  entry [quest calm_the_storm_crown done] -> after
  entry [default] -> first
  first: Rumble: Rumble waits here at Storm Crown. Be ready. Storm Wisps chase you, small one. Sprint to outrun them.
  after: Rumble: I am calm now, small one. Should I stay awake as guardian, or sleep?
  pick: Juniper: What should Rumble do?
      > "Stay as guardian (Rumble watches over the herds)" {set_flag chose_rumble_stays}
      > "Sleep (the skies turn clear and still)"
  stay: Rumble: I will guard the herds. Thank you, small one.
  sleep: Rumble: I will sleep. The skies will be clear. Goodbye, small one.

## Items
- Clover Bundle (food): Feed it to a wild sky-goat to tame it. Buy more at Tamsin's Stall in Meadowfold.
- Lamb Bell (collectible): Earned for each lamb returned to Home Fold. Gather 3 to open Windmill Reach and 6 to open Mistpine Isle.
- Shrine Charm (quest): Wake each old shrine to earn one. Collect 3 to earn the Wind Chime.
- Wind Chime (key): Opens the wind road to Storm Crown from Mistpine Isle. Carry it to the Wind Chime Door.
- Wool Tufts (currency): Spend at Tamsin's Stall on treats and charms. Pip also needs 3 to fix the sails.
- Honey Bun (food): Restores a heart after a gust knocks you down. Buy it at Tamsin's Stall.
- Goat Hop Charm (ability): Lets you vault over island gaps. Pip gives it to you in Windmill Reach.
- Shepherd's Journal Page (note): A lamb hid by the Petal Shrine in Blossom Terraces. Look behind the pink blossoms.
- Climbing Gloves (ability): Lets you climb ledges to reach high shortcuts and stashes.
- Magnet Bell (ability): Pulls nearby lambs and loose Wool Tufts toward you.
- Swift Boots (upgrade): Upgrade that makes you run faster. Outrun Storm Wisps with it.
- Wheat (food): Food that fills you a little. Share it with a hungry goat.
- Raw Hare (food): Fills you a little. Cook it at a campfire to fill you more.
- Roast Hare (food): Fills you well. Ready to eat as it is.
- Raw Quail (food): Fills you a little. Cook it at a campfire to fill you more.
- Roast Quail (food): Fills you well. Ready to eat as it is.
- Raw Boar Meat (food): Fills you a little. Cook it at a campfire to fill you more.
- Boar Roast (food): Fills you well. A big meal for a long ride.
- Egg (food): Fills you a little. Fry it to fill you more.
- Fried Egg (food): Fills you well. Ready to eat as it is.
- Torn Letter (note): Rook wrote: Rumble will come for Dot. A trap waits on Mistpine Isle. Tell no one.
- Miner's Scrap (note): Old Moss: Rumble is not angry, only lonely. The Calm Bells on Storm Crown can soothe it.
- Millwright's Tag (note): Pip's Mill keeps a spare Goat Hop Charm in the loft. Wind roads need it.

## Upgrades
- Swift Boots: You walk and ride faster.
- Cosy Scarf: You have more hearts.
- Wide Reach: Pickups fly to you from farther away.

## Bosses
* Rumble, Spirit of the Storm Crown
    intro: I am Rumble. I scatter herds. Ring the Calm Bells and dodge my storm. Step into the gaps between my shots!
    phase 1 (ring, rain, summon): My rings have gaps. Stand in a gap and the shots pass by you!
    phase 2 (wall, laser_sweep, ring): My beam sweeps across. Run the other way, then ring the next bell!
    defeat: Rumble is calm now. The storm clears and the lambs are safe. Rumble is not lonely anymore.

## Toasts, banners and hints from rules and quests
- [rule item_collected lamb_bell] toast: You have 3 Lamb Bells. The wind road to Windmill Reach is open.
- [rule item_collected lamb_bell] toast: You have 6 Lamb Bells. Mistpine Isle is open.
- [rule flag_set calm_bell_a_rung] banner: Rumble roars. Ring the other 2 Calm Bells.
- [rule boss_defeated rumble] toast: Rumble will guard the herds from the Storm Crown.
- [rule boss_defeated rumble] toast: Rumble sleeps. The skies are clear.
- [a_goat_named_barley rewards] call: Well done. Now ride Barley to the Long Rope Bridge and find a lost lamb.
- [over_the_long_rope_bridge rewards] call: Lovely! Fennel says there is a shrine in Blossom Terraces. Go and see her.
- [petal_shrine_morning rewards] call: Two more lambs are on the terraces. Watch for Thistle Hoppers.
- [three_bells_ringing rewards] call: Windmill Reach is open. Go and see Pip at Pip's Mill.
- [a1_buns_for_tamsin rewards] call: Thank you! I could never cross that bridge myself.
- [pips_mill rewards] call: The sails are turning! Now ride the wind roads and bring the lambs home.
- [wind_road_roundup rewards] call: Six bells now! Rest a little, then climb to the Breeze Shrine.
- [breeze_shrine rewards] call: I have Dot now. Come to Mistpine Isle if you want her back.
- [old_moss_listens rewards] call: Rook has Dot in a pen near the Moss Shrine. Watch for Storm Wisps.
- [dot_in_the_mist rewards] call: Dot is safe! Take the wind road to Storm Crown. Be kind to Rumble.

## Endings
Win: You defeated Rumble and calmed the storm on Storm Crown. The sky is clear and every lamb is home.
Lose: Rumble's storm knocked you out of the sky. Ring the Calm Bells between its attacks, and eat a Honey Bun when you are low.

## What the comprehension tester saw
Title screen: "Woolwind" - Ride giant sky-goats between floating islands, herd lost lambs home and calm the storm.

Goal shown on the title screen: Defeat Rumble at Storm Crown.

Opening lines:
- Defeat Rumble at Storm Crown to calm the storm.
- Start in Meadowfold. Talk to Granny Wren at Wren's Cottage.
- The scattered lambs need you to bring them home.

Quest log: (empty)

Map: a mission marker labelled "Granny Wren: A Goat Named Barley".

Your first conversation (with Granny Wren):
Granny Wren: You are at Wren's Cottage, so you have found me, Juniper. Next, go to Tamsin's Stall in Meadowfold. Barley is waiting for you, little lamb-tender.
Granny Wren: Reach Tamsin's Stall in Meadowfold and talk to Tamsin. Buy a Clover Bundle there. Feed it to Barley to tame him, and he will carry you across the sky.

```

