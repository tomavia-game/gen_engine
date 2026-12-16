# Inspect: The Drowned Archive

|  |  |
|---|---|
| kind | top-view regional (top_town, top_dungeon) |
| view / render / camera | top / 2d / (default) |
| genre (sheet) | dungeon_crawler |
| open family / size | - |
| seed (play page) | 549841249 |
| difficulty / minutes | standard / 15 |
| mature / themes | false / - |
| game / job | qg6x3prybcq9cedu / vg3mcmk7ejqzziek |
| cost | $0.55 |
| shipped balance | {} |
| tagline | Light your lantern, push bookcases onto plates, and beat the Ink Warden below Quillby. |
| goal | Defeat the Ink Warden in the Ink Vault and save the three lost scribes. |

Prompt: A top-down dungeon adventure. I am a young librarian with a lantern who goes down into the flooded archive under my town: push bookcases onto floor plates, find brass keys, buy lantern oil and a better quill-sword from the shop in town, rescue three lost scribes, and defeat the Ink Warden in the deepest vault.

## At a glance

- Verify now, static: ok; 0 errors, 13 warnings, 0 code fixes it would apply.
- Verify now, full: NOT ok; 1 errors, 14 warnings; 2/3 playtests won; balance found {"ink_warden.hp":0.4,"ink_warden.damage":0.7} (shipped {}).
- Plain-text issues: 2 (text.no_such_move, text.sign_repeats_banner).
- World check: ok.
- Assets: 141 slots, 1 generated, 0 missing, 6 flagged (poor match 6, figure: not the species or sex the look tags say 2).

## Verify, static only

291 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | flag.unused |  | dialogues[2].nodes[1].choices[0].do[0] | Flag "chose_keep_inkpot" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[2].nodes[1].choices[1].do[0] | Flag "chose_return_inkpot" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | quest.action_spent |  | dialogues[0].nodes[0].do[1] | advance_quest rescue_scribes in the greeting of maren: talking to maren already passes this stage; the engine ignores the action there, and on any other stage it would only skip one that passes by its own objective. | Remove the action; the talk stage completes when the conversation opens. |
| warn | quest.action_spent |  | dialogues[2].nodes[0].do[1] | advance_quest rescue_scribes in the greeting of pell: talking to pell already passes this stage; the engine ignores the action there, and on any other stage it would only skip one that passes by its own objective. | Remove the action; the talk stage completes when the conversation opens. |
| warn | quest.action_spent |  | dialogues[3].nodes[0].do[1] | advance_quest rescue_scribes in the greeting of ivo: talking to ivo already passes this stage; the engine ignores the action there, and on any other stage it would only skip one that passes by its own objective. | Remove the action; the talk stage completes when the conversation opens. |
| warn | quest.action_spent |  | dialogues[4].nodes[0].do[1] | advance_quest rescue_scribes in the greeting of wren: talking to wren already passes this stage; the engine ignores the action there, and on any other stage it would only skip one that passes by its own objective. | Remove the action; the talk stage completes when the conversation opens. |
| warn | object.story_door_ungated |  | rules[0].do[0] | door first_sluice_door is opened by the story here but has no gate, so the player can open it by hand before that. | Give the door a flag gate that the same actions set. |
| warn | item.unobtainable |  | items[9] | Nothing gives the player mending_page: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[10] | Nothing gives the player ink_heart: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.key_unused |  | items[0] | Key brass_key opens nothing: no gate names it. | Gate a connection or door with { kind: "key", ref: "brass_key" }, or change its kind. |
| warn | item.key_unused |  | items[1] | Key vault_key opens nothing: no gate names it. | Gate a connection or door with { kind: "key", ref: "vault_key" }, or change its kind. |
| warn | text.no_such_move |  | bosses[0].phases[2].bark | "No more games. Jump out of the way when I slam, and dodge my bombs!" tells the player to jump, but this top-view game has no jump. | Say dodge or roll (the dash button) instead of jump. |
| warn | text.sign_repeats_banner |  | objects[10].text | The sign "Beat the Archive Golem for the Vault Key. The Warden's door needs it." repeats the banner of Ink Vault. | Say something the banner does not: a direction, a warning or what is nearby. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

