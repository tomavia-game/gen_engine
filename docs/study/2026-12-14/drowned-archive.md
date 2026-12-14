# The Drowned Archive (`drowned-archive`, round A)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/qg6x3prybcq9cedu` (unpublished: opens in the creator's browser only) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/qg6x3prybcq9cedu/draft/298cb8480c/bundle.json` |
| Job / game / seed | `vg3mcmk7ejqzziek` / `qg6x3prybcq9cedu` / `549841249` |
| Kind | top view, 2D render, regional (`top_town` and three `top_dungeon` regions), sheet genre `dungeon_crawler`, no camera choice (2D) |
| Made | 2026-12-14, 07:04:05 to 07:06:48 UTC, 163 s from start to done (159 s from the build's start), $0.55 (235,609 in, 20,235 out, 2 images: title card and the Bound Tome) |
| Models | default |

## The request

**Prompt.** A top-down dungeon adventure. I am a young librarian with a lantern who goes down into the flooded archive under my town: push bookcases onto floor plates, find brass keys, buy lantern oil and a better quill-sword from the shop in town, rescue three lost scribes, and defeat the Ink Warden in the deepest vault.

**Sheet.** Intake summary: "A young librarian with a lantern explores a flooded town archive, pushing bookcases onto plates, collecting brass keys, shopping for oil and a quill-sword, rescuing scribes and defeating a boss in" (cut off mid-sentence, as shown).

| Question | Intake preselected | Sent |
|---|---|---|
| genre | dungeon_crawler ("Dungeon delve: Locked doors, keys, traps and treasure, deeper and deeper.") | dungeon_crawler |
| combat | close ("Swords, claws or a trusty lantern") | close |
| progression | gear ("Earn coins, buy better gear and supplies.") | gear |
| length | standard ("An evening snack: about ten to fifteen minutes with a proper ending.") | standard |
| difficulty ("How tough should the Ink Warden and the flooded vaults be?") | standard ("Puzzles and fights most players can finish.") | standard |
| narrative | some | some |
| tone ("What should the flooded archive feel like?") | mysterious ("Fog, ruins and hidden corners in soft blue light.") | mysterious |
| notes | (empty) | (empty) |

Not offered: the config's `view: top` and `structure: town_and_dungeons` (the sheet has no such questions; the genre implies both). Every answer sent equals intake's preselection.

18+: no themes found, not asked. Notes: none.

**Plan review.** Not used.

## How generation went

| Stage | Seconds | Notes shown to the creator |
|---|---|---|
| Reading your idea (intake) | 3.5 | |
| Designing the game (brief) | 41.3 | Designing the game |
| Planning the world (skeleton) | 14.3 | Building the world |
| Writing, casting and painting (fill) | 14.4 | Writing dialogue, encounters and text; Checking the game's text. Shown as running from 07:05:08 to the very end, beside Playtesting and Packaging (as in cannery-row-17) |
| Choosing the art (assets) | 84.5 | Finding art (in parallel from 07:05:08) |
| Playtesting (verify) | about 10 before the repair took over | Checking the game (07:05:23); Playing the game (07:05:28) |
| Fixing what the playtest found (repair) | 67.4 | Fixing 1 problems (round 1); Adjusting the game (simplify, counts) 07:05:39; (seed+1) 07:05:44; (seed+2) 07:05:55; (seed+3) 07:06:00; (simplify, bosses) 07:06:05; **Leaving out optional extras** 07:06:16; **Opening locked ways** 07:06:27; Playtested 07:06:32 |
| Packaging (publish) | 14.9 | Final look (`needs_shots` for 16 s; no screenshots through the API, so the visual check was skipped) |

Spend by time: $0.18 after the brief, $0.39 after the skeleton, $0.55 by the end of fill; the playtests and the ladder cost nothing in model calls.

`Job.changes`: **empty**. The creator was told nothing, although the timeline shows the build went through every code fix of rung 1 (a region simplified, three other world seeds, the boss softened) and then two steps of the simplification ladder ("Leaving out optional extras", "Opening locked ways") before a playtest passed. The second step is `openFix` in `packages/pipeline/src/stages/fixes.ts`: "every gate but a boss gate opens; key-door and puzzle beats go with them". The shipped spec shows what it left: no gate anywhere, no `key_door` or `puzzle` beat, and two `item.key_unused` warnings (drowned-archive-03).

What of the prompt did not arrive: the locks the brass keys were for and the bookcase-and-plate puzzle as a thing the way depends on (drowned-archive-03); the boss fight and two of the three rescues, which the game lets the player skip (drowned-archive-01); the flood (drowned-archive-04); an affordable better quill-sword (drowned-archive-05); the hero's look (drowned-archive-07).

## What was asked against what was made

| Asked | Made | Verdict |
|---|---|---|
| Top-down dungeon adventure | Quillby Town and three `top_dungeon` floors (Upper Stacks, Drowned Stacks, Ink Vault), rooms, doors, checkpoints | has it |
| A young librarian with a lantern | Ada, "young woman librarian, blue cardigan, ink-stained apron, brass lantern"; the `light` ability (a radius of 6 tiles in the two `dark` floors) | has it in play; drawn as a modern courier in a red bomber jacket and cap (drowned-archive-07) |
| Goes down into the flooded archive under my town | Archive Stairs from the town into the Upper Stacks; text says "flooded", "the water keeps rising", "drain the sluices" | weaker: 9 water tiles in the whole dungeon, none in the Drowned Stacks or the Ink Vault (drowned-archive-04) |
| Push bookcases onto floor plates | One "Heavy Bookcase" push block in the Reading Hall (24.5,34.5) and one plate 34 tiles away at the First Sluice (58.5,35.5); the plate's flag opens the First Sluice Door, a gateless door a player can open by hand anyway, beyond Pell | weaker: nothing depends on it, the puzzle beat was cut by the ladder; the block is drawn as a stone arrow block (drowned-archive-03, -07) |
| Find brass keys | Four chests hold a Brass Key, two hold the Vault Key | lacks it in effect: no door or way takes a key (drowned-archive-03) |
| Buy lantern oil from the shop in town | Tobb sells Lantern Oil for 3 pennies; it heals 40 (it is not fuel: the lantern never runs out) | has it, as a potion |
| Buy a better quill-sword | Tobb sells the Steel Quill (damage 4, speed 4, range 3 against 2, 3, 2) for 60 pennies | lacks it in effect: about 11 pennies exist in the game (drowned-archive-05) |
| Rescue three lost scribes | Pell, Ivo, Wren: each "rescue" is a conversation; they stay where they are | weaker (drowned-archive-08); and only Maren, Ivo and Wren are needed (drowned-archive-01) |
| Defeat the Ink Warden in the deepest vault | Three-phase boss in the Warden's Vault of the Ink Vault | lacks it in play: the game is won before the fight (drowned-archive-01) |
| Mysterious tone | Dusk town with fireflies, candle-lit library, dark crypt with fog, dark crystal cave; "mysterious" music | has it (to judge in part 2) |
| Standard length (ten to fifteen minutes) | `meta.minutes: 15`; the bot wins in 1:05 to 1:23 | lacks it (drowned-archive-01) |
| Standard difficulty ("Puzzles and fights most players can finish") | As shipped: no death in nine bot runs. As written: the Ink Warden beats the low and mid bots | neither (drowned-archive-01, -02) |

## Playthrough

### In Node with the bots

Source: `study-runs/a/drowned-archive/botplay.md` (play-page seed 549841249, bundle balance `{}`), plus an event replay of the mid-skill run (quest, dialogue, area and death events with sim time) and a replay with the dialogues' `advance_quest` actions removed (scripts in the study worker's scratch folder; the reproduction below is enough to redo both).

