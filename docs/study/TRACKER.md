# The study's issue tracker, reconciled (16 Dec 2026, Milestone 3 live)

main = `4bcfefb9` (code `b1fbf254`). Every issue labelled `study-2026-12-14` (rounds A, B, C and the tracking issues #123, #180, #215), 233 in all, read from GitHub at 09:45 UTC and from the study's records: `docs/study/ROOT-CAUSES.md` (the Fix line and its commits, each checked with `git merge-base --is-ancestor <sha> origin/main`), the ledger of round A (`LEDGER-A.md`), and the milestone pages (`docs/feedback/MILESTONE-2.md`, `-2B.md`, `-3.md`), which name fixes by issue. Nothing was re-verified by playing.

An issue is put to close when its recorded fix is on main and nothing seen since says otherwise. It stays open when its fix is owed, in part, or not recorded; when the fault still showed in round C on a build that already had the fix (#48, #57, #61, #72, #76, #92, #94, and #69 by the regional stream's word); when it is on the after-round list (#250, #220, #221, #223, #181, #266, #146, #225, #230, the generator half of #229); or when the lead closes it after the confirming round (#216 to #219, #233, #263, #264).

**Closed on 16 December, 10:51 to 10:53 UTC, by the lead session on the owner's word ("yes close issues"):** all 50 issues marked "to close" below, each with a comment naming its fix and milestone. Before that, the study stream's own first close had been refused by its session's permission check at 09:50 UTC, and nothing else was tried until the owner answered.

## Totals

| | Count |
|---|---|
| To close (fix live on main) | 50 |
| Open | 155 |
| Closed earlier | 28 |
| **All** | **233** |

Open, by reason:

| Reason | Count |
|---|---|
| no fix recorded | 72 |
| fixed in part or fix owed (ROOT-CAUSES.md) | 33 |
| no commit recorded for a fix | 23 |
| after-round list or tomorrow's confirming round | 17 |
| a fix is on main, but the fault still showed in round C (or the stream says it is not fixed) | 7 |
| tracking issue | 3 |

## Every issue

| # | What | State | Fix and milestone, or why it stays open |
|---|---|---|---|
| [#33](https://github.com/tomavia-game/gen_engine/issues/33) | Finishing the finale does not win: Woolwind then asks for a boss fight | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#34](https://github.com/tomavia-game/gen_engine/issues/34) | An arctic survival world fails to build; the stand-in passes only by flattening the tool l… | closed | closed earlier (round A ledger, or by its stream) |
| [#35](https://github.com/tomavia-game/gen_engine/issues/35) | A greeting carrying advance_quest passes two stages: bosses and waves skipped, won in a mi… | closed | closed earlier (round A ledger, or by its stream) |
| [#36](https://github.com/tomavia-game/gen_engine/issues/36) | The accusation decides nothing: all three choices win, and the labels give it away | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#37](https://github.com/tomavia-game/gen_engine/issues/37) | Searching rooms before being asked softlocks: an early clue makes a find stage impossible | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#38](https://github.com/tomavia-game/gen_engine/issues/38) | A climbing platformer ships as one flat boss arena: no climb, rooms, jumps or hazards | closed | closed earlier (round A ledger, or by its stream) |
| [#39](https://github.com/tomavia-game/gen_engine/issues/39) | "Talk to" and "Reach" stages pass the tick they begin if the person was ever met or the pl… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#40](https://github.com/tomavia-game/gen_engine/issues/40) | The ending choice is never offered, comes after the win, or does nothing it promises | open | no commit recorded for a fix |
| [#41](https://github.com/tomavia-game/gen_engine/issues/41) | Promised seals are not built: the final area is open from the start, keys and bells open n… | closed | closed earlier (round A ledger, or by its stream) |
| [#42](https://github.com/tomavia-game/gen_engine/issues/42) | The ladder cuts chases to plain drives, including the hover-bike chase asked for in plan r… | to close (fix live) | 4e68c359, 8857f0b1, aae9d3e9, af6f46fd, bbf90e5b; Milestone 2 |
| [#43](https://github.com/tomavia-game/gen_engine/issues/43) | A "no fighting" open world ships with a sword-swinging crook, a defeat stage and a boss | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#44](https://github.com/tomavia-game/gen_engine/issues/44) | Floating sky islands, rope bridges and wind roads come out as one continuous ground with d… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#45](https://github.com/tomavia-game/gen_engine/issues/45) | A build that cannot be proven spends ten minutes and the whole model budget before it fail… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#46](https://github.com/tomavia-game/gen_engine/issues/46) | ensureTargets puts targets in the wrong place or copies one: stashes at home, "3 Relay Mas… | closed | closed earlier (round A ledger, or by its stream) |
| [#47](https://github.com/tomavia-game/gen_engine/issues/47) | A failed job says only "Something went wrong"; a cut game keeps no build record | to close (fix live) | 2d6edb11; Milestone 1 |
| [#48](https://github.com/tomavia-game/gen_engine/issues/48) | Job.changes says what a mission is now, not what was lost; some cuts are not listed | open | a fix is on main, but the fault still showed in round C (or the stream says it is not fixed) |
| [#49](https://github.com/tomavia-game/gen_engine/issues/49) | Games ship with verify errors: failed checklist lines are relabelled as warnings | closed | closed earlier (round A ledger, or by its stream) |
| [#50](https://github.com/tomavia-game/gen_engine/issues/50) | Text promises what the game lacks: gifts nobody gives, foes never fought, keys to nothing | open | no fix recorded |
| [#51](https://github.com/tomavia-game/gen_engine/issues/51) | A game asked to be tough plays gentle: auto-balance has one target window for every diffic… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#52](https://github.com/tomavia-game/gen_engine/issues/52) | Auto-balance shrinks the boss when minions do the damage, and ships when it misses | to close (fix live) | 728cef79, fa5be1e4; Milestone 2 |
| [#53](https://github.com/tomavia-game/gen_engine/issues/53) | A lost boss fight was answered by cutting every place; the minions were never touched | to close (fix live) | 44e86bbf, fa5be1e4; Milestone 2 |
| [#54](https://github.com/tomavia-game/gen_engine/issues/54) | A boss the build's playthrough never fought ships unbalanced and unproven | to close (fix live) | 413aa960, fa5be1e4; Milestone 2 |
| [#55](https://github.com/tomavia-game/gen_engine/issues/55) | The picker lets role and one shared word beat the look tags: kobold police, a loaf for a c… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#56](https://github.com/tomavia-game/gen_engine/issues/56) | The small asset-match model overrules a much better offline match and clears the poor-matc… | to close (fix live) | daffa93d; Milestone 1 |
| [#57](https://github.com/tomavia-game/gen_engine/issues/57) | Wrong species, sex or style: a goat as a king, Mrs. Oduya bearded, chibi beside realistic | open | a fix is on main, but the fault still showed in round C (or the stream says it is not fixed) |
| [#58](https://github.com/tomavia-game/gen_engine/issues/58) | Library gaps: no goat mount, no scarecrow or crow, no hotel interior, no clockwork owlet | closed | closed earlier (round A ledger, or by its stream) |
| [#59](https://github.com/tomavia-game/gen_engine/issues/59) | The tile set follows the wrong biome: a castle for a clock and a hotel, city props on a fa… | closed | closed earlier (round A ledger, or by its stream) |
| [#60](https://github.com/tomavia-game/gen_engine/issues/60) | Object art comes only from the mechanic's role: a bookcase is a stone block, pumpkins obel… | to close (fix live) | 00a7b0e7, cb3740dc; Milestone 1 |
| [#61](https://github.com/tomavia-game/gen_engine/issues/61) | Image allowance unused or spent on minor sprites while the hero or boss has no fitting pic… | open | a fix is on main, but the fault still showed in round C (or the stream says it is not fixed) |
| [#62](https://github.com/tomavia-game/gen_engine/issues/62) | One character, two looks: the NPC and the boss form are drawn as different characters | closed | closed earlier (round A ledger, or by its stream) |
| [#63](https://github.com/tomavia-game/gen_engine/issues/63) | The title card copies a wrong player sprite: goggles on the inspector, a girl for the scar… | closed | closed earlier (round A ledger, or by its stream) |
| [#64](https://github.com/tomavia-game/gen_engine/issues/64) | Nobody is questioned and no lie is caught: no way to show a clue to a suspect | open | no commit recorded for a fix |
| [#65](https://github.com/tomavia-game/gen_engine/issues/65) | The text pass cuts sentences at "Mr.": goal "Decide what to do.", "You named Mr. Case clos… | to close (fix live) | 89ef369d; Milestone 1 |
| [#66](https://github.com/tomavia-game/gen_engine/issues/66) | Rooms a story beat should unlock are open from the start: rule-opened doors have no gate | to close (fix live) | 04c973bf, be7e9deb; Milestone 1 |
| [#67](https://github.com/tomavia-game/gen_engine/issues/67) | The ladder's "Opening locked ways" removes every lock and puzzle, leaving keys to nothing | closed | closed earlier (round A ledger, or by its stream) |
| [#68](https://github.com/tomavia-game/gen_engine/issues/68) | In a wave arena the boss is live from the start instead of after the last wave | closed | closed earlier (round A ledger, or by its stream) |
| [#69](https://github.com/tomavia-game/gen_engine/issues/69) | Nothing to defend in a defend-the-field game: nothing attacks the pumpkins, no way to lose | open | a fix is on main, but the fault still showed in round C (or the stream says it is not fixed) |
| [#70](https://github.com/tomavia-game/gen_engine/issues/70) | Directions in every mouth: villains give directions, givers send you to themselves | open | no commit recorded for a fix |
| [#71](https://github.com/tomavia-game/gen_engine/issues/71) | "Escape the Spire Security" passes 0.1 s after it begins with 3 wanted stars still on | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#72](https://github.com/tomavia-game/gen_engine/issues/72) | Text still describes stages the ladder removed: "Chase Roan's hauler and wreck it" | open | a fix is on main, but the fault still showed in round C (or the stream says it is not fixed) |
| [#73](https://github.com/tomavia-game/gen_engine/issues/73) | The boss is fought under "Clear the guards"; his own stage passes at once, his taunt after… | to close (fix live) | 8857f0b1, 9347b152, aae9d3e9, c847f6f7; Milestone 1 |
| [#74](https://github.com/tomavia-game/gen_engine/issues/74) | After an escort the guide sends the player to the NPC's home district instead of where the… | to close (fix live) | 4a11be9f, 8857f0b1, aae9d3e9, e640c58b; Milestone 2 |
| [#75](https://github.com/tomavia-game/gen_engine/issues/75) | Mission enemies spawn on top of the player and die in a second or two | to close (fix live) | 460529db, 8857f0b1, aae9d3e9; Milestone 2 |
| [#76](https://github.com/tomavia-game/gen_engine/issues/76) | Mission lines name a different place than the target: "Find 3 Wool Tufts at Storm Crown" | open | no commit recorded for a fix |
| [#77](https://github.com/tomavia-game/gen_engine/issues/77) | "Yard Courier" promises Patch Kit deliveries and sends the player to drive taxi fares | open | no commit recorded for a fix |
| [#78](https://github.com/tomavia-game/gen_engine/issues/78) | A mission opens with a timed "Drive to the Signal Tower" given at the Signal Tower | to close (fix live) | 04024933, 10cfcfa, ee68769; Milestone 1 |
| [#79](https://github.com/tomavia-game/gen_engine/issues/79) | Two places called "Drip Loft" 33 tiles apart: bought at one, lived in at the other | closed | closed earlier (round A ledger, or by its stream) |
| [#80](https://github.com/tomavia-game/gen_engine/issues/80) | Companions join before the story frees or meets them: Tommy, Krall's prisoner until act 3,… | open | no commit recorded for a fix |
| [#81](https://github.com/tomavia-game/gen_engine/issues/81) | The Cannery Key sits in a strongbox reachable two missions before the mission that hands i… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#82](https://github.com/tomavia-game/gen_engine/issues/82) | "Tame your first sky-goat" tames a Cloud Sheep, and the player already owns the goat | open | no commit recorded for a fix |
| [#83](https://github.com/tomavia-game/gen_engine/issues/83) | A collect stage asks for the currency the player holds by the hundred, so it passes at onc… | to close (fix live) | 7caa382; Milestone 1 |
| [#84](https://github.com/tomavia-game/gen_engine/issues/84) | "Ring the 3 Calm Bells" is one bell pressed three times; the other two bells are never nee… | to close (fix live) | 089b1b4; Milestone 1 |
| [#85](https://github.com/tomavia-game/gen_engine/issues/85) | Side activities ship unplayed; the bot remounts every second chasing a far NPC | open | no commit recorded for a fix |
| [#86](https://github.com/tomavia-game/gen_engine/issues/86) | Shop prices are not checked against what the game pays: a 60-penny sword in an 11-penny ga… | open | no fix recorded |
| [#87](https://github.com/tomavia-game/gen_engine/issues/87) | Vehicles: an unused picture beats the right kind; siren cars never get police art | closed | closed earlier (round A ledger, or by its stream) |
| [#88](https://github.com/tomavia-game/gen_engine/issues/88) | Projectiles use the shooter's tags: revolver bullets are arrows, a cog is a shuriken | to close (fix live) | 00a7b0e7; Milestone 1 |
| [#89](https://github.com/tomavia-game/gen_engine/issues/89) | A 1930s town gets modern cars and a vending machine: no era axis, no period art | closed | closed earlier (round A ledger, or by its stream) |
| [#90](https://github.com/tomavia-game/gen_engine/issues/90) | "Drive to" for a goat you ride: mounts are worded as cars | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#91](https://github.com/tomavia-game/gen_engine/issues/91) | Riding a mount over a building's doorway takes the rider inside on foot | to close (fix live) | 021dda8; Milestone 1 |
| [#92](https://github.com/tomavia-game/gen_engine/issues/92) | Engine grammar of names: "Defeat the Victor Krall", "3 Relay Mast As", "in Clock Face" | open | a fix is on main, but the fault still showed in round C (or the stream says it is not fixed) |
| [#93](https://github.com/tomavia-game/gen_engine/issues/93) | Model strings clipped mid-sentence: summary, tone, plan pitch, a choice label | closed | closed earlier (round A ledger, or by its stream) |
| [#94](https://github.com/tomavia-game/gen_engine/issues/94) | Games far shorter than asked: one to three minutes for "five to eight" | open | a fix is on main, but the fault still showed in round C (or the stream says it is not fixed) |
| [#95](https://github.com/tomavia-game/gen_engine/issues/95) | 18+ confirmed and strong language asked for, but the game has none | open | no commit recorded for a fix |
| [#96](https://github.com/tomavia-game/gen_engine/issues/96) | Regional cuts leave dead parts: beetles never placed, keys to nothing, a dark cellar | closed | closed earlier (round A ledger, or by its stream) |
| [#97](https://github.com/tomavia-game/gen_engine/issues/97) | A wall-jump shaft right after a landing builds a world the bot cannot route while checkWor… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#98](https://github.com/tomavia-game/gen_engine/issues/98) | The "Frozen Pearls" chest gives nothing: written with a flag and no item | to close (fix live) | 03ca4a32; Milestone 1 |
| [#99](https://github.com/tomavia-game/gen_engine/issues/99) | The top-view bot dies five times on spikes with a free lane beside it | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#100](https://github.com/tomavia-game/gen_engine/issues/100) | No difficulty question for a story adventure; "no fighting" ships as standard | open | no fix recorded |
| [#101](https://github.com/tomavia-game/gen_engine/issues/101) | No notice that a mystery with interrogation and deduction is at the edge of what the engin… | to close (fix live) | ae3aab6e; Milestone 1 |
| [#102](https://github.com/tomavia-game/gen_engine/issues/102) | "I am alone" became a cast of nine with a rival, a shopkeeper and a monster boss | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#103](https://github.com/tomavia-game/gen_engine/issues/103) | The open-world map legend calls every law faction "the police" | to close (fix live) | 8857f0b1, 96a88d5d, aae9d3e9; Milestone 1 |
| [#104](https://github.com/tomavia-game/gen_engine/issues/104) | The plan card repeats the loop sentence among the systems and does not show the chosen cam… | closed | closed earlier (round A ledger, or by its stream) |
| [#105](https://github.com/tomavia-game/gen_engine/issues/105) | The flooded archive has no water where it is drowned; the swim vest is never needed | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#106](https://github.com/tomavia-game/gen_engine/issues/106) | "Rescue" is a conversation in regional games: the scribes stay in the dungeon and nobody c… | open | no commit recorded for a fix |
| [#107](https://github.com/tomavia-game/gen_engine/issues/107) | renameProtected turned "Harvest Moon Stag" into "Thiadoth Vetreir Stag" everywhere the pla… | closed | closed earlier (round A ledger, or by its stream) |
| [#108](https://github.com/tomavia-game/gen_engine/issues/108) | Wave counts disagree: "Survive nine waves" in the text, "Survive 1 wave" in the tracker | closed | closed earlier (round A ledger, or by its stream) |
| [#109](https://github.com/tomavia-game/gen_engine/issues/109) | Wave rewards also lie in chests by the start: every weapon in the first ten seconds | closed | closed earlier (round A ledger, or by its stream) |
| [#110](https://github.com/tomavia-game/gen_engine/issues/110) | Races are six checkpoints on one street and last six seconds | open | no commit recorded for a fix |
| [#111](https://github.com/tomavia-game/gen_engine/issues/111) | The shop sells "Static Grenade" and "Static Grenades" as two different things | closed | closed earlier (round A ledger, or by its stream) |
| [#112](https://github.com/tomavia-game/gen_engine/issues/112) | The progress list shows "Writing, casting and painting" running during playtesting and pac… | closed | closed earlier (round A ledger, or by its stream) |
| [#113](https://github.com/tomavia-game/gen_engine/issues/113) | While the plan is written the progress screen shows 5% and every stage pending | closed | closed earlier (round A ledger, or by its stream) |
| [#114](https://github.com/tomavia-game/gen_engine/issues/114) | verify's flag.unused is false for flags read by barks and endings, so its real warnings ge… | to close (fix live) | 098fa631; Milestone 1 |
| [#115](https://github.com/tomavia-game/gen_engine/issues/115) | verify false alarms: "Tame" is not a verb, a shop unaffordable in a rich game | open | no fix recorded |
| [#116](https://github.com/tomavia-game/gen_engine/issues/116) | "Bigger and bigger waves" are 3 to 7 enemies each, 47 in the whole night | open | no fix recorded |
| [#117](https://github.com/tomavia-game/gen_engine/issues/117) | The sheet promises ten to fifteen minutes for an open world while the spec says thirty | to close (fix live) | ab67a19d; Milestone 1 |
| [#118](https://github.com/tomavia-game/gen_engine/issues/118) | After a big cut the briefing repeats the goal three times: "Defeat the Brass Owl in Clock … | closed | closed earlier (round A ledger, or by its stream) |
| [#119](https://github.com/tomavia-game/gen_engine/issues/119) | The sheet asks open-world questions for a side-view platformer | closed | closed earlier (round A ledger, or by its stream) |
| [#120](https://github.com/tomavia-game/gen_engine/issues/120) | Pearls in the Snow text: two toasts for one lie, an Accuse Altar that is not there | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#121](https://github.com/tomavia-game/gen_engine/issues/121) | Intake flags "police" as an 18+ theme for a cosy detective story with an inspector | to close (fix live) | e3bb5d9c; Milestone 1 |
| [#122](https://github.com/tomavia-game/gen_engine/issues/122) | The Drowned Archive text: the hero called "Girl", a boss saying jump in a top view | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#123](https://github.com/tomavia-game/gen_engine/issues/123) | Playthrough study 2026-12-14, round A: tracking (138 issues) | open | tracking issue |
| [#124](https://github.com/tomavia-game/gen_engine/issues/124) | Tough is not tough: a "tough precision platformer" is won from a fresh start in 37 seconds… | closed | closed earlier (round A ledger, or by its stream) |
| [#125](https://github.com/tomavia-game/gen_engine/issues/125) | Each fall puts the Stag back to full health while the waves run on: the boss must be won i… | open | no fix recorded |
| [#126](https://github.com/tomavia-game/gen_engine/issues/126) | In a side-view boss fight the boss bar and caption cover the floor, hiding the player | open | no fix recorded |
| [#127](https://github.com/tomavia-game/gen_engine/issues/127) | A "no fighting" mystery places a biting hound on the only way on: 84 of 100 hp lost, no we… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#128](https://github.com/tomavia-game/gen_engine/issues/128) | "Flask Hunt" finds any stash, not flasks: the flask chip stays 0 / 6 and the hunt leads in… | open | no commit recorded for a fix |
| [#129](https://github.com/tomavia-game/gen_engine/issues/129) | A landmark is drawn as a fire hydrant as tall as a two-storey house, in the opening view | closed | closed earlier (round A ledger, or by its stream) |
| [#130](https://github.com/tomavia-game/gen_engine/issues/130) | The Revolver the story hands over has no rounds, and the tutorial tells the player to fire… | open | no fix recorded |
| [#131](https://github.com/tomavia-game/gen_engine/issues/131) | The Beer Truck is no faster than running, so the timed crate run is done on foot | open | no fix recorded |
| [#132](https://github.com/tomavia-game/gen_engine/issues/132) | Leaving a building the 3D world stays black for seconds while the game runs on | to close (fix live) | 2deb2622; Milestone 2 |
| [#133](https://github.com/tomavia-game/gen_engine/issues/133) | The chest prompt shows an internal id: "Use pumpkin field chest o5" | open | no commit recorded for a fix |
| [#134](https://github.com/tomavia-game/gen_engine/issues/134) | The knockout card does not fit what happened: "You fell" for spikes, no card at all for an… | open | no commit recorded for a fix |
| [#135](https://github.com/tomavia-game/gen_engine/issues/135) | In a room that shuts its doors the guide keeps pointing at the far exit and never says wha… | to close (fix live) | 88a847db; Milestone 2b |
| [#136](https://github.com/tomavia-game/gen_engine/issues/136) | Nothing tells a person how the owl's shield works; the item text points to a bell outside … | open | no commit recorded for a fix |
| [#137](https://github.com/tomavia-game/gen_engine/issues/137) | Rules keyed to "wave N cleared" never fire when waves overlap: rewards and the darkening n… | open | no commit recorded for a fix |
| [#138](https://github.com/tomavia-game/gen_engine/issues/138) | The quest giver's repeat line never moves on: after both clues she still asks for the Torn… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#139](https://github.com/tomavia-game/gen_engine/issues/139) | In top view the player walks into the person they talk to and the two sprites merge | open | no fix recorded |
| [#140](https://github.com/tomavia-game/gen_engine/issues/140) | Open-world HUD boxes overlap or cut their text: call card over the objective, toast over t… | open | no fix recorded |
| [#141](https://github.com/tomavia-game/gen_engine/issues/141) | The tracker cuts quest titles longer than about 30 letters: "GUARD THE PUMPKIN FIELD TILL … | open | no fix recorded |
| [#142](https://github.com/tomavia-game/gen_engine/issues/142) | A large pale boss's white hit flash hides the player standing under it | to close (fix live) | 2deb2622; Milestone 2 |
| [#143](https://github.com/tomavia-game/gen_engine/issues/143) | Fog is drawn as brown blurred blobs over the camera, like smudges on a lens | to close (fix live) | 2deb2622; Milestone 2 |
| [#144](https://github.com/tomavia-game/gen_engine/issues/144) | Interiors look like walled yards on a street, and ordinary buildings have no minimap | open | no fix recorded |
| [#145](https://github.com/tomavia-game/gen_engine/issues/145) | Region banners repeat the region's name: "QUILLBY TOWN: TALK TO MAREN..." under "Quillby T… | open | no commit recorded for a fix |
| [#146](https://github.com/tomavia-game/gen_engine/issues/146) | The rain-soaked orbital station is drawn as a dry red-brick old town under a blue sky | open | after-round list or tomorrow's confirming round |
| [#147](https://github.com/tomavia-game/gen_engine/issues/147) | Getting arrested completes "Lose the Spire Security": the escape stage passes and the crat… | open | no fix recorded |
| [#148](https://github.com/tomavia-game/gen_engine/issues/148) | In small interiors the chase camera faces a wall: the player is cut off, the person to tal… | open | no fix recorded |
| [#149](https://github.com/tomavia-game/gen_engine/issues/149) | The tutorial's driving tip names the starting vehicle while the step asks to steal another | open | no fix recorded |
| [#150](https://github.com/tomavia-game/gen_engine/issues/150) | A companion offers his missions wherever he follows: "Pier Row Bounty" offered in the Tar … | open | no fix recorded |
| [#151](https://github.com/tomavia-game/gen_engine/issues/151) | Street events send the player into a district that is still locked: a trader "in the Tar Y… | open | no fix recorded |
| [#152](https://github.com/tomavia-game/gen_engine/issues/152) | The finale is offered 180 m from where the mission before ends, by the Cannery gate the ke… | open | no fix recorded |
| [#153](https://github.com/tomavia-game/gen_engine/issues/153) | A companion's orders take the action keys: with Moss beside you the Drip Loft cannot be bo… | open | no commit recorded for a fix |
| [#154](https://github.com/tomavia-game/gen_engine/issues/154) | A key press meant for the last dialogue restarted the game from the end card: the first wi… | open | no commit recorded for a fix |
| [#155](https://github.com/tomavia-game/gen_engine/issues/155) | The end card covers the verdict in the tick it appears: only "You named Mr. Case closed." … | open | no commit recorded for a fix |
| [#156](https://github.com/tomavia-game/gen_engine/issues/156) | The "!" job marker hangs over people with no job to offer: a companion, a giver with nothi… | open | no fix recorded |
| [#157](https://github.com/tomavia-game/gen_engine/issues/157) | The weapon card says "No ammo needed" for the Fire Bottle, a counted throwable | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#158](https://github.com/tomavia-game/gen_engine/issues/158) | On a mount with library art the rider is not drawn: a saddled horse runs off with nobody o… | open | no fix recorded |
| [#159](https://github.com/tomavia-game/gen_engine/issues/159) | A shop stall is placed on a house's doorway: walking up to the shopkeeper takes the player… | open | no fix recorded |
| [#160](https://github.com/tomavia-game/gen_engine/issues/160) | After leaving a building the chase camera is inside the roof or a wall | open | no fix recorded |
| [#161](https://github.com/tomavia-game/gen_engine/issues/161) | A bark's speech bubble grows to a quarter of the screen when the speaker is near the camer… | open | no fix recorded |
| [#162](https://github.com/tomavia-game/gen_engine/issues/162) | A person standing by the mount takes E: "Get on the Bramble" opens Barley's lines instead | open | no fix recorded |
| [#163](https://github.com/tomavia-game/gen_engine/issues/163) | A safehouse bed inside a cottage is drawn as a whole log cabin | open | no fix recorded |
| [#164](https://github.com/tomavia-game/gen_engine/issues/164) | The hunger hint is shown in a game with no hunger, and the taming food sits on the eat key | open | no fix recorded |
| [#165](https://github.com/tomavia-game/gen_engine/issues/165) | A village district's open ground is indoor wooden floorboards, meeting the meadow in strai… | open | no fix recorded |
| [#166](https://github.com/tomavia-game/gen_engine/issues/166) | "Make the crows a little slower" left their speed alone and lowered power and aggression i… | open | no fix recorded |
| [#167](https://github.com/tomavia-game/gen_engine/issues/167) | A one-enemy revision re-balanced the boss: the Stag's health went from x1.46 to x2.31 and … | open | no fix recorded |
| [#168](https://github.com/tomavia-game/gen_engine/issues/168) | A revision of a private draft ends as "published" while the game stays unpublished at vers… | open | no fix recorded |
| [#169](https://github.com/tomavia-game/gen_engine/issues/169) | the sky-islands open world fails to build on the Milestone 1 site after 453 s and $2.13 | open | no fix recorded |
| [#170](https://github.com/tomavia-game/gen_engine/issues/170) | the no-fighting hotel mystery fails to build on the Milestone 1 site (softlock, core lost) | open | no fix recorded |
| [#171](https://github.com/tomavia-game/gen_engine/issues/171) | an open world that cannot be proven still tells the creator only "Something went wrong" | open | no fix recorded |
| [#172](https://github.com/tomavia-game/gen_engine/issues/172) | the failure sentence blames "the hazards in Wine Cellar" in a game asked to have no fighti… | open | no fix recorded |
| [#173](https://github.com/tomavia-game/gen_engine/issues/173) | A burning hover-bike is drawn as a burnt four-wheeled car while it is still being ridden | open | no fix recorded |
| [#174](https://github.com/tomavia-game/gen_engine/issues/174) | A world sign comes between the chase camera and the player: a giant "d" covers 40% of the … | open | no fix recorded |
| [#175](https://github.com/tomavia-game/gen_engine/issues/175) | At 4 stars an Interceptor runs over a bystander and its own marksman on the way to the pla… | open | no fix recorded |
| [#176](https://github.com/tomavia-game/gen_engine/issues/176) | The hero pick does not fit the game: the archive's scribe-rescuer is drawn as a cook (chr_… | open | no fix recorded |
| [#177](https://github.com/tomavia-game/gen_engine/issues/177) | Library pictures were replaced under their old file names: stored games cut the new sheet … | open | no fix recorded |
| [#178](https://github.com/tomavia-game/gen_engine/issues/178) | Straw Sentinel promises a level bar filled by collecting seeds; experience comes only from… | open | no fix recorded |
| [#179](https://github.com/tomavia-game/gen_engine/issues/179) | The live asset job matched the bare slot list while every audit used the refined needs: a … | open | no fix recorded |
| [#180](https://github.com/tomavia-game/gen_engine/issues/180) | Study round B (2026-12-14, Milestone 1 site): tracking | open | tracking issue |
| [#181](https://github.com/tomavia-game/gen_engine/issues/181) | the plate step marks the plate, not the block, and moves on to the next step while the pla… | open | after-round list or tomorrow's confirming round |
| [#182](https://github.com/tomavia-game/gen_engine/issues/182) | off their own Rain Skimmer, the guide sends the player 25 m back to "the Rain Skimmer at N… | open | no fix recorded |
| [#183](https://github.com/tomavia-game/gen_engine/issues/183) | a giver with two activities only ever offers the first: Parcel Run can never be taken whil… | open | no commit recorded for a fix |
| [#184](https://github.com/tomavia-game/gen_engine/issues/184) | the first mission's Liquor Truck is parked on the tavern's doorway: walking to it takes th… | open | no fix recorded |
| [#185](https://github.com/tomavia-game/gen_engine/issues/185) | the visual check is skipped without a word: the page's screenshots arrive 0.2 s after the … | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#186](https://github.com/tomavia-game/gen_engine/issues/186) | two ways to Stag Hill: the toast and banner send the player into a portal by the start, th… | open | no fix recorded |
| [#187](https://github.com/tomavia-game/gen_engine/issues/187) | raw ids reach the player: "Use gear works sign o9" at a generated sign, "Opens the face_do… | open | no fix recorded |
| [#188](https://github.com/tomavia-game/gen_engine/issues/188) | "Find 3 Brass Cogs hidden in secret nooks" is done by walking: 39 Brass Cogs lie on the ro… | open | no fix recorded |
| [#189](https://github.com/tomavia-game/gen_engine/issues/189) | the clock's swinging pendulums, spinning gears and falling weights are scenery; the intro … | open | no fix recorded |
| [#190](https://github.com/tomavia-game/gen_engine/issues/190) | A game made today is refused an edit as "made with an older version of the engine": a hove… | open | no fix recorded |
| [#191](https://github.com/tomavia-game/gen_engine/issues/191) | "Make the security patrols tougher" is refused as unsupported while the page suggests "Mak… | open | no fix recorded |
| [#192](https://github.com/tomavia-game/gen_engine/issues/192) | An edit that adds water and one puzzle is refused because the new version "changed parts y… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#193](https://github.com/tomavia-game/gen_engine/issues/193) | a "For sale" sign is half hidden behind a building, or half off screen under the wanted pa… | open | no fix recorded |
| [#194](https://github.com/tomavia-game/gen_engine/issues/194) | in first person a grass tuft fills the whole view when the player stands in it | open | no fix recorded |
| [#195](https://github.com/tomavia-game/gen_engine/issues/195) | an ice shelf is covered in lush green grass tufts: scenery does not follow the cold biome | open | no commit recorded for a fix |
| [#196](https://github.com/tomavia-game/gen_engine/issues/196) | the arctic survival game's tool ladder has no first rung: the Salvage Pick that opens the … | open | no fix recorded |
| [#197](https://github.com/tomavia-game/gen_engine/issues/197) | the Peak Path portal at the Radio Mast leads into the sealed Storm Peak arena with no gate… | open | no fix recorded |
| [#198](https://github.com/tomavia-game/gen_engine/issues/198) | "Survive the first night at Camp Clearing" is a 40-second timer passed at noon, and the te… | open | no fix recorded |
| [#199](https://github.com/tomavia-game/gen_engine/issues/199) | "I lose if all the pumpkins are smashed" is published as text only: no lose condition, pum… | open | no commit recorded for a fix |
| [#200](https://github.com/tomavia-game/gen_engine/issues/200) | "The Stag only in the last wave" is not made, the change line reads as if it were, and the… | open | no fix recorded |
| [#201](https://github.com/tomavia-game/gen_engine/issues/201) | "Nine waves" left "8 waves" in the synopsis and intro and the portal rule on wave 8, and c… | open | no fix recorded |
| [#202](https://github.com/tomavia-game/gen_engine/issues/202) | "Let the beetles attack the pumpkins" made both beetles more aggressive and one faster: a … | open | no fix recorded |
| [#203](https://github.com/tomavia-game/gen_engine/issues/203) | The edit's done card shows the first three change lines and drops the rest without saying … | open | no fix recorded |
| [#204](https://github.com/tomavia-game/gen_engine/issues/204) | "Add two rooms with pendulums and moving gears to jump across" put the pendulums and gears… | open | no fix recorded |
| [#205](https://github.com/tomavia-game/gen_engine/issues/205) | Adding two rooms silently re-balanced the owl (damage x0.2 to x0.1) and left text that say… | open | no fix recorded |
| [#206](https://github.com/tomavia-game/gen_engine/issues/206) | "Make the owl a bit easier" raised the owl's damage multiplier from x0.1 to x0.18 while lo… | open | no fix recorded |
| [#207](https://github.com/tomavia-game/gen_engine/issues/207) | "Rename the boss to Silas Crane and make him talk more before the last fight": he already … | open | no fix recorded |
| [#208](https://github.com/tomavia-game/gen_engine/issues/208) | A boss's phase-1 bark is never shown: the fight opens with the intro and barks play only o… | open | no fix recorded |
| [#210](https://github.com/tomavia-game/gen_engine/issues/210) | a build stage counts only blocks placed while it is active, so the guide has the player ma… | open | no fix recorded |
| [#211](https://github.com/tomavia-game/gen_engine/issues/211) | A death or an arrest passes an escape stage: the bot "wins" Break the Valve Locks' escape … | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#212](https://github.com/tomavia-game/gen_engine/issues/212) | A member listed in two factions makes a hide that can never be quiet: gang gunmen also lis… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#213](https://github.com/tomavia-game/gen_engine/issues/213) | The stored boss rush of the four seasons never had a whole won playthrough; it passed on a… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#214](https://github.com/tomavia-game/gen_engine/issues/214) | Verification's injection checks stop on a wall-clock budget of at most 4 s and say nothing… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#215](https://github.com/tomavia-game/gen_engine/issues/215) | Study round C (2026-12-16, Milestone 2 site): tracking | open | tracking issue |
| [#216](https://github.com/tomavia-game/gen_engine/issues/216) | the zombie port city fails to build after 485 s and $2.75: the first mission needs Scrap, … | open | after-round list or tomorrow's confirming round |
| [#217](https://github.com/tomavia-game/gen_engine/issues/217) | the open-world bot's crafting planner follows a recipe that loops back on itself and never… | open | after-round list or tomorrow's confirming round |
| [#218](https://github.com/tomavia-game/gen_engine/issues/218) | "Find the Scrap in Ferry Terminal": the stage line, the giver's lines and the failure sent… | open | after-round list or tomorrow's confirming round |
| [#219](https://github.com/tomavia-game/gen_engine/issues/219) | the Shambler, the zombie of the start district, is a member of the friendly ferry crew, so… | open | after-round list or tomorrow's confirming round |
| [#220](https://github.com/tomavia-game/gen_engine/issues/220) | "If I fall I start a new run with a different chain of rooms": every run of the roguelite … | open | after-round list or tomorrow's confirming round |
| [#221](https://github.com/tomavia-game/gen_engine/issues/221) | the roguelite's text promises a Fold after every room; Folds come with experience levels, … | open | after-round list or tomorrow's confirming round |
| [#222](https://github.com/tomavia-game/gen_engine/issues/222) | a "balanced" one-life roguelite ships although the build's own average player lost it and … | to close (fix live) | 7048aca2; Milestone 2b |
| [#223](https://github.com/tomavia-game/gen_engine/issues/223) | the change line says the quest lost "Clear the Ink Study rooms", but the way to Shred Hall… | open | after-round list or tomorrow's confirming round |
| [#224](https://github.com/tomavia-game/gen_engine/issues/224) | in a permadeath game the down card offers "Try again", which does nothing; the run ends 1.… | to close (fix live) | stream D, packages/runtime/src/ui/; Milestone 2b |
| [#225](https://github.com/tomavia-game/gen_engine/issues/225) | in a top_chambers game the first person to talk to is placed on the player's start: the fi… | open | after-round list or tomorrow's confirming round |
| [#226](https://github.com/tomavia-game/gen_engine/issues/226) | the Gold Foil Fold "You get more max health" adds 1% (100 to 101) | to close (fix live) | 80ef67d9; Milestone 2b |
| [#227](https://github.com/tomavia-game/gen_engine/issues/227) | "I pick one new utensil power after each win" is not made and not told: no choice after an… | to close (fix live) | 80ef67d9; Milestone 2b |
| [#228](https://github.com/tomavia-game/gen_engine/issues/228) | "Just the bosses: skip the walking" makes a walk with two chests and three waves before th… | to close (fix live) | 80ef67d9; Milestone 2b |
| [#229](https://github.com/tomavia-game/gen_engine/issues/229) | two Grand Souffles are placed in the Grand Oven: a side arena whose first fight beat is no… | open | after-round list or tomorrow's confirming round |
| [#230](https://github.com/tomavia-game/gen_engine/issues/230) | the regional bot softlocks on a flat floor: it decides the last boss needs a dash nothing … | open | after-round list or tomorrow's confirming round |
| [#231](https://github.com/tomavia-game/gen_engine/issues/231) | a playful kitchen boss rush is drawn as a dungeon and a temple: a gallows with a cage at t… | to close (fix live) | 22c94cee; Milestone 2b |
| [#232](https://github.com/tomavia-game/gen_engine/issues/232) | at full health under tough the heart row shows four and a half hearts | to close (fix live) | stream D, packages/runtime/src/ui/; Milestone 2b |
| [#233](https://github.com/tomavia-game/gen_engine/issues/233) | a desert survival open world asked for on the Savant path is made as a two-stage side-view… | open | after-round list or tomorrow's confirming round |
| [#234](https://github.com/tomavia-game/gen_engine/issues/234) | "Signal Tower Dunes" in a sandstorm prompt is drawn as green overgrown ruins in the rain a… | to close (fix live) | 80ef67d9; Milestone 2b |
| [#235](https://github.com/tomavia-game/gen_engine/issues/235) | a relaxed game ships with waves its own newcomer profile calls too hard (a fall and 44% he… | to close (fix live) | 7048aca2; Milestone 2b |
| [#236](https://github.com/tomavia-game/gen_engine/issues/236) | the done page's work order says "Designing the game 18 ms" after nine minutes of writing t… | to close (fix live) | db72243b; Milestone 2b |
| [#237](https://github.com/tomavia-game/gen_engine/issues/237) | a district's waves, started inside one of its buildings, freeze when the player leaves and… | to close (fix live) | fa7553de, 9e696942; Milestone 2b |
| [#238](https://github.com/tomavia-game/gen_engine/issues/238) | in an open-world western the Stagecoach is drawn as a modern red box truck although the li… | to close (fix live) | 22c94cee; Milestone 2b |
| [#239](https://github.com/tomavia-game/gen_engine/issues/239) | in first person every horse is ridden with a car's steering wheel | open | no fix recorded |
| [#240](https://github.com/tomavia-game/gen_engine/issues/240) | a steal stage's clock is measured from the door to the drop-off, not through the vehicle: … | to close (fix live) | fa7553de, 9e696942; Milestone 2b |
| [#241](https://github.com/tomavia-game/gen_engine/issues/241) | the rail baron's Iron Guards are members of the Sheriff's Posse, so every guard the story … | to close (fix live) | fa7553de, 9e696942; Milestone 2b |
| [#242](https://github.com/tomavia-game/gen_engine/issues/242) | A failed judge call is logged only as "error=error": the provider's reason is lost | to close (fix live) | 22c94cee; Milestone 2b |
| [#243](https://github.com/tomavia-game/gen_engine/issues/243) | the first repair rung opens a metroidvania's dash and swim gates as "soft gates": every wa… | to close (fix live) | packages/pipeline/src/stages/ (fixes.ts, core.ts, repair.ts); Milestone 2b |
| [#244](https://github.com/tomavia-game/gen_engine/issues/244) | a move that comes from a chest does not count as the region's ability, so the dash, double… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#245](https://github.com/tomavia-game/gen_engine/issues/245) | cuts leave dead parts: Tide Stars with a reward nobody gives, a Driftwood Wall that is a p… | open | no fix recorded |
| [#246](https://github.com/tomavia-game/gen_engine/issues/246) | in a side hub two ways out share one doorway: the Sunken Reef's way to the Echo Caves can … | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#247](https://github.com/tomavia-game/gen_engine/issues/247) | the gift choice "Go on." quietly grants the Swift Charm | open | no fix recorded |
| [#248](https://github.com/tomavia-game/gen_engine/issues/248) | the Canyon Cup, the racing game's final race, has no race in it: "Race Rook through 8 gate… | to close (fix live) | 2a446ac8, 70b6975e; Milestone 3 |
| [#249](https://github.com/tomavia-game/gen_engine/issues/249) | the ladder cut Mill Run's clock: a race with no rival and no time limit is six checkpoints… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#250](https://github.com/tomavia-game/gen_engine/issues/250) | "earn money to buy faster cars between races": the one faster car is handed over free at t… | open | after-round list or tomorrow's confirming round |
| [#251](https://github.com/tomavia-game/gen_engine/issues/251) | in a racing game asked to have "no weapons and no fighting", the Highway Patrol are walker… | to close (fix live) | 2a446ac8; Milestone 3 |
| [#252](https://github.com/tomavia-game/gen_engine/issues/252) | the chase camera's first frame shows the hero as a sliver of hair at the bottom edge, unde… | open | no fix recorded |
| [#253](https://github.com/tomavia-game/gen_engine/issues/253) | Dee's Garage, the player's home and the first giver's door, carries "FOR SALE: 400 Garage … | open | no fix recorded |
| [#254](https://github.com/tomavia-game/gen_engine/issues/254) | the sheet's notice says "there is no a race track with laps and a starting grid" | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#255](https://github.com/tomavia-game/gen_engine/issues/255) | an open world's edit ("add a stagecoach chase") published a version whose balance lost the… | to close (fix live) | 08356d97, f8849d34; Milestone 2b |
| [#256](https://github.com/tomavia-game/gen_engine/issues/256) | "Give me one more life per run" is answered "no setting for lives" and then publishes an e… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#257](https://github.com/tomavia-game/gen_engine/issues/257) | "add a merchant who sells healing" re-laid the map, opened the Ink Study from the start an… | to close (fix live) | 08356d97, f8849d34; Milestone 2b |
| [#258](https://github.com/tomavia-game/gen_engine/issues/258) | a refused edit offers suggestions unrelated to the request | to close (fix live) | 08356d97, f8849d34; Milestone 2b |
| [#259](https://github.com/tomavia-game/gen_engine/issues/259) | the intro says to talk to Sable first; the goal card's first step and the only marker skip… | open | no fix recorded |
| [#260](https://github.com/tomavia-game/gen_engine/issues/260) | the human check never judges the boss's region: the Blot Cellar's guarded rooms kill the m… | to close (fix live) | 7063ef5b; Milestone 3 |
| [#261](https://github.com/tomavia-game/gen_engine/issues/261) | two Brass Key puzzles on one floor: the generated block-and-plate room comes first, so the… | open | no fix recorded |
| [#262](https://github.com/tomavia-game/gen_engine/issues/262) | the puzzle room's sign says "The way on answers to something in this room." where the play… | open | fixed in part or fix owed (ROOT-CAUSES.md) |
| [#263](https://github.com/tomavia-game/gen_engine/issues/263) | redline-canyon cannot take any content edit: the rebuild on the new build drops the Patrol… | open | after-round list or tomorrow's confirming round |
| [#264](https://github.com/tomavia-game/gen_engine/issues/264) | "Add a shop that sells a stronger claw" is refused because the new text names the wrong se… | open | after-round list or tomorrow's confirming round |
| [#265](https://github.com/tomavia-game/gen_engine/issues/265) | "Make the caves darker and more mysterious" is unproven: "the new version also changed par… | to close (fix live) | 10d68c91; Milestone 3 |
| [#266](https://github.com/tomavia-game/gen_engine/issues/266) | a refused edit costs $0.22 to $0.86 of model work before the refusal | open | after-round list or tomorrow's confirming round |