21759 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 549841249 | mid | lost | 306.1 | 3 |  | ink_vault 38.2,6.6: rescue_scribes stage 6: Defeat the Ink Warden in Warden's Vault: defeat ink_warden: gave up on boss ink_warden after 2 failed attempts |
| 549841249 | mid | won | 74.5 | 0 | rescue_scribes |  |
| 549841249 | mid | won | 343.6 | 3 | rescue_scribes |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | inject.quest_stage |  | quests[0].stages[5] | From the situation where it begins, stage 6 of rescue_scribes ("Defeat the Ink Warden in Warden's Vault") did not complete: time; the player ended at region ink_vault (boss beat) at x 61.1, y 4.7. | Make the stage's target reachable from where the previous stage leaves the player. |
| warn | flag.unused |  | dialogues[2].nodes[1].choices[0].do[0] | Flag "chose_keep_inkpot" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[2].nodes[1].choices[1].do[0] | Flag "chose_return_inkpot" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | quest.action_spent |  | dialogues[0].nodes[0].do[1] | advance_quest rescue_scribes in the greeting of maren: talking to maren already passes this stage; the engine ignores the action there, and on any other stage it would only skip one that passes by its own objective. | Remove the action; the talk stage completes when the conversation opens. |
| warn | quest.action_spent |  | dialogues[2].nodes[0].do[1] | advance_quest rescue_scribes in the greeting of pell: talking to pell already passes this stage; the engine ignores the action there, and on any other stage it would only skip one that passes by its own objective. | Remove the action; the talk stage completes when the conversation opens. |
| warn | quest.action_spent |  | dialogues[3].nodes[0].do[1] | advance_quest rescue_scribes in the greeting of ivo: talking to ivo already passes this stage; the engine ignores the action there, and on any other stage it would only skip one that passes by its own objective. | Remove the action; the talk stage completes when the conversation opens. |
| warn | quest.action_spent |  | dialogues[4].nodes[0].do[1] | advance_quest rescue_scribes in the greeting of wren: talking to wren already passes this stage; the engine ignores the action there, and on any other stage it would only skip one that passes by its own objective. | Remove the action; the talk stage completes when the conversation opens. |
| warn | object.story_door_ungated |  | rules[0].do[0] | door first_sluice_door is opened by the story here but has no gate, so the player can open it by hand before that. | Give the door a flag gate that the same actions set. |
| warn | item.unobtainable |  | items[9] | Nothing gives the player mending_page: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[10] | Nothing gives the player ink_heart: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.key_unused |  | items[0] | Key brass_key opens nothing: no gate names it. | Gate a connection or door with { kind: "key", ref: "brass_key" }, or change its kind. |
| warn | item.key_unused |  | items[1] | Key vault_key opens nothing: no gate names it. | Gate a connection or door with { kind: "key", ref: "vault_key" }, or change its kind. |
| warn | text.no_such_move |  | bosses[0].phases[2].bark | "No more games. Jump out of the way when I slam, and dodge my bombs!" tells the player to jump, but this top-view game has no jump. | Say dodge or roll (the dash button) instead of jump. |
| warn | text.sign_repeats_banner |  | objects[10].text | The sign "Beat the Archive Golem for the Vault Key. The Warden's door needs it." repeats the banner of Ink Vault. | Say something the banner does not: a direction, a warning or what is nearby. |
| warn | playtest.lost |  | regions[3].beats[9] | The mid-skill bot lost (seed 549841249) at region ink_vault (boss beat) at x 38.2, y 6.6: gave up on boss ink_warden after 2 failed attempts. | Auto-balance will try to bring this fight into range. |
| info | human.balanced |  | bosses[0] | For the average profile ink_warden was hard (won by 67% of seeds, usual try 4, 79s); now health x0.4, damage x0.7: won by 100%, usual try 1, 30.8s. |  |

## Plain-text issues

| code | path | message | hint |
|---|---|---|---|
| text.no_such_move | bosses[0].phases[2].bark | "No more games. Jump out of the way when I slam, and dodge my bombs!" tells the player to jump, but this top-view game has no jump. | Say dodge or roll (the dash button) instead of jump. |
| text.sign_repeats_banner | objects[10].text | The sign "Beat the Archive Golem for the Vault Key. The Warden's door needs it." repeats the banner of Ink Vault. | Say something the banner does not: a direction, a warning or what is nearby. |

## World

