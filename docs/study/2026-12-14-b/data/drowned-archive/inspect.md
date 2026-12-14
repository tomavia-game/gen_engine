# Inspect: The Drowned Archive

|  |  |
|---|---|
| kind | top-view regional (top_town, top_dungeon) |
| view / render / camera | top / 2d / (default) |
| genre (sheet) | dungeon_crawler |
| open family / size | - |
| seed (play page) | 361983706 |
| difficulty / minutes | standard / 14 |
| mature / themes | false / - |
| game / job | ecdsffnywgtx937j / zaydchy23zt958qy |
| cost | $0.56 |
| shipped balance | {"ink_blot.damage":1.25,"page_moth.damage":1.25,"bookend_guard.damage":1.25,"ink_lurker.damage":1.25,"inkwell_nest.damage":1.25} |
| tagline | Swing, dodge and push bookcases through a flooded archive to defeat the Ink Warden. |
| goal | Defeat the Ink Warden in the Deep Vault and drain the flooded archive. |

Prompt: A top-down dungeon adventure. I am a young librarian with a lantern who goes down into the flooded archive under my town: push bookcases onto floor plates, find brass keys, buy lantern oil and a better quill-sword from the shop in town, rescue three lost scribes, and defeat the Ink Warden in the deepest vault.

## At a glance

- Verify now, static: ok; 0 errors, 6 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 7 warnings; 3/3 playtests won; balance found {"ink_blot.damage":1.25,"page_moth.damage":1.25,"bookend_guard.damage":1.25,"ink_lurker.damage":1.25,"inkwell_nest.damage":1.25} (shipped {"ink_blot.damage":1.25,"page_moth.damage":1.25,"bookend_guard.damage":1.25,"ink_lurker.damage":1.25,"inkwell_nest.damage":1.25}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 125 slots, 2 generated, 0 missing, 0 flagged (none).

## Verify, static only

896 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | flag.unused |  | dialogues[2].nodes[2].choices[1].do[1] | Flag "chose_heart_page" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[2].nodes[3].do[0] | Flag "pell_home" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[3].nodes[1].do[0] | Flag "ivo_home" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[4].nodes[0].do[1] | Flag "dara_home" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[8].flag | Flag "torch_a_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[9].flag | Flag "torch_b_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

21842 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 361983706 | mid | won | 253.4 | 2 | rescue_pell, rescue_ivo, rescue_dara, find_the_scribes |  |
| 361983706 | mid | won | 253.4 | 2 | rescue_pell, rescue_ivo, rescue_dara, find_the_scribes |  |
| 361983706 | mid | won | 411.9 | 1 | rescue_pell, rescue_ivo, rescue_dara, find_the_scribes |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | flag.unused |  | dialogues[2].nodes[2].choices[1].do[1] | Flag "chose_heart_page" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[2].nodes[3].do[0] | Flag "pell_home" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[3].nodes[1].do[0] | Flag "ivo_home" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[4].nodes[0].do[1] | Flag "dara_home" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[8].flag | Flag "torch_a_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | objects[9].flag | Flag "torch_b_lit" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | playtest.opening_hard |  | regions[2] | In its first 180s the low-skill bot fell 1 time in drowned_stacks (seed 361983706): a first-time player meets a fight there they cannot yet take. | Lower drowned_stacks's difficulty or thin its enemy mix, keep its shooters within reach of the starting weapon, or move it later on the path. |
| info | playtest.region_trivial |  | regions[1] | upper_stacks cost the mid-skill bot almost nothing (0% health in 64s). | Raise upper_stacks's difficulty or add a gauntlet or ambush beat if it should threaten the player. |
| info | playtest.region_trivial |  | regions[2] | drowned_stacks cost the mid-skill bot almost nothing (0% health in 29s). | Raise drowned_stacks's difficulty or add a gauntlet or ambush beat if it should threaten the player. |
| info | balance.applied |  |  | Auto-balance multipliers: ink_blot.damage x1.25, page_moth.damage x1.25, bookend_guard.damage x1.25, ink_lurker.damage x1.25, inkwell_nest.damage x1.25. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 361983706): 4 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| inkwell_town | inkwell_town | top | 56x43 | 0 | npc 2, object 8 |
| upper_stacks | upper_stacks | top | 91x57 | 10 | enemy 4, object 15, npc 1, pickup 1 |
| drowned_stacks | drowned_stacks | top | 91x57 | 10 | object 11, pickup 1, enemy 4, npc 1 |
| deep_vault | deep_vault | top | 109x71 | 11 | enemy 9, object 12, npc 1, boss 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Inkwell Town (inkwell_town) START | top_town / village | 1 | upper_stacks, drowned_stacks [ability light], deep_vault [ability swim] |  |  | town_library, lamp_shop, archive_stair | intro > npc > shop > landmark > landmark > rest > landmark > treasure > teach > treasure > teach > exit |
| Upper Stacks (upper_stacks) | top_dungeon / library | 3 | inkwell_town | ink_blot 3, page_moth 2, bookend_guard 1 |  | reading_hall, pells_desk | intro > combat_room > puzzle > treasure > key_door > landmark > secret > rest > miniboss > npc > exit |
| Drowned Stacks (drowned_stacks) | top_dungeon / library | 4 | inkwell_town, deep_vault [ability swim] | ink_blot 2, page_moth 1.5, ink_lurker 2.5, inkwell_nest 1 |  | torch_gallery, ivos_raft | intro > maze > landmark > combat_room > treasure > key_door > puzzle > rest > npc > landmark > exit |
| Deep Vault (deep_vault) | top_dungeon / crypt | 4 | drowned_stacks, inkwell_town | seal_knight 2.5, ink_lurker 2, blotter 1.5, page_moth 1 | ink_warden | daras_cell, wardens_vault | intro > combat_room > puzzle > landmark > npc > treasure > key_door > combat_room > rest > landmark > boss |

