# Inspect: Pearls in the Snow

|  |  |
|---|---|
| kind | top-view regional (top_town, top_dungeon, top_overworld) |
| view / render / camera | top / 2d / (default) |
| genre (sheet) | story_adventure |
| open family / size | - |
| seed (play page) | 110167165 |
| difficulty / minutes | standard / 14 |
| mature / themes | false / - |
| game / job | 4gixj8nngmt8qhwy / 6dgdwnx5jn7si66z |
| cost | $1.04 |
| shipped balance | {"night_porter.damage":1.25} |
| tagline | Question six hotel guests, show them clues that break their lies, and accuse the pearl thief. |
| goal | Decide what to do. |

Prompt: A detective mystery with no fighting at all. I am an inspector snowed in at a seaside hotel where the owner's pearl necklace has vanished. Walk the hotel from above, question six guests, search their rooms for clues, catch people in lies by showing them what I found, and at the end accuse one of them in the dining room. The ending depends on whether I accuse the right guest.

What the build changed:

- Cut to make the game playable: The Storm Lantern grants light to search the dark Cold Cellar.
- A quest was cut to make the game playable: "Catch Captain Holt's Lie".

## At a glance

- Verify now, static: NOT ok; 2 errors, 23 warnings, 0 code fixes it would apply.
- Verify now, full: NOT ok; 2 errors, 23 warnings; 2/2 playtests won; balance found {"night_porter.damage":1.25} (shipped {"night_porter.damage":1.25}).
- Plain-text issues: 5 (text.cut_off, text.sign_repeats_banner, text.double_toast).
- World check: ok.
- Assets: 134 slots, 1 generated, 0 missing, 5 flagged (poor match 3, figure: not the species or sex the look tags say 2).

## Verify, static only

289 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | choice.decides_nothing |  | quests[0].stages[7].objective | Quest "Find the Ledger Page at the Room of Mr." ends on choice "accused" (dialogue mr_bram_talk, node pick), but every option ("Accuse Mr. Finch (the pearls go back to Mrs. Hale)", "Accuse Lady Vane (the thief may escape)", "Accuse Mr. Bram (the thief may escape)") sets "accused" and leads to the s… | Make the choice decide: give each wrong option in dialogue mr_bram_talk node pick a { do: "lose", text: "<what went wrong, then what to try>" } action and remove its set_flag "accused", so only the right option finishes the stage; or make a rule or condition read the outcome flag. |
| error | checklist.fail |  | brief.checklist[5] | Brief requirement "The Storm Lantern grants light to search the dark Cold Cellar." is not met: light is never available (has: dash, sprint). | Change the game so that has_ability light holds, or revise the requirement. |
| warn | region.layout_beats |  | regions[1].beats | guest_wing is a top_dungeon region but none of its beats suit that layout. | Add one of: combat_room, key_door, puzzle, maze, treasure, boss, miniboss. |
| warn | region.layout_beats |  | regions[3].beats | cold_cellar is a top_dungeon region but none of its beats suit that layout. | Add one of: combat_room, key_door, puzzle, maze, treasure, boss, miniboss. |
| warn | flag.unused |  | quests[0].stages[2].then[0] | Flag "vane_caught" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[0].stages[4].then[0] | Flag "fake_shown" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[6].nodes[2].choices[0].do[0] | Flag "chose_finch" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[6].nodes[2].choices[1].do[0] | Flag "chose_wrong_guest" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | choice.label_spoils |  | dialogues[6].nodes[2].choices[0] | Option "Accuse Mr. Finch (the pearls go back to Mrs. Hale)" of dialogue mr_bram_talk states its consequence in brackets, which gives the answer away. | Name only the action ("Accuse Mr. Finch"). |
| warn | choice.label_spoils |  | dialogues[6].nodes[2].choices[1] | Option "Accuse Lady Vane (the thief may escape)" of dialogue mr_bram_talk states its consequence in brackets, which gives the answer away. | Name only the action ("Accuse Lady Vane"). |
| warn | choice.label_spoils |  | dialogues[6].nodes[2].choices[2] | Option "Accuse Mr. Bram (the thief may escape)" of dialogue mr_bram_talk states its consequence in brackets, which gives the answer away. | Name only the action ("Accuse Mr. Bram"). |
| warn | quest.action_spent |  | dialogues[0].nodes[0].do[1] | advance_quest find_the_pearls in the greeting of mrs_hale: talking to mrs_hale already passes this stage; the engine ignores the action there, and on any other stage it would only skip one that passes by its own objective. | Remove the action; the talk stage completes when the conversation opens. |
| warn | object.chest_empty |  | objects[12].item | Chest frozen_pearls has a flag (pearls_found) and no item: opening it gives nothing. | Give the chest the item it holds; a flag alone belongs on a switch, plate or torch. |
| warn | object.story_door_ungated |  | rules[0].do[0] | door vane_room_door is opened by the story here but has no gate, so the player can open it by hand before that. | Give the door a flag gate that the same actions set. |
| warn | object.story_door_ungated |  | rules[1].do[0] | door finch_room_door is opened by the story here but has no gate, so the player can open it by hand before that. | Give the door a flag gate that the same actions set. |
| warn | item.unobtainable |  | items[0] | Nothing gives the player storm_lantern: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[8] | Nothing gives the player pearl_necklace: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.key_unused |  | items[5] | Key cellar_key opens nothing: no gate names it. | Gate a connection or door with { kind: "key", ref: "cellar_key" }, or change its kind. |
| warn | progress.teach_order |  | regions[2].beats[7] | The teach beat for light in frozen_garden can be reached before the player has light. | Put the light source (treasure beat or grant) before this teach beat in frozen_garden. |
| warn | progress.teach_order |  | regions[3].beats[1] | The teach beat for light in cold_cellar can be reached before the player has light. | Put the light source (treasure beat or grant) before this teach beat in cold_cellar. |
| warn | text.cut_off |  | quests[0].title | Quest title "Find the Ledger Page at the Room of Mr." ends mid-phrase. | Finish the sentence, or end it before the last phrase. |
| warn | text.cut_off |  | lose.text | The lose text "The thief slipped away with the real pearls. Before you accuse, show the Fake Pearl and Ledger Page to the guest they point to." ends mid-phrase. | Finish the sentence, or end it before the last phrase. |
| warn | text.sign_repeats_banner |  | objects[0].text | The sign "The safe is empty. Talk to Mrs. Hale, then question the guests." repeats the banner of Grand Lobby. | Say something the banner does not: a direction, a warning or what is nearby. |
| warn | text.double_toast |  | rules[0].do[1].text | "Lady Vane's lie is broken. Her room is open." shows in the same moment as the stage's own "Lady Vane lied. Her door is open.". | Keep one toast for the event: drop this one or the stage's. |
| warn | text.double_toast |  | rules[1].do[1].text | "The necklace was glass. Mr. Finch's room is open." shows in the same moment as the stage's own "Mr. Finch's door is open.". | Keep one toast for the event: drop this one or the stage's. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