buildWorld(spec, 549841249): 4 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| quillby_town | quillby_town | top | 56x43 | 0 | npc 2, object 3 |
| upper_stacks | upper_stacks | top | 91x57 | 11 | object 13, enemy 5, npc 1, pickup 1 |
| drowned_stacks | drowned_stacks | top | 91x57 | 9 | object 8, enemy 5, npc 1 |
| ink_vault | ink_vault | top | 109x71 | 10 | npc 1, enemy 9, object 10, boss 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Quillby Town (quillby_town) START | top_town / village | 1 | upper_stacks |  |  | quillby_library, tobbs_shop, archive_stairs | intro > npc > landmark > shop > rest > landmark > exit |
| Upper Stacks (upper_stacks) | top_dungeon / library | 3 | quillby_town, drowned_stacks | inkling 4, quill_spitter 2 |  | reading_hall, first_sluice, pells_alcove | intro > landmark > combat_room > treasure > treasure > teach > combat_room > landmark > secret > npc > rest > exit |
| Drowned Stacks (drowned_stacks) | top_dungeon / crypt | 5 | upper_stacks, ink_vault | inkling 2, quill_spitter 2, shelf_lurker 3, ink_well 1.5 |  | candle_crypt, ivos_raft, lurker_maze | intro > landmark > combat_room > treasure > treasure > teach > landmark > npc > rest > exit |
| Ink Vault (ink_vault) | top_dungeon / crystal_cave | 8 | drowned_stacks | inkling 2, shelf_lurker 2, bound_tome 3, archive_golem 1 | ink_warden | wrens_ledge, golem_gate, wardens_vault | intro > landmark > npc > combat_room > landmark > miniboss > treasure > rest > landmark > boss |

## Quests

### Rescue the Three Lost Scribes (rescue_scribes)

main quest, starts by itself. The scribes are trapped in the flooded archive, and the Ink Warden must be stopped.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk maren | Talk to Maren in Quillby Town | Talk to Maren in Quillby Town. | Maren (quillby_town 29,35) |  |  |
| 2 | talk pell | Free Pell in the Upper Stacks | Talk to Pell at Pell's Alcove in the Upper Stacks. Take the north exit from Quillby Town. | the way to the Upper Stacks (quillby_town 31,1) |  |  |
| 3 | talk ivo | Find Ivo at Ivo's Raft in the Drowned Stacks | Talk to Ivo in the Drowned Stacks. Take the north exit from Quillby Town. | the way to the Drowned Stacks (quillby_town 31,1) |  |  |
| 4 | defeat archive_golem | Defeat the Archive Golem in the Ink Vault | Defeat an Archive Golem in the Ink Vault. Take the north exit from Quillby Town. | the way to the Ink Vault (quillby_town 31,1) |  |  |
| 5 | talk wren | Find Wren at Wren's Ledge in the Ink Vault | Talk to Wren in the Ink Vault. Take the north exit from Quillby Town. | the way to the Ink Vault (quillby_town 31,1) |  |  |
| 6 | defeat ink_warden | Defeat the Ink Warden in Warden's Vault | Defeat the Ink Warden in the Ink Vault. Take the north exit from Quillby Town. | the way to the Ink Vault (quillby_town 31,1) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Ink Warden (ink_warden) | Keeper of the Drowned Vault | ink_vault | 1 | stalk | 1 (to 67%): sweep_melee p2s1, aimed_burst p1s1, summon p1s1; 2 (to 33%): shield_phase p1s1, ring p1s1; 3 (to 0%): slam p2s1, bomb_lob p2s1, dash_combo p2s2, enrage p2s2 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Inkling (inkling) | chaser | 1 / 3 / 1 | none |  | upper_stacks, drowned_stacks, ink_vault |
| Quill Spitter (quill_spitter) | shooter | 2 / 2 / 2 | none |  | upper_stacks, drowned_stacks |
| Shelf Lurker (shelf_lurker) | ambusher | 2 / 4 / 3 | none |  | drowned_stacks, ink_vault |
| Ink Well (ink_well) | spawner | 3 / 1 / 1 | none |  | drowned_stacks |
| Bound Tome (bound_tome) | shielded | 4 / 2 / 3 | arcane |  | ink_vault |
| Archive Golem (archive_golem) | brute | 4 / 1 / 4 | none |  | ink_vault |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Maren (maren) | mentor and quest giver | Quillby Town | maren_talk |  |  |
| Tobb (tobb) | shopkeeper | Quillby Town | tobb_talk | lantern_oil 3, steel_quill 60 |  |
| Pell (pell) | lost scribe | Upper Stacks | pell_talk |  |  |
| Ivo (ivo) | lost scribe | Drowned Stacks | ivo_talk |  |  |
| Wren (wren) | lost scribe | Ink Vault | wren_talk |  |  |

## Assets

