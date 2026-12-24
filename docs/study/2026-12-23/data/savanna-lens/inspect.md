# Inspect: Golden Hour Safari

|  |  |
|---|---|
| kind | open world (city) |
| view / render / camera | top / 3d / (default) |
| genre (sheet) | - |
| open family / size | city / M |
| seed (play page) | 9153 |
| difficulty / minutes | relaxed / 30 |
| mature / themes | false / - |
| game / job | - / - |
| cost | - |
| shipped balance | {} |
| tagline | Drive your old jeep across the savanna and photograph wild animals for the magazine cover. |
| goal | Use the Lion Rock Photo Blind at the Lion Rock and take the cover photo of the White Rhino. |

## At a glance

- Verify now, static: NOT ok; 1 errors, 14 warnings, 0 code fixes it would apply.
- Verify now, full: NOT ok; 1 errors, 18 warnings; 12/12 playtests won; balance found {} (shipped {}).
- Plain-text issues: 0.
- World check: 1 issues (seal).
- Mission plan: a winning path; 10 missions on it.
- Assets: 153 slots, 0 generated, 0 missing, 7 flagged (poor match 3, shared 2, kind 2).

## Verify, static only

18635 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | checklist.fail |  | brief.checklist[5] | Brief requirement "The finale is tailing the White Rhino unseen to Rhino Wallow and taking the cover photo." is not met: 0 tail objectives (need 1). | Change the game so that has_objective tail (n 1) holds, or revise the requirement. |
| warn | region.layout_beats |  | regions[4].beats | hidden_valley is a top_arena region but none of its beats suit that layout. | Add one of: waves, boss, miniboss, ambush. |
| warn | flag.never_set |  | rules[3].if[0] | Flag "chose_let_vance_come" is checked here but nothing ever sets it. | Add { do: "set_flag", ref: "chose_let_vance_come" } to the dialogue choice, rule or quest stage that should set it, or give a switch flag "chose_let_vance_come". |
| warn | flag.unused |  | quests[0].rewards[0] | Flag "kitos_shop_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[2].rewards[2] | Flag "marsh_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[6].rewards[0] | Flag "red_cliffs_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[9].rewards[0] | Flag "valley_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[3].flag | Flag "giraffe_photo_taken" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[4].flag | Flag "elephant_photo_taken" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[5].flag | Flag "owl_photo_taken" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[6].flag | Flag "eagle_photo_taken" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | rule.never_fires |  | rules[0] | Rule photo_blind_lion never fires in any order of play: rule photo_blind_lion must fire (on interact lion_blind). | Check its trigger (interact lion_blind) and conditions. |
| warn | rule.never_fires |  | rules[3] | Rule vance_joins_scare never fires in any order of play: rule vance_joins_scare must fire (on enter_region hidden_valley). | Check its trigger (enter_region hidden_valley) and conditions. |
| warn | item.unobtainable |  | items[9] | Nothing gives the player acacia_feather: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | text.promise_unkept |  | items[5].desc | "Opens the gate to Hidden Valley." names "Hidden Valley" as where Rhino Map comes from, but it does not come from there. | Check it: the line may mean something else. If it is false: drop the sentence, or make the game do what it says. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

53859 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 9153 | mid | won | 58.8 | 0 | lions_at_lion_rock |  |
| 9153 | mid | won | 54.2 | 0 | tall_necks_at_tall_grove |  |
| 9153 | mid | won | 58.4 | 0 | birds_from_the_lookout |  |
| 9153 | mid | won | 34.9 | 0 | owls_at_night_camp |  |
| 9153 | mid | won | 73.2 | 0 | moyo_goes_home |  |
| 9153 | mid | won | 86.5 | 0 | the_trackers_rope |  |
| 9153 | mid | won | 20.4 | 0 | crowned_eagle |  |
| 9153 | mid | won | 20.3 | 0 | the_rhino_cave |  |
| 9153 | mid | won | 54.1 | 0 | eight_for_the_album |  |
| 9153 | mid | won | 88.5 | 0 | the_cover_shot |  |
| 9153 | mid | won | 14.5 | 0 | a1_savanna_sprint |  |
| 9153 | mid | won | 4.6 | 0 | a3_sunset_album |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | checklist.fail |  | brief.checklist[5] | Brief requirement "The finale is tailing the White Rhino unseen to Rhino Wallow and taking the cover photo." is not met: 0 tail objectives (need 1). | Change the game so that has_objective tail (n 1) holds, or revise the requirement. |
| warn | region.layout_beats |  | regions[4].beats | hidden_valley is a top_arena region but none of its beats suit that layout. | Add one of: waves, boss, miniboss, ambush. |
| warn | flag.never_set |  | rules[3].if[0] | Flag "chose_let_vance_come" is checked here but nothing ever sets it. | Add { do: "set_flag", ref: "chose_let_vance_come" } to the dialogue choice, rule or quest stage that should set it, or give a switch flag "chose_let_vance_come". |
| warn | flag.unused |  | quests[0].rewards[0] | Flag "kitos_shop_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[2].rewards[2] | Flag "marsh_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[6].rewards[0] | Flag "red_cliffs_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[9].rewards[0] | Flag "valley_open" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[3].flag | Flag "giraffe_photo_taken" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[4].flag | Flag "elephant_photo_taken" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[5].flag | Flag "owl_photo_taken" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[6].flag | Flag "eagle_photo_taken" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | rule.never_fires |  | rules[0] | Rule photo_blind_lion never fires in any order of play: rule photo_blind_lion must fire (on interact lion_blind). | Check its trigger (interact lion_blind) and conditions. |
| warn | rule.never_fires |  | rules[3] | Rule vance_joins_scare never fires in any order of play: rule vance_joins_scare must fire (on enter_region hidden_valley). | Check its trigger (enter_region hidden_valley) and conditions. |
| warn | item.unobtainable |  | items[9] | Nothing gives the player acacia_feather: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | text.promise_unkept |  | items[5].desc | "Opens the gate to Hidden Valley." names "Hidden Valley" as where Rhino Map comes from, but it does not come from there. | Check it: the line may mean something else. If it is false: drop the sentence, or make the game do what it says. |
| warn | world.check |  | regions[0] | The world check flags seal in open: red_cliffs reachable with its gates closed at 66,143. | Usually a generator limit; if a playtest also stalls there, simplify the beats of open near that spot. |
| warn | playtest.open_stage_unplayed |  | quests[2].stages[1] | Mission "Birds from the Lookout" (birds_from_the_lookout), stage 2 "Use the Lion Rock Photo Blind at the Lion Rock" (activate lion_blind) passed in the moment it began (seed 9153): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| warn | playtest.open_stage_unplayed |  | quests[4].stages[2] | Mission "Owls at Night Camp" (owls_at_night_camp), stage 3 "Collect 1 Wildlife Photo of the owls" (collect wildlife_photo) passed in the moment it began (seed 9153): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |
| warn | playtest.open_stage_unplayed |  | quests[11].stages[1] | Mission "The Cover Shot" (the_cover_shot), stage 2 "Use the Lion Rock Photo Blind at the Lion Rock" (activate lion_blind) passed in the moment it began (seed 9153): the player never plays it. | Drop the stage, or ask for something the player has not done yet: a talk that is not to the mission's own giver right after taking it, a place the mission has not just been at, a pursuit that is on when the stage begins. |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 9153): 4 areas. Checker: issues below.

