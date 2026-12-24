# Inspect: Heart Guard

|  |  |
|---|---|
| kind | top-view regional (top_arena) |
| view / render / camera | top / 2d / (default) |
| genre (sheet) | - |
| open family / size | - |
| seed (play page) | 1234 |
| difficulty / minutes | standard / 8 |
| mature / themes | false / - |
| game / job | - / - |
| cost | - |
| shipped balance | {} |
| tagline | Dodge germ hordes in a beating heart while your antibodies fire on their own. |
| goal | Defeat the Fever Virus in Fever Core. |

## At a glance

- Verify now, static: NOT ok; 1 errors, 0 warnings, 0 code fixes it would apply.
- Verify now, full: NOT ok; 1 errors, 0 warnings; 2/2 playtests won; balance found {} (shipped {}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 65 slots, 0 generated, 0 missing, 5 flagged (figure: not the species or sex the look tags say 1, poor match 2, kind 2).

## Verify, static only

310 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | checklist.fail |  | brief.checklist[2] | Brief requirement "Germs pour in as waves that grow bigger, and you must survive 10 of them." is not met: 1 region with waves (need 10). | Change the game so that has_waves (n 10) holds, or revise the requirement. |
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

20372 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 1234 | mid | won | 345 | 0 | guard_the_heart |  |
| 1234 | mid | won | 315.7 | 0 | guard_the_heart |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| error | checklist.fail |  | brief.checklist[2] | Brief requirement "Germs pour in as waves that grow bigger, and you must survive 10 of them." is not met: 1 region with waves (need 10). | Change the game so that has_waves (n 10) holds, or revise the requirement. |
| info | inject.budget |  |  | 3 of 6 injection checks were not run for lack of time (kinds: quest stage 3). | Nothing to change in the game: run the checks again on a less busy machine to see them. |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 1234): 2 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| heart_chamber | heart_chamber | top | 74x74 | 1 | npc 2, object 8, enemy 118 |
| fever_core | fever_core | top | 60x64 | 1 | object 3, boss 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Heart Chamber (heart_chamber) START | top_arena / alien | 4 | fever_core | flu_swarm 4, rod_germ 3, pop_germ 2, spore_spitter 1.5, germ_nest 1, plaque_brute 1 |  | vein_mouths, valve_ring, pips_corner | intro > npc > npc > landmark > waves > treasure > teach > miniboss > treasure > landmark > waves > exit |
| Fever Core (fever_core) | top_arena / volcano | 7 | heart_chamber | flu_swarm 3, pop_germ 2, germ_nest 1 | fever_virus | last_beat, fever_throne | intro > rest > landmark > landmark > boss |

## Quests

### Protect the Heart (guard_the_heart)

main quest, starts by itself. Germs are flooding the heart and only you can stop them.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | survive  x10 | Survive 10 waves in the Heart Chamber | Survive 10 waves in the Heart Chamber (0 of 10). | the arena (heart_chamber 38,31) |  |  |
| 2 | reach fever_core | Enter the Fever Gate to reach Fever Core | Reach Fever Core. Take the north exit from the Heart Chamber. | the way to Fever Core (heart_chamber 38,1) |  |  |
| 3 | defeat fever_virus | Defeat the Fever Virus at the Fever Throne | Defeat the Fever Virus in Fever Core. Take the north exit from the Heart Chamber. | the way to Fever Core (heart_chamber 38,1) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Fever Virus (fever_virus) | The Burning Crown | fever_core | 1 | stalk | 1 (to 66%): charge p2s2, ring p2s2, summon p2s2; 2 (to 33%): slam p3s2, charge p3s2, rain p2s3; 3 (to 0%): enrage p3s3, ring p3s3, slam p3s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Flu Swarm (flu_swarm) | swarm | 1 / 3 / 1 | none |  | heart_chamber, fever_core |
| Rod Germ (rod_germ) | chaser | 2 / 3 / 2 | none |  | heart_chamber |
| Pop Germ (pop_germ) | exploder | 1 / 4 / 3 | poison |  | heart_chamber, fever_core |
| Spore Spitter (spore_spitter) | shooter | 2 / 2 / 2 | poison |  | heart_chamber |
| Plaque Brute (plaque_brute) | brute | 3 / 1 / 4 | none |  | heart_chamber |
| Germ Nest (germ_nest) | spawner | 3 / 1 / 2 | none |  | heart_chamber, fever_core |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Captain Tess (captain_tess) | mentor | Heart Chamber | captain_tess_talk |  |  |
| Pip (pip) | comic relief | Heart Chamber | pip_talk |  |  |

