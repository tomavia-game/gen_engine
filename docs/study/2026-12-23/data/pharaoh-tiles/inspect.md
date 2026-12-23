# Inspect: The Scribe and the Sun

|  |  |
|---|---|
| kind | top-view regional (top_overworld, top_dungeon, top_chambers) |
| view / render / camera | top / 2d / (default) |
| genre (sheet) | stealth_puzzle |
| open family / size | - |
| seed (play page) | 637136993 |
| difficulty / minutes | relaxed / 12 |
| mature / themes | false / - |
| game / job | 3vtkf3v6r7q2ia2n / 74pq66mwgcmstp5e |
| cost | $1.07 |
| shipped balance | {"jackal_statue.damage":0.35} |
| tagline | Read ancient signs, push blocks and light torches to find 7 Golden Scarabs. |
| goal | Gather 7 Golden Scarabs, open the Hall of the Sun and use the Golden Sun Disc. |

Prompt: A puzzle game for children about ancient Egypt, with no fighting. I am a young scribe exploring a pyramid with my cat. Push stone blocks onto plates, light torches in the right order, match hieroglyphs to their meaning, and collect seven golden scarabs. Each room teaches me one true fact about Egypt. The last room opens the hall of the sun.

What the build changed:

- A quest was cut to make the game playable: "Bring Blue Paint to Tia".
- 5 locked ways were opened to make the game playable: "Dark Tombs", "Hall of the Sun", "Great Pyramid Door", "Glyph Door" and "Sun Gate" no longer need a key, a skill or a task first.
- "Sand Gate" was made simpler to make the game playable: it lost its puzzle and its maze.
- "Hall of Writing" was made simpler to make the game playable: it lost its 2 puzzles and its maze.
- "Dark Tombs" was made simpler to make the game playable: it lost a treasure, its 2 puzzles and its maze.
- "Hall of the Sun" was made simpler to make the game playable: it lost its 2 puzzles and its choice.
- You asked for no fighting: the Sand Beetle and two other creatures that could hurt you were taken out.
- Guards can still hurt you if they catch you: sneaking past them is the game.
- "Jackal Statue" hits softer than written (much less damage each hit): the playtest found it too hard for the difficulty you chose.
- The game is shorter than asked: about 5 minutes for a first play, against the 12 minutes you chose.

## At a glance