| Seed | Low | Mid | High |
|---|---|---|---|
| 549841249 (play page) | won 1:11, 0 deaths, 49 damage | won 1:16, 0 deaths, 13 damage | won 1:13, 0 deaths, 45 damage |
| 1 | won 1:18, 0 deaths | won 1:09, 0 deaths, 0 damage | won 1:05, 0 deaths, 0 damage |
| 2 | won 1:23, 0 deaths | won 1:12, 0 deaths | won 1:09, 0 deaths |

In every run "Bosses never met: Ink Warden", 9 to 11 kills, about 5 s spent in the Ink Vault. The mid run on the play page, beat by beat:

| Sim time | What happened |
|---|---|
| 0.6 s | Talk to Maren. In one tick: stage 1 "Talk to Maren" passes, her first node runs `advance_quest rescue_scribes`, stage 2 "Free Pell in the Upper Stacks" passes too. The tracker jumps to "Talk to Ivo in the Drowned Stacks" while Maren is saying "Ada, please talk to Pell at Pell's Alcove". |
| 6.8 s | Archive Stairs into the Upper Stacks. Five enemies on the way; Pell's alcove (78.5,34.5) is never visited, the plate and the bookcase are never touched, no flag is set. |
| 43.6 s | Drowned Stacks. Four kills. |
| 67.9 s | Talk to Ivo. Stage 3 passes, his first node's `advance_quest` passes stage 4 "Defeat the Archive Golem in the Ink Vault", and that stage's toast plays: "You got the Vault Key. Find Wren at Wren's Ledge." (no key is given). |
| 71.1 s | Ink Vault. |
| 76.1 s | Talk to Wren at Wren's Ledge. Stage 5 passes, her `advance_quest` passes stage 6 "Defeat the Ink Warden", the quest is done, the win. Ada ends with 3 Copper Pennies, no Book Shield, no Cork Vest. |

**As written** (the same bundle with `advance_quest` removed from the five dialogues, so each stage needs its own objective), on the play page's seed:

| Skill | Outcome | Sim time | Deaths | Ink Warden |
|---|---|---|---|---|
| low | lost (gave up on the boss after 2 failed attempts) | 5:17 | 4 | 3 attempts, 100% of health lost each |
| mid | lost (same) | 5:06 | 3 | 3 attempts, 100% lost |
| high | won | 3:49 | 1 | won in 68.5 s at 46% health lost |

Stage times in the mid run as written: Maren 0.7 s, Pell 41.8 s, Ivo 68.2 s, the Archive Golem 99.2 s, Wren 106.4 s, the Ink Warden met at 164 s. So the game as its quest describes it is a real dungeon of about four minutes for the bot, with a final boss that the low and mid bots cannot beat (drowned-archive-02).

### In the real player

**A full playthrough was achieved on the second continuous run** (`live2/`, improved script: wall-aware walking, hunting the last foes of a shut room, stepping out of warned attacks after a 0.35 s reaction): won from a fresh start by play alone at 175.3 sim s, no injected jump, 1 death. What it proves is drowned-archive-01: the win comes by talking to Wren, and no boss is ever met. The first continuous run (below, "Run 1") stopped in a sealed room of the Upper Stacks because the script did not chase a foe that kept its distance; that is fixed in the script, and run 2 cleared the same room.

Run 1 and the stitched tour: two runs on the live play page in headless Chromium, 2D renderer, 1280x720 (`scripts/study/play-live.mjs`; software WebGL at about 3 fps, so every time below is sim time). `live/` is the continuous run from a fresh start following the guide by keyboard; `live-states/` is the stitched tour from botplay's saved states, with injected jumps logged. 0 console or page errors, 0 failed requests, 0 HUD findings in both.

