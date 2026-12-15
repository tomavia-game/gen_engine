# Inspect: Straw Sentinel

|  |  |
|---|---|
| kind | top-view regional (top_arena) |
| view / render / camera | top / 2d / (default) |
| genre (sheet) | survivor_arena |
| open family / size | - |
| seed (play page) | 884243080 |
| difficulty / minutes | standard / 7 |
| mature / themes | false / - |
| game / job | jxkh2ypzuwx9u2r3 / iwgprd7tzkm4bisy |
| cost | $0.75 |
| shipped balance | {"field_rat.damage":1.25,"night_crow.damage":1.25,"rot_beetle.damage":1.25,"seed_spitter.damage":1.25,"iron_beetle.damage":1.25,"rat_burrow.damage":1.25} |
| tagline | Hold a pumpkin field all night as a living scarecrow while your attacks fire on their own. |
| goal | Defeat the Autumn Moon Stag on Stag Hill before dawn. |

Prompt: A survivor arena game. I am a scarecrow who has come alive to defend a pumpkin field through one long night. Crows, beetles and field rats come in bigger and bigger waves, my attacks fire by themselves, I pick one of three upgrades each time I level up, and the Harvest Moon Stag comes in the last wave.

What the build changed:

- The boss now called "Autumn Moon Stag" was renamed, because the name first written for it belongs to an existing game.

## At a glance

- Verify now, static: ok; 0 errors, 8 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 8 warnings; 3/3 playtests won; balance found {"field_rat.damage":1.25,"night_crow.damage":1.25,"rot_beetle.damage":1.25,"seed_spitter.damage":1.25,"iron_beetle.damage":1.25,"rat_burrow.damage":1.25} (shipped {"field_rat.damage":1.25,"night_crow.damage":1.25,"rot_beetle.damage":1.25,"seed_spitter.damage":1.25,"iron_beetle.damage":1.25,"rat_burrow.damage":1.25}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 73 slots, 0 generated, 0 missing, 1 flagged (poor match 1).

## Verify, static only

708 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | flag.unused |  | objects[0].flag | Flag "lantern_1_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[1].flag | Flag "lantern_2_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[2].flag | Flag "lantern_3_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[3].flag | Flag "lantern_4_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[4].flag | Flag "lantern_5_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[5].flag | Flag "lantern_6_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[6].flag | Flag "lantern_7_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.unobtainable |  | items[3] | Nothing gives the player crow_feather_charm: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

11484 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 884243080 | mid | won | 155.3 | 0 | guard_the_field |  |
| 884243080 | mid | won | 155.3 | 0 | guard_the_field |  |
| 884243080 | mid | won | 167.3 | 0 | guard_the_field |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | flag.unused |  | objects[0].flag | Flag "lantern_1_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[1].flag | Flag "lantern_2_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[2].flag | Flag "lantern_3_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[3].flag | Flag "lantern_4_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[4].flag | Flag "lantern_5_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[5].flag | Flag "lantern_6_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[6].flag | Flag "lantern_7_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | item.unobtainable |  | items[3] | Nothing gives the player crow_feather_charm: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| info | playtest.region_trivial |  | regions[0] | pumpkin_patch cost the mid-skill bot almost nothing (0% health in 130s). | Raise pumpkin_patch's difficulty or add a gauntlet or ambush beat if it should threaten the player. |
| info | balance.applied |  |  | Auto-balance multipliers: field_rat.damage x1.25, night_crow.damage x1.25, rot_beetle.damage x1.25, seed_spitter.damage x1.25, iron_beetle.damage x1.25, rat_burrow.damage x1.25. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 884243080): 2 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| pumpkin_patch | pumpkin_patch | top | 74x74 | 1 | npc 2, object 14, enemy 41 |
| stag_hill | stag_hill | top | 60x64 | 1 | object 2, boss 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Pumpkin Patch (pumpkin_patch) START | top_arena / farm | 3 | stag_hill | field_rat 4, night_crow 3, rot_beetle 2.5, seed_spitter 1.5, iron_beetle 1, rat_burrow 1 |  | grannys_porch, great_pumpkin, old_barn | intro > npc > npc > landmark > waves > miniboss > treasure > rest > exit |
| Stag Hill (stag_hill) | top_arena / haunted | 6 | pumpkin_patch | night_crow 3, rot_beetle 2, seed_spitter 2 | harvest_moon_stag | moon_stone_circle | intro > landmark > rest > boss |