2254 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 110167165 | mid | won | 81.9 | 0 | find_the_pearls |  |
| 110167165 | mid | won | 81.9 | 0 | find_the_pearls |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | choice.decides_nothing |  | quests[0].stages[7].objective | Quest "Find the Ledger Page at the Room of Mr." ends on choice "accused" (dialogue mr_bram_talk, node pick), but every option ("Accuse Mr. Finch (the pearls go back to Mrs. Hale)", "Accuse Lady Vane (the thief may escape)", "Accuse Mr. Bram (the thief may escape)") sets "accused" and leads to the s… | Make the choice decide: give each wrong option in dialogue mr_bram_talk node pick a { do: "lose", text: "<what went wrong, then what to try>" } action and remove its set_flag "accused", so only the right option finishes the stage; or make a rule or condition read the outcome flag. |
| error | checklist.fail |  | brief.checklist[5] | Brief requirement "The Storm Lantern grants light to search the dark Cold Cellar." is not met: light is never available (has: dash, sprint). | Change the game so that has_ability light holds, or revise the requirement. |
| warn | region.layout_beats |  | regions[1].beats | guest_wing is a top_dungeon region but none of its beats suit that layout. | Add one of: combat_room, key_door, puzzle, maze, treasure, boss, miniboss. |
| warn | region.layout_beats |  | regions[3].beats | cold_cellar is a top_dungeon region but none of its beats suit that layout. | Add one of: combat_room, key_door, puzzle, maze, treasure, boss, miniboss. |
| warn | flag.unused |  | quests[0].stages[2].then[0] | Flag "vane_caught" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | quests[0].stages[4].then[0] | Flag "fake_shown" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[6].nodes[2].choices[0].do[0] | Flag "chose_finch" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | flag.unused |  | dialogues[6].nodes[2].choices[1].do[0] | Flag "chose_wrong_guest" is set but nothing reads it, so it has no effect. | Use it in a dialogue start or choice condition, a gate or a rule, or remove the set_flag. |
| warn | choice.label_spoils |  | dialogues[6].nodes[2].choices[0] | Option "Accuse Mr. Finch (the pearls go back to Mrs. Hale)" of dialogue mr_bram_talk states its consequence in brackets, which gives the answer away. | Name only the action ("Accuse Mr. Finch"). |
| warn | choice.label_spoils |  | dialogues[6].nodes[2].choices[1] | Option "Accuse Lady Vane (the thief may escape)" of dialogue mr_bram_talk states its consequence in brackets, which gives the answer away. | Name only the action ("Accuse Lady Vane"). |
| warn | choice.label_spoils |  | dialogues[6].nodes[2].choices[2] | Option "Accuse Mr. Bram (the thief may escape)" of dialogue mr_bram_talk states its consequence in brackets, which gives the answer away. | Name only the action ("Accuse Mr. Bram"). |
| warn | quest.action_spent |  | dialogues[0].nodes[0].do[1] | advance_quest find_the_pearls in the greeting of mrs_hale: talking to mrs_hale already passes this stage; the engine ignores the action there, and on any other stage it would only skip one that passes by its own objective. | Remove the action; the talk stage completes when the conversation opens. |
| warn | object.chest_empty |  | objects[12].item | Chest frozen_pearls has a flag (pearls_found) and no item: opening it gives nothing. | Give the chest the item it holds; a flag alone belongs on a switch, plate or torch. |
| warn | object.story_door_ungated |  | rules[0].do[0] | door vane_room_door is opened by the story here but has no gate, so the player can open it by hand before that. | Give the door a flag gate that the same actions set. |
| warn | object.story_door_ungated |  | rules[1].do[0] | door finch_room_door is opened by the story here but has no gate, so the player can open it by hand before that. | Give the door a flag gate that the same actions set. |
| warn | item.unobtainable |  | items[0] | Nothing gives the player storm_lantern: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.unobtainable |  | items[8] | Nothing gives the player pearl_necklace: no treasure beat, chest, drop, shop, start item or give_item names it. | Name it in a treasure or secret beat ref, a drop, a shop or a give_item action, or delete it. |
| warn | item.key_unused |  | items[5] | Key cellar_key opens nothing: no gate names it. | Gate a connection or door with { kind: "key", ref: "cellar_key" }, or change its kind. |
| warn | progress.teach_order |  | regions[2].beats[7] | The teach beat for light in frozen_garden can be reached before the player has light. | Put the light source (treasure beat or grant) before this teach beat in frozen_garden. |
| warn | progress.teach_order |  | regions[3].beats[1] | The teach beat for light in cold_cellar can be reached before the player has light. | Put the light source (treasure beat or grant) before this teach beat in cold_cellar. |
| warn | text.cut_off |  | quests[0].title | Quest title "Find the Ledger Page at the Room of Mr." ends mid-phrase. | Finish the sentence, or end it before the last phrase. |
| warn | text.cut_off |  | lose.text | The lose text "The thief slipped away with the real pearls. Before you accuse, show the Fake Pearl and Ledger Page to the guest they point to." ends mid-phrase. | Finish the sentence, or end it before the last phrase. |
| warn | text.sign_repeats_banner |  | objects[0].text | The sign "The safe is empty. Talk to Mrs. Hale, then question the guests." repeats the banner of Grand Lobby. | Say something the banner does not: a direction, a warning or what is nearby. |
| warn | text.double_toast |  | rules[0].do[1].text | "Lady Vane's lie is broken. Her room is open." shows in the same moment as the stage's own "Lady Vane lied. Her door is open.". | Keep one toast for the event: drop this one or the stage's. |
| warn | text.double_toast |  | rules[1].do[1].text | "The necklace was glass. Mr. Finch's room is open." shows in the same moment as the stage's own "Mr. Finch's door is open.". | Keep one toast for the event: drop this one or the stage's. |
| info | playtest.region_trivial |  | regions[1] | guest_wing cost the mid-skill bot almost nothing (0% health in 32s). | Raise guest_wing's difficulty or add a gauntlet or ambush beat if it should threaten the player. |
| info | balance.applied |  |  | Auto-balance multipliers: night_porter.damage x1.25. |  |

