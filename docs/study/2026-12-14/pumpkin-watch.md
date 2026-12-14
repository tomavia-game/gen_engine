# Straw Sentinel (`pumpkin-watch`, round A)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/k292gzkv8j4x2zzn` (unpublished: opens in the creator's browser only) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/k292gzkv8j4x2zzn/draft/103f40869c/bundle.json` |
| Job / game / seed | `tut2ut9p6t2ezr7w` / `k292gzkv8j4x2zzn` / `1019838583` |
| Kind | top view, 2D render, regional, one `top_arena` region (farm biome), sheet genre `survivor_arena`, no camera choice (2D) |
| Made | 2026-12-14, 07:04:07 to 07:05:35 UTC, 89 s from start to done (85 s from the build's start), $0.79 (229,589 in, 15,619 out, 2 images: title card and the Stag) |
| Models | default |

## The request

**Prompt.** A survivor arena game. I am a scarecrow who has come alive to defend a pumpkin field through one long night. Crows, beetles and field rats come in bigger and bigger waves, my attacks fire by themselves, I pick one of three upgrades each time I level up, and the Harvest Moon Stag comes in the last wave.

**Sheet.** Intake summary: "A scarecrow that has come alive guards a pumpkin field through one long night, fending off waves of crows, beetles and field rats until a huge stag arrives at dawn." (Intake already dropped "Harvest Moon" from the stag's name.)

| Question | Intake preselected | Sent |
|---|---|---|
| view | top ("From above") | top |
| genre | survivor_arena ("Survive the horde: Your weapons fire on their own; level up and outlast waves of enemies.") | survivor_arena |
| length | standard ("An evening snack: about ten to fifteen minutes") | **quick** ("A quick game: about five to eight minutes: a coffee-break adventure.") |
| difficulty ("How tough should the waves get?") | standard ("Balanced challenge: A fair fight that most players can finish.") | standard |
| tone ("Should the night feel creepy or cheerful?") | spooky ("Creepy field at night: Lanterns in the dark, creaking fence posts and eerie sounds.") | spooky |
| notes | (empty) | (empty) |

Not offered: the config's `structure: arena`, `combat: hands_free` and `progression: level_ups` (the sheet asked neither combat nor progression for this prompt; the genre implies both, and the spec has an `auto_shot` weapon and a 13-upgrade draft).

18+: no themes found, not asked. Notes: none.

**Plan review.** Not used.

## How generation went

| Stage | Seconds | Notes shown to the creator |
|---|---|---|
| Reading your idea (intake) | 3.7 | |
| Designing the game (brief) | 18.1 | Designing the game |
| Planning the world (skeleton) | 11.8 | Building the world |
| Writing, casting and painting (fill) | 8.9 | Writing dialogue, encounters and text; Checking the game's text. Shown as running from 07:04:43 to the very end (as in cannery-row-17) |
| Choosing the art (assets) | 25.0 | Finding art (in parallel from 07:04:43) |
| Playtesting (verify) | about 10 | Checking the game (07:04:54); Playing the game (07:05:04) |
| Fixing what the playtest found (repair) | 11.9 | Fixing 2 problems (round 1); Playtested |
| Packaging (publish) | 25.1 | Final look (`needs_shots` for 26 s; no screenshots through the API, so the visual check was skipped) |

Spend by time: $0.12 after the brief, $0.50 after the skeleton, $0.79 by the end of fill.

`Job.changes`: empty. The build shipped with one verify warning, `balance.boss_window` ("After auto-balance (hp x1.46, damage x1.05) the fight with harvest_moon_stag is won in 45s at 15% of the player's health; the target is 40-120s and 30-70%."), and with the boss renamed by the protected-names pass (pumpkin-watch-05); neither was told to the creator.

What of the prompt did not arrive: the waves as the body of the game and the level-ups (pumpkin-watch-01); the Stag in the last wave (pumpkin-watch-02); anything to defend (pumpkin-watch-03); the scarecrow, the pumpkins and the crows on screen (pumpkin-watch-04); the Stag's name (pumpkin-watch-05).

## What was asked against what was made

| Asked | Made | Verdict |
|---|---|---|
| Survivor arena | One `top_arena` region: a yard at the south edge (Old Tobin, the pumpkins, chests, a campfire) and a 3-wide door into the arena room, 9 timed waves of 35 s | has it in the spec; in play one wave (pumpkin-watch-01) |
| I am a scarecrow come alive | Hollis, "straw scarecrow, burlap sack head with stitched grin, patched brown coat" | drawn as a human farm girl (pumpkin-watch-04) |
| Defend a pumpkin field | Three "Lantern Pumpkin" objects of type `pylon` in the yard beside the start; no defend objective; nothing attacks them | lacks it (pumpkin-watch-03); drawn as stone obelisks, no pumpkin anywhere (pumpkin-watch-04) |
| Through one long night | Region lighting `dark`, fireflies, "spooky" UI and eerie sound kit; a rule switches to `night` after wave 5 | has it in the spec (to judge in part 2) |
| Crows, beetles and field rats | Field Rat, Night Crow, Bore Beetle, Plough Beetle, plus Gourd Mite and Crow Nest | has them; the crow is a gargoyle, the nest a beehive (pumpkin-watch-04); crows first appear in wave 5 |
| Bigger and bigger waves | 3, 4, 4, 5, 5, 6, 6, 7, 7 enemies (47 in all) | weaker (pumpkin-watch-10) |
| Attacks fire by themselves | Straw Darts (`auto_shot`), Sickle Whirl (`orbit`), Ember Husk (`aura`) | has it; the two extra weapons lie in chests at the start (pumpkin-watch-07) |
| Pick one of three upgrades at each level-up | `progression.xp: true`, a draft of 13 distinct upgrades, all with implemented stats (more darts, pierce, attack speed, damage, area, lifesteal, regen, armour, health, speed, crit, pickup range, XP gain) | has it, but the shipped game ends before the first level-up (pumpkin-watch-01); Moon Seeds do nothing (pumpkin-watch-08) |
| The Harvest Moon Stag in the last wave | A two-phase stag boss, a fine generated sprite, named "Thiadoth Vetreir Stag" | the stag is a stag; the name is gibberish (pumpkin-watch-05); it is in the arena from the start, not the last wave (pumpkin-watch-02) |
| Quick (five to eight minutes) | `meta.minutes: 7`; the bot wins in 0:47 to 1:50 | lacks it (pumpkin-watch-01) |
| Standard difficulty | No death in nine bot runs; the build's own check says the boss is too easy | weaker (pumpkin-watch-09) |
| Spooky | Spooky UI theme, eerie sfx, dark lighting, a title card with a moon and glowing pumpkins | has it in the spec |

## Playthrough

### In Node with the bots

Source: `study-runs/a/pumpkin-watch/botplay.md` (play-page seed 1019838583, bundle balance `harvest_moon_stag.hp x1.46, damage x1.05`), plus an event replay of the mid run and a replay with Old Tobin's `advance_quest` removed.

| Seed | Low | Mid | High |
|---|---|---|---|
| 1019838583 (play page) | won 0:48, 0 deaths, 83 damage; Stag 45.4 s, 83% lost | won 0:47, 0 deaths, 30 damage; Stag 44.8 s, 30% lost | won 0:49, 0 deaths; Stag 47.1 s, 34% lost |
| 1 | won 1:15; Stag 90% lost | won 1:12; Stag 15% lost | won 1:50; Stag 45% lost |
| 2 | won 0:52; Stag 30% lost | won 0:55; Stag 34% lost | won 0:55; Stag 0% lost |

The mid run on the play page, beat by beat:

| Sim time | What happened |
|---|---|
| 0.6 s | Talk to Old Tobin. In one tick: stage 1 passes (toast "Guard the Lantern Pumpkins. Waves are coming."), his first node's `advance_quest` passes stage 2 "Survive 5 waves" (banner "The night deepens. Crow Nests rise."), the tracker reads "Survive 1 wave in Pumpkin Field." |
| 2.4 s | Into the arena: the Stag's intro and banner "Thiadoth Vetreir Stag, Lord of the Last Furrow". The boss is already standing in the arena (37.5,21.5). |
| 3.9 s | Wave 1 of 9 starts (3 enemies); hint "The Straw Darts fires at the nearest enemy on its own." |
| 11.7 s | Wave 1 cleared: stage 3 passes, banner "The Thiadoth Vetreir Stag arrives. Dodge its charges." (it arrived 9 s earlier). |
| 15.2 s | Wave 2 starts while the Stag fights. |
| 26.8 s | Stag enraged (phase 2). |
| 47.1 s | Stag defeated, quest done, win. Hollis is level 1 (18 of 20 XP), holds 1 Moon Seed, only the Straw Darts. |

No level-up, no draft, no Sickle Whirl, Crow Charm or Ember Husk from the waves, no darkening at wave 5.

**As written** (Old Tobin's `advance_quest` removed), play-page seed: low won in 2:17 (83 kills, 0 deaths), mid 2:25 (81 kills, 0 deaths), high 2:29. Mid run: the Stag still appears at 2.3 s and dies at 47 s during wave 2; level-ups at 52 s (Light Feet), 79 s (Wide Harvest) and 108 s (Extra Dart); stage 2 ends after wave 6 at 130 s, stage 3 after wave 7 at 145 s, and stage 4 "Defeat the Stag" passes at once (it is long dead): the win comes at wave 7 of 9, 2:25 against the five to eight minutes asked.

### In the real player

**A full playthrough was achieved on the second continuous run** (`live2/`, improved script: keeps an auto weapon's reach, steps out of a warned attack after a 0.35 s reaction, counts real deaths): won from a fresh start by play alone at 132.6 sim s, no injected jump, 1 death, the Stag beaten in its second life during wave 4 of 9. The first continuous run ("Run 1" below) never finished: most of that was the script, which walked into the Stag's reach and never dodged (fixed since); the game's part was #125 (pumpkin-watch-11): every fall put the Stag back to full health, so each of its 11 deaths to the Stag threw the fight away. In run 2 that cost one 43.5 s life, and the second life had to start the Stag from full health again.

Run 1 and the stitched tour: two runs on the live play page in headless Chromium, 2D renderer, 1280x720 (`scripts/study/play-live.mjs`; about 3 fps, so all times are sim time). `live/` is the continuous run from a fresh start following the guide by keyboard, stopped by its 20 minute wall budget; `live-states/` is the stitched tour from botplay's two saved states. 0 console or page errors, 0 failed requests; one HUD finding in both: the tracker's title "GUARD THE PUMPKIN FIELD TILL DAWN" is cut to "GUARD THE PUMPKIN FIELD TILL D..." on every frame (pumpkin-watch-14).

**Run 1 did not reach the ending.** The continuous run played 317 s, reached wave 8 of 9 and level 5, fell 12 times and never finished: since 36.5 s the only stage is "Defeat the Thiadoth Vetreir Stag", and the Stag heals to full every time the player falls (pumpkin-watch-11), so it has to be beaten in one life; it never was. 11 of the 12 falls were to the Stag at 0.2 to 2.1 tiles, the last to a Field Rat. What kills the scripted player is mostly the script: it walks into melee range of whatever it fights (it closes to 1.4 tiles whatever its weapon is, though the Straw Darts fire on their own at range 3), never uses the dodge, and steps back only one step from a telegraph, so it stands under the Stag's charge, slam and bone ring (`028`, `041`, `050`: Hollis is under the Stag's body). Darkness is not the cause: the arena is a dusky green field with pools of lamplight and fireflies where every foe and telegraph is visible (the night barely comes across, `017`, `045`, `052`). A person who keeps their distance would do much better (the Node bots, which dodge, beat the Stag in 44 to 53 s losing 15 to 90% of their health); but a learning person is also likely to fall once in a fight that starts in the first 20 seconds among the waves, and every fall throws the whole fight away. One more continuous run with a longer budget was not made: with the same script it would only add falls.

Continuous run (`study-runs/a/pumpkin-watch/live/`), in play order:

| Sim s | Shot | What the screen showed |
|---|---|---|
| 0.9 | `002-title.png` | Title card: a red-haired girl in a straw hat with a pitchfork, glowing pumpkins, scarecrows coming over the field, the stag against the moon; "YOUR GOAL Defeat the Thiadoth Vetreir Stag in Pumpkin Field and keep the Lantern Pumpkins safe until dawn." |
| 1.9 to 3.4 | `003` to `005-intro_3.png` | "The Thiadoth Vetreir Stag is coming to claim the harvest...", "First, talk to Old Tobin at the Old Barn...", "If the Lantern Pumpkins go out, the field goes dark." |
| 4.6 to 6.5 | `006-briefing.png` to `008-quest_started.png` | The yard: apple trees all round, the red barn, two stone pillars, three chests in a row by the barn door, three crystal obelisks (the "Lantern Pumpkins"), a campfire, lamp posts, a pie. Hollis (the farm girl) and Old Tobin (an old farmer in the same straw hat) look like grandchild and grandfather. Banner "PUMPKIN FIELD: GUARD THE LANTERN PUMPKINS FROM CROWS, BEETLES AND RATS." over "PUMPKIN FIELD" (pumpkin-watch-15). Tracker title cut off. |
| 8.5 to 12.3 | `009` to `014-dialogue.png` | Talking to Tobin: the tracker goes "Survive 5 waves in Pumpkin Field (0 of 5)" then, within the same second, "Survive 1 wave in Pumpkin Field." while Tobin says "Guard the 3 Lantern Pumpkins ... until dawn" (pumpkin-watch-01 confirmed). |
| 19.0 | `015-boss_harvest_moon_stag.png` | Through the arena door: before any wave, "THIADOTH VETREIR STAG, Lord of the Last Furrow" and his line; the boss bar along the bottom; "WAVE 0 / 9 next in 2s". ![Stag at the start](img/pumpkin-watch-02-stag-at-start.webp) (pumpkin-watch-02 confirmed) |
| 20.3 to 21.3 | `016-what_now.png`, `017-wave_1_of_9.png` | "What now?" says only "Survive 1 wave in Pumpkin Field."; controls list Move, Interact, Pause (no attack key: the darts fire by themselves). Wave 1: a pack of Field Rats (Plague Rat sprites, a swarm) comes over the cabbage rows; the HUD says "WAVE 1 / 9, 3 left". |
| 36.5 to 38.2 | `018-quest_advanced.png`, `019-periodic.png` | "Wave 1 cleared"; NEW OBJECTIVE "Defeat the Thiadoth Vetreir Stag in Pumpkin Field."; the Stag (a fine pale stag with a moon crown, drawn very large) at the top of the screen. |
| 40.1 to 41.0 | `020-wave_2_of_9.png`, `021-levelup.png` | Wave 2 starts while the Stag fights; a Gourd Mite (frosted cherry bomb). LEVEL 2: three cards, Stuffed Tight / Lucky Button / Seed Sense, each with an icon, a plain line and stack pips ![level-up](img/pumpkin-watch-06-levelup.webp). The draft reads well. |
| 51.3 | `022-boss_phase.png` | "THE THIADOTH VETREIR STAG IS ENRAGED. DASH THROUGH THE GAPS." and the phase 2 line; boss bar at about half. |
| 60.5 | `023-pause_menu.png` | Hollis at 6 of 100 health, the boss bar at about a quarter; then the first fall (respawned without the fall card). |
| 62.2 to 68.8 | `024-respawn.png`, `025-periodic.png` | Back in the yard by the campfire; walking back through the open arena door, the boss bar is full again and the Stag's intro plays again (pumpkin-watch-11) ![Stag back to full](img/pumpkin-watch-04-stag-heals-after-fall.webp). |
| 82 to 103 | `026` to `029-death.png` | Second fall; wave 3 of 9; at the chests the prompt reads "Use pumpkin field chest o5" (`027`, pumpkin-watch-13 ![chest o5](img/pumpkin-watch-05-chest-o5.webp)); the Stag's bone ring around Hollis, who is standing inside the Stag's flashing white body (`028`); third fall with the card "YOU FELL — The Lantern Pumpkins went dark and the night closed in before dawn..." ![fall card](img/pumpkin-watch-03-fall-card.webp) (pumpkin-watch-03 confirmed: the pumpkins are untouched). |
| 118 to 300 | `030` to `051` | The same cycle nine more times: level 3 (Quick Hands / Moon Wisdom / Light Feet), wave 4, fall, walk back past the barn, the Stag at full health, a charge telegraph as a long orange band (`039`), slam rings, bones everywhere (the Stag's projectiles), level 4 (`040`), waves 5 to 8, a Night Crow drawn as a purple gargoyle (`050`). The Moon Seed counter climbs from 0 to 30 and nothing spends it (pumpkin-watch-08). No pumpkin is ever attacked, no toast about wave rewards or darkness appears: only wave 1 is ever "cleared" (pumpkin-watch-12). |
| 313.8 | `053-levelup.png` | Level 5 (Patchwork / Lucky Button / Thick Burlap); the budget ends at 317 s with wave 8 of 9 running and the Stag at full health. |

Stitched run (`study-runs/a/pumpkin-watch/live-states/`, 65 s, 3 falls, 2 jumps): the start state repeats the opening and the Stag's arrival before wave 1 (`016`, `017`); level 2 offers Light Feet / Ember Heart / Sharp Straw (`021`); a fall at 49.8 s by the Stag at 1.0 tile. The `boss-harvest_moon_stag.json` state (`026`: "Survive 1 wave", "WAVE 0 / 9") plays the same fight: level 2 (Seed Sense / Extra Dart / Thick Burlap), two more falls to the Stag at 25.4 s and 48.7 s (`029`, `031`), the boss back to full after each.

**Run 2 (continuous, full playthrough)** (`study-runs/a/pumpkin-watch/live2/`, 35 screenshots, 0 console errors, 0 failed requests; the one HUD finding again: the tracker title cut, pumpkin-watch-14), in play order:

| Sim s | Shot | What the screen showed |
|---|---|---|
| 1.8 to 8 | `001` to `008` | Title card, the three intro lines (the Stag's name in the first), the goal card, the yard, "PUMPKIN FIELD: GUARD THE LANTERN PUMPKINS..." over "PUMPKIN FIELD". |
| 10.6 to 14.6 | `009` to `014` | Old Tobin: the tracker goes "Survive 5 waves (0 of 5)" then at once "Survive 1 wave in Pumpkin Field." (pumpkin-watch-01, #35). |
| 17.4 to 20.5 | `015` to `017` | Into the arena: the Stag's intro and boss bar before any wave ("WAVE 0 / 9 next in 2s"), then "INCOMING WAVE 1 OF 9" at 18.9 s; "What now?" says "Survive 1 wave". |
| 26.6 | `018-boss_touch_harvest_moon_stag.png` | Boss touch: walking into the Stag's body hurt, health 100 to 70 in 2 hits (8.6 s after its intro), inside its ring of bones ![boss touch](img/pumpkin-watch-09-run2-boss-touch.webp). |
| 38 to 44.9 | `019` to `021` | The Stag in the cabbage rows, a fire-dart volley; phase 2 at 43.0 s ("ENRAGED. DASH THROUGH THE GAPS."); wave 1 cleared at 44.8 s and the only goal left is "Defeat the Thiadoth Vetreir Stag", with a charge telegraph (a long orange band) across the field. |
| 48.4 | `022-wave_2_of_9.png` | Wave 2 starts while the Stag fights; boss bar at about 40%; Hollis at 2 hearts. |
| 60.1 to 62.8 | `023`, `024` | The one death, to the Stag's attacks (the last warned attack was a ring of bones 1.2 s earlier; the Stag 8.7 tiles away at the moment of death): "YOU FELL — The Lantern Pumpkins went dark and the night closed in before dawn..." (pumpkin-watch-03). Respawn in the yard at full health. |
| 65.9 to 68.8 | `025`, `026` | Back in the arena the Stag's intro plays again and its bar is full (pumpkin-watch-11, #125). LEVEL 2: Quick Hands / Stuffed Tight / Seed Sense (Quick Hands taken). |
| 80 to 99 | `027` to `029` | Wave 2 cleared at 80.0 s, wave 3 at 83.9 s; LEVEL 3: Extra Dart / Thick Burlap / Hard Knocks (Hard Knocks taken); the Stag at about 70% (`029`). |
| 108.2 to 122 | `030`, `031` | Phase 2 again at 108.2 s; wave 3 cleared at 118.3 s with the toast "You got Sickle Whirl. Sickles now circle you." (the first wave reward ever seen: it comes when the wave is cleared before the next one starts, pumpkin-watch-12); wave 4 at 121.6 s. |
| 129.1 | `032-periodic.png` | Hollis at 6 of 100 health, the Stag's bar nearly empty, fire darts hitting for 14 and 28 ![Stag nearly down](img/pumpkin-watch-07-run2-stag-low.webp). |
| 131.4 to 132.6 | `033` to `035` | The Stag dies (its line "The Stag fades into moonlight. The night is over..." is replaced at once by the card); VICTORY "STRAW SENTINEL — Dawn breaks. The pumpkins are safe." (1:44, 45 defeated, 1 fall, 2899 damage dealt, 200 taken, 9 items) ![victory](img/pumpkin-watch-08-run2-victory.webp). The card uses the quest's own win line, not the spec's win text. |

**The Stag numbers (for stream G)**, with a player who keeps its distance and steps out of a warned attack after 0.35 s:
- Lives used on the Stag: **2** (1 death). Run 1, with a player who stood in its reach: 12 lives, 11 deaths to the Stag, never beaten in 317 s.
- Life 1: from the intro at 17.4 s to the death at 60.1 s, **42.7 s**; the Stag entered phase 2 (50%) at 43.0 s and stood at about 40% at 48.4 s (`022`), so it died with the Stag a little under half health; the player had also taken 2 hits (30) from touching its body at 26 s.
- Life 2: from the second intro at 65.9 s (the Stag back to full) to its death at 131.4 s, **65.5 s**; phase 2 at 108.2 s; the player finished at **6 of 100** health.
- Total time fighting the Stag: about 108 s of a 133 s game; it is never out of the fight from 17.4 s.
- The win: after #35's skip (pumpkin-watch-01) the waves needed were 1, so the Stag stage began at 44.8 s; the game ended when the Stag died, **during wave 4 of 9**, at level 3 (**2 level-ups**). Waves 5 to 9, the Crow Charm, the Ember Husk and the darkening were never reached.
- Measured against the build's window (30 to 70% of the player's health, 40 to 120 s): one full life lost plus 94% of the second, over two lives of 43 and 66 s. For a reacting person this is a hard fight, not the "too easy" one the build reported (pumpkin-watch-09, #52).

Run 1 boss fight lengths: first encounter from the intro at 19.0 s to the first fall at 60.5 s (41.5 s; the Stag reached phase 2 at 51.3 s and about a quarter of its health); every later life 16 to 29 s (mean about 21 s) before the next fall; never won in 382 sim s over both runs.

## Issues

Severity: **blocker** (cannot finish, or the game is not what was asked for at all), **major** (a person would likely stop, or a main promise is broken), **minor** (noticed, worked around), **polish**.
Area: sim, worldgen, verify, pipeline, runtime, assets, web, server.

### pumpkin-watch-01: Old Tobin's greeting skips "Survive 5 waves": the game is one wave and a boss, won in 47 seconds, before the first level-up
- **GitHub:** [#35](https://github.com/tomavia-game/gen_engine/issues/35)
- **Severity / area:** blocker / pipeline (with verify); same cause as drowned-archive-01
- **Evidence:** quest `guard_the_field` stages: talk old_tobin, survive 5, survive 1 (text "Survive 9 waves"), defeat harvest_moon_stag; reward `win`. Old Tobin's `first` node carries `{ do: "advance_quest", ref: "guard_the_field" }`. Event replay (mid, play-page seed): at 0.6 s stage 1 and stage 2 pass in the same tick; wave 1 cleared at 11.7 s passes stage 3; the Stag dies at 47.1 s and the game is won. Player at the end: level 1, 18 of 20 XP, Straw Darts only. botplay: 9 of 9 won in 0:47 to 1:50, no death. A survivor arena whose waves and level-up draft are the whole point ends before either is seen.
- **Reproduce:** game `k292gzkv8j4x2zzn`, seed 1019838583, `states/start.json`; talk to Old Tobin (33.5,63.5) and read the tracker.
- **Expected:** talking to Tobin passes stage 1 only; the waves run their course before the boss stage.
- **First guess at the cause:** as drowned-archive-01: the model put `advance_quest` on the first node of the conversation its own talk stage names; the talk objective and the action each complete a stage (`packages/sim/src/logic/quests.ts` `updateQuests`, `completeStage`; `advance_quest` in `packages/sim/src/logic/index.ts`); compile keeps the action (confirmed in code and trace).
- **Why the build did not catch it:** the solver and the bot treat the skip as a legal path; no verify code flags a survive stage completed by an action rather than by waves, or a game won before any level-up in a game with a draft; nothing compares the bot's 47 s with `meta.minutes: 7`.
- **Real player (part 2):** confirmed: talking to Old Tobin moves the tracker from "Survive 5 waves (0 of 5)" to "Survive 1 wave" within the second (`live/009`, `010`), and after wave 1 the only goal left is the Stag (`018`). In the real player the game did not end in a minute only because the scripted player could not beat the Stag.
- **Real player (run 2):** confirmed by the full playthrough: only wave 1 was needed before the Stag stage (44.8 s); the game ended at wave 4 of 9 when the Stag died.

### pumpkin-watch-02: The Stag is in the arena from the start, not in the last wave; it is fought during wave 1 and 2, and even as written the game ends at wave 7 of 9
- **GitHub:** [#68](https://github.com/tomavia-game/gen_engine/issues/68)
- **Severity / area:** major / worldgen (with pipeline)
- **Evidence:** world: `boss harvest_moon_stag` spawned at 37.5,21.5 in room `arena_3`, the same room as all 47 dormant wave enemies (`w1_e1` ... `w9_*`). Boss intro at 2.4 s, before wave 1 starts (3.9 s). Every bot run fights it during the first waves (boss fight 43 to 53 s of a 47 to 110 s game). As written (pumpkin-watch-01 removed): the Stag dies at 47 s during wave 2, the waves go on, stage 3 ends with wave 7 and stage 4 "Defeat the Stag at the Moon Stone Circle" passes the tick it begins, so the win comes at wave 7 of 9 with waves 8 and 9 never played. The stage 3 banner "The Thiadoth Vetreir Stag arrives. Dodge its charges." plays after it has been fighting for 9 s (or 98 s after it died, as written). The brief's own checklist line "The Stag arrives after the last wave as the final boss" passes as `has_boss`. The Moon Stone Circle, where the stage says to fight it, is a grain silo in the yard, not the arena (pumpkin-watch-04).
- **Reproduce:** `states/start.json`, walk north through the arena door (37.5,56.5).
- **Expected:** the boss appears when its stage begins, after the last wave (the prompt and the brief both say so), at the place the stage names.
- **First guess at the cause:** `packages/worldgen/src/top/arena.ts` puts every fight beat (`waves`, `boss`) into the one arena room, and the boss spawns as a live boss in that room; there is no "dormant until stage N" for a regional boss the way wave enemies are dormant until their wave. The model's beats list `waves` then `boss` in order, which the arena layout does not turn into a sequence.
- **Why the build did not catch it:** the bot wins; no check compares when a boss is met with the stage that names it, or flags a defeat stage that is already complete when it begins.
- **Real player (part 2):** confirmed and worse than the bots showed: the Stag's intro plays at 19.0 s, before wave 1 (`live/015`), and from then on the fight runs through every wave. With pumpkin-watch-11 (the Stag back to full health after each fall) and pumpkin-watch-12 (waves never count as cleared while it lives), the continuous run spent 317 s and 12 falls on one boss with waves 2 to 8 piling up around it.
- **Real player (run 2):** confirmed: the Stag's intro at 17.4 s, before wave 1 at 18.9 s; it was fought through waves 1 to 4 for about 108 of the game's 133 s.

### pumpkin-watch-03: There is nothing to defend: the Lantern Pumpkins are pylons nothing attacks, the game cannot be lost, and a toast says a beetle smashed a pumpkin whatever happens
- **GitHub:** [#50](https://github.com/tomavia-game/gen_engine/issues/50), [#69](https://github.com/tomavia-game/gen_engine/issues/69)
- **Severity / area:** major / pipeline (with sim)
- **Evidence:** objects `lantern_pumpkin_west/east/north`, type `pylon` ("A destructible object tied to a boss shield phase or a defend objective"), placed in the yard at y 64.5 beside the start, outside the arena where the waves are; no quest stage is `defend`; the Stag has no `shield_phase`. `lose: { death: "respawn" }`, no time limit: a death respawns at the Harvest Fire and nothing else can end the game, yet the lose text reads "The Lantern Pumpkins went dark and the night closed in before dawn." Rule `pumpkin_lost_darkness` on `wave_cleared` n 5: toast "The Plough Beetle smashed a Lantern Pumpkin. The field is darker. Guard the rest." and `set_lighting night`, scripted, with no pumpkin touched; and `night` ("dark blue ambience") is lighter than the region's starting `dark` ("near black"), so "darker" is likely brighter (guess, part 2). Text everywhere promises the defence: goal "keep the Lantern Pumpkins safe until dawn", sign "Guard the 3 Lantern Pumpkins", Tobin "If a Lantern Pumpkin falls, the field goes dark", the brief's twist "guard them, because when they fall the night closes in".
- **Reproduce:** `states/start.json`; stand by the pumpkins through a wave; die once.
- **Expected:** the pumpkins can be attacked and lost (a `defend` stage, or enemies that go for them), with a real consequence, as the prompt ("defend a pumpkin field") and the brief say; or text that does not promise it.
- **First guess at the cause:** the model wrote the pumpkins as objects and the darkening as a scripted rule, but no objective uses them; the arena layout places objects as calm beats in the yard (`packages/worldgen/src/top/arena.ts`), away from the fight; `defend` in a waves game exists in the vocabulary but nothing in compile turns "guard the X" in the brief into one. Verify's `quest.defend_unthreatened` looks at defend stages only.
- **Why the build did not catch it:** the brief's checklist has no line for the defence (its twist is prose); `plainTextIssues` does not compare a lose text with the lose rule; no check for rules whose toast describes an event the rule does not cause.
- **Real player (part 2):** confirmed: no enemy went near the obelisks in 317 s; every fall card (`live/029`, `032`, `039`, `051`) shows the lose text "The Lantern Pumpkins went dark and the night closed in before dawn", although the pumpkins are untouched and the player simply respawns in the yard. The scripted toast at wave 5 never showed, because wave 5 was never cleared (pumpkin-watch-12).
- **Real player (run 2):** confirmed: the one fall card again shows "The Lantern Pumpkins went dark..."; the win card says "Dawn breaks. The pumpkins are safe." though nothing ever threatened them.

### pumpkin-watch-04: The scarecrow is a farm girl, the pumpkins are stone obelisks, the crows are gargoyles: the field has no pumpkin and no scarecrow in it
- **GitHub:** [#55](https://github.com/tomavia-game/gen_engine/issues/55), [#58](https://github.com/tomavia-game/gen_engine/issues/58), [#60](https://github.com/tomavia-game/gen_engine/issues/60), [#61](https://github.com/tomavia-game/gen_engine/issues/61), [#63](https://github.com/tomavia-game/gen_engine/issues/63)
- **Severity / area:** major / pipeline (asset choice; assets for the missing scarecrow and crow)
- **Evidence:** ![art](img/pumpkin-watch-01-art.webp) Hollis ("straw scarecrow, burlap sack head with stitched grin, patched brown coat, tattered straw hat, glowing orange eyes") = `chr_farm_girl`, a red-haired girl in overalls with a pitchfork (text score 6.6, so not flagged); Old Tobin ("ghostly lantern on a crooked wooden pole, faded green farmer's cap") = `npc_farmer`, an old man in a straw hat with a pitchfork: player and mentor look like grandchild and grandfather. Lantern Pumpkins = `obj_pylon_wood`, a stone obelisk with a blue crystal; landmark Lantern Pumpkins = `prop_farm_barn_lantern`; the farm props are cabbage rows, carrots and apple trees: no pumpkin is drawn anywhere, although the library holds `prop_farm_pumpkin_vine`, `prop_haunted_big_pumpkin`, `prop_autumn_woods_pumpkin_lantern` and `prop_farm_scarecrow`. Night Crow = `enm_gargoyle` (purple stone gargoyle; flagged poor, 1.3), Crow Nest = `enm_beehive_nest` (a beehive with bees), Gourd Mite = `enm_cherry_bomb` (a frosted cherry bomb), Bore Beetle and Plough Beetle the same `enm_acorn_beetle` (hue -10 for the brute). Moon Stone Circle ("ring of tall grey standing stones") = `prop_farm_grain_silo`. Straw Darts = `wpn_crossbow` firing `prj_fire_arrow`; Sickle Whirl = `wpn_bone_wand`, item icon an iron sword; Ember Husk item = a sack of gold corn; the Stag's shot = a bone. The generated Stag (pale stag, glowing antlers) is exactly right. Title card ![title](img/pumpkin-watch-00-titlecard.webp): a human farm girl with a pitchfork defends glowing pumpkins against a horde of scarecrows, under a moon with the stag: the picture inverts the premise (the scarecrows are the enemy).
- **Reproduce:** `assets.json` slots `player`, `npc:old_tobin`, `object:lantern_pumpkin_*`, `enemy:*`, `landmark:*`, `weapon:*`, `proj:*`.
- **Expected:** a scarecrow hero (generated: the second image went to the Stag, the player should outrank it or the budget allow both), pumpkins that look like pumpkins, a crow that is a crow.
- **First guess at the cause:** the library has no scarecrow character and no crow enemy; `rankPool` (`packages/pipeline/src/assets/offline.ts`) rates the farm girl on "straw hat, patched" and does not see that "scarecrow" is the noun; object slots rank only assets of the object's role (`prefer: [o.type]` in `packages/pipeline/src/assets/slots.ts`), so a `pylon` can only be a pylon picture and never a pumpkin prop; the farm biome's prop set has no pumpkin; the title card is drawn around the chosen player sprite (as in drowned-archive-07 and cannery-row), so the human hero turns the scarecrows into enemies.
- **Why the build did not catch it:** the player's text score is above the poor line; inspect's four poor flags are not a build check; the visual check was skipped.
- **Real player (part 2):** confirmed on screen, with one correction: the scarecrow is the farm girl and Old Tobin the same-hatted farmer (`live/008`, `011`); the Lantern Pumpkins are crystal obelisks (`006`); Night Crow = purple gargoyle (`050`); Gourd Mite = frosted cherry bomb (`020`); the Stag's shots are bones (`028`, `036`). Correction: the arena's planter pockets and the field do show small pumpkin props (with sunflowers and an apple tree, `015`, `026`), so the field is not without pumpkins; the things to defend are. The Stag is drawn very large (scale 2) and its white hit flash hides the player standing under it (`028`, `041`, `050`; see pumpkin-watch-16).

### pumpkin-watch-05: "Harvest Moon Stag" became "Thiadoth Vetreir Stag" in the title-screen goal, the intro, every banner and the tracker
- **GitHub:** [#48](https://github.com/tomavia-game/gen_engine/issues/48), [#107](https://github.com/tomavia-game/gen_engine/issues/107)
- **Severity / area:** minor / pipeline
- **Evidence:** boss `harvest_moon_stag`, name "Thiadoth Vetreir Stag"; goal "Defeat the Thiadoth Vetreir Stag in Pumpkin Field..."; intro "The Thiadoth Vetreir Stag is coming to claim the harvest."; stage 4, sign, banners, enrage banner, win text. `Job.changes` empty. "Harvest Moon" is on the protected list in `packages/design/src/names.ts` (a farming game's title), and it is also the ordinary English name of the full moon of the harvest season, which is what the prompt meant.
- **Reproduce:** `inspect.md`, "Player-facing text".
- **Expected:** a name the creator recognises and a player can read aloud ("the Moon Stag", "the Harvest-Night Stag"), and a line in the changes when the creator's own name for something was replaced.
- **First guess at the cause:** `renameProtected` (`packages/pipeline/src/protected.ts`) replaces each word of a protected name with invented syllables (`inventName`), whatever the setting; a protected title that is also a common phrase gets the same treatment as a character name. Intake had already avoided it ("a huge stag"), but the brief or skeleton model used the prompt's name.
- **Why the build did not catch it:** the rename is logged as a fixed info issue (`names.protected`) and is not a creator change; `plainTextIssues` does not judge invented words.

### pumpkin-watch-06: Wave counts disagree: "Survive nine waves" in the tagline, the sign and stage 3; "Survive 1 wave" in the tracker; the game ends after wave 1 (shipped) or wave 7 (as written)
- **GitHub:** [#108](https://github.com/tomavia-game/gen_engine/issues/108)
- **Severity / area:** minor / pipeline
- **Evidence:** region `waves: { count: 9, seconds: 35 }`; stage 2 `survive n 5` ("Survive 5 waves in the Pumpkin Field"), stage 3 `survive n 1` with model text "Survive 9 waves in the Pumpkin Field", engine instruction "Survive 1 wave in Pumpkin Field."; tagline "Survive nine waves"; sign "Survive 9 waves, then face the Stag"; synopsis "through nine waves". The HUD's wave counter will read "of 9" (event `wave n 1 of 9`).
- **Reproduce:** `inspect.md` quest table; play past stage 2 as written.
- **Expected:** stage 2 plus stage 3 add up to the region's nine waves, and every line says nine.
- **First guess at the cause:** the model wrote stage 3 as "survive until wave 9" (n 9); `quest.survive_waves` (`packages/verify/src/waves.ts`, "each survive stage counts the waves cleared during it") reported 14 against 9 and the round 1 repair ("Fixing 2 problems") lowered n to 1 instead of 4 (guess); the text-wave check accepts "9" because 9 is a valid wave count of the region, and the stage line was not rewritten with its n.
- **Why the build did not catch it:** `text.wave_count` checks numbers against the region's count, not against the stage's own n.

### pumpkin-watch-07: The wave rewards are in chests beside the start: Sickle Whirl, Crow Charm and Ember Husk can be had in the first ten seconds
- **GitHub:** [#109](https://github.com/tomavia-game/gen_engine/issues/109)
- **Severity / area:** minor / pipeline (with worldgen)
- **Evidence:** world: chests at 37.5,62.5 (`sickle_whirl`), 39.5,62.5 (`crow_charm`), 43.5,62.5 (`ember_husk`), 2 to 10 tiles from Old Tobin at 33.5,63.5; region beats `treasure sickle_whirl`, `treasure crow_charm`, `treasure ember_husk`. The same three are also given by `wave_cleared` rules at waves 3, 4 and 6 with toasts "You got Sickle Whirl." and so on; item texts "You get it at wave 3", "at wave 4", "at wave 6".
- **Reproduce:** `states/start.json`; open the three chests by the barn.
- **Expected:** one source per reward, at the wave the text names, so the weapons arrive as the waves grow.
- **First guess at the cause:** the model wrote both treasure beats and wave rules for the same items; the arena layout places treasure beats as calm beats in the yard (`packages/worldgen/src/top/arena.ts`); verify does not flag an item given both by a chest and by a rule.
- **Why the build did not catch it:** two sources are not an error; nothing reads "You get it at wave 3" against the item's sources.
- **Real player (part 2):** the three chests stand in a row by the barn door (`live/006`, `024`); their prompt names them "pumpkin field chest o5" (pumpkin-watch-13). The scripted player did not open them, so it never had the Sickle Whirl, Crow Charm or Ember Husk, and the wave rules that should also hand them out never fired (pumpkin-watch-12).

### pumpkin-watch-08: Moon Seeds do nothing: experience comes only from kills, so "pick up Moon Seeds to grow stronger", the Crow Charm and the Seed Sense upgrade are empty promises
- **GitHub:** [#50](https://github.com/tomavia-game/gen_engine/issues/50)
- **Severity / area:** minor / pipeline (with sim)
- **Evidence:** `progression.currency: moon_seed`, `progression.xp: true`; Moon Seed (currency) "Fills your level bar when you collect it ... Dropped by enemies"; no shop in the game. `grantXp` is called only from `onEnemyKilled` (`packages/sim/src/logic/progression.ts`); picking up a seed adds one to a currency nothing spends (the mid bot ends with 1 seed and 18 XP). Old Tobin: "Pick up Moon Seeds to grow stronger"; Crow Charm ("Pulls Moon Seeds toward you", ability `magnet`), upgrade Seed Sense ("Moon Seeds are drawn to you from farther away") act on that empty pickup.
- **Reproduce:** `states/start.json`; kill, collect seeds, watch the XP bar.
- **Expected:** XP pickups that fill the bar (the genre's usual loop, and what the text says), or text that says kills fill it and no seed items.
- **First guess at the cause:** the sim has no "currency is experience" mode, and the model described the genre's XP gems as a currency; compile does not check a currency that nothing spends.
- **Why the build did not catch it:** no check for a currency without a sink, or for item text claiming an effect the item kind does not have.
- **Real player (part 2):** confirmed: the Moon Seed counter under the level bar climbs from 0 to 30 over the run and nothing uses it; the level bar fills from kills.

### pumpkin-watch-09: The build shipped a boss its own check calls too easy
- **GitHub:** [#52](https://github.com/tomavia-game/gen_engine/issues/52)
- **Severity / area:** minor / verify (with pipeline)
- **Evidence:** verify warning `balance.boss_window`: won in 45 s at 15% health lost after auto-balance (hp x1.46, damage x1.05), target 30 to 70%; hint "Raise harvest_moon_stag's attack power or speed." Shipped as is. botplay: mid loses 15 to 34% in 44 to 52 s, high 0 to 45%, no death in nine runs. The fight runs inside wave 1 and 2 (pumpkin-watch-02), so the balance measured a fight with wave enemies around.
- **Reproduce:** `states/boss-harvest_moon_stag.json` with the bundle balance.
- **Expected:** the balancer reaches its window (raise power or speed tiers when damage multipliers are not enough), or the job's report says the boss is easier than asked.
- **First guess at the cause:** `packages/verify/src/dynamic/balance.ts` steers only `hp` and `damage` multipliers within limits; when the window is not reached it warns and nothing in repair acts on the hint.
- **Why the build did not catch it:** it did, as a warning; warnings do not block or trigger a repair.
- **Real player (part 2):** contradicted for a player who does not dodge: the scripted player fell to the Stag 11 times and never beat it (first fight 41.5 s to a fall at about a quarter of its health; later lives 16 to 29 s). "Too easy" holds only for the bots, which dodge every telegraph and fight it with the waves cleared. The verify window measures one bot fight, not a fight among the waves with the boss resetting after each fall (pumpkin-watch-11).
- **Real player (run 2):** contradicted for a human-like player: with a 0.35 s reaction the Stag took 2 lives (42.7 s, then 65.5 s from full health) and the win came with 6 of 100 health left: far above the 30 to 70% window, not below it. The build measured a bot that dodges every telegraph; a person learning the fight loses a life to it (#52).

### pumpkin-watch-10: The "bigger and bigger waves" are 3 to 7 enemies each, 47 in the whole night
- **GitHub:** [#116](https://github.com/tomavia-game/gen_engine/issues/116)
- **Severity / area:** polish / worldgen
- **Evidence:** dormant wave spawns by wave: 3, 4, 4, 5, 5, 6, 6, 7, 7. Crows first appear in wave 5; the first Plough Beetle (the brute) in wave 2. As written, the mid bot clears a wave in 12 to 22 s of its 35 (wave 4: 82.8 to 97.5 s).
- **Reproduce:** `buildWorld(spec, 1019838583)`, count enemy spawns by the `w<n>_` prefix of their uid.
- **Expected:** a horde that grows (the genre's promise and the sheet's "outlast waves of enemies"), with the toughest kinds later.
- **First guess at the cause:** the `waves` beat in `packages/worldgen/src/top/beats.ts` sizes wave i as `min(8, 1 + count(2) + floor(i / 2))` and draws kinds by weight from wave 1.
- **Why the build did not catch it:** nothing measures a waves game's density.
- **Real player (part 2):** in play the waves do not stay small: uncleared waves pile up because the next wave starts on its timer (pumpkin-watch-12), so the field holds rats, mites, beetles and crows from several waves at once (`039`, `050`).

### pumpkin-watch-11: Each fall puts the Stag back to full health while the waves run on, so a boss that is live from the start has to be beaten in one life
- **GitHub:** new (related to #68, pumpkin-watch-02)
- **Severity / area:** major / sim (with worldgen)
- **Evidence:** continuous run: the boss bar at about a quarter at 60.7 s (`live/023`), the fall at 60.5 s, and at 68.8 s the bar full and the Stag's intro played again (`025`) ![Stag back to full](img/pumpkin-watch-04-stag-heals-after-fall.webp); a `boss intro` event follows every one of the 12 respawns in `live/log.jsonl`. The waves keep counting up across falls (wave 2 at the first fall, wave 8 at the twelfth). `lose.death: respawn` in a waves arena with the boss in the same room from 19 s.
- **Reproduce:** `states/boss-harvest_moon_stag.json`; let the Stag hit the player until they fall; walk back.
- **Expected:** in a survivor arena the boss fight starts when its stage begins (pumpkin-watch-02); a fall there either keeps the boss's damage or restarts the night, but does not let the waves run on while the boss alone resets.
- **First guess at the cause:** `resetBoss` in `packages/sim/src/boss/machine.ts` ("Player died mid-fight: put the boss back to sleep at full health"), called from `packages/sim/src/modes.ts` on respawn, is right for a boss room a player walks into; here the boss shares the wave room (`packages/worldgen/src/top/arena.ts`) and the waves (`packages/sim/src/logic/waves.ts`) do not reset with it.
- **Why the build did not catch it:** the bots never fall in this fight; no playtest makes the player fall mid-boss and looks at what resets.
- **Real player (run 2):** confirmed: after the fall at 60.1 s the Stag's intro played again at 65.9 s with a full bar, so the 42.7 s of the first life counted for nothing and the second life needed 65.5 s (#125). It is why the full run took two lives rather than one.

### pumpkin-watch-12: Wave rewards and the darkening never come when the waves overlap: in 317 s only wave 1 was ever "cleared"
- **GitHub:** new
- **Severity / area:** minor / sim (with pipeline)
- **Evidence:** `live/log.jsonl` wave events: wave 1 start and cleared, then waves 2 to 8 start only, each on its 35 s timer; no `wave_cleared` for 2 to 8, so the rules `wave_three_sickles` (n 3), `wave_four_charm` (n 4), `pumpkin_lost_darkness` (n 5) and `wave_six_embers` (n 6) never fired; no toast but Tobin's in either run. In `updateWaves` a wave is cleared only when every enemy it spawned is dead, and the next wave starts on its timer whether or not the last one was cleared; the `cleared` signal carries the latest wave's number, so a rule waiting for "wave 3 cleared" is skipped for good once wave 3 runs into wave 4.
- **Reproduce:** `states/start.json`; leave a few enemies of wave 2 or 3 alive past the next wave's timer.
- **Expected:** a reward promised "at wave 3" arrives when wave 3 is reached or survived, whether or not its last rat is dead (or rules on `wave_cleared` match "n or more").
- **First guess at the cause:** `packages/sim/src/logic/waves.ts` `updateWaves` (clear only on an empty `spawned` list, the wave number of the merged wave) and the exact match of `wave_cleared` rules in `packages/sim/src/logic/index.ts` (`nMatch`: `!rule.n || rule.n === n`); `startWave` appends the new wave's enemies to the same `spawned` list (confirmed in code). The model keyed rewards to "wave N cleared", which the bots always reach because they clear every wave.
- **Why the build did not catch it:** the bots clear each wave before its timer; no check that a rule on a numbered wave can be skipped.
- **Real player (run 2):** refined: when the player clears each wave before the next starts, the rewards do come: waves 2 and 3 were cleared and "You got Sickle Whirl" played at 118.3 s. The defect is only for overlapping waves, as in run 1 (#137).

### pumpkin-watch-13: The chest prompt shows an internal id: "Use pumpkin field chest o5"
- **GitHub:** new
- **Severity / area:** minor / runtime (with worldgen)
- **Evidence:** `live/027-wave_3_of_9.png` and `049-periodic.png`: standing by the barn chests, the prompt at the bottom reads "E Use pumpkin field chest o5" ![chest o5](img/pumpkin-watch-05-chest-o5.webp). The chests come from the `treasure` beats (`pumpkin_field_chest_o4`, `_o5`, `_o9`, no spec object, no name). The model's own objects get their names ("Rest at Harvest Fire", `037`).
- **Reproduce:** `states/start.json`; walk to the three chests by the barn door.
- **Expected:** "Open the chest" (or the item's name: "Open the chest: Crow Charm").
- **First guess at the cause:** the interact prompt falls back to a humanised object ref when the object has no name (runtime HUD, `packages/runtime/src/ui/`), and worldgen's beat chests carry only a generated ref (`packages/worldgen/src/top/beats.ts`); guess.
- **Why the build did not catch it:** the comprehension tester and `plainTextIssues` read the model's text, not the runtime's prompts.

### pumpkin-watch-14: The tracker title is cut: "GUARD THE PUMPKIN FIELD TILL D..."
- **GitHub:** new
- **Severity / area:** polish / runtime
- **Evidence:** the play-live HUD check on every frame of both runs: the span "GUARD THE PUMPKIN FIELD TILL DAWN" (285 px) in a 271 px box at 936,80 is cut with an ellipsis (`live/006` onwards).
- **Reproduce:** any frame after the briefing.
- **Expected:** the quest title wraps or the box grows; a 33-letter title fits.
- **First guess at the cause:** the tracker's title line is a single line with `text-overflow: ellipsis` at a fixed width (runtime HUD styles); the spooky UI theme's letter-spaced capitals make it longer than the parchment theme's.
- **Why the build did not catch it:** no layout check on the quest title length.
- **Real player (run 2):** confirmed again (26 frames).

### pumpkin-watch-15: The region banner repeats the region's name: "PUMPKIN FIELD: GUARD THE LANTERN PUMPKINS..." over "PUMPKIN FIELD"
- **GitHub:** new (the same as drowned-archive-11)
- **Severity / area:** polish / pipeline
- **Evidence:** `live/007-first_play.png`: the region intro "Pumpkin Field: Guard the Lantern Pumpkins from crows, beetles and rats." is shown under the region name.
- **Reproduce:** the first seconds of play.
- **Expected:** the subtitle without the name.
- **First guess at the cause:** see drowned-archive-11.
- **Why the build did not catch it:** see drowned-archive-11.

### pumpkin-watch-16: The Stag's white hit flash hides the player standing under it
- **GitHub:** new
- **Severity / area:** polish / runtime
- **Evidence:** `live/028`, `041`, `050`, `live-states/033`: while the darts hit, the Stag (scale 2, a white animal) is drawn as a solid white silhouette that covers the player, the telegraph rings and the bones around its feet.
- **Reproduce:** fight the Stag at close range.
- **Expected:** the hit flash on a pale, large boss stays a tint, and the player is drawn over (or outlined through) a boss sprite.
- **First guess at the cause:** the 2D renderer's hit flash sets the sprite to full white (`packages/runtime/src/render2d/entities.ts`, guess), which on a white sprite at twice the size reads as a white blob.
- **Why the build did not catch it:** the visual check was skipped (no screenshots through the API).

## What worked well

- The design fits the prompt: a yard and an arena, nine timed waves, three automatic weapons of different kinds (darts, orbiting sickles, a burning aura), a draft of 13 upgrades that are all real stats, a two-phase stag with an enrage. As written, the level-ups come every 30 to 40 s and offer genuine choices.
- The generated Stag sprite is exactly the prompt's stag.
- Old Tobin's lines are clear and directive ("Crows, beetles and rats will come in waves.").
- The title card is a beautiful spooky harvest night (with the hero problem in pumpkin-watch-04).
- Fast and cheap: 89 s and $0.79.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | 3 / 3 / 3 on the play seed (9 of 9 over three seeds); as written 3 / 3 / 3 |
| Bot: simulated minutes to finish (mid) | 0.8 (0:47); as written 2:25 |
| Bot: falls (low / mid / high) | 0 / 0 / 0 (as written too) |
| Real player: sim minutes played, share reached without an injected jump | **full playthrough: yes** (run 2: won at 132.6 s, 2.2 min, from a fresh start, no injected jump; Stag beaten in its second life during wave 4 of 9, 2 level-ups); run 1: 317 s, stopped by the budget at wave 8 with the Stag unbeaten; stitched: 65 s, 2 jumps, not finished |
| Console errors / failed requests / HUD findings | 0 / 0 / 1 (the tracker title cut, pumpkin-watch-14), in every run |
| Real player: falls and the Stag | run 2: 1 fall (to the Stag at 60.1 s); Stag lives 2: 42.7 s (Stag a little under half health at the fall), 65.5 s (won, player at 6/100); boss touch 30 damage. Run 1: 12 falls, 11 to the Stag, lives 16 to 42 s, never won. Stitched: 3 falls, all to the Stag |
| Issues: blocker / major / minor / polish | 1 / 4 / 7 / 4 |