## Quests

### Guard the Pumpkin Patch (guard_the_field)

main quest, starts by itself. The Autumn Moon is up and the night creatures want the pumpkins.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | survive  x8 | Survive 8 waves in the Pumpkin Patch | Survive 8 waves in Pumpkin Patch (0 of 8). | the arena (pumpkin_patch 38,31) |  |  |
| 2 | reach stag_hill | Reach Stag Hill through the Stag Hill Gate | Reach Stag Hill. Take the north exit from Pumpkin Patch. | the way to Stag Hill (pumpkin_patch 38,1) |  |  |
| 3 | defeat harvest_moon_stag | Defeat the Autumn Moon Stag at Stag Hill | Defeat the Autumn Moon Stag in Stag Hill. Take the north exit from Pumpkin Patch. | the way to Stag Hill (pumpkin_patch 38,1) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Autumn Moon Stag (harvest_moon_stag) | Lord of the Last Field | stag_hill | 1 | stalk | 1 (to 66%): charge p2s2, ring p2s2, summon p1s2; 2 (to 33%): slam p3s2, charge p2s3, rain p2s2; 3 (to 0%): enrage p2s3, wall p3s3, charge p3s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Field Rat (field_rat) | swarm | 1 / 3 / 1 | none |  | pumpkin_patch |
| Night Crow (night_crow) | flyer | 1 / 3 / 2 | none |  | pumpkin_patch, stag_hill |
| Rot Beetle (rot_beetle) | exploder | 2 / 3 / 3 | poison |  | pumpkin_patch, stag_hill |
| Seed Spitter (seed_spitter) | shooter | 2 / 2 / 2 | none |  | pumpkin_patch, stag_hill |
| Iron Beetle (iron_beetle) | brute | 3 / 1 / 4 | none |  | pumpkin_patch |
| Rat Burrow (rat_burrow) | spawner | 3 / 1 / 1 | none |  | pumpkin_patch |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Granny Thistle (granny_thistle) | mentor | Pumpkin Patch | granny_thistle_talk |  |  |
| Pip (pip) | comic relief | Pumpkin Patch | pip_talk |  |  |

## Assets

73 slots, 0 generated, 0 missing, 1 flagged (poor match 1). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:rat_burrow | Rat Burrow | enm_dungeon_rat (Plague Rat) | library |  | 1.6 | enm_burrow_mound 22.7 | poor match (library has enm_burrow_mound at 22.7) |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Hollow Jack | chr_scarecrow_guardian (Scarecrow Guardian) | library |  | 19.2 |
| enemy:field_rat | Field Rat | enm_field_rat (Field Rat) | library |  | 15.5 |
| enemy:night_crow | Night Crow | enm_black_crow (Black Crow) | library |  | 24.3 |
| enemy:rot_beetle | Rot Beetle | enm_stink_bug (Stink Bug) | library | -20 | 7.1 |
| enemy:seed_spitter | Seed Spitter | enm_acorn_beetle (Acorn Beetle) | library |  | 7.2 |
| enemy:iron_beetle | Iron Beetle | enm_horned_beetle (Horned Beetle) | library |  | 24 |
| boss:harvest_moon_stag | Autumn Moon Stag | bos_harvest_stag (Harvest Moon Stag) | library |  | 23.8 |
| npc:granny_thistle | Granny Thistle | npc_hermit_woman (Hermit Woman) | library |  | 8.9 |
| npc:pip | Pip | chr_mouse_knight (Mouse Knight) | library |  | 9.1 |
| item:harvest_seed | Harvest Seed | itm_corn_seed_sack (Corn Seed Sack) | library |  | 7.7 |
| item:baked_apple | Baked Apple | itm_apple (Apple) | library |  | 8 |
| item:sickle_ring | Sickle Ring | itm_soup_ladle (Soup Ladle) | library |  | 6.7 |
| item:crow_feather_charm | Crow Feather Charm | itm_feather (Feather) | library | -30 | 4.6 |
| item:lantern_glow | Lantern Glow | itm_lantern_charm (Lantern Charm) | library |  | 8.1 |
| item:moon_pumpkin | Moon Pumpkin | itm_pumpkin_seeds (Pumpkin Seeds) | library |  | 6.7 |
| weapon:corn_kernel_shot | Corn Kernel Shot | wpn_spark_orb (Spark Orb) | library |  | 3 |
| weapon:sickle_ring | Sickle Ring | wpn_throwing_sickle (Throwing Sickle) | library |  | 9.1 |

