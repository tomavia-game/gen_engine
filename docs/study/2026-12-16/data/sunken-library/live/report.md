# Live playthrough: Saltbound

- Page: https://gen-engine-ten.vercel.app/g/qvjzuvrpgpvj3tvi (game qvjzuvrpgpvj3tvi)
- View: top; renderer 2d; camera game default; size 1280x720 (played at 640x360)
- Key bindings (player): KeyW pressed as ArrowUp, KeyS pressed as ArrowDown, KeyA pressed as ArrowLeft, KeyD pressed as ArrowRight, KeyJ pressed as KeyA, KeyK pressed as KeyS, KeyL pressed as KeyD, KeyQ pressed as KeyD, ShiftRight pressed as ShiftLeft, @exit pressed as KeyE, @handbrake pressed as ShiftLeft, @horn pressed as Space
- Mode: guide; started 2026-12-16T04:13:05.266Z
- Played 2667 sim seconds in 45.0 wall minutes (0.99 sim s per wall s); stopped by the budget
- Sizes: played at 640x360, resized to 1280x720 for each screenshot and its DOM pass (600 resizes, 5 did not settle in time)
  - Playing at 640x360: 39.38 wall min, 2367.4 sim s, 40.27 frames/s, 60.12 sim s per wall min
  - Shooting at 1280x720: 5.62 wall min, 299.2 sim s, 14.26 frames/s, 53.21 sim s per wall min
  - Overall: 59.26 sim s per wall min
