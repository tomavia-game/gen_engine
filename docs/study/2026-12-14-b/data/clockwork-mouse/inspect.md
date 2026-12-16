# Inspect: Tick Tock Climb

|  |  |
|---|---|
| kind | side-view regional (side_linear, side_vertical, side_arena) |
| view / render / camera | side / 2d / (default) |
| genre (sheet) | precision_platformer |
| open family / size | - |
| seed (play page) | 651536832 |
| difficulty / minutes | tough / 8 |
| mature / themes | false / - |
| game / job | pkui4nxjqzkerj8t / n5rrjjfciihijgsj |
| cost | $0.74 |
| shipped balance | {"bolt_turret.damage":1.25,"tick_beetle.damage":1.25,"brass_moth.damage":1.25,"gear_mite.damage":1.25,"brass_owl.damage":0.2} |
| tagline | Wall jump and dash up a giant clock, then knock down the Brass Owl at the top. |
| goal | Defeat the Brass Owl in the Clock Face and stop it from freezing the clock. |

Prompt: A precision platformer seen from the side. I am a clockwork mouse climbing up the inside of a giant grandfather clock: wall jumps, a mid-air dash, swinging pendulums, spinning gears and falling weights. Short hard rooms with quick restarts, a few beetles to stomp, and a mechanical owl boss at the top by the clock face.

## At a glance

- Verify now, static: ok; 0 errors, 0 warnings, 0 code fixes it would apply.
- Verify now, full: ok; 0 errors, 1 warnings; 1/3 playtests won; balance found {"bolt_turret.damage":1.25,"tick_beetle.damage":1.25,"brass_moth.damage":1.25,"gear_mite.damage":1.25,"brass_owl.damage":0.2} (shipped {"bolt_turret.damage":1.25,"tick_beetle.damage":1.25,"brass_moth.damage":1.25,"gear_mite.damage":1.25,"brass_owl.damage":0.2}).
- Plain-text issues: 0.
- World check: ok.
- Assets: 59 slots, 1 generated, 0 missing, 2 flagged (shared 2).

## Verify, static only

58 ms. 

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| info | verify.playtests_skipped |  |  | No playtest stage ran, so ok reflects static checks only. |  |

## Verify, full (re-run now)

37686 ms. Plays with the spec's own numbers and auto-balances again (VerifyOptions takes no balance). 

| seed | skill | outcome | seconds | deaths | quests done | stuck |
|---|---|---|---|---|---|---|
| 651536832 | mid | lost | 300.7 | 2 | find_cogs | clock_face 52.2,22: climb_the_clock stage 6: Defeat the Brass Owl at the Clock Face: defeat brass_owl: gave up on boss brass_owl after 2 failed attempts |
| 651536832 | mid | lost | 506.1 | 3 | find_cogs | clock_face 52.2,22: climb_the_clock stage 6: Defeat the Brass Owl at the Clock Face: defeat brass_owl: gave up on boss brass_owl after 3 failed attempts |
| 651536832 | high | won | 390.4 | 1 | find_cogs, climb_the_clock |  |

| severity | code | fixed | path | message | hint |
|---|---|---|---|---|---|
| warn | playtest.lost |  | regions[3].beats[3] | The mid-skill bot lost (seed 651536832) at region clock_face (boss beat) at x 52.2, y 22.0: gave up on boss brass_owl after 2 failed attempts. | Auto-balance will try to bring this fight into range. |
| info | balance.applied |  |  | Auto-balance multipliers: bolt_turret.damage x1.25, tick_beetle.damage x1.25, brass_moth.damage x1.25, gear_mite.damage x1.25. |  |
| info | human.balanced |  | bosses[0] | For the practised profile brass_owl was hard (won by 0% of seeds, usual try 7, 0s); now health x1, damage x0.2: won by 100%, usual try 4, 49.2s. |  |

## Plain-text issues

_(none)_

## World

buildWorld(spec, 651536832): 4 areas. Checker: ok.

| area | region | view | size | rooms | spawns |
|---|---|---|---|---|---|
| clock_base | clock_base | side | 242x40 | 0 | pickup 4, object 7, npc 1, enemy 4 |
| gear_works | gear_works | side | 221x40 | 0 | object 9, npc 1, enemy 3, pickup 4 |
| pendulum_shaft | pendulum_shaft | side | 34x176 | 0 | pickup 31, enemy 4, object 9 |
| clock_face | clock_face | side | 102x32 | 1 | object 4, boss 1 |