- Verify now, static: ok; 0 errors, 13 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 17 warnings; 3/3 playtests won; balance found {"jackal_statue.damage":0.35} (shipped {"jackal_statue.damage":0.35}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 105 slots, 3 generated, 0 missing, 1 flagged (poor match 1).

## Verify, static only

184 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | region.layout_beats |  | regions[3].beats | hall_of_the_sun is a top_chambers region but none of its beats suit that layout. | Add one of: combat_room, choice, treasure, ambush, waves, miniboss. |
| warn | enemy.unused |  | enemies[0] | Enemy sand_beetle never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[2] | Enemy dart_mask never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[3] | Enemy watching_eye never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | dialogue.start_shadowed |  | dialogues[2].starts[1] | Start 0 of tia_talk has no conditions, so the starts after it are never used. | Move the unconditional start to the end of starts. |
| warn | object.story_door_ungated |  | rules[0].do[0] | door glyph_door is opened by the story here but has no gate, so the player can open it by hand before that. | Give the door a flag gate that the same actions set. |
| warn | rule.never_fires |  | rules[3] | Rule paint_gift_choice never fires in any order of play: rule paint_gift_choice must fire (on flag_set chose_help_tia) ← flag chose_help_tia is set at dialogues[2].nodes[1].choices[0].do[0] ← node tia_choice of dialogue tia_talk is never reached (its start or choice conditions never hold). | Check its trigger (flag_set chose_help_tia) and conditions. |
| warn | item.key_unused |  | items[4] | Key jackal_key opens nothing: no gate names it. | Gate a connection or door with { kind: "key", ref: "jackal_key" }, or change its kind. |
| warn | progress.teach_order |  | regions[2].beats[2] | The teach beat for light in dark_tombs can be reached before the player has light. | Put the light source (treasure beat or grant) before this teach beat in dark_tombs. |
| warn | text.promise_unkept |  | regions[0].intro | "Watch for Sand Beetles." names Sand Beetle, but no Sand Beetle appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | regions[2].intro | "Watching Eyes guard the halls." names Watching Eye, but no Watching Eye appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | lose.text | "A Jackal Statue or Watching Eye caught you and sent you back." names Watching Eye, but no Watching Eye appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | lose.text | "Sneak around the statues and step out of the Watching Eye beam before you run past." names Watching Eye, but no Watching Eye appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

4416 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 637136993 | mid | won | 160.8 | 1 | find_scarabs |  |
| 637136993 | mid | won | 160.8 | 1 | find_scarabs |  |
| 637136993 | low | won | 284.3 | 1 | find_scarabs |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | region.layout_beats |  | regions[3].beats | hall_of_the_sun is a top_chambers region but none of its beats suit that layout. | Add one of: combat_room, choice, treasure, ambush, waves, miniboss. |
| warn | enemy.unused |  | enemies[0] | Enemy sand_beetle never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[2] | Enemy dart_mask never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | enemy.unused |  | enemies[3] | Enemy watching_eye never appears: no region mix, minion slot or spawn names it. | Add it to a region's enemies or delete it. |
| warn | dialogue.start_shadowed |  | dialogues[2].starts[1] | Start 0 of tia_talk has no conditions, so the starts after it are never used. | Move the unconditional start to the end of starts. |
| warn | object.story_door_ungated |  | rules[0].do[0] | door glyph_door is opened by the story here but has no gate, so the player can open it by hand before that. | Give the door a flag gate that the same actions set. |
| warn | rule.never_fires |  | rules[3] | Rule paint_gift_choice never fires in any order of play: rule paint_gift_choice must fire (on flag_set chose_help_tia) ← flag chose_help_tia is set at dialogues[2].nodes[1].choices[0].do[0] ← node tia_choice of dialogue tia_talk is never reached (its start or choice conditions never hold). | Check its trigger (flag_set chose_help_tia) and conditions. |
| warn | item.key_unused |  | items[4] | Key jackal_key opens nothing: no gate names it. | Gate a connection or door with { kind: "key", ref: "jackal_key" }, or change its kind. |
| warn | progress.teach_order |  | regions[2].beats[2] | The teach beat for light in dark_tombs can be reached before the player has light. | Put the light source (treasure beat or grant) before this teach beat in dark_tombs. |
| warn | text.promise_unkept |  | regions[0].intro | "Watch for Sand Beetles." names Sand Beetle, but no Sand Beetle appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | regions[2].intro | "Watching Eyes guard the halls." names Watching Eye, but no Watching Eye appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | lose.text | "A Jackal Statue or Watching Eye caught you and sent you back." names Watching Eye, but no Watching Eye appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | lose.text | "Sneak around the statues and step out of the Watching Eye beam before you run past." names Watching Eye, but no Watching Eye appears anywhere in the game. | Drop the sentence, or make the game do what it says. |
| warn | text.promise_unkept |  | regions[1].intro | "Jackal Statues guard it." names Jackal Statue, but no Jackal Statue appears in Hall of Writing. | Check it: the line may mean something else. If it is false: drop the sentence, or make the game do what it says. |
| warn | playtest.region_hard |  | regions[2] | dark_tombs cost the mid-skill bot 1 deaths and 114% of its health in 72s. | Lower dark_tombs's difficulty or thin its enemy mix; auto-balance scales the enemy damage there. |
| warn | playtest.opening_hard |  | regions[2] | In its first 146s the low-skill bot fell 1 time in dark_tombs (seed 637136993): a first-time player meets a fight there they cannot yet take. | Lower dark_tombs's difficulty or thin its enemy mix, keep its shooters within reach of the starting weapon, or move it later on the path. |
| warn | human.region_hard |  | regions[2] | dark_tombs cost the newcomer profile 1 fall in one playthrough (the limit for a relaxed game is 0.5); its enemies' damage is now jackal_statue x0.35 (not played again with it). That eases falls to enemies only: a fall from a jump is not told apart in the run and is not addressed by it. | Lower dark_tombs's difficulty or thin its enemy mix. |
| info | playtest.region_trivial |  | regions[1] | hall_of_writing cost the mid-skill bot almost nothing (0% health in 50s). | Raise hall_of_writing's difficulty or add a gauntlet or ambush beat if it should threaten the player. |
| info | balance.applied |  |  | Auto-balance multipliers: jackal_statue.damage x0.5. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 637136993): 4 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| sand_gate | sand_gate | top | 84x64 | 0 | npc 2, object 4, pickup 1 |
| hall_of_writing | hall_of_writing | top | 91x57 | 8 | object 12, npc 1 |
| dark_tombs | dark_tombs | top | 91x57 | 9 | object 7, enemy 3 |
| hall_of_the_sun | hall_of_the_sun | top | 50x48 | 3 | object 3, npc 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Sand Gate (sand_gate) START | top_overworld / desert | 1 | hall_of_writing |  |  | senus_tent, great_pyramid_door | intro > npc > npc > treasure > secret > rest > landmark > exit |
| Hall of Writing (hall_of_writing) | top_dungeon / temple | 2 | sand_gate, dark_tombs | jackal_statue 2 |  | glyph_wall, tias_painting | intro > landmark > treasure > npc > hazards > treasure > rest > treasure > exit |
| Dark Tombs (dark_tombs) | top_dungeon / crypt | 4 | hall_of_writing, hall_of_the_sun | jackal_statue 1.5 |  | lamp_shrine, tomb_of_the_cat_queen | intro > landmark > teach > treasure > hazards > rest > treasure > landmark > treasure > exit |
| Hall of the Sun (hall_of_the_sun) | top_chambers / temple | 5 | dark_tombs | jackal_statue 2 |  | sun_gate, golden_sun_disc | intro > landmark > npc > rest > landmark > exit |