## Quests

### Rescue the Three Lost Scribes (find_the_scribes)

main quest, starts by itself. Mara needs the scribes home, and the Ink Warden must be stopped.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk mara | Talk to Mara in Inkwell Town | Talk to Mara in Inkwell Town. | Mara (inkwell_town 24,35) |  |  |
| 2 | talk pell | Free Pell at Pell's Desk in Upper Stacks | Talk to Pell at Pell's Desk in the Upper Stacks. Take the north exit from Inkwell Town. | the way to the Upper Stacks (inkwell_town 25,1) |  |  |
| 3 | talk ivo | Free Ivo at Ivo's Raft in Drowned Stacks | Talk to Ivo in the Drowned Stacks. Take the north exit from Inkwell Town. | the way to the Drowned Stacks (inkwell_town 31,1) |  |  |
| 4 | talk dara | Free Dara at Dara's Cell in Deep Vault | Talk to Dara in the Deep Vault. Take the north exit from Inkwell Town. | the way to the Deep Vault (inkwell_town 37,1) |  |  |
| 5 | defeat ink_warden | Defeat the Ink Warden in Warden's Vault | Defeat the Ink Warden in the Deep Vault. Take the north exit from Inkwell Town. | the way to the Deep Vault (inkwell_town 37,1) |  |  |

### Free Pell in Upper Stacks (rescue_pell)

side quest. Pell is lost in the Upper Stacks and wants to go home.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk pell | Find Pell at Pell's Desk in Upper Stacks | Talk to Pell at Pell's Desk in the Upper Stacks. Take the north exit from Inkwell Town. | the way to the Upper Stacks (inkwell_town 25,1) |  |  |

### Free Ivo in Drowned Stacks (rescue_ivo)

side quest. Ivo waits on his raft in the dark Drowned Stacks.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk ivo | Find Ivo at Ivo's Raft in Drowned Stacks | Talk to Ivo in the Drowned Stacks. Take the north exit from Inkwell Town. | the way to the Drowned Stacks (inkwell_town 31,1) |  |  |

### Free Dara in Deep Vault (rescue_dara)