## Plain-text issues

| code | path | message | hint |
|---|---|---|---|
| text.cut_off | quests[0].title | Quest title "Find the Ledger Page at the Room of Mr." ends mid-phrase. | Finish the sentence, or end it before the last phrase. |
| text.cut_off | lose.text | The lose text "The thief slipped away with the real pearls. Before you accuse, show the Fake Pearl and Ledger Page to the guest they point to." ends mid-phrase. | Finish the sentence, or end it before the last phrase. |
| text.sign_repeats_banner | objects[0].text | The sign "The safe is empty. Talk to Mrs. Hale, then question the guests." repeats the banner of Grand Lobby. | Say something the banner does not: a direction, a warning or what is nearby. |
| text.double_toast | rules[0].do[1].text | "Lady Vane's lie is broken. Her room is open." shows in the same moment as the stage's own "Lady Vane lied. Her door is open.". | Keep one toast for the event: drop this one or the stage's. |
| text.double_toast | rules[1].do[1].text | "The necklace was glass. Mr. Finch's room is open." shows in the same moment as the stage's own "Mr. Finch's door is open.". | Keep one toast for the event: drop this one or the stage's. |

## World

buildWorld(spec, 110167165): 5 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| grand_lobby | grand_lobby | top | 56x43 | 0 | npc 2, object 4 |
| guest_wing | guest_wing | top | 91x57 | 7 | npc 2, object 8, pickup 1 |
| frozen_garden | frozen_garden | top | 84x64 | 0 | npc 2, object 4, enemy 3, pickup 1 |
| cold_cellar | cold_cellar | top | 91x57 | 7 | object 4, pickup 1 |
| dining_room | dining_room | top | 56x43 | 0 | npc 1, object 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Grand Lobby (grand_lobby) START | top_town / castle | 1 | guest_wing |  |  | empty_safe, front_desk, lobby_fireplace | intro > npc > landmark > npc > landmark > rest > exit |
| Guest Wing (guest_wing) | top_dungeon / library | 3 | grand_lobby, frozen_garden | night_porter 3 |  | room_of_lady_vane, room_of_mr_finch, linen_closet | intro > npc > landmark > rest > npc > secret > landmark > exit |
| Frozen Garden (frozen_garden) | top_overworld / snow | 4 | guest_wing, cold_cellar | storm_gull 3, bell_hound 2 |  | boathouse, frozen_fountain, gardener_shed | intro > npc > landmark > npc > secret > rest > treasure > teach > exit |
| Cold Cellar (cold_cellar) | top_dungeon / dungeon | 6 | dining_room, frozen_garden | cellar_mice 3, steam_valve 2 |  | ice_room, cake_shelf | intro > teach > hazards > landmark > secret > rest > landmark > exit |
| Dining Room (dining_room) | top_town / castle | 5 | cold_cellar |  |  | long_table, grandfather_clock | intro > npc > landmark > rest > landmark > exit |

