# The study's issue tracker, reconciled (16 Dec 2026, Milestone 4 live)

main = `1d258947` (Milestone 4: `acb0da72`, live 16:14 UTC, site 16:27; the newer commit is only the ops request that checked every published game). Integration branch `claude/dazzling-turing-xmvez6` at `dc22d8ff`. Every issue labelled `study-2026-12-14` (rounds A, B, C and the tracking issues #123, #180, #215), 233 in all, read from GitHub at 16:38 UTC, against the wave 4 tables of streams A, B, C, D, E, F, G, I, K and L (`docs/feedback/streams/<x>-wave4.md`; one row per issue) and, for an open issue with no row there, the reason recorded at Milestone 3. Every commit named in the "to close" rows was checked with `git merge-base --is-ancestor <sha> origin/main`. Nothing was re-verified by playing.

An issue is put to close when a wave 4 table says its fix is on main (fixed before or fixed now) and nothing seen since contradicts it. A rule read from the game's simulation version (#69, #131, #162, #211) counts as fixed: `SIM_VERSION` is 3, so every new game has it; a stored game gets it only through `republishSim`. It stays open, marked **confirming round**, when its proof needs a build or an edit on the live models (#169, #170, #233, #216 to #221, #263, #264, #199 as an edit; also #44, whose only owed part is the live round's game, and #192, whose second attempt has passed only with fake models), and when a stream marks it fixed in part. The lead closes from `docs/study/tracker-close.json`; this stream closed and commented on nothing.

#265 is on the lead's confirming list but was closed on the first pass (Milestone 3, `10d68c91`); it is shown as closed.

**Closed on 16 December, 16:43 to 16:45 UTC, by the lead session on the owner's word ("yes close issues"):** all 41 issues marked "to close" below, each with a comment naming its fix and Milestone 4 (the four rules of simulation version 3 with a sentence saying a stored game gets them when it is republished at that version). Every one of the 41 commits was checked again as an ancestor of `origin/main`, and each number against its stream's table, before the close. After it: 119 closed, 114 open.

**#230 closed at 18:17 UTC** (the regional bot's false "needs dash" after a boss falls): fixed by `1c65c6ce` after Milestone 4, on `main` and live since 18:15 UTC; found again when the published Ladle and Lid failed the move to simulation version 3 by it. Its row below still shows the state before. 120 closed, 113 open.

**The rules of simulation version 3 (#69, #131, #162, #211) reach the published games since 19:23 UTC:** the 14 games stored at version 1 were republished at version 3 on the owner's word (`docs/feedback/MILESTONE-4.md`, "After the release").

**After round D (17 December 2026, 01:20 UTC), not yet reconciled row by row:** #216 and #263 are closed as confirmed on the live site; #169, #170, #233, #264 and #36 carry the round's evidence and stay open; six issues were filed from the round's results (#267 to #272: two blockers, three majors, one polish; `2026-12-17/issues-d.json`). 239 issues, 122 closed, 117 open. The rows below are the state of 16 December.

## Totals

| | Count |
|---|---|
| To close (fix live on main, Milestone 4) | 41 |
| Open | 114 |
| Closed earlier (first pass at Milestone 3, round A ledger, streams) | 78 |
| **All** | **233** |

By severity:

| Severity | Open | To close |
|---|---|---|
| blocker | 6 | 2 |
| major | 19 | 22 |
| minor | 69 | 12 |
| polish | 17 | 5 |
| tracking | 3 | 0 |

Open, by reason:

| Reason | Count |
|---|---|
| no fix recorded, no row in a wave 4 table | 38 |
| fixed in part, by a wave 4 table (kept open, confirming round) | 34 |
| confirming round: proof needs a build or an edit on the live models (the lead's list), or a stream says the rest is owed in that round | 14 |
| no commit recorded for a fix, no row in a wave 4 table | 14 |
| after-round list of Milestone 3, no row in a wave 4 table | 5 |
| a fix is on main, but the fault still showed in round C (#72, #92, #94), no row in a wave 4 table | 3 |
| tracking issue | 3 |
| not fixed, by a wave 4 table | 3 |

## Where the wave 4 tables disagree

- **#162** (a person by the mount takes the interact key): stream D's table says "not fixed, not started"; stream C's says "fixed now, for games of version 3" (`93382535`, `SIM_STEP_VEHICLE`, `open/vehicles/enter.test.ts`). D's table was written on `d0205c09`, before C's commit. C is taken: to close.
- **#153** (a companion's orders take the action keys): C says "fixed before" (`7f7b4867`, `2653037b`); D says "fixed before, in part" (the orders still sit in the centre prompt stack). Kept open as fixed in part.
- **#61** (the image allowance): B says "fixed before in part"; I says "fixed now for the cause round C showed" (the final boss reaches the picture queue, `ba0bca43`). Kept open: neither calls it whole.
- **#199** (a wave defence lost when the guarded thing falls): E says the edit is now built and then refused because the bot leaves the pumpkin; G says the bot holds within `GUARD_REACH` of the target now (`c30eee85`). E's replay predates G's fix, so whether the edit now publishes is not yet seen. Confirming round.
- **#139** (walking into the person you talk to): the merge commit `93382535` names "regional talk spacing (#139)" among the version 3 rules, but C's table says the rule failed the replay bar and was taken out; the code agrees with the table (`TOP.npcSpace` 0 for regional games, `sim/src/player/space.ts`). Kept open, fixed for open worlds only.
- **#90** (mounts worded as cars): C fixed the default drive line and leaves the HUD's km/h and Condition bar on a horse; B names the same km/h as left. Consistent; kept open.

## Every issue

| # | What | Severity | State | Fix and milestone, or why it stays open |
|---|---|---|---|---|
| [#33](https://github.com/tomavia-game/gen_engine/issues/33) | Finishing the finale does not win: Woolwind then asks for a boss fight | blocker | to close | ce3952a7, 244a3a26 (stream K: "nothing is owed for a player"); Milestone 4 |
| [#34](https://github.com/tomavia-game/gen_engine/issues/34) | An arctic survival world fails to build; the stand-in passes only by flattening the tool l… | blocker | closed | closed earlier |
| [#35](https://github.com/tomavia-game/gen_engine/issues/35) | A greeting carrying advance_quest passes two stages: bosses and waves skipped, won in a mi… | blocker | closed | closed earlier |
| [#36](https://github.com/tomavia-game/gen_engine/issues/36) | The accusation decides nothing: all three choices win, and the labels give it away | blocker | open | fixed in part (confirming round): L: one part fixed now (4307738a); owed: a model-written accusation naming only some of the cast |
| [#37](https://github.com/tomavia-game/gen_engine/issues/37) | Searching rooms before being asked softlocks: an early clue makes a find stage impossible | blocker | to close | 704c1626 (stream L); Milestone 4 |
| [#38](https://github.com/tomavia-game/gen_engine/issues/38) | A climbing platformer ships as one flat boss arena: no climb, rooms, jumps or hazards | blocker | closed | closed earlier |
| [#39](https://github.com/tomavia-game/gen_engine/issues/39) | "Talk to" and "Reach" stages pass the tick they begin if the person was ever met or the pl… | major | open | fixed in part (confirming round): K: fixed before, one leftover |
| [#40](https://github.com/tomavia-game/gen_engine/issues/40) | The ending choice is never offered, comes after the win, or does nothing it promises | major | open | fixed in part (confirming round): K: two parts fixed now (d167a9d0), three leftovers |
| [#41](https://github.com/tomavia-game/gen_engine/issues/41) | Promised seals are not built: the final area is open from the start, keys and bells open n… | major | closed | closed earlier |
| [#42](https://github.com/tomavia-game/gen_engine/issues/42) | The ladder cuts chases to plain drives, including the hover-bike chase asked for in plan r… | major | closed | closed earlier (4e68c359, 8857f0b1, aae9d3e9, af6f46fd, bbf90e5b; Milestone 2) |
| [#43](https://github.com/tomavia-game/gen_engine/issues/43) | A "no fighting" open world ships with a sword-swinging crook, a defeat stage and a boss | major | to close | 90647ec, 96b6384, e52b8a0e (stream K; what is left is a wish, not a fault); Milestone 4 |
| [#44](https://github.com/tomavia-game/gen_engine/issues/44) | Floating sky islands, rope bridges and wind roads come out as one continuous ground with d… | major | open (confirming round) | confirming round: K: fixed before; owed only the confirming game of the live round |
| [#45](https://github.com/tomavia-game/gen_engine/issues/45) | A build that cannot be proven spends ten minutes and the whole model budget before it fail… | major | open | fixed in part (confirming round): K: fixed in part, the rest is a wish |
| [#46](https://github.com/tomavia-game/gen_engine/issues/46) | ensureTargets puts targets in the wrong place or copies one: stashes at home, "3 Relay Mas… | major | closed | closed earlier |
| [#47](https://github.com/tomavia-game/gen_engine/issues/47) | A failed job says only "Something went wrong"; a cut game keeps no build record | major | closed | closed earlier (2d6edb11; Milestone 1) |
| [#48](https://github.com/tomavia-game/gen_engine/issues/48) | Job.changes says what a mission is now, not what was lost; some cuts are not listed | major | open | fixed in part (confirming round): F: fixed now in four parts (df1cd82c), two parts left |
| [#49](https://github.com/tomavia-game/gen_engine/issues/49) | Games ship with verify errors: failed checklist lines are relabelled as warnings | major | closed | closed earlier |
| [#50](https://github.com/tomavia-game/gen_engine/issues/50) | Text promises what the game lacks: gifts nobody gives, foes never fought, keys to nothing | major | open | fixed in part (confirming round): D: fixed in part now (four detectors repair by default) |
| [#51](https://github.com/tomavia-game/gen_engine/issues/51) | A game asked to be tough plays gentle: auto-balance has one target window for every diffic… | major | to close | d4036cb9 (stream G, BALANCE_WINDOW per difficulty); Milestone 4 |
| [#52](https://github.com/tomavia-game/gen_engine/issues/52) | Auto-balance shrinks the boss when minions do the damage, and ships when it misses | major | closed | closed earlier (728cef79, fa5be1e4; Milestone 2) |
| [#53](https://github.com/tomavia-game/gen_engine/issues/53) | A lost boss fight was answered by cutting every place; the minions were never touched | major | closed | closed earlier (44e86bbf, fa5be1e4; Milestone 2) |
| [#54](https://github.com/tomavia-game/gen_engine/issues/54) | A boss the build's playthrough never fought ships unbalanced and unproven | major | closed | closed earlier (413aa960, fa5be1e4; Milestone 2) |
| [#55](https://github.com/tomavia-game/gen_engine/issues/55) | The picker lets role and one shared word beat the look tags: kobold police, a loaf for a c… | major | open | fixed in part (confirming round): I: fixed now for what round C showed (30386839); a remainder listed |
| [#56](https://github.com/tomavia-game/gen_engine/issues/56) | The small asset-match model overrules a much better offline match and clears the poor-matc… | major | closed | closed earlier (daffa93d; Milestone 1) |
| [#57](https://github.com/tomavia-game/gen_engine/issues/57) | Wrong species, sex or style: a goat as a king, Mrs. Oduya bearded, chibi beside realistic | major | open | fixed in part (confirming round): I: fixed now for what round C showed (30386839); a remainder listed |
| [#58](https://github.com/tomavia-game/gen_engine/issues/58) | Library gaps: no goat mount, no scarecrow or crow, no hotel interior, no clockwork owlet | major | closed | closed earlier |
| [#59](https://github.com/tomavia-game/gen_engine/issues/59) | The tile set follows the wrong biome: a castle for a clock and a hotel, city props on a fa… | major | closed | closed earlier |
| [#60](https://github.com/tomavia-game/gen_engine/issues/60) | Object art comes only from the mechanic's role: a bookcase is a stone block, pumpkins obel… | major | closed | closed earlier (00a7b0e7, cb3740dc; Milestone 1) |
| [#61](https://github.com/tomavia-game/gen_engine/issues/61) | Image allowance unused or spent on minor sprites while the hero or boss has no fitting pic… | major | open | fixed in part (confirming round): B: fixed before in part; I: fixed now for the cause round C showed (ba0bca43) |
| [#62](https://github.com/tomavia-game/gen_engine/issues/62) | One character, two looks: the NPC and the boss form are drawn as different characters | major | closed | closed earlier |
| [#63](https://github.com/tomavia-game/gen_engine/issues/63) | The title card copies a wrong player sprite: goggles on the inspector, a girl for the scar… | major | closed | closed earlier |
| [#64](https://github.com/tomavia-game/gen_engine/issues/64) | Nobody is questioned and no lie is caught: no way to show a clue to a suspect | major | to close | 63665051 (stream L); Milestone 4 |
| [#65](https://github.com/tomavia-game/gen_engine/issues/65) | The text pass cuts sentences at "Mr.": goal "Decide what to do.", "You named Mr. Case clos… | major | closed | closed earlier (89ef369d; Milestone 1) |
| [#66](https://github.com/tomavia-game/gen_engine/issues/66) | Rooms a story beat should unlock are open from the start: rule-opened doors have no gate | major | closed | closed earlier (04c973bf, be7e9deb; Milestone 1) |
| [#67](https://github.com/tomavia-game/gen_engine/issues/67) | The ladder's "Opening locked ways" removes every lock and puzzle, leaving keys to nothing | major | closed | closed earlier |
| [#68](https://github.com/tomavia-game/gen_engine/issues/68) | In a wave arena the boss is live from the start instead of after the last wave | major | closed | closed earlier |
| [#69](https://github.com/tomavia-game/gen_engine/issues/69) | Nothing to defend in a defend-the-field game: nothing attacks the pumpkins, no way to lose | major | to close | b8cf164d, b9780f0a, 1adf68eb, d7cb7bf9 (stream L; for games of the simulation version that reads it); Milestone 4 |
| [#70](https://github.com/tomavia-game/gen_engine/issues/70) | Directions in every mouth: villains give directions, givers send you to themselves | major | to close | 6219606d (stream L); Milestone 4 |
| [#71](https://github.com/tomavia-game/gen_engine/issues/71) | "Escape the Spire Security" passes 0.1 s after it begins with 3 wanted stars still on | minor | open | fixed in part or fix owed (ROOT-CAUSES.md) (no row in a wave 4 table) |
| [#72](https://github.com/tomavia-game/gen_engine/issues/72) | Text still describes stages the ladder removed: "Chase Roan's hauler and wreck it" | minor | open | a fix is on main, but the fault still showed in round C (or the stream says it is not fixed) (no row in a wave 4 table) |
| [#73](https://github.com/tomavia-game/gen_engine/issues/73) | The boss is fought under "Clear the guards"; his own stage passes at once, his taunt after… | minor | closed | closed earlier (8857f0b1, 9347b152, aae9d3e9, c847f6f7; Milestone 1) |
| [#74](https://github.com/tomavia-game/gen_engine/issues/74) | After an escort the guide sends the player to the NPC's home district instead of where the… | minor | closed | closed earlier (4a11be9f, 8857f0b1, aae9d3e9, e640c58b; Milestone 2) |
| [#75](https://github.com/tomavia-game/gen_engine/issues/75) | Mission enemies spawn on top of the player and die in a second or two | minor | closed | closed earlier (460529db, 8857f0b1, aae9d3e9; Milestone 2) |
| [#76](https://github.com/tomavia-game/gen_engine/issues/76) | Mission lines name a different place than the target: "Find 3 Wool Tufts at Storm Crown" | minor | open | no commit recorded for a fix (no row in a wave 4 table) |
| [#77](https://github.com/tomavia-game/gen_engine/issues/77) | "Yard Courier" promises Patch Kit deliveries and sends the player to drive taxi fares | minor | open | no commit recorded for a fix (no row in a wave 4 table) |
| [#78](https://github.com/tomavia-game/gen_engine/issues/78) | A mission opens with a timed "Drive to the Signal Tower" given at the Signal Tower | minor | closed | closed earlier (04024933, 10cfcfa, ee68769; Milestone 1) |
| [#79](https://github.com/tomavia-game/gen_engine/issues/79) | Two places called "Drip Loft" 33 tiles apart: bought at one, lived in at the other | minor | closed | closed earlier |
| [#80](https://github.com/tomavia-game/gen_engine/issues/80) | Companions join before the story frees or meets them: Tommy, Krall's prisoner until act 3,… | minor | open | no commit recorded for a fix (no row in a wave 4 table) |
| [#81](https://github.com/tomavia-game/gen_engine/issues/81) | The Cannery Key sits in a strongbox reachable two missions before the mission that hands i… | minor | open | fixed in part or fix owed (ROOT-CAUSES.md) (no row in a wave 4 table) |
| [#82](https://github.com/tomavia-game/gen_engine/issues/82) | "Tame your first sky-goat" tames a Cloud Sheep, and the player already owns the goat | minor | open | no commit recorded for a fix (no row in a wave 4 table) |
| [#83](https://github.com/tomavia-game/gen_engine/issues/83) | A collect stage asks for the currency the player holds by the hundred, so it passes at onc… | minor | closed | closed earlier (7caa382; Milestone 1) |
| [#84](https://github.com/tomavia-game/gen_engine/issues/84) | "Ring the 3 Calm Bells" is one bell pressed three times; the other two bells are never nee… | minor | closed | closed earlier (089b1b4; Milestone 1) |
| [#85](https://github.com/tomavia-game/gen_engine/issues/85) | Side activities ship unplayed; the bot remounts every second chasing a far NPC | minor | open | no commit recorded for a fix (no row in a wave 4 table) |
| [#86](https://github.com/tomavia-game/gen_engine/issues/86) | Shop prices are not checked against what the game pays: a 60-penny sword in an 11-penny ga… | minor | open | fixed in part (confirming round): G: not fixed (in part): ce849a65 reports, no settle lowers the price |
| [#87](https://github.com/tomavia-game/gen_engine/issues/87) | Vehicles: an unused picture beats the right kind; siren cars never get police art | minor | closed | closed earlier |
| [#88](https://github.com/tomavia-game/gen_engine/issues/88) | Projectiles use the shooter's tags: revolver bullets are arrows, a cog is a shuriken | minor | closed | closed earlier (00a7b0e7; Milestone 1) |
| [#89](https://github.com/tomavia-game/gen_engine/issues/89) | A 1930s town gets modern cars and a vending machine: no era axis, no period art | minor | closed | closed earlier |
| [#90](https://github.com/tomavia-game/gen_engine/issues/90) | "Drive to" for a goat you ride: mounts are worded as cars | minor | open | fixed in part (confirming round): C: the part still owed fixed now (93382535); the HUD and renderer part (km/h on a horse) not fixed |
| [#91](https://github.com/tomavia-game/gen_engine/issues/91) | Riding a mount over a building's doorway takes the rider inside on foot | minor | closed | closed earlier (021dda8; Milestone 1) |
| [#92](https://github.com/tomavia-game/gen_engine/issues/92) | Engine grammar of names: "Defeat the Victor Krall", "3 Relay Mast As", "in Clock Face" | minor | open | a fix is on main, but the fault still showed in round C (or the stream says it is not fixed) (no row in a wave 4 table) |
| [#93](https://github.com/tomavia-game/gen_engine/issues/93) | Model strings clipped mid-sentence: summary, tone, plan pitch, a choice label | minor | closed | closed earlier |
| [#94](https://github.com/tomavia-game/gen_engine/issues/94) | Games far shorter than asked: one to three minutes for "five to eight" | minor | open | a fix is on main, but the fault still showed in round C (or the stream says it is not fixed) (no row in a wave 4 table) |
| [#95](https://github.com/tomavia-game/gen_engine/issues/95) | 18+ confirmed and strong language asked for, but the game has none | minor | open | no commit recorded for a fix (no row in a wave 4 table) |
| [#96](https://github.com/tomavia-game/gen_engine/issues/96) | Regional cuts leave dead parts: beetles never placed, keys to nothing, a dark cellar | minor | closed | closed earlier |
| [#97](https://github.com/tomavia-game/gen_engine/issues/97) | A wall-jump shaft right after a landing builds a world the bot cannot route while checkWor… | minor | open | fixed in part or fix owed (ROOT-CAUSES.md) (no row in a wave 4 table) |
| [#98](https://github.com/tomavia-game/gen_engine/issues/98) | The "Frozen Pearls" chest gives nothing: written with a flag and no item | minor | closed | closed earlier (03ca4a32; Milestone 1) |
| [#99](https://github.com/tomavia-game/gen_engine/issues/99) | The top-view bot dies five times on spikes with a free lane beside it | minor | open | fixed in part or fix owed (ROOT-CAUSES.md) (no row in a wave 4 table) |
| [#100](https://github.com/tomavia-game/gen_engine/issues/100) | No difficulty question for a story adventure; "no fighting" ships as standard | minor | to close | 291cfece (stream G); Milestone 4 |
| [#101](https://github.com/tomavia-game/gen_engine/issues/101) | No notice that a mystery with interrogation and deduction is at the edge of what the engin… | minor | closed | closed earlier (ae3aab6e; Milestone 1) |
| [#102](https://github.com/tomavia-game/gen_engine/issues/102) | "I am alone" became a cast of nine with a rival, a shopkeeper and a monster boss | minor | open | fixed in part or fix owed (ROOT-CAUSES.md) (no row in a wave 4 table) |
| [#103](https://github.com/tomavia-game/gen_engine/issues/103) | The open-world map legend calls every law faction "the police" | minor | closed | closed earlier (8857f0b1, 96a88d5d, aae9d3e9; Milestone 1) |
| [#104](https://github.com/tomavia-game/gen_engine/issues/104) | The plan card repeats the loop sentence among the systems and does not show the chosen cam… | minor | closed | closed earlier |
| [#105](https://github.com/tomavia-game/gen_engine/issues/105) | The flooded archive has no water where it is drowned; the swim vest is never needed | minor | open | fixed in part or fix owed (ROOT-CAUSES.md) (no row in a wave 4 table) |
| [#106](https://github.com/tomavia-game/gen_engine/issues/106) | "Rescue" is a conversation in regional games: the scribes stay in the dungeon and nobody c… | minor | open | no commit recorded for a fix (no row in a wave 4 table) |
| [#107](https://github.com/tomavia-game/gen_engine/issues/107) | renameProtected turned "Harvest Moon Stag" into "Thiadoth Vetreir Stag" everywhere the pla… | minor | closed | closed earlier |
| [#108](https://github.com/tomavia-game/gen_engine/issues/108) | Wave counts disagree: "Survive nine waves" in the text, "Survive 1 wave" in the tracker | minor | closed | closed earlier |
| [#109](https://github.com/tomavia-game/gen_engine/issues/109) | Wave rewards also lie in chests by the start: every weapon in the first ten seconds | minor | closed | closed earlier |
| [#110](https://github.com/tomavia-game/gen_engine/issues/110) | Races are six checkpoints on one street and last six seconds | polish | open | no commit recorded for a fix (no row in a wave 4 table) |
| [#111](https://github.com/tomavia-game/gen_engine/issues/111) | The shop sells "Static Grenade" and "Static Grenades" as two different things | polish | closed | closed earlier |
| [#112](https://github.com/tomavia-game/gen_engine/issues/112) | The progress list shows "Writing, casting and painting" running during playtesting and pac… | polish | closed | closed earlier |
| [#113](https://github.com/tomavia-game/gen_engine/issues/113) | While the plan is written the progress screen shows 5% and every stage pending | polish | closed | closed earlier |
| [#114](https://github.com/tomavia-game/gen_engine/issues/114) | verify's flag.unused is false for flags read by barks and endings, so its real warnings ge… | polish | closed | closed earlier (098fa631; Milestone 1) |
| [#115](https://github.com/tomavia-game/gen_engine/issues/115) | verify false alarms: "Tame" is not a verb, a shop unaffordable in a rich game | polish | to close | d97147e1, dac1022c (stream D); Milestone 4 |
| [#116](https://github.com/tomavia-game/gen_engine/issues/116) | "Bigger and bigger waves" are 3 to 7 enemies each, 47 in the whole night | polish | open | fixed in part (confirming round): G: not fixed (in part): ce849a65 judges waves; thin waves reported, not grown |
| [#117](https://github.com/tomavia-game/gen_engine/issues/117) | The sheet promises ten to fifteen minutes for an open world while the spec says thirty | polish | closed | closed earlier (ab67a19d; Milestone 1) |
| [#118](https://github.com/tomavia-game/gen_engine/issues/118) | After a big cut the briefing repeats the goal three times: "Defeat the Brass Owl in Clock … | polish | closed | closed earlier |
| [#119](https://github.com/tomavia-game/gen_engine/issues/119) | The sheet asks open-world questions for a side-view platformer | polish | closed | closed earlier |
| [#120](https://github.com/tomavia-game/gen_engine/issues/120) | Pearls in the Snow text: two toasts for one lie, an Accuse Altar that is not there | polish | open | fixed in part or fix owed (ROOT-CAUSES.md) (no row in a wave 4 table) |
| [#121](https://github.com/tomavia-game/gen_engine/issues/121) | Intake flags "police" as an 18+ theme for a cosy detective story with an inspector | polish | closed | closed earlier (e3bb5d9c; Milestone 1) |
| [#122](https://github.com/tomavia-game/gen_engine/issues/122) | The Drowned Archive text: the hero called "Girl", a boss saying jump in a top view | polish | open | fixed in part or fix owed (ROOT-CAUSES.md) (no row in a wave 4 table) |
| [#123](https://github.com/tomavia-game/gen_engine/issues/123) | Playthrough study 2026-12-14, round A: tracking (138 issues) | tracking | open | tracking issue (no row in a wave 4 table) |
| [#124](https://github.com/tomavia-game/gen_engine/issues/124) | Tough is not tough: a "tough precision platformer" is won from a fresh start in 37 seconds… | major | closed | closed earlier |
| [#125](https://github.com/tomavia-game/gen_engine/issues/125) | Each fall puts the Stag back to full health while the waves run on: the boss must be won i… | major | to close | 39d9e713, test b16b4731 (stream G); Milestone 4 |
| [#126](https://github.com/tomavia-game/gen_engine/issues/126) | In a side-view boss fight the boss bar and caption cover the floor, hiding the player | major | to close | a2f225ff, 9911c958 (stream D, boss-hud-check 10 of 10); Milestone 4 |
| [#127](https://github.com/tomavia-game/gen_engine/issues/127) | A "no fighting" mystery places a biting hound on the only way on: 84 of 100 hp lost, no we… | major | to close | 29c5a313 (stream L); Milestone 4 |
| [#128](https://github.com/tomavia-game/gen_engine/issues/128) | "Flask Hunt" finds any stash, not flasks: the flask chip stays 0 / 6 and the hunt leads in… | minor | open | no commit recorded for a fix (no row in a wave 4 table) |
| [#129](https://github.com/tomavia-game/gen_engine/issues/129) | A landmark is drawn as a fire hydrant as tall as a two-storey house, in the opening view | minor | closed | closed earlier |
| [#130](https://github.com/tomavia-game/gen_engine/issues/130) | The Revolver the story hands over has no rounds, and the tutorial tells the player to fire… | minor | to close | 0c1a2633 (stream C); Milestone 4 |
| [#131](https://github.com/tomavia-game/gen_engine/issues/131) | The Beer Truck is no faster than running, so the timed crate run is done on foot | minor | to close | 93382535 (stream C; for games of simulation version 3); Milestone 4 |
| [#132](https://github.com/tomavia-game/gen_engine/issues/132) | Leaving a building the 3D world stays black for seconds while the game runs on | minor | closed | closed earlier (2deb2622; Milestone 2) |
| [#133](https://github.com/tomavia-game/gen_engine/issues/133) | The chest prompt shows an internal id: "Use pumpkin field chest o5" | minor | to close | 5af841fa (stream D); Milestone 4 |
| [#134](https://github.com/tomavia-game/gen_engine/issues/134) | The knockout card does not fit what happened: "You fell" for spikes, no card at all for an… | minor | to close | 19f4e48f (stream C); Milestone 4 |
| [#135](https://github.com/tomavia-game/gen_engine/issues/135) | In a room that shuts its doors the guide keeps pointing at the far exit and never says wha… | minor | closed | closed earlier (88a847db; Milestone 2b) |
| [#136](https://github.com/tomavia-game/gen_engine/issues/136) | Nothing tells a person how the owl's shield works; the item text points to a bell outside … | minor | open | no commit recorded for a fix (no row in a wave 4 table) |
| [#137](https://github.com/tomavia-game/gen_engine/issues/137) | Rules keyed to "wave N cleared" never fire when waves overlap: rewards and the darkening n… | minor | open | no commit recorded for a fix (no row in a wave 4 table) |
| [#138](https://github.com/tomavia-game/gen_engine/issues/138) | The quest giver's repeat line never moves on: after both clues she still asks for the Torn… | minor | open | fixed in part or fix owed (ROOT-CAUSES.md) (no row in a wave 4 table) |
| [#139](https://github.com/tomavia-game/gen_engine/issues/139) | In top view the player walks into the person they talk to and the two sprites merge | polish | open | fixed in part (confirming round): C: fixed for open worlds; for regional games it failed the replay bar and stays off |
| [#140](https://github.com/tomavia-game/gen_engine/issues/140) | Open-world HUD boxes overlap or cut their text: call card over the objective, toast over t… | polish | open | fixed in part (confirming round): D: fixed before, in part (A3 to A7 in d-controls-hud.md) |
| [#141](https://github.com/tomavia-game/gen_engine/issues/141) | The tracker cuts quest titles longer than about 30 letters: "GUARD THE PUMPKIN FIELD TILL … | polish | to close | 4b211b81 (stream D); Milestone 4 |
| [#142](https://github.com/tomavia-game/gen_engine/issues/142) | A large pale boss's white hit flash hides the player standing under it | polish | closed | closed earlier (2deb2622; Milestone 2) |
| [#143](https://github.com/tomavia-game/gen_engine/issues/143) | Fog is drawn as brown blurred blobs over the camera, like smudges on a lens | polish | closed | closed earlier (2deb2622; Milestone 2) |
| [#144](https://github.com/tomavia-game/gen_engine/issues/144) | Interiors look like walled yards on a street, and ordinary buildings have no minimap | polish | open | no fix recorded (no row in a wave 4 table) |
| [#145](https://github.com/tomavia-game/gen_engine/issues/145) | Region banners repeat the region's name: "QUILLBY TOWN: TALK TO MAREN..." under "Quillby T… | polish | open | no commit recorded for a fix (no row in a wave 4 table) |
| [#146](https://github.com/tomavia-game/gen_engine/issues/146) | The rain-soaked orbital station is drawn as a dry red-brick old town under a blue sky | major | to close | cf7efadd, ba0bca43 (stream I, "completed now"; rain and an interior are not part of it); Milestone 4 |
| [#147](https://github.com/tomavia-game/gen_engine/issues/147) | Getting arrested completes "Lose the Spire Security": the escape stage passes and the crat… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#148](https://github.com/tomavia-game/gen_engine/issues/148) | In small interiors the chase camera faces a wall: the player is cut off, the person to tal… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#149](https://github.com/tomavia-game/gen_engine/issues/149) | The tutorial's driving tip names the starting vehicle while the step asks to steal another | minor | open | no fix recorded (no row in a wave 4 table) |
| [#150](https://github.com/tomavia-game/gen_engine/issues/150) | A companion offers his missions wherever he follows: "Pier Row Bounty" offered in the Tar … | minor | open | no fix recorded (no row in a wave 4 table) |
| [#151](https://github.com/tomavia-game/gen_engine/issues/151) | Street events send the player into a district that is still locked: a trader "in the Tar Y… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#152](https://github.com/tomavia-game/gen_engine/issues/152) | The finale is offered 180 m from where the mission before ends, by the Cannery gate the ke… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#153](https://github.com/tomavia-game/gen_engine/issues/153) | A companion's orders take the action keys: with Moss beside you the Drip Loft cannot be bo… | minor | open | fixed in part (confirming round): C: fixed before; D: fixed before, in part (orders still in the centre prompt stack) |
| [#154](https://github.com/tomavia-game/gen_engine/issues/154) | A key press meant for the last dialogue restarted the game from the end card: the first wi… | minor | to close | 3595c328 (stream C); Milestone 4 |
| [#155](https://github.com/tomavia-game/gen_engine/issues/155) | The end card covers the verdict in the tick it appears: only "You named Mr. Case closed." … | minor | open | no commit recorded for a fix (no row in a wave 4 table) |
| [#156](https://github.com/tomavia-game/gen_engine/issues/156) | The "!" job marker hangs over people with no job to offer: a companion, a giver with nothi… | polish | open | no fix recorded (no row in a wave 4 table) |
| [#157](https://github.com/tomavia-game/gen_engine/issues/157) | The weapon card says "No ammo needed" for the Fire Bottle, a counted throwable | polish | to close | aec19352, 2653037b (stream C); Milestone 4 |
| [#158](https://github.com/tomavia-game/gen_engine/issues/158) | On a mount with library art the rider is not drawn: a saddled horse runs off with nobody o… | minor | open | not fixed: C: not fixed (drawing work, needs a browser in three cameras) |
| [#159](https://github.com/tomavia-game/gen_engine/issues/159) | A shop stall is placed on a house's doorway: walking up to the shopkeeper takes the player… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#160](https://github.com/tomavia-game/gen_engine/issues/160) | After leaving a building the chase camera is inside the roof or a wall | minor | open | no fix recorded (no row in a wave 4 table) |
| [#161](https://github.com/tomavia-game/gen_engine/issues/161) | A bark's speech bubble grows to a quarter of the screen when the speaker is near the camer… | polish | open | no fix recorded (no row in a wave 4 table) |
| [#162](https://github.com/tomavia-game/gen_engine/issues/162) | A person standing by the mount takes E: "Get on the Bramble" opens Barley's lines instead | polish | to close | 93382535 (stream C; for games of simulation version 3); Milestone 4 |
| [#163](https://github.com/tomavia-game/gen_engine/issues/163) | A safehouse bed inside a cottage is drawn as a whole log cabin | polish | open | not fixed: I: not fixed (needs the generator or renderer to mark an indoor safehouse) |
| [#164](https://github.com/tomavia-game/gen_engine/issues/164) | The hunger hint is shown in a game with no hunger, and the taming food sits on the eat key | minor | open | fixed in part (confirming round): D: the hint fixed now (f5c5b0d5); the taming food in the quick slot not fixed |
| [#165](https://github.com/tomavia-game/gen_engine/issues/165) | A village district's open ground is indoor wooden floorboards, meeting the meadow in strai… | minor | open | not fixed: I: not fixed (needs an outdoor-ground slot from the generator) |
| [#166](https://github.com/tomavia-game/gen_engine/issues/166) | "Make the crows a little slower" left their speed alone and lowered power and aggression i… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#167](https://github.com/tomavia-game/gen_engine/issues/167) | A one-enemy revision re-balanced the boss: the Stag's health went from x1.46 to x2.31 and … | major | to close | f8849d34, test 4b1f22ca (stream G); Milestone 4 |
| [#168](https://github.com/tomavia-game/gen_engine/issues/168) | A revision of a private draft ends as "published" while the game stays unpublished at vers… | polish | open | no fix recorded (no row in a wave 4 table) |
| [#169](https://github.com/tomavia-game/gen_engine/issues/169) | the sky-islands open world fails to build on the Milestone 1 site after 453 s and $2.13 | blocker | open (confirming round) | confirming round: K: one more cause fixed now (dea54100); proof needs a live build |
| [#170](https://github.com/tomavia-game/gen_engine/issues/170) | the no-fighting hotel mystery fails to build on the Milestone 1 site (softlock, core lost) | blocker | open (confirming round) | confirming round: L: fixed in two parts, one cause left; proof needs a live build |
| [#171](https://github.com/tomavia-game/gen_engine/issues/171) | an open world that cannot be proven still tells the creator only "Something went wrong" | major | to close | b011e8c6, 0ef2dbce, eae1eaaf (stream F); Milestone 4 |
| [#172](https://github.com/tomavia-game/gen_engine/issues/172) | the failure sentence blames "the hazards in Wine Cellar" in a game asked to have no fighti… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#173](https://github.com/tomavia-game/gen_engine/issues/173) | A burning hover-bike is drawn as a burnt four-wheeled car while it is still being ridden | polish | to close | cd445e6e (stream I); Milestone 4 |
| [#174](https://github.com/tomavia-game/gen_engine/issues/174) | A world sign comes between the chase camera and the player: a giant "d" covers 40% of the … | minor | open | no fix recorded (no row in a wave 4 table) |
| [#175](https://github.com/tomavia-game/gen_engine/issues/175) | At 4 stars an Interceptor runs over a bystander and its own marksman on the way to the pla… | polish | open | no fix recorded (no row in a wave 4 table) |
| [#176](https://github.com/tomavia-game/gen_engine/issues/176) | The hero pick does not fit the game: the archive's scribe-rescuer is drawn as a cook (chr_… | major | to close | 30386839 (stream I, round C form); Milestone 4 |
| [#177](https://github.com/tomavia-game/gen_engine/issues/177) | Library pictures were replaced under their old file names: stored games cut the new sheet … | major | to close | b909e478, c940d9b6 (stream I); Milestone 4 |
| [#178](https://github.com/tomavia-game/gen_engine/issues/178) | Straw Sentinel promises a level bar filled by collecting seeds; experience comes only from… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#179](https://github.com/tomavia-game/gen_engine/issues/179) | The live asset job matched the bare slot list while every audit used the refined needs: a … | major | to close | 5312206c (stream I); Milestone 4 |
| [#180](https://github.com/tomavia-game/gen_engine/issues/180) | Study round B (2026-12-14, Milestone 1 site): tracking | tracking | open | tracking issue (no row in a wave 4 table) |
| [#181](https://github.com/tomavia-game/gen_engine/issues/181) | the plate step marks the plate, not the block, and moves on to the next step while the pla… | minor | open | after-round list or tomorrow's confirming round (no row in a wave 4 table) |
| [#182](https://github.com/tomavia-game/gen_engine/issues/182) | off their own Rain Skimmer, the guide sends the player 25 m back to "the Rain Skimmer at N… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#183](https://github.com/tomavia-game/gen_engine/issues/183) | a giver with two activities only ever offers the first: Parcel Run can never be taken whil… | minor | open | no commit recorded for a fix (no row in a wave 4 table) |
| [#184](https://github.com/tomavia-game/gen_engine/issues/184) | the first mission's Liquor Truck is parked on the tavern's doorway: walking to it takes th… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#185](https://github.com/tomavia-game/gen_engine/issues/185) | the visual check is skipped without a word: the page's screenshots arrive 0.2 s after the … | minor | to close | fd2ef49f (stream F, the record-and-show half the issue allows); Milestone 4 |
| [#186](https://github.com/tomavia-game/gen_engine/issues/186) | two ways to Stag Hill: the toast and banner send the player into a portal by the start, th… | polish | open | no fix recorded (no row in a wave 4 table) |
| [#187](https://github.com/tomavia-game/gen_engine/issues/187) | raw ids reach the player: "Use gear works sign o9" at a generated sign, "Opens the face_do… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#188](https://github.com/tomavia-game/gen_engine/issues/188) | "Find 3 Brass Cogs hidden in secret nooks" is done by walking: 39 Brass Cogs lie on the ro… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#189](https://github.com/tomavia-game/gen_engine/issues/189) | the clock's swinging pendulums, spinning gears and falling weights are scenery; the intro … | minor | open | no fix recorded (no row in a wave 4 table) |
| [#190](https://github.com/tomavia-game/gen_engine/issues/190) | A game made today is refused an edit as "made with an older version of the engine": a hove… | major | to close | 2d230891 (stream E); Milestone 4 |
| [#191](https://github.com/tomavia-game/gen_engine/issues/191) | "Make the security patrols tougher" is refused as unsupported while the page suggests "Mak… | major | to close | 3be9cae6 (stream E); Milestone 4 |
| [#192](https://github.com/tomavia-game/gen_engine/issues/192) | An edit that adds water and one puzzle is refused because the new version "changed parts y… | major | open (confirming round) | confirming round: E: fixed now (8d259a03, 48bd77aa, dae78860); the second attempt has passed only with fake models, so proof needs a live edit |
| [#193](https://github.com/tomavia-game/gen_engine/issues/193) | a "For sale" sign is half hidden behind a building, or half off screen under the wanted pa… | minor | to close | 099afa64, 27f2bd30 (stream B); Milestone 4 |
| [#194](https://github.com/tomavia-game/gen_engine/issues/194) | in first person a grass tuft fills the whole view when the player stands in it | major | to close | 6e4bf353 (stream B, D); Milestone 4 |
| [#195](https://github.com/tomavia-game/gen_engine/issues/195) | an ice shelf is covered in lush green grass tufts: scenery does not follow the cold biome | minor | to close | fb9596ba (stream I); Milestone 4 |
| [#196](https://github.com/tomavia-game/gen_engine/issues/196) | the arctic survival game's tool ladder has no first rung: the Salvage Pick that opens the … | major | open | fixed in part (confirming round): K: fixed now (7fbe7318), one part not fixed |
| [#197](https://github.com/tomavia-game/gen_engine/issues/197) | the Peak Path portal at the Radio Mast leads into the sealed Storm Peak arena with no gate… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#198](https://github.com/tomavia-game/gen_engine/issues/198) | "Survive the first night at Camp Clearing" is a 40-second timer passed at noon, and the te… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#199](https://github.com/tomavia-game/gen_engine/issues/199) | "I lose if all the pumpkins are smashed" is published as text only: no lose condition, pum… | major | open (confirming round) | confirming round: E: fixed in part (bbdbfec3, 58c32eb6, e2618a8c); G: bot fix c30eee85; proof needs a live edit |
| [#200](https://github.com/tomavia-game/gen_engine/issues/200) | "The Stag only in the last wave" is not made, the change line reads as if it were, and the… | major | to close | 91017e22, cf778bf4 (stream E); Milestone 4 |
| [#201](https://github.com/tomavia-game/gen_engine/issues/201) | "Nine waves" left "8 waves" in the synopsis and intro and the portal rule on wave 8, and c… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#202](https://github.com/tomavia-game/gen_engine/issues/202) | "Let the beetles attack the pumpkins" made both beetles more aggressive and one faster: a … | minor | open | no fix recorded (no row in a wave 4 table) |
| [#203](https://github.com/tomavia-game/gen_engine/issues/203) | The edit's done card shows the first three change lines and drops the rest without saying … | polish | open | no fix recorded (no row in a wave 4 table) |
| [#204](https://github.com/tomavia-game/gen_engine/issues/204) | "Add two rooms with pendulums and moving gears to jump across" put the pendulums and gears… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#205](https://github.com/tomavia-game/gen_engine/issues/205) | Adding two rooms silently re-balanced the owl (damage x0.2 to x0.1) and left text that say… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#206](https://github.com/tomavia-game/gen_engine/issues/206) | "Make the owl a bit easier" raised the owl's damage multiplier from x0.1 to x0.18 while lo… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#207](https://github.com/tomavia-game/gen_engine/issues/207) | "Rename the boss to Silas Crane and make him talk more before the last fight": he already … | minor | open | no fix recorded (no row in a wave 4 table) |
| [#208](https://github.com/tomavia-game/gen_engine/issues/208) | A boss's phase-1 bark is never shown: the fight opens with the intro and barks play only o… | minor | to close | 960894c5 (stream C, HUD only); Milestone 4 |
| [#210](https://github.com/tomavia-game/gen_engine/issues/210) | a build stage counts only blocks placed while it is active, so the guide has the player ma… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#211](https://github.com/tomavia-game/gen_engine/issues/211) | A death or an arrest passes an escape stage: the bot "wins" Break the Valve Locks' escape … | major | to close | 5f54345a, e8cf9e6a (stream K; for games of simulation version 3); Milestone 4 |
| [#212](https://github.com/tomavia-game/gen_engine/issues/212) | A member listed in two factions makes a hide that can never be quiet: gang gunmen also lis… | major | to close | c0cc922a, ef282843, 9bf6ec93 (stream K); Milestone 4 |
| [#213](https://github.com/tomavia-game/gen_engine/issues/213) | The stored boss rush of the four seasons never had a whole won playthrough; it passed on a… | minor | open | fixed in part or fix owed (ROOT-CAUSES.md) (no row in a wave 4 table) |
| [#214](https://github.com/tomavia-game/gen_engine/issues/214) | Verification's injection checks stop on a wall-clock budget of at most 4 s and say nothing… | major | open | fixed in part (confirming round): L: fixed in part before; the rest not fixed |
| [#215](https://github.com/tomavia-game/gen_engine/issues/215) | Study round C (2026-12-16, Milestone 2 site): tracking | tracking | open | tracking issue (no row in a wave 4 table) |
| [#216](https://github.com/tomavia-game/gen_engine/issues/216) | the zombie port city fails to build after 485 s and $2.75: the first mission needs Scrap, … | blocker | open (confirming round) | confirming round: proof needs a live build |
| [#217](https://github.com/tomavia-game/gen_engine/issues/217) | the open-world bot's crafting planner follows a recipe that loops back on itself and never… | major | open (confirming round) | confirming round: proof needs a live build |
| [#218](https://github.com/tomavia-game/gen_engine/issues/218) | "Find the Scrap in Ferry Terminal": the stage line, the giver's lines and the failure sent… | major | open (confirming round) | confirming round: D: b193176d on main; the game is made again in the confirming round |
| [#219](https://github.com/tomavia-game/gen_engine/issues/219) | the Shambler, the zombie of the start district, is a member of the friendly ferry crew, so… | major | open (confirming round) | confirming round: proof needs a live build |
| [#220](https://github.com/tomavia-game/gen_engine/issues/220) | "If I fall I start a new run with a different chain of rooms": every run of the roguelite … | major | open (confirming round) | confirming round: L: fixed (9363a473, b1acc7ac, efc184a5, c1f51fe6); proof needs a live build |
| [#221](https://github.com/tomavia-game/gen_engine/issues/221) | the roguelite's text promises a Fold after every room; Folds come with experience levels, … | major | open (confirming round) | confirming round: L: fixed behind the simulation version (2b7b2896); proof needs a live build |
| [#222](https://github.com/tomavia-game/gen_engine/issues/222) | a "balanced" one-life roguelite ships although the build's own average player lost it and … | major | closed | closed earlier (7048aca2; Milestone 2b) |
| [#223](https://github.com/tomavia-game/gen_engine/issues/223) | the change line says the quest lost "Clear the Ink Study rooms", but the way to Shred Hall… | minor | open | after-round list or tomorrow's confirming round (no row in a wave 4 table) |
| [#224](https://github.com/tomavia-game/gen_engine/issues/224) | in a permadeath game the down card offers "Try again", which does nothing; the run ends 1.… | minor | closed | closed earlier (stream D, packages/runtime/src/ui/; Milestone 2b) |
| [#225](https://github.com/tomavia-game/gen_engine/issues/225) | in a top_chambers game the first person to talk to is placed on the player's start: the fi… | minor | open | after-round list or tomorrow's confirming round (no row in a wave 4 table) |
| [#226](https://github.com/tomavia-game/gen_engine/issues/226) | the Gold Foil Fold "You get more max health" adds 1% (100 to 101) | minor | closed | closed earlier (80ef67d9; Milestone 2b) |
| [#227](https://github.com/tomavia-game/gen_engine/issues/227) | "I pick one new utensil power after each win" is not made and not told: no choice after an… | major | closed | closed earlier (80ef67d9; Milestone 2b) |
| [#228](https://github.com/tomavia-game/gen_engine/issues/228) | "Just the bosses: skip the walking" makes a walk with two chests and three waves before th… | major | closed | closed earlier (80ef67d9; Milestone 2b) |
| [#229](https://github.com/tomavia-game/gen_engine/issues/229) | two Grand Souffles are placed in the Grand Oven: a side arena whose first fight beat is no… | minor | open | after-round list or tomorrow's confirming round (no row in a wave 4 table) |
| [#230](https://github.com/tomavia-game/gen_engine/issues/230) | the regional bot softlocks on a flat floor: it decides the last boss needs a dash nothing … | minor | open | after-round list or tomorrow's confirming round (no row in a wave 4 table) |
| [#231](https://github.com/tomavia-game/gen_engine/issues/231) | a playful kitchen boss rush is drawn as a dungeon and a temple: a gallows with a cage at t… | minor | closed | closed earlier (22c94cee; Milestone 2b) |
| [#232](https://github.com/tomavia-game/gen_engine/issues/232) | at full health under tough the heart row shows four and a half hearts | polish | closed | closed earlier (stream D, packages/runtime/src/ui/; Milestone 2b) |
| [#233](https://github.com/tomavia-game/gen_engine/issues/233) | a desert survival open world asked for on the Savant path is made as a two-stage side-view… | blocker | open (confirming round) | confirming round: proof needs a live build (Savant intake) |
| [#234](https://github.com/tomavia-game/gen_engine/issues/234) | "Signal Tower Dunes" in a sandstorm prompt is drawn as green overgrown ruins in the rain a… | minor | closed | closed earlier (80ef67d9; Milestone 2b) |
| [#235](https://github.com/tomavia-game/gen_engine/issues/235) | a relaxed game ships with waves its own newcomer profile calls too hard (a fall and 44% he… | minor | closed | closed earlier (7048aca2; Milestone 2b) |
| [#236](https://github.com/tomavia-game/gen_engine/issues/236) | the done page's work order says "Designing the game 18 ms" after nine minutes of writing t… | polish | closed | closed earlier (db72243b; Milestone 2b) |
| [#237](https://github.com/tomavia-game/gen_engine/issues/237) | a district's waves, started inside one of its buildings, freeze when the player leaves and… | blocker | closed | closed earlier (fa7553de, 9e696942; Milestone 2b) |
| [#238](https://github.com/tomavia-game/gen_engine/issues/238) | in an open-world western the Stagecoach is drawn as a modern red box truck although the li… | major | closed | closed earlier (22c94cee; Milestone 2b) |
| [#239](https://github.com/tomavia-game/gen_engine/issues/239) | in first person every horse is ridden with a car's steering wheel | minor | to close | 51dd06e8 (stream B); Milestone 4 |
| [#240](https://github.com/tomavia-game/gen_engine/issues/240) | a steal stage's clock is measured from the door to the drop-off, not through the vehicle: … | minor | closed | closed earlier (fa7553de, 9e696942; Milestone 2b) |
| [#241](https://github.com/tomavia-game/gen_engine/issues/241) | the rail baron's Iron Guards are members of the Sheriff's Posse, so every guard the story … | minor | closed | closed earlier (fa7553de, 9e696942; Milestone 2b) |
| [#242](https://github.com/tomavia-game/gen_engine/issues/242) | A failed judge call is logged only as "error=error": the provider's reason is lost | minor | closed | closed earlier (22c94cee; Milestone 2b) |
| [#243](https://github.com/tomavia-game/gen_engine/issues/243) | the first repair rung opens a metroidvania's dash and swim gates as "soft gates": every wa… | major | closed | closed earlier (packages/pipeline/src/stages/ (fixes.ts, core.ts, repair.ts); Milestone 2b) |
| [#244](https://github.com/tomavia-game/gen_engine/issues/244) | a move that comes from a chest does not count as the region's ability, so the dash, double… | minor | open | fixed in part or fix owed (ROOT-CAUSES.md) (no row in a wave 4 table) |
| [#245](https://github.com/tomavia-game/gen_engine/issues/245) | cuts leave dead parts: Tide Stars with a reward nobody gives, a Driftwood Wall that is a p… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#246](https://github.com/tomavia-game/gen_engine/issues/246) | in a side hub two ways out share one doorway: the Sunken Reef's way to the Echo Caves can … | minor | open | fixed in part or fix owed (ROOT-CAUSES.md) (no row in a wave 4 table) |
| [#247](https://github.com/tomavia-game/gen_engine/issues/247) | the gift choice "Go on." quietly grants the Swift Charm | polish | open | no fix recorded (no row in a wave 4 table) |
| [#248](https://github.com/tomavia-game/gen_engine/issues/248) | the Canyon Cup, the racing game's final race, has no race in it: "Race Rook through 8 gate… | major | closed | closed earlier (2a446ac8, 70b6975e; Milestone 3) |
| [#249](https://github.com/tomavia-game/gen_engine/issues/249) | the ladder cut Mill Run's clock: a race with no rival and no time limit is six checkpoints… | minor | open | fixed in part or fix owed (ROOT-CAUSES.md) (no row in a wave 4 table) |
| [#250](https://github.com/tomavia-game/gen_engine/issues/250) | "earn money to buy faster cars between races": the one faster car is handed over free at t… | major | to close | 4506f356 (stream K); Milestone 4 |
| [#251](https://github.com/tomavia-game/gen_engine/issues/251) | in a racing game asked to have "no weapons and no fighting", the Highway Patrol are walker… | major | closed | closed earlier (2a446ac8; Milestone 3) |
| [#252](https://github.com/tomavia-game/gen_engine/issues/252) | the chase camera's first frame shows the hero as a sliver of hair at the bottom edge, unde… | minor | to close | 444d34bf (stream B); Milestone 4 |
| [#253](https://github.com/tomavia-game/gen_engine/issues/253) | Dee's Garage, the player's home and the first giver's door, carries "FOR SALE: 400 Garage … | minor | open | no fix recorded (no row in a wave 4 table) |
| [#254](https://github.com/tomavia-game/gen_engine/issues/254) | the sheet's notice says "there is no a race track with laps and a starting grid" | polish | open | fixed in part or fix owed (ROOT-CAUSES.md) (no row in a wave 4 table) |
| [#255](https://github.com/tomavia-game/gen_engine/issues/255) | an open world's edit ("add a stagecoach chase") published a version whose balance lost the… | major | closed | closed earlier (08356d97, f8849d34; Milestone 2b) |
| [#256](https://github.com/tomavia-game/gen_engine/issues/256) | "Give me one more life per run" is answered "no setting for lives" and then publishes an e… | major | to close | f8849d34 (stream E); Milestone 4 |
| [#257](https://github.com/tomavia-game/gen_engine/issues/257) | "add a merchant who sells healing" re-laid the map, opened the Ink Study from the start an… | minor | closed | closed earlier (08356d97, f8849d34; Milestone 2b) |
| [#258](https://github.com/tomavia-game/gen_engine/issues/258) | a refused edit offers suggestions unrelated to the request | polish | closed | closed earlier (08356d97, f8849d34; Milestone 2b) |
| [#259](https://github.com/tomavia-game/gen_engine/issues/259) | the intro says to talk to Sable first; the goal card's first step and the only marker skip… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#260](https://github.com/tomavia-game/gen_engine/issues/260) | the human check never judges the boss's region: the Blot Cellar's guarded rooms kill the m… | major | closed | closed earlier (7063ef5b; Milestone 3) |
| [#261](https://github.com/tomavia-game/gen_engine/issues/261) | two Brass Key puzzles on one floor: the generated block-and-plate room comes first, so the… | minor | open | no fix recorded (no row in a wave 4 table) |
| [#262](https://github.com/tomavia-game/gen_engine/issues/262) | the puzzle room's sign says "The way on answers to something in this room." where the play… | minor | open | fixed in part or fix owed (ROOT-CAUSES.md) (no row in a wave 4 table) |
| [#263](https://github.com/tomavia-game/gen_engine/issues/263) | redline-canyon cannot take any content edit: the rebuild on the new build drops the Patrol… | blocker | open (confirming round) | confirming round: proof needs a live edit |
| [#264](https://github.com/tomavia-game/gen_engine/issues/264) | "Add a shop that sells a stronger claw" is refused because the new text names the wrong se… | major | open (confirming round) | confirming round: proof needs a live edit |
| [#265](https://github.com/tomavia-game/gen_engine/issues/265) | "Make the caves darker and more mysterious" is unproven: "the new version also changed par… | major | closed (on confirming round list) | confirming round: proof needs a live edit; already closed on the first pass |
| [#266](https://github.com/tomavia-game/gen_engine/issues/266) | a refused edit costs $0.22 to $0.86 of model work before the refusal | minor | open | fixed in part (confirming round): E: fixed now as far as words allow (417dda97); a rename the published text carries not refused before the rebuild |