141 slots, 1 generated, 0 missing, 6 flagged (poor match 6, figure: not the species or sex the look tags say 2). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| player | Ada | chr_m_courier (Courier) | library |  | 1.7 | chr_goblin_bookkeeper 7.5 | poor match (library has chr_goblin_bookkeeper at 7.5) |
| enemy:ink_well | Ink Well | enm_shadow_spawner (Dark Portal) | library |  | 0 | enm_stone_statue 7.5 | poor match (library has enm_stone_statue at 7.5) |
| enemy:archive_golem | Archive Golem | enm_cave_troll (Cave Troll) | library |  | 1 | enm_rock_golem 10.9 | poor match (library has enm_rock_golem at 10.9) |
| boss:ink_warden | Ink Warden | bos_shadow_lord (Shadow Lord) | library |  | 1.5 | bos_ink_warden 7.7 | poor match (library has bos_ink_warden at 7.7) |
| npc:ivo | Ivo | npc_frog_sage (Frog Sage) | library |  | 1.7 | npc_wizard_elder 4.8 | poor match (library has npc_wizard_elder at 4.8); figure: not the species or sex the look tags say |
| npc:wren | Wren | npc_squirrel_courier (Squirrel Courier) | library |  | 1.4 | chr_fb_young_settler 4.7 | poor match (library has chr_fb_young_settler at 4.7); figure: not the species or sex the look tags say |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| enemy:inkling | Inkling | enm_m_shadow_imp (Shadow Imp) | library |  | 2.3 |
| enemy:quill_spitter | Quill Spitter | enm_dark_eye (Dark Eye) | library |  | 4.8 |
| enemy:shelf_lurker | Shelf Lurker | enm_shadow_imp (Shadow Imp) | library |  | 3.4 |
| enemy:bound_tome | Bound Tome | gen:enemy:bound_tome (giant leather book wrapped in iron chains, glowing purple pa) | generated |  |  |
| npc:maren | Maren | npc_blacksmith (Blacksmith) | library |  | 2.5 |
| npc:tobb | Tobb | npc_baker (Baker) | library |  | 5 |
| npc:pell | Pell | npc_librarian (Librarian) | library |  | 4.2 |
| item:brass_key | Brass Key | itm_gear_key (Gear Key) | library |  | 9.3 |
| item:vault_key | Vault Key | itm_boss_key (Boss Key) | library |  | 9.5 |
| item:copper_pennies | Copper Pennies | itm_copper_coin (Copper Coin) | library |  | 12.8 |
| item:lantern_oil | Lantern Oil | itm_oil_flask (Oil Flask) | library |  | 21 |
| item:steel_quill | Steel Quill | itm_feather_quill (Feather Quill) | library |  | 11.2 |
| item:book_shield | Book Shield | itm_journal (Journal) | library |  | 12.1 |
| item:cork_vest | Cork Vest | itm_padded_vest (Padded Vest) | library |  | 7.5 |
| item:silver_inkpot | Silver Inkpot | itm_feather_quill (Feather Quill) | library |  | 4.5 |
| item:inkpot_pennies | Pile of Pennies | itm_coin_pouch (Coin Pouch) | library |  | 10.4 |
| item:mending_page | Mending Page | itm_torn_page (Torn Page) | library |  | 7 |
| item:ink_heart | Ink Heart | itm_mana_crystal (Mana Crystal) | library |  | 2.4 |
| weapon:quill_sword | Quill Sword | wpn_steel_shortsword (Steel Shortsword) | library |  | 6.6 |
| weapon:steel_quill | Steel Quill | wpn_steel_shortsword (Steel Shortsword) | library |  | 3.5 |