## Assets

65 slots, 0 generated, 0 missing, 5 flagged (figure: not the species or sex the look tags say 1, poor match 2, kind 2). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| player | Wil | chr_robot_scout (Robot Scout) | library | -25 | 4 | chr_robot_scout 4 | figure: not the species or sex the look tags say |
| enemy:rod_germ | Rod Germ | enm_alien_crawler (Crawler) | library |  | 1 | enm_alien_blob 4.7 | poor match (library has enm_alien_blob at 4.7) |
| enemy:plaque_brute | Plaque Brute | enm_fb_masked_bruiser (Masked Bruiser) | library |  | 1.2 | enm_alien_brute 4.3 | poor match (library has enm_alien_brute at 4.3) |
| npc:pip | Pip | crt_glow_jelly (Glow Jelly) | library |  |  |  | kind: creature asset for a character slot |
| portrait:pip | portrait of Pip | crt_glow_jelly (Glow Jelly) | library |  |  |  | kind: creature asset for a character slot |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| enemy:flu_swarm | Flu Swarm | enm_aphid (Aphid) | library |  | 3.4 |
| enemy:pop_germ | Pop Germ | enm_alien_blob (Space Blob) | library |  | 7.5 |
| enemy:spore_spitter | Spore Spitter | enm_alien_hive (Alien Hive Pod) | library |  | 9 |
| enemy:germ_nest | Germ Nest | enm_burrow_mound (Burrow Mound) | library |  | 6.6 |
| boss:fever_virus | Fever Virus | bos_living_flame (Living Flame) | library |  | 15.7 |
| npc:captain_tess | Captain Tess | chr_fb_station_medic (Station Medic) | library |  | 4.3 |
| item:oxygen_bubble | Oxygen Bubble | itm_spirit_orb (Spirit Orb) | library |  | 4.7 |
| item:signal_scent | Signal Scent | itm_lantern_charm (Lantern Charm) | library |  | 2 |
| item:enzyme_ring | Enzyme Ring | itm_sunsteel_sword (Sunsteel Sword) | library |  | 6.4 |
| item:plasma_boost | Plasma Boost | itm_power_crystal (Power Crystal) | library |  | 3 |
| weapon:antibody_shot | Antibody Shot | wpn_ward_charm (Ward Charm) | library |  | 5.8 |
| weapon:enzyme_ring | Enzyme Ring | wpn_crystal_blade (Crystal Blade) | library |  | 3.2 |