**Run 1 did not reach the ending.** The continuous run stopped at 147 s in the second room of the Upper Stacks: the room seals when the player walks in, two Inklings die, and the last enemy, a Quill Spitter, keeps its distance and hovers over the wall blocks; the scripted player only fights what comes within 2.4 tiles, so it stood at the shut north door for 80 s being shot (100 to 18 health) and gave up after three stuck episodes. This is the script being clumsy: a person in a room whose doors just slammed shut, with an eye-bat shooting at them, chases it and kills it (the Node bots killed it in every run). What a person would also meet there is a guide that keeps saying "Take the southeast exit from the Upper Stacks" with a marker 59 tiles away and nothing about the shut doors (drowned-archive-10). The stitched run reached the ending at 81 s with 5 injected jumps, and the ending itself is drowned-archive-01: a win by talking to Wren. One more continuous run was not made: the same script would stop in the same sealed room.

Continuous run (`study-runs/a/drowned-archive/live/`), in play order:

| Sim s | Shot | What the screen showed |
|---|---|---|
| 1.8 | `002-title.png` | Title card (the courier-jacketed librarian with a lantern and a quill-sword, the bookcase on its plate, the golem, the Warden), the tagline, "YOUR GOAL Defeat the Ink Warden in the Ink Vault and save the three lost scribes", the synopsis. Reads well. |
| 2.3, 2.8 | `003-intro_1.png`, `004-intro_2.png` | "Start in Quillby Town. Talk to Maren at the Quillby Library." / "The flooded archive is cold and dark, and the water keeps rising." |
| 3.6 | `005-briefing.png` | Goal card with FIRST "Talk to Maren in Quillby Town."; tracker; 5 hearts, 1 penny; a warm, well-made town of apple trees, lanterns, a market stall and thatched cottages. |
| 4.9 to 6 | `006-first_play.png`, `007-quest_started.png` | The region banner reads "QUILLBY TOWN: TALK TO MAREN, THEN SHOP AT TOBB'S." over "Quillby Town" (drowned-archive-11). Maren's marker over the stall corner. |
| 10.4 to 12.4 | `008-quest_advanced.png` to `011-dialogue.png` | Maren (the blacksmith sprite with a hammer) says "Ada, please talk to Pell at Pell's Alcove in the Upper Stacks" while the tracker already reads "Talk to Ivo in the Drowned Stacks. Take the north exit from Quillby Town." ![tracker skips Pell](img/drowned-archive-03-tracker-skips-pell.webp) (drowned-archive-01 confirmed in the real player). Second line "Push bookcases onto floor plates to drain the water. Buy Lantern Oil from Tobb first." |
| 20.5 | `012-what_now.png` | "What now?" panel: goal, NEXT "Talk to Ivo in the Drowned Stacks", controls (Quill Sword J/LMB, Dodge Shift, Interact E). Clear. Tobb's shop is not visited (the guide never asks). |
| 25.3 to 25.9 | `013-area_upper_stacks.png`, `014-guide.png` | Upper Stacks banner (black screen for the first half second); the first room: parquet floor, candelabra, reading desks, a green banker's lamp, the lantern's light around Ada. No water. Marker "the way to the Drowned Stacks 50 m". |
| 31.5 | (log) | The player walks into the next room; both of its doors shut (`upper_stacks_door_o9`, `_o10` close). Two Inklings hit for 6 each and die to the Quill Sword at 33.2 s. |
| 36 to 146 | `015-periodic.png` to `022-stuck_3.png` | The cross-shaped room with an ivy-framed arched window (the room's entrance) at the bottom and the shut arched door at the top. The Quill Spitter (the purple eye-bat, `enm_dark_eye`) circles the room and sits on the wall blocks, shooting with a visible cyan aiming line before each shot. Ada stands under the north door, at times drawn half-transparent where the wall top covers her. 10 hits of 10 damage; health 100 to 18. ![sealed room](img/drowned-archive-04-sealed-room.webp) |
| 145.8 | | Gave up: three stuck episodes, "58.9 tiles from the marker". No death. |

Stitched run (`study-runs/a/drowned-archive/live-states/`): the start state replays the same opening (`007` to `015`, Maren's skip again); `area-upper_stacks.json` walks into the same sealed room and stalls the same way (`017`, `020`, `022`: the cyan aiming line of the Quill Spitter, Ada at the north door), then a jump to the marker (`023-injected_jump.png`, 60 s: a lit reading room with a lectern, a pedestal and a glowing book). The Drowned Stacks (`024` to `028`): a dark crypt of grey flagstones lit by green candles, a hanging blue flame and a skull lantern; the darkness and the light circle read well, and there is no water anywhere on screen (drowned-archive-04). At 94 s the script stalls again in a sealed crypt room with skull doors, beside a Shelf Lurker whose dash shows as a green arrowed bar (`028-stuck_1.png`), for the same reason as above. From `area-ink_vault.json` (quest already at "Talk to Wren in the Ink Vault", `029`), 9 s of walking to Wren: at 80.8 s "Defeat the Ink Warden in the Ink Vault" flashes and at 81.0 s the quest is done; the VICTORY card "You defeated the Ink Warden in the Warden's Vault. Pell, Ivo and Wren are safe" (1:18, 9 defeated, 0 falls, 3 items) covers Wren's conversation, so her lines are never read (`030`, `031`, `032-ending_won.png`). ![victory without the Warden](img/drowned-archive-05-victory-unfought.webp)

Not seen in run 1 or the tour: Tobb's shop, Pell, the Heavy Bookcase and the plate, the Ink Vault's rooms, the Archive Golem and the Ink Warden.

**Run 2 (continuous, full playthrough)** (`study-runs/a/drowned-archive/live2/`, 32 screenshots, 0 console errors, 0 failed requests, 0 HUD findings), in play order:

| Sim s | Shot | What the screen showed |
|---|---|---|
| 1.2 to 6.8 | `001` to `007` | Loading, title card, the two intro lines, the goal card, the region banner with the name twice (drowned-archive-11). |
| 10.9 to 13.4 | `008` to `011` | Maren's conversation; the tracker jumps from "Talk to Pell" (10.9 s) to "Talk to Ivo in the Drowned Stacks" (11.3 s) while she says "please talk to Pell" (drowned-archive-01 again). |
| 20.7 | `012-what_now.png` | "Checkpoint reached" at the town's checkpoint; "What now?" with NEXT "Talk to Ivo". Tobb is passed by. |
| 28.4 to 67.9 | `013` to `017` | The Upper Stacks: the first room, then the sealed cross room; this time the player turns on the Quill Spitter (its cyan aiming line) and kills it, the doors open (`015`); +1 Lantern Oil and 3 pennies from drops (`016`); a library room with a spiral staircase, bookcases, a globe and a glowing book (`017`). Pell's alcove is never visited. |
| 73.3 to 75.1 | `018`, `019` | The Drowned Stacks: the dark crypt with green candles and a skull lantern; marker "Ivo 70 m". |
| 90.2 | `020-death.png` | The one death: "You fell. A Shelf Lurker knocked you down in the Drowned Stacks. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can." (at 66.9,36.7, the Ink Well's room; the Lurker 0.3 tiles away). A specific, useful fall card ![fall card](img/drowned-archive-06-run2-fall.webp). |
| 98 to 128 | `021`, `022` | Respawned; a crypt with an iron portcullis gate, skull-crowned doors and a bone pile; health down to one heart again by 128 s; 7 pennies. |
| 152.0 to 153.9 | `023` to `026` | Ivo (a frog in a straw hat) at the raft: in one tick the tracker shows "Defeat an Archive Golem in the Ink Vault" and then "Talk to Wren in the Ink Vault", and the toast "You got the Vault Key. Find Wren at Wren's Ledge." plays in the Drowned Stacks, far from any golem and with no key given (drowned-archive-01, -06). Ivo: "Girl, defeat the Archive Golem in the Ink Vault. Take this Cork Vest so you can swim there. I was fine on my own." (no vest is given). |
| 158.4 to 162.6 | `027` to `029` | The way west out of the Drowned Stacks past a sarcophagus and a skull lantern (`027`); the Ink Vault: a purple crystal cave with a glowing crystal orb on a pedestal and crystal tables; marker "Wren 25 m". |
| 174.4 to 175.3 | `030` to `032` | Walking up to Wren: "Defeat the Ink Warden in the Ink Vault" flashes and the quest is done in the same moment; the VICTORY card "You defeated the Ink Warden in the Warden's Vault. Pell, Ivo and Wren are safe, and the Drowned Archive glows again." (2:38, 11 defeated, 1 fall, 378 damage dealt, 275 taken, 8 items) covers Wren's conversation ![run 2 victory](img/drowned-archive-07-run2-victory.webp). |

No `boss` event in the whole log: the Archive Golem and the Ink Warden were never met, Pell never spoken to, the push puzzle never touched, Tobb's shop never opened. The pennies reached 7, against the Steel Quill's 60 (drowned-archive-05).

## Issues

Severity: **blocker** (cannot finish, or the game is not what was asked for at all), **major** (a person would likely stop, or a main promise is broken), **minor** (noticed, worked around), **polish**.
Area: sim, worldgen, verify, pipeline, runtime, assets, web, server.

### drowned-archive-01: Talking to Maren, Ivo and Wren each passes two quest stages; Pell, the Archive Golem and the Ink Warden are never needed, and the game is won in 76 seconds by talking to Wren
- **GitHub:** [#35](https://github.com/tomavia-game/gen_engine/issues/35)
- **Severity / area:** blocker / pipeline (with verify)
- **Evidence:** spec `quests[0]` stages: talk maren, talk pell, talk ivo, defeat archive_golem, talk wren, defeat ink_warden; `win: { kind: "quest", ref: "rescue_scribes" }`. The first node of Maren's, Pell's, Ivo's and Wren's conversations each carries `{ do: "advance_quest", ref: "rescue_scribes" }` (`m_first`, `p_first`, `i_first`, `w_first`). Event replay, mid skill, play-page seed: 0.6 s two "advanced" events in the tick Maren's conversation opens; 67.9 s talk to Ivo, two "advanced" events and the stage 4 toast "You got the Vault Key. Find Wren at Wren's Ledge."; 76.1 s talk to Wren, "advanced" then "done", win. botplay: 9 of 9 runs won in 1:05 to 1:23, "Bosses never met: Ink Warden" in every run, `bossFights: {}`. The prompt's climax (the Ink Warden) and two of the three rescues (Pell, and the golem's Vault Key on the way to Wren) are skippable, and a person who follows the tracker skips them: the tracker reads "Talk to Ivo" as Maren finishes, and the win card appears as Wren finishes telling the player to break the Ink Pylons.
- **Reproduce:** game `qg6x3prybcq9cedu`, seed 549841249, `states/start.json`; talk to Maren, walk the tracker to Ivo (Drowned Stacks, 9.5,34.5), then to Wren (Ink Vault, 45.5,48.5). Or in Node: play the bundle with the verify `Bot` at mid skill and print the sim's `quest` events.
- **Expected:** a talk stage passes once per conversation; Pell must be found, the Archive Golem fought for the Vault Key and the Ink Warden beaten before the win, as the stage list, the goal ("Defeat the Ink Warden in the Ink Vault and save the three lost scribes") and the win text say.
- **First guess at the cause:** the model put `advance_quest` in the first node of the conversation of the NPC its own talk stage names, reading the vocabulary's "Complete the current stage of quest ref" as the way a talk stage completes. In the sim the talk objective completes the stage when the conversation opens (`updateQuests` in `packages/sim/src/logic/quests.ts`), then the node's action completes the next one (`advance_quest: (g, a) => completeStage(g, a.ref)` in `packages/sim/src/logic/index.ts`), confirmed in code and in the event trace. Compile (`packages/pipeline/src/compile/logic.ts`) checks only that the action's ref is a quest; nothing removes an `advance_quest` from a conversation whose owner the current stage already asks to talk to. The same pattern ships in `pumpkin-watch` (pumpkin-watch-01), so it is likely common in regional games.
- **Why the build did not catch it:** the progression solver models `advance_quest` exactly as the sim does (`packages/verify/src/solver/search.ts`), so the skip is a legal winning path; the playtest's win is the quest's completion, and the report does not count a boss the game places in the final region and the main quest names as never fought. No verify code compares stages completed by their objective with stages completed by an action, or flags a defeat stage of the region's boss that the winning playthrough never fought. Auto-balance had no fight to measure (`balance found {}`).
- **Real player (part 2):** confirmed. Continuous run `live/008` to `011`: the tracker reads "Talk to Ivo in the Drowned Stacks" while Maren is still saying "please talk to Pell" (10.4 to 12.4 s). Stitched run `live-states/029` to `032`: 9 s after the Ink Vault state loads, walking to Wren ends the game; the VICTORY card says "You defeated the Ink Warden in the Warden's Vault" (1:18, 9 defeated, 0 falls) and covers Wren's conversation, so even her two lines about the Ink Pylons go unread.
- **Real player (run 2):** confirmed by a full playthrough: won at 175.3 s from a fresh start by talking to Wren; no boss event in the log (Golem and Warden never met), Pell never visited; the VICTORY card says "You defeated the Ink Warden in the Warden's Vault" and covers Wren's lines (`live2/030` to `032`).

### drowned-archive-02: As the quest describes it, the Ink Warden beats the low and mid bots; the build never fought it, so it was never balanced
- **GitHub:** [#54](https://github.com/tomavia-game/gen_engine/issues/54)
- **Severity / area:** major / verify
- **Evidence:** replay with the dialogues' `advance_quest` removed, play-page seed: low lost after 5:17 (4 deaths, 3 boss attempts at 100% health lost), mid lost after 5:06 (3 deaths, same), high won in 3:49 with 1 death (boss 68.5 s, 46% lost). Shipped boss: toughness 1, three phases, phase 3 with slam, bomb_lob, dash_combo and enrage at power 2; the timeline shows "Adjusting the game (simplify, bosses)", so `bossFix` had already softened it once (likely after an `inject.boss_phase` failure, guess). The shipped `balance` is `{}`. Ada has 3 hearts and the Steel Quill is out of reach (drowned-archive-05).
- **Reproduce:** load `states/area-ink_vault.json`, set the quest to stage 6 (`sim.inject({ quests: { rescue_scribes: 5 } })`), walk to the Warden's Vault (boss at 54.5,5.5) and fight.
- **Expected:** a "standard: fights most players can finish" final boss that the mid bot beats inside the balance window, measured by the build.
- **First guess at the cause:** auto-balance (`packages/verify/src/dynamic/balance.ts`) steers only bosses the playthrough fought; this one was never met because of drowned-archive-01. Once drowned-archive-01 is fixed, the balance would act on it (guess: it lowers damage and health until mid wins).
- **Why the build did not catch it:** see drowned-archive-01; the inject boss check runs with the player invulnerable, so it tests the fight's mechanics, not its difficulty.
- **Real player (part 2):** not seen: neither run reached the Ink Warden, because the game ends before it (drowned-archive-01).
- **Real player (run 2):** still not seen: the full playthrough ends before the Warden.

### drowned-archive-03: The repair ladder opened every lock and cut the puzzle: the brass keys and the Vault Key open nothing, the bookcase and the plate gate nothing, and the creator was not told
- **GitHub:** [#48](https://github.com/tomavia-game/gen_engine/issues/48), [#67](https://github.com/tomavia-game/gen_engine/issues/67)
- **Severity / area:** major / pipeline
- **Evidence:** timeline: "Leaving out optional extras" (07:06:16), "Opening locked ways" (07:06:27), then "Playtested"; `Job.changes` empty. Shipped spec: no `gate` on any connection or object, no `key_door` or `puzzle` beat in any region; verify warnings `item.key_unused` for `brass_key` ("Key brass_key opens nothing: no gate names it") and `vault_key`. The world still holds the props of the locks: "Brass Door" (`upper_locked_door`, 23.5,32.5), "Crypt Brass Door" (45.5,21.5), "Warden's Door" (24.5,5.5), each a gateless door that opens with the interact key; four chests with a Brass Key, two with the Vault Key. The one push puzzle left: the Heavy Bookcase at 24.5,34.5 in the Reading Hall, the First Floor Plate at 58.5,35.5 at the First Sluice, its rule opens the First Sluice Door at 83.5,35.5, which stands east of Pell (78.5,34.5) and also opens by hand. No bot run touched the bookcase or the plate. All the text still promises them: tagline "push bookcases onto plates", synopsis "push bookcases onto floor plates to drain the sluices", Maren "Push the bookcase onto the plate to drain the First Sluice", Brass Key "Opens locked doors in the Upper Stacks and Drowned Stacks", Vault Key "Opens the Ink Warden's door", the Ink Vault sign "The Warden's door needs it", Pell's Book Shield "opens the way down".
- **Reproduce:** `states/area-upper_stacks.json`: walk to the Brass Door and press interact without a key; take a Brass Key from the chest at 30.5,34.5 and see that no door asks for it.
- **Expected:** the locks and the puzzle the prompt asked for stay, with the way depending on them, or the build says plainly what it removed ("Locked doors and the bookcase puzzle were removed to make the game playable") and the text stops promising them.
- **First guess at the cause:** the first full playtest got the bot stuck in a region twice (the rung 1 "simplify" fix is `regionFix` for a region with two `nav` failures) and other world seeds did not help; guess: the push puzzle or a key door the bot could not solve. `openFix` (`packages/pipeline/src/stages/fixes.ts`) then deleted every non-boss gate and the `key_door`/`puzzle` beats. `creatorChanges` (`packages/pipeline/src/stages/changes.ts`) reports only failed checklist entries, cut regions and quests, and changed mission stages: the checklist's "push bookcases" entry is `check: "manual"` (never evaluated) and "Brass Keys open locked doors" is `has_item_kind key`, which a key that opens nothing still passes. `refreshText` rewrites only lines naming removed or unobtainable things, and the keys, the doors and the plate all still exist.
- **Why the build did not catch it:** `item.key_unused` is a warning and the job shipped with it; no rule turns "the ladder removed gates" into a creator-facing change; the checklist checks presence, not function.

### drowned-archive-04: The flooded archive has no flood: 9 water tiles in the whole dungeon, none in the Drowned Stacks; the Cork Vest's swim is never needed
- **GitHub:** [#105](https://github.com/tomavia-game/gen_engine/issues/105)
- **Severity / area:** minor / worldgen (with pipeline)
- **Evidence:** tile counts of the built world (seed 549841249): Upper Stacks 9 water, Drowned Stacks 0, Ink Vault 0 (the town's 4 are the well). The Drowned Stacks region has `teach: swim` and `treasure: cork_vest` beats, the Cork Vest ("Lets you swim through flooded channels") lies in a chest at 42.5,19.5, Ivo says "Take this Cork Vest so you can swim there", the intro says "the water keeps rising", the title card shows a hall waist-deep in water with sluices pouring. No bot run picked up the vest. The Drowned Stacks' biome is `crypt` (skull lantern, bone props), the Ink Vault's `crystal_cave`.
- **Reproduce:** `buildWorld(spec, 549841249)`, count `Tile.Water` per area; or look at the Drowned Stacks in part 2.
- **Expected:** water in the drowned floors, and channels the Cork Vest is needed for (the prompt's "flooded archive").
- **First guess at the cause:** `top_dungeon` lays water only for an ability gate (a river across the way, `packages/worldgen/src/top/overworld.ts` has the same rule for overworlds); a `teach` beat for swim does not make water in a dungeon. Guess: the authored spec gated the way to the Ink Vault on swim and `openFix` removed that gate with the others (drowned-archive-03), taking the water with it. Water as scenery (`flooded` floors) is not something the layout offers.
- **Why the build did not catch it:** nothing checks that an ability the game hands out is ever needed, or that a "flooded" region has water.
- **Real player (part 2):** confirmed: no water on screen in the Upper Stacks (`live/014` to `022`) or the Drowned Stacks (`live-states/024` to `028`); the Drowned Stacks is a dry candle-lit crypt.

### drowned-archive-05: The better quill-sword costs 60 pennies; the game gives about 11, and the bought sword looks like the one you start with
- **GitHub:** [#86](https://github.com/tomavia-game/gen_engine/issues/86)
- **Severity / area:** minor / pipeline
- **Evidence:** Tobb's shop `steel_quill: 60`, `lantern_oil: 3`. Pennies: 1 at the start, one pickup of 1 in the Upper Stacks, drops of 1 at 30 to 80% from 19 placed enemies, 1 from the Archive Golem, 1 from the boss: about 11 expected over the whole game, plus 0.3 per Inkling the Ink Well spawns. The mid bot ends the shipped game with 3. Steel Quill: damage 4, speed 4, range 3, count 3 against the Quill Sword's 2, 3, 2, 2; both weapon slots use `wpn_steel_shortsword`, so the upgrade looks the same in hand.
- **Reproduce:** `states/start.json`, talk to Tobb with what the game gives.
- **Expected:** the prompt's "buy a better quill-sword" is reachable on a normal run, say by the Ink Vault; it looks different.
- **First guess at the cause:** the model wrote a raw price (60) against a per-drop value of 1; nothing converts shop prices to tiers or checks them against the game's supply. `playtest.shop_unaffordable` looks at the cheapest row only (3, affordable).
- **Why the build did not catch it:** the affordability check is for the cheapest item; the bot never shops.
- **Real player (run 2):** confirmed: 7 pennies at the end of a full playthrough; the shop was never needed.

### drowned-archive-06: Promises that do nothing: the Silver Inkpot choice, two unobtainable items, four unobtainable upgrades, scribes who "give" what lies in chests, a toast that gives a key it does not give
- **GitHub:** [#50](https://github.com/tomavia-game/gen_engine/issues/50)
- **Severity / area:** minor / pipeline
- **Evidence:**
  - Pell's `p_inkpot` choice: "Keep it and sell it to Tobb for Pennies" / "Return it to Maren for extra max health". Tobb buys nothing, Maren has no node for it, the flags `chose_keep_inkpot` and `chose_return_inkpot` are read by nothing (verify `flag.unused`, twice). The Silver Inkpot is also a `secret` beat item in the Upper Stacks.
  - `mending_page` and `ink_heart` have no source (verify `item.unobtainable`, twice); "Pile of Pennies" has no description.
  - The four upgrades (Ink Heart, Sharp Nib, Thick Cardigan, Lucky Bookmark) are unobtainable: `progression.xp: false`, `draft: []`, no shop row, and `ink_heart` (the only item that grants one) has no source.
  - Pell: "Take this Book Shield"; Ivo: "Take this Cork Vest"; item texts "Pell gives it to you after you free him", "Ivo gives it to you at Ivo's Raft": neither conversation gives anything; both are `treasure` beats (chests at 44.5,6.5 and 42.5,19.5).
  - Vault Key "Take it from the Archive Golem": the golem drops oil and pennies; the key is in two chests (`vault_key_chest` at the Golem Gate and a beat chest at 9.5,20.5). Stage 4's toast "You got the Vault Key" plays whenever the stage passes, with or without it.
  - Rule `crypt_torch_reveals_key`: "The Candle Crypt torch is lit. A chest with a Brass Key appeared." The chest is not hidden (the ladder's `trimFix` shows hidden objects), so it stood there all along.
- **Reproduce:** `inspect.md` "Verify", "Conversations", "Items"; `states/area-upper_stacks.json`, talk to Pell.
- **Expected:** a choice whose two outcomes happen; every item and upgrade with a source; a gift line where the conversation gives the item.
- **First guess at the cause:** the fill stages write conversations, items and upgrades in parallel; compile does not turn "X gives you Y" into a `give_item` or drop the line; the ladder's cuts and shows (`trimFix`) do not reach the rule texts. Warnings (`flag.unused`, `item.unobtainable`) do not block a ship and there is no repair for them.
- **Why the build did not catch it:** the six verify warnings are reported and shipped; text checks read style, not whether a gift or a reveal happens.
- **Real player (run 2):** confirmed: "You got the Vault Key" plays at Ivo's raft in the Drowned Stacks with no key given, and Ivo's "Take this Cork Vest" gives nothing (`live2/023` to `025`).

### drowned-archive-07: The cast and the places are drawn as other things: the librarian hero is a modern courier, a male scribe is the lantern-carrying librarian, a frog, a squirrel, a cave troll for a golem of bookcases, a bakery for the Archive Stairs
- **GitHub:** [#55](https://github.com/tomavia-game/gen_engine/issues/55), [#57](https://github.com/tomavia-game/gen_engine/issues/57), [#60](https://github.com/tomavia-game/gen_engine/issues/60), [#61](https://github.com/tomavia-game/gen_engine/issues/61), [#63](https://github.com/tomavia-game/gen_engine/issues/63)
- **Severity / area:** minor / pipeline (asset choice)
- **Evidence:** ![cast](img/drowned-archive-01-cast.webp) ![items and places](img/drowned-archive-02-items-props.webp) Ada ("young woman librarian, blue cardigan, ink-stained apron, brass lantern") = `chr_m_courier`, a modern courier in a red bomber jacket and cap with a messenger bag, no lantern (text score 2.1). Pell ("thin young scribe", "he") = `npc_librarian`, a woman librarian in glasses holding a lantern: the prompt's hero, on an NPC. Maren ("older woman archivist, grey bun, plum robe, spectacles, ring of brass keys") = `npc_blacksmith`, a young smith with a hammer. Ivo ("stooped old scribe, white beard") = `npc_frog_sage` (frog); Wren ("young bold scribe, short red hair") = `npc_squirrel_courier` (squirrel); the library had `npc_wizard_elder` (4.8) and `chr_knight_pim` (3.3). Archive Golem ("huge golem built from stacked bookcases") = `enm_cave_troll` (text 1; `enm_rock_golem` 10.7 was in the shortlist). Inkling and Shelf Lurker are both shadow imps (`enm_m_shadow_imp`, `enm_shadow_imp`). Ink Well = `enm_shadow_spawner`, a dark portal. Ink Warden ("tall hooded archivist spirit made of black ink, cyan eyes, floating pages") = `bos_shadow_lord`, a crimson armoured demon lord. Places and props: Heavy Bookcase = `obj_push_block_wood`, a stone block with an arrow; Archive Stairs landmark = `prop_village_bakery`; Quillby Library = a lone wooden door; Ivo's Raft = a skull lantern; Lurker Maze = a bone laser gate; Steel Quill shop icon and Silver Inkpot = the same `itm_feather_quill` inkpot. The generated Bound Tome (a chained book with teeth) is exactly right, and the title card (a librarian with a lantern and a quill-sword in a flooded hall, a bookcase on a plate, the golem of bookcases, the Warden in the window) is the best picture of the game; it dresses Ada in the courier's red jacket and cap to match the sprite.
- **Reproduce:** `assets.json` slots `player`, `npc:*`, `enemy:*`, `boss:ink_warden`, `landmark:*`, `objtype:push_block:library`.
- **Expected:** the hero matches the prompt (generate it when the library has no librarian hero, which outranks the Bound Tome for the second image); humans for human scribes; a golem for the golem; two different pictures for two enemies.
- **First guess at the cause:** `rankPool` in `packages/pipeline/src/assets/offline.ts` (the role bonus and shared single words outweigh the look; same as cannery-row-06); the species check in `figure.ts` did not stop a frog or a squirrel for a human scribe (guess: it reads `npc` slots' tags for species words, and "scribe" carries none); object slots rank only assets of the object's role (`prefer: [o.type]` in `packages/pipeline/src/assets/slots.ts`), so a push block can never be a bookcase prop; the image budget spent its one sprite on the Bound Tome rather than the player.
- **Why the build did not catch it:** inspect's poor-match flags (4 here) are not a build check, and the player slot (2.1) is above the poor line; the visual check was skipped (no screenshots through the API).
- **Real player (part 2):** confirmed on screen: Ada is the courier in a red jacket and cap (`live/005`), Maren the young blacksmith with a hammer, in the dialogue portrait too (`live/010`); the Quill Spitter is a purple eye-bat; the Drowned Stacks is the crypt set (skull lanterns, coffins, skull-crowned doors). The lantern's light circle reads well in the dark floors.

### drowned-archive-08: "Rescue" is a conversation: the scribes stay in the dungeon and nobody comes home
- **GitHub:** [#106](https://github.com/tomavia-game/gen_engine/issues/106)
- **Severity / area:** minor / pipeline (with sim)
- **Evidence:** the three rescue stages are `talk pell`, `talk ivo`, `talk wren`; model stage text "Free Pell in the Upper Stacks". After the talk each scribe stays at their spot; the town has only Maren and Tobb; win text "Pell, Ivo and Wren are safe". Ivo, just "rescued": "I was fine on my own."
- **Reproduce:** any state after a scribe's conversation.
- **Expected:** a rescue the player does (free them from something, lead them out, or see them back in Quillby afterwards).
- **First guess at the cause:** the regional objective set has no escort or free objective (`escort` is open-world only in `packages/spec/src/vocab.ts`), so the model can only write talk; nothing moves an NPC home after their stage.
- **Why the build did not catch it:** nothing compares the prompt's verbs with the objectives that stand for them.

### drowned-archive-09: Text slips: "Girl", a jump the player does not have, a missing article
- **GitHub:** [#92](https://github.com/tomavia-game/gen_engine/issues/92), [#122](https://github.com/tomavia-game/gen_engine/issues/122)
- **Severity / area:** polish / pipeline
- **Evidence:** Ivo addresses the player as "Girl" in both his lines ("Girl, defeat the Archive Golem..."); boss phase 3 bark "Jump out of the way when I slam" (top view; the dodge is a roll: the intro and phase 1 say "roll"); stage 6 "Defeat the Ink Warden in Warden's Vault" (no "the"); the boss coaches the player in its own voice ("Roll away from my sweeping arm, then strike me from behind!"), which reads oddly from the villain; the Ink Vault banner "Beat the Archive Golem for the Vault Key" and sign repeat each other word for word.
- **Reproduce:** `inspect.md`, "Player-facing text".
- **Expected:** a polite or in-character address, verbs the game has, the article.
- **First guess at the cause:** the voice line in Ivo's bible; the writing skills ask for directive lines and the model put them in the boss's mouth; `plainTextIssues` does not know which moves a view has.
- **Why the build did not catch it:** the text check reads style, not the controls.

### drowned-archive-10: In a room that shuts its doors, the guide keeps pointing at the far exit and never says the doors open when the room is clear; the last foe hovers over the walls
- **GitHub:** new
- **Severity / area:** minor / sim (the guide)
- **Evidence:** continuous run, Upper Stacks: at 31.5 s both doors of the room the player has just entered close (`upper_stacks_door_o9` and `_o10`, objects of room `r3`); two Inklings die at 33.2 s; the Quill Spitter (`flying: true`, a shooter that keeps its distance) circles and perches on the wall blocks (`live/017`, `019`, `022`). For the next 114 s the tracker, the marker and the repeated guide hint say only "Talk to Ivo in the Drowned Stacks. Take the southeast exit from the Upper Stacks." with the marker 59 tiles away beyond a shut door ![sealed room](img/drowned-archive-04-sealed-room.webp). Same in the Drowned Stacks with a Shelf Lurker left (`live-states/028`). The scripted player is clumsy here (it does not chase a foe that stays out of reach), but a learning player gets no word from the game either.
- **Reproduce:** `states/area-upper_stacks.json`, walk north into the second room.
- **Expected:** while a room is sealed, the guide says what opens it ("The doors open when every enemy here is down: 1 left") and the marker points at the remaining foe.
- **First guess at the cause:** the guide (`packages/sim/src/guide/`) plans the route to the objective and has no line for a sealed room (`sealRoom` doors in `packages/sim/src/objects/index.ts` close while the room's enemies live); the room fight comes from the `combat_room` beats of `top_dungeon`.
- **Why the build did not catch it:** the bots fight whatever is in the room without reading the guide; no check of the guide's text against a shut door on its path.
- **Real player (run 2):** a player who hunts the last foe clears the room (`live2/015`); the guide still says nothing while the doors are shut.

### drowned-archive-11: The region banner repeats the region's name: "QUILLBY TOWN: TALK TO MAREN, THEN SHOP AT TOBB'S." over "Quillby Town"
- **GitHub:** new (the same in pumpkin-watch-15)
- **Severity / area:** polish / pipeline
- **Evidence:** `live/006-first_play.png`, `live/013`, `live-states/024`: every region banner is the region name in large type with the region's `intro` under it, and every `intro` the model wrote starts with the same name and a colon ("Upper Stacks: Inklings and Quill Spitters guard the first Sluice.", "Drowned Stacks: Shelf Lurkers hide in the dark. Light the torches.").
- **Reproduce:** enter any region.
- **Expected:** the subtitle without the name ("Talk to Maren, then shop at Tobb's.").
- **First guess at the cause:** the region `intro` prompt or the writing skill asks for "<Region>: <what to do>" (the banner text was written to stand alone), and the HUD (`packages/runtime/src/ui/`) puts the name above it again; neither strips a leading "<name>:".
- **Why the build did not catch it:** `plainTextIssues` reads each string alone.

## What worked well

- The design reads right: a town with a mentor and a shop, three floors that get darker, a golem for the vault key, a three-phase boss with a pylon shield, three named scribes with their own places. The written quest is a sensible dungeon, as the as-written replay shows (about four minutes for the high bot).
- The engine's instructions are plain and point to the right place ("Talk to Pell at Pell's Alcove in the Upper Stacks. Take the north exit from Quillby Town.").
- Tobb reads well ("Lantern Oil heals you. The Steel Quill is a new, stronger weapon. Both cost Copper Pennies, Miss Ada.").
- The generated Bound Tome sprite and the title card are excellent.
- Cheap and fast: $0.55 and under three minutes.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | 3 / 3 / 3 on the play seed (9 of 9 over three seeds); as written: lost / lost / won |
| Bot: simulated minutes to finish (mid) | 1.3 (1:16); as written 5:06 without finishing, high 3:49 |
| Bot: falls (low / mid / high) | 0 / 0 / 0; as written 4 / 3 / 1 |
| Real player: sim minutes played, share reached without an injected jump | **full playthrough: yes** (run 2: won at 175.3 s, 2.9 min, from a fresh start, no injected jump, 1 death, no boss met); run 1: 147 s, stopped in the Upper Stacks; stitched: 81 s to the ending with 5 jumps |
| Console errors / failed requests / HUD findings | 0 / 0 / 0 (all three runs); real-player falls: run 2 1 (a Shelf Lurker in the Drowned Stacks at 90.2 s), run 1 0, stitched 0; boss fights in the real player: none (the win comes before any boss) |
| Issues: blocker / major / minor / polish | 1 / 2 / 6 / 2 |