## Quests

### Open the Hall of the Sun (find_scarabs)

main quest, starts by itself. Master Senu needs 6 Golden Scarabs to open the Hall of the Sun.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk master_senu | Talk to Master Senu at Senu's Tent | Talk to Master Senu at Senu's Tent at the Sand Gate. | Master Senu (sand_gate 48,43) |  |  |
| 2 | reach hall_of_writing | Reach the Hall of Writing | Reach Hall of Writing. Take the north exit from the Sand Gate. | the way to the Hall of Writing (sand_gate 58,6) |  |  |
| 3 | collect jackal_key | Open the Jackal Door in the Hall of Writing | Open the Jackal Chest in the Hall of Writing to get the Jackal Key. Take the north exit from the Sand Gate. | the way to the Hall of Writing (sand_gate 58,6) |  |  |
| 4 | collect oil_lamp | Find the Oil Lamp in the Dark Tombs | Open the Lamp Shrine Chest in the Dark Tombs to get the Oil Lamp. Take the north exit from the Sand Gate. | the way to the Dark Tombs (sand_gate 58,6) |  |  |
| 5 | collect golden_scarab x6 | Collect 7 Golden Scarabs | Collect 6 Golden Scarabs (0 of 6). 3 are at the Sand Gate. | a Golden Scarab (sand_gate 54,43) |  |  |
| 6 | activate sun_disc | Light the Golden Sun Disc in the Hall of the Sun | Use the Golden Sun Disc in the Hall of the Sun. Take the north exit from the Sand Gate. | the way to the Hall of the Sun (sand_gate 58,6) |  |  |

## Bosses

_(none)_

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Sand Beetle (sand_beetle) | walker | 1 / 1 / 1 | none |  |  |
| Jackal Statue (jackal_statue) | guard | 3 / 2 / 1 | none |  | hall_of_writing, dark_tombs, hall_of_the_sun |
| Dart Mask (dart_mask) | turret | 2 / 1 / 1 | none |  |  |
| Watching Eye (watching_eye) | sniper | 2 / 1 / 2 | none |  |  |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Miu (miu) | companion and hint giver | Sand Gate | miu_talk |  |  |
| Master Senu (master_senu) | mentor | Sand Gate | senu_talk |  |  |
| Tia (tia) | quest giver | Hall of Writing | tia_talk |  |  |
| The Sun Keeper (the_sun_keeper) | mystery | Hall of the Sun | keeper_talk |  |  |