- Frame rate at the beats (the page's 2 s window, mixed sizes when playing smaller): median 39.2 fps (min 8.7, max 53.3); software WebGL, so judge durations by sim time
- Quest stages passed: 0; open: meet_sable at step 1 of 1 (0/1: Talk to Sable at Sable's Lamp in Gull Landing. Take the south exit from the Salt); free_archivists at step 1 of 6 (0/1: Reach Fenn's Cell in the northwest of the Salt Reading Rooms.); lost_leaves at step 1 of 1 (0/3: Bring 3 Gilt Leaves to Odo in Gull Landing (0 of 3). Take the south exit from th)
- Quests done: 0; no injected jump
- Ending: not reached
- Deaths: 1 (by the sim's death event); hazard touches put back on safe ground: 6; stuck points: 0; injected jumps: 0; screenshots: 300
- Errors: 0 console/page errors; 0 failed requests; 0 distinct HUD findings

## Run

| Shot | Sim s | Beat | Area | Guide / note |
|---|---|---|---|---|
| [001-page.png](001-page.png) | 0.1 | page | gull_landing | Saltbound · gen_engine |
| [002-title.png](002-title.png) | 3.8 | title | gull_landing | Saltbound \| Wade a sunken library, free its trapped archivists, and beat the ink spirit drowning it. \| YOUR GOAL \| Free Fenn, Lune and Corvin, then defeat the Great Blot in the Blot Cellar. \| Press \| Enter \| to beg |
| [003-intro_1.png](003-intro_1.png) | 5.9 | intro_1 | gull_landing | The Great Blot is flooding the library. Free 3 archivists, then defeat it in the Blot Cellar. \| Press \| Enter \| to continue \| Skip \| Esc |
| [004-intro_2.png](004-intro_2.png) | 7.8 | intro_2 | gull_landing | Start in Gull Landing: talk to Sable at Sable's Lamp. Then reach Fenn's Cell in the Salt Reading Rooms. \| Press \| Enter \| to continue \| Skip \| Esc |
| [005-intro_3.png](005-intro_3.png) | 9.8 | intro_3 | gull_landing | Each archivist you free lights a lamp and drains the water. \| Press \| Enter \| to start \| Skip \| Esc |
| [006-briefing.png](006-briefing.png) | 11.9 | briefing | gull_landing | the way to the Salt Reading Rooms \| 40 m \| 0 \| FREE THE THREE ARCHIVISTS \| Reach Fenn's Cell in the northwest of the Salt Reading Rooms. Take the north exit from Gull Landing. \| NEXT \| Push the block onto the press |
| [007-first_play.png](007-first_play.png) | 14.4 | first_play | gull_landing | Push the block onto the pressure plate in the Salt Reading Rooms. Take the north exit from Gull Landing. |
| [008-quest_started.png](008-quest_started.png) | 15.6 | quest_started | gull_landing | meet_sable: Talk to Sable at Sable's Lamp in Gull Landing. |
| [009-quest_started.png](009-quest_started.png) | 17 | quest_started | gull_landing | free_archivists: Reach Fenn's Cell in the northwest of the Salt Reading Rooms. Take the north exit from Gull Landing. |
| [010-quest_started.png](010-quest_started.png) | 19.2 | quest_started | gull_landing | lost_leaves: Bring 3 Gilt Leaves to Odo in Gull Landing (0 of 3). |
| [011-what_now.png](011-what_now.png) | 21 | what_now | gull_landing | the way to the Salt Reading Rooms \| 35 m \| 0 \| FREE THE THREE ARCHIVISTS \| Reach Fenn's Cell in the northwest of the Salt Reading Rooms. Take the north exit from Gull Landing. \| NEXT \| Push the block onto the press |
| [012-area_salt_reading_rooms.png](012-area_salt_reading_rooms.png) | 29.9 | area_salt_reading_rooms | salt_reading_rooms | from gull_landing |
| [013-guide.png](013-guide.png) | 31.8 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [014-hazard.png](014-hazard.png) | 40.3 | hazard | salt_reading_rooms | put back on safe ground at 8.9,38.3 (was at 8.7,39), health 100/100 |
| [015-hazard.png](015-hazard.png) | 42.3 | hazard | salt_reading_rooms | put back on safe ground at 8.9,38.3 (was at 9.9,37.3), health 80/100 |
| [016-hazard.png](016-hazard.png) | 44.5 | hazard | salt_reading_rooms | put back on safe ground at 8.9,38.3 (was at 9.1,38.2), health 70/100 |
| [017-periodic.png](017-periodic.png) | 46 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [018-hazard.png](018-hazard.png) | 47.2 | hazard | salt_reading_rooms | put back on safe ground at 9,38.2 (was at 9.4,37.8), health 60/100 |
| [019-hazard.png](019-hazard.png) | 49.1 | hazard | salt_reading_rooms | put back on safe ground at 9,38.2 (was at 9.3,38.2), health 50/100 |
| [020-guide.png](020-guide.png) | 53.8 | guide | salt_reading_rooms | Clear the room: the doors open when every enemy is down. |
| [021-pause_menu.png](021-pause_menu.png) | 60.2 | pause_menu | salt_reading_rooms | Quill Spitter \| 0 \| FREE THE THREE ARCHIVISTS \| Reach Fenn's Cell in the northwest of the Salt Reading Rooms. \| NEXT \| Clear the room: the doors open when every enemy is down. \| H \| Press \| S \| to swing the Bone |
| [022-death.png](022-death.png) | 61.8 | death | salt_reading_rooms | A Quill Spitter knocked you down in the Salt Reading Rooms. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can. |
| [023-guide.png](023-guide.png) | 65 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [024-guide.png](024-guide.png) | 76.1 | guide | salt_reading_rooms | Clear the room: the doors open when every enemy is down. |
| [025-periodic.png](025-periodic.png) | 78.9 | periodic | salt_reading_rooms | Clear the room: the doors open when every enemy is down. |
| [026-guide.png](026-guide.png) | 82.1 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [027-guide.png](027-guide.png) | 89.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [028-guide.png](028-guide.png) | 95 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [029-guide.png](029-guide.png) | 108.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [030-periodic.png](030-periodic.png) | 110.3 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [031-guide.png](031-guide.png) | 112.8 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [032-guide.png](032-guide.png) | 118.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [033-guide.png](033-guide.png) | 129.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [034-guide.png](034-guide.png) | 134.4 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [035-guide.png](035-guide.png) | 138.8 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [036-periodic.png](036-periodic.png) | 140.5 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [037-guide.png](037-guide.png) | 148.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [038-guide.png](038-guide.png) | 152.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [039-guide.png](039-guide.png) | 159.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [040-guide.png](040-guide.png) | 163.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [041-periodic.png](041-periodic.png) | 170.7 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [042-guide.png](042-guide.png) | 175.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [043-guide.png](043-guide.png) | 180.6 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [044-guide.png](044-guide.png) | 189.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [045-guide.png](045-guide.png) | 193.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [046-guide.png](046-guide.png) | 198.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [047-periodic.png](047-periodic.png) | 201 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [048-guide.png](048-guide.png) | 204 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [049-guide.png](049-guide.png) | 208.1 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [050-guide.png](050-guide.png) | 217.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [051-guide.png](051-guide.png) | 222.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [052-guide.png](052-guide.png) | 227.5 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [053-periodic.png](053-periodic.png) | 231.1 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [054-guide.png](054-guide.png) | 235.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [055-guide.png](055-guide.png) | 244.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [056-guide.png](056-guide.png) | 254.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [057-guide.png](057-guide.png) | 258.6 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [058-periodic.png](058-periodic.png) | 261.3 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [059-guide.png](059-guide.png) | 263.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [060-guide.png](060-guide.png) | 267.4 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [061-guide.png](061-guide.png) | 276.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [062-guide.png](062-guide.png) | 281.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [063-guide.png](063-guide.png) | 285.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [064-guide.png](064-guide.png) | 289.4 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [065-periodic.png](065-periodic.png) | 291.5 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [066-guide.png](066-guide.png) | 293.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [067-guide.png](067-guide.png) | 297.8 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [068-guide.png](068-guide.png) | 311.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [069-guide.png](069-guide.png) | 316.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [070-guide.png](070-guide.png) | 320.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [071-periodic.png](071-periodic.png) | 322.1 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [072-guide.png](072-guide.png) | 324.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [073-guide.png](073-guide.png) | 329.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [074-guide.png](074-guide.png) | 334.3 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [075-guide.png](075-guide.png) | 339.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [076-guide.png](076-guide.png) | 343.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [077-guide.png](077-guide.png) | 349.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [078-periodic.png](078-periodic.png) | 352.5 | periodic | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [079-guide.png](079-guide.png) | 354.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [080-guide.png](080-guide.png) | 358.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [081-guide.png](081-guide.png) | 363 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [082-guide.png](082-guide.png) | 367.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [083-guide.png](083-guide.png) | 371.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [084-guide.png](084-guide.png) | 376.1 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [085-periodic.png](085-periodic.png) | 382.6 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [086-guide.png](086-guide.png) | 386.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [087-guide.png](087-guide.png) | 391.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [088-guide.png](088-guide.png) | 405.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [089-periodic.png](089-periodic.png) | 413 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [090-guide.png](090-guide.png) | 417.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [091-guide.png](091-guide.png) | 422.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [092-guide.png](092-guide.png) | 426.6 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [093-guide.png](093-guide.png) | 432.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [094-guide.png](094-guide.png) | 436.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [095-guide.png](095-guide.png) | 441 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [096-periodic.png](096-periodic.png) | 443 | periodic | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [097-guide.png](097-guide.png) | 447.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [098-guide.png](098-guide.png) | 451.2 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [099-guide.png](099-guide.png) | 455.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [100-guide.png](100-guide.png) | 460.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [101-guide.png](101-guide.png) | 465.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [102-guide.png](102-guide.png) | 469.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [103-periodic.png](103-periodic.png) | 473.4 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [104-guide.png](104-guide.png) | 479.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [105-guide.png](105-guide.png) | 483.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [106-guide.png](106-guide.png) | 489.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [107-guide.png](107-guide.png) | 494.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [108-guide.png](108-guide.png) | 499.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [109-periodic.png](109-periodic.png) | 503.6 | periodic | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [110-guide.png](110-guide.png) | 505 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [111-guide.png](111-guide.png) | 509.4 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [112-guide.png](112-guide.png) | 513.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [113-guide.png](113-guide.png) | 520.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [114-guide.png](114-guide.png) | 524.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [115-guide.png](115-guide.png) | 529.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [116-periodic.png](116-periodic.png) | 533.7 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [117-guide.png](117-guide.png) | 535 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [118-guide.png](118-guide.png) | 539.3 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [119-guide.png](119-guide.png) | 543.8 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [120-guide.png](120-guide.png) | 547.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [121-guide.png](121-guide.png) | 552.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [122-guide.png](122-guide.png) | 557.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [123-guide.png](123-guide.png) | 561.6 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [124-periodic.png](124-periodic.png) | 564.1 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [125-guide.png](125-guide.png) | 566.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [126-guide.png](126-guide.png) | 571.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [127-guide.png](127-guide.png) | 575.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [128-guide.png](128-guide.png) | 580.3 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [129-guide.png](129-guide.png) | 586.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [130-guide.png](130-guide.png) | 591 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [131-periodic.png](131-periodic.png) | 594.8 | periodic | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [132-guide.png](132-guide.png) | 596.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [133-guide.png](133-guide.png) | 607.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [134-guide.png](134-guide.png) | 617.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [135-guide.png](135-guide.png) | 621.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [136-periodic.png](136-periodic.png) | 625.1 | periodic | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [137-guide.png](137-guide.png) | 626.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [138-guide.png](138-guide.png) | 630.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [139-guide.png](139-guide.png) | 634.8 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [140-guide.png](140-guide.png) | 639.1 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [141-guide.png](141-guide.png) | 643.3 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [142-guide.png](142-guide.png) | 647.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [143-guide.png](143-guide.png) | 651.9 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [144-periodic.png](144-periodic.png) | 655.6 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [145-guide.png](145-guide.png) | 657.1 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [146-guide.png](146-guide.png) | 661.5 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [147-guide.png](147-guide.png) | 670.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [148-guide.png](148-guide.png) | 674.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [149-guide.png](149-guide.png) | 679.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [150-guide.png](150-guide.png) | 683.7 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [151-periodic.png](151-periodic.png) | 685.9 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [152-guide.png](152-guide.png) | 688.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [153-guide.png](153-guide.png) | 694.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [154-guide.png](154-guide.png) | 701.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [155-guide.png](155-guide.png) | 707.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [156-guide.png](156-guide.png) | 712.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [157-periodic.png](157-periodic.png) | 716 | periodic | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [158-guide.png](158-guide.png) | 718.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [159-guide.png](159-guide.png) | 722.9 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [160-guide.png](160-guide.png) | 728.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [161-guide.png](161-guide.png) | 744.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [162-periodic.png](162-periodic.png) | 746.3 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [163-guide.png](163-guide.png) | 749.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [164-guide.png](164-guide.png) | 753.6 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [165-guide.png](165-guide.png) | 757.6 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [166-guide.png](166-guide.png) | 761.9 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [167-guide.png](167-guide.png) | 765.9 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [168-guide.png](168-guide.png) | 770.3 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [169-guide.png](169-guide.png) | 775 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [170-periodic.png](170-periodic.png) | 777 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [171-guide.png](171-guide.png) | 782 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [172-guide.png](172-guide.png) | 787.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [173-guide.png](173-guide.png) | 791.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [174-guide.png](174-guide.png) | 796.3 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [175-guide.png](175-guide.png) | 800.6 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [176-guide.png](176-guide.png) | 804.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [177-periodic.png](177-periodic.png) | 807.5 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [178-guide.png](178-guide.png) | 811.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [179-guide.png](179-guide.png) | 815.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [180-guide.png](180-guide.png) | 824.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [181-guide.png](181-guide.png) | 828.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [182-guide.png](182-guide.png) | 833 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [183-periodic.png](183-periodic.png) | 837.8 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [184-guide.png](184-guide.png) | 840.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [185-guide.png](185-guide.png) | 844.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [186-guide.png](186-guide.png) | 848.7 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [187-guide.png](187-guide.png) | 852.9 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [188-guide.png](188-guide.png) | 857.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [189-guide.png](189-guide.png) | 861.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [190-guide.png](190-guide.png) | 865.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [191-periodic.png](191-periodic.png) | 868.2 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [192-guide.png](192-guide.png) | 870 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [193-guide.png](193-guide.png) | 874 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [194-guide.png](194-guide.png) | 878.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [195-guide.png](195-guide.png) | 884 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [196-guide.png](196-guide.png) | 888.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [197-guide.png](197-guide.png) | 892.4 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [198-guide.png](198-guide.png) | 898.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [199-periodic.png](199-periodic.png) | 899.9 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [200-guide.png](200-guide.png) | 902.4 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [201-guide.png](201-guide.png) | 907.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [202-guide.png](202-guide.png) | 913.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [203-guide.png](203-guide.png) | 917.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [204-guide.png](204-guide.png) | 922.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [205-guide.png](205-guide.png) | 927.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [206-periodic.png](206-periodic.png) | 930 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [207-guide.png](207-guide.png) | 933.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [208-guide.png](208-guide.png) | 937.5 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [209-guide.png](209-guide.png) | 942.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [210-guide.png](210-guide.png) | 946.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [211-guide.png](211-guide.png) | 954.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [212-periodic.png](212-periodic.png) | 960.1 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [213-guide.png](213-guide.png) | 962.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [214-guide.png](214-guide.png) | 966.7 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [215-guide.png](215-guide.png) | 975.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [216-guide.png](216-guide.png) | 980 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [217-guide.png](217-guide.png) | 984.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [218-guide.png](218-guide.png) | 988.5 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [219-periodic.png](219-periodic.png) | 990.2 | periodic | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [220-guide.png](220-guide.png) | 992.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [221-guide.png](221-guide.png) | 998 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [222-guide.png](222-guide.png) | 1002.2 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [223-guide.png](223-guide.png) | 1011.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [224-guide.png](224-guide.png) | 1015.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [225-guide.png](225-guide.png) | 1019.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [226-periodic.png](226-periodic.png) | 1021.6 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [227-guide.png](227-guide.png) | 1023.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [228-guide.png](228-guide.png) | 1028 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [229-guide.png](229-guide.png) | 1040.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [230-guide.png](230-guide.png) | 1047.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [231-periodic.png](231-periodic.png) | 1052.2 | periodic | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [232-guide.png](232-guide.png) | 1054.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [233-guide.png](233-guide.png) | 1063.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [234-guide.png](234-guide.png) | 1078.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [235-periodic.png](235-periodic.png) | 1082.7 | periodic | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [236-guide.png](236-guide.png) | 1084 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [237-guide.png](237-guide.png) | 1088.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [238-guide.png](238-guide.png) | 1092.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [239-guide.png](239-guide.png) | 1097.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [240-guide.png](240-guide.png) | 1101.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [241-guide.png](241-guide.png) | 1106.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [242-guide.png](242-guide.png) | 1110.6 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [243-guide.png](243-guide.png) | 1117.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [244-guide.png](244-guide.png) | 1126.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [245-guide.png](245-guide.png) | 1131.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [246-guide.png](246-guide.png) | 1136 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [247-guide.png](247-guide.png) | 1142.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [248-guide.png](248-guide.png) | 1147.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [249-guide.png](249-guide.png) | 1153.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [250-guide.png](250-guide.png) | 1157.7 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [251-guide.png](251-guide.png) | 1163 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [252-guide.png](252-guide.png) | 1171 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [253-guide.png](253-guide.png) | 1176.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [254-guide.png](254-guide.png) | 1180.9 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [255-guide.png](255-guide.png) | 1191.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [256-guide.png](256-guide.png) | 1195.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [257-guide.png](257-guide.png) | 1200.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [258-guide.png](258-guide.png) | 1204.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [259-guide.png](259-guide.png) | 1208.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [260-guide.png](260-guide.png) | 1213.4 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [261-guide.png](261-guide.png) | 1217.9 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [262-guide.png](262-guide.png) | 1222.6 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [263-guide.png](263-guide.png) | 1230.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [264-guide.png](264-guide.png) | 1234.7 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [265-guide.png](265-guide.png) | 1239.4 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [266-guide.png](266-guide.png) | 1244.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [267-guide.png](267-guide.png) | 1248.9 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [268-guide.png](268-guide.png) | 1258.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [269-guide.png](269-guide.png) | 1262.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [270-guide.png](270-guide.png) | 1267.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [271-guide.png](271-guide.png) | 1273 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [272-guide.png](272-guide.png) | 1278.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [273-guide.png](273-guide.png) | 1288.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [274-guide.png](274-guide.png) | 1294.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [275-guide.png](275-guide.png) | 1298.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [276-guide.png](276-guide.png) | 1305.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [277-guide.png](277-guide.png) | 1309.3 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [278-guide.png](278-guide.png) | 1321 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [279-guide.png](279-guide.png) | 1325 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [280-guide.png](280-guide.png) | 1329.2 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [281-guide.png](281-guide.png) | 1333.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [282-guide.png](282-guide.png) | 1337.7 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [283-guide.png](283-guide.png) | 1347.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [284-guide.png](284-guide.png) | 1351.8 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [285-guide.png](285-guide.png) | 1361.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [286-guide.png](286-guide.png) | 1371.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [287-guide.png](287-guide.png) | 1375.5 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [288-guide.png](288-guide.png) | 1379.7 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [289-guide.png](289-guide.png) | 1385.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [290-guide.png](290-guide.png) | 1389.2 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [291-guide.png](291-guide.png) | 1393.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [292-guide.png](292-guide.png) | 1398.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [293-guide.png](293-guide.png) | 1404.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [294-guide.png](294-guide.png) | 1408.8 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [295-guide.png](295-guide.png) | 1413.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [296-guide.png](296-guide.png) | 1425.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [297-guide.png](297-guide.png) | 1429.5 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [298-guide.png](298-guide.png) | 1434.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
| [299-guide.png](299-guide.png) | 1439 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
| [300-guide.png](300-guide.png) | 1446 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1450.4 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1456.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1465.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1469.7 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1476.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1480.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1494.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1498.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1503 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1512.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1522.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1526.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1534.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1539.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1543.9 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1548.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1552.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1557.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1561.5 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1572.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1577.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1582.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1586.4 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1590.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1594.7 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1600.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1606.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1610.7 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1615.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1623 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1627.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1632.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1637.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1641.8 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1649 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1653.2 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1660.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1675.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1679.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1683.9 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1688 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1692.1 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1699.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1704.3 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1708.3 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1715.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1725 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1730.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1738.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1742.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1751.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1761.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1765.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1771.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1777.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1782 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1791.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1796.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1805.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1816 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1820.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1829.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1842.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1847.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1851.5 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1855.7 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1859.8 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1864.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1868.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1872.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1877.3 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1882.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1887.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1893.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1905 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1909.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1914.6 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1924.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1928.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1939.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1944.1 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1948.5 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1953.1 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1961.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1971.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1979 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1986.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 1991.3 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 1996.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2011.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2016.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2020.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2029 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2041.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2045.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2055.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2062.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2069.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2074.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2078.5 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2086.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2091.1 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2095.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2105.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2111.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2121.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2126.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2141.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2149.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2160.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2165.2 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2173.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2177.2 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2181.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2187.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2197.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2203.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2210.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2216.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2221.5 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2230.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2235 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2242.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2246.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2250.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2259.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2271.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2281.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2286.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2297.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2301.7 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2313.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2319.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2328.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2333.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2341.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2349.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2360 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2364.4 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2369.2 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2378 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2382.1 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2387.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2391.4 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2400.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2405.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2410.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2416.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2421.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2426.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2431 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2439.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2456 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2460.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2467.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2478.1 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2482.3 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2491.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2500.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2504.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2514.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2518.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2527.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2531.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2538 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2542.3 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2546.4 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2551.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2556.3 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2560.5 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2565.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2577.9 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2582.1 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2593.6 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2598.5 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2608.7 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2613.2 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2617.6 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2622.2 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2626.8 | guide | salt_reading_rooms | Push the block onto the pressure plate in the Salt Reading Rooms. |
|  | 2637.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2648.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2657.8 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |
|  | 2664.3 | guide | salt_reading_rooms | Open the chest in the Salt Reading Rooms to get the Brass Key. |

## Travel

| From | To | Tiles by route | How | Sim s | Ridden s | On foot s | Tiles/s | Crashes | Skids | Condition | Reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 26.5,39.5 | the way to the Salt Reading Rooms | 41 | on foot | 12.7 | 0 | 8.2 | 3.2 | 0 | 0 |  | no |
| 27.5,51.5 | the pressure plate | 65 | on foot | 57.1 | 0 | 54.9 | 1.1 | 0 | 0 |  | yes |
| 23.1,17.3 | the pressure plate | 22 | on foot | 1.2 | 0 | 0 | 18.3 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 2 | on foot | 3.9 | 0 | 1.6 | 0.5 | 0 | 0 |  | yes |
| 24.2,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.4 | 3.8 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 2 | on foot | 1.3 | 0 | 0 | 1.5 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 11.1 | 0 | 7.2 | 1.5 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 1.8 | 0 | 0 | 1.1 | 0 | 0 |  | no |
| 21.1,18.7 | the chest | 2 | on foot | 1.9 | 0 | 0 | 1.1 | 0 | 0 |  | no |
| 23,18.7 | the pressure plate | 2 | on foot | 1.6 | 0 | 1.3 | 1.3 | 0 | 0 |  | yes |
| 22.1,18.7 | the chest | 19 | on foot | 0.6 | 0 | 0 | 31.7 | 0 | 0 |  | no |
| 25.9,18.7 | the pressure plate | 4 | on foot | 0.9 | 0 | 0.5 | 4.4 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 21 | on foot | 2.1 | 0 | 0 | 10.0 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 21 | on foot | 8.9 | 0 | 6.6 | 2.4 | 0 | 0 |  | yes |
| 24.5,18.7 | the pressure plate | 3 | on foot | 2.2 | 0 | 1.9 | 1.4 | 0 | 0 |  | yes |
| 21.4,18.7 | the chest | 2 | on foot | 1.9 | 0 | 0 | 1.1 | 0 | 0 |  | no |
| 21.4,18.7 | the chest | 2 | on foot | 1.2 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 21,18.7 | the chest | 1 | on foot | 0.7 | 0 | 0 | 1.4 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 11 | 0 | 8.6 | 1.5 | 0 | 0 |  | yes |
| 24.5,18.7 | the pressure plate | 3 | on foot | 4.2 | 0 | 2.4 | 0.7 | 0 | 0 |  | yes |
| 21.9,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 21.8,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.5,18.7 | the pressure plate | 2 | on foot | 4.4 | 0 | 0.4 | 0.5 | 0 | 0 |  | yes |
| 23.3,18.7 | the pressure plate | 22 | on foot | 2.1 | 0 | 0 | 10.5 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 21.9,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 23.6,18.7 | the pressure plate | 21 | on foot | 7.4 | 0 | 0 | 2.8 | 0 | 0 |  | yes |
| 24.2,18.7 | the pressure plate | 3 | on foot | 4.6 | 0 | 4.3 | 0.7 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 2 | on foot | 1.2 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 11.9 | 0 | 5.9 | 1.4 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 2 | on foot | 0.7 | 0 | 0.4 | 2.9 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 17 | on foot | 0.8 | 0 | 0.5 | 21.3 | 0 | 0 |  | no |
| 23.9,18.7 | the pressure plate | 16 | on foot | 2.2 | 0 | 0 | 7.3 | 0 | 0 |  | yes |
| 24.2,18.7 | the pressure plate | 3 | on foot | 5.4 | 0 | 3.8 | 0.6 | 0 | 0 |  | yes |
| 23.3,18.7 | the pressure plate | 2 | on foot | 0.8 | 0 | 0.4 | 2.5 | 0 | 0 |  | yes |
| 24.4,18.7 | the pressure plate | 3 | on foot | 0.7 | 0 | 0.4 | 4.3 | 0 | 0 |  | yes |
| 21.5,18.7 | the chest | 2 | on foot | 1.8 | 0 | 0 | 1.1 | 0 | 0 |  | no |
| 21.2,18.7 | the chest | 1 | on foot | 1.3 | 0 | 0 | 0.8 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 7.9 | 0 | 6.1 | 2.2 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 2 | on foot | 3.9 | 0 | 0.4 | 0.5 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 24.4,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.4 | 3.8 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 2.6 | 0 | 0 | 0.8 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 8.3 | 0 | 4.2 | 2.0 | 0 | 0 |  | yes |
| 23.1,18.7 | the pressure plate | 22 | on foot | 1 | 0 | 0 | 22.0 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 2 | on foot | 4.3 | 0 | 0.5 | 0.5 | 0 | 0 |  | yes |
| 22.7,18.7 | the pressure plate | 21 | on foot | 8.4 | 0 | 6.5 | 2.5 | 0 | 0 |  | yes |
| 23.9,18.7 | the pressure plate | 2 | on foot | 1.7 | 0 | 1.4 | 1.2 | 0 | 0 |  | yes |
| 22,18.7 | the chest | 20 | on foot | 1.9 | 0 | 0 | 10.5 | 0 | 0 |  | no |
| 25.3,18.7 | the pressure plate | 4 | on foot | 6.8 | 0 | 2.7 | 0.6 | 0 | 0 |  | yes |
| 21.8,18.7 | the chest | 2 | on foot | 1.6 | 0 | 0 | 1.3 | 0 | 0 |  | no |
| 24.5,18.7 | the pressure plate | 3 | on foot | 0.7 | 0 | 0.3 | 4.3 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 2 | on foot | 1.2 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 12.1 | 0 | 6.2 | 1.4 | 0 | 0 |  | yes |
| 24.2,18.7 | the pressure plate | 3 | on foot | 4.4 | 0 | 4.1 | 0.7 | 0 | 0 |  | yes |
| 21.4,18.7 | the chest | 2 | on foot | 2.1 | 0 | 0 | 1.0 | 0 | 0 |  | no |
| 22.8,18.7 | the pressure plate | 1 | on foot | 6.9 | 0 | 2.9 | 0.1 | 0 | 0 |  | yes |
| 21.5,18.7 | the chest | 20 | on foot | 1.7 | 0 | 0 | 11.8 | 0 | 0 |  | no |
| 21.2,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.5,18.7 | the pressure plate | 21 | on foot | 6.8 | 0 | 6.4 | 3.1 | 0 | 0 |  | yes |
| 23.3,18.7 | the pressure plate | 2 | on foot | 9.3 | 0 | 3.1 | 0.2 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 22 | on foot | 3.6 | 0 | 0 | 6.1 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 2 | on foot | 1.8 | 0 | 0 | 1.1 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 1 | on foot | 6.8 | 0 | 0.9 | 0.1 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 2 | on foot | 2.1 | 0 | 1.6 | 1.0 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 3 | on foot | 2.5 | 0 | 0 | 1.2 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 1 | on foot | 1.2 | 0 | 0.8 | 0.8 | 0 | 0 |  | yes |
| 24.7,18.7 | the pressure plate | 3 | on foot | 7.9 | 0 | 1.8 | 0.4 | 0 | 0 |  | yes |
| 22.9,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 24.4,18.7 | the pressure plate | 3 | on foot | 3.6 | 0 | 1.8 | 0.8 | 0 | 0 |  | yes |
| 22.9,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 22.8,18.7 | the pressure plate | 22 | on foot | 3.3 | 0 | 0 | 6.7 | 0 | 0 |  | yes |
| 22.9,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 22 | on foot | 1.8 | 0 | 0 | 12.2 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.8,18.7 | the pressure plate | 2 | on foot | 5.5 | 0 | 5.2 | 0.4 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 22 | on foot | 2.3 | 0 | 0 | 9.6 | 0 | 0 |  | yes |
| 24.1,18.7 | the pressure plate | 3 | on foot | 1.6 | 0 | 1.3 | 1.9 | 0 | 0 |  | yes |
| 24.7,18.7 | the pressure plate | 3 | on foot | 4.7 | 0 | 0.5 | 0.6 | 0 | 0 |  | yes |
| 21.7,18.7 | the chest | 1 | on foot | 1.7 | 0 | 0 | 0.6 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 22 | on foot | 10.1 | 0 | 8.1 | 2.2 | 0 | 0 |  | yes |
| 23.9,18.7 | the pressure plate | 2 | on foot | 18 | 0 | 16.1 | 0.1 | 0 | 0 |  | yes |
| 22.7,18.7 | the pressure plate | 22 | on foot | 12.3 | 0 | 12 | 1.8 | 0 | 0 |  | yes |
| 23.5,18.7 | the pressure plate | 2 | on foot | 24.3 | 0 | 22.6 | 0.1 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 2 | on foot | 4.9 | 0 | 4.5 | 0.4 | 0 | 0 |  | yes |
| 21.6,18.7 | the chest | 1 | on foot | 1.8 | 0 | 0 | 0.6 | 0 | 0 |  | no |
| 21,18.7 | the chest | 17 | on foot | 0.9 | 0 | 0.5 | 18.9 | 0 | 0 |  | no |
| 24.8,18.7 | the pressure plate | 3 | on foot | 3.2 | 0 | 0.5 | 0.9 | 0 | 0 |  | yes |
| 23.5,18.7 | the pressure plate | 2 | on foot | 4.2 | 0 | 0.4 | 0.5 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 2 | on foot | 4.2 | 0 | 0.4 | 0.5 | 0 | 0 |  | yes |
| 22.8,18.7 | the pressure plate | 22 | on foot | 1.8 | 0 | 0 | 12.2 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 1 | on foot | 0.9 | 0 | 0 | 1.1 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 22 | on foot | 8.8 | 0 | 1.4 | 2.5 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 2 | on foot | 4.3 | 0 | 0.5 | 0.5 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 2 | on foot | 4.5 | 0 | 0.4 | 0.4 | 0 | 0 |  | yes |
| 21.4,18.7 | the chest | 2 | on foot | 1.1 | 0 | 0 | 1.8 | 0 | 0 |  | no |
| 22.8,18.7 | the pressure plate | 1 | on foot | 3.4 | 0 | 1.7 | 0.3 | 0 | 0 |  | yes |
| 23.1,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 22.8,18.7 | the pressure plate | 21 | on foot | 6.9 | 0 | 0 | 3.0 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 21 | on foot | 1.3 | 0 | 0 | 16.2 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 2 | on foot | 0.8 | 0 | 0.4 | 2.5 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 1 | on foot | 1.9 | 0 | 0 | 0.5 | 0 | 0 |  | no |
| 23.3,18.7 | the pressure plate | 2 | on foot | 3.7 | 0 | 2 | 0.5 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.7,18.7 | the pressure plate | 2 | on foot | 0.7 | 0 | 0.4 | 2.9 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 1 | on foot | 0.7 | 0 | 0 | 1.4 | 0 | 0 |  | no |
| 22.9,18.7 | the pressure plate | 21 | on foot | 1.9 | 0 | 0 | 11.1 | 0 | 0 |  | yes |
| 23.1,18.7 | the pressure plate | 21 | on foot | 2.1 | 0 | 0 | 10.0 | 0 | 0 |  | yes |
| 24,18.7 | the pressure plate | 3 | on foot | 1.7 | 0 | 1.4 | 1.8 | 0 | 0 |  | yes |
| 22.1,18.7 | the chest | 19 | on foot | 0.6 | 0 | 0 | 31.7 | 0 | 0 |  | no |
| 25.5,18.7 | the pressure plate | 4 | on foot | 2.4 | 0 | 0.5 | 1.7 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 21 | on foot | 2.9 | 0 | 0 | 7.2 | 0 | 0 |  | yes |
| 24.3,18.7 | the pressure plate | 3 | on foot | 2.1 | 0 | 1.7 | 1.4 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 2 | on foot | 2.1 | 0 | 0 | 1.0 | 0 | 0 |  | no |
| 22.9,18.7 | the pressure plate | 1 | on foot | 5.1 | 0 | 4.8 | 0.2 | 0 | 0 |  | yes |
| 24,18.7 | the pressure plate | 3 | on foot | 4.6 | 0 | 4.2 | 0.7 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 17 | on foot | 0.9 | 0 | 0.5 | 18.9 | 0 | 0 |  | no |
| 24.5,18.7 | the pressure plate | 3 | on foot | 8.2 | 0 | 8 | 0.4 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 21.3,18.7 | the chest | 1 | on foot | 1.9 | 0 | 0 | 0.5 | 0 | 0 |  | no |
| 23.2,18.7 | the pressure plate | 2 | on foot | 14.1 | 0 | 8.3 | 0.1 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 2 | on foot | 2.1 | 0 | 1.7 | 1.0 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 2 | on foot | 2 | 0 | 0 | 1.0 | 0 | 0 |  | no |
| 22.9,18.7 | the pressure plate | 1 | on foot | 1.6 | 0 | 1.3 | 0.6 | 0 | 0 |  | yes |
| 24.7,18.7 | the pressure plate | 3 | on foot | 0.7 | 0 | 0.4 | 4.3 | 0 | 0 |  | yes |
| 22,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.7,18.7 | the pressure plate | 2 | on foot | 4.7 | 0 | 4.4 | 0.4 | 0 | 0 |  | yes |
| 24.9,18.7 | the pressure plate | 3 | on foot | 7.2 | 0 | 0.4 | 0.4 | 0 | 0 |  | yes |
| 22.4,18.7 | the pressure plate | 22 | on foot | 6.9 | 0 | 6.5 | 3.2 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 21 | on foot | 2 | 0 | 0 | 10.5 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 7.1 | 0 | 3.5 | 3.1 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 21 | on foot | 2 | 0 | 0 | 10.5 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 21 | on foot | 3.6 | 0 | 0 | 5.8 | 0 | 0 |  | yes |
| 24.3,18.7 | the pressure plate | 3 | on foot | 5.1 | 0 | 4.7 | 0.6 | 0 | 0 |  | yes |
| 21.5,18.7 | the chest | 3 | on foot | 0.6 | 0 | 0 | 5.0 | 0 | 0 |  | no |
| 21.8,18.7 | the chest | 2 | on foot | 1.7 | 0 | 0 | 1.2 | 0 | 0 |  | no |
| 23.1,18.7 | the pressure plate | 2 | on foot | 2.4 | 0 | 2 | 0.8 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 2 | on foot | 1.9 | 0 | 0 | 1.1 | 0 | 0 |  | no |
| 21.1,18.7 | the chest | 17 | on foot | 0.8 | 0 | 0.5 | 21.3 | 0 | 0 |  | no |
| 23.9,18.7 | the pressure plate | 16 | on foot | 1.3 | 0 | 0 | 12.3 | 0 | 0 |  | yes |
| 22,18.7 | the chest | 2 | on foot | 1.6 | 0 | 0 | 1.3 | 0 | 0 |  | no |
| 24.1,18.7 | the pressure plate | 3 | on foot | 1.5 | 0 | 1.2 | 2.0 | 0 | 0 |  | yes |
| 25.1,18.7 | the pressure plate | 4 | on foot | 8.5 | 0 | 8.2 | 0.5 | 0 | 0 |  | yes |
| 22.1,18.7 | the chest | 19 | on foot | 3.2 | 0 | 0 | 5.9 | 0 | 0 |  | no |
| 25.5,18.7 | the pressure plate | 4 | on foot | 0.7 | 0 | 0.4 | 5.7 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 21.8,18.7 | the chest | 2 | on foot | 1.8 | 0 | 0 | 1.1 | 0 | 0 |  | no |
| 22.4,18.7 | the pressure plate | 22 | on foot | 8.4 | 0 | 6.8 | 2.6 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 22 | on foot | 2.1 | 0 | 0 | 10.5 | 0 | 0 |  | yes |
| 22,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.7,18.7 | the pressure plate | 21 | on foot | 2.2 | 0 | 0 | 9.5 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 2 | on foot | 10.7 | 0 | 10.3 | 0.2 | 0 | 0 |  | yes |
| 22,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.8,18.7 | the pressure plate | 2 | on foot | 3.6 | 0 | 2 | 0.6 | 0 | 0 |  | yes |
| 22.5,18.7 | the pressure plate | 21 | on foot | 5.8 | 0 | 1.9 | 3.6 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 2 | on foot | 6.6 | 0 | 6.2 | 0.3 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 21 | on foot | 2 | 0 | 0 | 10.5 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 2 | on foot | 5.9 | 0 | 5.6 | 0.3 | 0 | 0 |  | yes |
| 24.5,18.7 | the pressure plate | 3 | on foot | 0.7 | 0 | 0.4 | 4.3 | 0 | 0 |  | yes |
| 21.5,18.7 | the chest | 2 | on foot | 1.5 | 0 | 0 | 1.3 | 0 | 0 |  | no |
| 23.2,18.7 | the pressure plate | 2 | on foot | 6.3 | 0 | 5.9 | 0.3 | 0 | 0 |  | yes |
| 24.4,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.4 | 3.8 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 13.9 | 0 | 7.2 | 1.2 | 0 | 0 |  | yes |
| 22,18.7 | the chest | 20 | on foot | 1.6 | 0 | 0 | 12.5 | 0 | 0 |  | no |
| 23.1,18.7 | the pressure plate | 22 | on foot | 1.9 | 0 | 0 | 11.6 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 22 | on foot | 1 | 0 | 0 | 22.0 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 2 | on foot | 0.7 | 0 | 0.4 | 2.9 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 1 | on foot | 2 | 0 | 0 | 0.5 | 0 | 0 |  | no |
| 23.2,18.7 | the pressure plate | 2 | on foot | 6 | 0 | 5.6 | 0.3 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 22 | on foot | 2.1 | 0 | 0.4 | 10.5 | 0 | 0 |  | no |
| 25.1,18.7 | the pressure plate | 4 | on foot | 2.3 | 0 | 1.9 | 1.7 | 0 | 0 |  | yes |
| 21.3,18.7 | the chest | 3 | on foot | 1.6 | 0 | 0 | 1.9 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 1 | on foot | 1.6 | 0 | 1.2 | 0.6 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 21.3,18.7 | the chest | 1 | on foot | 1.8 | 0 | 0 | 0.6 | 0 | 0 |  | no |
| 21.9,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.7,18.7 | the pressure plate | 2 | on foot | 12.4 | 0 | 11.9 | 0.2 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 17 | on foot | 0.9 | 0 | 0.6 | 18.9 | 0 | 0 |  | no |
| 24.4,18.7 | the pressure plate | 3 | on foot | 7.5 | 0 | 1.4 | 0.4 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 2 | on foot | 2 | 0 | 1.6 | 1.0 | 0 | 0 |  | yes |
| 21.5,18.7 | the chest | 2 | on foot | 1.6 | 0 | 0 | 1.3 | 0 | 0 |  | no |
| 23.4,18.7 | the pressure plate | 2 | on foot | 2.4 | 0 | 1.9 | 0.8 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 17 | on foot | 2 | 0 | 0.5 | 8.5 | 0 | 0 |  | no |
| 24.8,18.7 | the pressure plate | 3 | on foot | 2.2 | 0 | 1.8 | 1.4 | 0 | 0 |  | yes |
| 22.8,18.7 | the pressure plate | 22 | on foot | 1.6 | 0 | 0 | 13.8 | 0 | 0 |  | yes |
| 21.9,18.7 | the chest | 2 | on foot | 1.8 | 0 | 0 | 1.1 | 0 | 0 |  | no |
| 23.6,18.7 | the pressure plate | 21 | on foot | 3.6 | 0 | 0 | 5.8 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 2 | on foot | 4.4 | 0 | 0.4 | 0.5 | 0 | 0 |  | yes |
| 22.4,18.7 | the pressure plate | 22 | on foot | 8.6 | 0 | 6.6 | 2.6 | 0 | 0 |  | yes |
| 24,18.7 | the pressure plate | 3 | on foot | 5.9 | 0 | 1.7 | 0.5 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 20 | on foot | 1.4 | 0 | 0 | 14.3 | 0 | 0 |  | no |
| 21.3,18.7 | the chest | 2 | on foot | 1.3 | 0 | 0 | 1.5 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 1.6 | 0 | 1.3 | 10.6 | 0 | 0 |  | yes |
| 21.9,18.7 | the chest | 1 | on foot | 1.8 | 0 | 0 | 0.6 | 0 | 0 |  | no |
| 23.8,18.7 | the pressure plate | 21 | on foot | 2 | 0 | 0 | 10.5 | 0 | 0 |  | yes |
| 24.2,18.7 | the pressure plate | 3 | on foot | 6.7 | 0 | 2.4 | 0.4 | 0 | 0 |  | yes |
| 22,18.7 | the chest | 3 | on foot | 1.4 | 0 | 0 | 2.1 | 0 | 0 |  | no |
| 21.2,18.7 | the chest | 22 | on foot | 1.9 | 0 | 0.4 | 11.6 | 0 | 0 |  | no |
| 24.7,18.7 | the pressure plate | 3 | on foot | 2.3 | 0 | 1.8 | 1.3 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 3 | on foot | 0.6 | 0 | 0 | 5.0 | 0 | 0 |  | no |
| 22.9,18.7 | the pressure plate | 17 | on foot | 1.9 | 0 | 0 | 8.9 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 2 | on foot | 17.5 | 0 | 17 | 0.1 | 0 | 0 |  | yes |
| 21.4,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23,18.7 | the pressure plate | 22 | on foot | 2.3 | 0 | 0 | 9.6 | 0 | 0 |  | yes |
| 24.1,18.7 | the pressure plate | 3 | on foot | 1.7 | 0 | 1.4 | 1.8 | 0 | 0 |  | yes |
| 24.8,18.7 | the pressure plate | 3 | on foot | 0.7 | 0 | 0.4 | 4.3 | 0 | 0 |  | yes |
| 23.3,18.7 | the pressure plate | 21 | on foot | 2 | 0 | 0 | 10.5 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 21 | on foot | 1.9 | 0 | 0 | 11.1 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 22,18.7 | the chest | 2 | on foot | 1.6 | 0 | 0 | 1.3 | 0 | 0 |  | no |
| 23.2,18.7 | the pressure plate | 21 | on foot | 1.1 | 0 | 0 | 19.1 | 0 | 0 |  | yes |
| 23.5,18.7 | the pressure plate | 21 | on foot | 2.4 | 0 | 0 | 8.8 | 0 | 0 |  | yes |
| 22,18.7 | the chest | 2 | on foot | 1.7 | 0 | 0 | 1.2 | 0 | 0 |  | no |
| 24.5,18.7 | the pressure plate | 3 | on foot | 3.7 | 0 | 3.3 | 0.8 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 21 | on foot | 2.1 | 0 | 0 | 10.0 | 0 | 0 |  | yes |
| 23.3,18.7 | the pressure plate | 2 | on foot | 4 | 0 | 0.4 | 0.5 | 0 | 0 |  | yes |
| 23.1,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 22 | on foot | 1.9 | 0 | 0 | 11.6 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 2 | on foot | 8.3 | 0 | 1.7 | 0.2 | 0 | 0 |  | yes |
| 24.3,18.7 | the pressure plate | 3 | on foot | 6.1 | 0 | 5.8 | 0.5 | 0 | 0 |  | yes |
| 24.4,18.7 | the pressure plate | 3 | on foot | 11.4 | 0 | 5.7 | 0.3 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 2 | on foot | 4.2 | 0 | 0.5 | 0.5 | 0 | 0 |  | yes |
| 22.5,18.7 | the pressure plate | 21 | on foot | 6.5 | 0 | 4.8 | 3.2 | 0 | 0 |  | yes |
| 24,18.7 | the pressure plate | 2 | on foot | 0.8 | 0 | 0.4 | 2.5 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 21.2,18.7 | the chest | 1 | on foot | 1.7 | 0 | 0 | 0.6 | 0 | 0 |  | no |
| 22.4,18.7 | the pressure plate | 17 | on foot | 8.2 | 0 | 6.5 | 2.1 | 0 | 0 |  | yes |
| 23.5,18.7 | the pressure plate | 21 | on foot | 1.1 | 0 | 0 | 19.1 | 0 | 0 |  | yes |
| 21.9,18.7 | the chest | 2 | on foot | 1.5 | 0 | 0 | 1.3 | 0 | 0 |  | no |
| 24.2,18.7 | the pressure plate | 21 | on foot | 1.1 | 0 | 0 | 19.1 | 0 | 0 |  | yes |
| 23.9,18.7 | the pressure plate | 2 | on foot | 4.5 | 0 | 4.2 | 0.4 | 0 | 0 |  | yes |
| 21.6,18.7 | the chest | 2 | on foot | 1.7 | 0 | 0 | 1.2 | 0 | 0 |  | no |
| 22.8,18.7 | the pressure plate | 22 | on foot | 2 | 0 | 0 | 11.0 | 0 | 0 |  | yes |
| 22.9,18.7 | the pressure plate | 22 | on foot | 1.9 | 0 | 0 | 11.6 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 17 | on foot | 0.8 | 0 | 0.5 | 21.3 | 0 | 0 |  | no |
| 23.9,18.7 | the pressure plate | 2 | on foot | 5.7 | 0 | 1.6 | 0.4 | 0 | 0 |  | yes |
| 21.3,18.7 | the chest | 20 | on foot | 1.8 | 0 | 0 | 11.1 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 22 | on foot | 16.7 | 0 | 10.4 | 1.3 | 0 | 0 |  | yes |
| 22,18.7 | the chest | 2 | on foot | 1.6 | 0 | 0 | 1.3 | 0 | 0 |  | no |
| 24.3,18.7 | the pressure plate | 21 | on foot | 2.1 | 0 | 0 | 10.0 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 21 | on foot | 3.9 | 0 | 0 | 5.4 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 21 | on foot | 10.4 | 0 | 6.9 | 2.0 | 0 | 0 |  | yes |
| 23.5,18.7 | the pressure plate | 2 | on foot | 4.2 | 0 | 0.4 | 0.5 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 2 | on foot | 5.4 | 0 | 0.4 | 0.4 | 0 | 0 |  | yes |
| 22.7,18.7 | the pressure plate | 22 | on foot | 8.1 | 0 | 6.7 | 2.7 | 0 | 0 |  | yes |
| 24.1,18.7 | the pressure plate | 3 | on foot | 2 | 0 | 1.7 | 1.5 | 0 | 0 |  | yes |
| 22.5,18.7 | the pressure plate | 22 | on foot | 6.8 | 0 | 6.4 | 3.2 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 2 | on foot | 3.7 | 0 | 2 | 0.5 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 2 | on foot | 5.6 | 0 | 0.4 | 0.4 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 2 | on foot | 6.9 | 0 | 1.1 | 0.3 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 2 | on foot | 6 | 0 | 0.4 | 0.3 | 0 | 0 |  | yes |
| 24.4,18.7 | the pressure plate | 3 | on foot | 5.3 | 0 | 4.8 | 0.6 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 21.4,18.7 | the chest | 1 | on foot | 1.8 | 0 | 0 | 0.6 | 0 | 0 |  | no |
| 21,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.4,18.7 | the pressure plate | 17 | on foot | 5.7 | 0 | 1.6 | 3.0 | 0 | 0 |  | yes |
| 22.4,18.7 | the pressure plate | 22 | on foot | 7.9 | 0 | 6.2 | 2.8 | 0 | 0 |  | yes |
| 23.5,18.7 | the pressure plate | 2 | on foot | 4.3 | 0 | 0.4 | 0.5 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 2 | on foot | 4.3 | 0 | 0.4 | 0.5 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 21 | on foot | 0.9 | 0 | 0 | 23.3 | 0 | 0 |  | no |
| 22.4,18.7 | the pressure plate | 22 | on foot | 5.3 | 0 | 1.3 | 4.2 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 22 | on foot | 1.2 | 0 | 0 | 18.3 | 0 | 0 |  | yes |
| 24.1,18.7 | the pressure plate | 3 | on foot | 3.5 | 0 | 1.7 | 0.9 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 21 | on foot | 1.9 | 0 | 0 | 11.1 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 21 | on foot | 2.6 | 0 | 0 | 8.1 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 2 | on foot | 1.6 | 0 | 0 | 1.3 | 0 | 0 |  | no |
| 21,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23,18.7 | the pressure plate | 21 | on foot | 2.4 | 0 | 0 | 8.8 | 0 | 0 |  | yes |
| 23.3,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 22.5,18.7 | the pressure plate | 22 | on foot | 6.8 | 0 | 4.8 | 3.2 | 0 | 0 |  | yes |
| 23.9,18.7 | the pressure plate | 22 | on foot | 1.2 | 0 | 0 | 18.3 | 0 | 0 |  | yes |
| 24.3,18.7 | the pressure plate | 3 | on foot | 5.8 | 0 | 1.5 | 0.5 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 20 | on foot | 1.7 | 0 | 0 | 11.8 | 0 | 0 |  | no |
| 22.5,18.7 | the pressure plate | 22 | on foot | 23.1 | 0 | 22.6 | 1.0 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 17 | on foot | 0.8 | 0 | 0.5 | 21.3 | 0 | 0 |  | no |
| 24,18.7 | the pressure plate | 3 | on foot | 3.1 | 0 | 2.7 | 1.0 | 0 | 0 |  | yes |
| 25,18.7 | the pressure plate | 4 | on foot | 0.9 | 0 | 0.5 | 4.4 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 17 | on foot | 2.2 | 0 | 0.6 | 7.7 | 0 | 0 |  | no |
| 24.6,18.7 | the pressure plate | 16 | on foot | 2.7 | 0 | 0 | 5.9 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 3 | on foot | 1.6 | 0 | 0 | 1.9 | 0 | 0 |  | no |
| 23.4,18.7 | the pressure plate | 2 | on foot | 0.7 | 0 | 0.4 | 2.9 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.4,18.7 | the pressure plate | 22 | on foot | 9.4 | 0 | 7.9 | 2.3 | 0 | 0 |  | yes |
| 21.6,18.7 | the chest | 2 | on foot | 1.7 | 0 | 0 | 1.2 | 0 | 0 |  | no |
| 23.7,18.7 | the pressure plate | 2 | on foot | 2.4 | 0 | 2 | 0.8 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 2.6 | 0 | 0 | 0.8 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 1 | on foot | 7.6 | 0 | 3.2 | 0.1 | 0 | 0 |  | yes |
| 21.7,18.7 | the chest | 2 | on foot | 1.3 | 0 | 0 | 1.5 | 0 | 0 |  | no |
| 22.5,18.7 | the pressure plate | 22 | on foot | 8.3 | 0 | 6.4 | 2.7 | 0 | 0 |  | yes |
| 22.9,18.7 | the pressure plate | 22 | on foot | 2 | 0 | 0 | 11.0 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 2 | on foot | 4.2 | 0 | 0.4 | 0.5 | 0 | 0 |  | yes |
| 23.3,18.7 | the pressure plate | 2 | on foot | 4 | 0 | 0.4 | 0.5 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 21 | on foot | 1.9 | 0 | 0 | 11.1 | 0 | 0 |  | yes |
| 22.5,18.7 | the pressure plate | 22 | on foot | 12.4 | 0 | 12.1 | 1.8 | 0 | 0 |  | yes |
| 22.8,18.7 | the pressure plate | 21 | on foot | 2 | 0 | 0 | 10.5 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 23.3,18.7 | the pressure plate | 21 | on foot | 1.8 | 0 | 0 | 11.7 | 0 | 0 |  | yes |
| 23.5,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 21 | on foot | 2 | 0 | 0 | 10.5 | 0 | 0 |  | yes |
| 24,18.7 | the pressure plate | 3 | on foot | 5.2 | 0 | 4.8 | 0.6 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 2 | on foot | 1 | 0 | 0 | 2.0 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 22 | on foot | 13.7 | 0 | 7.9 | 1.6 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 17 | on foot | 2 | 0 | 0.5 | 8.5 | 0 | 0 |  | no |
| 24.8,18.7 | the pressure plate | 3 | on foot | 7 | 0 | 3.1 | 0.4 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 20 | on foot | 1.7 | 0 | 0 | 11.8 | 0 | 0 |  | no |
| 22.5,18.7 | the pressure plate | 21 | on foot | 10.8 | 0 | 6.5 | 1.9 | 0 | 0 |  | yes |
| 21.8,18.7 | the chest | 2 | on foot | 1.5 | 0 | 0 | 1.3 | 0 | 0 |  | no |
| 22.4,18.7 | the pressure plate | 22 | on foot | 8.5 | 0 | 6.6 | 2.6 | 0 | 0 |  | yes |
| 22.5,18.7 | the pressure plate | 22 | on foot | 7 | 0 | 6.5 | 3.1 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 21 | on foot | 2 | 0 | 0 | 10.5 | 0 | 0 |  | yes |
| 21.6,18.7 | the chest | 2 | on foot | 1.8 | 0 | 0 | 1.1 | 0 | 0 |  | no |
| 23.1,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 21.4,18.7 | the chest | 2 | on foot | 1.9 | 0 | 0 | 1.1 | 0 | 0 |  | no |
| 23.2,18.7 | the pressure plate | 2 | on foot | 7 | 0 | 6.5 | 0.3 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 2 | on foot | 2.5 | 0 | 0 | 0.8 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 1 | on foot | 2 | 0 | 1.6 | 0.5 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 22 | on foot | 1.9 | 0 | 0 | 11.6 | 0 | 0 |  | yes |
| 21.6,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 21 | on foot | 1.7 | 0 | 0 | 12.4 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 24.1,18.7 | the pressure plate | 3 | on foot | 5 | 0 | 4.5 | 0.6 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 21.5,18.7 | the chest | 1 | on foot | 2 | 0 | 0 | 0.5 | 0 | 0 |  | no |
| 21.1,18.7 | the chest | 17 | on foot | 1 | 0 | 0.6 | 17.0 | 0 | 0 |  | no |
| 24.5,18.7 | the pressure plate | 3 | on foot | 5 | 0 | 4.7 | 0.6 | 0 | 0 |  | yes |
| 22.5,18.7 | the pressure plate | 21 | on foot | 11.9 | 0 | 7.7 | 1.8 | 0 | 0 |  | yes |
| 21.8,18.7 | the chest | 2 | on foot | 1.6 | 0 | 0 | 1.3 | 0 | 0 |  | no |
| 24.2,18.7 | the pressure plate | 21 | on foot | 1 | 0 | 0 | 21.0 | 0 | 0 |  | yes |
| 24,18.7 | the pressure plate | 21 | on foot | 3.8 | 0 | 0 | 5.5 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 17 | on foot | 0.8 | 0 | 0.5 | 21.3 | 0 | 0 |  | no |
| 23.8,18.7 | the pressure plate | 16 | on foot | 1.1 | 0 | 0 | 14.5 | 0 | 0 |  | yes |
| 22,18.7 | the chest | 2 | on foot | 1.6 | 0 | 0 | 1.3 | 0 | 0 |  | no |
| 24.2,18.7 | the pressure plate | 21 | on foot | 1 | 0 | 0 | 21.0 | 0 | 0 |  | yes |
| 24.1,18.7 | the pressure plate | 3 | on foot | 0.7 | 0 | 0.5 | 4.3 | 0 | 0 |  | yes |
| 22.4,18.7 | the pressure plate | 22 | on foot | 2 | 0 | 1.7 | 11.0 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 2 | on foot | 4.6 | 0 | 0.4 | 0.4 | 0 | 0 |  | yes |
| 24.2,18.7 | the pressure plate | 3 | on foot | 7.4 | 0 | 7 | 0.4 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 1.2 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 9.8 | 0 | 9.4 | 1.7 | 0 | 0 |  | yes |
| 22.4,18.7 | the pressure plate | 22 | on foot | 13.2 | 0 | 12.8 | 1.7 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 21.1,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.5,18.7 | the pressure plate | 17 | on foot | 10.5 | 0 | 8 | 1.6 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 24.3,18.7 | the pressure plate | 3 | on foot | 4.2 | 0 | 3.7 | 0.7 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 2 | on foot | 0.7 | 0 | 0 | 2.9 | 0 | 0 |  | no |
| 22.9,18.7 | the pressure plate | 17 | on foot | 1 | 0 | 0 | 17.0 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 21 | on foot | 6.8 | 0 | 6.4 | 3.1 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 9.3 | 0 | 6.8 | 1.8 | 0 | 0 |  | yes |
| 23.3,18.7 | the pressure plate | 2 | on foot | 3 | 0 | 0.4 | 0.7 | 0 | 0 |  | yes |
| 22.7,18.7 | the pressure plate | 22 | on foot | 7.6 | 0 | 6.5 | 2.9 | 0 | 0 |  | yes |
| 23.9,18.7 | the pressure plate | 2 | on foot | 8.1 | 0 | 7.8 | 0.2 | 0 | 0 |  | yes |
| 21.9,18.7 | the chest | 20 | on foot | 0.6 | 0 | 0 | 33.3 | 0 | 0 |  | no |
| 25.3,18.7 | the pressure plate | 4 | on foot | 0.8 | 0 | 0.4 | 5.0 | 0 | 0 |  | yes |
| 23.1,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 24.2,18.7 | the pressure plate | 3 | on foot | 8.6 | 0 | 8.1 | 0.3 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 22 | on foot | 0.8 | 0 | 0.3 | 27.5 | 0 | 0 |  | no |
| 24.6,18.7 | the pressure plate | 3 | on foot | 0.9 | 0 | 0.6 | 3.3 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 1.3 | 0 | 0 | 1.5 | 0 | 0 |  | no |
| 21.1,18.7 | the chest | 17 | on foot | 0.9 | 0 | 0.5 | 18.9 | 0 | 0 |  | no |
| 24.7,18.7 | the pressure plate | 3 | on foot | 2.7 | 0 | 2.3 | 1.1 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 10.7 | 0 | 10.2 | 1.6 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 17 | on foot | 0.8 | 0 | 0.5 | 21.3 | 0 | 0 |  | no |
| 24,18.7 | the pressure plate | 16 | on foot | 1.3 | 0 | 0 | 12.3 | 0 | 0 |  | yes |
| 24,18.7 | the pressure plate | 3 | on foot | 2 | 0 | 1.7 | 1.5 | 0 | 0 |  | yes |
| 21.5,18.7 | the chest | 2 | on foot | 1.1 | 0 | 0 | 1.8 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 1 | on foot | 1.6 | 0 | 1.3 | 0.6 | 0 | 0 |  | yes |
| 21.3,18.7 | the chest | 2 | on foot | 0.9 | 0 | 0 | 2.2 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 1 | on foot | 4 | 0 | 3.6 | 0.3 | 0 | 0 |  | yes |
| 21.3,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.9,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 21.3,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 21.9,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 21.6,18.7 | the chest | 2 | on foot | 1.1 | 0 | 0 | 1.8 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 22 | on foot | 4.5 | 0 | 4 | 4.9 | 0 | 0 |  | yes |
| 22.9,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 2 | on foot | 2.2 | 0 | 1.7 | 0.9 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 17 | on foot | 0.9 | 0 | 0.5 | 18.9 | 0 | 0 |  | no |
| 24.7,18.7 | the pressure plate | 3 | on foot | 4.8 | 0 | 4.5 | 0.6 | 0 | 0 |  | yes |
| 21.4,18.7 | the chest | 2 | on foot | 1.1 | 0 | 0 | 1.8 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 22 | on foot | 6.4 | 0 | 6 | 3.4 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 2 | on foot | 3 | 0 | 0.4 | 0.7 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 22 | on foot | 0.7 | 0 | 0.4 | 31.4 | 0 | 0 |  | no |
| 23.9,18.7 | the pressure plate | 21 | on foot | 1.2 | 0 | 0 | 17.5 | 0 | 0 |  | yes |
| 23.5,18.7 | the pressure plate | 21 | on foot | 1.1 | 0 | 0 | 19.1 | 0 | 0 |  | yes |
| 24.4,18.7 | the pressure plate | 3 | on foot | 2.6 | 0 | 2.2 | 1.2 | 0 | 0 |  | yes |
| 21.3,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.4,18.7 | the pressure plate | 17 | on foot | 6.8 | 0 | 6.4 | 2.5 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 21 | on foot | 1.2 | 0 | 0 | 17.5 | 0 | 0 |  | yes |
| 24.3,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.4 | 3.8 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.5,18.7 | the pressure plate | 17 | on foot | 5.8 | 0 | 4.8 | 2.9 | 0 | 0 |  | yes |
| 24.1,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.4 | 3.8 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 22 | on foot | 6.7 | 0 | 6.3 | 3.3 | 0 | 0 |  | yes |
| 21.9,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.4,18.7 | the pressure plate | 2 | on foot | 3 | 0 | 0.4 | 0.7 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 24.1,18.7 | the pressure plate | 3 | on foot | 6.1 | 0 | 5.6 | 0.5 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 21.1,18.7 | the chest | 1 | on foot | 1.1 | 0 | 0 | 0.9 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 1 | on foot | 3.5 | 0 | 3.2 | 0.3 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 2 | on foot | 1.1 | 0 | 0 | 1.8 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 22 | on foot | 7.3 | 0 | 4.7 | 3.0 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 17 | on foot | 0.9 | 0 | 0.5 | 18.9 | 0 | 0 |  | no |
| 24.1,18.7 | the pressure plate | 3 | on foot | 2.5 | 0 | 2.1 | 1.2 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 22 | on foot | 6.8 | 0 | 6.4 | 3.2 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 21 | on foot | 7 | 0 | 6.5 | 3.0 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 21 | on foot | 1.1 | 0 | 0 | 19.1 | 0 | 0 |  | yes |
| 24.5,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.5 | 3.8 | 0 | 0 |  | yes |
| 23.3,18.7 | the pressure plate | 2 | on foot | 2.9 | 0 | 0.4 | 0.7 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 8.7 | 0 | 8.4 | 2.5 | 0 | 0 |  | yes |
| 24.8,18.7 | the pressure plate | 3 | on foot | 0.9 | 0 | 0.5 | 3.3 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 17 | on foot | 0.9 | 0 | 0.5 | 18.9 | 0 | 0 |  | no |
| 24.5,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.5 | 3.8 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 8.7 | 0 | 6.3 | 2.5 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 22.4,18.7 | the pressure plate | 17 | on foot | 7.7 | 0 | 6.5 | 2.2 | 0 | 0 |  | yes |
| 24.2,18.7 | the pressure plate | 3 | on foot | 2.5 | 0 | 2.2 | 1.2 | 0 | 0 |  | yes |
| 21.4,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 23.2,18.7 | the pressure plate | 22 | on foot | 2.6 | 0 | 0 | 8.5 | 0 | 0 |  | yes |
| 23.1,18.7 | the pressure plate | 2 | on foot | 3.8 | 0 | 3.5 | 0.5 | 0 | 0 |  | yes |
| 24.9,18.7 | the pressure plate | 3 | on foot | 4.8 | 0 | 4.4 | 0.6 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 21.6,18.7 | the chest | 1 | on foot | 1.1 | 0 | 0 | 0.9 | 0 | 0 |  | no |
| 21.2,18.7 | the chest | 1 | on foot | 1.1 | 0 | 0 | 0.9 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 22 | on foot | 6.7 | 0 | 6.2 | 3.3 | 0 | 0 |  | yes |
| 23.1,18.7 | the pressure plate | 21 | on foot | 1.1 | 0 | 0 | 19.1 | 0 | 0 |  | yes |
| 24.4,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.5 | 3.8 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 7 | 0 | 6.7 | 2.4 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 14.1 | 0 | 13.8 | 1.6 | 0 | 0 |  | yes |
| 25.2,18.7 | the pressure plate | 4 | on foot | 0.8 | 0 | 0.5 | 5.0 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 6.1 | 0 | 3.6 | 3.6 | 0 | 0 |  | yes |
| 23.5,18.7 | the pressure plate | 2 | on foot | 3.1 | 0 | 0.4 | 0.6 | 0 | 0 |  | yes |
| 22.7,18.7 | the pressure plate | 22 | on foot | 10.5 | 0 | 10.1 | 2.1 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 2 | on foot | 0.7 | 0 | 0 | 2.9 | 0 | 0 |  | no |
| 21.6,18.7 | the chest | 2 | on foot | 0.7 | 0 | 0 | 2.9 | 0 | 0 |  | no |
| 23.6,18.7 | the pressure plate | 22 | on foot | 1.3 | 0 | 0 | 16.9 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 2 | on foot | 2.8 | 0 | 2.3 | 0.7 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 17 | on foot | 1 | 0 | 0.5 | 17.0 | 0 | 0 |  | no |
| 25,18.7 | the pressure plate | 4 | on foot | 0.8 | 0 | 0.5 | 5.0 | 0 | 0 |  | yes |
| 23.1,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 24.1,18.7 | the pressure plate | 3 | on foot | 4.3 | 0 | 4 | 0.7 | 0 | 0 |  | yes |
| 22.1,18.7 | the chest | 19 | on foot | 0.6 | 0 | 0 | 31.7 | 0 | 0 |  | no |
| 25.5,18.7 | the pressure plate | 4 | on foot | 0.8 | 0 | 0.5 | 5.0 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 21 | on foot | 1.2 | 0 | 0 | 17.5 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 17 | on foot | 0.6 | 0 | 0 | 28.3 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 1 | on foot | 0.7 | 0 | 0 | 1.4 | 0 | 0 |  | no |
| 23.2,18.7 | the pressure plate | 17 | on foot | 1.3 | 0 | 0 | 13.1 | 0 | 0 |  | yes |
| 24,18.7 | the pressure plate | 3 | on foot | 0.7 | 0 | 0.4 | 4.3 | 0 | 0 |  | yes |
| 21.3,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 21.2,18.7 | the chest | 1 | on foot | 1.3 | 0 | 0 | 0.8 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 1 | on foot | 10.9 | 0 | 10.4 | 0.1 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 2 | on foot | 1.3 | 0 | 0 | 1.5 | 0 | 0 |  | no |
| 22.9,18.7 | the pressure plate | 1 | on foot | 1.8 | 0 | 1.4 | 0.6 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 2 | on foot | 3 | 0 | 0.5 | 0.7 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 24.5,18.7 | the pressure plate | 3 | on foot | 0.7 | 0 | 0.4 | 4.3 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 21 | on foot | 7.9 | 0 | 0 | 2.7 | 0 | 0 |  | yes |
| 21.7,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.7,18.7 | the pressure plate | 2 | on foot | 2.2 | 0 | 1.7 | 0.9 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 17 | on foot | 0.9 | 0 | 0.5 | 18.9 | 0 | 0 |  | no |
| 24.4,18.7 | the pressure plate | 3 | on foot | 4.2 | 0 | 3.8 | 0.7 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 2 | on foot | 1.2 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 6.6 | 0 | 6.2 | 2.6 | 0 | 0 |  | yes |
| 23.5,18.7 | the pressure plate | 21 | on foot | 1.1 | 0 | 0 | 19.1 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 2 | on foot | 3 | 0 | 0.4 | 0.7 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 17 | on foot | 0.8 | 0 | 0.5 | 21.3 | 0 | 0 |  | no |
| 24,18.7 | the pressure plate | 3 | on foot | 0.6 | 0 | 0.4 | 5.0 | 0 | 0 |  | yes |
| 22.5,18.7 | the pressure plate | 22 | on foot | 10.8 | 0 | 10.4 | 2.0 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 17 | on foot | 0.8 | 0 | 0.5 | 21.3 | 0 | 0 |  | no |
| 24,18.7 | the pressure plate | 3 | on foot | 1.9 | 0 | 1.5 | 1.6 | 0 | 0 |  | yes |
| 25.3,18.7 | the pressure plate | 4 | on foot | 1.5 | 0 | 0.5 | 2.7 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 2 | on foot | 5.8 | 0 | 5.5 | 0.3 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 21 | on foot | 8.8 | 0 | 8.3 | 2.4 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 6.9 | 0 | 6.5 | 3.2 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 6.8 | 0 | 6.4 | 3.2 | 0 | 0 |  | yes |
| 21.6,18.7 | the chest | 3 | on foot | 0.6 | 0 | 0 | 5.0 | 0 | 0 |  | no |
| 22.4,18.7 | the pressure plate | 21 | on foot | 6 | 0 | 3.4 | 3.5 | 0 | 0 |  | yes |
| 23.5,18.7 | the pressure plate | 22 | on foot | 1.2 | 0 | 0 | 18.3 | 0 | 0 |  | yes |
| 24.2,18.7 | the pressure plate | 3 | on foot | 0.6 | 0 | 0.3 | 5.0 | 0 | 0 |  | yes |
| 22.9,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 1 | on foot | 1.1 | 0 | 0 | 0.9 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 1 | on foot | 8 | 0 | 7.6 | 0.1 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.4,18.7 | the pressure plate | 17 | on foot | 11.8 | 0 | 11.4 | 1.4 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 2 | on foot | 1.2 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 17 | on foot | 3.3 | 0 | 0 | 5.2 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 21 | on foot | 1.2 | 0 | 0 | 17.5 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 21 | on foot | 1.2 | 0 | 0 | 17.5 | 0 | 0 |  | yes |
| 24.5,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.4 | 3.8 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 9.4 | 0 | 9.1 | 2.3 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.5,18.7 | the pressure plate | 17 | on foot | 9.2 | 0 | 6.5 | 1.8 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 20 | on foot | 0.6 | 0 | 0 | 33.3 | 0 | 0 |  | no |
| 23.8,18.7 | the pressure plate | 2 | on foot | 2.8 | 0 | 2.4 | 0.7 | 0 | 0 |  | yes |
| 21.3,18.7 | the chest | 1 | on foot | 1.1 | 0 | 0 | 0.9 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 22 | on foot | 9.7 | 0 | 9.2 | 2.3 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 3 | on foot | 0.7 | 0 | 0 | 4.3 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 22 | on foot | 2.9 | 0 | 1.8 | 7.6 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 21 | on foot | 1.3 | 0 | 0 | 16.2 | 0 | 0 |  | yes |
| 24,18.7 | the pressure plate | 21 | on foot | 1.2 | 0 | 0 | 17.5 | 0 | 0 |  | yes |
| 23.5,18.7 | the pressure plate | 2 | on foot | 3.1 | 0 | 0.5 | 0.6 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 2 | on foot | 2.6 | 0 | 2.2 | 0.8 | 0 | 0 |  | yes |
| 21.3,18.7 | the chest | 2 | on foot | 1.3 | 0 | 0 | 1.5 | 0 | 0 |  | no |
| 21.1,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.9,18.7 | the pressure plate | 17 | on foot | 0.6 | 0 | 0 | 28.3 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.8,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 22.5,18.7 | the pressure plate | 22 | on foot | 7.3 | 0 | 6.8 | 3.0 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 17 | on foot | 1 | 0 | 0.5 | 17.0 | 0 | 0 |  | no |
| 24.8,18.7 | the pressure plate | 3 | on foot | 2.7 | 0 | 2.3 | 1.1 | 0 | 0 |  | yes |
| 23.1,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 24.4,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.5 | 3.8 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 17 | on foot | 0.9 | 0 | 0.5 | 18.9 | 0 | 0 |  | no |
| 24.3,18.7 | the pressure plate | 3 | on foot | 2.8 | 0 | 2.3 | 1.1 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 7.7 | 0 | 4.9 | 2.2 | 0 | 0 |  | yes |
| 23.5,18.7 | the pressure plate | 2 | on foot | 5.3 | 0 | 0.5 | 0.4 | 0 | 0 |  | yes |
| 23.9,18.7 | the pressure plate | 2 | on foot | 2 | 0 | 1.7 | 1.0 | 0 | 0 |  | yes |
| 22.5,18.7 | the pressure plate | 22 | on foot | 9 | 0 | 8.6 | 2.4 | 0 | 0 |  | yes |
| 21.4,18.7 | the chest | 2 | on foot | 1.2 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.8,18.7 | the pressure plate | 1 | on foot | 3.6 | 0 | 3.2 | 0.3 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 2 | 0 | 1.6 | 11.0 | 0 | 0 |  | yes |
| 22.5,18.7 | the pressure plate | 21 | on foot | 9.8 | 0 | 7.1 | 2.1 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 9.2 | 0 | 8.7 | 2.4 | 0 | 0 |  | yes |
| 21.4,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.5,18.7 | the pressure plate | 22 | on foot | 10.3 | 0 | 9.8 | 2.1 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 21.1,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.4,18.7 | the pressure plate | 17 | on foot | 7.2 | 0 | 6.7 | 2.4 | 0 | 0 |  | yes |
| 22.1,18.7 | the chest | 3 | on foot | 0.6 | 0 | 0 | 5.0 | 0 | 0 |  | no |
| 23.9,18.7 | the pressure plate | 2 | on foot | 2.7 | 0 | 2.3 | 0.7 | 0 | 0 |  | yes |
| 21.7,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.4,18.7 | the pressure plate | 21 | on foot | 1.1 | 0 | 0 | 19.1 | 0 | 0 |  | yes |
| 24.5,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.5 | 3.8 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 2 | on foot | 0.7 | 0 | 0 | 2.9 | 0 | 0 |  | no |
| 22.9,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 1 | on foot | 1.3 | 0 | 0 | 0.8 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 4 | 0 | 1.1 | 4.3 | 0 | 0 |  | yes |
| 22.5,18.7 | the pressure plate | 22 | on foot | 7.4 | 0 | 6.9 | 3.0 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 21.4,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 21.7,18.7 | the chest | 1 | on foot | 1.1 | 0 | 0 | 0.9 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 21 | on foot | 3.4 | 0 | 0 | 6.2 | 0 | 0 |  | yes |
| 24.1,18.7 | the pressure plate | 3 | on foot | 3.8 | 0 | 0.5 | 0.8 | 0 | 0 |  | yes |
| 24.1,18.7 | the pressure plate | 3 | on foot | 1.9 | 0 | 1.6 | 1.6 | 0 | 0 |  | yes |
| 25,18.7 | the pressure plate | 4 | on foot | 0.8 | 0 | 0.4 | 5.0 | 0 | 0 |  | yes |
| 21.9,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.8,18.7 | the pressure plate | 2 | on foot | 15.8 | 0 | 15.3 | 0.1 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 3 | on foot | 1.2 | 0 | 0 | 2.5 | 0 | 0 |  | no |
| 21,18.7 | the chest | 17 | on foot | 0.9 | 0 | 0.5 | 18.9 | 0 | 0 |  | no |
| 24.6,18.7 | the pressure plate | 3 | on foot | 2.2 | 0 | 1.9 | 1.4 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 7 | 0 | 6.5 | 3.1 | 0 | 0 |  | yes |
| 21.4,18.7 | the chest | 2 | on foot | 1.1 | 0 | 0 | 1.8 | 0 | 0 |  | no |
| 21,18.7 | the chest | 17 | on foot | 0.8 | 0 | 0.5 | 21.3 | 0 | 0 |  | no |
| 23.9,18.7 | the pressure plate | 2 | on foot | 1.8 | 0 | 1.4 | 1.1 | 0 | 0 |  | yes |
| 24.9,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.5 | 3.8 | 0 | 0 |  | yes |
| 21.5,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 23.2,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 6.9 | 0 | 6.5 | 3.2 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 2 | on foot | 11.3 | 0 | 11 | 0.2 | 0 | 0 |  | yes |
| 22.1,18.7 | the chest | 19 | on foot | 0.6 | 0 | 0 | 31.7 | 0 | 0 |  | no |
| 25.4,18.7 | the pressure plate | 4 | on foot | 1 | 0 | 0.5 | 4.0 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 7.5 | 0 | 6.4 | 2.9 | 0 | 0 |  | yes |
| 24.3,18.7 | the pressure plate | 3 | on foot | 4.9 | 0 | 2.3 | 0.6 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 22.5,18.7 | the pressure plate | 22 | on foot | 7.2 | 0 | 6.8 | 3.1 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 23.1,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 21.3,18.7 | the chest | 2 | on foot | 1.3 | 0 | 0 | 1.5 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 1 | on foot | 4.4 | 0 | 3.9 | 0.2 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 3 | on foot | 0.6 | 0 | 0 | 5.0 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 6.8 | 0 | 6.4 | 2.5 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 21 | on foot | 1.1 | 0 | 0 | 19.1 | 0 | 0 |  | yes |
| 21.8,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 24.5,18.7 | the pressure plate | 21 | on foot | 0.7 | 0 | 0 | 30.0 | 0 | 0 |  | yes |
| 21.7,18.7 | the chest | 3 | on foot | 0.6 | 0 | 0 | 5.0 | 0 | 0 |  | no |
| 21.8,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 23.5,18.7 | the pressure plate | 21 | on foot | 2.7 | 0 | 0 | 7.8 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 6.7 | 0 | 6.4 | 3.3 | 0 | 0 |  | yes |
| 23.4,18.7 | the pressure plate | 21 | on foot | 1.1 | 0 | 0 | 19.1 | 0 | 0 |  | yes |
| 24.5,18.7 | the pressure plate | 3 | on foot | 0.9 | 0 | 0.5 | 3.3 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 2 | on foot | 0.7 | 0 | 0 | 2.9 | 0 | 0 |  | no |
| 20.9,18.7 | the chest | 1 | on foot | 0.7 | 0 | 0 | 1.4 | 0 | 0 |  | no |
| 22.5,18.7 | the pressure plate | 22 | on foot | 7 | 0 | 6.7 | 3.1 | 0 | 0 |  | yes |
| 22.4,18.7 | the pressure plate | 22 | on foot | 7.1 | 0 | 6.8 | 3.1 | 0 | 0 |  | yes |
| 22.4,18.7 | the pressure plate | 22 | on foot | 10.2 | 0 | 7.3 | 2.2 | 0 | 0 |  | yes |
| 23.3,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 21.4,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.2,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 2 | on foot | 1.4 | 0 | 0 | 1.4 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 1 | on foot | 2.3 | 0 | 1.9 | 0.4 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 0.7 | 0 | 0 | 2.9 | 0 | 0 |  | no |
| 23,18.7 | the pressure plate | 17 | on foot | 0.6 | 0 | 0 | 28.3 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 2 | on foot | 0.7 | 0 | 0 | 2.9 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 9.3 | 0 | 8.9 | 1.8 | 0 | 0 |  | yes |
| 21.3,18.7 | the chest | 3 | on foot | 1.1 | 0 | 0 | 2.7 | 0 | 0 |  | no |
| 21,18.7 | the chest | 17 | on foot | 1 | 0 | 0.5 | 17.0 | 0 | 0 |  | no |
| 24.8,18.7 | the pressure plate | 3 | on foot | 0.9 | 0 | 0.5 | 3.3 | 0 | 0 |  | yes |
| 21.4,18.7 | the chest | 3 | on foot | 0.7 | 0 | 0 | 4.3 | 0 | 0 |  | no |
| 21.9,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 21.9,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.6,18.7 | the pressure plate | 2 | on foot | 3.2 | 0 | 0.4 | 0.6 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | no |
| 23.8,18.7 | the pressure plate | 2 | on foot | 2.6 | 0 | 2.1 | 0.8 | 0 | 0 |  | yes |
| 22.5,18.7 | the pressure plate | 22 | on foot | 7.3 | 0 | 6.8 | 3.0 | 0 | 0 |  | yes |
| 21.9,18.7 | the chest | 3 | on foot | 0.6 | 0 | 0 | 5.0 | 0 | 0 |  | no |
| 23.7,18.7 | the pressure plate | 21 | on foot | 1.3 | 0 | 0 | 16.2 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 2 | on foot | 4.8 | 0 | 4.3 | 0.4 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.5,18.7 | the pressure plate | 17 | on foot | 3.9 | 0 | 3.4 | 4.4 | 0 | 0 |  | yes |
| 23,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 21.3,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.3,18.7 | the pressure plate | 22 | on foot | 1.3 | 0 | 0 | 16.9 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 2 | on foot | 3.1 | 0 | 0.5 | 0.6 | 0 | 0 |  | yes |
| 23.3,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 24.5,18.7 | the pressure plate | 3 | on foot | 3 | 0 | 2.5 | 1.0 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 3 | on foot | 1.1 | 0 | 0 | 2.7 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 1 | on foot | 1.7 | 0 | 1.3 | 0.6 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 21 | on foot | 1.3 | 0 | 0 | 16.2 | 0 | 0 |  | yes |
| 24,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.5 | 3.8 | 0 | 0 |  | yes |
| 21,18.7 | the chest | 1 | on foot | 1.3 | 0 | 0 | 0.8 | 0 | 0 |  | no |
| 22.8,18.7 | the pressure plate | 1 | on foot | 1.2 | 0 | 0.8 | 0.8 | 0 | 0 |  | yes |
| 24.9,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.5 | 3.8 | 0 | 0 |  | yes |
| 22.4,18.7 | the pressure plate | 22 | on foot | 6.6 | 0 | 6.3 | 3.3 | 0 | 0 |  | yes |
| 22.9,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.4,18.7 | the pressure plate | 17 | on foot | 15.6 | 0 | 9.7 | 1.1 | 0 | 0 |  | yes |
| 23.9,18.7 | the pressure plate | 21 | on foot | 1.2 | 0 | 0 | 17.5 | 0 | 0 |  | yes |
| 24.5,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.5 | 3.8 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 1 | on foot | 0.7 | 0 | 0 | 1.4 | 0 | 0 |  | no |
| 22.5,18.7 | the pressure plate | 22 | on foot | 6.9 | 0 | 6.5 | 3.2 | 0 | 0 |  | yes |
| 23.2,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 21.5,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.1,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 7.7 | 0 | 6.6 | 2.2 | 0 | 0 |  | yes |
| 24.3,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.5 | 3.8 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 2 | on foot | 1.1 | 0 | 0 | 1.8 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 1 | on foot | 3.5 | 0 | 3.1 | 0.3 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 7.1 | 0 | 4.5 | 3.1 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 23.5,18.7 | the pressure plate | 2 | on foot | 6.1 | 0 | 5.7 | 0.3 | 0 | 0 |  | yes |
| 21.3,18.7 | the chest | 2 | on foot | 1.1 | 0 | 0 | 1.8 | 0 | 0 |  | no |
| 22.8,18.7 | the pressure plate | 1 | on foot | 5.1 | 0 | 4.6 | 0.2 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 7 | 0 | 6.6 | 2.4 | 0 | 0 |  | yes |
| 21.5,18.7 | the chest | 2 | on foot | 1.1 | 0 | 0 | 1.8 | 0 | 0 |  | no |
| 22.7,18.7 | the pressure plate | 1 | on foot | 2.2 | 0 | 1.7 | 0.5 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 2 | on foot | 1.1 | 0 | 0 | 1.8 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 22 | on foot | 7.5 | 0 | 6.5 | 2.9 | 0 | 0 |  | yes |
| 24.2,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.5 | 3.8 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 21.6,18.7 | the chest | 1 | on foot | 0.6 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 23.4,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 17 | on foot | 0.8 | 0 | 0.5 | 21.3 | 0 | 0 |  | no |
| 22,18.7 | the chest | 3 | on foot | 0.6 | 0 | 0 | 5.0 | 0 | 0 |  | no |
| 23.8,18.7 | the pressure plate | 21 | on foot | 1.3 | 0 | 0 | 16.2 | 0 | 0 |  | yes |
| 24.3,18.7 | the pressure plate | 3 | on foot | 6.3 | 0 | 6 | 0.5 | 0 | 0 |  | yes |
| 22,18.7 | the chest | 20 | on foot | 0.6 | 0 | 0 | 33.3 | 0 | 0 |  | no |
| 25.7,18.7 | the pressure plate | 4 | on foot | 1.6 | 0 | 0.5 | 2.5 | 0 | 0 |  | yes |
| 24.1,18.7 | the pressure plate | 21 | on foot | 1.1 | 0 | 0 | 19.1 | 0 | 0 |  | yes |
| 23.5,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 21.5,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.1,18.7 | the pressure plate | 22 | on foot | 1.1 | 0 | 0 | 20.0 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 21 | on foot | 1.2 | 0 | 0 | 17.5 | 0 | 0 |  | yes |
| 24.3,18.7 | the pressure plate | 3 | on foot | 3.3 | 0 | 2.9 | 0.9 | 0 | 0 |  | yes |
| 24.9,18.7 | the pressure plate | 3 | on foot | 0.9 | 0 | 0.5 | 3.3 | 0 | 0 |  | yes |
| 20.9,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 23.7,18.7 | the pressure plate | 2 | on foot | 6.2 | 0 | 5.8 | 0.3 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 2 | on foot | 1.2 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 1.9 | 0 | 0.7 | 8.9 | 0 | 0 |  | yes |
| 24.2,18.7 | the pressure plate | 3 | on foot | 2.3 | 0 | 1.8 | 1.3 | 0 | 0 |  | yes |
| 22.6,18.7 | the pressure plate | 22 | on foot | 9 | 0 | 3.4 | 2.4 | 0 | 0 |  | yes |
| 23.8,18.7 | the pressure plate | 2 | on foot | 2.1 | 0 | 1.8 | 1.0 | 0 | 0 |  | yes |
| 23.1,18.7 | the pressure plate | 22 | on foot | 0.6 | 0 | 0 | 36.7 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 2 | on foot | 0.6 | 0 | 0 | 3.3 | 0 | 0 |  | no |
| 21.1,18.7 | the chest | 1 | on foot | 0.7 | 0 | 0 | 1.4 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 22 | on foot | 12.2 | 0 | 11.8 | 1.8 | 0 | 0 |  | yes |
| 21.1,18.7 | the chest | 2 | on foot | 1.3 | 0 | 0 | 1.5 | 0 | 0 |  | no |
| 21,18.7 | the chest | 1 | on foot | 1.2 | 0 | 0 | 0.8 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 6.9 | 0 | 6.5 | 2.5 | 0 | 0 |  | yes |
| 23.1,18.7 | the pressure plate | 22 | on foot | 1.2 | 0 | 0 | 18.3 | 0 | 0 |  | yes |
| 23.7,18.7 | the pressure plate | 21 | on foot | 1.2 | 0 | 0 | 17.5 | 0 | 0 |  | yes |
| 24.1,18.7 | the pressure plate | 3 | on foot | 7.6 | 0 | 7.3 | 0.4 | 0 | 0 |  | yes |
| 22,18.7 | the chest | 20 | on foot | 0.6 | 0 | 0 | 33.3 | 0 | 0 |  | no |
| 25.5,18.7 | the pressure plate | 4 | on foot | 9.3 | 0 | 8.9 | 0.4 | 0 | 0 |  | yes |
| 24.9,18.7 | the pressure plate | 3 | on foot | 0.8 | 0 | 0.5 | 3.8 | 0 | 0 |  | yes |
| 21.2,18.7 | the chest | 2 | on foot | 1.2 | 0 | 0 | 1.7 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 17 | on foot | 7.1 | 0 | 6.7 | 2.4 | 0 | 0 |  | yes |
| 22.8,18.7 | the pressure plate | 21 | on foot | 0.6 | 0 | 0 | 35.0 | 0 | 0 |  | yes |
| 22.5,18.7 | the pressure plate | 22 | on foot | 7.2 | 0 | 6.7 | 3.1 | 0 | 0 |  | yes |
| 22.4,18.7 | the pressure plate | 22 | on foot | 7.2 | 0 | 6.8 | 3.1 | 0 | 0 |  | yes |
| 21.4,18.7 | the chest | 2 | on foot | 1.1 | 0 | 0 | 1.8 | 0 | 0 |  | no |
| 22.6,18.7 | the pressure plate | 22 | on foot | 2.2 | 0 | 1.3 | 10.0 | 0 | 0 |  | yes |
| 23.6,18.7 | the pressure plate | 2 | on foot | 2.9 | 0 | 1.6 | 0.7 | 0 | 0 |  | yes |

## Findings

| Type | What | When | Detail | Shot |
|---|---|---|---|---|
| death | death | sim 61.8s | salt_reading_rooms at 27.1,38.7: A Quill Spitter knocked you down in the Salt Reading Rooms. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can.; nearest foe quill_spitter at 0.55 tiles |  |
| hazard | touch | sim 40.2s | salt_reading_rooms from 8.7,39 put back at 8.9,38.3, health 100/100 |  |
| hazard | touch | sim 42.3s | salt_reading_rooms from 9.9,37.3 put back at 8.9,38.3, health 80/100 |  |
| hazard | touch | sim 44.5s | salt_reading_rooms from 9.1,38.2 put back at 8.9,38.3, health 70/100 |  |
| hazard | touch | sim 47.1s | salt_reading_rooms from 9.4,37.8 put back at 9,38.2, health 60/100 |  |
| hazard | touch | sim 49s | salt_reading_rooms from 9.3,38.2 put back at 9,38.2, health 50/100 |  |
| hazard | touch | sim 50.6s | salt_reading_rooms from 9.5,37.7 put back at 9,38.2, health 40/100 |  |

## Totals

- Sim time played: 2667 s (44.4 min); wall time 45.0 min
- Got without injection: the whole run (0 quests done)
- Ending reached: no
- Events seen: object 6101, shake 19, hitstop 18, player_hurt 12, flash 12, respawn 9, ambience 8, tell 8, spawn 6, attack 6, hit 6, hint 5, shoot 5, death 4, quest 3, banner 2, pickup 2, dialogue 1, area 1