|  |  |
|---|---|
| size | 256 x 256 |
| districts | 4 |
| pois | 11 |
| poiKinds | {"safehouse":1,"landmark":4,"shop":1,"tower":1,"hangout":1,"fishing":1,"camp":1,"cave":1} |
| buildings | 11 |
| roads | 203 |
| interiors | 3 |
| climbs | 0 |
| secrets | 23 |

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| open | waterhole_plains | top | 256x256 | 0 | object 22, npc 7, vehicle 2 |
| int_kitos_camp_shop | waterhole_plains | top | 16x12 | 0 | npc 1, object 1 |
| int_ranger_post | riverbend_marsh | top | 18x13 | 0 | npc 1 |
| hidden_valley | hidden_valley | top | 60x64 | 1 | object 3, enemy 23 |

World checker issues:

| area | kind | what |
|---|---|---|
| open | seal | red_cliffs reachable with its gates closed at 66,143 |

Open-world reach: 28477 tiles reachable with every gate closed, 55059 with gates opened.

## Districts

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | district |
|---|---|---|---|---|---|---|---|
| Waterhole Plains (waterhole_plains) START | top_open / meadow | 1 | acacia_forest | grumpy_buffalo 2 |  | waterhole_camp, lion_rock, kitos_camp_shop | village, density 1, traffic 1, peds 1, safe |
| Acacia Forest (acacia_forest) | top_open / forest | 3 | waterhole_plains, riverbend_marsh [quest birds_from_the_lookout] | baboon_troop 3, grumpy_buffalo 1.5 day |  | tall_grove, lookout_tower | wilds, density 2, traffic 0, peds 0 |
| Riverbend Marsh (riverbend_marsh) | top_open / swamp | 4 | acacia_forest, red_cliffs [quest moyo_goes_home] | hornet_cloud 3, baboon_troop 1 day, grumpy_buffalo 1 night |  | ranger_post, elephant_pool, night_camp | shore, density 2, traffic 0, peds 1 |
| Red Cliffs (red_cliffs) | top_open / mountain | 5 | riverbend_marsh, hidden_valley [key rhino_map] | hidden_leopard 3, hornet_cloud 1.5 day, grumpy_buffalo 1 |  | eagle_ledge, rhino_cave | highlands, density 3, traffic 0, peds 0 |
| Hidden Valley (hidden_valley) | top_arena / meadow | 6 | red_cliffs | hidden_leopard 2, hornet_cloud 1.5 |  | valley_gate, rhino_wallow |  |

## Missions and quests

Mission plan: won (paced); order: lions_at_lion_rock > tall_necks_at_tall_grove > birds_from_the_lookout > owls_at_night_camp > moyo_goes_home > the_trackers_rope > crowned_eagle > the_rhino_cave > eight_for_the_album > the_cover_shot.

### Lions at Lion Rock (lions_at_lion_rock)

story mission, act 1, from Ranger Amara, reward tier 1, rep savanna_rangers +1. Drive the Old Jeep to Lion Rock in Waterhole Plains and photograph the lions from the Photo Blind. Ranger Amara pays you and Kito's Camp Shop opens.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive car -> lion_rock | Drive the Old Jeep to Lion Rock | Drive to Lion Rock on the Waterhole Plains. Get in a car first. | Lion Rock (open 167,66) |  |  |
| 2 | activate giraffe_blind | Take a photo at the Photo Blind at Lion Rock | Use the Tall Grove Photo Blind in the Acacia Forest. | the Tall Grove Photo Blind (open 232,115) |  |  |
| 3 | talk ranger_amara | Show your photo to Ranger Amara at Waterhole Camp | Talk to Ranger Amara at Waterhole Camp on the Waterhole Plains. | Ranger Amara (open 188,65) |  |  |

### Tall Necks at Tall Grove (tall_necks_at_tall_grove)

story mission, act 1, from Ranger Amara, reward tier 2, requires quest lions_at_lion_rock, rep savanna_rangers +1. Talk to Ranger Amara at Waterhole Camp. She sends you to photograph giraffes at Tall Grove in Acacia Forest.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk ranger_amara | Talk to Ranger Amara at Waterhole Camp | Talk to Ranger Amara at Waterhole Camp on the Waterhole Plains. | Ranger Amara (open 188,65) |  |  |
| 2 | drive car -> tall_grove | Drive to Tall Grove in the Acacia Forest | Drive to Tall Grove in the Acacia Forest. Get in a car first. | Tall Grove (open 234,119) |  | vehicle_wrecked |
| 3 | activate lion_blind | Use the Lion Rock Photo Blind at the Lion Rock | Use the Lion Rock Photo Blind on the Waterhole Plains. | the Lion Rock Photo Blind (open 166,54) |  |  |
| 4 | talk ranger_amara | Talk to Ranger Amara at Waterhole Camp | Talk to Ranger Amara at Waterhole Camp on the Waterhole Plains. | Ranger Amara (open 188,65) |  |  |

### Birds from the Lookout (birds_from_the_lookout)

story mission, act 1, from Zuri, reward tier 2, requires quest tall_necks_at_tall_grove, rep savanna_rangers +1. Climb the Lookout Tower in Acacia Forest, photograph a rare bird and talk to Zuri. Zuri gives you the Headlamp that opens Riverbend Marsh.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach lookout_tower | Reach the top of Lookout Tower | Reach the Lookout Tower in the Acacia Forest. | the Lookout Tower (open 180,146) |  |  |
| 2 | activate lion_blind | Use the Lion Rock Photo Blind at the Lion Rock | Use the Lion Rock Photo Blind on the Waterhole Plains. | the Lion Rock Photo Blind (open 166,54) |  |  |
| 3 | talk zuri | Talk to Zuri at the Tall Grove | Talk to Zuri at Tall Grove in the Acacia Forest. | Zuri (open 234,118) |  |  |

### Savanna Sprint (a1_savanna_sprint)

activity mission, act 1, from place waterhole_camp, reward tier 1, repeatable, requires quest lions_at_lion_rock. Race the Old Jeep from Waterhole Camp to Lion Rock through 5 checkpoints. Pays Shillings every win.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | race waterhole_camp -> lion_rock x5 | Race from Waterhole Camp to Lion Rock | Race to checkpoint 1 of 5. | checkpoint 1 (open 167,68) | 3 | time_out |
| 2 | talk editor_lena | Talk to Editor Lena at Waterhole Camp | Talk to Editor Lena at Waterhole Camp on the Waterhole Plains. | Editor Lena (open 190,65) |  |  |

### Owls at Night Camp (owls_at_night_camp)

story mission, act 2, from Zuri, reward tier 2, requires quest birds_from_the_lookout, rep savanna_rangers +1. Drive to Night Camp in the Riverbend Marsh, find 2 hidden stashes in a building or on a roof, then find the Wildlife Photo on the Waterhole Plains. Night Camp becomes your second safehouse.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive  -> night_camp | Drive to Night Camp in the Riverbend Marsh | Drive to Night Camp in the Riverbend Marsh. Get in a vehicle first. | Night Camp (open 112,166) |  |  |
| 2 | discover secret x2 | Find 2 hidden owl spots near Night Camp | Read the Baraka's Old Map Scrap on the Waterhole Plains (0 of 2). | the Baraka's Old Map Scrap (open 215,45) |  |  |
| 3 | collect wildlife_photo | Collect 1 Wildlife Photo of the owls | Pick up a Wildlife Photo in the Riverbend Marsh. | a Wildlife Photo (open 112,166) |  |  |

