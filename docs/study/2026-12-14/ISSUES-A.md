# Round A issues

138 GitHub issues; tracking issue [#123](https://github.com/tomavia-game/gen_engine/issues/123). Label `study-2026-12-14`; each also carries `stream:<owner>`, `area:<package>` and `severity:<level>`. Source: `issues-a.json` (filed with `scripts/study/file-issues.mjs`); comments added to existing issues from the real-player passes: `issues-a-additions.json` (64). What to check for each after a deploy: `CHECK-AFTER-DEPLOY.md`.

| Owner | Blocker | Major | Minor | Polish | Total |
|---|---|---|---|---|---|
| B | 0 | 3 | 1 | 2 | 6 |
| C | 0 | 0 | 8 | 3 | 11 |
| D | 0 | 3 | 0 | 5 | 8 |
| E | 0 | 0 | 1 | 1 | 2 |
| F | 0 | 2 | 0 | 2 | 4 |
| G | 0 | 7 | 2 | 1 | 10 |
| I | 0 | 7 | 5 | 2 | 14 |
| K | 2 | 8 | 27 | 5 | 42 |
| L | 4 | 8 | 22 | 7 | 41 |
| **All** | 6 | 38 | 66 | 28 | 138 |

## Stream B

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#61](https://github.com/tomavia-game/gen_engine/issues/61) | major | pipeline | Image allowance unused or spent on minor sprites while the hero or boss has no fitting picture | cannery-row-06, sky-shepherd-05, clockwork-mouse-10, drowned-archive-07, pumpkin-watch-04 |
| [#62](https://github.com/tomavia-game/gen_engine/issues/62) | major | pipeline | One character, two looks: the NPC and the boss form are drawn as different characters | ringside-couriers-18, cannery-row-06, sky-shepherd-05 |
| [#63](https://github.com/tomavia-game/gen_engine/issues/63) | major | pipeline | The title card copies a wrong player sprite: goggles on the inspector, a girl for the scarecrow | hotel-heron-11, drowned-archive-07, pumpkin-watch-04 |
| [#132](https://github.com/tomavia-game/gen_engine/issues/132) | minor | runtime | Leaving a building the 3D world stays black for seconds while the game runs on | cannery-row-19 |
| [#142](https://github.com/tomavia-game/gen_engine/issues/142) | polish | runtime | A large pale boss's white hit flash hides the player standing under it | pumpkin-watch-16 |
| [#143](https://github.com/tomavia-game/gen_engine/issues/143) | polish | runtime | Fog is drawn as brown blurred blobs over the camera, like smudges on a lens | cannery-row-23 |

## Stream C

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#90](https://github.com/tomavia-game/gen_engine/issues/90) | minor | sim | "Drive to" for a goat you ride: mounts are worded as cars | sky-shepherd-09, sky-shepherd-27 |
| [#91](https://github.com/tomavia-game/gen_engine/issues/91) | minor | sim | Riding a mount over a building's doorway takes the rider inside on foot | sky-shepherd-14 |
| [#130](https://github.com/tomavia-game/gen_engine/issues/130) | minor | sim | The Revolver the story hands over has no rounds, and the tutorial tells the player to fire it | cannery-row-22, ringside-couriers-27 |
| [#131](https://github.com/tomavia-game/gen_engine/issues/131) | minor | sim | The Beer Truck is no faster than running, so the timed crate run is done on foot | cannery-row-27 |
| [#134](https://github.com/tomavia-game/gen_engine/issues/134) | minor | runtime | The knockout card does not fit what happened: "You fell" for spikes, no card at all for an arrest | hotel-heron-19, cannery-row-26, ringside-couriers-33, hotel-heron-24, ringside-couriers-37 |
| [#139](https://github.com/tomavia-game/gen_engine/issues/139) | polish | sim | In top view the player walks into the person they talk to and the two sprites merge | hotel-heron-21 |
| [#153](https://github.com/tomavia-game/gen_engine/issues/153) | minor | runtime | A companion's orders take the action keys: with Moss beside you the Drip Loft cannot be bought | ringside-couriers-28, cannery-row-31 |
| [#154](https://github.com/tomavia-game/gen_engine/issues/154) | minor | runtime | A key press meant for the last dialogue restarted the game from the end card: the first win was lost | hotel-heron-23 |
| [#157](https://github.com/tomavia-game/gen_engine/issues/157) | polish | runtime | The weapon card says "No ammo needed" for the Fire Bottle, a counted throwable | cannery-row-33 |
| [#158](https://github.com/tomavia-game/gen_engine/issues/158) | minor | runtime | On a mount with library art the rider is not drawn: a saddled horse runs off with nobody on it | sky-shepherd-19 |
| [#162](https://github.com/tomavia-game/gen_engine/issues/162) | polish | sim | A person standing by the mount takes E: "Get on the Bramble" opens Barley's lines instead | sky-shepherd-23 |

## Stream D

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#49](https://github.com/tomavia-game/gen_engine/issues/49) | major | pipeline | Games ship with verify errors: failed checklist lines are relabelled as warnings | sky-shepherd-03, clockwork-mouse-05, hotel-heron-07 |
| [#50](https://github.com/tomavia-game/gen_engine/issues/50) | major | pipeline | Text promises what the game lacks: gifts nobody gives, foes never fought, keys to nothing | ringside-couriers-15, ringside-couriers-14, cannery-row-04, cannery-row-12, sky-shepherd-12, hotel-heron-08, drowned-archive-06, pumpkin-watch-03, pumpkin-watch-08 |
| [#114](https://github.com/tomavia-game/gen_engine/issues/114) | polish | verify | verify's flag.unused is false for flags read by barks and endings, so its real warnings get ignored | cannery-row-16 |
| [#115](https://github.com/tomavia-game/gen_engine/issues/115) | polish | verify | verify false alarms: "Tame" is not a verb, a shop unaffordable in a rich game | sky-shepherd-17 |
| [#126](https://github.com/tomavia-game/gen_engine/issues/126) | major | runtime | In a side-view boss fight the boss bar and caption cover the floor, hiding the player | clockwork-mouse-15 |
| [#140](https://github.com/tomavia-game/gen_engine/issues/140) | polish | runtime | Open-world HUD boxes overlap or cut their text: call card over the objective, toast over the chip | cannery-row-28, ringside-couriers-34, sky-shepherd-28 |
| [#141](https://github.com/tomavia-game/gen_engine/issues/141) | polish | runtime | The tracker cuts quest titles longer than about 30 letters: "GUARD THE PUMPKIN FIELD TILL D..." | pumpkin-watch-14 |
| [#161](https://github.com/tomavia-game/gen_engine/issues/161) | polish | runtime | A bark's speech bubble grows to a quarter of the screen when the speaker is near the camera | sky-shepherd-22 |

## Stream E

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#166](https://github.com/tomavia-game/gen_engine/issues/166) | minor | pipeline | "Make the crows a little slower" left their speed alone and lowered power and aggression instead | pumpkin-watch-live-1 |
| [#168](https://github.com/tomavia-game/gen_engine/issues/168) | polish | server | A revision of a private draft ends as "published" while the game stays unpublished at version 0 | pumpkin-watch-live-3 |

## Stream F

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#47](https://github.com/tomavia-game/gen_engine/issues/47) | major | server | A failed job says only "Something went wrong"; a cut game keeps no build record | ice-shelf-02, clockwork-mouse-03 |
| [#48](https://github.com/tomavia-game/gen_engine/issues/48) | major | pipeline | Job.changes says what a mission is now, not what was lost; some cuts are not listed | ringside-couriers-21, ringside-couriers-04, sky-shepherd-18, sky-shepherd-02, clockwork-mouse-07, clockwork-mouse-05, drowned-archive-03, pumpkin-watch-05 |
| [#112](https://github.com/tomavia-game/gen_engine/issues/112) | polish | pipeline | The progress list shows "Writing, casting and painting" running during playtesting and packaging | cannery-row-17, clockwork-mouse-13, sky-shepherd-18 |
| [#113](https://github.com/tomavia-game/gen_engine/issues/113) | polish | server | While the plan is written the progress screen shows 5% and every stage pending | ringside-couriers-23 |

## Stream G

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#51](https://github.com/tomavia-game/gen_engine/issues/51) | major | verify | A game asked to be tough plays gentle: auto-balance has one target window for every difficulty | cannery-row-09, clockwork-mouse-04 |
| [#52](https://github.com/tomavia-game/gen_engine/issues/52) | major | verify | Auto-balance shrinks the boss when minions do the damage, and ships when it misses | clockwork-mouse-04, pumpkin-watch-09 |
| [#53](https://github.com/tomavia-game/gen_engine/issues/53) | major | pipeline | A lost boss fight was answered by cutting every place; the minions were never touched | clockwork-mouse-02 |
| [#54](https://github.com/tomavia-game/gen_engine/issues/54) | major | verify | A boss the build's playthrough never fought ships unbalanced and unproven | drowned-archive-02 |
| [#86](https://github.com/tomavia-game/gen_engine/issues/86) | minor | verify | Shop prices are not checked against what the game pays: a 60-penny sword in an 11-penny game | drowned-archive-05, sky-shepherd-17 |
| [#100](https://github.com/tomavia-game/gen_engine/issues/100) | minor | pipeline | No difficulty question for a story adventure; "no fighting" ships as standard | hotel-heron-13 |
| [#116](https://github.com/tomavia-game/gen_engine/issues/116) | polish | worldgen | "Bigger and bigger waves" are 3 to 7 enemies each, 47 in the whole night | pumpkin-watch-10 |
| [#124](https://github.com/tomavia-game/gen_engine/issues/124) | major | verify | Tough is not tough: a "tough precision platformer" is won from a fresh start in 37 seconds with no death | clockwork-mouse-04 |
| [#125](https://github.com/tomavia-game/gen_engine/issues/125) | major | sim | Each fall puts the Stag back to full health while the waves run on: the boss must be won in one life | pumpkin-watch-11 |
| [#167](https://github.com/tomavia-game/gen_engine/issues/167) | major | pipeline | A one-enemy revision re-balanced the boss: the Stag's health went from x1.46 to x2.31 and its damage from x1.05 to x1.34 | pumpkin-watch-live-2 |

## Stream I

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#55](https://github.com/tomavia-game/gen_engine/issues/55) | major | pipeline | The picker lets role and one shared word beat the look tags: kobold police, a loaf for a crate | cannery-row-06, cannery-row-07, clockwork-mouse-10, hotel-heron-11, hotel-heron-12, ringside-couriers-17, ringside-couriers-18, sky-shepherd-16, drowned-archive-07, pumpkin-watch-04 |
| [#56](https://github.com/tomavia-game/gen_engine/issues/56) | major | pipeline | The small asset-match model overrules a much better offline match and clears the poor-match flag | sky-shepherd-16, cannery-row-06 |
| [#57](https://github.com/tomavia-game/gen_engine/issues/57) | major | pipeline | Wrong species, sex or style: a goat as a king, Mrs. Oduya bearded, chibi beside realistic | sky-shepherd-05, hotel-heron-11, ringside-couriers-18, cannery-row-06, drowned-archive-07 |
| [#58](https://github.com/tomavia-game/gen_engine/issues/58) | major | assets | Library gaps: no goat mount, no scarecrow or crow, no hotel interior, no clockwork owlet | sky-shepherd-05, pumpkin-watch-04, hotel-heron-12, clockwork-mouse-10 |
| [#59](https://github.com/tomavia-game/gen_engine/issues/59) | major | pipeline | The tile set follows the wrong biome: a castle for a clock and a hotel, city props on a farm | clockwork-mouse-09, hotel-heron-12, sky-shepherd-16 |
| [#60](https://github.com/tomavia-game/gen_engine/issues/60) | major | pipeline | Object art comes only from the mechanic's role: a bookcase is a stone block, pumpkins obelisks | drowned-archive-07, pumpkin-watch-04 |
| [#87](https://github.com/tomavia-game/gen_engine/issues/87) | minor | pipeline | Vehicles: an unused picture beats the right kind; siren cars never get police art | ringside-couriers-16 |
| [#88](https://github.com/tomavia-game/gen_engine/issues/88) | minor | pipeline | Projectiles use the shooter's tags: revolver bullets are arrows, a cog is a shuriken | cannery-row-07, clockwork-mouse-10, ringside-couriers-17 |
| [#89](https://github.com/tomavia-game/gen_engine/issues/89) | minor | assets | A 1930s town gets modern cars and a vending machine: no era axis, no period art | cannery-row-08 |
| [#129](https://github.com/tomavia-game/gen_engine/issues/129) | minor | pipeline | A landmark is drawn as a fire hydrant as tall as a two-storey house, in the opening view | cannery-row-20, ringside-couriers-30 |
| [#146](https://github.com/tomavia-game/gen_engine/issues/146) | major | pipeline | The rain-soaked orbital station is drawn as a dry red-brick old town under a blue sky | ringside-couriers-25 |
| [#163](https://github.com/tomavia-game/gen_engine/issues/163) | polish | pipeline | A safehouse bed inside a cottage is drawn as a whole log cabin | sky-shepherd-24 |
| [#165](https://github.com/tomavia-game/gen_engine/issues/165) | minor | pipeline | A village district's open ground is indoor wooden floorboards, meeting the meadow in straight seams | sky-shepherd-26 |
| [#173](https://github.com/tomavia-game/gen_engine/issues/173) | polish | pipeline | A burning hover-bike is drawn as a burnt four-wheeled car while it is still being ridden | ringside-couriers-35 |

## Stream K

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#33](https://github.com/tomavia-game/gen_engine/issues/33) | blocker | pipeline | Finishing the finale does not win: Woolwind then asks for a boss fight | sky-shepherd-01 |
| [#34](https://github.com/tomavia-game/gen_engine/issues/34) | blocker | pipeline | An arctic survival world fails to build; the stand-in passes only by flattening the tool ladder | ice-shelf-01 |
| [#39](https://github.com/tomavia-game/gen_engine/issues/39) | major | sim | "Talk to" and "Reach" stages pass the tick they begin if the person was ever met or the place seen | ringside-couriers-01, cannery-row-01, sky-shepherd-06 |
| [#40](https://github.com/tomavia-game/gen_engine/issues/40) | major | pipeline | The ending choice is never offered, comes after the win, or does nothing it promises | ringside-couriers-02, cannery-row-05, sky-shepherd-13 |
| [#41](https://github.com/tomavia-game/gen_engine/issues/41) | major | pipeline | Promised seals are not built: the final area is open from the start, keys and bells open nothing | ringside-couriers-03, sky-shepherd-11 |
| [#42](https://github.com/tomavia-game/gen_engine/issues/42) | major | pipeline | The ladder cuts chases to plain drives, including the hover-bike chase asked for in plan review | ringside-couriers-04 |
| [#43](https://github.com/tomavia-game/gen_engine/issues/43) | major | pipeline | A "no fighting" open world ships with a sword-swinging crook, a defeat stage and a boss | sky-shepherd-02, sky-shepherd-25 |
| [#44](https://github.com/tomavia-game/gen_engine/issues/44) | major | worldgen | Floating sky islands, rope bridges and wind roads come out as one continuous ground with dirt paths | sky-shepherd-04 |
| [#45](https://github.com/tomavia-game/gen_engine/issues/45) | major | pipeline | A build that cannot be proven spends ten minutes and the whole model budget before it fails | ice-shelf-03 |
| [#46](https://github.com/tomavia-game/gen_engine/issues/46) | major | pipeline | ensureTargets puts targets in the wrong place or copies one: stashes at home, "3 Relay Mast As" | cannery-row-03, ringside-couriers-09 |
| [#71](https://github.com/tomavia-game/gen_engine/issues/71) | minor | sim | "Escape the Spire Security" passes 0.1 s after it begins with 3 wanted stars still on | ringside-couriers-05 |
| [#72](https://github.com/tomavia-game/gen_engine/issues/72) | minor | pipeline | Text still describes stages the ladder removed: "Chase Roan's hauler and wreck it" | ringside-couriers-06, sky-shepherd-12 |
| [#73](https://github.com/tomavia-game/gen_engine/issues/73) | minor | pipeline | The boss is fought under "Clear the guards"; his own stage passes at once, his taunt after death | ringside-couriers-07, cannery-row-02 |
| [#74](https://github.com/tomavia-game/gen_engine/issues/74) | minor | sim | After an escort the guide sends the player to the NPC's home district instead of where the NPC now stands | ringside-couriers-08 |
| [#75](https://github.com/tomavia-game/gen_engine/issues/75) | minor | sim | Mission enemies spawn on top of the player and die in a second or two | ringside-couriers-10, cannery-row-10 |
| [#76](https://github.com/tomavia-game/gen_engine/issues/76) | minor | pipeline | Mission lines name a different place than the target: "Find 3 Wool Tufts at Storm Crown" | cannery-row-12, sky-shepherd-12, sky-shepherd-08, ringside-couriers-10 |
| [#77](https://github.com/tomavia-game/gen_engine/issues/77) | minor | pipeline | "Yard Courier" promises Patch Kit deliveries and sends the player to drive taxi fares | ringside-couriers-11 |
| [#78](https://github.com/tomavia-game/gen_engine/issues/78) | minor | pipeline | A mission opens with a timed "Drive to the Signal Tower" given at the Signal Tower | ringside-couriers-12 |
| [#79](https://github.com/tomavia-game/gen_engine/issues/79) | minor | pipeline | Two places called "Drip Loft" 33 tiles apart: bought at one, lived in at the other | ringside-couriers-13 |
| [#80](https://github.com/tomavia-game/gen_engine/issues/80) | minor | pipeline | Companions join before the story frees or meets them: Tommy, Krall's prisoner until act 3, joins in act 1 | cannery-row-13 |
| [#81](https://github.com/tomavia-game/gen_engine/issues/81) | minor | pipeline | The Cannery Key sits in a strongbox reachable two missions before the mission that hands it out | cannery-row-13 |
| [#82](https://github.com/tomavia-game/gen_engine/issues/82) | minor | pipeline | "Tame your first sky-goat" tames a Cloud Sheep, and the player already owns the goat | sky-shepherd-07 |
| [#83](https://github.com/tomavia-game/gen_engine/issues/83) | minor | pipeline | A collect stage asks for the currency the player holds by the hundred, so it passes at once | sky-shepherd-08 |
| [#84](https://github.com/tomavia-game/gen_engine/issues/84) | minor | pipeline | "Ring the 3 Calm Bells" is one bell pressed three times; the other two bells are never needed | sky-shepherd-10 |
| [#85](https://github.com/tomavia-game/gen_engine/issues/85) | minor | verify | Side activities ship unplayed; the bot remounts every second chasing a far NPC | sky-shepherd-15 |
| [#103](https://github.com/tomavia-game/gen_engine/issues/103) | minor | runtime | The open-world map legend calls every law faction "the police" | ringside-couriers-19 |
| [#110](https://github.com/tomavia-game/gen_engine/issues/110) | polish | pipeline | Races are six checkpoints on one street and last six seconds | ringside-couriers-24, cannery-row-14 |
| [#111](https://github.com/tomavia-game/gen_engine/issues/111) | polish | pipeline | The shop sells "Static Grenade" and "Static Grenades" as two different things | ringside-couriers-20 |
| [#128](https://github.com/tomavia-game/gen_engine/issues/128) | minor | pipeline | "Flask Hunt" finds any stash, not flasks: the flask chip stays 0 / 6 and the hunt leads into Pier Row | cannery-row-25, ringside-couriers-32 |
| [#144](https://github.com/tomavia-game/gen_engine/issues/144) | polish | runtime | Interiors look like walled yards on a street, and ordinary buildings have no minimap | cannery-row-24 |
| [#147](https://github.com/tomavia-game/gen_engine/issues/147) | minor | sim | Getting arrested completes "Lose the Spire Security": the escape stage passes and the crates are kept | ringside-couriers-26 |
| [#148](https://github.com/tomavia-game/gen_engine/issues/148) | minor | runtime | In small interiors the chase camera faces a wall: the player is cut off, the person to talk to unseen | ringside-couriers-29 |
| [#149](https://github.com/tomavia-game/gen_engine/issues/149) | minor | sim | The tutorial's driving tip names the starting vehicle while the step asks to steal another | ringside-couriers-33 |
| [#150](https://github.com/tomavia-game/gen_engine/issues/150) | minor | sim | A companion offers his missions wherever he follows: "Pier Row Bounty" offered in the Tar Yards | cannery-row-29 |
| [#151](https://github.com/tomavia-game/gen_engine/issues/151) | minor | sim | Street events send the player into a district that is still locked: a trader "in the Tar Yards" in act 2 | cannery-row-30 |
| [#152](https://github.com/tomavia-game/gen_engine/issues/152) | minor | pipeline | The finale is offered 180 m from where the mission before ends, by the Cannery gate the key already opens | cannery-row-32 |
| [#156](https://github.com/tomavia-game/gen_engine/issues/156) | polish | sim | The "!" job marker hangs over people with no job to offer: a companion, a giver with nothing left | ringside-couriers-31 |
| [#159](https://github.com/tomavia-game/gen_engine/issues/159) | minor | worldgen | A shop stall is placed on a house's doorway: walking up to the shopkeeper takes the player inside | sky-shepherd-20 |
| [#160](https://github.com/tomavia-game/gen_engine/issues/160) | minor | runtime | After leaving a building the chase camera is inside the roof or a wall | sky-shepherd-21 |
| [#164](https://github.com/tomavia-game/gen_engine/issues/164) | minor | sim | The hunger hint is shown in a game with no hunger, and the taming food sits on the eat key | sky-shepherd-25 |
| [#174](https://github.com/tomavia-game/gen_engine/issues/174) | minor | runtime | A world sign comes between the chase camera and the player: a giant "d" covers 40% of the screen in a fight | ringside-couriers-36 |
| [#175](https://github.com/tomavia-game/gen_engine/issues/175) | polish | sim | At 4 stars an Interceptor runs over a bystander and its own marksman on the way to the player | ringside-couriers-37 |

## Stream L

| Issue | Severity | Area | What | Per-game ids |
|---|---|---|---|---|
| [#35](https://github.com/tomavia-game/gen_engine/issues/35) | blocker | pipeline | A greeting carrying advance_quest passes two stages: bosses and waves skipped, won in a minute | drowned-archive-01, pumpkin-watch-01, hotel-heron-10 |
| [#36](https://github.com/tomavia-game/gen_engine/issues/36) | blocker | pipeline | The accusation decides nothing: all three choices win, and the labels give it away | hotel-heron-01 |
| [#37](https://github.com/tomavia-game/gen_engine/issues/37) | blocker | sim | Searching rooms before being asked softlocks: an early clue makes a find stage impossible | hotel-heron-03 |
| [#38](https://github.com/tomavia-game/gen_engine/issues/38) | blocker | pipeline | A climbing platformer ships as one flat boss arena: no climb, rooms, jumps or hazards | clockwork-mouse-01 |
| [#64](https://github.com/tomavia-game/gen_engine/issues/64) | major | pipeline | Nobody is questioned and no lie is caught: no way to show a clue to a suspect | hotel-heron-02 |
| [#65](https://github.com/tomavia-game/gen_engine/issues/65) | major | pipeline | The text pass cuts sentences at "Mr.": goal "Decide what to do.", "You named Mr. Case closed." | hotel-heron-04 |
| [#66](https://github.com/tomavia-game/gen_engine/issues/66) | major | pipeline | Rooms a story beat should unlock are open from the start: rule-opened doors have no gate | hotel-heron-06 |
| [#67](https://github.com/tomavia-game/gen_engine/issues/67) | major | pipeline | The ladder's "Opening locked ways" removes every lock and puzzle, leaving keys to nothing | drowned-archive-03 |
| [#68](https://github.com/tomavia-game/gen_engine/issues/68) | major | worldgen | In a wave arena the boss is live from the start instead of after the last wave | pumpkin-watch-02 |
| [#69](https://github.com/tomavia-game/gen_engine/issues/69) | major | pipeline | Nothing to defend in a defend-the-field game: nothing attacks the pumpkins, no way to lose | pumpkin-watch-03 |
| [#70](https://github.com/tomavia-game/gen_engine/issues/70) | major | pipeline | Directions in every mouth: villains give directions, givers send you to themselves | ringside-couriers-14, cannery-row-12, sky-shepherd-12, hotel-heron-02, hotel-heron-10 |
| [#92](https://github.com/tomavia-game/gen_engine/issues/92) | minor | sim | Engine grammar of names: "Defeat the Victor Krall", "3 Relay Mast As", "in Clock Face" | cannery-row-11, ringside-couriers-14, ringside-couriers-09, clockwork-mouse-08, drowned-archive-09, cannery-row-21 |
| [#93](https://github.com/tomavia-game/gen_engine/issues/93) | minor | pipeline | Model strings clipped mid-sentence: summary, tone, plan pitch, a choice label | ringside-couriers-22, cannery-row-18, clockwork-mouse-08, ice-shelf-04, cannery-row-05 |
| [#94](https://github.com/tomavia-game/gen_engine/issues/94) | minor | pipeline | Games far shorter than asked: one to three minutes for "five to eight" | clockwork-mouse-12, hotel-heron-15 |
| [#95](https://github.com/tomavia-game/gen_engine/issues/95) | minor | pipeline | 18+ confirmed and strong language asked for, but the game has none | cannery-row-15 |
| [#96](https://github.com/tomavia-game/gen_engine/issues/96) | minor | pipeline | Regional cuts leave dead parts: beetles never placed, keys to nothing, a dark cellar | clockwork-mouse-06, hotel-heron-07 |
| [#97](https://github.com/tomavia-game/gen_engine/issues/97) | minor | verify | A wall-jump shaft right after a landing builds a world the bot cannot route while checkWorld passes it | clockwork-mouse-14 |
| [#98](https://github.com/tomavia-game/gen_engine/issues/98) | minor | pipeline | The "Frozen Pearls" chest gives nothing: written with a flag and no item | hotel-heron-05 |
| [#99](https://github.com/tomavia-game/gen_engine/issues/99) | minor | verify | The top-view bot dies five times on spikes with a free lane beside it | hotel-heron-09 |
| [#101](https://github.com/tomavia-game/gen_engine/issues/101) | minor | pipeline | No notice that a mystery with interrogation and deduction is at the edge of what the engine makes | hotel-heron-14 |
| [#102](https://github.com/tomavia-game/gen_engine/issues/102) | minor | pipeline | "I am alone" became a cast of nine with a rival, a shopkeeper and a monster boss | ice-shelf-05 |
| [#104](https://github.com/tomavia-game/gen_engine/issues/104) | minor | pipeline | The plan card repeats the loop sentence among the systems and does not show the chosen camera | ice-shelf-04 |
| [#105](https://github.com/tomavia-game/gen_engine/issues/105) | minor | worldgen | The flooded archive has no water where it is drowned; the swim vest is never needed | drowned-archive-04 |
| [#106](https://github.com/tomavia-game/gen_engine/issues/106) | minor | pipeline | "Rescue" is a conversation in regional games: the scribes stay in the dungeon and nobody comes home | drowned-archive-08 |
| [#107](https://github.com/tomavia-game/gen_engine/issues/107) | minor | pipeline | renameProtected turned "Harvest Moon Stag" into "Thiadoth Vetreir Stag" everywhere the player reads it | pumpkin-watch-05 |
| [#108](https://github.com/tomavia-game/gen_engine/issues/108) | minor | pipeline | Wave counts disagree: "Survive nine waves" in the text, "Survive 1 wave" in the tracker | pumpkin-watch-06 |
| [#109](https://github.com/tomavia-game/gen_engine/issues/109) | minor | pipeline | Wave rewards also lie in chests by the start: every weapon in the first ten seconds | pumpkin-watch-07 |
| [#117](https://github.com/tomavia-game/gen_engine/issues/117) | polish | pipeline | The sheet promises ten to fifteen minutes for an open world while the spec says thirty | cannery-row-18, ringside-couriers-22 |
| [#118](https://github.com/tomavia-game/gen_engine/issues/118) | polish | pipeline | After a big cut the briefing repeats the goal three times: "Defeat the Brass Owl in Clock Face." x3 | clockwork-mouse-08 |
| [#119](https://github.com/tomavia-game/gen_engine/issues/119) | polish | pipeline | The sheet asks open-world questions for a side-view platformer | clockwork-mouse-11 |
| [#120](https://github.com/tomavia-game/gen_engine/issues/120) | polish | pipeline | Pearls in the Snow text: two toasts for one lie, an Accuse Altar that is not there | hotel-heron-16 |
| [#121](https://github.com/tomavia-game/gen_engine/issues/121) | polish | pipeline | Intake flags "police" as an 18+ theme for a cosy detective story with an inspector | hotel-heron-17 |
| [#122](https://github.com/tomavia-game/gen_engine/issues/122) | polish | pipeline | The Drowned Archive text: the hero called "Girl", a boss saying jump in a top view | drowned-archive-09 |
| [#127](https://github.com/tomavia-game/gen_engine/issues/127) | major | pipeline | A "no fighting" mystery places a biting hound on the only way on: 84 of 100 hp lost, no weapon | hotel-heron-18 |
| [#133](https://github.com/tomavia-game/gen_engine/issues/133) | minor | runtime | The chest prompt shows an internal id: "Use pumpkin field chest o5" | pumpkin-watch-13 |
| [#135](https://github.com/tomavia-game/gen_engine/issues/135) | minor | sim | In a room that shuts its doors the guide keeps pointing at the far exit and never says what opens them | drowned-archive-10 |
| [#136](https://github.com/tomavia-game/gen_engine/issues/136) | minor | pipeline | Nothing tells a person how the owl's shield works; the item text points to a bell outside the locked room | clockwork-mouse-16 |
| [#137](https://github.com/tomavia-game/gen_engine/issues/137) | minor | sim | Rules keyed to "wave N cleared" never fire when waves overlap: rewards and the darkening never come | pumpkin-watch-12 |
| [#138](https://github.com/tomavia-game/gen_engine/issues/138) | minor | pipeline | The quest giver's repeat line never moves on: after both clues she still asks for the Torn Glove | hotel-heron-20 |
| [#145](https://github.com/tomavia-game/gen_engine/issues/145) | polish | pipeline | Region banners repeat the region's name: "QUILLBY TOWN: TALK TO MAREN..." under "Quillby Town" | drowned-archive-11, pumpkin-watch-15 |
| [#155](https://github.com/tomavia-game/gen_engine/issues/155) | minor | pipeline | The end card covers the verdict in the tick it appears: only "You named Mr. Case closed." is read | hotel-heron-22 |