side quest. Dara is stuck in a cell in the Deep Vault.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk dara | Find Dara at Dara's Cell in Deep Vault | Talk to Dara in the Deep Vault. Take the north exit from Inkwell Town. | the way to the Deep Vault (inkwell_town 37,1) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Ink Warden (ink_warden) | Keeper of the Sealed Vault | deep_vault | 2 | stalk | 1 (to 66%): sweep_melee p2s2, aimed_burst p1s2, summon p1s1; 2 (to 33%): shield_phase p2s2, ring p2s2, aimed_burst p2s2; 3 (to 0%): slam p3s2, bomb_lob p2s2, dash_combo p2s3, enrage p2s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Ink Blot (ink_blot) | chaser | 1 / 3 / 1 | none |  | upper_stacks, drowned_stacks |
| Page Moth (page_moth) | flyer | 1 / 3 / 2 | none |  | upper_stacks, drowned_stacks, deep_vault |
| Bookend Guard (bookend_guard) | guard | 3 / 2 / 2 | none |  | upper_stacks |
| Ink Lurker (ink_lurker) | ambusher | 2 / 4 / 3 | poison |  | drowned_stacks, deep_vault |
| Inkwell Nest (inkwell_nest) | spawner | 3 / 1 / 1 | none |  | drowned_stacks |
| Seal Knight (seal_knight) | shielded | 3 / 2 / 3 | none |  | deep_vault |
| Blotter (blotter) | brute | 4 / 1 / 4 | none |  | deep_vault |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Mara (mara) | mentor | Inkwell Town | mara_talk |  |  |
| Tolly (tolly) | shopkeeper | Inkwell Town | tolly_talk | tea_cake 4, inkpot_bomb 40 |  |
| Pell (pell) | lost scribe | Upper Stacks | pell_talk |  |  |
| Ivo (ivo) | lost scribe | Drowned Stacks | ivo_talk |  |  |
| Dara (dara) | lost scribe | Deep Vault | dara_talk |  |  |

## Assets

125 slots, 2 generated, 0 missing, 0 flagged (none). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

_(none)_

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Wren | chr_chef (Chef Hero) | library |  | 4.2 |
| enemy:ink_blot | Ink Blot | enm_ink_blob (Ink Blob) | library |  | 27.1 |
| enemy:page_moth | Page Moth | enm_envelope_moth (Envelope Moth) | library |  | 12.9 |
| enemy:bookend_guard | Bookend Guard | enm_shadow_knight (Shade Knight) | library |  | 7.5 |
| enemy:ink_lurker | Ink Lurker | enm_moray_eel (Moray Eel) | library | -15 | 5.5 |
| enemy:inkwell_nest | Inkwell Nest | enm_inkpot (Inkpot Creature) | library |  | 17.1 |
| enemy:seal_knight | Seal Knight | gen:enemy:seal_knight (hooded armoured figure of dark leather, large round red wax-) | generated |  |  |
| enemy:blotter | Blotter | gen:enemy:blotter (huge soaked ledger with stubby arms, swollen warped pages, d) | generated |  |  |
| boss:ink_warden | Ink Warden | bos_ink_warden (Ink Warden) | library |  | 4.5 |
| npc:mara | Mara | npc_hermit_woman (Hermit Woman) | library |  | 10.9 |
| npc:tolly | Tolly | chr_fb_general_trader (General Store Trader) | library |  | 8.5 |
| npc:pell | Pell | npc_scribe (Young Scribe) | library |  | 22.6 |
| npc:ivo | Ivo | npc_wizard_elder (Old Wizard) | library |  | 2.7 |
| npc:dara | Dara | npc_scribe_woman (Scribe Woman) | library |  | 3.3 |
| item:brass_key | Brass Key | itm_gear_key (Gear Key) | library |  | 8.8 |
| item:vault_key | Vault Key | itm_iron_key (Iron Key) | library |  | 9.2 |
| item:lantern_oil | Lantern Oil | itm_oil_flask (Oil Flask) | library |  | 18.5 |
| item:cork_boots | Cork Boots | itm_iron_boots (Iron Boots) | library |  | 5.4 |
| item:coins | Coins | itm_gold_coin (Gold Coin) | library |  | 9.4 |
| item:tea_cake | Tea Cake | itm_cake_slice (Cake Slice) | library |  | 7.9 |
| item:heart_page | Heart Page | itm_journal_page (Journal Page) | library |  | 6.6 |
| item:inkpot_bomb | Inkpot Bomb | itm_round_bomb (Round Bomb) | library |  | 17.2 |
| item:steel_quill | Steel Quill | itm_feather_quill (Feather Quill) | library |  | 10.7 |
| weapon:quill_sword | Quill Sword | wpn_knight_longsword (Knight Longsword) | library |  | 5.9 |
| weapon:steel_quill | Steel Quill | wpn_steel_shortsword (Steel Shortsword) | library |  | 3.3 |
| weapon:inkpot_bomb | Inkpot Bomb | wpn_seed_bomb (Seed Bomb) | library |  | 11.1 |