## Regions

| region | layout / biome | difficulty | connections (gate) | enemies (weight) | boss | landmarks | beats |
|---|---|---|---|---|---|---|---|
| Clock Base (clock_base) START | side_linear / factory | 2 | gear_works | tick_beetle 4 |  | tinkers_nook | intro > npc > landmark > teach > platforming > rest > teach > hazards > secret > exit |
| Gear Works (gear_works) | side_linear / factory | 4 | clock_base, pendulum_shaft [ability double_jump] | bolt_turret 3, tick_beetle 2 |  | great_gear, boot_shelf | intro > moving_platforms > npc > rest > hazards > landmark > moving_platforms > rest > secret > landmark > treasure > teach > exit |
| Pendulum Shaft (pendulum_shaft) | side_vertical / factory | 6 | gear_works, clock_face [key winding_key] | brass_moth 3, gear_mite 3, bolt_turret 1.5 |  | pendulum_hall, winding_key_ledge | intro > teach > vertical > rest > landmark > hazards > vertical > rest > secret > vertical > landmark > treasure > exit |
| Clock Face (clock_face) | side_arena / factory | 8 | pendulum_shaft | bolt_turret 3, brass_moth 1.5, gear_mite 1.5 | brass_owl | clock_face_perch | intro > rest > landmark > boss |

## Quests

### Climb to the Clock Face (climb_the_clock)

main quest, starts by itself. The Brass Owl guards the top of the clock, and you want to see the view.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | talk old_tinker | Talk to Old Tinker in Clock Base | Talk to Old Tinker in Clock Base. | Old Tinker (clock_base 82,11) |  |  |
| 2 | collect spring_boots | Find the Spring Boots in Gear Works | Open the Spring Boots Chest in the Gear Works to get the Spring Boots. Take the exit at the right end of Clock Base. | the way to the Gear Works (clock_base 242,16) |  |  |
| 3 | reach pendulum_hall | Reach Pendulum Hall in Pendulum Shaft | Reach the Pendulum Hall in Pendulum Shaft. Take the exit at the right end of Clock Base. | the way to Pendulum Shaft (clock_base 242,16) |  |  |
| 4 | collect winding_key | Find the Winding Key in Pendulum Shaft | Open the Winding Key Chest in Pendulum Shaft to get the Winding Key. Take the exit at the right end of Clock Base. | the way to Pendulum Shaft (clock_base 242,16) |  |  |
| 5 | reach clock_face | Reach the Clock Face Perch | Reach Clock Face. Take the exit at the right end of Clock Base. | the way to the Clock Face (clock_base 242,16) |  |  |
| 6 | defeat brass_owl | Defeat the Brass Owl at the Clock Face | Defeat the Brass Owl in the Clock Face. Take the exit at the right end of Clock Base. | the way to the Clock Face (clock_base 242,16) |  |  |

### Find 3 Brass Cogs (find_cogs)

side quest, starts by itself. Old Tinker collects Brass Cogs hidden in secret nooks.

| # | objective | stage text (model) | engine instruction | target | timer | fail |
|---|---|---|---|---|---|---|
| 1 | collect brass_cog x3 | Find 3 Brass Cogs in hidden nooks | Collect 3 Brass Cogs in Clock Base (0 of 3). | a Brass Cog (clock_base 26,24) |  |  |

## Bosses

| boss | title | region | toughness | movement | phases: attacks |
|---|---|---|---|---|---|
| Brass Owl (brass_owl) | Keeper of the Clock Face | clock_face | 1 | patrol | 1 (to 66%): charge p2s2, slam p2s1, aimed_burst p1s2; 2 (to 33%): spikes p2s2, laser_sweep p2s2, summon p2s2; 3 (to 0%): wall p3s2, dash_combo p2s3, slam p3s2, enrage p3s3 |

## Enemies

| enemy | archetype | toughness / speed / power | element | faction | regions |
|---|---|---|---|---|---|
| Tick Beetle (tick_beetle) | walker | 1 / 2 / 2 | none |  | clock_base, gear_works |
| Bolt Turret (bolt_turret) | turret | 2 / 2 / 2 | none |  | gear_works, pendulum_shaft, clock_face |
| Brass Moth (brass_moth) | flyer | 2 / 2 / 3 | none |  | pendulum_shaft, clock_face |
| Gear Mite (gear_mite) | hopper | 2 / 3 / 3 | none |  | pendulum_shaft, clock_face |