## Quests

### Find the Ledger Page at the Room of Mr. (find_the_pearls)

main quest, starts by itself. Mrs. Hale's necklace is gone and the snow keeps everyone inside.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk mrs_hale | Talk to Mrs. Hale in the Grand Lobby | Talk to Mrs. Hale in the Grand Lobby. | Mrs. Hale (grand_lobby 29,35) |  |  |
| 2 | collect torn_glove | Find the Torn Glove in the Guest Wing | Pick up the Torn Glove in Guest Wing. Take the north exit from the Grand Lobby. | the way to Guest Wing (grand_lobby 31,1) |  |  |
| 3 | deliver torn_glove -> lady_vane | Show the Torn Glove to Lady Vane | Bring the Torn Glove to Lady Vane at the Lobby Fireplace in the Grand Lobby. | Lady Vane (grand_lobby 40,22) |  |  |
| 4 | collect fake_pearl | Find the Fake Pearl in Lady Vane's room | Open Vane's Jewel Box in Guest Wing to get the Fake Pearl. Take the north exit from the Grand Lobby. | the way to Guest Wing (grand_lobby 31,1) |  |  |
| 5 | deliver fake_pearl -> mrs_hale | Show the Fake Pearl to Mrs. Hale | Bring the Fake Pearl to Mrs. Hale in the Grand Lobby. | Mrs. Hale (grand_lobby 29,35) |  |  |
| 6 | collect ledger_page | Find the Ledger Page in Mr. Finch's room | Open Finch's Case in Guest Wing to get the Ledger Page. Take the north exit from the Grand Lobby. | the way to Guest Wing (grand_lobby 31,1) |  |  |
| 7 | reach ice_room | Reach the Ice Room in the Cold Cellar | Reach the Ice Room in the northwest of the Cold Cellar. Take the north exit from the Grand Lobby. | the way to the Cold Cellar (grand_lobby 31,1) |  |  |
| 8 | choice accused | Decide what to do | Decide what to do. |  |  |  |

## Bosses

_(none)_

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Night Porter (night_porter) | guard | 3 / 2 / 1 | none |  | guest_wing |
| Bell Hound (bell_hound) | chaser | 2 / 3 / 1 | none |  | frozen_garden |
| Storm Gull (storm_gull) | flyer | 1 / 3 / 1 | none |  | frozen_garden |
| Steam Valve (steam_valve) | turret | 3 / 1 / 2 | fire |  | cold_cellar |
| Cellar Mice (cellar_mice) | swarm | 1 / 3 / 1 | none |  | cold_cellar |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Mrs. Hale (mrs_hale) | quest giver | Grand Lobby | mrs_hale_talk |  |  |
| Lady Vane (lady_vane) | suspect | Grand Lobby | lady_vane_talk |  |  |
| Captain Holt (captain_holt) | suspect | Frozen Garden | captain_holt_talk |  |  |
| Dr. Pell (dr_pell) | suspect and helper | Guest Wing | dr_pell_talk |  |  |
| Mr. Finch (mr_finch) | culprit | Guest Wing | mr_finch_talk |  |  |
| Mrs. Oduya (mrs_oduya) | suspect | Frozen Garden | mrs_oduya_talk |  |  |
| Mr. Bram (mr_bram) | suspect | Dining Room | mr_bram_talk |  |  |

## Assets

