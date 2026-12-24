import json
D="docs/study/2026-12-23/data/derelict-nine"
def body(sees,ev,rep,exp,cause,why,fix): return f"## What the player sees\n{sees}\n\n## Evidence\n{ev}\n\n## Reproduce\n{rep}\n\n## Expected\n{exp}\n\n## Cause\n{cause}\n\n## Why the build did not catch it\n{why}\n\n## What a fix must show\n{fix}"
copy=f"The `.ts` scripts import by relative path: copy `{D}/repro/` to `study-runs/f/derelict-nine/repro/`, and `bundle.json` and the unpacked `states.tar.gz` next to it. "
I=[]
def add(n,area,sev,title,ex,*b): I.append({"key":f"f-derelict-nine-{n:02d}","owner":"","area":area,"severity":sev,"title":"Round F: "+title,"seen":[f"derelict-nine-{n:02d}"],"games":["derelict-nine"],"existing":ex,"body":body(*b)})
add(6,"verify","major","the creator of Hollow Orbit reads that both bosses were made easier for the test player, but the easing was taken back and the game ships the fights nobody could beat",None,
"The playtest line says: \"Vine Warden and Hive Heart were made easier than written, because that player could not beat them as written.\" The player then meets both bosses exactly as written. Our test player beat neither of them in any try at those numbers.",
"""Full check run again on the stored spec (`repro/human.txt`):

- `human.balanced bosses[0]`: "vine_warden was hard (won by 0% of seeds, usual try 5); now health x1, damage x0.15: won by 100%".
- `human.balanced bosses[1]`: "hive_heart was hard (won by 0% of seeds ...); now health x0.4, damage x0.7: won by 100%".
- `balance.stepped_back`: "set vine_warden.damage x1, hive_heart.hp x1, hive_heart.damage x1 back ... The average profile was not measured again at these numbers."
- The balance it ends with has no boss entry. It is the same as the balance in the bundle the workflow built.
- The bots agree that the first boss is hard: 10 of 21 falls, and all three low-skill runs ended there.

The run that caused the step back lost no fight. It stood still under a ladder (f-derelict-nine-07).""",
copy+"Then `node_modules/.bin/tsx study-runs/f/derelict-nine/repro/human.ts`. The workflow's own record (`result.json`) does not keep the line, so the wording above is from this run.",
"The line says only what ships. Numbers the test player lost to on every seed do not ship (CLAUDE.md, \"What a creator can set and change\"), or the game says plainly that the fights are harder than the test player can manage.",
"""Confirmed in code and by the run. In `packages/verify/src/dynamic/human/stage.ts` (the "overshoot" block, about line 830) a game that the confirming runs did not finish is given to `stepBack` (`packages/verify/src/dynamic/balance.ts`, line 346). Its third step goes back to the numbers of the main run, which also removes what the stage had made easier. The block was written for fights the stage made harder. Here nothing had been raised. Afterwards `humanLine` still gets the `bosses` records with `eased: true` from before the step back.""",
"`human.balanced` and `balance.stepped_back` are notes, not errors, and nothing compares the line with the balance that ships.",
"""- On this spec: either the eased numbers ship, or the line no longer says the bosses were made easier.
- A test: a stage that eased a boss and then steps back keeps the eased keys when the run was lost to something other than that boss.
- A test that every boss the line calls easier has a multiplier below 1 in the shipped balance.""")
add(7,"verify","major","the test player cannot climb a ladder through a door it holds the card for, and calls Hollow Orbit's Docking Ring a dead end",None,
"Nothing directly: a person with the Blue Access Card climbs the ladder, the door opens and they are in the Cargo Shaft after 8.6 s. The test player stands under the ladder until its time is up. In this game that made the build throw away the easier boss numbers (f-derelict-nine-06); in another it would cut a level that works.",
"""- Mid bot with the eased boss numbers: softlock at 288 s in Docking Ring at x 91.8, y 39, "no jump route from the ledge at x 51-110, y 39 to 94.5,0.5" (`repro/softlock.txt`, `repro/ladder.txt`). The test player stopped at the same place.
- Its map of that column is two ladders, rows 0 and 2 to 38, with a hole in row 1 where the door is. The sim has one ladder with a door across it.
- With the shipped numbers the same bot gets through only because one tested hop from the floor lands; from x 91.7 the same hop fails and is not tried again for a while.
- A person (`repro/person-ladder.txt`): without the card stopped at y 3.5; with the card through in 8.6 s, holding Up.""",
copy+"`node_modules/.bin/tsx study-runs/f/derelict-nine/repro/ladder.ts` (as it is), `... ladder.ts fix` (a trial change in memory), `... person-ladder.ts`.",
"A ladder that passes a door the player can open is one ladder in the bot's route map.",
"""Confirmed by a trial change in memory. `build` in `packages/verify/src/dynamic/nav-side.ts` marks the cells of a door the player can open as `Tile.Empty`, whatever lies under the door. Here a ladder lies under it, so the list of ladders built a few lines later has two pieces, and `exitLadder` finds no ladder from the floor to the exit in row 0. With the two pieces joined the run with the eased numbers wins in 552 s. (The run with the shipped numbers then takes another course and loses later, at 701 s; I did not look into that loss.)

This is next to #312, not the same: there the map was not rebuilt, here it is rebuilt wrong.""",
"The bot's softlock is read as a fault of the level or of the numbers.",
"""- `repro/ladder.ts` without `fix`: the run with the eased numbers gets into the Cargo Shaft.
- A test: a side-view room whose way out is a ladder with a key door across it; the bot with the key gets through, without the key it reports the door.
- A replay gate run with every changed line explained.""")
add(8,"pipeline","major","\"read crew logs\" became five data chips with nothing to read in Hollow Orbit, and the creator is not told",None,
"The prompt asks to \"read crew logs\". The game has a quest \"Find the Crew Logs\", described as \"The logs explain what happened on Station Kestrel\". Each log is a chip that raises a counter. There is not one line of text in any of them. All five give a Hull Plate.",
"""- `bundle.json`: item `crew_log` is a `collectible`; its only text is the shared description "Find all 5 Crew Logs to learn what happened on Kestrel". No dialogue, sign or rule reacts to one.
- At least two of the logs lie in every deck but the last; the counter goes to 5.
- The creator's change lines and notes (`result.json`, `notes`) do not mention it. The checklist passed 8 of 9 lines.""",
"Open `bundle.json` and search for `crew_log`; or play from `states/area-docking_ring.json` and open the chest at x 32.",
"Each log shows a few lines when it is found, and they can be read again. If the engine cannot do that in a side-view game, the creator is told.",
"""Confirmed in code: the engine has an item to be read, `note` ("reading it shows its desc"), but `packages/spec/src/vocab.ts` (line 503) gives it the view `top` only, and the code that plays it is in the open world's `explore` folder. A side-view game can only count things. That the writer chose a collectible because of this is a guess. The fix of #297 ("one per place, checked for presence and told when missing") covers a request to teach facts; it does not see "read crew logs".""",
"The checklist line about the logs is met by a collect quest. Nothing asks whether a thing the player is to read has words.",
"""- A spec with "read logs / diaries / letters" in the prompt has text for each, or one change line says it does not.
- This prompt built again: five logs with five different texts.""")
add(9,"pipeline","minor","Hollow Orbit's last boss says \"I am shielded. Destroy my Drifters\" and the banner says to wait, but the repair took the shield and the Drifters out",72,
"In the Hive Heart's second phase the banner reads \"The Hive Heart is shielded. Dodge the lasers and wait.\" and the boss says \"Destroy my Drifters to break the shield.\" There are no Drifters and no shield. Who waits is shot at for nothing; who shoots does full damage.",
"""`repro/hive.txt`: phase 2 starts with that line; 0 creatures are near; the player keeps shooting and its health falls from 410 to 218 in the next seconds. `result.json`, repair: `summons:hive_heart`, "phase 1 no longer summons; ... phase 2 no longer hides behind a shield of minions".""",
copy+"`node_modules/.bin/tsx study-runs/f/derelict-nine/repro/hive.ts | grep -v shoot`.",
"When the shield is taken out, its bark and banner go with it.",
"Confirmed in code: `summonFix` in `packages/pipeline/src/stages/fixes.ts` (line 239) removes the attack from the phase and leaves `phases[].bark` and the rules on `boss_phase` as they are.",
"The text checks compare names and places, and Drifter is still an enemy in the game.",
"""- After `summonFix` no bark, banner or toast of that boss speaks of a shield or helpers it lacks (a test on this spec before and after).
- Dr. Hale's "the Hive Heart can no longer summon helpers" is covered too.""")
add(10,"worldgen","minor","in Hollow Orbit each access card, the Jetpack and the Jetpack Fins lie in two places: the rule of one copy covers only top-view games",307,
"The Blue Access Card that opens the first locked door lies in a chest in the first deck, on the floor the player crosses, and again in the Hydroponics Deck, where the text says it is. So the blue door can be opened before the Vine Warden, the boss that should stand before it. A second chest later holds a card the player already has.",
"""From the built world (`repro/map.ts`, seed 9153):

| Item | Written chest | Second copy |
|---|---|---|
| Blue Access Card | Hydroponics Deck 35,39 | Docking Ring 51,39 |
| Red Access Card | Research Lab 29,26 | Research Lab 32,39 |
| Jetpack | Cargo Shaft 16,54 | Cargo Shaft 19,46 |
| Jetpack Fins | Research Lab 68,26 | Reactor Core 55,21 |""",
copy+"`node_modules/.bin/tsx study-runs/f/derelict-nine/repro/map.ts docking_ring` (and `hydroponics_deck`, `cargo_shaft`, `research_lab`, `reactor_core`).",
"One copy of each, where the text says it is.",
"Confirmed in code: `hasOneCopyRule` and `mayDouble` in `packages/worldgen/src/single.ts` (lines 13 and 27) and `applies` in `packages/verify/src/placement.ts` (line 8) ask for `spec.meta.view === \"top\"`. The game is generator version 3, so a top-view game would have the rule. The cause of the second copy is that of #307: a `treasure` beat and a written chest for the same item.",
"`world.item_doubled` has the same limit to top-view games.",
"""- This spec builds with one copy of each of the four items, and the bots still win on seed 9153.
- `world.item_doubled` fires on the bundle as it is.
- Stored side-view games build as before (the generator version rule).""")
add(11,"assets","minor","the Hydroponics Deck of a dead space station is drawn as open country on an alien planet: stars, a ringed moon and mountains behind the boss",None,
"One door from the dark steel deck the player stands under a night sky with a ringed planet, hills and giant trees. The game says it is a deck inside the station. The dread of the first room is gone, and so is \"one connected station\".",
"`docs/study/2026-12-23/img/derelict-nine-05-hydroponics-open-sky.webp`, against `derelict-nine-04-first-frame.webp`. Slots: `backdrop:alien:far` = `bg_alien_far`; the four other decks use the station and lab backdrops.",
"Play `states/boss-vine_warden.json`.",
"Plants and glowing growth in front of the station's walls.",
"Confirmed in the bundle: the region's biome is `alien` (\"Strange flora, bioluminescence, unfamiliar rock forms\"), the only biome with such plants, and the backdrop follows the biome. That no rule puts a region of a station indoors is read from the slots, not traced through `packages/pipeline/src/assets/`. The fix of #146 did this for the streets of an open world.",
"The visual check was skipped (no screenshots in the workflow).",
"""- In a side-view game set aboard a station or ship, no region gets a backdrop with a sky unless the text places it outside.
- This spec: `backdrop:alien:*` replaced by an indoor one, the plants kept.""")
add(12,"assets","minor","in Hollow Orbit the blue and the red access card share one picture though the library has a blue and a red key card, and the Jetpack is a silver bell",55,
"Two cards for two doors look the same. The Jetpack, the prompt's first treasure, is a small bell; Med Gel is a green apple; the Crawler is a \"Snowball Critter\".",
"""| Needed | Picked | In the library |
|---|---|---|
| Blue Access Card | `itm_hover_key_card` | `itm_keycard_blue` |
| Red Access Card | `itm_hover_key_card` | `itm_keycard_red` |
| Jetpack | `itm_silver_bell` | nothing fitting |
| Med Gel | `itm_green_apple` | not looked for |
| Crawler | `enm_snowball_critter` | not looked for |

The art matching call failed after 57 s ("Request was aborted"), so every pick is the offline search's.""",
"`bundle.json`, `assets.slots`.",
"The offline search finds the blue card for \"Blue Access Card\".",
"The picks are confirmed in the bundle. Why the offline search (`packages/pipeline/src/assets/offline.ts`) puts the hover card first is not traced; a guess is that \"access card\" and the science-fiction setting outweigh the colour. In `matchEntities` (`packages/pipeline/src/assets/resolve.ts`) a failed call is not tried a second time by that function.",
"A note \"offline search picks used\" is all that is left of the failed call; the creator does not see it.",
"""- Offline, this spec: two cards with two pictures, in their colours.
- An item drawn as something of another kind is flagged as a poor fit, as #55 asks.""")
json.dump(I,open("docs/study/2026-12-23/issues/derelict-nine.json","w"),indent=1,ensure_ascii=False)
print(len(I))