## Assets

105 slots, 3 generated, 0 missing, 1 flagged (poor match 1). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| player | Meri | chr_archive_librarian (Archive Librarian) | library | -10 | 1 | chr_young_mage 4 | poor match (library has chr_young_mage at 4) |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| enemy:sand_beetle | Sand Beetle | enm_scarab_swarm (Scarab) | library |  | 10.1 |
| enemy:jackal_statue | Jackal Statue | enm_jackal_warrior (Jackal Warrior) | library |  | 8.3 |
| enemy:dart_mask | Dart Mask | gen:enemy:dart_mask (carved sandstone wall face, wide painted eyes, open mouth, g) | generated |  |  |
| enemy:watching_eye | Watching Eye | gen:enemy:watching_eye (large painted eye on a stone slab, blue and black outline, g) | generated |  |  |
| npc:miu | Miu | npc_cat_shopkeeper (Cat Shopkeeper) | library |  | 4.4 |
| npc:master_senu | Master Senu | npc_village_elder (Village Elder) | library |  | 2.8 |
| npc:tia | Tia | chr_samurai_girl (Samurai Girl) | library |  | 7.7 |
| npc:the_sun_keeper | The Sun Keeper | npc_priestess (Priestess) | library |  | 5.7 |
| item:golden_scarab | Golden Scarab | itm_gem_fragment (Gem Fragment) | library |  | 4.5 |
| item:oil_lamp | Oil Lamp | itm_lantern_oil (Lantern Oil) | library |  | 8.2 |
| item:cat_bell | Cat Bell | itm_hand_bell (Hand Bell) | library |  | 7.5 |
| item:blue_paint | Blue Paint | itm_fire_pot (Fire Pot) | library |  | 10.9 |
| item:jackal_key | Jackal Key | itm_leaf_key (Leaf Key) | library |  | 5.5 |
| item:date_snack | Date Snack | gen:item:date_snack (Date Snack three brown dates on a small linen cloth) | generated |  |  |