### World slots (55 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_scarecrow_guardian (Scarecrow Guardian) | 0 |
| proj:seed_spitter | prj_seed_bullet (Seed Bullet) | 3 |
| proj:harvest_moon_stag | prj_rock (Rock) | 3 |
| portrait:granny_thistle | npc_hermit_woman (Hermit Woman) | 0 |
| portrait:pip | chr_mouse_knight (Mouse Knight) | 0 |
| proj:corn_kernel_shot | prj_fireball (Fireball) | 3 |
| proj:sickle_ring | prj_coin_shot (Coin Shot) | 3 |
| object:torch_1 | obj_torch_wood (Wood Torch) | 0 |
| objtype:torch:farm | obj_torch_wood (Wood Torch) | 0 |
| object:torch_2 | obj_torch_wood (Wood Torch) | 0 |
| object:torch_3 | obj_torch_wood (Wood Torch) | 0 |
| object:torch_4 | obj_torch_wood (Wood Torch) | 0 |
| object:torch_5 | obj_torch_wood (Wood Torch) | 0 |
| object:torch_6 | obj_torch_wood (Wood Torch) | 0 |
| object:torch_7 | obj_torch_wood (Wood Torch) | 0 |
| object:torch_8 | obj_torch_wood (Wood Torch) | 0 |
| object:stag_portal | obj_portal_wood (Wood Portal) | 0 |
| objtype:portal:farm | obj_portal_wood (Wood Portal) | 0 |
| object:patch_sign | obj_sign_wood (Wood Sign) | 2 |
| objtype:sign:farm | obj_sign_wood (Wood Sign) | 2 |
| backdrop:farm:far | bg_farm_far (Farm Far Layer) | 0 |
| backdrop:farm:mid | bg_farm_mid (Farm Mid Layer) | 0 |
| backdrop:farm:near | bg_farm_near (Farm Near Layer) | 0 |
| backdrop:haunted:far | bg_haunted_far (Haunted Far Layer) | 0 |
| backdrop:haunted:mid | bg_haunted_dark_mid (Haunted Mid Layer) | 1 |
| backdrop:haunted:near | bg_haunted_near (Haunted Near Layer) | 1 |
| landmark:grannys_porch | prop_farm_porch_lamp (Porch Lamp) | 1 |
| landmark:great_pumpkin | prop_farm_pumpkin_vine (Pumpkin Vine) | 0 |
| landmark:moon_stone_circle | prop_haunted_moss_hung_tree (Moss-Hung Tree) | 11 |
| landmark:old_barn | prop_farm_red_barn (Red Barn) | 1 |
| objtype:checkpoint:farm | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:haunted | obj_checkpoint_crypt (Bone Checkpoint) | 0 |
| objtype:chest:farm | obj_chest_wood (Wood Chest) | 0 |
| objtype:door:farm | obj_door_wood (Wood Door) | 0 |
| objtype:door:haunted | obj_door_crypt (Bone Door) | 0 |
| prop:farm:bush | prop_farm_cabbage_row (Cabbage Row) | 2 |
| prop:farm:container | prop_farm_apple_crate (Apple Crate) | 2 |
| prop:farm:light | prop_farm_barn_lantern (Barn Lantern) | 2 |
| prop:farm:rock | prop_farm_hay_bale (Hay Bale) | 2 |
| prop:farm:sign | prop_farm_farm_sign (Farm Sign) | 1 |
| prop:farm:small | prop_farm_carrots (Carrots) | 2 |
| prop:farm:tall | prop_farm_apple_tree (Apple Tree) | 2 |
| prop:haunted:bush | prop_haunted_thorn_bush (Thorn Bush) | 5 |
| prop:haunted:container | prop_haunted_coffin (Coffin) | 2 |
| prop:haunted:light | prop_haunted_candle_lamp (Candle Lamp) | 5 |
| prop:haunted:rock | prop_haunted_big_pumpkin (Big Pumpkin) | 5 |
| prop:haunted:sign | prop_haunted_keep_out_sign (Keep Out Sign) | 2 |
| prop:haunted:small | prop_haunted_black_crow (Black Crow) | 5 |
| prop:haunted:tall | prop_haunted_black_pine (Black Pine) | 8 |
| terrain:farm:floor | tex_farm_floor (Farm Floor) | 0 |
| terrain:farm:path | tex_farm_path (Farm Path) | 0 |
| terrain:farm:wall | tex_farm_wall (Farm Wall) | 3 |
| terrain:haunted:floor | tex_haunted_dark_floor (Haunted Dark Floor) | 1 |
| terrain:haunted:path | tex_haunted_path (Haunted Path) | 0 |
| terrain:haunted:wall | tex_haunted_wall (Haunted Wall) | 2 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Hold a pumpkin field all night as a living scarecrow while your attacks fire on their own.
Synopsis: You are Hollow Jack, a straw scarecrow who wakes when the autumn moon rises. Survive 8 waves of crows, beetles and rats in the Pumpkin Patch, moving constantly and collecting Harvest Seeds to level up. Then climb Stag Hill and defeat the Autumn Moon Stag.
Goal: Defeat the Autumn Moon Stag on Stag Hill before dawn.