### World slots (99 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_archive_librarian (Archive Librarian) | 0 |
| proj:ink_warden | prj_ink_blob (Ink Blob) | 3 |
| portrait:mara | npc_hermit_woman (Hermit Woman) | 0 |
| portrait:tolly | chr_fb_general_trader (General Store Trader) | 0 |
| portrait:pell | npc_scribe (Young Scribe) | 0 |
| portrait:ivo | npc_wizard_elder (Old Wizard) | 0 |
| portrait:dara | npc_scribe_woman (Scribe Woman) | 0 |
| proj:inkpot_bomb | prj_black_bomb (Black Bomb) | 3 |
| object:town_sign | prop_village_village_signpost (Village Signpost) | 2 |
| objtype:sign:village | obj_sign_wood (Wood Sign) | 2 |
| object:archive_portal | obj_portal_wood (Wood Portal) | 0 |
| objtype:portal:village | obj_portal_wood (Wood Portal) | 0 |
| object:town_checkpoint | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:village | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| object:hall_plate | obj_pressure_plate_wood (Wood Pressure Plate) | 0 |
| objtype:pressure_plate:library | obj_pressure_plate_wood (Wood Pressure Plate) | 0 |
| object:hall_bookcase | prop_heavy_bookcase (Heavy Bookcase) | 1 |
| objtype:push_block:library | obj_push_block_wood (Wood Push Block) | 1 |
| object:hall_door | obj_door_wood (Wood Door) | 0 |
| objtype:door:library | obj_door_wood (Wood Door) | 0 |
| object:hall_key_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:library | obj_chest_wood (Wood Chest) | 0 |
| object:upper_checkpoint | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:library | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| object:gallery_torch_a | obj_torch_wood (Wood Torch) | 0 |
| objtype:torch:library | obj_torch_wood (Wood Torch) | 0 |
| object:gallery_torch_b | obj_torch_wood (Wood Torch) | 0 |
| object:raft_door | obj_door_wood (Wood Door) | 0 |
| object:vault_door | obj_door_crypt (Bone Door) | 0 |
| objtype:door:crypt | obj_door_crypt (Bone Door) | 0 |
| object:vault_pylon | prop_standing_bell (Standing Bell) | 0 |
| objtype:pylon:crypt | obj_pylon_crypt (Bone Pylon) | 0 |
| backdrop:crypt:far | bg_crypt_far (Crypt Far Layer) | 0 |
| backdrop:crypt:mid | bg_crypt_mid (Crypt Mid Layer) | 0 |
| backdrop:crypt:near | bg_crypt_near (Crypt Near Layer) | 0 |
| backdrop:library:far | bg_library_far (Library Far Layer) | 0 |
| backdrop:library:mid | bg_library_mid (Library Mid Layer) | 0 |
| backdrop:library:near | bg_library_near (Library Near Layer) | 0 |
| backdrop:village:far | bg_village_far (Village Far Layer) | 0 |
| backdrop:village:mid | bg_village_mid (Village Mid Layer) | 0 |
| backdrop:village:near | bg_village_near (Village Near Layer) | 0 |
| landmark:archive_stair | prop_poi_cellar_stair (Cellar Stair) | 11 |
| landmark:daras_cell | prop_crypt_tomb_shrine (Tomb Shrine) | 11 |
| landmark:ivos_raft | prop_library_spiral_stair (Spiral Stair) | 11 |
| landmark:lamp_shop | prop_village_shop_sign_bracket (Shop Sign Bracket) | 0 |
| landmark:pells_desk | prop_hotel_reception_desk (Hotel Reception Desk) | 2 |
| landmark:reading_hall | prop_hotel_reception_desk (Hotel Reception Desk) | 11 |
| landmark:torch_gallery | prop_library_archive_door (Archive Door) | 11 |
| landmark:town_library | prop_poi_ruined_chapel (Ruined Chapel) | 11 |
| landmark:wardens_vault | prop_poi_mausoleum (Mausoleum) | 11 |
| objtype:checkpoint:crypt | obj_checkpoint_crypt (Bone Checkpoint) | 0 |
| objtype:chest:crypt | obj_chest_crypt (Bone Chest) | 0 |
| objtype:chest:village | obj_chest_wood (Wood Chest) | 0 |
| objtype:door:village | obj_door_wood (Wood Door) | 0 |
| objtype:sign:crypt | obj_sign_crypt (Bone Sign) | 2 |
| objtype:sign:library | obj_sign_wood (Wood Sign) | 2 |
| objtype:switch:crypt | obj_switch_crypt (Bone Switch) | 0 |
| objtype:switch:library | obj_switch_wood (Wood Switch) | 0 |
| prop:crypt:bush | prop_crypt_bone_cluster (Bone Cluster) | 2 |
| prop:crypt:container | prop_crypt_bone_box (Bone Box) | 2 |
| prop:crypt:furniture | prop_crypt_offering_table (Offering Table) | 1 |
| prop:crypt:hanging | prop_crypt_hanging_censer (Hanging Censer) | 1 |
| prop:crypt:light | prop_crypt_ghost_lamp (Ghost Lamp) | 2 |
| prop:crypt:rock | prop_crypt_coffin (Coffin) | 2 |
| prop:crypt:sign | prop_crypt_gravestone (Gravestone) | 1 |
| prop:crypt:small | prop_crypt_candle_stubs (Candle Stubs) | 2 |
| prop:crypt:structure | prop_crypt_crypt_gate (Crypt Gate) | 7 |
| prop:crypt:tall | prop_crypt_angel_statue (Angel Statue) | 2 |
| prop:crypt:wall | prop_crypt_crypt_plaque (Crypt Plaque) | 1 |
| prop:library:bush | prop_library_book_stack (Book Stack) | 3 |
| prop:library:container | prop_library_book_crate (Book Crate) | 2 |
| prop:library:furniture | prop_library_lectern (Lectern) | 4 |
| prop:library:hanging | prop_library_green_lamp (Green Lamp) | 1 |
| prop:library:light | prop_library_banker_lamp (Banker Lamp) | 3 |
| prop:library:rock | prop_library_big_tome (Big Tome) | 2 |
| prop:library:sign | prop_library_section_sign (Section Sign) | 1 |
| prop:library:small | prop_library_loose_pages (Loose Pages) | 4 |
| prop:library:structure | prop_library_archive_door (Archive Door) | 8 |
| prop:library:tall | prop_library_tall_bookshelf (Tall Bookshelf) | 3 |
| prop:library:wall | prop_library_framed_map (Framed Map) | 1 |
| prop:library:water | prop_library_fishbowl (Fishbowl) | 1 |
| prop:village:bush | prop_village_cottage_hedge (Cottage Hedge) | 2 |
| prop:village:container | prop_village_apple_barrel (Apple Barrel) | 2 |
| prop:village:furniture | prop_village_market_bench (Market Bench) | 1 |
| prop:village:light | prop_village_candle_window_lamp (Candle Window Lamp) | 2 |
| prop:village:sign | prop_village_village_signpost (Village Signpost) | 1 |
| prop:village:small | prop_village_bucket (Bucket) | 2 |
| prop:village:structure | prop_village_village_tavern (Village Tavern) | 11 |
| prop:village:tall | prop_village_village_oak (Village Oak) | 2 |
| prop:village:water | prop_village_village_well (Village Well) | 1 |
| terrain:crypt:floor | tex_crypt_floor (Crypt Floor) | 0 |
| terrain:crypt:path | tex_crypt_path (Crypt Path) | 0 |
| terrain:crypt:wall | tex_crypt_wall (Crypt Wall) | 0 |
| terrain:library:floor | tex_library_floor (Library Floor) | 0 |
| terrain:library:path | tex_library_path (Library Path) | 0 |
| terrain:library:wall | tex_library_wall (Library Wall) | 0 |
| terrain:village:floor | tex_village_floor (Village Floor) | 0 |
| terrain:village:path | tex_village_path (Village Path) | 0 |
| terrain:village:wall | tex_village_wall (Village Wall) | 3 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Swing, dodge and push bookcases through a flooded archive to defeat the Ink Warden.
Synopsis: You are Wren, a young town librarian who knows the shelves above ground but never the drowned floors below. Rescue the three lost scribes, Pell, Ivo and Dara, and use the coins you earn at Tolly's Lamp Shop to buy light and swim gear. Then swim into the Deep Vault and defeat the Ink Warden.
Goal: Defeat the Ink Warden in the Deep Vault and drain the flooded archive.