### World slots (115 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_m_courier (Courier) | 0 |
| proj:quill_spitter | prj_ink_blob (Ink Blob) | 3 |
| proj:ink_warden | prj_ink_blob (Ink Blob) | 3 |
| portrait:maren | npc_blacksmith (Blacksmith) | 0 |
| portrait:tobb | npc_baker (Baker) | 0 |
| portrait:pell | npc_librarian (Librarian) | 0 |
| portrait:ivo | npc_frog_sage (Frog Sage) | 0 |
| portrait:wren | npc_squirrel_courier (Squirrel Courier) | 0 |
| object:archive_stairs_portal | obj_portal_wood (Wood Portal) | 0 |
| objtype:portal:village | obj_portal_wood (Wood Portal) | 0 |
| object:town_sign | prop_village_village_signpost (Village Signpost) | 2 |
| objtype:sign:village | obj_sign_wood (Wood Sign) | 2 |
| object:first_plate | obj_pressure_plate_wood (Wood Pressure Plate) | 0 |
| objtype:pressure_plate:library | obj_pressure_plate_wood (Wood Pressure Plate) | 0 |
| object:first_bookcase | obj_push_block_wood (Wood Push Block) | 0 |
| objtype:push_block:library | obj_push_block_wood (Wood Push Block) | 0 |
| object:first_sluice_door | obj_door_wood (Wood Door) | 0 |
| objtype:door:library | obj_door_wood (Wood Door) | 0 |
| object:upper_brass_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:library | obj_chest_wood (Wood Chest) | 0 |
| object:upper_locked_door | obj_door_wood (Wood Door) | 0 |
| object:crypt_torch | obj_torch_crypt (Bone Torch) | 0 |
| objtype:torch:crypt | obj_torch_crypt (Bone Torch) | 0 |
| object:crypt_brass_chest | obj_chest_crypt (Bone Chest) | 0 |
| objtype:chest:crypt | obj_chest_crypt (Bone Chest) | 0 |
| object:crypt_door | obj_door_crypt (Bone Door) | 0 |
| objtype:door:crypt | obj_door_crypt (Bone Door) | 0 |
| object:vault_portal_sign | obj_sign_crypt (Bone Sign) | 2 |
| objtype:sign:crystal_cave | obj_sign_crypt (Bone Sign) | 2 |
| object:vault_door | obj_door_crypt (Bone Door) | 0 |
| objtype:door:crystal_cave | obj_door_crypt (Bone Door) | 0 |
| object:vault_key_chest | obj_chest_crypt (Bone Chest) | 0 |
| objtype:chest:crystal_cave | obj_chest_crypt (Bone Chest) | 0 |
| backdrop:crypt:far | bg_crypt_far (Crypt Far Layer) | 0 |
| backdrop:crypt:mid | bg_crypt_mid (Crypt Mid Layer) | 0 |
| backdrop:crypt:near | bg_crypt_near (Crypt Near Layer) | 0 |
| backdrop:crystal_cave:far | bg_crystal_cave_far (Crystal Cave Far Layer) | 0 |
| backdrop:crystal_cave:mid | bg_crystal_cave_mid (Crystal Cave Mid Layer) | 0 |
| backdrop:crystal_cave:near | bg_crystal_cave_near (Crystal Cave Near Layer) | 0 |
| backdrop:library:far | bg_library_far (Library Far Layer) | 0 |
| backdrop:library:mid | bg_library_mid (Library Mid Layer) | 0 |
| backdrop:library:near | bg_library_near (Library Near Layer) | 0 |
| backdrop:village:far | bg_village_far (Village Far Layer) | 0 |
| backdrop:village:mid | bg_village_mid (Village Mid Layer) | 0 |
| backdrop:village:near | bg_village_near (Village Near Layer) | 0 |
| landmark:archive_stairs | prop_village_bakery (Bakery) | 11 |
| landmark:candle_crypt | prop_crypt_tomb_shrine (Tomb Shrine) | 11 |
| landmark:first_sluice | prop_library_archive_door (Archive Door) | 11 |
| landmark:golem_gate | prop_crystal_cave_crystal_arch (Crystal Arch) | 11 |
| landmark:ivos_raft | prop_crypt_skull_lantern (Skull Lantern) | 11 |
| landmark:lurker_maze | obj_laser_gate_crypt (Bone Laser Gate) | 11 |
| landmark:pells_alcove | prop_library_reading_nook (Reading Nook) | 11 |
| landmark:quillby_library | obj_door_wood (Wood Door) | 11 |
| landmark:reading_hall | prop_library_banker_lamp (Banker Lamp) | 11 |
| landmark:tobbs_shop | prop_village_market_stall (Market Stall) | 11 |
| landmark:wardens_vault | prop_crystal_cave_cyan_crystal_pillar (Cyan Crystal Pillar) | 11 |
| landmark:wrens_ledge | prop_crystal_cave_crystal_arch (Crystal Arch) | 11 |
| objtype:checkpoint:crypt | obj_checkpoint_crypt (Bone Checkpoint) | 0 |
| objtype:checkpoint:crystal_cave | obj_checkpoint_crypt (Bone Checkpoint) | 0 |
| objtype:checkpoint:library | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:village | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:door:village | obj_door_wood (Wood Door) | 0 |
| prop:crypt:bush | prop_crypt_bone_cluster (Bone Cluster) | 2 |
| prop:crypt:container | prop_crypt_bone_box (Bone Box) | 2 |
| prop:crypt:furniture | prop_crypt_offering_table (Offering Table) | 1 |
| prop:crypt:hanging | prop_crypt_hanging_censer (Hanging Censer) | 1 |
| prop:crypt:light | prop_crypt_ghost_lamp (Ghost Lamp) | 2 |
| prop:crypt:rock | prop_crypt_coffin (Coffin) | 2 |
| prop:crypt:sign | obj_sign_crypt (Bone Sign) | 2 |
| prop:crypt:small | prop_crypt_candle_stubs (Candle Stubs) | 2 |
| prop:crypt:structure | prop_crypt_crypt_gate (Crypt Gate) | 3 |
| prop:crypt:tall | prop_crypt_angel_statue (Angel Statue) | 2 |
| prop:crypt:wall | prop_crypt_crypt_plaque (Crypt Plaque) | 1 |
| prop:crystal_cave:bush | prop_crystal_cave_crystal_cluster (Crystal Cluster) | 2 |
| prop:crystal_cave:container | prop_crystal_cave_crystal_crate (Crystal Crate) | 2 |
| prop:crystal_cave:furniture | prop_crystal_cave_crystal_table (Crystal Table) | 1 |
| prop:crystal_cave:hanging | prop_crystal_cave_crystal_stalactites (Crystal Stalactites) | 1 |
| prop:crystal_cave:light | prop_crystal_cave_crystal_lamp (Crystal Lamp) | 2 |
| prop:crystal_cave:rock | prop_crystal_cave_crystal_boulder (Crystal Boulder) | 2 |
| prop:crystal_cave:sign | prop_crystal_cave_crystal_marker (Crystal Marker) | 2 |
| prop:crystal_cave:small | prop_crystal_cave_crystal_shards (Crystal Shards) | 2 |
| prop:crystal_cave:structure | prop_crystal_cave_crystal_arch (Crystal Arch) | 3 |
| prop:crystal_cave:tall | prop_crystal_cave_crystal_tree (Crystal Tree) | 2 |
| prop:crystal_cave:wall | prop_crystal_cave_crystal_vein (Crystal Vein) | 1 |
| prop:library:container | prop_library_book_crate (Book Crate) | 2 |
| prop:library:furniture | prop_library_lectern (Lectern) | 1 |
| prop:library:hanging | prop_library_green_lamp (Green Lamp) | 1 |
| prop:library:light | prop_library_banker_lamp (Banker Lamp) | 2 |
| prop:library:rock | prop_library_big_tome (Big Tome) | 2 |
| prop:library:sign | prop_library_section_sign (Section Sign) | 2 |
| prop:library:small | prop_library_loose_pages (Loose Pages) | 2 |
| prop:library:structure | prop_library_archive_door (Archive Door) | 3 |
| prop:library:tall | prop_library_tall_bookshelf (Tall Bookshelf) | 2 |
| prop:library:wall | prop_library_framed_map (Framed Map) | 1 |
| prop:village:bush | prop_village_cottage_hedge (Cottage Hedge) | 2 |
| prop:village:container | prop_village_apple_barrel (Apple Barrel) | 2 |
| prop:village:furniture | prop_village_market_bench (Market Bench) | 1 |
| prop:village:light | prop_village_candle_window_lamp (Candle Window Lamp) | 2 |
| prop:village:sign | prop_village_village_signpost (Village Signpost) | 2 |
| prop:village:small | prop_village_bucket (Bucket) | 2 |
| prop:village:structure | prop_village_village_tavern (Village Tavern) | 3 |
| prop:village:tall | prop_village_village_oak (Village Oak) | 2 |
| prop:village:water | prop_village_village_well (Village Well) | 1 |
| terrain:crypt:floor | tex_crypt_floor (Crypt Floor) | 0 |
| terrain:crypt:path | tex_crypt_path (Crypt Path) | 0 |
| terrain:crypt:wall | tex_crypt_wall (Crypt Wall) | 0 |
| terrain:crystal_cave:floor | tex_crystal_cave_floor (Crystal Cave Floor) | 0 |
| terrain:crystal_cave:path | tex_crystal_cave_path (Crystal Cave Path) | 0 |
| terrain:crystal_cave:wall | tex_crystal_cave_wall (Crystal Cave Wall) | 0 |
| terrain:library:floor | tex_library_floor (Library Floor) | 0 |
| terrain:library:path | tex_library_path (Library Path) | 0 |
| terrain:library:wall | tex_library_wall (Library Wall) | 0 |
| terrain:village:floor | tex_village_floor (Village Floor) | 0 |
| terrain:village:path | tex_village_path (Village Path) | 0 |
| terrain:village:wall | tex_village_wall (Village Wall) | 1 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Light your lantern, push bookcases onto plates, and beat the Ink Warden below Quillby.
Synopsis: You are Ada, a young librarian of Quillby with a brass lantern and a quill-sword. Rescue Pell, Ivo and Wren from the flooded Drowned Archive. Swing and roll through ink creatures, push bookcases onto floor plates to drain the sluices, then defeat the Ink Warden in its vault.
Goal: Defeat the Ink Warden in the Ink Vault and save the three lost scribes.