## Intro
- Defeat the Autumn Moon Stag on Stag Hill. Granny Thistle asks you to stop it.
- First, survive 8 waves of enemies in the Pumpkin Patch. Hold your post there.
- Each wave you survive lights a jack-o'-lantern and brightens the field.

## Quests
* Guard the Pumpkin Patch (main) (starts by itself): The Autumn Moon is up and the night creatures want the pumpkins.
    1. Survive 8 waves in the Pumpkin Patch    [survive  x8]
    2. Reach Stag Hill through the Stag Hill Gate    [reach stag_hill]
    3. Defeat the Autumn Moon Stag at Stag Hill    [defeat harvest_moon_stag]

## Regions
* Banner: Pumpkin Patch: Rats, crows and beetles attack in waves. Lantern light grows.
    sign: Survive 8 waves. Each wave lights a Jack-o'-Lantern. Then go to Stag Hill.
* Banner: Stag Hill: The Autumn Moon Stag waits inside the stone circle.

## Conversations
### Granny Thistle (mentor, Pumpkin Patch)
  entry [quest guard_the_field done] -> after
  entry [flag met_granny is] -> repeat
  entry [default] -> first
  first: Granny Thistle: Head on to Stag Hill next, my dear Jack. First hold the Pumpkin Patch for 8 waves. Rot Beetles burst, so keep moving.
  second: Granny Thistle: Each wave you survive lights a jack-o'-lantern. Stay near the Great Pumpkin and do not stand still. I stitched you well.
  repeat: Granny Thistle: Keep guarding the Pumpkin Patch. Rot Beetles burst when they reach you, so shoot them early and step away. Head on to Stag Hill after wave 8.
  after: Granny Thistle: The sun is up and the field is safe, my dear Jack. Rest now. You did me proud.
### Pip (comic relief, Pumpkin Patch)
  entry [quest guard_the_field done] -> after
  entry [flag met_pip is] -> repeat
  entry [default] -> first
  first: Pip: Big Jack, Rot Beetles are coming! They rush you and burst, so shoot them from far away and keep moving.
  second: Pip: When all 8 lanterns glow, head on to Stag Hill. I will wait here. Very bravely. Far from the Stag.
  repeat: Pip: Big Jack, keep moving! Rot Beetles burst when they touch you. Survive 8 waves, then head on to Stag Hill.
  after: Pip: It is morning, Big Jack! The Stag is gone and I was not scared at all. Mostly.