## Intro
- The Ink Warden has flooded the archive. Defeat it in the Deep Vault to drain the water.
- Start in Inkwell Town. Talk to Mara at the Town Library.
- Mara sealed the vault years ago and has never said so.

## Quests
* Rescue the Three Lost Scribes (main) (starts by itself): Mara needs the scribes home, and the Ink Warden must be stopped.
    1. Talk to Mara in Inkwell Town    [talk mara]
    2. Free Pell at Pell's Desk in Upper Stacks    [talk pell]
    3. Free Ivo at Ivo's Raft in Drowned Stacks    [talk ivo]
    4. Free Dara at Dara's Cell in Deep Vault    [talk dara]
    5. Defeat the Ink Warden in Warden's Vault    [defeat ink_warden]
* Free Pell in Upper Stacks: Pell is lost in the Upper Stacks and wants to go home.
    1. Find Pell at Pell's Desk in Upper Stacks    [talk pell]
* Free Ivo in Drowned Stacks: Ivo waits on his raft in the dark Drowned Stacks.
    1. Find Ivo at Ivo's Raft in Drowned Stacks    [talk ivo]
* Free Dara in Deep Vault: Dara is stuck in a cell in the Deep Vault.
    1. Find Dara at Dara's Cell in Deep Vault    [talk dara]