## Intro
- Rescue the three lost scribes and defeat the Ink Warden in the Ink Vault.
- Start in Quillby Town. Talk to Maren at the Quillby Library.
- The flooded archive is cold and dark, and the water keeps rising.

## Quests
* Rescue the Three Lost Scribes (main) (starts by itself): The scribes are trapped in the flooded archive, and the Ink Warden must be stopped.
    1. Talk to Maren in Quillby Town    [talk maren]
    2. Free Pell in the Upper Stacks    [talk pell]
    3. Find Ivo at Ivo's Raft in the Drowned Stacks    [talk ivo]
    4. Defeat the Archive Golem in the Ink Vault    [defeat archive_golem]
    5. Find Wren at Wren's Ledge in the Ink Vault    [talk wren]
    6. Defeat the Ink Warden in Warden's Vault    [defeat ink_warden]

## Regions
* Banner: Quillby Town: Talk to Maren, then shop at Tobb's.
    sign: Talk to Maren, then visit Tobb's Shop. The Archive Stairs lead down.
* Banner: Upper Stacks: Inklings and Quill Spitters guard the first Sluice.
* Banner: Drowned Stacks: Shelf Lurkers hide in the dark. Light the torches.
* Banner: Ink Vault: Beat the Archive Golem for the Vault Key.
    sign: Beat the Archive Golem for the Vault Key. The Warden's door needs it.

