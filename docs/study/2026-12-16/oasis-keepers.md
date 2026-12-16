# Sunward Dunes (`oasis-keepers`, round C)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/spimq53fjhxww3kh` (published, v1, "Edit game, 3 of 3 edits left") |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/spimq53fjhxww3kh/v1/bundle.json` |
| Job / game / seed | `624kdyrfa2dcy72v` / `spimq53fjhxww3kh` / `233912469` |
| Kind | **Asked:** a survival open world (overhead camera, size M, hunger, farming, animals, secrets). **Made:** side view, 2D render, regional: two `side_linear` places; sheet genre `action_platformer`, structure `stages`; no `spec.open` |
| Made | 2026-12-16 on the live Milestone 2 site through its pages. Sheet 02:39:14 UTC (intake 24.1 s), plan written 02:39:44 to 02:48:58 (554 s), approved 02:48:59, done 03:02:13: 1349 s in the worker from the sheet to done (793 s after the approval; the dial read "13:13 of 6:00"), $0.25 (176,925 tokens in, 66,952 out, 5 images) |
| Models | SubQ Savant (the home page's model switch on; the page shows a SUBQ SAVANT badge) |
| Data | `docs/study/2026-12-16/data/oasis-keepers/` (`config.json`, `intake.json`, `state.json`, `job.json` with `changes`, `timeline.jsonl`, `plan-0.json`, `game.json`, `bundle.json`, `assets.json`, `inspect.md`, `botplay.md`, `web/` pages of the making, `live/` = the real player's `report.md`, `log.jsonl` with the fight log, and `fights.md`, every death with its cause) |

Config: `scripts/study/rounds/c/04-oasis-keepers.json` (round B's `12-oasis-keepers.json`, held back as a whole in round B and never made before). Its one revision ("Make sandstorms come more often and last longer.") is an edit for `revise.mjs`; it was not run for this doc, and the game it would edit has no sandstorm.

## The request

**Prompt.** A survival game in a desert. My caravan is gone and I have found a small oasis. Gather palm wood, clay and stone, craft tools, dig a well and plant date palms and melons, tame a camel to carry more, build mud-brick walls against sandstorms and night jackals, and finally cross the dunes to light the old signal tower.

**Sheet.** The Savant intake gave no answer in time (24.1 s, its call's cap): the sheet opened with "We could not read your idea in detail in time, so these choices start from its plain words. Check the kind of game and the view before you start." ([sheet as offered](data/oasis-keepers/web/02-sheet-as-offered.webp)). The kind-of-game question offered **four side-view genres only**: "Run, jump and fight" (preselected), "Tricky jumping challenge", "Explore a connected world", "Blast your way forward". The layout question had no "open world". No camera, size or open-world features question existed, so the config's `camera: overhead`, `size: M` and `features: hunger,farming,animals,secrets` could not be sent (`state.json` `answersNotOffered`). Sent: genre `action_platformer`, structure `stages`, combat `close`, progression `abilities`, length `standard`, difficulty **`relaxed`** (the config's one answer that was offered), narrative `some`, tone `heroic`, notes empty. Controls: WASD preset. 18+: not asked.

**Plan review.** Used, approved as shown 1 s after it appeared ([plan](data/oasis-keepers/web/05-plan-0.webp)). "Sunward Dunes", view **side**, 12 minutes, `systems: []`, loop "Every ten seconds you hop ledges, swat jackals and pocket palm wood, clay or stone. Every few minutes you spend those finds at an altar to build what opens the next way." Four places (Oasis of the Seven Palms, Claypan Gully "a vertical climb", Mudbrick Rise "builds the mud-brick wall under storm pressure; jackal packs and camel taming", Signal Tower Dunes "a storm-swept arena where Simoom tests every move"), a cast of five (Kessa; Rafa the well-digger; Tilla, a seed-keeper and shopkeeper; Sori, a rival scout with the Sand Stride Boots; Tub the camel), six story parts ending "You light the tower". Caveat on the card: "intake: the model gave no answer in time, so the design choices started from the prompt's plain words". The plan already described a platformer; nothing on it says the survival world was not made.

## Is it an open world? No. Where the Savant path lost it

The open world was lost **at intake, before anything was spent**, by two things together; the brief and the skeleton never saw an open-world choice.

1. **The intake model cannot answer in its time on Savant.** Intake's call is capped at `INTAKE_CALL_MS` 12 s times Savant's `callScale` 2 = 24 s (`packages/pipeline/src/stages/intake.ts`, `providers/subq.ts` `SUBQ_PROFILE`). Savant writes about 3,800 output tokens for intake (`SUBQ_STAGE_TOKENS.intake`) at 45 to 60 tokens a second (stream A's measurement, `docs/feedback/streams/a-evals.md`): 65 to 85 s. Every Savant job measured so far timed out there: Keeper's Cat 26 s (2026-12-14), Ladle and Lid 25.7 s and this game 24.1 s (round C). So on the Savant path the sheet is always the "from plain words" sheet.
2. **The plain-words fallback reads an open world only from three phrases.** With no model answer, `choiceFromPrompt` (`packages/pipeline/src/authoring/axes.ts`) returns early unless the prompt matches `OPEN_WORLD_WORDS` (`open world`, `sandbox`, `free roam`) or names a known sandbox. This prompt says "A survival game", "Gather", "craft tools", "build mud-brick walls": `SURVIVAL_WORDS` matches all of them, but it is consulted only after the open-world gate, to choose between the city and survival families. So the choice fell to every axis's fallback: `action_platformer`, `stages`, view side. Reproduced locally with the shipped functions (`choiceFromWords`, `choiceFromPrompt`, `difficultyFromPrompt`, `engagingDefaults`, `sheetFromIntake`): this prompt gives exactly the sheet the creator saw; the same prompt beginning "An open-world survival game" gives `survival_sandbox`, `open_world`, top view, and a sheet with camera, size and the features hunger, farming, animals.
3. **The sheet then has no way back.** For a side-view genre, `genreOptions` (`packages/design/src/onboarding.ts`) lists only genres of the same view (four, `MAX_GENRE_OPTIONS`), and the layout question drops `open_world` for a side-view recipe (the #119 rule, "a side-view genre is never offered the open-world layout"). The notice tells the creator to "check the kind of game", but no option on the sheet is a survival world. A creator who clicks through gets a platformer; nothing in `Job.changes` says the kind changed.

Even with a correct reading, this job would not have been an open world today: the Savant pace check (`stages/pace-plan.ts`) makes an open world regional when it cannot fit before the worker's 900 s wall (stream A's proof run: "open world would need ~1300 s, 794 s left"), and this job's plan alone took 554 s. The difference is that the pace path says so in `Job.changes` ("Made as a smaller game with regions instead of one open world: the writing model was too slow today..."), while the intake path says nothing. Finding c-ok-01.

## How generation went

| Time (UTC) | Stage | Seconds | Notes shown |
|---|---|---|---|
| 02:39:14 | Reading your idea | 24.1 | the intake notice above |
| 02:39:44 to 02:48:58 | Designing the game (plan) | 554 | "Writing the plan" at 8% for nine minutes; plan cost $0.0054 |
| 02:48:59 | approved; "Building the plan you approved" | 0.02 | the work order on the done page shows this stage as "18 ms" (finding c-ok-05) |
| 02:49:00 to 02:54:01 | Planning the world | 301 | Building the world |
| 02:54:01 to 02:57:49 | Writing, casting and painting | 228 | Writing dialogue, encounters and text; Checking the game's text |
| 02:49:31 to 03:02:11 | Choosing the art | 760 | Finding art (in parallel; one image generated, the Mudback Brute) |
| 02:57:49 | Playtesting | 262 | Playing the game |
| 02:58:03 to 03:02:11 | Fixing what the playtest found | 248 | "Adjusting the game (seed+1)", "(simplify, counts)", "(seed+2)", "(seed+3)", "Reworking what the playtest found" (a model round, 02:58:45 to 03:02:00), "Keeping the main path only" |
| 03:02:11 | Packaging | 0.02 | Ready; **no "Final look"**: the status never became `needs_shots` (`shots: {asked: 0}`) |

**Why no screenshot.** As in Ladle and Lid: the run's deadline on Savant is about 780 s after the build began (the worker's wall less the ladder's grace, the review floor and slack), and the ladder's model round ran to 03:02:00 and its last rung to 03:02:11, 792 s after the approval; `visualCheck` (`packages/pipeline/src/stages/visual.ts`) skips "behind schedule" with under 25 s left and nothing tells the creator. Inferred from the timeline and the code (addition to #185).

`Job.changes`, verbatim, each checked against the shipped bundle:

| # | Line | Against the bundle |
|---|---|---|
| 1 | You asked for "Four regions carry you from the oasis to the Signal Tower"; the game has two places: Oasis of the Seven Palms and Signal Tower Dunes, because the playtest could not finish the game with it. | True (verify `checklist.fail`, "2 regions (need 4)"). The "you asked for" is the plan's own requirement, not the prompt's. |
| 2 | Places were cut to make the game playable: Claypan Gully and Mudbrick Rise. | True. Mudbrick Rise was where the wall, the camel and the jackal packs were. |
| 3 | Quests were cut ...: "Gather Sun Shards for Tilla" and "Bring a Melon to Tub the Camel". | True, but two Sun Shards still lie in Oasis chests, with the text "Collect all 5 Sun Shards to earn an extra heart from Tilla" (to #50). |
| 4 | The characters "Sori" and "Tub" were cut ... | True. The camel is gone; the Sand Stride Boots Sori was to hold lie in the Oasis's first chest. |
| 5 | The boss "Gritjaw" was cut ... | True. |
| 6 | The enemy "Spitting Beetle" was cut ... | True. |
| 7 | "Oasis of the Seven Palms" was made simpler ...: it lost its gauntlet. | True (no gauntlet beat). |
| 8 | "Signal Tower Dunes" was made simpler ...: it lost its hazard section and is easier to get through. | True that no hazard beat ships; its platforming beat still has pits (five hazard touches for the real player, one bot death). |
| 9 | The boss "Simoom" was made easier ...: its attacks are softer. | True (toughness 1; damage x0.61 by balance). **Incomplete:** its health was also cut to x0.4 (`balance simoom.hp 0.4`, verify `human.balanced`: the newcomer profile "won by 0% of seeds" as written). The "How it plays" card does say it was made easier. |
| 10 | "Burrow Jackal" fights the plain way now ... | Not checkable (the written behaviour is not stored); consistent with the shipped enemy. |
| 11 | "Light the Signal Tower" lost 5 steps ...: "Dig the Old Well with 2 Palm Wood", "Talk to Sori at Sori's Camp", "Build the Mudbrick Wall with 2 Red Clay", "Defeat Gritjaw in Mudbrick Rise", "Use the Tower Altar at the Signal Tower". | True: the quest is "Talk to Rafa", "Defeat Simoom". This line is the one that admits the well, the wall and lighting the tower are gone; it sits behind "And 7 more changes like these" on the done page ([done](data/oasis-keepers/web/07-done.webp)). |
| 12 | The game is shorter than asked: about 6 minutes for a first play, against the 12 minutes you chose. | True for the build's newcomer profile (5.7 min) and the real player (5:33); the bots win in 2:10 to 2:57. |

**What the twelve lines do not say** (true, complete? No):
- The game is not the kind asked for: a side-view platformer, not a survival open world (c-ok-01). No line, no notice after the sheet's.
- None of the survival systems was ever planned (`plan.systems: []`), so none is "cut": crafting, tools, building, hunger, water, day and night, taming. The creator reads about lost places and quests, not that the game never had any of the prompt's systems.
- After the well, wall and altar steps went, the gathered materials do nothing: Red Clay and Smooth Stone are read by nothing (verify `item.no_use`, warnings), yet the tagline still says "Gather wood, clay and stone to grow your oasis"; Palm Wood is only Tilla's shop money (to #50).
- Simoom's health x0.4 (line 9).
- Five of twelve lines are shown; the rest, including line 11, behind "And 7 more changes like these" (to #48).

## What was asked against what was made

| Asked | Made |
|---|---|
| A survival open world (prompt "A survival game"; config camera overhead, size M) | **Lacks.** Two side-view stages in a row, 201 and 224 tiles; no `spec.open` |
| Gather palm wood, clay and stone | **Weaker:** pickups and crates of Palm Wood (spent at Tilla's stall for Melons and Heart Charms); Red Clay and Smooth Stone are items nothing reads; the HUD shows one counter, which rose from 0 to 11 in play (`004`, `037`) |
| Craft tools | **Lacks:** no recipes, no tools, no stations |
| Dig a well | **Lacks:** the step "Dig the Old Well with 2 Palm Wood" was cut (line 11); Rafa still asks for it ![Rafa](img/oasis-keepers-03-rafa-old-well.webp) |
| Plant date palms and melons | **Weaker:** one dialogue choice at Tilla: "Plant melons" grants an extra heart; "Plant date palms" shows a toast "They shield you from the storm in the dunes", which does nothing |
| Tame a camel to carry more | **Lacks:** Tub and his quest cut (lines 3, 4); the Melon's text still says "Tub the camel will follow one anywhere" |
| Build mud-brick walls against sandstorms and night jackals | **Lacks:** the wall step and Mudbrick Rise cut; jackals exist (Sand Jackal, Burrow Jackal) as ordinary enemies; the Dunes are lit as night; no sandstorm: the Dunes' weather `storm` is drawn as rain over green ruins ![dunes](img/oasis-keepers-05-dunes-as-ruins.webp) |
| Cross the dunes to light the old signal tower | **Weaker:** cross a stage, beat Simoom; the step "Use the Tower Altar" was cut; the tower is never lit (only the defeat line says "The Signal Tower stands clear") and is not seen in the boss room |
| Hunger, farming, animals, secrets (features) | **Lacks** (not offered on the sheet) |
| Relaxed | **Shown** (RELAXED badge, 125 health); felt: the real player died twice, once in the waves verify calls too hard for relaxed (c-ok-04) |
| Overhead camera | **Lacks:** side view |
| Desert, oasis, caravan scout | **Has:** Kessa (library `chr_desert_nomad`), a desert stage with date palms, cacti, a market stall and braziers ![oasis](img/oasis-keepers-04-the-oasis.webp); the title card is a fine oasis with a camel, mud-brick walls and a lit tower ![title](img/oasis-keepers-01-title.webp) |

So it is not survival either. It is a two-stage action platformer with a desert skin: run right, open chests, talk to Rafa, cross the Dunes, survive four waves, beat a boss.

## Round C questions

1. **Is it an open world?** No; lost at intake (above, c-ok-01).
2. **Is it survival?** No: no crafting, building, hunger, water or day and night; gathering is shop money; farming is a dialogue choice; taming cut. Table above.
3. **Twelve changes: true, complete?** Ten true as written, one not checkable (10), one incomplete (9, health x0.4 not said). Not complete: the kind of game, the systems never planned, the materials left with no use. Why twelve: the ladder cut two places, a boss, two characters, a quest chain and five steps after the playtest failed; three of four bots were fine on the shipped game (verify's re-run: 4 of 4 playtests won, one `inject.quest_stage` error for "Defeat Simoom" from its derived start).
4. **The boss.** Simoom (`bos_letter_swarm`, health 164 after x0.4). Bots: won at the first try on every run (7.6 to 12.5 s, 0 to 4.8% health lost). Real player: **not first try**. It entered the boss room at 41/125 health after the waves (`037`), took Simoom to 80/164 in 31.6 s and was knocked down by a shockwave (306.4 s); Simoom was back at full health on the return (152/164 at the first hit), and the second fight was won in about 18 s from the intro (361.6 s), with 99/125 health left. **Hits by cause over the run** (`live/fights.md`, 58 hits, 2 deaths): Storm Wisp bodies 30, Burrow Jackal bodies 9, Mudback Brute bodies 4, Storm Wisp shots 3, Sand Jackal bodies 2, Simoom shots 2, shockwaves 2, hazard 2, Simoom body 1, spikes zone 1, Simoom cast attacks 2. Body contact 46 of 58 (79%), from minor enemies, not the boss: the scripted boss-touch test at 282.2 s found "touching it did NOT hurt" (35 to 35). The body rule is off on this build (known; not re-filed).
5. **The first frame** (`004-briefing`, before any key) ![first frame](img/oasis-keepers-02-first-frame.webp). Who am I: yes, Kessa stands at the far left on the first ledge beside an agave, small but clear (red-and-white head wrap, saber). Who to talk to: **not in view**: Rafa is off screen to the right; only a "Rafa 60 m" marker sits at the right edge on a ledge. Where the goal text is: yes, twice: the goal card in the middle ("Defeat Simoom in the Signal Tower Dunes. FIRST Talk to Rafa at Rafa's Palm Shade in Oasis of the Seven Palms.") and the tracker at the top right. Off: at full health (125/125) the heart row shows six full hearts and an empty seventh (the same fault as c-kt-07, a heart row in units of 20 against a maximum that is not a multiple); a Sand Jackal waits in a grey pit in the middle of the frame. The scene says "desert market", not "oasis": no water anywhere in the stage.
6. **The round B faults this concept was held back to exercise** (held back as a whole; what it exercises, and Milestone 2's state):
   - **The Savant path's intake timeout** (stream A, 2026-12-14: "intake answered after 24.3 s with side-view defaults"): **still there**, and its fallback now decides the kind of game for every Savant request (c-ok-01).
   - **No open world on Savant at this pace** (stream A's "Weak" list): **still there**, here not even reached: the request was turned into a platformer before the pace check could say so.
   - **#185, the visual check skipped without a word**: **still there**, on the Savant path for time (addition).
   - **#48, `Job.changes` incomplete**: **still there** (addition). **#94, games shorter than asked**: the creator is now **told** ("about 6 minutes ... against the 12 minutes you chose"), fixed in that sense; the game is still half the length.
   - **#50, text promising what the game lacks**: **still there** (addition).
   - **Survival worlds' round B faults**: #196 (the tool ladder's first rung), #198 ("Survive the first night" as a timer at noon), #210 (a build stage counting only blocks placed while active), #164 (the hunger hint), #169/#45/#171 (a survival world that fails to build late and expensively): **not exercised**: no survival world was made. The day's other survival world, Last Ferry Out (`last-ferry.md`), failed to build on its own Scrap circle.

## Playthrough

### In Node with the bots
`botplay.md`, nine runs, wall cap 300 s, balance as shipped (`sand_jackal.damage 1.25, thorn_vulture.damage 1.25, simoom.hp 0.4, simoom.damage 0.61`).

| Seed | Low | Mid | High |
|---|---|---|---|
| 233912469 (play) | won 2:43, 0 deaths, 69 damage; Simoom 12.5 s | won 2:36, 0 deaths; Simoom 12.4 s | won 2:18, 0 deaths; Simoom 7.6 s |
| 1 | won 2:45, 1 death (Dunes, x 31, "nothing near": a pit), 134 damage | won 2:33, 0 | won 2:21, 0 |
| 2 | won 2:57, 0 | won 2:12, 0 | won 2:10, 0 |

Nine of nine won, one death in all. The Oasis takes every bot 75 to 80 s of walking and costs at most 11% of health (verify: `playtest.region_trivial`, "cost the mid-skill bot almost nothing"). The build's human stage (newcomer profile, relaxed): Simoom won at the first try in 32.2 s after easing, "about 6 minutes"; and a warning it shipped with: `human.waves_hard`, "signal_tower_dunes's waves are too hard for a relaxed game: the newcomer profile met 4 of its 4 waves (2, 3, 3, 5 enemies), fell 1 times in them and lost 44% of its health in a late wave (a relaxed game allows 0.5 falls and 30%)" (c-ok-04).

### In the real player
`live/report.md`: the live play page, 640x360, guide mode, one continuous run, 366 sim seconds in 6.5 wall minutes, **won by play alone** at 365.7 s (end card 5:33). No injected jump, 0 console errors, 0 failed requests, 0 HUD findings, 48 screenshots, 2 deaths, 5 hazard touches.

- **Title (3.8 s):** the best picture of the game: an oasis with date palms, a camel, mud-brick walls being built and a lit signal tower; tagline "Gather wood, clay and stone to grow your oasis, then dare the dunes and light the Signal Tower."; goal "Defeat Simoom in the Signal Tower Dunes." Badges RELAXED and SUBQ SAVANT. Everything the card shows except the scout and the tower is absent from the game.
- **Intro and briefing (6 to 10.5 s):** "Talk to Rafa at Rafa's Palm Shade."; first frame as above; control hints WASD and Space, wall jump, stomp, attack combo, chest, Sun Spear, "Press L to use the Well Charm and heal."
- **Rafa (19.7 to 31 s)** ![Rafa](img/oasis-keepers-03-rafa-old-well.webp): Rafa, "Old well-digger, grey stubble, faded blue head wrap" in the spec, is drawn as a **mole in a miner's helmet** (`npc_mole_digger`; the picker's alternatives included `chr_fb_prospector`), and Rafa's Palm Shade as a wooden water tower. His line: "Defeat Simoom in the Signal Tower Dunes. Scout, the Old Well is dry and the palms are thirsty. Use the Old Well in this oasis; bring Palm Wood from the palms to pay for the digging." The well cannot be used: that step was cut. The quest moves to "Defeat Simoom in the Signal Tower Dunes. Take the exit at the right end of Oasis of the Seven Palms."
- **The Oasis (31 to 61.5 s):** a pleasant run past date palms, chests and braziers ![oasis](img/oasis-keepers-04-the-oasis.webp); Tilla's stall and the Old Well passed by (the script follows the guide, which never names them).
- **Signal Tower Dunes (61.5 s)** ![dunes](img/oasis-keepers-05-dunes-as-ruins.webp): banner "Signal Tower Dunes: Simoom waits at the top of the Signal Tower." The place is overgrown Greco-Roman ruins (aqueduct arches, a robed statue, rune stones, grass) under rain at night: no sand, no dune, no tower (c-ok-03). Five pit falls in the platforming (75.8 to 115.6 s), each put back on safe ground with a little damage.
- **The waves (135.8 to 284.9 s):** doors shut, "Wave 1 of 4", tracker NEXT "Clear the room: the doors open when every enemy is down." (the #135 step works). The waves run on a 25 s timer and overlap (wave 3 began before wave 2 was cleared, wave 4 before wave 3). At 212.2 s, with waves 3 and 4 both up, a Mudback Brute's body knocked Kessa down; the card read "Simoom's storm threw you off the Storm Steps. Dash when it charges and jump its spikes, then climb back up." ![wrong card](img/oasis-keepers-06-brute-death-simoom-card.webp) Simoom had not been met; there are no Storm Steps in the room (to #134). Respawn at the checkpoint at x 51.5, a 100-tile walk back; the wave count was kept and the room cleared at 284.9 s.
- **Simoom (274.8 s to the end)** ![Simoom](img/oasis-keepers-07-simoom-letter-swarm.webp): bar "Simoom, The Storm at the Tower", intro "You brought a saber to a storm? I scattered your caravan, and I will scatter you!". "The living dust devil" is drawn as the library's **Letter Swarm**, a heap of envelopes and scrolls with one eye, at boss size; the game spent its one generated picture on the Mudback Brute (to #61). Phase barks show ("I call the lightning down. Watch the marked spots and keep moving!", with circle telegraphs, `040`); the boss's name tag over the bark caption at the top (`040`). First fight lost at Simoom 80/164 (306.4 s), second won (361.6 s): "The wind drops. The Signal Tower stands clear, and your caravan can see its light."
- **Ending (365.7 s)** ![victory](img/oasis-keepers-08-victory.webp): "VICTORY. Sunward Dunes. You defeated Simoom. You won!" 5:33, 18 defeated, knocked down 2. No tower is lit and no caravan comes.

Would a person be stuck? No. A person new to games may die in the overlapping waves and once to Simoom, and each fall sends them 100 to 140 tiles back; the game is short enough that they would likely finish.

## Findings

Severity and area as in `PLAYTHROUGH.md`. Entries are in `issues-c.json` (new, keys below) and `issues-c-additions.json` (existing issues).

### c-ok-01: Asked for a desert survival open world on the Savant path, made a two-stage side-view platformer, and never told
- **Severity / area / owner:** blocker / pipeline / A
- **Evidence:** above, "Is it an open world?": the sheet as offered (`web/02-sheet-as-offered.webp`, `intake.json`): four side-view genres, no open-world layout, no camera, size or features; `state.json` `answersNotOffered`; `bundle.json` has no `open`, `meta.view: side`; `job.json` `changes` has no line about the kind.
- **Reproduce:** `choiceFromPrompt(prompt, choiceFromWords(prompt, choiceFromIntake({})))` then `engagingDefaults` and `sheetFromIntake({}, known, choice)` on the prompt in `config.json`: `action_platformer`, `stages`, side, and the four-genre sheet. With "An open-world " in front: `survival_sandbox`, `open_world`, top, and the open-world sheet.
- **Cause (read in code):** (1) on Savant, intake's call is capped at 24 s (`INTAKE_CALL_MS` x `callScale` 2) for about 3,800 output tokens at 45 to 60 tokens a second, so it always times out; (2) `choiceFromPrompt` reads an open world only from `OPEN_WORLD_WORDS` or a named sandbox, and `SURVIVAL_WORDS` is consulted only after that gate; (3) `genreOptions` and the #119 layout rule then keep the sheet inside side-view genres.
- **Expected:** "A survival game ... gather ... craft ... build" read as a survival open world (survival words alone should open the gate, or the sheet should always offer the open-world genres after a from-words reading); on Savant, when the pace cannot fit an open world, the regional game with the pace path's change line; and intake given the time it needs on Savant, or a smaller intake call there.
- **Why the build did not catch it:** nothing compares the prompt's kind with the sheet's; the from-words notice is the only signal and it points the creator to options that do not exist.

### c-ok-02: (to #134) Every fall in the final boss's region shows the model's lose text: a Mudback Brute kill in the waves reads "Simoom's storm threw you off the Storm Steps"
- **Severity / area:** minor / sim (guide)
- **Evidence:** `live/log.jsonl` death 1 at 212.2 s, killing hit body contact with `mudback_brute` at 0.51 tiles, Simoom not yet met; card `031` ![card](img/oasis-keepers-06-brute-death-simoom-card.webp). `loseTextFits` in `packages/sim/src/guide/death.ts` returns true for any fall in the region of the boss the lose text names, whatever the killer.
- **Expected:** "A Mudback Brute knocked you down in Signal Tower Dunes. Keep out of its reach ..."; the lose text only for a fall to that boss.
- **Filed as:** a comment on #134.

### c-ok-03: "Signal Tower Dunes" is drawn as green overgrown ruins in the rain: no sand, no dunes, no sandstorm
- **Severity / area / owner:** minor / pipeline (region biome and weather; with assets) / L
- **Evidence:** `spec.regions[1]`: `biome: ruins`, `weather: storm`, `lighting: night`, palette `storm_teal`; slots `backdrop:ruins:*`, `prop:ruins:tall` = `prop_ruins_ancient_tree`, `prop:ruins:structure` = `prop_poi_crater_ruin`; shots `013`, `023`, `037`. The vocabulary has a `desert` biome and a `dust` weather (the Oasis uses both); the skeleton chose `ruins` and `storm` (rain and lightning) for a place named Dunes in a prompt about sandstorms. The landmark Signal Tower (`prop_ruins_ruined_tower`) is in none of the eight shots of the region looked at (`013`, `016`, `022`, `023`, `036`, `037`, `040`, `045`).
- **Expected:** a desert biome (or ruins half-buried in sand) and the dust weather for a sandstorm; the tower in view at the finale.
- **First guess:** the skeleton prompt lets the model pick biome and weather by mood ("storm-swept"); nothing checks a region's biome against its name or the prompt's setting. Guess.

### c-ok-04: A relaxed game ships with waves its own newcomer profile calls too hard; the real player died there
- **Severity / area / owner:** minor / verify (with pipeline: the ladder) / G
- **Evidence:** verify info and warning in the shipped report: `human.waves_hard`, "the newcomer profile met 4 of its 4 waves (2, 3, 3, 5 enemies), fell 1 times in them and lost 44% of its health in a late wave (a relaxed game allows 0.5 falls and 30%)". The ladder eased Simoom (health x0.4, damage x0.61) and raised the Oasis enemies' damage (x1.25, `playtest.region_trivial`) but left the waves. The waves run on a 25 s timer and overlap: the real player had waves 3 and 4 up together when the Mudback Brute (toughness 3, power 4) killed it (`live/log.jsonl`, ticks 10941 to 12732), and came to the boss at 41/125 health.
- **Expected:** for relaxed, a waves verdict outside the band is repaired (fewer or smaller waves, waves that wait for the previous one, the brute held back) before shipping, or the creator is told.
- **Why the build did not catch it:** `human.waves_hard` is a warning; only bosses are balanced by the human stage.

### c-ok-05: The done page's work order says "Designing the game 18 ms" after nine minutes of writing the plan
- **Severity / area / owner:** polish / web / F
- **Evidence:** `web/07-done.webp`: "Designing the game 18 ms"; `timeline.jsonl`: "brief:running:Writing the plan" from 02:39:44, "brief:done:553278:Plan ready" at 02:48:58, then after the approval "brief:done:18:Building the plan you approved". The dial "13:13 of 6:00" also counts from the approval. The creator waited 22.5 minutes in all.
- **Expected:** the stage's time includes writing the plan (554 s), or the work order shows the plan as its own row.

### To existing issues (`issues-c-additions.json`)
- **#48** (Job.changes): line 9 says "its attacks are softer" and not that Simoom's health is x0.4; not listed: the kind of game (c-ok-01), the survival systems never planned, the materials left with no use; line 11, the one about the well, wall and tower, is behind "And 7 more".
- **#50** (text promises what the game lacks): Rafa's "Use the Old Well ... bring Palm Wood ... to pay for the digging" (cut step); tagline and synopsis "Gather wood, clay and stone to grow your oasis ... light the Signal Tower" (clay and stone read by nothing, the oasis never grows, the tower is never lit); Melon "Tub the camel will follow one anywhere" (Tub cut); Sun Shard "Collect all 5 Sun Shards to earn an extra heart from Tilla" (quest cut, two shards placed); Tilla's "Plant date palms" toast "They shield you from the storm in the dunes" (no effect).
- **#134** (the down card): c-ok-02.
- **#185** (visual check skipped without a word): skipped again on the Savant path for time (792 s after the approval).
- **#57** (wrong species): Rafa, an old human well-digger, drawn as a mole in a miner's helmet (`npc_mole_digger`) with `chr_fb_prospector` among the alternatives.
- **#61** (image allowance): the one generated picture went to the Mudback Brute, a minor enemy, while the boss Simoom ("the living dust devil") is the library's Letter Swarm (text relevance 5.2).

## What worked well

- Sunward Dunes is a finished, fair, short platformer: won by play alone in 5:33 with two falls; every bot won; the death card's advice for Simoom is concrete, and every Simoom phase bark tells the player what to do.
- The desert stage is handsome and consistent (date palms, cacti, a market tent, braziers, Desert Nomad hero), and the title card is the best picture of the request in the round.
- The guide's room step in the waves ("Clear the room: the doors open when every enemy is down.") and the tracker's next steps were right at every moment.
- The change list is honest about what the ladder cut, including that the game is half the chosen length.
- The reference check compared the game with Bit Bounce, a side-view platformer, at 0.60 and took nothing (`REFERENCES-LIVE.md`). The score is right for what was made: the game is a side-view platformer. What is odd is upstream (c-ok-01); at 0.62 the check would have taken a platformer's art and layout for a request for a survival world.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high (play seed) | won / won / won; 9 of 9 over three seeds |
| Bot: simulated minutes to finish (mid, play seed) | 2:36 |
| Bot: falls (low / mid / high, play seed) | 0 / 0 / 0 (one in all nine runs) |
| Real player: sim minutes played, share reached without an injected jump | 6.1 min (366 s), all without injection; won at 365.7 s |
| Real player: deaths, hits by cause | 2 (a Mudback Brute in the waves; a Simoom shockwave); 58 hits, 46 body contacts (Storm Wisp 30, Burrow Jackal 9, Mudback Brute 4, Sand Jackal 2, Simoom 1) |
| Real player: Simoom | lost the first fight at 80/164 (31.6 s), reset to full, won the second in about 18 s |
| Console errors / failed requests / HUD findings | 0 / 0 / 0 |
| Visual check | not asked (0 screenshots), skipped for time |
| Issues: blocker / major / minor / polish | 1 / 0 / 3 (one as a comment on #134) / 1; plus comments on #48, #50, #57, #61, #185 |