134 slots, 1 generated, 0 missing, 5 flagged (poor match 3, figure: not the species or sex the look tags say 2). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| player | Inspector Wren | chr_sky_pilot (Sky Pilot) | library |  | 1.9 | chr_line_cook 2.7 | poor match (library has chr_line_cook at 2.7) |
| enemy:night_porter | Night Porter | enm_m_security_guard (Security Guard) | library |  | 0.7 | enm_lamp_spitter 20.6 | poor match (library has enm_lamp_spitter at 20.6) |
| npc:dr_pell | Dr. Pell | npc_librarian (Librarian) | library |  | 3.8 | chr_owl_scholar 7.9 | figure: not the species or sex the look tags say |
| npc:mr_finch | Mr. Finch | chr_m_office_worker (Office Worker) | library |  | 1.9 | npc_badger_postmistress 5.1 | poor match (library has npc_badger_postmistress at 5.1) |
| npc:mrs_oduya | Mrs. Oduya | npc_fisherman (Fisherman) | library |  | 2.6 | npc_raincoat_boy 10.2 | figure: not the species or sex the look tags say |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| enemy:bell_hound | Bell Hound | gen:enemy:bell_hound (shaggy white hound, small brass bell on red collar, snow on ) | generated |  |  |
| enemy:storm_gull | Storm Gull | enm_seagull (Seagull) | library |  | 2.9 |
| enemy:steam_valve | Steam Valve | enm_armored_jailer (Armored Jailer) | library |  | 4.6 |
| enemy:cellar_mice | Cellar Mice | enm_dungeon_rat (Plague Rat) | library |  | 5.1 |
| npc:mrs_hale | Mrs. Hale | npc_princess (Princess) | library |  | 3.8 |
| npc:lady_vane | Lady Vane | npc_queen (Queen) | library | -60 | 7.7 |
| npc:captain_holt | Captain Holt | chr_m_captain (Harbour Captain) | library |  | 8.4 |
| npc:mr_bram | Mr. Bram | npc_baker (Baker) | library |  | 2.5 |
| item:storm_lantern | Storm Lantern | itm_lantern_relic (Lantern Relic) | library |  | 7.8 |
| item:wet_ticket | Wet Ticket | itm_parking_ticket (Parking Ticket) | library |  | 6.2 |
| item:torn_glove | Torn Glove | itm_climbing_gloves (Climbing Gloves) | library |  | 5.8 |
| item:fake_pearl | Fake Pearl | itm_pearl (Pearl) | library |  | 7 |
| item:ledger_page | Ledger Page | itm_folded_note (Folded Note) | library |  | 6.6 |
| item:cellar_key | Cellar Key | itm_iron_key (Iron Key) | library |  | 9.1 |
| item:snow_globe | Snow Globe | itm_spirit_orb (Spirit Orb) | library | 180 | 2.2 |
| item:hot_cocoa | Hot Cocoa | itm_stew (Stew) | library |  | 6 |
| item:pearl_necklace | Pearl Necklace | itm_pearl (Pearl) | library |  | 8.1 |