### Moyo Goes Home (moyo_goes_home)

story mission, act 2, from Ranger Amara, reward tier 3, requires quest owls_at_night_camp, rep savanna_rangers +2. Talk to Moyo at the Night Camp. Lead the lost Elephant Calf Moyo from Riverbend Marsh to Elephant Pool. The rangers will trust you and you earn a Water Flask.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk moyo | Talk to Moyo at the Night Camp | Talk to Moyo at Night Camp in the Riverbend Marsh. | Moyo (open 112,165) |  |  |
| 2 | escort moyo -> elephant_pool | Lead Moyo to Elephant Pool past the Hornet Clouds | Go back for Moyo. | Moyo (open 112,165) |  | npc_dies moyo |
| 3 | talk ranger_tomas | Talk to Ranger Tomas at the Ranger Post | Talk to Ranger Tomas in Ranger Post in the Riverbend Marsh. | Ranger Post (open 112,138) |  |  |

### The Tracker's Rope (the_trackers_rope)

story mission, act 2, from Ranger Amara, reward tier 2, requires quest moyo_goes_home, rep savanna_rangers +1. Drive to the Ranger Post, then meet Baraka at the Red Cliffs. You get the Climbing Rope that opens the Red Cliffs.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | drive  -> ranger_post | Drive to Ranger Post in the Riverbend Marsh | Drive to Ranger Post in the Riverbend Marsh. Get in a vehicle first. | Ranger Post (open 112,139) |  |  |
| 2 | reach rhino_cave | Reach the Rhino Cave on the Red Cliffs | Reach Rhino Cave on the Red Cliffs. | Rhino Cave (open 69,139) |  |  |
| 3 | talk baraka | Talk to Baraka at the Red Cliffs | Talk to Baraka at Rhino Cave on the Red Cliffs. | Baraka (open 71,138) |  |  |

### Photograph the Crowned Eagle (crowned_eagle)

story mission, act 3, from Baraka, reward tier 3, requires quest the_trackers_rope, rep savanna_rangers +1. Find 2 hidden stashes in a building or on a roof, then talk to Vance Holt on the Red Cliffs and choose. Drive to Eagle Ledge in the Red Cliffs and photograph the Crowned Eagle.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | discover secret x2 | Find 2 hidden stashes in the Red Cliffs | Read the Baraka's Old Map Scrap on the Waterhole Plains (0 of 2). | the Baraka's Old Map Scrap (open 215,45) |  |  |
| 2 | activate eagle_blind | Take a photo at the Eagle Blind, Eagle Ledge | Use the Eagle Ledge Photo Blind on the Red Cliffs. | the Eagle Ledge Photo Blind (open 107,56) |  |  |
| 3 | choice ask_decided | Tell Vance Holt your choice | Talk to Vance Holt at Eagle Ledge on the Red Cliffs and make your choice. | Vance Holt (open 109,59) |  |  |

### Find the Rhino Map (the_rhino_cave)

story mission, act 3, from Baraka, reward tier 2, requires quest crowned_eagle, rep savanna_rangers +1. Talk to Baraka at the Rhino Cave. Find the Rhino Map on the Red Cliffs, then talk to Baraka at the Rhino Cave. Find the Rhino Map in Rhino Cave on the Red Cliffs.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | collect rhino_map | Find the Rhino Map inside Rhino Cave | Pick up the Rhino Map on the Red Cliffs. | the Rhino Map (open 69,139) |  |  |
| 2 | talk baraka | Talk to Baraka in the Red Cliffs | Talk to Baraka at Rhino Cave on the Red Cliffs. | Baraka (open 71,138) |  |  |

### Eight for the Album (eight_for_the_album)

story mission, act 3, from Ranger Amara, reward tier 2, requires quest birds_from_the_lookout, rep savanna_rangers +2. Show your Wildlife Photos to Ranger Amara at Waterhole Camp. She opens the road onward and you earn Shillings.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | collect wildlife_photo x2 | Collect 2 Wildlife Photos | Collect 2 Wildlife Photos on the Waterhole Plains (0 of 2). | a Wildlife Photo (open 167,56) |  |  |
| 2 | deliver wildlife_photo -> ranger_amara x2 | Show the photos to Ranger Amara at Waterhole Camp | Bring 2 Wildlife Photos to Ranger Amara at Waterhole Camp on the Waterhole Plains (0 of 2). | Ranger Amara (open 188,65) |  |  |

### Sunset Album (a3_sunset_album)

activity mission, act 3, from Editor Lena, reward tier 2, repeatable, requires quest crowned_eagle, rep camp_traders +1. Take a golden hour photo at the Lion Blind near Waterhole Camp. Editor Lena pays bonus Shillings.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | activate lion_blind | Take a photo at the Lion Blind, Lion Rock | Use the Lion Rock Photo Blind on the Waterhole Plains. | the Lion Rock Photo Blind (open 166,54) |  |  |

### The Cover Shot (the_cover_shot)

finale mission, act 3, from place valley_gate, reward tier 5, requires quest the_rhino_cave & quest eight_for_the_album, rep savanna_rangers +3. Use the Photo Blind at Lion Rock to take the cover photo. Editor Lena wants it for the magazine cover.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | reach rhino_wallow | Reach Rhino Wallow in Hidden Valley | Reach Rhino Wallow in the south of the Hidden Valley. Its entrance is on the Red Cliffs. | the way to the Hidden Valley (open 7,32) |  |  |
| 2 | activate lion_blind | Use the Lion Rock Photo Blind at the Lion Rock | Use the Lion Rock Photo Blind on the Waterhole Plains. | the Lion Rock Photo Blind (open 166,54) |  |  |

## Bosses

_(none)_

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Grumpy Buffalo (grumpy_buffalo) | charger | 3 / 3 / 1 | none |  | waterhole_plains, acacia_forest, riverbend_marsh, red_cliffs |
| Baboon Troop (baboon_troop) | swarm | 1 / 4 / 1 | none |  | acacia_forest, riverbend_marsh |
| Hornet Cloud (hornet_cloud) | flyer | 1 / 3 / 1 | poison |  | riverbend_marsh, red_cliffs, hidden_valley |
| Hidden Leopard (hidden_leopard) | ambusher | 2 / 4 / 2 | none |  | red_cliffs, hidden_valley |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Ranger Amara (ranger_amara) | Head ranger and main quest giver | Waterhole Plains | ranger_amara_talk |  | lions_at_lion_rock, tall_necks_at_tall_grove, moyo_goes_home, the_trackers_rope, eight_for_the_album |
| Kito (kito) | Camp cook and shopkeeper | Waterhole Plains | kito_talk | water_flask 20, quiet_boots 60, jeep_tuneup 150, padded_vest 150 |  |
| Ranger Tomas (ranger_tomas) | Young ranger and second quest giver | Riverbend Marsh | ranger_tomas_talk |  |  |
| Vance Holt (vance_holt) | Rival photographer | Red Cliffs | vance_holt_talk |  |  |
| Zuri (zuri) | Bird watcher and informant | Acacia Forest | zuri_talk |  | birds_from_the_lookout, owls_at_night_camp |
| Pip (pip) | Vance's driver | Acacia Forest | pip_talk |  |  |
| Moyo (moyo) | Lost Elephant Calf | Riverbend Marsh | moyo_talk |  |  |
| Baraka (baraka) | Old tracker and act three giver | Red Cliffs | baraka_talk |  | crowned_eagle, the_rhino_cave |
| Editor Lena (editor_lena) | Magazine editor | Waterhole Plains | editor_lena_talk |  | a3_sunset_album |