## Regions
* Banner: Inkwell Town: Talk to Mara, then shop at Tolly's Lamp Shop.
    sign: Archive Stair is south. Talk to Mara first. Buy gear at Tolly's Lamp Shop.
* Banner: Upper Stacks: Ink Blots rush you. Pell waits past the Bookend Guard.
* Banner: Drowned Stacks: Ink Lurkers hide in the water. Ivo waits on his raft.
* Banner: Deep Vault: Seal Knights and Blotters guard Dara and the Ink Warden.

## Conversations
### Mara (mentor, Inkwell Town)
  entry [quest find_the_scribes done] -> mara_after
  entry [flag met_mara is] -> mara_repeat
  entry [default] -> mara_first
  mara_first: Mara: Wren, talk to Pell at Pell's Desk in the Upper Stacks. Take the Archive Stair from town. Three scribes are lost below, dear.
  mara_second: Mara: Bring each scribe home safe. Visit Tolly's Lamp Shop first. Stay careful down there.
  mara_repeat: Mara: Talk to Pell at Pell's Desk in the Upper Stacks. Use the Archive Stair. Be careful, dear.
  mara_after: Mara: The Ink Warden is beaten and the scribes are home. Thank you, Wren. I will tell you about the vault one day.
### Tolly (shopkeeper, Inkwell Town) sells: Tea Cake 4, Inkpot Bomb 40
  entry [flag met_tolly is] -> tolly_repeat
  entry [default] -> tolly_first
  tolly_first: Tolly: Welcome, young Wren! I sell Tea Cakes, which heal you, and Inkpot Bombs, a new weapon you throw. Pay in Coins.
  tolly_second: Tolly: Rescue a scribe and I get new gear to sell. Next step: talk to Pell at Pell's Desk in the Upper Stacks.
  tolly_repeat: Tolly: Tea Cakes heal you. Inkpot Bombs are thrown weapons. Free the scribes and I stock more gear, young Wren!
### Pell (lost scribe, Upper Stacks)
  entry [flag met_pell is] -> pell_repeat
  entry [default] -> pell_first
  pell_first: Pell: Librarian Wren, you found me! Talk to Ivo at Ivo's Raft in the Drowned Stacks next. You need Lantern Oil from Tolly to see there.
  pell_warn: Pell: Bookend Guards only fight near their shelves. Lure them away from the shelves, then hit them. Pick a thank-you gift.
  pell_gift: Pell: Which gift do you want?
      > "Take the Steel Quill (longer reach)" {give_item steel_quill, set_flag chose_steel_quill}
      > "Take the Heart Page (more max health)" {give_item heart_page, set_flag chose_heart_page}
  pell_done: Pell: I am going home to Inkwell Town now. Thank you, Librarian Wren.
  pell_repeat: Pell: Talk to Ivo at Ivo's Raft in the Drowned Stacks. Buy Lantern Oil at Tolly's first, Librarian Wren.
### Ivo (lost scribe, Drowned Stacks)
  entry [flag met_ivo is] -> ivo_repeat
  entry [default] -> ivo_first
  ivo_first: Ivo: Thank you, friend. Talk to Dara at Dara's Cell in the Deep Vault. You need Cork Boots from Tolly to swim there.
  ivo_warn: Ivo: Ink Lurkers hide in dark corners until you get close. Light them up with your lantern and hit them as they sink. I am going home now.
  ivo_repeat: Ivo: Talk to Dara at Dara's Cell in the Deep Vault. Cork Boots from Tolly let you swim there, friend.