### World slots (112 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_sky_pilot (Sky Pilot) | 0 |
| proj:steam_valve | prj_fireball (Fireball) | 3 |
| portrait:mrs_hale | npc_princess (Princess) | 0 |
| portrait:lady_vane | npc_queen (Queen) | 0 |
| portrait:captain_holt | chr_m_captain (Harbour Captain) | 0 |
| portrait:dr_pell | npc_librarian (Librarian) | 0 |
| portrait:mr_finch | chr_m_office_worker (Office Worker) | 0 |
| portrait:mrs_oduya | npc_fisherman (Fisherman) | 0 |
| portrait:mr_bram | npc_baker (Baker) | 0 |
| object:empty_safe_obj | obj_sign_wood (Wood Sign) | 2 |
| objtype:sign:castle | obj_sign_wood (Wood Sign) | 2 |
| object:lobby_fireplace_torch | obj_torch_wood (Wood Torch) | 0 |
| objtype:torch:castle | obj_torch_wood (Wood Torch) | 0 |
| object:lobby_checkpoint | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:castle | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| object:vane_room_door | obj_door_wood (Wood Door) | 0 |
| objtype:door:library | obj_door_wood (Wood Door) | 0 |
| object:torn_glove_pickup | obj_pickup_wood (Wood Pickup) | 0 |
| objtype:pickup:library | obj_pickup_wood (Wood Pickup) | 0 |
| object:finch_room_door | obj_door_wood (Wood Door) | 0 |
| object:fake_pearl_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:library | obj_chest_wood (Wood Chest) | 0 |
| object:ledger_chest | obj_chest_wood (Wood Chest) | 0 |
| object:boathouse_ticket | obj_pickup_wood (Wood Pickup) | 0 |
| objtype:pickup:snow | obj_pickup_wood (Wood Pickup) | 0 |
| object:cellar_key_pickup | obj_pickup_wood (Wood Pickup) | 0 |
| object:cellar_door | obj_door_wood (Wood Door) | 0 |
| object:cocoa_pickup | obj_pickup_wood (Wood Pickup) | 0 |
| object:frozen_pearls | obj_chest_crypt (Bone Chest) | 0 |
| objtype:chest:dungeon | obj_chest_crypt (Bone Chest) | 0 |
| object:dining_portal | obj_portal_crypt (Bone Portal) | 0 |
| objtype:portal:dungeon | obj_portal_crypt (Bone Portal) | 0 |
| backdrop:castle:far | bg_castle_far (Castle Far Layer) | 0 |
| backdrop:castle:mid | bg_castle_mid (Castle Mid Layer) | 0 |
| backdrop:castle:near | bg_castle_near (Castle Near Layer) | 0 |
| backdrop:dungeon:far | bg_dungeon_far (Dungeon Far Layer) | 0 |
| backdrop:dungeon:mid | bg_dungeon_mid (Dungeon Mid Layer) | 0 |
| backdrop:dungeon:near | bg_dungeon_near (Dungeon Near Layer) | 0 |
| backdrop:library:far | bg_library_far (Library Far Layer) | 0 |
| backdrop:library:mid | bg_library_mid (Library Mid Layer) | 0 |
| backdrop:library:near | bg_library_near (Library Near Layer) | 0 |
| backdrop:snow:far | bg_snow_far (Snow Far Layer) | 0 |
| backdrop:snow:mid | bg_snow_mid (Snow Mid Layer) | 0 |
| backdrop:snow:near | bg_snow_near (Snow Near Layer) | 0 |
| landmark:boathouse | prop_snow_watchtower (Watchtower) | 11 |
| landmark:cake_shelf | obj_pressure_plate_crypt (Bone Pressure Plate) | 11 |
| landmark:empty_safe | prop_castle_battlement_wall (Battlement Wall) | 11 |
| landmark:front_desk | prop_castle_battlement_wall (Battlement Wall) | 11 |
| landmark:frozen_fountain | prop_snow_frozen_shrine (Frozen Shrine) | 11 |
| landmark:gardener_shed | prop_snow_snow_lantern (Snow Lantern) | 11 |
| landmark:grandfather_clock | obj_checkpoint_wood (Wood Checkpoint) | 11 |
| landmark:ice_room | prop_dungeon_dungeon_crate (Dungeon Crate) | 11 |
| landmark:linen_closet | prop_library_spiral_stair (Spiral Stair) | 11 |
| landmark:lobby_fireplace | prop_castle_battlement_wall (Battlement Wall) | 11 |
| landmark:long_table | prop_castle_banquet_table (Banquet Table) | 11 |
| landmark:room_of_lady_vane | prop_library_archive_door (Archive Door) | 11 |
| landmark:room_of_mr_finch | prop_library_archive_door (Archive Door) | 11 |
| objtype:checkpoint:dungeon | obj_checkpoint_crypt (Bone Checkpoint) | 0 |
| objtype:checkpoint:library | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:snow | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:chest:snow | obj_chest_wood (Wood Chest) | 0 |
| objtype:door:castle | obj_door_wood (Wood Door) | 0 |
| objtype:door:snow | obj_door_wood (Wood Door) | 0 |
| objtype:flame_jet:dungeon | obj_flame_jet_crypt (Bone Flame Jet) | 0 |
| prop:castle:bush | prop_castle_potted_fern (Potted Fern) | 2 |
| prop:castle:container | prop_castle_royal_chest (Royal Chest) | 2 |
| prop:castle:furniture | prop_castle_banquet_table (Banquet Table) | 1 |
| prop:castle:hanging | prop_castle_iron_chandelier (Iron Chandelier) | 1 |
| prop:castle:light | prop_castle_candelabra (Candelabra) | 2 |
| prop:castle:rock | prop_castle_cannon (Cannon) | 2 |
| prop:castle:sign | prop_castle_heraldic_sign (Heraldic Sign) | 2 |
| prop:castle:small | prop_castle_dropped_helmet (Dropped Helmet) | 2 |
| prop:castle:structure | prop_castle_castle_gate (Castle Gate) | 3 |
| prop:castle:wall | prop_castle_shield_crest (Shield Crest) | 1 |
| prop:castle:water | prop_castle_courtyard_fountain (Courtyard Fountain) | 1 |
| prop:dungeon:container | prop_dungeon_dungeon_barrel (Dungeon Barrel) | 2 |
| prop:dungeon:furniture | prop_dungeon_jailer_table (Jailer Table) | 1 |
| prop:dungeon:hanging | prop_dungeon_hanging_chains (Hanging Chains) | 1 |
| prop:dungeon:light | prop_dungeon_candle_stub (Candle Stub) | 2 |
| prop:dungeon:rock | prop_dungeon_brick_rubble (Brick Rubble) | 2 |
| prop:dungeon:sign | obj_sign_crypt (Bone Sign) | 2 |
| prop:dungeon:small | prop_dungeon_bones (Bones) | 2 |
| prop:dungeon:tall | prop_dungeon_dungeon_pillar (Dungeon Pillar) | 2 |
| prop:dungeon:wall | prop_dungeon_wall_shackles (Wall Shackles) | 1 |
| prop:library:container | prop_library_book_crate (Book Crate) | 2 |
| prop:library:furniture | prop_library_lectern (Lectern) | 1 |
| prop:library:hanging | prop_library_green_lamp (Green Lamp) | 1 |
| prop:library:light | prop_library_banker_lamp (Banker Lamp) | 2 |
| prop:library:rock | prop_library_big_tome (Big Tome) | 2 |
| prop:library:sign | prop_library_section_sign (Section Sign) | 2 |
| prop:library:small | prop_library_loose_pages (Loose Pages) | 2 |
| prop:library:tall | prop_library_tall_bookshelf (Tall Bookshelf) | 2 |
| prop:library:wall | prop_library_framed_map (Framed Map) | 1 |
| prop:snow:bush | prop_snow_holly_bush (Holly Bush) | 2 |
| prop:snow:container | prop_snow_firewood_pile (Firewood Pile) | 2 |
| prop:snow:light | prop_snow_snow_lantern (Snow Lantern) | 2 |
| prop:snow:rock | prop_snow_snow_boulder (Snow Boulder) | 2 |
| prop:snow:sign | obj_sign_wood (Wood Sign) | 2 |
| prop:snow:small | prop_snow_snow_tufts (Snow Tufts) | 2 |
| prop:snow:tall | prop_snow_frosted_birch (Frosted Birch) | 2 |
| terrain:castle:floor | tex_castle_floor (Castle Floor) | 0 |
| terrain:castle:path | tex_castle_path (Castle Path) | 0 |
| terrain:castle:wall | tex_castle_wall (Castle Wall) | 1 |
| terrain:dungeon:floor | tex_dungeon_floor (Dungeon Floor) | 0 |
| terrain:dungeon:path | tex_dungeon_path (Dungeon Path) | 0 |
| terrain:dungeon:wall | tex_dungeon_wall (Dungeon Wall) | 0 |
| terrain:library:floor | tex_library_floor (Library Floor) | 0 |
| terrain:library:path | tex_library_path (Library Path) | 0 |
| terrain:library:wall | tex_library_wall (Library Wall) | 0 |
| terrain:snow:floor | tex_snow_floor (Snow Floor) | 0 |
| terrain:snow:path | tex_snow_path (Snow Path) | 0 |
| terrain:snow:wall | tex_snow_wall (Snow Wall) | 0 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Question six hotel guests, show them clues that break their lies, and accuse the pearl thief.
Synopsis: Search rooms, find clues, and show each clue to the guest it contradicts to break their lie and open their locked door. Reach the Cold Cellar, then accuse the thief in the Dining Room.
Goal: Decide what to do.