## People

| npc | role | region | dialogue | shop | gives missions |
|---|---|---|---|---|---|
| Old Tinker (old_tinker) | mentor | Clock Base | old_tinker_talk |  |  |
| Pip (pip) | guide | Gear Works | pip_talk |  |  |

## Assets

59 slots, 1 generated, 0 missing, 2 flagged (shared 2). Library manifest: library/manifest.json of this checkout. "text" is the pipeline's relevance of the asset to the slot's look tags (below 2 counts as poor); "best" the library's best by text alone.

### Flagged slots

| slot | for | asset | source | hue | text | best | flags |
|---|---|---|---|---|---|---|---|
| enemy:tick_beetle | Tick Beetle | enm_windup_beetle (Wind-Up Beetle) | library |  | 18.6 | enm_windup_beetle 18.6 | shared with enemy:brass_moth |
| enemy:brass_moth | Brass Moth | enm_windup_beetle (Wind-Up Beetle) | library |  | 13.4 | enm_clockwork_owlet 18 | shared with enemy:tick_beetle |

### Other entity slots

| slot | for | asset | source | hue | text |
|---|---|---|---|---|---|
| player | Whit | chr_clockwork_mouse (Clockwork Mouse) | library |  | 26.1 |
| enemy:bolt_turret | Bolt Turret | enm_leaky_pipe (Leaky Pipe) | library |  | 7 |
| enemy:gear_mite | Gear Mite | gen:enemy:gear_mite (small spiky cog with two stubby legs, dull bronze, tiny yell) | generated |  |  |
| boss:brass_owl | Brass Owl | bos_brass_owl (Brass Clockwork Owl) | library |  | 20.7 |
| npc:old_tinker | Old Tinker | npc_mouse_clerk (Mouse Clerk) | library |  | 4.2 |
| npc:pip | Pip | npc_moth_peddler (Moth Peddler) | library |  | 2.2 |
| item:spring_boots | Spring Boots | itm_spring_shoes (Spring Shoes) | library |  | 6.9 |
| item:winding_key | Winding Key | itm_gear_key (Gear Key) | library |  | 10.2 |
| item:brass_cog | Brass Cog | itm_cog_collectible (Cog Collectible) | library |  | 9.7 |
| item:cheese_crumb | Cheese Crumb | itm_cheese_wedge (Cheese Wedge) | library |  | 12.3 |
| weapon:coil_spring | Coil Spring | wpn_throwing_gear (Throwing Gear) | library |  | 2.5 |

### World slots (46 unflagged)