### World slots (48 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_robot_scout (Robot Scout) | 0 |
| proj:spore_spitter | prj_spore_cloud_ball (Spore Cloud Ball) | 3 |
| proj:fever_virus | prj_fireball (Fireball) | 3 |
| portrait:captain_tess | chr_fb_station_medic (Station Medic) | 0 |
| proj:antibody_shot | prj_paper_dart (Paper Dart) | 3 |
| proj:enzyme_ring | prj_stun_puck_shot (Stun Puck Shot) | 3 |
| object:sign_heart | prop_alien_glyph_post (Glyph Post) | 2 |
| objtype:sign:alien | obj_sign_tech (Metal Sign) | 2 |
| object:scent_pickup | obj_pickup_tech (Metal Pickup) | 0 |
| objtype:pickup:alien | obj_pickup_tech (Metal Pickup) | 0 |
| object:ring_chest | obj_chest_tech (Metal Chest) | 0 |
| objtype:chest:alien | obj_chest_tech (Metal Chest) | 0 |
| object:heart_portal | obj_portal_tech (Metal Portal) | 0 |
| objtype:portal:alien | obj_portal_tech (Metal Portal) | 0 |
| object:core_checkpoint | obj_checkpoint_crypt (Bone Checkpoint) | 0 |
| objtype:checkpoint:volcano | obj_checkpoint_crypt (Bone Checkpoint) | 0 |
| backdrop:alien:far | bg_alien_far (Alien Far Layer) | 0 |
| backdrop:alien:mid | bg_alien_mid (Alien Mid Layer) | 0 |
| backdrop:alien:near | bg_alien_near (Alien Near Layer) | 0 |
| backdrop:volcano:far | bg_volcano_far (Volcano Far Layer) | 0 |
| backdrop:volcano:mid | bg_volcano_mid (Volcano Mid Layer) | 0 |
| backdrop:volcano:near | bg_volcano_near (Volcano Near Layer) | 0 |
| landmark:fever_throne | prop_volcano_danger_sign (Danger Sign) | 1 |
| landmark:last_beat | prop_volcano_danger_sign (Danger Sign) | 1 |
| landmark:pips_corner | prop_alien_glyph_post (Glyph Post) | 1 |
| landmark:valve_ring | prop_alien_beacon_stone (Beacon Stone) | 1 |
| landmark:vein_mouths | prop_alien_beacon_stone (Beacon Stone) | 1 |
| objtype:door:alien | obj_door_tech (Metal Door) | 0 |
| objtype:door:volcano | obj_door_crypt (Bone Door) | 0 |
| prop:alien:bush | prop_alien_eye_bush (Eye Bush) | 2 |
| prop:alien:light | prop_alien_light_orb_plant (Light Orb Plant) | 2 |
| prop:alien:rock | prop_alien_floating_rock (Floating Rock) | 2 |
| prop:alien:sign | prop_alien_beacon_stone (Beacon Stone) | 1 |
| prop:alien:small | prop_alien_alien_sprouts (Alien Sprouts) | 2 |
| prop:alien:tall | prop_alien_bulb_tree (Bulb Tree) | 2 |
| prop:volcano:bush | prop_volcano_ember_bush (Ember Bush) | 2 |
| prop:volcano:container | prop_volcano_clay_pot (Clay Pot) | 2 |
| prop:volcano:light | prop_volcano_fire_brazier (Fire Brazier) | 2 |
| prop:volcano:rock | prop_volcano_obsidian_rock (Obsidian Rock) | 2 |
| prop:volcano:sign | prop_volcano_danger_sign (Danger Sign) | 1 |
| prop:volcano:small | prop_volcano_embers (Embers) | 2 |
| prop:volcano:tall | prop_volcano_basalt_column (Basalt Column) | 2 |
| terrain:alien:floor | tex_alien_floor (Alien Floor) | 0 |
| terrain:alien:path | tex_alien_path (Alien Path) | 0 |
| terrain:alien:wall | tex_alien_wall (Alien Wall) | 0 |
| terrain:volcano:floor | tex_volcano_floor (Volcano Floor) | 0 |
| terrain:volcano:path | tex_volcano_path (Volcano Path) | 0 |
| terrain:volcano:wall | tex_volcano_wall (Volcano Wall) | 0 |

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Dodge germ hordes in a beating heart while your antibodies fire on their own.
Synopsis: You are Wil, a small white blood cell on your first shift guarding a pounding human heart. Survive 10 waves of germs in Heart Chamber, pick an upgrade each time you level up, and run from Pop Germs before they burst. Then reach Fever Core and defeat the Fever Virus.
Goal: Defeat the Fever Virus in Fever Core.

## Intro
- The Fever Virus is heating the heart. Defeat it in Fever Core.
- First step: survive until the end. You start in Heart Chamber, where the germs pour in.
- Each heartbeat heals you a little and sends in more Flu Swarms.

## Quests
* Protect the Heart (main) (starts by itself): Germs are flooding the heart and only you can stop them.
    1. Survive 10 waves in the Heart Chamber    [survive  x10]
    2. Enter the Fever Gate to reach Fever Core    [reach fever_core]
    3. Defeat the Fever Virus at the Fever Throne    [defeat fever_virus]

## Regions
* Banner: Heart Chamber: germs pour from the Vein Mouths. Survive 10 waves.
    sign: Germs come from the Vein Mouths. Survive 10 waves to open the way to Fever Core.
* Banner: Fever Core: defeat the Fever Virus on the Fever Throne to win.

## Conversations
### Captain Tess (mentor, Heart Chamber)
  entry [quest guard_the_heart done] -> after
  entry [flag waves_done is] -> go_core
  entry [flag met_tess is] -> repeat
  entry [default] -> first
  first: Captain Tess: Recruit, survive 10 waves of germs in the Heart Chamber. Rod Germs chase you in packs, so keep moving and shoot as you go.
  first2: Captain Tess: Every heartbeat heals you a little, but it also brings new germs from the Vein Mouths. Stay sharp.
  repeat: Captain Tess: Survive 10 waves in the Heart Chamber, recruit. Rod Germs chase you, so circle around them and keep firing.
  go_core: Captain Tess: Head on to Fever Core next, recruit. Rod Germs there crowd you in. Keep moving in a wide circle. I could not beat the Fever Virus last time. You can.
  after: Captain Tess: The Fever Virus is beaten, recruit. The heart is calm. You did what I could not. Well done.