## Intro
- Recover it before the guests leave.
- Start in the Grand Lobby. Talk to Mrs. Hale at the Front Desk.
- The snow has trapped everyone here, and one guest is lying.

## Quests
* Find the Ledger Page at the Room of Mr. (main) (starts by itself): Mrs. Hale's necklace is gone and the snow keeps everyone inside.
    1. Talk to Mrs. Hale in the Grand Lobby    [talk mrs_hale]
    2. Find the Torn Glove in the Guest Wing    [collect torn_glove]
    3. Show the Torn Glove to Lady Vane    [deliver torn_glove -> lady_vane]
    4. Find the Fake Pearl in Lady Vane's room    [collect fake_pearl]
    5. Show the Fake Pearl to Mrs. Hale    [deliver fake_pearl -> mrs_hale]
    6. Find the Ledger Page in Mr. Finch's room    [collect ledger_page]
    7. Reach the Ice Room in the Cold Cellar    [reach ice_room]
    8. Decide what to do    [choice accused]

## Regions
* Banner: Grand Lobby: Mrs. Hale and Lady Vane wait here. The safe is empty.
    sign: The safe is empty. Talk to Mrs. Hale, then question the guests.
* Banner: Guest Wing: Search the rooms. The Night Porter patrols the hall.
* Banner: Frozen Garden: Watch for the Bell Hound and Storm Gulls in the snow.
* Banner: Cold Cellar: Steam Valves and Cellar Mice guard the Ice Room.
* Banner: Dining Room: Gather all six guests, then accuse the thief.

## Conversations
### Mrs. Hale (quest giver, Grand Lobby)
  entry [quest find_the_pearls done] -> after
  entry [flag met_hale is] -> repeat
  entry [default] -> first
  first: Mrs. Hale: Find the Torn Glove at the Linen Closet. Inspector, find the Torn Glove in the Guest Wing. It will help you catch a lie.
      {advance_quest find_the_pearls}
  second: Mrs. Hale: Sorry to ask. Please hurry, the guests leave when the snow clears.
  repeat: Mrs. Hale: Inspector, find the Torn Glove in the Guest Wing. Then show it to Lady Vane here in the Grand Lobby.
  after: Mrs. Hale: Thank you, Inspector. The Dining Room is where you name the thief. Check the Cold Cellar first.
### Lady Vane (suspect, Grand Lobby)
  entry [flag met_vane is] -> after
  entry [default] -> first
  first: Lady Vane: Head on to the Guest Wing next, darling inspector.
  after: Lady Vane: Darling inspector, the Guest Wing is next. Slip past the Night Porter when his back is turned. I never touched that safe.
### Captain Holt (suspect, Frozen Garden)
  entry [flag met_holt is] -> after
  entry [default] -> first
  first: Captain Holt: Grunt. Head on to the Cold Cellar next, Wren. I stayed in all night.
  after: Captain Holt: Show me the Wet Ticket if you think I lied.