| slot | asset | alts |
|---|---|---|
| portrait:player | chr_clockwork_mouse (Clockwork Mouse) | 0 |
| proj:bolt_turret | prj_black_bomb (Black Bomb) | 3 |
| proj:brass_owl | prj_rock (Rock) | 3 |
| portrait:old_tinker | npc_mouse_clerk (Mouse Clerk) | 0 |
| portrait:pip | npc_moth_peddler (Moth Peddler) | 0 |
| proj:coil_spring | prj_gear_shot (Gear Shot) | 3 |
| object:cp_base | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| objtype:checkpoint:factory | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| object:sign_base | obj_sign_tech (Metal Sign) | 2 |
| objtype:sign:factory | obj_sign_tech (Metal Sign) | 2 |
| object:cog_base | obj_chest_tech (Metal Chest) | 0 |
| objtype:chest:factory | obj_chest_tech (Metal Chest) | 0 |
| object:boots_chest | obj_chest_tech (Metal Chest) | 0 |
| object:cog_gear | obj_chest_tech (Metal Chest) | 0 |
| object:portal_to_shaft | obj_door_tech (Metal Door) | 0 |
| objtype:door:factory | obj_door_tech (Metal Door) | 0 |
| object:cp_shaft | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| object:key_chest | obj_chest_tech (Metal Chest) | 0 |
| object:cog_shaft | obj_chest_tech (Metal Chest) | 0 |
| object:face_door | obj_door_tech (Metal Door) | 0 |
| object:cp_face | obj_checkpoint_tech (Metal Checkpoint) | 0 |
| backdrop:factory:far | bg_factory_far (Factory Far Layer) | 0 |
| backdrop:factory:mid | bg_factory_mid (Factory Mid Layer) | 0 |
| backdrop:factory:near | bg_factory_near (Factory Near Layer) | 0 |
| cap:factory | cap_factory (Factory Cap) | 0 |
| landmark:boot_shelf | prop_chime_bell_frame (Chime Bell Frame) | 11 |
| landmark:clock_face_perch | prop_giant_clock_face (Giant Clock Face) | 11 |
| landmark:great_gear | prop_factory_gear_pile (Gear Pile) | 2 |
| landmark:pendulum_hall | prop_great_pendulum (Great Pendulum) | 11 |
| landmark:tinkers_nook | prop_factory_workbench (Workbench) | 11 |
| landmark:winding_key_ledge | prop_factory_blast_furnace (Blast Furnace) | 11 |
| objtype:moving_platform:factory | obj_moving_platform_tech (Metal Moving Platform) | 0 |
| objtype:saw:factory | obj_saw_tech (Metal Saw) | 0 |
| prop:factory:bush | prop_factory_gear_pile (Gear Pile) | 2 |
| prop:factory:container | prop_factory_coal_hopper (Coal Hopper) | 2 |
| prop:factory:furniture | prop_factory_control_desk (Control Desk) | 1 |
| prop:factory:hanging | prop_factory_crane_hook (Crane Hook) | 1 |
| prop:factory:light | prop_factory_furnace_window (Furnace Window) | 2 |
| prop:factory:rock | prop_factory_ingot_stack (Ingot Stack) | 2 |
| prop:factory:sign | prop_factory_danger_sign (Danger Sign) | 1 |
| prop:factory:small | prop_factory_nuts_and_bolts (Nuts And Bolts) | 4 |
| prop:factory:tall | prop_factory_crane_tower (Crane Tower) | 4 |
| prop:factory:wall | prop_factory_gauge_panel (Gauge Panel) | 1 |
| terrain:factory:ground | tex_factory_ground (Factory Ground) | 0 |
| terrain:factory:platform | plat_factory (Factory Platform) | 0 |
| terrain:factory:wall | tex_factory_wall (Factory Wall) | 3 |

Bundle slots the need list does not name (1): titlecard

## Player-facing text

