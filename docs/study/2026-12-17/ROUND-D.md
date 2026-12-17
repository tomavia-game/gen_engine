# Round D: the confirming round on the live site (17 December 2026)

Seven new games and five edits, made through the live site's own pages on the Milestone 4 build (`e090fbff`), from one machine, between 00:15 and 01:08 UTC. The round was planned to confirm fixes that only a live build can prove. It confirms some and shows that open worlds outside the city kind still fail to build, and that one mystery was published without its core.

Spend: $11.445 for the seven jobs and $1.861 for the five edits, **$13.31** together.

The round's game list is `scripts/study/rounds/d/`. Per game, `data/<slug>/` holds the job, the state the pages showed, the page screenshots and the edits; `bundles/` holds each published game. The build records of the failed jobs were read with log requests and are not in the repository. Two starts before 00:15 ran from a commit that has no round D list; they ended in seconds and sent nothing to the site.

## Results

| Game | Kind asked for | Result | Time, cost | What it shows |
|---|---|---|---|---|
| moon-rover | open world, moon colony, **SubQ Savant** | **failed** | 187 s, $0.00 | SubQ answered at 17 to 29 tokens a second; the pace check stopped the job before spending. The creator was shown "Something went wrong" (#267). #233 not confirmed |
| hive-wardens | boss rush, tough | published, "Sting Operation" | 151 s, $1.16 | Simulation version 3; three bosses; the simulated player beat the last one on the third try after it was made easier |
| flooded-mine | game of short runs | published, "Sump Light" | 184 s, $1.02 | `meta.runs` 3 (a new chain of rooms each run, #220); one room lost its choice in the repair; about 4 minutes |
| lagoon-cup | boat racing, no fighting | **failed** | 446 s, $2.71 | Boats cannot get between districts, timed sails run out, races end in seconds (#268); the ladder's last rung made the finale's races invalid (#269) |
| last-ferry | zombie port city, 18+, tough, first person | published, "Last Ferry Out" | 714 s, $3.06 | 13 missions, crafting and building steps kept, nine changes told. **#216 confirmed.** The visual check was skipped ("behind") |
| sky-shepherd | gentle sky islands | **failed** | 577 s, $2.30 | Four story missions stuck one after another; the ladder cut three and ran out of runs (#169, not fixed) |
| hotel-heron | mystery, no fighting | published, "Pearls in the Snow" | 192 s, $1.20 | **Published without its accusation** (#272): won by walking to the Long Table in under 3 minutes; the win text says "You accused Nell Ashby" |

Four of seven published. All three failures are open worlds; none is the city kind.

## The edits

| Game | Edit asked | Result | Time, cost |
|---|---|---|---|
| redline-canyon (round C) | "Add one more street race at night, through the town, before the Canyon Cup." | **published as version 4**: mission "Midnight Town Run" added. **#263 confirmed** | 217 s, $1.20 |
| tide-knight (round C) | "Add a shopkeeper in the first village who sells a stronger claw." | not made: "The new version also changed parts of the game you did not ask about" (#264 stays open) | 46 s, $0.37 |
| tide-knight (round C) | "Make the caves look darker and more mysterious." | **published as version 3** (#265 confirmed again) | 17 s, $0.02 |
| flooded-mine | "Add a shop in the first room that sells a healing flask." | **published as version 2**: a peddler and the flask added | 31 s, $0.28 |
| hive-wardens | "Make the Hornet Queen a little easier." | not made: "The new version could not be finished by our playtest" (#271) | 62 s, $0.00 |

Three of five published. An edit that was not made is not counted against the game's three. #199 was not tried: its game was made from another machine and its edit key is not on this one.

## The three failed builds

**moon-rover (Savant).** The worker's log: the pace check's call timed out after 90 s; `subq pace=17 tok/s … plan=fail (a regional game would need ~2361 s, 749 s left)`; the plan phase failed with the sentence written for this case ("The writing model is running too slowly right now … switch off SubQ Savant to use the usual models"); the job went on to the build phase, measured the pace again for 90 s and failed the same way. The creator saw the generic sentence because the failure was classed `internal`. Stopping was right; the telling and the second measurement are #267. Both are fixed on the integration branch (`2b298525`). One small call from the build workspace at 01:23 UTC measured 57 tokens a second, against the 140 the Savant path is tuned at: SubQ was slow that night, so a Savant open world could not have been made at any hour of the round, and #233 waits for a faster day.

**lagoon-cup.** The prompt asked for boat racing; the idea page said racing games cannot be made yet (its sentence has a slip, #270) and the creator's pick was "City of crime". The world came out as a canal town in which every vehicle is a boat. First run: five of fourteen missions stuck, three lost. The ladder made ten full runs on three seeds (`seed, open, soften, simplify, simplify, sure, sure, home, home`). At the end: a sail to another district with "the way from Sunbar Lagoon is blocked" after every gate was opened; a timed sail and the finale's race lost on time; two races finished within 5 seconds of their start; and the `home` rung had moved the finale's races so that each ran from the Race Office to itself (`open.stage_invalid`).

**sky-shepherd.** The same prompt as in rounds A and B. The ladder made eight full runs (`clean, seed, cut_story, quiet, cut_story, stage, cut_story`): "Ring the Clover Shrine" stuck and cut; "Ride the Wind Roads" stuck and cut; a choice stage of the finale dropped with its ending; "Hush in Mistpine" stuck and cut; then "Ring the Frost Shrine" stuck ("Use the Frost Shrine Bell in Frostcap Heights: no progress for 60s") and the runs were spent. The first run also names a door that needs four Shrine Chimes of which the world places none. The stuck missions look alike (use a named object on an island); one cause behind them is likely and is not established.

## The mystery that lost its core

"Pearls in the Snow" was asked to be a mystery told by talking: question six guests, show them clues, accuse one, with the ending decided by the accusation. What was published:

- The main quest: talk to the owner, find three things, reach the Long Table. Reaching the table wins. The simulated player finishes in 2.8 minutes; the creator asked for 15 and is told "about 2 minutes".
- The owner's dialogue has an accusation with four choices. The thief is not among them, each choice leads to the "wrong" line, the "right" line cannot be reached, and no step of the quest asks for the talk.
- The win text says the player accused the thief. The lose text describes showing clues and accusing; the game cannot be lost.
- Five of the six clue items are in no step.

The creator was told three changes and nothing about this. It is the part of #36 and #170 that was listed as owed; here it reached a published game (#272).

## Issues

Filed by the lead from the results (`issues-d.json`): #267 (how a pace stop is told), #268 (boat worlds fail to build), #269 (the ladder's `home` rung and races), #270 (the notice's wording), #271 (an easier boss as an edit on a fresh boss rush), #272 (the mystery without its accusation).

Closed as confirmed: #216, #263. Commented with this round's evidence and left open: #169, #170, #233, #264, #36.

Still to come from the study stream: a full playthrough and a document for each of the four published games, with their own issues; and the reading of #217 to #221 against "Last Ferry Out" and "Sump Light".