### Pip (comic relief, Heart Chamber)
  entry [quest guard_the_heart done] -> after
  entry [flag waves_done is] -> go_core
  entry [flag met_pip is] -> repeat
  entry [default] -> first
  first: Pip: Wil buddy, Pop Germs flash green before they burst. Run away when you see the flash! I would pop too if I were that round.
  first2: Pip: Pop Germs show up from wave 3. Grab Oxygen Bubbles that germs drop to heal. Free snacks!
  repeat: Pip: Wil buddy, run when a Pop Germ flashes. Then shoot it from far away. Boom, no more germ!
  go_core: Pip: Head on to Fever Core next, Wil buddy! Rod Germs there chase you, so run in circles and shoot them. Dizzy germs, ha!
  after: Pip: You beat the Fever Virus, Wil buddy! The heart is calm again. I am so happy I could pop. But I won't!

## Items
- Oxygen Bubble (heal): Heals you a little. Germs sometimes drop it, and Signal Scent pulls it to you.
- Signal Scent (ability): Grants magnet, so Oxygen Bubbles fly to you. Find it in Heart Chamber.
- Enzyme Ring (weapon): Adds spinning blades that hit germs close to you. Won by clearing wave 5 in Heart Chamber.
- Plasma Boost (upgrade): Raises your max health. The Plaque Brute drops it.

## Upgrades
- Plasma Vigor: Max health goes up.
- Twin Antibody: Fire 1 extra antibody each shot.
- Sharp Tips: Antibodies pass through more germs.
- Fast Fire: Your antibodies fire faster.
- Strong Dose: All your attacks hit harder.
- Wide Pulse: Rings and blasts cover a larger area.
- Quick Membrane: You move faster.
- Lucky Strike: More hits do double damage.
- Cell Repair: You slowly heal over time.
- Germ Feast: Heal a little for each germ you defeat.
- Thick Wall: You take less damage.
- Quick Learner: Earn more experience from germs.
- Bubble Scent: Oxygen Bubbles are drawn to you from farther away.

## Bosses
* Fever Virus, The Burning Crown
    intro: I am the Fever Virus! Your heart burns for me. Dodge my crown shots, little cell!
    phase 1 (charge, ring, summon): I charge in a straight line. Watch my glow, then step to the side!
    phase 2 (slam, charge, rain): Fire rains down! Leave the red circles before they land.
    phase 3 (enrage, ring, slam): Burn, burn! My rings have gaps. Slip through the gaps!
    defeat: The fever breaks. The Fever Core cools and the heart beats calm again. You did it, Wil!

## Toasts, banners and hints from rules and quests
- [rule timer] toast: The heart beats. You heal and new germs arrive.
- [rule var_reached fever] banner: Fever rises. Germs move faster. Survive 5 more waves.
- [rule wave_cleared] toast: Wave 5 cleared. Grab the Enzyme Ring at the Valve Ring.
- [rule boss_phase fever_virus] banner: The Fever Virus is enraged. Keep moving and dodge its rings.
- [guard_the_heart stage 1] banner: Wave 10 cleared. Enter the Fever Gate.
- [guard_the_heart rewards] win: The Fever Virus is gone. The heart beats calmly again.

## Endings
Win: You defeated the Fever Virus in Fever Core. The heart beats strong again.
Lose: The Fever Virus overwhelmed you in Fever Core. Keep moving to dodge its slam and ring attacks, and grab Oxygen Bubbles to heal.

## What the comprehension tester saw
Title screen: "Heart Guard" - Dodge germ hordes in a beating heart while your antibodies fire on their own.

Goal shown on the title screen: Defeat the Fever Virus in Fever Core.

Opening lines:
- The Fever Virus is heating the heart. Defeat it in Fever Core.
- First step: survive until the end. You start in Heart Chamber, where the germs pour in.
- Each heartbeat heals you a little and sends in more Flu Swarms.

Quest log: "Protect the Heart"
- step 1: Survive 10 waves in the Heart Chamber
- step 2: Enter the Fever Gate to reach Fever Core

Your first conversation (with Captain Tess):
Captain Tess: Recruit, survive 10 waves of germs in the Heart Chamber. Rod Germs chase you in packs, so keep moving and shoot as you go.
Captain Tess: Every heartbeat heals you a little, but it also brings new germs from the Vein Mouths. Stay sharp.

```

