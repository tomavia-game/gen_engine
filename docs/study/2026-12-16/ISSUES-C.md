# Round C issues

51 GitHub issues; tracking issue [#215](https://github.com/tomavia-game/gen_engine/issues/215). Label `study-2026-12-14`; each also carries `stream:<owner>`, `area:<package>` and `severity:<level>`. Source: `issues-c.json` (filed with `scripts/study/file-issues.mjs`); comments added to existing issues from the real-player passes: `issues-c-additions.json` (53). What to check for each after a deploy: `CHECK-AFTER-DEPLOY.md`.

| Owner | Blocker | Major | Minor | Polish | Total |
|---|---|---|---|---|---|
| A | 1 | 0 | 0 | 1 | 2 |
| B | 0 | 0 | 2 | 0 | 2 |
| C | 0 | 0 | 1 | 0 | 1 |
| D | 0 | 1 | 0 | 2 | 3 |
| E | 1 | 4 | 2 | 1 | 8 |
| F | 0 | 0 | 0 | 1 | 1 |
| G | 0 | 2 | 1 | 0 | 3 |
| I | 0 | 1 | 2 | 0 | 3 |
| K | 2 | 5 | 4 | 0 | 11 |
| L | 0 | 5 | 12 | 0 | 17 |
| **All** | 4 | 18 | 24 | 5 | 51 |

## Stream A

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#233](https://github.com/tomavia-game/gen_engine/issues/233) | blocker | pipeline | Round C: a desert survival open world asked for on the Savant path is made as a two-stage side-view platformer: intake times out, the plain-words fallback reads an open world only from "open world", "sandbox" or "free roam", the sheet then offers no way back, and nothing tells the creator | oasis-keepers-01 |
| [#254](https://github.com/tomavia-game/gen_engine/issues/254) | polish | pipeline | Round C: the sheet's notice says "there is no a race track with laps and a starting grid" | c-rc-07 |

## Stream B

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#239](https://github.com/tomavia-game/gen_engine/issues/239) | minor | runtime | Round C: in first person every horse is ridden with a car's steering wheel | c-dg-03 |
| [#252](https://github.com/tomavia-game/gen_engine/issues/252) | minor | runtime | Round C: the chase camera's first frame shows the hero as a sliver of hair at the bottom edge, under the place chip | c-rc-05 |

## Stream C

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#224](https://github.com/tomavia-game/gen_engine/issues/224) | minor | runtime | Round C: in a permadeath game the down card offers "Try again", which does nothing; the run ends 1.5 s later | c-pf-05 |

## Stream D

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#218](https://github.com/tomavia-game/gen_engine/issues/218) | major | pipeline | Round C: "Find the Scrap in Ferry Terminal": the stage line, the giver's lines and the failure sentence send the player to the locked finale district for the game's money | last-ferry-03 |
| [#232](https://github.com/tomavia-game/gen_engine/issues/232) | polish | runtime | Round C: at full health under tough the heart row shows four and a half hearts | kitchen-titans-07, tide-knight-232 |
| [#247](https://github.com/tomavia-game/gen_engine/issues/247) | polish | pipeline | Round C: the gift choice "Go on." quietly grants the Swift Charm | c-tk-05 |

## Stream E

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#255](https://github.com/tomavia-game/gen_engine/issues/255) | major | pipeline | Round C: an open world's edit ("add a stagecoach chase") published a version whose balance lost the boss's tuning: Cornelius Vane at x1 and x1 instead of hp x0.51, damage x0.25 | dry-gulch-rev1 |
| [#256](https://github.com/tomavia-game/gen_engine/issues/256) | major | pipeline | Round C: "Give me one more life per run" is answered "no setting for lives" and then publishes an easier game, spending an edit | paper-fox-rev1 |
| [#257](https://github.com/tomavia-game/gen_engine/issues/257) | minor | pipeline | Round C: "add a merchant who sells healing" re-laid the map, opened the Ink Study from the start and eased the boss; all told, none asked for | paper-fox-rev2 |
| [#258](https://github.com/tomavia-game/gen_engine/issues/258) | polish | pipeline | Round C: a refused edit offers suggestions unrelated to the request | oasis-keepers-rev1 |
| [#263](https://github.com/tomavia-game/gen_engine/issues/263) | blocker | pipeline | Round C: redline-canyon cannot take any content edit: the rebuild on the new build drops the Patrol Spotters and the truth gate blames the edit for the published text that names them | redline-canyon-rev1, redline-canyon-rev2 |
| [#264](https://github.com/tomavia-game/gen_engine/issues/264) | major | pipeline | Round C: "Add a shop that sells a stronger claw" is refused because the new text names the wrong seller, a line the text pass could repair | tide-knight-rev1 |
| [#265](https://github.com/tomavia-game/gen_engine/issues/265) | major | pipeline | Round C: "Make the caves darker and more mysterious" is unproven: "the new version also changed parts you did not ask about" | tide-knight-rev2 |
| [#266](https://github.com/tomavia-game/gen_engine/issues/266) | minor | pipeline | Round C: a refused edit costs $0.22 to $0.86 of model work before the refusal | tide-knight-rev1, tide-knight-rev2, redline-canyon-rev1, redline-canyon-rev2 |

## Stream F

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#236](https://github.com/tomavia-game/gen_engine/issues/236) | polish | web | Round C: the done page's work order says "Designing the game 18 ms" after nine minutes of writing the plan on the Savant path | oasis-keepers-05, tide-knight-236 |

## Stream G

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#222](https://github.com/tomavia-game/gen_engine/issues/222) | major | pipeline | Round C: a "balanced" one-life roguelite ships although the build's own average player lost it and the mid bot took 95 of 100 damage in the Ink Study; the ladder softened a boss nobody struggled with | c-pf-03 |
| [#235](https://github.com/tomavia-game/gen_engine/issues/235) | minor | verify | Round C: a relaxed game ships with waves its own newcomer profile calls too hard (a fall and 44% health lost against 0.5 and 30%); the ladder eased the boss and left the waves, and the real player died there | oasis-keepers-04 |
| [#260](https://github.com/tomavia-game/gen_engine/issues/260) | major | verify | Round C: the human check never judges the boss's region: the Blot Cellar's guarded rooms kill the mid and high bots five or six times each and ship as "balanced" | c-sl-02 |

## Stream I

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#231](https://github.com/tomavia-game/gen_engine/issues/231) | minor | assets | Round C: a playful kitchen boss rush is drawn as a dungeon and a temple: a gallows with a cage at the start, bone chests, a skull door, prayer cushions in the oven | kitchen-titans-06 |
| [#238](https://github.com/tomavia-game/gen_engine/issues/238) | major | pipeline | Round C: in an open-world western the Stagecoach is drawn as a modern red box truck although the library has a red stagecoach with yellow wheels; the player's own mare is a pack mule | c-dg-02 |
| [#242](https://github.com/tomavia-game/gen_engine/issues/242) | minor | pipeline | A failed judge call is logged only as "error=error": the provider's reason is lost | paper-fox-job-log |

## Stream K

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#216](https://github.com/tomavia-game/gen_engine/issues/216) | blocker | pipeline | Round C: the zombie port city fails to build after 485 s and $2.75: the first mission needs Scrap, and the only early Scrap is behind a Workbench made of Scrap | last-ferry-01 |
| [#217](https://github.com/tomavia-game/gen_engine/issues/217) | major | verify | Round C: the open-world bot's crafting planner follows a recipe that loops back on itself and never tries the item's other sources (blocks, enemy drops, loot) | last-ferry-02 |
| [#219](https://github.com/tomavia-game/gen_engine/issues/219) | major | pipeline | Round C: the Shambler, the zombie of the start district, is a member of the friendly ferry crew, so every Shambler stands neutral | last-ferry-04 |
| [#237](https://github.com/tomavia-game/gen_engine/issues/237) | blocker | sim | Round C: a district's waves, started inside one of its buildings, freeze when the player leaves and lock the finale's "Defeat every enemy on the Trestle Bridge" for good | c-dg-01 |
| [#240](https://github.com/tomavia-game/gen_engine/issues/240) | minor | sim | Round C: a steal stage's clock is measured from the door to the drop-off, not through the vehicle: the first mission's horse theft gets the 30-second floor | c-dg-04 |
| [#241](https://github.com/tomavia-game/gen_engine/issues/241) | minor | pipeline | Round C: the rail baron's Iron Guards are members of the Sheriff's Posse, so every guard the story sends you to beat is "attacking the law" | c-dg-05 |
| [#248](https://github.com/tomavia-game/gen_engine/issues/248) | major | pipeline | Round C: the Canyon Cup, the racing game's final race, has no race in it: "Race Rook through 8 gates" passes on stepping through the canyon's door and "Reach the Cup Canyon before Rook" passes the tick it begins | c-rc-01 |
| [#249](https://github.com/tomavia-game/gen_engine/issues/249) | minor | pipeline | Round C: the ladder cut Mill Run's clock: a race with no rival and no time limit is six checkpoints that cannot be lost | c-rc-02 |
| [#250](https://github.com/tomavia-game/gen_engine/issues/250) | major | pipeline | Round C: "earn money to buy faster cars between races": the one faster car is handed over free at the first race (and three later ones) and sold for 20 Cash after a 120 Cash first prize | c-rc-03 |
| [#251](https://github.com/tomavia-game/gen_engine/issues/251) | major | sim | Round C: in a racing game asked to have "no weapons and no fighting", the Highway Patrol are walkers who charge the car and die under it: 38 policemen killed in one drive | c-rc-04 |
| [#253](https://github.com/tomavia-game/gen_engine/issues/253) | minor | pipeline | Round C: Dee's Garage, the player's home and the first giver's door, carries "FOR SALE: 400 Garage Loft" from the first frame | c-rc-06 |

## Stream L

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#220](https://github.com/tomavia-game/gen_engine/issues/220) | major | runtime | Round C: "If I fall I start a new run with a different chain of rooms": every run of the roguelite is the same world, and nothing differs after a fall | c-pf-01 |
| [#221](https://github.com/tomavia-game/gen_engine/issues/221) | major | pipeline | Round C: the roguelite's text promises a Fold after every room; Folds come with experience levels, five in a whole run | c-pf-02 |
| [#223](https://github.com/tomavia-game/gen_engine/issues/223) | minor | pipeline | Round C: the change line says the quest lost "Clear the Ink Study rooms", but the way to Shred Hall still opens only when the Ink Study is cleared | c-pf-04 |
| [#225](https://github.com/tomavia-game/gen_engine/issues/225) | minor | worldgen | Round C: in a top_chambers game the first person to talk to is placed on the player's start: the first frame shows a fox-and-crane tangle | c-pf-06 |
| [#226](https://github.com/tomavia-game/gen_engine/issues/226) | minor | pipeline | Round C: the Gold Foil Fold "You get more max health" adds 1% (100 to 101) | c-pf-07 |
| [#227](https://github.com/tomavia-game/gen_engine/issues/227) | major | pipeline | Round C: "I pick one new utensil power after each win" is not made and not told: no choice after any boss, three of four upgrades given by nothing, the fourth in a chest before the first boss | kitchen-titans-01 |
| [#228](https://github.com/tomavia-game/gen_engine/issues/228) | major | pipeline | Round C: "Just the bosses: skip the walking" makes a walk with two chests and three waves before the first boss, and a gauntlet room before the last | kitchen-titans-02 |
| [#229](https://github.com/tomavia-game/gen_engine/issues/229) | minor | worldgen | Round C: two Grand Souffles are placed in the Grand Oven: a side arena whose first fight beat is not a boss beat spawns the region's boss there and again in the boss room | kitchen-titans-04 |
| [#230](https://github.com/tomavia-game/gen_engine/issues/230) | minor | verify | Round C: the regional bot softlocks on a flat floor: it decides the last boss needs a dash nothing asks for, then finds "no jump route" past a waves door that is open | kitchen-titans-05, tide-knight-230 |
| [#234](https://github.com/tomavia-game/gen_engine/issues/234) | minor | pipeline | Round C: "Signal Tower Dunes" in a sandstorm prompt is drawn as green overgrown ruins in the rain at night: no sand, no dunes, the tower out of sight | oasis-keepers-03 |
| [#243](https://github.com/tomavia-game/gen_engine/issues/243) | major | pipeline | Round C: the first repair rung opens a metroidvania's dash and swim gates as "soft gates": every way is open from the start and no shell opens a place | c-tk-01 |
| [#244](https://github.com/tomavia-game/gen_engine/issues/244) | minor | worldgen | Round C: a move that comes from a chest does not count as the region's ability, so the dash, double-jump and swim lessons are built as plain ground | c-tk-02 |
| [#245](https://github.com/tomavia-game/gen_engine/issues/245) | minor | pipeline | Round C: cuts leave dead parts: Tide Stars with a reward nobody gives, a Driftwood Wall that is a plain door, a Conch for ledges that are not there | c-tk-03 |
| [#246](https://github.com/tomavia-game/gen_engine/issues/246) | minor | worldgen | Round C: in a side hub two ways out share one doorway: the Sunken Reef's way to the Echo Caves can never be taken, and the guide's exit leads to the village | c-tk-04 |
| [#259](https://github.com/tomavia-game/gen_engine/issues/259) | minor | pipeline | Round C: the intro says to talk to Sable first; the goal card's first step and the only marker skip her and send the player to a block on the next floor | c-sl-01 |
| [#261](https://github.com/tomavia-game/gen_engine/issues/261) | minor | worldgen | Round C: two Brass Key puzzles on one floor: the generated block-and-plate room comes first, so the model's "push the shelf" puzzle is never needed (and the shelf is a mushroom stump) | c-sl-03 |
| [#262](https://github.com/tomavia-game/gen_engine/issues/262) | minor | worldgen | Round C: the puzzle room's sign says "The way on answers to something in this room." where the player needs "push the block onto the plate" | c-sl-04 |