## Conversations
### Maren (mentor and quest giver, Quillby Town)
  entry [quest rescue_scribes done] -> m_done
  entry [flag met_maren is] -> m_repeat
  entry [default] -> m_first
  m_first: Maren: Ada, please talk to Pell at Pell's Alcove in the Upper Stacks. He is one of three lost scribes. Use the Archive Stairs in Quillby Town.
      {advance_quest rescue_scribes}
  m_two: Maren: Push bookcases onto floor plates to drain the water. Buy Lantern Oil from Tobb first. The Archive matters to me.
  m_repeat: Maren: Ada, talk to Pell at Pell's Alcove in the Upper Stacks. Take the Archive Stairs. Push the bookcase onto the plate to drain the First Sluice.
  m_done: Maren: You saved the Archive, Ada. Thank you. Quillby is warm again.
### Tobb (shopkeeper, Quillby Town) sells: Lantern Oil 3, Steel Quill 60
  entry [flag met_tobb is] -> t_repeat
  entry [default] -> t_first
  t_first: Tobb: Welcome, Miss Ada! I sell Lantern Oil, which heals you, and the Steel Quill, a stronger sword. Pay in Copper Pennies. Cheap as candle wax!
  t_repeat: Tobb: Lantern Oil heals you. The Steel Quill is a new, stronger weapon. Both cost Copper Pennies, Miss Ada. Then take the Archive Stairs to the Upper Stacks.
### Pell (lost scribe, Upper Stacks)
  entry [flag pell_met is] -> p_after
  entry [default] -> p_first
  p_first: Pell: Thank you, Miss Ada! Now talk to Ivo at Ivo's Raft in the Drowned Stacks. Take this Book Shield. It blocks Ink Shots and opens the way down.
      {advance_quest rescue_scribes}
  p_inkpot: Pell: I found a Silver Inkpot. Keep it to sell at Tobb's, or give it to Maren. What should I do with it?
      > "Keep it and sell it to Tobb for Pennies" {set_flag chose_keep_inkpot, give_item silver_inkpot}
      > "Return it to Maren for extra max health" {set_flag chose_return_inkpot, give_item silver_inkpot}
  p_keep: Pell: Thank you. Sell it to Tobb in Quillby Town for Pennies.
  p_return: Pell: Thank you. Bring it to Maren in Quillby Town.
  p_after: Pell: Talk to Ivo at Ivo's Raft in the Drowned Stacks. Use the Book Shield to block Ink Shots. Be careful, Miss Ada.