### Dr. Pell (suspect and helper, Guest Wing)
  entry [flag met_pell is] -> after
  entry [default] -> first
  first: Dr. Pell: Head on to the Frozen Garden next, my friend. The Bell Hound chases you there, so dash away when it jingles.
  after: Dr. Pell: The Frozen Garden is next, my friend. In this wing the Night Porter walks his hall, so wait for his lamp to turn.
### Mr. Finch (culprit, Guest Wing)
  entry [flag met_finch is] -> after
  entry [default] -> first
  first: Mr. Finch: Head on to the Frozen Garden next, dear Inspector. The Bell Hound runs fast there, so keep dashing. I am happy to help.
  after: Mr. Finch: The Frozen Garden is next, dear Inspector. Look hard there. I am sure the answer is outside.
### Mrs. Oduya (suspect, Frozen Garden)
  entry [flag met_oduya is] -> after
  entry [default] -> first
  first: Mrs. Oduya: Head on to the Cold Cellar next, dear. I saw a lantern in its window, quick as a sparrow.
  after: Mrs. Oduya: The Cold Cellar needs the Cellar Key, dear.
### Mr. Bram (suspect, Dining Room)
  entry [flag pearls_found is] -> accuse
  entry [default] -> first
  first: Mr. Bram: You have come a long way, chief. The Dining Room is the last stop. Find the pearls in the Cold Cellar, then come back and name the thief.
  accuse: Mr. Bram: Chief, you have the pearls. Stand at the Accuse Altar by the Long Table and pick the thief. Choose with care.
  pick: Inspector Wren: Who is the thief?
      > "Accuse Mr. Finch (the pearls go back to Mrs. Hale)" {set_flag chose_finch, set_flag accused}
      > "Accuse Lady Vane (the thief may escape)" {set_flag chose_wrong_guest, set_flag accused}
      > "Accuse Mr. Bram (the thief may escape)" {set_flag chose_wrong_guest, set_flag accused}
  right: Narrator: Mr. Finch bows his head. The real pearls go back to Mrs. Hale. Case closed.
  wrong: Narrator: The guest is innocent. Mr. Finch slips out into the snow with a smile. The case is lost.

## Items
- Storm Lantern (ability): Gives you light to search the dark Cold Cellar. Light lets you see hidden corners. Found in the Frozen Garden.
- Wet Ticket (quest): Shows that Captain Holt went out to the Boathouse. Show it to Captain Holt in the Frozen Garden.
- Torn Glove (quest): Breaks Lady Vane's story about the safe. Bring it to Lady Vane at the Lobby Fireplace.
- Fake Pearl (quest): Proves the necklace in the safe is glass. Bring it to Mrs. Hale at the Front Desk.
- Ledger Page (quest): Shows Mr. Finch bought glass beads last week. Show it to Mr. Finch in the Guest Wing.
- Cellar Key (key): Opens the door to the Cold Cellar from the Frozen Garden. Found outside by the Boathouse.
- Snow Globe (collectible): Hidden stash prize. Find all 5 Snow Globes for a bonus line at the end.
- Hot Cocoa (heal): Restores one heart after you get caught snooping. Found in the Guest Wing.
- Pearl Necklace (quest): The stolen necklace. Find the real pearls frozen in the Ice Room of the Cold Cellar.

## Bosses

## Toasts, banners and hints from rules and quests
- [rule quest_stage find_the_pearls] toast: Lady Vane's lie is broken. Her room is open.
- [rule quest_stage find_the_pearls] toast: The necklace was glass. Mr. Finch's room is open.
- [rule enter_region cold_cellar] hint: It is dark.
- [rule quest_done find_the_pearls] banner: Mr. Finch is caught. The pearls are home.
- [rule quest_done find_the_pearls] win: You named Mr. Case closed.
- [find_the_pearls stage 3] toast: Lady Vane lied. Her door is open.
- [find_the_pearls stage 5] toast: Mr. Finch's door is open.

## Endings
Win: You accused Mr. Mrs. Hale can finally sleep, and the hotel is safe.
Lose: The thief slipped away with the real pearls. Before you accuse, show the Fake Pearl and Ledger Page to the guest they point to.

## What the comprehension tester saw
Title screen: "Pearls in the Snow" - Question six hotel guests, show them clues that break their lies, and accuse the pearl thief.

Goal shown on the title screen: Decide what to do.

Opening lines:
- Recover it before the guests leave.
- Start in the Grand Lobby. Talk to Mrs. Hale at the Front Desk.
- The snow has trapped everyone here, and one guest is lying.

Quest log: "Find the Ledger Page at the Room of Mr."
- step 1: Talk to Mrs. Hale in the Grand Lobby
- step 2: Find the Torn Glove in the Guest Wing

Your first conversation (with Mrs. Hale):
Mrs. Hale: Find the Torn Glove at the Linen Closet. Inspector, find the Torn Glove in the Guest Wing. It will help you catch a lie.
Mrs. Hale: Sorry to ask. Please hurry, the guests leave when the snow clears.

```

