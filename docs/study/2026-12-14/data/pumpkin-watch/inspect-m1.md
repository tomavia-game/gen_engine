# Inspect: Straw Sentinel

|  |  |
|---|---|
| kind | top-view regional (top_arena) |
| view / render / camera | top / 2d / (default) |
| genre (sheet) | survivor_arena |
| open family / size | - |
| seed (play page) | 1019838583 |
| difficulty / minutes | standard / 7 |
| mature / themes | false / - |
| game / job | k292gzkv8j4x2zzn / tut2ut9p6t2ezr7w |
| cost | $0.79 |
| shipped balance | {"harvest_moon_stag.hp":1.46,"harvest_moon_stag.damage":1.05} |
| tagline | Survive nine waves of crows, rats and beetles as a living scarecrow until dawn. |
| goal | Defeat the Thiadoth Vetreir Stag in Pumpkin Field and keep the Lantern Pumpkins safe until dawn. |

Prompt: A survivor arena game. I am a scarecrow who has come alive to defend a pumpkin field through one long night. Crows, beetles and field rats come in bigger and bigger waves, my attacks fire by themselves, I pick one of three upgrades each time I level up, and the Harvest Moon Stag comes in the last wave.

## At a glance

- Verify now, static: ok; 0 errors, 5 warnings, 1 code fixes it would apply (changes quests).
- Verify now, full: ok; 0 errors, 5 warnings; 2/2 playtests won; balance found {} (shipped {"harvest_moon_stag.hp":1.46,"harvest_moon_stag.damage":1.05}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 49 slots, 1 generated, 0 missing, 5 flagged (figure: not the species or sex the look tags say 1, poor match 4).

## Verify, static only

69 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | quest.action_spent |  | dialogues[0].nodes[0].do[1] | advance_quest guard_the_field in the greeting of old_tobin: talking to old_tobin already passes this stage; the engine ignores the action there, and on any other stage it would only skip one that passes by its own objective. | Remove the action; the talk stage completes when the conversation opens. |
| warn | item.wave_and_chest |  | regions[0].beats[4] | sickle_whirl (given when wave 3 is cleared) is also a treasure in pumpkin_field, so it can be picked up before the wave. | Remove the treasure beat; the wave rule is its source. |
| warn | item.wave_and_chest |  | regions[0].beats[5] | crow_charm (given when wave 4 is cleared) is also a treasure in pumpkin_field, so it can be picked up before the wave. | Remove the treasure beat; the wave rule is its source. |
| warn | item.wave_and_chest |  | regions[0].beats[8] | ember_husk (given when wave 6 is cleared) is also a treasure in pumpkin_field, so it can be picked up before the wave. | Remove the treasure beat; the wave rule is its source. |
| warn | quest.unguarded |  | objects[0] | The game says "Defeat the Thiadoth Vetreir Stag in Pumpkin Field and keep the Lantern Pumpkins safe until dawn.", but no defend stage names lantern_pumpkin_west, lantern_pumpkin_east, lantern_pumpkin_north: nothing attacks them and the game cannot be lost by letting them fall. | Add a defend stage on one of them (objective defend, ref the pylon id) in the region where the waves run, or drop the promise to guard them. |
| info | text.wave_count | fixed | quests[0].stages[2].text | The stage line said "9 waves", but the stage asks for 1; corrected to "Survive 1 wave in the Pumpkin Field". | Each survive stage counts its own waves: name the stage's n. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

9250 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 1019838583 | mid | won | 148 | 0 | guard_the_field |  |
| 1019838583 | mid | won | 196.2 | 0 | guard_the_field |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | quest.action_spent |  | dialogues[0].nodes[0].do[1] | advance_quest guard_the_field in the greeting of old_tobin: talking to old_tobin already passes this stage; the engine ignores the action there, and on any other stage it would only skip one that passes by its own objective. | Remove the action; the talk stage completes when the conversation opens. |
| warn | item.wave_and_chest |  | regions[0].beats[4] | sickle_whirl (given when wave 3 is cleared) is also a treasure in pumpkin_field, so it can be picked up before the wave. | Remove the treasure beat; the wave rule is its source. |
| warn | item.wave_and_chest |  | regions[0].beats[5] | crow_charm (given when wave 4 is cleared) is also a treasure in pumpkin_field, so it can be picked up before the wave. | Remove the treasure beat; the wave rule is its source. |
| warn | item.wave_and_chest |  | regions[0].beats[8] | ember_husk (given when wave 6 is cleared) is also a treasure in pumpkin_field, so it can be picked up before the wave. | Remove the treasure beat; the wave rule is its source. |
| warn | quest.unguarded |  | objects[0] | The game says "Defeat the Thiadoth Vetreir Stag in Pumpkin Field and keep the Lantern Pumpkins safe until dawn.", but no defend stage names lantern_pumpkin_west, lantern_pumpkin_east, lantern_pumpkin_north: nothing attacks them and the game cannot be lost by letting them fall. | Add a defend stage on one of them (objective defend, ref the pylon id) in the region where the waves run, or drop the promise to guard them. |
| info | text.wave_count | fixed | quests[0].stages[2].text | The stage line said "9 waves", but the stage asks for 1; corrected to "Survive 1 wave in the Pumpkin Field". | Each survive stage counts its own waves: name the stage's n. |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 1019838583): 1 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| pumpkin_field | pumpkin_field | top | 74x74 | 1 | npc 1, object 11, enemy 47, boss 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Pumpkin Field (pumpkin_field) START | top_arena / farm | 3 |  | field_rat 4, night_crow 3, bore_beetle 2.5, gourd_mite 1.5, crow_nest 1, plough_beetle 1 | harvest_moon_stag | lantern_pumpkins, old_barn, moon_stone_circle | intro > npc > landmark > waves > treasure > treasure > teach > landmark > treasure > landmark > boss |

## Quests

### Guard the Pumpkin Field till dawn (guard_the_field)

main quest, starts by itself. Old Tobin needs the Lantern Pumpkins to survive the night.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk old_tobin | Talk to Old Tobin in the Pumpkin Field | Talk to Old Tobin in Pumpkin Field. | Old Tobin (pumpkin_field 34,64) |  |  |
| 2 | survive  x5 | Survive 5 waves in the Pumpkin Field | Survive 5 waves in Pumpkin Field (0 of 5). | the arena (pumpkin_field 38,31) |  |  |
| 3 | survive | Survive 9 waves in the Pumpkin Field | Survive 1 wave in Pumpkin Field. | the arena (pumpkin_field 38,31) |  |  |
| 4 | defeat harvest_moon_stag | Defeat the Thiadoth Vetreir Stag at the Moon Stone Circle | Defeat the Thiadoth Vetreir Stag in Pumpkin Field. | the Thiadoth Vetreir Stag (pumpkin_field 38,22) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Thiadoth Vetreir Stag (harvest_moon_stag) | Lord of the Last Furrow | pumpkin_field | 3 | stalk | 1 (to 50%): charge p2s2, summon p2s2, ring p2s2; 2 (to 0%): slam p3s2, charge p3s3, ring p2s3, enrage p3s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Field Rat (field_rat) | swarm | 1 / 3 / 1 | none |  | pumpkin_field |
| Night Crow (night_crow) | flyer | 1 / 3 / 2 | none |  | pumpkin_field |
| Bore Beetle (bore_beetle) | chaser | 2 / 3 / 2 | none |  | pumpkin_field |
| Gourd Mite (gourd_mite) | exploder | 1 / 4 / 3 | fire |  | pumpkin_field |
| Crow Nest (crow_nest) | spawner | 3 / 1 / 1 | none |  | pumpkin_field |
| Plough Beetle (plough_beetle) | brute | 4 / 2 / 4 | none |  | pumpkin_field |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Old Tobin (old_tobin) | mentor | Pumpkin Field | old_tobin_talk |  |  |

## Assets

49 slots, 1 generated, 0 missing, 5 flagged (figure: not the species or sex the look tags say 1, poor match 4). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| player | Hollis | chr_farm_girl (Farm Girl) | library |  | 5.6 | chr_scarecrow_guardian 19.2 | figure: not the species or sex the look tags say |
| enemy:night_crow | Night Crow | enm_gargoyle (Gargoyle) | library |  | 1.1 | enm_black_crow 28.1 | poor match (library has enm_black_crow at 28.1) |
| enemy:gourd_mite | Gourd Mite | enm_cherry_bomb (Cherry Bomb) | library | 20 | 0 | enm_aphid 8.2 | poor match (library has enm_aphid at 8.2) |
| weapon:straw_darts | Straw Darts | wpn_crossbow (Crossbow) | library |  | 0 | wpn_throwing_dart 10.4 | poor match (library has wpn_throwing_dart at 10.4) |
| weapon:sickle_whirl | Sickle Whirl | wpn_bone_wand (Bone Wand) | library |  | 0 | wpn_throwing_sickle 9.6 | poor match (library has wpn_throwing_sickle at 9.6) |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| enemy:field_rat | Field Rat | enm_dungeon_rat (Plague Rat) | library |  | 4 |
| enemy:bore_beetle | Bore Beetle | enm_acorn_beetle (Acorn Beetle) | library |  | 10.7 |
| enemy:crow_nest | Crow Nest | enm_beehive_nest (Buzzing Hive) | library |  | 6.1 |
| enemy:plough_beetle | Plough Beetle | enm_acorn_beetle (Acorn Beetle) | library | -10 | 9.5 |
| boss:harvest_moon_stag | Thiadoth Vetreir Stag | gen:boss:harvest_moon_stag (giant pale stag, wide glowing antlers, crown of moonlight, s) | generated |  |  |
| npc:old_tobin | Old Tobin | npc_farmer (Farmer) | library |  | 6.9 |
| item:moon_seed | Moon Seed | itm_moon_shard (Moon Shard) | library |  | 9.6 |
| item:sickle_whirl | Sickle Whirl | itm_iron_sword (Iron Sword) | library |  | 4 |
| item:ember_husk | Ember Husk | itm_corn_seed_sack (Corn Seed Sack) | library |  | 6.6 |
| item:crow_charm | Crow Charm | itm_lantern_charm (Lantern Charm) | library |  | 5.1 |
| item:baked_apple | Baked Apple | itm_berry_pie (Berry Pie) | library |  | 8.9 |

### World slots (33 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_farm_girl (Farm Girl) | 0 |
| proj:harvest_moon_stag | prj_bone (Bone) | 3 |
| portrait:old_tobin | npc_farmer (Farmer) | 0 |
| proj:straw_darts | prj_fire_arrow (Fire Arrow) | 3 |
| proj:sickle_whirl | prj_boomerang (Boomerang) | 3 |
| object:lantern_pumpkin_west | obj_pylon_wood (Wood Pylon) | 0 |
| objtype:pylon:farm | obj_pylon_wood (Wood Pylon) | 0 |
| object:lantern_pumpkin_east | obj_pylon_wood (Wood Pylon) | 0 |
| object:lantern_pumpkin_north | obj_pylon_wood (Wood Pylon) | 0 |
| object:field_sign | obj_sign_wood (Wood Sign) | 2 |
| objtype:sign:farm | obj_sign_wood (Wood Sign) | 2 |
| object:barn_apple_crate | obj_breakable_wood (Wood Breakable) | 0 |
| objtype:breakable:farm | obj_breakable_wood (Wood Breakable) | 0 |
| object:circle_apple_pickup | obj_pickup_wood (Wood Pickup) | 0 |
| objtype:pickup:farm | obj_pickup_wood (Wood Pickup) | 0 |
| object:harvest_checkpoint | obj_campfire_wood (Wood Campfire) | 0 |
| objtype:campfire:farm | obj_campfire_wood (Wood Campfire) | 0 |
| backdrop:farm:far | bg_farm_far (Farm Far Layer) | 0 |
| backdrop:farm:mid | bg_farm_mid (Farm Mid Layer) | 0 |
| backdrop:farm:near | bg_farm_near (Farm Near Layer) | 0 |
| landmark:lantern_pumpkins | prop_farm_barn_lantern (Barn Lantern) | 11 |
| landmark:moon_stone_circle | prop_farm_grain_silo (Grain Silo) | 11 |
| landmark:old_barn | prop_farm_red_barn (Red Barn) | 11 |
| objtype:chest:farm | obj_chest_wood (Wood Chest) | 0 |
| objtype:door:farm | obj_door_wood (Wood Door) | 0 |
| prop:farm:bush | prop_farm_cabbage_row (Cabbage Row) | 2 |
| prop:farm:light | prop_farm_barn_lantern (Barn Lantern) | 2 |
| prop:farm:sign | prop_farm_farm_sign (Farm Sign) | 2 |
| prop:farm:small | prop_farm_carrots (Carrots) | 2 |
| prop:farm:tall | prop_farm_apple_tree (Apple Tree) | 2 |
| terrain:farm:floor | tex_farm_floor (Farm Floor) | 0 |
| terrain:farm:path | tex_farm_path (Farm Path) | 0 |
| terrain:farm:wall | tex_farm_wall (Farm Wall) | 1 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Survive nine waves of crows, rats and beetles as a living scarecrow until dawn.
Synopsis: You are Hollis, a patched scarecrow who wakes at moonrise in Pumpkin Field. Guard the Lantern Pumpkins through nine waves of crows, rats and beetles, and pick upgrades each time you level up from Moon Seeds. Then defeat the Thiadoth Vetreir Stag before dawn.
Goal: Defeat the Thiadoth Vetreir Stag in Pumpkin Field and keep the Lantern Pumpkins safe until dawn.

## Intro
- The Thiadoth Vetreir Stag is coming to claim the harvest. Defeat it in Pumpkin Field before dawn.
- First, talk to Old Tobin at the Old Barn. You start in Pumpkin Field.
- If the Lantern Pumpkins go out, the field goes dark.

## Quests
* Guard the Pumpkin Field till dawn (main) (starts by itself): Old Tobin needs the Lantern Pumpkins to survive the night.
    1. Talk to Old Tobin in the Pumpkin Field    [talk old_tobin]
    2. Survive 5 waves in the Pumpkin Field    [survive  x5]
    3. Survive 9 waves in the Pumpkin Field    [survive ]
    4. Defeat the Thiadoth Vetreir Stag at the Moon Stone Circle    [defeat harvest_moon_stag]

## Regions
* Banner: Pumpkin Field: Guard the Lantern Pumpkins from crows, beetles and rats.
    sign: Guard the 3 Lantern Pumpkins. Survive 9 waves, then face the Thiadoth Vetreir Stag.

## Conversations
### Old Tobin (mentor, Pumpkin Field)
  entry [quest guard_the_field done] -> after_done
  entry [flag met_tobin is] -> repeat
  entry [default] -> first
  first: Old Tobin: Lad, survive until the end of the night. Guard the 3 Lantern Pumpkins in the Pumpkin Field until dawn. They keep the dark away.
      {advance_quest guard_the_field}
  second: Old Tobin: Crows, beetles and rats will come in waves. Pick up Moon Seeds to grow stronger. You are tougher than you look, lad.
  player_reply: Hollis: I will guard the field.
  third: Old Tobin: If a Lantern Pumpkin falls, the field goes dark. Keep moving between the rows. Stay safe, lad.
  repeat: Old Tobin: Survive until the end, lad. Guard the Lantern Pumpkins in the Pumpkin Field until dawn, and grab Moon Seeds to level up.
  after_done: Old Tobin: Dawn has come and the pumpkins are safe, lad. The field is saved. I am proud of you.

## Items
- Moon Seed (currency): Fills your level bar when you collect it. Each level-up lets you pick one of three upgrades. Dropped by enemies.
- Sickle Whirl (weapon): Sickles circle you and cut down enemies close by. You get it at wave 3.
- Ember Husk (weapon): A burning ring pulses around you and burns nearby enemies. You get it at wave 6.
- Crow Charm (ability): Pulls Moon Seeds toward you from across the field. You get it at wave 4.
- Baked Apple (heal): Restores health when you pick it up. Smash the Old Barn crate to find one.

## Upgrades
- Extra Dart: Straw Darts fire 1 more dart at a time.
- Sharp Straw: Darts pass through more enemies.
- Quick Hands: Your attacks come faster.
- Hard Knocks: All your attacks hit harder.
- Wide Harvest: Sickles, flames and blasts reach farther.
- Ember Heart: Heal a little for each enemy you defeat.
- Patchwork: Your coat heals you slowly over time.
- Thick Burlap: You take less damage from every hit.
- Stuffed Tight: You have more health.
- Light Feet: You run faster between the rows.
- Lucky Button: Chance to deal double damage.
- Seed Sense: Moon Seeds are drawn to you from farther away.
- Moon Wisdom: You get more experience from each kill.

## Bosses
* Thiadoth Vetreir Stag, Lord of the Last Furrow
    intro: I am the Thiadoth Vetreir Stag. I take the last harvest. My charge is a straight line, so step aside when I lower my antlers!
    phase 1 (charge, summon, ring): Rats, come out! Keep moving, and watch the gaps between my moon sparks.
    phase 2 (slam, charge, ring, enrage): My hooves shake the ground. Dash through the gaps in the shockwaves!
    defeat: The Stag fades into moonlight. The night is over. Dawn is here, and the pumpkins are safe.

## Toasts, banners and hints from rules and quests
- [rule wave_cleared] toast: The Plough Beetle smashed a Lantern Pumpkin. The field is darker. Guard the rest.
- [rule wave_cleared] toast: You got Sickle Whirl. Sickles now circle you.
- [rule wave_cleared] toast: You got Crow Charm. Moon Seeds now fly to you.
- [rule wave_cleared] toast: You got Ember Husk. A burning ring pulses around you.
- [rule boss_phase harvest_moon_stag] banner: The Thiadoth Vetreir Stag is enraged. Dash through the gaps.
- [guard_the_field stage 1] toast: Guard the Lantern Pumpkins. Waves are coming.
- [guard_the_field stage 2] banner: The night deepens. Crow Nests rise.
- [guard_the_field stage 3] banner: The Thiadoth Vetreir Stag arrives. Dodge its charges.
- [guard_the_field rewards] win: Dawn breaks. The pumpkins are safe.

## Endings
Win: You defeated the Thiadoth Vetreir Stag and kept the Lantern Pumpkins lit until dawn. The saved pumpkins glow over Pumpkin Field.
Lose: The Lantern Pumpkins went dark and the night closed in before dawn. Stay near the pumpkins and dodge the Stag's charges inside the crowd.

## What the comprehension tester saw
Title screen: "Straw Sentinel" - Survive nine waves of crows, rats and beetles as a living scarecrow until dawn.

Goal shown on the title screen: Defeat the Thiadoth Vetreir Stag in Pumpkin Field and keep the Lantern Pumpkins safe until dawn.

Opening lines:
- The Thiadoth Vetreir Stag is coming to claim the harvest. Defeat it in Pumpkin Field before dawn.
- First, talk to Old Tobin at the Old Barn. You start in Pumpkin Field.
- If the Lantern Pumpkins go out, the field goes dark.

Quest log: "Guard the Pumpkin Field till dawn"
- step 1: Talk to Old Tobin in the Pumpkin Field
- step 2: Survive 5 waves in the Pumpkin Field

Your first conversation (with Old Tobin):
Old Tobin: Lad, survive until the end of the night. Guard the 3 Lantern Pumpkins in the Pumpkin Field until dawn. They keep the dark away.
Old Tobin: Crows, beetles and rats will come in waves. Pick up Moon Seeds to grow stronger. You are tougher than you look, lad.
You: I will guard the field.
Old Tobin: If a Lantern Pumpkin falls, the field goes dark. Keep moving between the rows. Stay safe, lad.

```