## Items
- Harvest Seed (currency): Currency dropped by enemies. Collect them to fill your level bar and pick an upgrade.
- Baked Apple (heal): Restores some health when you pick it up. Grab one when your health is low.
- Sickle Ring (weapon): Weapon. Spinning sickles circle you and cut down enemies close by. Found in Pumpkin Patch at wave 3.
- Crow Feather Charm (ability): Ability. Gives you magnet, which pulls Harvest Seeds to you. Earned at wave 5 in Pumpkin Patch.
- Lantern Glow (weapon): Weapon. A burning aura surrounds you and damages enemies that get close. Dropped by the Iron Beetle.
- Moon Pumpkin (collectible): Collectible. Counts the lit jack-o'-lanterns in Pumpkin Patch, 8 in total.

## Upgrades
- Twin Kernels: Corn Kernel Shot fires 1 more kernel.
- Hard Husk: Shots pass through 1 more enemy.
- Quick Hands: Your weapons attack faster.
- Sharp Straw: All your attacks hit harder.
- Wide Harvest: Sickles and Lantern Glow reach farther.
- Hungry Lantern: Heal a little for each enemy you defeat.
- Thick Burlap: You take less damage.
- Fast Stitches: You walk faster.
- Lucky Button: Hits sometimes deal double damage.
- Stuffed Chest: Your maximum health goes up.
- Mending Thread: You slowly heal over time.
- Seed Scholar: Harvest Seeds give more experience.
- Long Reach: Harvest Seeds are pulled in from farther away.

## Bosses
* Autumn Moon Stag, Lord of the Last Field
    intro: I am the Autumn Moon Stag. The field is mine! When my antlers glow, I charge in a line. Step aside.
    phase 1 (charge, ring, summon): Watch my glowing ring of seeds. Slip through the gaps between the shots!
    phase 2 (slam, charge, rain): The ground shakes when I rise. Run away from me, then dodge the falling moonlight!
    phase 3 (enrage, wall, charge): My wall of light has one gap. Find it and walk through!
    defeat: The Stag falls and the Autumn Moon fades. Dawn breaks, and the Pumpkin Patch is safe.

## Toasts, banners and hints from rules and quests
- [rule wave_cleared] toast: A jack-o'-lantern lights up. The field gets brighter.
- [rule wave_cleared] banner: You got the Sickle Ring. Sickles circle you.
- [rule wave_cleared] toast: The field is dim now. Keep moving and keep lighting lanterns.
- [rule wave_cleared] banner: The portal to Stag Hill is open. Step in to face the Stag.
- [rule boss_phase harvest_moon_stag] banner: The Autumn Moon Stag is enraged. Keep dodging and shooting.
- [guard_the_field stage 1] toast: Stag Hill Gate is open. Step through to face the Stag.
- [guard_the_field rewards] win: Dawn breaks. The Pumpkin Patch is safe, and Hollow Jack can rest.

## Endings
Win: You defeated the Autumn Moon Stag on Stag Hill. Dawn breaks over the saved Pumpkin Patch and Granny Thistle is proud of you.
Lose: The Autumn Moon Stag overran you on Stag Hill. Keep moving to dodge its charges, and try again.

## What the comprehension tester saw
Title screen: "Straw Sentinel" - Hold a pumpkin field all night as a living scarecrow while your attacks fire on their own.

Goal shown on the title screen: Defeat the Autumn Moon Stag on Stag Hill before dawn.

Opening lines:
- Defeat the Autumn Moon Stag on Stag Hill. Granny Thistle asks you to stop it.
- First, survive 8 waves of enemies in the Pumpkin Patch. Hold your post there.
- Each wave you survive lights a jack-o'-lantern and brightens the field.

Quest log: "Guard the Pumpkin Patch"
- step 1: Survive 8 waves in the Pumpkin Patch
- step 2: Reach Stag Hill through the Stag Hill Gate

Your first conversation (with Pip):
Pip: Big Jack, Rot Beetles are coming! They rush you and burst, so shoot them from far away and keep moving.
Pip: When all 8 lanterns glow, head on to Stag Hill. I will wait here. Very bravely. Far from the Stag.

```