### World slots (90 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_archive_librarian (Archive Librarian) | 0 |
| proj:dart_mask | prj_rock (Rock) | 3 |
| proj:watching_eye | prj_rock (Rock) | 3 |
| portrait:miu | npc_cat_shopkeeper (Cat Shopkeeper) | 0 |
| portrait:master_senu | npc_village_elder (Village Elder) | 0 |
| portrait:tia | chr_samurai_girl (Samurai Girl) | 0 |
| portrait:the_sun_keeper | npc_priestess (Priestess) | 0 |
| object:pyramid_door | obj_door_wood (Wood Door) | 0 |
| objtype:door:desert | obj_door_wood (Wood Door) | 0 |
| object:sand_scarab_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:desert | obj_chest_wood (Wood Chest) | 0 |
| object:glyph_sign | prop_temple_stone_tablet (Stone Tablet) | 2 |
| objtype:sign:temple | obj_sign_wood (Wood Sign) | 2 |
| object:glyph_switch_water | obj_switch_wood (Wood Switch) | 0 |
| objtype:switch:temple | obj_switch_wood (Wood Switch) | 0 |
| object:glyph_switch_bird | obj_switch_wood (Wood Switch) | 0 |
| object:glyph_door | obj_door_wood (Wood Door) | 0 |
| objtype:door:temple | obj_door_wood (Wood Door) | 0 |
| object:blue_paint_pickup | obj_pickup_wood (Wood Pickup) | 0 |
| objtype:pickup:temple | obj_pickup_wood (Wood Pickup) | 0 |
| object:jackal_key_chest | obj_chest_wood (Wood Chest) | 0 |
| objtype:chest:temple | obj_chest_wood (Wood Chest) | 0 |
| object:jackal_door | obj_door_wood (Wood Door) | 0 |
| object:lamp_chest | obj_chest_crypt (Bone Chest) | 0 |
| objtype:chest:crypt | obj_chest_crypt (Bone Chest) | 0 |
| object:tomb_torch | obj_torch_crypt (Bone Torch) | 0 |
| objtype:torch:crypt | obj_torch_crypt (Bone Torch) | 0 |
| object:sun_gate_door | obj_door_wood (Wood Door) | 0 |
| object:sun_disc | obj_altar_wood (Wood Altar) | 0 |
| objtype:altar:temple | obj_altar_wood (Wood Altar) | 0 |
| backdrop:crypt:far | bg_crypt_far (Crypt Far Layer) | 0 |
| backdrop:crypt:mid | bg_crypt_mid (Crypt Mid Layer) | 0 |
| backdrop:crypt:near | bg_crypt_near (Crypt Near Layer) | 0 |
| backdrop:desert:far | bg_desert_far (Desert Far Layer) | 0 |
| backdrop:desert:mid | bg_desert_mid (Desert Mid Layer) | 0 |
| backdrop:desert:near | bg_desert_near (Desert Near Layer) | 0 |
| backdrop:temple:far | bg_temple_far (Temple Far Layer) | 0 |
| backdrop:temple:mid | bg_temple_mid (Temple Mid Layer) | 0 |
| backdrop:temple:near | bg_temple_near (Temple Near Layer) | 0 |
| landmark:glyph_wall | prop_temple_sun_tapestry (Sun Tapestry) | 1 |
| landmark:golden_sun_disc | prop_temple_altar_shrine (Altar Shrine) | 11 |
| landmark:great_pyramid_door | prop_poi_livery_stable (Livery Stable) | 11 |
| landmark:lamp_shrine | prop_crypt_tomb_shrine (Tomb Shrine) | 0 |
| landmark:senus_tent | prop_desert_desert_tent (Desert Tent) | 0 |
| landmark:sun_gate | prop_temple_temple_gate (Temple Gate) | 0 |
| landmark:tias_painting | prop_temple_altar_shrine (Altar Shrine) | 11 |
| landmark:tomb_of_the_cat_queen | prop_crypt_tomb_shrine (Tomb Shrine) | 11 |
| objtype:checkpoint:crypt | obj_checkpoint_crypt (Bone Checkpoint) | 0 |
| objtype:checkpoint:desert | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:checkpoint:temple | obj_checkpoint_wood (Wood Checkpoint) | 0 |
| objtype:flame_jet:crypt | obj_flame_jet_crypt (Bone Flame Jet) | 0 |
| objtype:flame_jet:temple | obj_flame_jet_wood (Wood Flame Jet) | 0 |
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
| prop:desert:bush | prop_desert_agave (Agave) | 2 |
| prop:desert:container | prop_desert_clay_urn (Clay Urn) | 2 |
| prop:desert:light | prop_desert_brass_lamp (Brass Lamp) | 2 |
| prop:desert:rock | prop_desert_ox_skull_rock (Ox Skull Rock) | 2 |
| prop:desert:sign | prop_desert_desert_signpost (Desert Signpost) | 1 |
| prop:desert:small | prop_desert_desert_flowers (Desert Flowers) | 2 |
| prop:desert:tall | prop_desert_date_palm (Date Palm) | 3 |
| prop:desert:water | prop_desert_oasis_palm_sprout (Oasis Palm Sprout) | 2 |
| prop:temple:container | prop_temple_fruit_offering (Fruit Offering) | 2 |
| prop:temple:furniture | prop_temple_prayer_cushions (Prayer Cushions) | 1 |
| prop:temple:hanging | prop_temple_temple_bells (Temple Bells) | 1 |
| prop:temple:light | prop_temple_candle_stand (Candle Stand) | 2 |
| prop:temple:rock | prop_temple_fallen_bell (Fallen Bell) | 2 |
| prop:temple:sign | prop_temple_prayer_plaque (Prayer Plaque) | 1 |
| prop:temple:small | prop_temple_incense_sticks (Incense Sticks) | 2 |
| prop:temple:structure | prop_temple_temple_gate (Temple Gate) | 3 |
| prop:temple:tall | prop_temple_carved_pillar (Carved Pillar) | 2 |
| prop:temple:wall | prop_temple_carved_mural (Carved Mural) | 1 |
| prop:temple:water | prop_temple_lotus_pond (Lotus Pond) | 1 |
| terrain:crypt:floor | tex_crypt_floor (Crypt Floor) | 0 |
| terrain:crypt:path | tex_crypt_path (Crypt Path) | 0 |
| terrain:crypt:wall | tex_crypt_wall (Crypt Wall) | 0 |
| terrain:desert:floor | tex_desert_floor (Desert Floor) | 0 |
| terrain:desert:path | tex_desert_path (Desert Path) | 0 |
| terrain:desert:wall | tex_desert_wall (Desert Wall) | 3 |
| terrain:temple:floor | tex_temple_floor (Temple Floor) | 0 |
| terrain:temple:path | tex_temple_path (Temple Path) | 0 |
| terrain:temple:wall | tex_temple_wall (Temple Wall) | 0 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Read ancient signs, push blocks and light torches to find 7 Golden Scarabs.
Synopsis: You are Meri, a young scribe who can read the old signs, and your grey cat Miu is never far behind. Find 7 Golden Scarabs inside the Great Pyramid, read the glyphs to pick the right switches, and push blocks onto plates to open each door. Reach the Hall of the Sun and use the Golden Sun Disc to fill the pyramid with light.
Goal: Gather 7 Golden Scarabs, open the Hall of the Sun and use the Golden Sun Disc.