## Assets

153 slots, 0 generated, 0 missing, 7 flagged (poor match 3, shared 2, kind 2). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:hidden_leopard | Hidden Leopard | enm_root_snapper (Root Snapper) | library |  | 0 | enm_rock_crab 7 | poor match (library has enm_rock_crab at 7) |
| npc:kito | Kito | chr_fb_lodge_cook (Lodge Cook) | library |  | 4.9 | npc_badger_shopkeeper 9.5 | shared with ped:camp_cook |
| npc:moyo | Moyo | crt_bison (Bison) | library |  |  |  | kind: creature asset for a character slot |
| portrait:moyo | portrait of Moyo | crt_bison (Bison) | library |  |  |  | kind: creature asset for a character slot |
| npc:editor_lena | Editor Lena | chr_fb_race_mechanic (Race Mechanic) | library |  | 1.8 | chr_druid 4.7 | poor match (library has chr_druid at 4.7) |
| item:wildlife_photo | Wildlife Photo | itm_postcard (Postcard) | library |  | 0 | itm_photograph 10.9 | poor match (library has itm_photograph at 10.9) |
| ped:camp_cook | camp_cook | chr_fb_lodge_cook (Lodge Cook) | library |  | 4.2 | npc_goblin_merchant 5.3 | shared with npc:kito |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Nia | chr_m_courier (Courier) | library |  | 2.3 |
| enemy:grumpy_buffalo | Grumpy Buffalo | enm_horned_beetle (Horned Beetle) | library |  | 12.1 |
| enemy:baboon_troop | Baboon Troop | enm_field_rat (Field Rat) | library |  | 4 |
| enemy:hornet_cloud | Hornet Cloud | enm_cloud_puff (Cloud Puff) | library |  | 3.1 |
| npc:ranger_amara | Ranger Amara | chr_ranger_girl (Ranger Girl) | library |  | 11.3 |
| npc:ranger_tomas | Ranger Tomas | chr_fb_offduty_pilot (Off-Duty Pilot) | library |  | 3.2 |
| npc:vance_holt | Vance Holt | chr_fb_rival_driver (Rival Driver) | library |  | 3.8 |
| npc:zuri | Zuri | chr_fb_cantina_regular (Cantina Regular) | library |  | 4.5 |
| npc:pip | Pip | npc_raincoat_boy (Raincoat Boy) | library |  | 3.5 |
| npc:baraka | Baraka | npc_old_ranger (Old Ranger) | library |  | 8.3 |
| item:shillings | Shillings | itm_gold_coin (Gold Coin) | library |  | 11.4 |
| item:quiet_boots | Quiet Boots | itm_winged_boots (Winged Boots) | library |  | 7.2 |
| item:headlamp | Headlamp | itm_brass_bird (Brass Bird) | library |  | 4.7 |
| item:climbing_rope | Climbing Rope | itm_grappling_hook (Grappling Hook) | library |  | 9.6 |
| item:rhino_map | Rhino Map | itm_city_map (City Map) | library |  | 11.4 |
| item:water_flask | Water Flask | itm_hip_flask (Hip Flask) | library |  | 10.2 |
| item:old_jeep | Old Jeep | itm_tyre (Tyre) | library |  | 6.2 |
| item:jeep_tuneup | Jeep Tune-Up | itm_lantern_oil (Lantern Oil) | library |  | 10.7 |
| item:acacia_feather | Rare Bird Feather | itm_feather (Feather) | library |  | 5.2 |
| item:ranger_note | Amara's Note | itm_folded_note (Folded Note) | library |  | 11.2 |
| item:snack_bar | Camp Snack | itm_red_berries (Red Berries) | library |  | 3.3 |
| item:padded_vest | Padded Vest | itm_padded_vest (Padded Vest) | library |  | 16 |
| item:rangers_logbook | Ranger's Logbook | itm_folded_note (Folded Note) | library |  | 15.2 |
| item:zuris_bird_list | Zuri's Bird List | itm_folded_note (Folded Note) | library |  | 14.1 |
| item:torn_magazine_page | Torn Magazine Page | itm_torn_page (Torn Page) | library |  | 22.6 |
| item:barakas_old_map_scrap | Baraka's Old Map Scrap | itm_map_scrap (Map Scrap) | library |  | 18.9 |
| item:golden_feather | Golden Feather | itm_feather (Feather) | library |  | 5.2 |
| vehicle:old_jeep | Old Jeep | veh_fb_rust_pickup (Rust Pickup) | library |  | 6.5 |
| vehicle:ranger_truck | Ranger Truck | veh_pickup (Pickup Truck) | library | 103 | 6.5 |
| vehicle:dune_buggy | Dune Buggy | veh_fb_dune_buggy (Dune Buggy) | library |  | 13.9 |
| vehicle:marsh_canoe | Marsh Canoe | veh_fb_outrigger (Outrigger Canoe) | library | -169 | 9.1 |
| vehicle:_wreck_car | _wreck_car | veh_wreck_car_dirs (Burnt Car Hulk) | library |  |  |
| vehicle:_wreck_heavy | _wreck_heavy | veh_wreck_truck_dirs (Burnt Truck Hulk) | library |  |  |
| vehicle:_wreck_boat | _wreck_boat | veh_wreck_boat_dirs (Burnt Boat Hulk) | library |  |  |
| ped:safari_tourist | safari_tourist | chr_fb_farmhand (Farmhand) | library |  | 4.9 |
| ped:field_ranger | field_ranger | chr_fb_ranch_hand (Ranch Hand) | library |  | 6.4 |