### Ivo (lost scribe, Drowned Stacks)
  entry [flag ivo_met is] -> i_after
  entry [default] -> i_first
  i_first: Ivo: Girl, defeat the Archive Golem in the Ink Vault. Take this Cork Vest so you can swim there. I was fine on my own.
      {advance_quest rescue_scribes}
  i_warn: Ivo: Listen, Shelf Lurkers hide in dark shelves. Your lantern shows their glowing eyes. Hit them when they lunge.
  i_after: Ivo: Girl, defeat the Archive Golem in the Ink Vault. Swim there with the Cork Vest. Listen, roll away from its slam.
### Wren (lost scribe, Ink Vault)
  entry [flag wren_met is] -> w_after
  entry [default] -> w_first
  w_first: Wren: Librarian! Defeat the Ink Warden in the Ink Vault. Break the Ink Pylons to stop its shield, then hit it.
      {advance_quest rescue_scribes}
  w_tip: Wren: Block its Ink Shots with your shield and roll away from its slam. You can do this!
  w_after: Wren: Defeat the Ink Warden in the Warden's Vault. Smash the Ink Pylons to drop its shield, Librarian.

## Items
- Brass Key (key): Opens locked doors in the Upper Stacks and Drowned Stacks. Found in chests.
- Vault Key (key): Opens the Ink Warden's door in the Ink Vault. Take it from the Archive Golem.
- Copper Pennies (currency): Spend them at Tobb's Shop in Quillby Town on Lantern Oil and the Steel Quill.
- Lantern Oil (heal): Restores your health. Buy it from Tobb in Quillby Town.
- Steel Quill (weapon): A stronger sword. Buy it from Tobb in Quillby Town for Copper Pennies.
- Book Shield (ability): Lets you block Ink Shots. Pell gives it to you after you free him in the Upper Stacks.
- Cork Vest (ability): Lets you swim through flooded channels. Ivo gives it to you at Ivo's Raft.
- Silver Inkpot (quest): Pell's heirloom. Keep it to sell for Pennies, or return it to Maren for extra max health.
- Pile of Pennies (currency): (no description)
- Mending Page (heal): (no description)
- Ink Heart (upgrade): (no description)

## Upgrades
- Ink Heart: Raises your maximum health.
- Sharp Nib: Your sword hits harder.
- Thick Cardigan: You take less damage.
- Lucky Bookmark: Enemies drop more Pennies and Pages.

## Bosses
* Ink Warden, Keeper of the Drowned Vault
    intro: I keep every book in this Vault. Roll away from my sweeping arm, then strike me from behind!
    phase 1 (sweep_melee, aimed_burst, summon): Watch my arm swing wide. Roll through it, or step back out of range!
    phase 2 (shield_phase, ring): My Ink Pylons guard me. Smash all of them to break my shield!
    phase 3 (slam, bomb_lob, dash_combo, enrage): No more games. Jump out of the way when I slam, and dodge my bombs!
    defeat: The Warden fades. The water drains and the Archive is free. Go home to Maren.

## Toasts, banners and hints from rules and quests
- [rule flag_set first_sluice_drained] toast: The First Sluice is drained. Go through the door to find Pell.
- [rule flag_set crypt_torch_lit] toast: The Candle Crypt torch is lit. A chest with a Brass Key appeared.
- [rule boss_phase ink_warden] banner: The Ink Warden is shielded. Break the Ink Pylons.
- [rule boss_phase ink_warden] banner: The Ink Warden is enraged. Keep rolling.
- [rescue_scribes stage 4] toast: You got the Vault Key. Find Wren at Wren's Ledge.

## Endings
Win: You defeated the Ink Warden in the Warden's Vault. Pell, Ivo and Wren are safe, and the Drowned Archive glows again.
Lose: The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open.

## What the comprehension tester saw
Title screen: "The Drowned Archive" - Light your lantern, push bookcases onto plates, and beat the Ink Warden below Quillby.

Goal shown on the title screen: Defeat the Ink Warden in the Ink Vault and save the three lost scribes.

Opening lines:
- Rescue the three lost scribes and defeat the Ink Warden in the Ink Vault.
- Start in Quillby Town. Talk to Maren at the Quillby Library.
- The flooded archive is cold and dark, and the water keeps rising.

Quest log: "Rescue the Three Lost Scribes"
- step 1: Talk to Maren in Quillby Town
- step 2: Free Pell in the Upper Stacks

Your first conversation (with Maren):
Maren: Ada, please talk to Pell at Pell's Alcove in the Upper Stacks. He is one of three lost scribes. Use the Archive Stairs in Quillby Town.
Maren: Push bookcases onto floor plates to drain the water. Buy Lantern Oil from Tobb first. The Archive matters to me.

```