## Intro
- Gather 6 Golden Scarabs and use the Golden Sun Disc in the Hall of the Sun.
- Start in Sand Gate. Talk to Master Senu at Senu's Tent.
- The Great Pyramid is dark and its doors are locked, so the old signs must be read.

## Quests
* Open the Hall of the Sun (main) (starts by itself): Master Senu needs 6 Golden Scarabs to open the Hall of the Sun.
    1. Talk to Master Senu at Senu's Tent    [talk master_senu]
    2. Reach the Hall of Writing    [reach hall_of_writing]
    3. Open the Jackal Door in the Hall of Writing    [collect jackal_key]
    4. Find the Oil Lamp in the Dark Tombs    [collect oil_lamp]
    5. Collect 7 Golden Scarabs    [collect golden_scarab x6]
    6. Light the Golden Sun Disc in the Hall of the Sun    [activate sun_disc]

## Regions
* Banner: Sand Gate: talk to Master Senu at Senu's Tent. Watch for Sand Beetles.
* Banner: Hall of Writing: find the Jackal Key. Jackal Statues guard it.
    sign: The sign says: This glyph means water. Pull the switch with the wavy lines.
* Banner: Dark Tombs: find the Oil Lamp to see. Watching Eyes guard the halls.
* Banner: Hall of the Sun: use the Golden Sun Disc. The Sun Keeper is here.

## Conversations
### Miu (companion and hint giver, Sand Gate)
  entry [quest find_scarabs active & flag met_miu is] -> miu_after
  entry [default] -> miu_first
  miu_first: Miu: Head on to the Hall of Writing next. Jackal Statues wake when you step near and push you back. Sneak around their zone, Scribe. Mrrow!
  miu_after: Miu: Go to the Hall of Writing through the Great Pyramid Door. Stay out of the Jackal Statues' zone, Scribe. Mrrow!
### Master Senu (mentor, Sand Gate)
  entry [flag met_senu is] -> senu_repeat
  entry [default] -> senu_first
  senu_first: Master Senu: My young scribe, find 6 Golden Scarabs inside the pyramid. They open the Hall of the Sun. Reach the Hall of Writing first. My old knees stay here.
  senu_two: Meri: I will find them all, Master Senu.
  senu_repeat: Master Senu: Reach the Hall of Writing through the Great Pyramid Door. Then find 6 Golden Scarabs, my young scribe.