### World slots (110 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_m_courier (Courier) | 0 |
| portrait:ranger_amara | chr_ranger_girl (Ranger Girl) | 0 |
| portrait:kito | chr_fb_lodge_cook (Lodge Cook) | 0 |
| portrait:ranger_tomas | chr_fb_offduty_pilot (Off-Duty Pilot) | 0 |
| portrait:vance_holt | chr_fb_rival_driver (Rival Driver) | 0 |
| portrait:zuri | chr_fb_cantina_regular (Cantina Regular) | 0 |
| portrait:pip | npc_raincoat_boy (Raincoat Boy) | 0 |
| portrait:baraka | npc_old_ranger (Old Ranger) | 0 |
| portrait:editor_lena | chr_fb_race_mechanic (Race Mechanic) | 0 |
| object:camp_safehouse | prop_poi_drystone_hut (Drystone Hut) | 2 |
| objtype:safehouse:meadow | prop_poi_drystone_hut (Drystone Hut) | 2 |
| object:camp_garage | prop_poi_log_stable (Log Stable) | 0 |
| objtype:garage:meadow | prop_poi_log_stable (Log Stable) | 0 |
| object:lion_blind | obj_altar_wood (Wood Altar) | 0 |
| objtype:altar:meadow | obj_altar_wood (Wood Altar) | 0 |
| object:giraffe_blind | obj_altar_wood (Wood Altar) | 0 |
| objtype:altar:forest | obj_altar_wood (Wood Altar) | 0 |
| object:elephant_blind | obj_altar_wood (Wood Altar) | 0 |
| objtype:altar:swamp | obj_altar_wood (Wood Altar) | 0 |
| object:owl_blind | obj_altar_wood (Wood Altar) | 0 |
| object:eagle_blind | obj_altar_wood (Wood Altar) | 0 |
| objtype:altar:mountain | obj_altar_wood (Wood Altar) | 0 |
| object:rhino_cave_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:mountain | obj_chest_wood (Wood Chest) | 0 |
| object:valley_door | obj_door_wood (Wood Door) | 0 |
| objtype:door:mountain | obj_door_wood (Wood Door) | 0 |
| object:valley_portal | obj_portal_wood (Wood Portal) | 0 |
| objtype:portal:mountain | obj_portal_wood (Wood Portal) | 0 |
| object:sign_plains | obj_sign_wood (Wood Sign) | 2 |
| objtype:sign:meadow | obj_sign_wood (Wood Sign) | 2 |
| poi:safehouse:meadow | prop_poi_drystone_hut (Drystone Hut) | 2 |
| landmark:waterhole_camp | prop_poi_drystone_hut (Drystone Hut) | 9 |
| poi:landmark:meadow | prop_poi_old_shrine (Old Shrine) | 11 |
| landmark:lion_rock | prop_poi_old_shrine (Old Shrine) | 5 |
| poi:shop:meadow | prop_poi_fletchers_hut (Fletcher'S Hut) | 1 |
| landmark:kitos_camp_shop | prop_poi_fletchers_hut (Fletcher'S Hut) | 10 |
| terrain:meadow:road | tex_road_dirt_road (Dirt Road) | 0 |
| terrain:meadow:facade | tex_meadow_wall (Meadow Wall) | 0 |
| terrain:meadow:roof | tex_fb_village_roof (Village Roof) | 0 |
| poi:landmark:forest | prop_poi_old_shrine (Old Shrine) | 11 |
| landmark:tall_grove | prop_poi_old_shrine (Old Shrine) | 4 |
| poi:tower:forest | prop_poi_timber_lookout (Timber Lookout) | 0 |
| landmark:lookout_tower | prop_poi_timber_lookout (Timber Lookout) | 6 |
| terrain:forest:road | tex_road_dirt_road (Dirt Road) | 0 |
| terrain:forest:facade | tex_forest_wall (Forest Wall) | 0 |
| terrain:forest:roof | tex_fb_village_roof (Village Roof) | 0 |
| poi:hangout:swamp | prop_poi_creaky_inn (Creaky Inn) | 11 |
| landmark:ranger_post | prop_swamp_swamp_hut (Swamp Hut) | 4 |
| poi:fishing:swamp | prop_poi_lake_fishing_pier (Lake Fishing Pier) | 1 |
| landmark:elephant_pool | prop_poi_lake_fishing_pier (Lake Fishing Pier) | 5 |
| poi:camp:swamp | prop_poi_tattered_camp (Tattered Camp) | 1 |
| landmark:night_camp | prop_poi_tattered_camp (Tattered Camp) | 6 |
| terrain:swamp:road | tex_road_dirt_road (Dirt Road) | 1 |
| terrain:swamp:facade | tex_swamp_wall (Swamp Wall) | 0 |
| terrain:swamp:roof | tex_fb_village_roof (Village Roof) | 0 |
| poi:landmark:mountain | prop_mountain_rope_bridge_anchor (Rope Bridge Anchor) | 11 |
| landmark:eagle_ledge | prop_poi_old_shrine (Old Shrine) | 4 |
| poi:cave:mountain | prop_poi_granite_cave_mouth (Granite Cave Mouth) | 2 |
| landmark:rhino_cave | prop_poi_granite_cave_mouth (Granite Cave Mouth) | 7 |
| terrain:mountain:road | tex_road_gravel_track (Gravel Track) | 0 |
| terrain:mountain:facade | tex_fb_facade_mountain_stone (Mountain Stone Facade) | 1 |
| terrain:mountain:roof | tex_fb_mountain_roof (Mountain Roof) | 0 |
| backdrop:meadow:far | bg_meadow_far (Meadow Far Layer) | 0 |
| backdrop:meadow:mid | bg_meadow_mid (Meadow Mid Layer) | 0 |
| backdrop:meadow:near | bg_meadow_near (Meadow Near Layer) | 0 |
| backdrop:swamp:far | bg_swamp_far (Swamp Far Layer) | 0 |
| backdrop:swamp:mid | bg_swamp_mid (Swamp Mid Layer) | 0 |
| backdrop:swamp:near | bg_swamp_near (Swamp Near Layer) | 0 |
| landmark:poi_1 | prop_black_spire_gate (Black Spire Gate) | 11 |
| landmark:rhino_wallow | prop_meadow_meadow_sign (Meadow Sign) | 1 |
| landmark:valley_gate | prop_autumn_woods_stone_gate (Stone Gate) | 2 |
| objtype:chest:meadow | obj_chest_wood (Wood Chest) | 0 |
| objtype:door:meadow | obj_door_wood (Wood Door) | 0 |
| prop:forest:bush | prop_forest_berry_bush (Berry Bush) | 2 |
| prop:forest:light | prop_forest_firefly_jar (Firefly Jar) | 2 |
| prop:forest:small | prop_forest_acorns_and_pebbles (Acorns And Pebbles) | 2 |
| prop:forest:tall | prop_forest_birch_tree (Birch Tree) | 2 |
| prop:meadow:bush | prop_meadow_lavender_bush (Lavender Bush) | 2 |
| prop:meadow:container | prop_meadow_flower_pot (Flower Pot) | 2 |
| prop:meadow:furniture | prop_meadow_garden_bench (Garden Bench) | 1 |
| prop:meadow:furniture:shop | prop_meadow_garden_bench (Garden Bench) | 1 |
| prop:meadow:light | prop_meadow_candle_lantern (Candle Lantern) | 2 |
| prop:meadow:sign | prop_meadow_meadow_sign (Meadow Sign) | 1 |
| prop:meadow:small | prop_meadow_clover_patch (Clover Patch) | 2 |
| prop:meadow:tall | prop_meadow_blossom_tree (Blossom Tree) | 2 |
| prop:mountain:bush | prop_mountain_alpine_shrub (Alpine Shrub) | 4 |
| prop:mountain:light | prop_mountain_beacon_post (Beacon Post) | 2 |
| prop:mountain:rock | prop_mountain_cracked_rock (Cracked Rock) | 2 |
| prop:mountain:small | prop_mountain_mountain_flowers (Mountain Flowers) | 2 |
| prop:mountain:tall | prop_mountain_mountain_pine (Mountain Pine) | 2 |
| prop:swamp:bush | prop_swamp_swamp_shrub (Swamp Shrub) | 4 |
| prop:swamp:furniture | prop_swamp_rickety_stool (Rickety Stool) | 1 |
| prop:swamp:furniture:hangout | prop_swamp_rickety_stool (Rickety Stool) | 0 |
| prop:swamp:light | prop_swamp_swamp_lantern (Swamp Lantern) | 4 |
| prop:swamp:small | prop_swamp_swamp_mushrooms (Swamp Mushrooms) | 3 |
| prop:swamp:tall | prop_swamp_dead_snag (Dead Snag) | 3 |
| prop:swamp:water | prop_swamp_cattails (Cattails) | 1 |
| terrain:forest:floor | tex_forest_floor (Forest Floor) | 0 |
| terrain:forest:path | tex_forest_path (Forest Path) | 0 |
| terrain:forest:wall | tex_forest_wall (Forest Wall) | 0 |
| terrain:meadow:floor | tex_meadow_floor (Meadow Floor) | 0 |
| terrain:meadow:path | tex_meadow_path (Meadow Path) | 0 |
| terrain:meadow:sidewalk | tex_fb_village_sidewalk (Village Sidewalk) | 0 |
| terrain:meadow:wall | tex_meadow_wall (Meadow Wall) | 0 |
| terrain:mountain:floor | tex_mountain_floor (Mountain Floor) | 0 |
| terrain:mountain:path | tex_mountain_path (Mountain Path) | 0 |
| terrain:mountain:wall | tex_mountain_wall (Mountain Wall) | 2 |
| terrain:swamp:floor | tex_swamp_floor (Swamp Floor) | 0 |
| terrain:swamp:path | tex_swamp_path (Swamp Path) | 0 |
| terrain:swamp:wall | tex_swamp_wall (Swamp Wall) | 0 |

Bundle slots the need list does not name (5): fx:explosion, fx:fire, fx:smoke, fx:debris_metal, fx:scorch

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Drive your old jeep across the savanna and photograph wild animals for the magazine cover.
Synopsis: You are Nia, a young photographer on her first big safari. Drive your Old Jeep across the savanna, sneak close to lions, giraffes, elephants and eagles, and use each Photo Blind to take their pictures. Finish by tailing the shy White Rhino unseen to Rhino Wallow for the magazine cover.
Goal: Use the Lion Rock Photo Blind at the Lion Rock and take the cover photo of the White Rhino.

## Intro
- Take the cover photo of the White Rhino to win Editor Lena's magazine spread.
- Start in Waterhole Plains. Talk to Ranger Amara at the Waterhole Camp.
- Each animal you photograph brings you closer to the 8 Wildlife Photos you need.

## Quests
* Lions at Lion Rock (main): Drive the Old Jeep to Lion Rock in Waterhole Plains and photograph the lions from the Photo Blind. Ranger Amara pays you and Kito's Camp Shop opens.
    1. Drive the Old Jeep to Lion Rock    [drive car -> lion_rock]
    2. Take a photo at the Photo Blind at Lion Rock    [activate giraffe_blind]
    3. Show your photo to Ranger Amara at Waterhole Camp    [talk ranger_amara]
* Tall Necks at Tall Grove (main): Talk to Ranger Amara at Waterhole Camp. She sends you to photograph giraffes at Tall Grove in Acacia Forest.
    1. Talk to Ranger Amara at Waterhole Camp    [talk ranger_amara]
    2. Drive to Tall Grove in the Acacia Forest    [drive car -> tall_grove]
    3. Use the Lion Rock Photo Blind at the Lion Rock    [activate lion_blind]
    4. Talk to Ranger Amara at Waterhole Camp    [talk ranger_amara]
* Birds from the Lookout (main): Climb the Lookout Tower in Acacia Forest, photograph a rare bird and talk to Zuri. Zuri gives you the Headlamp that opens Riverbend Marsh.
    1. Reach the top of Lookout Tower    [reach lookout_tower]
    2. Use the Lion Rock Photo Blind at the Lion Rock    [activate lion_blind]
    3. Talk to Zuri at the Tall Grove    [talk zuri]
* Savanna Sprint: Race the Old Jeep from Waterhole Camp to Lion Rock through 5 checkpoints. Pays Shillings every win.
    1. Race from Waterhole Camp to Lion Rock    [race waterhole_camp -> lion_rock x5]
    2. Talk to Editor Lena at Waterhole Camp    [talk editor_lena]
* Owls at Night Camp (main): Drive to Night Camp in the Riverbend Marsh, find 2 hidden stashes in a building or on a roof, then find the Wildlife Photo on the Waterhole Plains. Night Camp becomes your second safehouse.
    1. Drive to Night Camp in the Riverbend Marsh    [drive  -> night_camp]
    2. Find 2 hidden owl spots near Night Camp    [discover secret x2]
    3. Collect 1 Wildlife Photo of the owls    [collect wildlife_photo]
* Moyo Goes Home (main): Talk to Moyo at the Night Camp. Lead the lost Elephant Calf Moyo from Riverbend Marsh to Elephant Pool. The rangers will trust you and you earn a Water Flask.
    1. Talk to Moyo at the Night Camp    [talk moyo]
    2. Lead Moyo to Elephant Pool past the Hornet Clouds    [escort moyo -> elephant_pool]
    3. Talk to Ranger Tomas at the Ranger Post    [talk ranger_tomas]
* The Tracker's Rope (main): Drive to the Ranger Post, then meet Baraka at the Red Cliffs. You get the Climbing Rope that opens the Red Cliffs.
    1. Drive to Ranger Post in the Riverbend Marsh    [drive  -> ranger_post]
    2. Reach the Rhino Cave on the Red Cliffs    [reach rhino_cave]
    3. Talk to Baraka at the Red Cliffs    [talk baraka]
* Photograph the Crowned Eagle (main): Find 2 hidden stashes in a building or on a roof, then talk to Vance Holt on the Red Cliffs and choose. Drive to Eagle Ledge in the Red Cliffs and photograph the Crowned Eagle.
    1. Find 2 hidden stashes in the Red Cliffs    [discover secret x2]
    2. Take a photo at the Eagle Blind, Eagle Ledge    [activate eagle_blind]
    3. Tell Vance Holt your choice    [choice ask_decided]
* Find the Rhino Map (main): Talk to Baraka at the Rhino Cave. Find the Rhino Map on the Red Cliffs, then talk to Baraka at the Rhino Cave. Find the Rhino Map in Rhino Cave on the Red Cliffs.
    1. Find the Rhino Map inside Rhino Cave    [collect rhino_map]
    2. Talk to Baraka in the Red Cliffs    [talk baraka]
* Eight for the Album (main): Show your Wildlife Photos to Ranger Amara at Waterhole Camp. She opens the road onward and you earn Shillings.
    1. Collect 2 Wildlife Photos    [collect wildlife_photo x2]
    2. Show the photos to Ranger Amara at Waterhole Camp    [deliver wildlife_photo -> ranger_amara x2]
* Sunset Album: Take a golden hour photo at the Lion Blind near Waterhole Camp. Editor Lena pays bonus Shillings.
    1. Take a photo at the Lion Blind, Lion Rock    [activate lion_blind]
* The Cover Shot (main): Use the Photo Blind at Lion Rock to take the cover photo. Editor Lena wants it for the magazine cover.
    1. Reach Rhino Wallow in Hidden Valley    [reach rhino_wallow]
    2. Use the Lion Rock Photo Blind at the Lion Rock    [activate lion_blind]

## Regions
* Banner: Waterhole Plains: talk to Ranger Amara at Waterhole Camp.
    sign: Walk into a Photo Blind to take a photo. Lions rest at Lion Rock.
* Banner: Acacia Forest: giraffes feed at Tall Grove. Watch for the Baboon Troop.
* Banner: Riverbend Marsh: find the lost Elephant Calf Moyo at Night Camp.
* Banner: Red Cliffs: find the Rhino Map in Rhino Cave.
* Banner: Hidden Valley: follow the White Rhino quietly from Valley Gate.

## Conversations
### Ranger Amara (Head ranger and main quest giver, Waterhole Plains)
  entry [quest eight_for_the_album done] -> eight_done
  entry [quest eight_for_the_album active] -> eight_active
  entry [quest the_trackers_rope active] -> rope_active
  entry [quest tall_necks_at_tall_grove active] -> tall_wait
  entry [quest lions_at_lion_rock active] -> lions_active
  entry [default] -> first
  first: Ranger Amara: Nia, first drive to Lion Rock and photograph the lions from the Photo Blind. Then come back to me at Waterhole Camp. Stay quiet.
  first2: Ranger Amara: Next, talk to me again at Waterhole Camp. Then drive to Tall Grove in Acacia Forest and photograph the giraffes. Take your time.
  lions_active: Ranger Amara: Drive to Lion Rock on the Waterhole Plains. Go slowly near the lions.
  tall_wait: Ranger Amara: Drive to Tall Grove in the Acacia Forest. Photograph the giraffes from the Photo Blind. Nia, don't rush them.
  rope_active: Ranger Amara: Drive to Ranger Post in the Riverbend Marsh. Ranger Tomas is there. Keep going after that: the Rhino Cave waits.
  rope2: Ranger Amara: You earn the Climbing Rope for the Red Cliffs. Nobody has seen the White Rhino in a year. I hope that changes.
  eight_active: Ranger Amara: Find 6 Wildlife Photos on the Waterhole Plains and bring them to me. 8 photos open the road to Hidden Valley. You are close, Nia.
  eight_done: Ranger Amara: The Valley Gate is open for you. Find the White Rhino, Nia. I want to know it still lives.
### Kito (Camp cook and shopkeeper, Waterhole Plains) sells: Water Flask 20, Quiet Boots 60, Jeep Tune-Up 150, Padded Vest 150
  entry [flag kito_met is] -> repeat
  entry [default] -> first
  first: Kito: Miss Photo! I sell Water Flasks to heal you, Quiet Boots to let you sneak, a Jeep Tune-Up for your ride, and a Padded Vest to soak hits.
  first2: Kito: Pay in Shillings. Eat well, shoot well. Food jokes are free!
  repeat: Kito: Back again, Miss Photo. Flasks heal, Quiet Boots let you sneak, the Tune-Up fixes the jeep, the Padded Vest soaks hits. Pay in Shillings.
### Ranger Tomas (Young ranger and second quest giver, Riverbend Marsh)
  entry [quest moyo_goes_home done] -> done
  entry [quest moyo_goes_home active] -> moyo_active
  entry [quest owls_at_night_camp active] -> owls_active
  entry [default] -> first
  first: Ranger Tomas: Nia, drive to Night Camp in the Riverbend Marsh and photograph the owls with your Headlamp. Pay is in Shillings. The marsh scares me a little.
  first2: Ranger Tomas: Then talk to Moyo at the Night Camp. He is a lost Elephant Calf. I need him home.
  owls_active: Ranger Tomas: Drive to Night Camp in the Riverbend Marsh. Use your Headlamp to photograph the owls.
  moyo_active: Ranger Tomas: Talk to Moyo at the Night Camp. Stay calm and he will follow you to Elephant Pool. My whistle scares him.
  done: Ranger Tomas: Moyo is back with his herd at Elephant Pool. Thank you, Nia. Take the Climbing Rope.
### Vance Holt (Rival photographer, Red Cliffs)
  entry [quest crowned_eagle active & flag ask_decided not] -> ask
  entry [flag chose_bring_vance is] -> after_choice
  entry [flag chose_leave_vance is] -> after_alone
  entry [quest the_rhino_cave active] -> cave
  entry [default] -> first
  first: Vance Holt: Rookie! I'm taking the rhino cover. Little warning: the Hidden Leopards on the Red Cliffs pounce, so watch twitching grass.
  cave: Vance Holt: Talk to Baraka at the Rhino Cave. He has the map, I only have the notes. Don't tell him I said so, Rookie.
  ask: Vance Holt: One more thing. I want to come along to Hidden Valley. Will you take me?
      > "Take Vance to Hidden Valley" {set_flag chose_bring_vance, set_flag ask_decided}
      > "Leave Vance at Red Cliffs" {set_flag chose_leave_vance, set_flag ask_decided}
  yes: Vance Holt: Ha! You won't regret it. My jeep is loud, though, so the rhino may spook twice.
  no: Vance Holt: Fine, go alone. I'll keep my own notes.
  after_choice: Vance Holt: I'm riding with you, Rookie. Keep the jeep quiet near the rhino.
  after_alone: Vance Holt: You left me here. Go on, Rookie. The rhino is yours.
### Zuri (Bird watcher and informant, Acacia Forest)
  entry [quest birds_from_the_lookout done] -> done
  entry [quest birds_from_the_lookout active] -> active
  entry [default] -> first
  first: Zuri: Reach the Lookout Tower in the Acacia Forest, dear Nia. From there you can spot rare birds to photograph. I will pay you with thanks and a Photo.
  active: Zuri: Reach the Lookout Tower in the Acacia Forest. Walk softly. The birds feed near the tall trees.
  done: Zuri: Thank you, dear Nia. People will protect this forest now.
### Pip (Vance's driver, Acacia Forest)
  entry [quest birds_from_the_lookout done] -> later
  entry [default] -> first
  first: Pip: Miss Nia, Mr. Holt drove through Tall Grove and headed on to the Riverbend Marsh. I wish I could stop honking at animals.
  first2: Pip: How do you stay so patient with the camera? I would like to learn.
  later: Pip: Head on to the Riverbend Marsh next, Miss Nia. Go slowly near the animals, as you do. Mr. Holt never does.
### Moyo (Lost Elephant Calf, Riverbend Marsh)
  entry [quest moyo_goes_home done] -> after
  entry [quest moyo_goes_home active] -> active
  entry [default] -> first
  first: Narrator: Moyo the Elephant Calf toots softly and sniffs your hand. He is lost. Ranger Tomas at the Ranger Post knows him.
  active: Narrator: Moyo toots happily and steps close. Take Moyo to Elephant Pool in the Riverbend Marsh. Walk slowly so he follows.
  after: Narrator: Moyo squeaks and splashes with his herd at Elephant Pool. He is home.
### Baraka (Old tracker and act three giver, Red Cliffs)
  entry [quest the_rhino_cave done] -> cave_done
  entry [quest the_rhino_cave active] -> cave_active
  entry [quest crowned_eagle done] -> eagle_done
  entry [quest crowned_eagle active] -> eagle_active
  entry [default] -> first
  first: Baraka: Nia, find the Rhino Map in Rhino Cave on the Red Cliffs. It opens the gate to Hidden Valley. Then come back and talk to me. My old legs stay here.
  first2: Baraka: I tracked the rhino here with Amara long ago. I want to see it once more.
  eagle_active: Baraka: The Rhino Map is in Rhino Cave on the Red Cliffs. Move slowly past the Hidden Leopards, then bring the news to me.
  eagle_done: Baraka: Find the Rhino Map in the Rhino Cave on the Red Cliffs, child. It opens the gate to Hidden Valley.
  cave_active: Baraka: Find the Rhino Map on the Red Cliffs, in the Rhino Cave. Vance Holt is near, so be quick.
  cave_done: Baraka: You have the map, child. The rhino walks to Rhino Wallow. Follow it quietly.
### Editor Lena (Magazine editor, Waterhole Plains)
  entry [quest a3_sunset_album done] -> done
  entry [quest a3_sunset_album active] -> repeat
  entry [quest crowned_eagle done] -> offer
  entry [default] -> first
  first: Editor Lena: Nia, I pay Shillings for every photo. Take a photo of the buffalo herd at the waterhole for the Sunset Album. I want one perfect cover too.
  offer: Editor Lena: New job, Nia: Sunset Album. Use the Lion Rock Photo Blind at the Lion Rock. You get Shillings and a new photo for your album.
  offer2: Editor Lena: The light there is best at golden hour. Go gently, the lions are watching.
  repeat: Editor Lena: Still waiting on Sunset Album. Use the Lion Rock Photo Blind at the Lion Rock.
  done: Editor Lena: Sunset Album looks lovely. Now bring me that White Rhino cover.

## Items
- Wildlife Photo (collectible): Counted album photo. Collect 8 to open the road to Hidden Valley. Each one comes from a Photo Blind.
- Shillings (currency): Magazine pay from Editor Lena for each photo. Spend it at Kito's Camp Shop.
- Quiet Boots (ability): Lets you sneak, so animals notice you only when you are close. Find them in Waterhole Plains.
- Headlamp (ability): Lets you take night photos in Riverbend Marsh. Find it in Acacia Forest.
- Climbing Rope (ability): Lets you climb to the ledges of the Red Cliffs. Find it in Riverbend Marsh.
- Rhino Map (key): Opens the gate to Hidden Valley. Find it in Rhino Cave on the Red Cliffs.
- Water Flask (consumable): Restores health after a buffalo bump or hornet sting. Buy it at Kito's Camp Shop.
- Old Jeep (vehicle): Your starting ride, parked at Waterhole Camp. Drive it between districts.
- Jeep Tune-Up (consumable): Repairs your Old Jeep. Buy it at Kito's Camp Shop when the jeep needs help.
- Rare Bird Feather (collectible): A rare bird feather from the Acacia Forest. Useful for Zuri's bird count.
- Amara's Note (note): Ranger Amara wrote: Nia, count every animal you photograph and bring the photos back to me at the Waterhole Camp.
- Camp Snack (food): Fills you a little. Eat it when you need a quick boost on the road.
- Padded Vest (armor): Soaks some hits from buffalo and baboons. Buy it at Kito's Camp Shop.
- Ranger's Logbook (note): White Rhino tracks seen near Rhino Cave in Red Cliffs. Amara says nobody has seen it in years.
- Zuri's Bird List (note): Rare birds nest near Tall Grove in Acacia Forest. Be quiet and go slowly. Kito knows their calls.
- Torn Magazine Page (note): Editor Lena wants one perfect cover photo this season. Vance Holt says he will get it first.
- Baraka's Old Map Scrap (note): The path to Rhino Wallow starts at Valley Gate. Walk slowly and stay downwind of the rhino.
- Golden Feather (collectible): A rare golden feather that Zuri will want for her bird count in Acacia Forest.

## Upgrades
- Tough Vest: You can take more bumps from wildlife.
- Padded Boots: Bumps hurt less.

## Bosses

## Toasts, banners and hints from rules and quests
- [rule interact lion_blind] toast: You took a Wildlife Photo of the lions. It is in your album.
- [rule item_collected quiet_boots] hint: You learned Sneak. Hold the sneak button near animals so they do not notice you.
- [rule enter_region riverbend_marsh] toast: Use your Headlamp to find the owls at Night Camp.
- [rule enter_region hidden_valley] toast: Vance honks and scares the White Rhino. Stay hidden and keep following it.
- [rule enter_landmark rhino_wallow] banner: Rhino Wallow: take the cover photo of the White Rhino.
- [lions_at_lion_rock rewards] call: Lovely shot. Kito's Camp Shop is open now. Next I need giraffe photos at Tall Grove.
- [tall_necks_at_tall_grove rewards] call: Nice work. Come see me at Lookout Tower. I need a rare bird photo.
- [birds_from_the_lookout rewards] call: Riverbend Marsh is open to you now. Come find me at the Ranger Post.
- [owls_at_night_camp rewards] call: Great shots. Come find me at the Ranger Post. A lost Elephant Calf needs help.
- [moyo_goes_home rewards] call: Moyo is home. Vance took Amara's rhino notes and left for the Red Cliffs.
- [the_trackers_rope rewards] call: Good, you have the rope. Come to Eagle Ledge and we will find the rhino first.
- [crowned_eagle rewards] call: Fine shot. Come to Rhino Cave next. The old map is inside.
- [the_rhino_cave rewards] call: You have the map? Bring your photos to me at Waterhole Camp.
- [eight_for_the_album rewards] call: Amara says you are going for the cover. The light is perfect, Nia.
- [the_cover_shot rewards] win: You tailed the White Rhino unseen to Rhino Wallow and took the cover photo. Editor Lena has put Nia's picture on the magazine.

## Endings
Win: You tailed the White Rhino unseen to Rhino Wallow and took the cover photo. Editor Lena has put Nia's picture on the magazine.
Lose: The animal ran off before your shot. Use Quiet Boots to sneak closer, wait for it to settle, then take the photo.

## What the comprehension tester saw
Title screen: "Golden Hour Safari" - Drive your old jeep across the savanna and photograph wild animals for the magazine cover.

Goal shown on the title screen: Use the Lion Rock Photo Blind at the Lion Rock and take the cover photo of the White Rhino.

Opening lines:
- Take the cover photo of the White Rhino to win Editor Lena's magazine spread.
- Start in Waterhole Plains. Talk to Ranger Amara at the Waterhole Camp.
- Each animal you photograph brings you closer to the 8 Wildlife Photos you need.

Quest log: (empty)

Map: a mission marker labelled "Ranger Amara: Lions at Lion Rock".

Your first conversation (with Ranger Amara):
Ranger Amara: Nia, first drive to Lion Rock and photograph the lions from the Photo Blind. Then come back to me at Waterhole Camp. Stay quiet.
Ranger Amara: Next, talk to me again at Waterhole Camp. Then drive to Tall Grove in Acacia Forest and photograph the giraffes. Take your time.

```