### Dara (lost scribe, Deep Vault)
  entry [flag met_dara is] -> dara_repeat
  entry [default] -> dara_first
  dara_first: Dara: Kid, defeat the Ink Warden in the Deep Vault! Find the Vault Key to open the vault door.
  dara_tip: Dara: When the Warden shields, throw Inkpot Bombs at the inkwell pylons. Now go!
  dara_repeat: Dara: Defeat the Ink Warden in the Deep Vault, kid. Bomb the pylons when it shields.

## Items
- Brass Key (key): Opens the brass-locked doors on each floor. Found in chests and hidden rooms.
- Vault Key (key): Opens the Ink Warden's door in the Deep Vault. Found in Dara's Cell area.
- Lantern Oil (ability): Lights your lantern so you can see Ink Lurkers in the Drowned Stacks. Bought at Tolly's Lamp Shop after Pell returns.
- Cork Boots (ability): Lets you swim across the water into the Deep Vault. Bought at Tolly's Lamp Shop after Ivo returns.
- Coins (currency): Spend them at Tolly's Lamp Shop in Inkwell Town on gear.
- Tea Cake (heal): Restores health right away. Buy it from Tolly or find it dropped by a Blotter.
- Heart Page (upgrade): Raises your maximum health. Hidden in secret rooms.
- Inkpot Bomb (weapon): Throw it to blow up enemies and inkwell pylons. Sold by Tolly.
- Steel Quill (weapon): A longer thrust weapon with more reach. Offered by Pell; you can keep it or the Heart Page.

## Upgrades
- Tough Binding: Your max health goes up.
- Sharp Nib: Your attacks do more damage.
- Thick Cover: You take less damage.
- Lucky Bookmark: Enemies drop better items.

## Bosses
* Ink Warden, Keeper of the Sealed Vault
    intro: I am the Ink Warden. Dodge my wide swings by stepping back, then strike. Nobody opens this vault.
    phase 1 (sweep_melee, aimed_burst, summon): My arm sweeps in a wide arc. Step back when it glows, then hit me.
    phase 2 (shield_phase, ring, aimed_burst): My pylons shield me. Throw Inkpot Bombs at the inkwell pylons to break them.
    phase 3 (slam, bomb_lob, dash_combo, enrage): No more careful steps! Dash through my charge, and stay away from the ink pools.
    defeat: The ink drains away. The Warden's Vault is open and the archive is free.

## Toasts, banners and hints from rules and quests
- [rule boss_phase ink_warden] banner: The Ink Warden is shielded. Bomb the pylon.
- [rule boss_phase ink_warden] banner: The Ink Warden is enraged: its slams come faster.
- [rule flag_set chose_steel_quill] toast: You took the Steel Quill. Your stab reaches farther.
- [find_the_scribes stage 2] toast: Pell is safe. Tolly now sells Lantern Oil.
- [find_the_scribes stage 3] toast: Ivo is safe. Tolly now sells Cork Boots.
- [find_the_scribes rewards] win: The archive drains and daylight returns.

## Endings
Win: You defeated the Ink Warden in the Deep Vault. The archive drains to daylight and Inkwell Town is safe.
Lose: The Ink Warden overwhelmed you. Bomb the inkwell pylons when its shield is up, and dodge its slam before you attack.

## What the comprehension tester saw
Title screen: "The Drowned Archive" - Swing, dodge and push bookcases through a flooded archive to defeat the Ink Warden.

Goal shown on the title screen: Defeat the Ink Warden in the Deep Vault and drain the flooded archive.

Opening lines:
- The Ink Warden has flooded the archive. Defeat it in the Deep Vault to drain the water.
- Start in Inkwell Town. Talk to Mara at the Town Library.
- Mara sealed the vault years ago and has never said so.

Quest log: "Rescue the Three Lost Scribes"
- step 1: Talk to Mara in Inkwell Town
- step 2: Free Pell at Pell's Desk in Upper Stacks

Your first conversation (with Mara):
Mara: Wren, talk to Pell at Pell's Desk in the Upper Stacks. Take the Archive Stair from town. Three scribes are lost below, dear.
Mara: Bring each scribe home safe. Visit Tolly's Lamp Shop first. Stay careful down there.

```