### Tia (quest giver, Hall of Writing)
  entry [default] -> tia_done
  entry [flag met_tia is] -> tia_repeat
  entry [default] -> tia_first
  tia_first: Tia: Head on to the Dark Tombs next. You need the Jackal Key to get through. Also, can you bring me Blue Paint for my painting?
  tia_choice: Tia: The Blue Paint is somewhere in this hall. I will give you the Cat Bell. Will you help?
      > "Help Tia find the Blue Paint" {set_flag chose_help_tia}
      > "Skip the Blue Paint for now"
  tia_yes: Tia: Thank you, Meri! Bring the Blue Paint to me at Tia's Painting. Watch out for the Jackal Statues.
  tia_no: Tia: Okay, Meri. Come back if you find the Blue Paint. I will be at Tia's Painting.
  tia_repeat: Tia: Find the Blue Paint in this hall and bring it to me, Meri. Then the Jackal Key opens the way to the Dark Tombs.
  tia_done: Tia: Thank you, Meri! Next, head to the Dark Tombs with the Jackal Key. Use the Cat Bell to fetch pickups.
### The Sun Keeper (mystery, Hall of the Sun)
  entry [flag met_keeper is] -> keeper_repeat
  entry [default] -> keeper_first
  keeper_first: The Sun Keeper: You have come a long way, young reader. The Hall of the Sun is the last stop. Light the Golden Sun Disc to finish. No Jackal Statues guard this hall.
  keeper_repeat: The Sun Keeper: Light the Golden Sun Disc, young reader. Light the torches from sunrise to sunset order.

## Items
- Golden Scarab (collectible): Collect all 7 to open the Hall of the Sun. Each solved room gives you one.
- Oil Lamp (ability): Lights the Dark Tombs so you can see. Light the torches in order to open their doors.
- Cat Bell (ability): Lets Miu fetch pickups for you. Bring Blue Paint to Tia to earn it.
- Blue Paint (quest): Bring to Tia in the Hall of Writing to finish her wall painting.
- Jackal Key (key): Opens the Jackal Door into the Dark Tombs. Find it in the Hall of Writing.
- Date Snack (heal): Restores your health. Eat it when you are hurt.

## Upgrades
- Swift Sandals: You move faster.
- Quick Feet: Your dash is ready sooner.
- Cat Nose: Pickups come to you from farther away.

## Bosses

## Toasts, banners and hints from rules and quests
- [rule flag_set water_glyph_right] toast: Right glyph! The Glyph Door is open. Water means the river.
- [rule flag_set bird_glyph_wrong] toast: Try again. Read the Glyph Sign for the right picture.
- [rule flag_set tomb_torch_lit] toast: The Torch is lit. A Golden Scarab appears in your bag.
- [rule flag_set chose_help_tia] toast: Tia gave you the Cat Bell. Miu now fetches pickups for you.
- [rule flag_set sun_disc_lit] banner: The Golden Sun Disc is lit. Sunlight fills the pyramid.

## Endings
Win: You collected 7 Golden Scarabs and used the Golden Sun Disc. Sunlight fills the Great Pyramid, and Master Senu can finally rest.
Lose: A Jackal Statue or Watching Eye caught you and sent you back. Sneak around the statues and step out of the Watching Eye beam before you run past.

## What the comprehension tester saw
Title screen: "The Scribe and the Sun" - Read ancient signs, push blocks and light torches to find 7 Golden Scarabs.

Goal shown on the title screen: Gather 7 Golden Scarabs, open the Hall of the Sun and use the Golden Sun Disc.

Opening lines:
- Gather 6 Golden Scarabs and use the Golden Sun Disc in the Hall of the Sun.
- Start in Sand Gate. Talk to Master Senu at Senu's Tent.
- The Great Pyramid is dark and its doors are locked, so the old signs must be read.

Quest log: "Open the Hall of the Sun"
- step 1: Talk to Master Senu at Senu's Tent
- step 2: Reach the Hall of Writing

Your first conversation (with Master Senu):
Master Senu: My young scribe, find 6 Golden Scarabs inside the pyramid. They open the Hall of the Sun. Reach the Hall of Writing first. My old knees stay here.
You: I will find them all, Master Senu.

```

