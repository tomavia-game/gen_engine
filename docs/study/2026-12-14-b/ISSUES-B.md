# Round B issues

38 GitHub issues; tracking issue [#180](https://github.com/tomavia-game/gen_engine/issues/180). Label `study-2026-12-14`; each also carries `stream:<owner>`, `area:<package>` and `severity:<level>`. Source: `issues-b.json` (filed with `scripts/study/file-issues.mjs`); comments added to existing issues from the real-player passes: `issues-b-additions.json` (93). What to check for each after a deploy: `CHECK-AFTER-DEPLOY.md`.

| Owner | Blocker | Major | Minor | Polish | Total |
|---|---|---|---|---|---|
| C | 0 | 0 | 1 | 0 | 1 |
| D | 0 | 0 | 1 | 0 | 1 |
| E | 0 | 5 | 6 | 1 | 12 |
| F | 0 | 1 | 1 | 0 | 2 |
| I | 0 | 3 | 0 | 0 | 3 |
| K | 1 | 3 | 6 | 0 | 10 |
| L | 1 | 1 | 6 | 1 | 9 |
| **All** | 2 | 13 | 21 | 2 | 38 |

## Stream C

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#208](https://github.com/tomavia-game/gen_engine/issues/208) | minor | sim | A boss's phase-1 bark is never shown: the fight opens with the intro and barks play only on a phase change, so an edit that rewrites it changes nothing a player sees | cannery-row-rev2, cannery-row-b |

## Stream D

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#187](https://github.com/tomavia-game/gen_engine/issues/187) | minor | runtime | Round B: raw ids reach the player: "Use gear works sign o9" at a generated sign, "Opens the face_door" in an item text | clockwork-mouse-b-01 |

## Stream E

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#190](https://github.com/tomavia-game/gen_engine/issues/190) | major | pipeline | A game made today is refused an edit as "made with an older version of the engine": a hover-bike chase request | ringside-couriers-rev1, c, a, n, e, r, y, -, o, w, v, 1, ,,  , 3 |
| [#191](https://github.com/tomavia-game/gen_engine/issues/191) | major | pipeline | "Make the security patrols tougher" is refused as unsupported while the page suggests "Make the game or a boss easier or harder" | ringside-couriers-rev2, c, a, n, e, r, y, -, o, w, v, 1 |
| [#192](https://github.com/tomavia-game/gen_engine/issues/192) | major | pipeline | An edit that adds water and one puzzle is refused because the new version "changed parts you did not ask about", and it uses an edit | drowned-archive-rev1 |
| [#199](https://github.com/tomavia-game/gen_engine/issues/199) | major | pipeline | "I lose if all the pumpkins are smashed" is published as text only: no lose condition, pumpkins outside the fight, and the goal, intro, sign and lose text promise it | pumpkin-watch-rev2 |
| [#200](https://github.com/tomavia-game/gen_engine/issues/200) | major | pipeline | "The Stag only in the last wave" is not made, the change line reads as if it were, and the new banner says "Wave 9" on Stag Hill | pumpkin-watch-rev1 |
| [#201](https://github.com/tomavia-game/gen_engine/issues/201) | minor | pipeline | "Nine waves" left "8 waves" in the synopsis and intro and the portal rule on wave 8, and cut the Pumpkin Patch banner to its name | pumpkin-watch-rev1 |
| [#202](https://github.com/tomavia-game/gen_engine/issues/202) | minor | pipeline | "Let the beetles attack the pumpkins" made both beetles more aggressive and one faster: a change to the fight that was not asked for | pumpkin-watch-rev2 |
| [#203](https://github.com/tomavia-game/gen_engine/issues/203) | polish | web | The edit's done card shows the first three change lines and drops the rest without saying so | pumpkin-watch-rev2 |
| [#204](https://github.com/tomavia-game/gen_engine/issues/204) | minor | pipeline | "Add two rooms with pendulums and moving gears to jump across" put the pendulums and gears into the old rooms as pathless floor saws and platforms; on seeds 1 and 2 the new Gear Blade stops every bot | clockwork-mouse-rev |
| [#205](https://github.com/tomavia-game/gen_engine/issues/205) | minor | pipeline | Adding two rooms silently re-balanced the owl (damage x0.2 to x0.1) and left text that says the Winding Key opens the Clock Face | clockwork-mouse-rev |
| [#206](https://github.com/tomavia-game/gen_engine/issues/206) | minor | pipeline | "Make the owl a bit easier" raised the owl's damage multiplier from x0.1 to x0.18 while lowering every attack tier; the moths that do the killing were not touched | clockwork-mouse-rev |
| [#207](https://github.com/tomavia-game/gen_engine/issues/207) | minor | pipeline | "Rename the boss to Silas Crane and make him talk more before the last fight": he already had the name, he has no more lines before the fight, and the page reads as if both were done | cannery-row-rev2 |

## Stream F

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#171](https://github.com/tomavia-game/gen_engine/issues/171) | major | server | Round B: an open world that cannot be proven still tells the creator only "Something went wrong" | sky-shepherd-b-02 |
| [#185](https://github.com/tomavia-game/gen_engine/issues/185) | minor | server | Round B: the visual check is skipped without a word: the page's screenshots arrive 0.2 s after the job finishes and are refused with 409 | cannery-row-b-02, i, c, e, -, s, h, l, f, b,  , (, r, a, n, ) |

## Stream I

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#176](https://github.com/tomavia-game/gen_engine/issues/176) | major | pipeline | The hero pick does not fit the game: the archive's scribe-rescuer is drawn as a cook (chr_chef) | drowned-archive-b-lead-1, drowned-archive-b-06, i, c, e, -, s, h, l, f, b |
| [#177](https://github.com/tomavia-game/gen_engine/issues/177) | major | assets | Library pictures were replaced under their old file names: stored games cut the new sheet with their old frame lists | drowned-archive-b-lead-2, sky-shepherd-b-lead-2 |
| [#179](https://github.com/tomavia-game/gen_engine/issues/179) | major | pipeline | The live asset job matched the bare slot list while every audit used the refined needs: a revolver drawn as a ray gun | cannery-row-b-lead-4, ringside-couriers-b-lead-4, i, c, e, -, s, h, l, f, b |

## Stream K

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#169](https://github.com/tomavia-game/gen_engine/issues/169) | blocker | pipeline | Round B: the sky-islands open world fails to build on the Milestone 1 site after 453 s and $2.13 | sky-shepherd-b-01 |
| [#182](https://github.com/tomavia-game/gen_engine/issues/182) | minor | sim | Round B: off their own Rain Skimmer, the guide sends the player 25 m back to "the Rain Skimmer at Nix's Loft", and taking that one is a theft | ringside-couriers-b-01 |
| [#183](https://github.com/tomavia-game/gen_engine/issues/183) | minor | sim | Round B: a giver with two activities only ever offers the first: Parcel Run can never be taken while Dex has the Koi Charm Hunt | ringside-couriers-b-02 |
| [#184](https://github.com/tomavia-game/gen_engine/issues/184) | minor | sim | Round B: the first mission's Liquor Truck is parked on the tavern's doorway: walking to it takes the player inside, 56 s for 4 tiles | cannery-row-b-01 |
| [#196](https://github.com/tomavia-game/gen_engine/issues/196) | major | pipeline | Round B: the arctic survival game's tool ladder has no first rung: the Salvage Pick that opens the Ice Wall is made from driftwood in 14 s, and the Iron Pick is never named | ice-shelf-b-01 |
| [#197](https://github.com/tomavia-game/gen_engine/issues/197) | minor | pipeline | Round B: the Peak Path portal at the Radio Mast leads into the sealed Storm Peak arena with no gate; the finale's guide walks the player 68 tiles to the other entrance | ice-shelf-b-02 |
| [#198](https://github.com/tomavia-game/gen_engine/issues/198) | minor | pipeline | Round B: "Survive the first night at Camp Clearing" is a 40-second timer passed at noon, and the text promises nights that grow longer and colder | ice-shelf-b-03 |
| [#210](https://github.com/tomavia-game/gen_engine/issues/210) | minor | sim | Round B: a build stage counts only blocks placed while it is active, so the guide has the player make and place a second Workbench | ice-shelf-b-06 |
| [#211](https://github.com/tomavia-game/gen_engine/issues/211) | major | sim | A death or an arrest passes an escape stage: the bot "wins" Break the Valve Locks' escape by dying 8 s into it | ringside-couriers-replay-1 |
| [#212](https://github.com/tomavia-game/gen_engine/issues/212) | major | pipeline | A member listed in two factions makes a hide that can never be quiet: gang gunmen also listed as law, so every hit is a crime | ringside-couriers-replay-2 |

## Stream L

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#170](https://github.com/tomavia-game/gen_engine/issues/170) | blocker | pipeline | Round B: the no-fighting hotel mystery fails to build on the Milestone 1 site (softlock, core lost) | hotel-heron-b-01 |
| [#172](https://github.com/tomavia-game/gen_engine/issues/172) | minor | pipeline | Round B: the failure sentence blames "the hazards in Wine Cellar" in a game asked to have no fighting | hotel-heron-b-02 |
| [#181](https://github.com/tomavia-game/gen_engine/issues/181) | minor | sim | Round B: the plate step marks the plate, not the block, and moves on to the next step while the player only stands on a hold plate | drowned-archive-b-05 |
| [#178](https://github.com/tomavia-game/gen_engine/issues/178) | minor | pipeline | Straw Sentinel promises a level bar filled by collecting seeds; experience comes only from kills and nothing spends the seed | pumpkin-watch-b-lead-3 |
| [#186](https://github.com/tomavia-game/gen_engine/issues/186) | polish | pipeline | Round B: two ways to Stag Hill: the toast and banner send the player into a portal by the start, the guide to the north exit | pumpkin-watch-b-01 |
| [#188](https://github.com/tomavia-game/gen_engine/issues/188) | minor | worldgen | Round B: "Find 3 Brass Cogs hidden in secret nooks" is done by walking: 39 Brass Cogs lie on the route as pickup trails | clockwork-mouse-b-02 |
| [#189](https://github.com/tomavia-game/gen_engine/issues/189) | minor | pipeline | Round B: the clock's swinging pendulums, spinning gears and falling weights are scenery; the intro still says to watch their rhythm | clockwork-mouse-b-03 |
| [#213](https://github.com/tomavia-game/gen_engine/issues/213) | minor | verify | The stored boss rush of the four seasons never had a whole won playthrough; it passed on a balance re-check that starts at the first boss | bossrush-replay |
| [#214](https://github.com/tomavia-game/gen_engine/issues/214) | major | verify | Verification's injection checks stop on a wall-clock budget of at most 4 s and say nothing about what they skipped | replay-inject-budget |