Every string the model wrote, roughly in the order a player meets them (the pipeline's text dump). The engine's own instructions are in the stage tables above.

```
Tagline: Wall jump and dash up a giant clock, then knock down the Brass Owl at the top.
Synopsis: You are Whit, a tiny clockwork mouse who wants to see the top of the giant clock. Climb through the Gear Works and the Pendulum Shaft, timing wall jumps, dashes and double jumps past swinging pendulums and falling weights. At the top, defeat the Brass Owl in the Clock Face with Coil Springs.
Goal: Defeat the Brass Owl in the Clock Face and stop it from freezing the clock.

## Intro
- The Brass Owl is freezing the clock. Defeat the Brass Owl in the Clock Face at the top.
- Start in Clock Base. Talk to Old Tinker at Tinker's Nook.
- Every pendulum and weight moves to the clock's tick, so watch the rhythm.

## Quests
* Climb to the Clock Face (main) (starts by itself): The Brass Owl guards the top of the clock, and you want to see the view.
    1. Talk to Old Tinker in Clock Base    [talk old_tinker]
    2. Find the Spring Boots in Gear Works    [collect spring_boots]
    3. Reach Pendulum Hall in Pendulum Shaft    [reach pendulum_hall]
    4. Find the Winding Key in Pendulum Shaft    [collect winding_key]
    5. Reach the Clock Face Perch    [reach clock_face]
    6. Defeat the Brass Owl at the Clock Face    [defeat brass_owl]
* Find 3 Brass Cogs (starts by itself): Old Tinker collects Brass Cogs hidden in secret nooks.
    1. Find 3 Brass Cogs in hidden nooks    [collect brass_cog x3]

## Regions
* Banner: Clock Base: Tick Beetles patrol here. Stomp them.
    sign: Wall jump to climb. Dash in mid-air to cross gaps. Stomp Tick Beetles.
* Banner: Gear Works: Bolt Turrets fire on the tick. Find Pip.
* Banner: Pendulum Shaft: Brass Moths and Gear Mites guard the climb.
* Banner: Clock Face: The Brass Owl waits by the clock face.

## Conversations
### Old Tinker (mentor, Clock Base)
  entry [quest climb_the_clock done] -> after_done
  entry [has_item winding_key ge 1] -> have_key
  entry [has_item spring_boots ge 1] -> have_boots
  entry [flag met_tinker is] -> repeat
  entry [default] -> first
  first: Old Tinker: Find the Spring Boots in the Gear Works, east of here. Then climb the clock. Slow and steady, young Whit.
  first_b: Old Tinker: At the top waits the Brass Owl. It wants to freeze the clock. I fell once. You will not, little spring.
  repeat: Old Tinker: Go to the Gear Works and find the Spring Boots on the Boot Shelf. Wall jump and dash to get there.
  have_boots: Old Tinker: Good, you have the Spring Boots. Climb the Pendulum Shaft and find the Winding Key. It opens the Clock Face.
  have_key: Old Tinker: You have the Winding Key. Go to the Clock Face and beat the Brass Owl. Dodge, then shoot it with Coil Springs.
  after_done: Old Tinker: The Brass Owl is down and the clock ticks on. Well done, young Whit.
### Pip (guide, Gear Works)
  entry [has_item spring_boots ge 1] -> after_boots
  entry [flag met_pip is] -> repeat
  entry [default] -> first
  first: Pip: Head on to Pendulum Shaft next, Mister Whit. First take the Spring Boots from the Boot Shelf. They give you double jump.
  first_b: Pip: Bolt Turrets shoot on the tick. Jump right after a shot. I hope you make it.
  repeat: Pip: The Spring Boots are on the Boot Shelf, past the Great Gear. Then head on to Pendulum Shaft, Mister Whit.
  after_boots: Pip: You have the Spring Boots. Head on to Pendulum Shaft next, Mister Whit. Double jump over the pendulums.

## Items
- Spring Boots (ability): Gives you a double jump. Use it to reach the high ledges in the Pendulum Shaft. Found in the Gear Works.
- Winding Key (key): Opens the face_door to the Clock Face. Found on the Winding Key Ledge in the Pendulum Shaft.
- Brass Cog (collectible): A hidden collectible. Find all 3 Brass Cogs in secret nooks across the clock.
- Cheese Crumb (heal): Restores a little health. Eat it when you are hurt and need to keep climbing.

## Upgrades
- Quick Dash: Your dash comes back sooner.

## Bosses
* Brass Owl, Keeper of the Clock Face
    intro: I am the Brass Owl. Watch my wings. When I crouch, I charge in a line. Jump or dash past me!
    phase 1 (charge, slam, aimed_burst): When I crouch, I charge. Dash through me or jump over.
    phase 2 (spikes, laser_sweep, summon): The floor will spike. Move when you see the warning lines.
    phase 3 (wall, dash_combo, slam, enrage): Tick, tock! Slip through the gap in my wall of shots.
    defeat: My gears stop. The Clock Face is open and the top of the clock is yours, Whit.

## Toasts, banners and hints from rules and quests
- [rule timer] toast: The clock chimes.
- [rule item_collected spring_boots] toast: You learned Double Jump. Go to Pendulum Shaft.
- [rule item_collected winding_key] toast: You have the Winding Key. Open the door to Clock Face.
- [rule enter_region clock_face] banner: The Brass Owl wakes. Dodge, then shoot it.
- [rule boss_phase brass_owl] banner: The Brass Owl is enraged: it attacks faster.
- [find_cogs rewards] toast: You found all 3 Brass Cogs.

## Endings
Win: You defeated the Brass Owl in the Clock Face and stopped the clock from freezing. Whit can finally see the top of the clock.
Lose: The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher, and watch the owl's slam before you dash in.

## What the comprehension tester saw
Title screen: "Tick Tock Climb" - Wall jump and dash up a giant clock, then knock down the Brass Owl at the top.

Goal shown on the title screen: Defeat the Brass Owl in the Clock Face and stop it from freezing the clock.

Opening lines:
- The Brass Owl is freezing the clock. Defeat the Brass Owl in the Clock Face at the top.
- Start in Clock Base. Talk to Old Tinker at Tinker's Nook.
- Every pendulum and weight moves to the clock's tick, so watch the rhythm.

Quest log: "Climb to the Clock Face"
- step 1: Talk to Old Tinker in Clock Base
- step 2: Find the Spring Boots in Gear Works

Your first conversation (with Old Tinker):
Old Tinker: Find the Spring Boots in the Gear Works, east of here. Then climb the clock. Slow and steady, young Whit.
Old Tinker: At the top waits the Brass Owl. It wants to freeze the clock. I fell once. You will not, little spring.

```

