# Pearls in the Snow (`hotel-heron`, round A)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/4gixj8nngmt8qhwy` (unpublished: opens in the creator's browser only) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/4gixj8nngmt8qhwy/draft/916f52e407/bundle.json` |
| Job / game / seed | `6dgdwnx5jn7si66z` / `4gixj8nngmt8qhwy` / `110167165` |
| Kind | top view, 2D render, regional game (genre `story_adventure`, layouts top_town, top_dungeon, top_overworld), five regions, no open world |
| Made | 2026-12-14, 07:05:36 to 07:07:53 UTC, 137 s from start to done (134 s of build after the sheet, including 5 s of plan review), $1.04 (291,314 in, 24,238 out, 2 images: the title card and the Bell Hound sprite) |
| Models | default |

![title card](img/hotel-heron-00-titlecard.webp)

## The request

**Prompt.** A detective mystery with no fighting at all. I am an inspector snowed in at a seaside hotel where the owner's pearl necklace has vanished. Walk the hotel from above, question six guests, search their rooms for clues, catch people in lies by showing them what I found, and at the end accuse one of them in the dining room. The ending depends on whether I accuse the right guest.

This is the round's edge-of-the-engine prompt: the engine has no mystery genre, no interrogation and no evidence system, and the request says so in plain words ("no fighting at all", "catch people in lies by showing them", "the ending depends on").

**Sheet.** Intake summary: "A snowed-in seaside hotel mystery where you question six guests, search rooms for clues, expose lies, and make a final accusation that decides the ending."

| Question | Intake preselected | Sent |
|---|---|---|
| view | top | top |
| genre | story_adventure ("A story with choices") | story_adventure |
| structure | town_and_dungeons | town_and_dungeons |
| camera (open worlds only) | chase | chase |
| size (open worlds only) | M | M |
| progression | story | story |
| length | standard ("About ten to fifteen minutes with a proper ending") | standard |
| narrative | rich | rich |
| tone | mysterious | mysterious |
| features (open worlds only) | interiors, secrets, bystanders, companions, animals | same |
| notes | (empty) | (empty) |

Not offered: **combat** (the config's `none`) and **difficulty** (the config's `relaxed`). The sheet asks neither for any `story_adventure` (hotel-heron-13). Intake did read "no fighting" from the prompt: the shipped player has no weapon.

No notice: `Job.notice` is absent (hotel-heron-14).

18+: intake found the theme "police" (an inspector) and the creator did not confirm; nothing in the game depends on it (hotel-heron-17).

**Plan review.** Used and approved unchanged (`plan-0.json`, shown at 07:06:27 after 48 s, approved 1 s later). The plan as shown:

- Pitch: "Question six hotel guests, search their rooms, and accuse the pearl thief in the Dining Room." Loop: "Search rooms for clues, then show a clue to the guest it contradicts. Each caught lie unlocks a new room."
- Places: Grand Lobby (learn to show clues), Guest Wing (rooms, the Night Porter, "each caught lie unlocks the next door"), Frozen Garden (gulls, the Bell Hound, "the Wet Ticket and Storm Lantern"), Cold Cellar ("Sneak in the dark with your lantern past steam valves and find the frozen pearls"), Dining Room ("Gather all six guests and accuse one; your proof decides the ending").
- Cast with a secret each: Lady Vane borrowed the pearls for a photo, Captain Holt checked his boat, Dr. Pell hides a gambling debt, Mr. Finch (the culprit) swapped the pearls for glass and froze the real ones in the cellar, Mrs. Oduya protects a friend, Mr. Bram lies about the cellar key to hide his cake.
- Six story parts ending "In the Dining Room you accuse one guest; the truth or a mistake ends the night." The reveal notes add "Accuse the wrong guest and the thief walks free."

A good plan for the prompt. What shipped against it is below: of the six secrets only Finch's survives as a fact the game acts on, and the last line of the plan is not true of the game (hotel-heron-01).

## How generation went

| Stage | Seconds | Notes shown to the creator |
|---|---|---|
| Reading your idea (intake) | 2.5 | |
| Designing the game (brief) | 43 before the review, 0.007 after | "Building the plan you approved" |
| Plan review | 5.5 (waiting for the approval) | |
| Planning the world (skeleton) | 18.1 | Building the world |
| Writing, casting and painting (fill) | 15.6 | Writing dialogue, encounters and text; Checking the game's text. Shown as running until the very end, beside Playtesting and Packaging (as in cannery-row-17) |
| Choosing the art (assets) | 40.4 | Finding art (in parallel from 07:06:49) |
| Playtesting (verify) | about 16 | Checking the game; Playing the game |
| Fixing what the playtest found (repair) | 21.3 | "Fixing 2 problems (round 1)" at 07:07:05 (a model round on static errors), "Adjusting the game (seed+3)" at 07:07:21 (the third new world seed), Playtested |
| Packaging (publish) | 25.1 | Final look (`needs_shots` for 22 s; no screenshots are sent through the API, so the visual check was skipped) |

Spend: $0.18 at the plan review, $0.62 after the skeleton, $1.04 by the end of fill; the playtest and repair rounds after that cost nothing in model calls.

`Job.changes`, verbatim:

> Cut to make the game playable: The Storm Lantern grants light to search the dark Cold Cellar.
>
> A quest was cut to make the game playable: "Catch Captain Holt's Lie".

The creator was told these two. Not told: the shipped spec still fails verify (`checklist.fail`, "light is never available", an error that `blocking()` in `packages/pipeline/src/stages/fixes.ts` deliberately never blocks on); the Cellar Key and the Wet Ticket became clues to nothing when the quest went; and the build's text pass then rewrote the goal, the quest title and the win line into fragments (hotel-heron-04). "seed+3" means the first world and two rerolls failed the bot before the third passed; seed 2 below shows how (hotel-heron-09).

What of the prompt did not arrive: an ending that depends on the accusation (hotel-heron-01); questioning (hotel-heron-02); catching more than one lie, and catching it yourself (hotel-heron-02); rooms that a caught lie unlocks (hotel-heron-06); the pearls themselves (hotel-heron-05); "no fighting at all" holds for the player but not for the hotel (hotel-heron-08); the inspector (hotel-heron-11); a hotel (hotel-heron-12).

## What was asked against what was made

| Asked | Made | Verdict |
|---|---|---|
| A detective mystery | One linear quest of eight stages: talk to Mrs. Hale, take the Torn Glove to Lady Vane, take the Fake Pearl to Mrs. Hale, pick up the Ledger Page, walk to the Ice Room, choose. No step asks the player to work anything out | lacks it |
| No fighting at all | No weapon, no kills possible; two Bell Hounds and a Storm Gull in the garden, a spike room and a flame jet in the cellar can still hurt; in the real player the Bell Hound took 84 of 100 hp at the cellar door | weaker (hotel-heron-08, -18) |
| Inspector snowed in at a seaside hotel | Inspector Wren; snow, a frozen garden, a boathouse; drawn as an aviator in a medieval castle and crypt | has it in text, not in pictures (hotel-heron-11, -12) |
| The owner's pearl necklace has vanished | Mrs. Hale's necklace; the Pearl Necklace item exists but nothing gives it, and the "Frozen Pearls" chest gives nothing | weaker (hotel-heron-05) |
| Walk the hotel from above | Top view, five areas: Grand Lobby, Guest Wing, Frozen Garden, Cold Cellar, Dining Room | has it |
| Question six guests | Six guests exist (Lady Vane, Captain Holt, Dr. Pell, Mr. Finch, Mrs. Oduya, Mr. Bram). None is questioned: each has one or two fixed lines, five of which begin "Head on to the ... next". Only Lady Vane and Mr. Bram are needed at all | lacks it (hotel-heron-02) |
| Search their rooms for clues | Two rooms (Lady Vane's, Mr. Finch's), one chest each; the Torn Glove in the linen closet; the Wet Ticket at the boathouse, two Cellar Keys in the garden. Holt, Pell, Oduya and Bram have no rooms | weaker |
| Catch people in lies by showing them what I found | One lie: handing the Torn Glove to Lady Vane plays "Delivered Torn Glove." and the toasts "Lady Vane lied. Her door is open." / "Lady Vane's lie is broken. Her room is open."; Lady Vane says nothing about it. The Fake Pearl goes to the owner, not a liar. The Ledger Page and the Wet Ticket are shown to no one | weaker, close to lacking (hotel-heron-02) |
| Each caught lie unlocks a room (plan) | The doors open with the interact key from the first minute, and stand inside the rooms rather than in their doorways | lacks it (hotel-heron-06) |
| Accuse one of them in the dining room | A three-way choice in Mr. Bram's conversation (Finch, Vane, Bram), open once the Ice Room is reached; Holt, Pell and Oduya cannot be accused; the labels name the answer | weaker (hotel-heron-01) |
| The ending depends on whether I accuse the right guest | Every choice wins with "Mr. Finch is caught. The pearls are home." | lacks it (hotel-heron-01) |
| Rich story, mysterious tone | Six secrets in the plan; none is in the game's text except Finch's | weaker (hotel-heron-02) |
| Standard length (10 to 15 minutes) | `meta.minutes: 14`; the bots finish in 1:22 | lacks it (hotel-heron-15) |
| Relaxed (config; not offered) | `meta.difficulty: standard`, Cold Cellar difficulty 6 | the sheet did not ask (hotel-heron-13) |

## Playthrough

### In Node with the bots

Source: `study-runs/a/hotel-heron/botplay.md` (`scripts/study/botplay.ts`, play-page seed 110167165 and seeds 1 and 2, bundle balance `night_porter.damage x1.25`), plus a replay of seed 2 with `packages/verify/scripts/playtest.ts --seed 2 --log --trace`, three probes written for this doc that drive the sim by hand (`createSim` with the bundle's world and balance, the player moved with `inject({ pos })`, conversations driven with `dialogue_advance` and `dialogue_choice`), and ASCII maps of every area on both seeds built with `buildWorld(spec, seed)`.

| Seed | Skill | Outcome | Sim time | Deaths | Damage |
|---|---|---|---|---|---|
| 110167165 (play) | low, mid, high | won | 1:22 | 0 | 0 |
| 1 | low, mid, high | won | 1:25 | 0 | 0 |
| 2 | low, mid, high | softlock in the Cold Cellar's spike room | 2:48 | 5 | 550 |

The three skills play the same run tick for tick: there is nothing to fight, so skill changes nothing.

The mid-skill run on the play seed, step by step (`traces/mid-s110167165.jsonl`, decision log):

| t | Where | What happened |
|---|---|---|
| 0.0 s | Grand Lobby | Quest "Find the Ledger Page at the Room of Mr." starts: "Talk to Mrs. Hale in the Grand Lobby." |
| 2.0 s | Grand Lobby | Mrs. Hale's first line; the quest advances twice in the same tick, past "Find the Torn Glove in the Guest Wing", to "Bring the Torn Glove to Lady Vane at the Lobby Fireplace" while the player holds no glove (hotel-heron-10) |
| 7.6 to 13.7 s | Guest Wing | Picks up the Torn Glove at the Linen Closet, walks back |
| 19.4 s | Grand Lobby | Talks to Lady Vane: glove delivered, the two lie toasts, stage "Open Vane's Jewel Box in Guest Wing to get the Fake Pearl" |
| 25.5 to 31.3 s | Guest Wing | Opens Lady Vane's Door and the Jewel Box: Fake Pearl |
| 42.5 s | Grand Lobby | Fake Pearl to Mrs. Hale, toast "Mr. Finch's door is open." |
| 47.9 to 60.7 s | Guest Wing | Opens Finch's Case: Ledger Page. Nothing is done with it; the next stage is "Reach the Ice Room in the east of the Cold Cellar" |
| 61.9 to 72.7 s | Frozen Garden | 10 s across the garden, past the hounds, unhurt |
| 72.7 to 85.9 s | Cold Cellar | 13 s through the dark cellar and the spike room, unhurt; reaching the Ice Room sets `pearls_found` |
| 85.9 to 86.8 s | Dining Room | Talks to Mr. Bram, picks the first choice (Finch): won |

Seed 2 (`softlock`): the bot enters the Cold Cellar at 72.7 s and walks into the hazards room (room `r3` at 21,31, 13 x 9 tiles, sixteen spike tiles and a flame jet). From 77.5 s it oscillates between about (29.8, 39.0) and (32.5, 37.5), cutting the corner of the spike rows at x 29 to 32, y 36 to 37 toward the exit at the room's north-east, losing 10 hp per touch; it dies at 89.5 s, respawns at the cellar's entrance, walks back to the same spot and dies again four more times. The map shows a clean way round: the whole of row 35 and column 33 are free. The death text is "The spikes knocked you down in the Cold Cellar. Go around the spikes, or dash over them." On the play seed the same room has its spikes in two short rows with the middle open (twelve spike tiles), and the bot crosses it untouched. See hotel-heron-09.

What the bots' wins do not show, found with the probes:

1. **Any accusation wins.** From `states/area-dining_room.json`, talking to Mr. Bram and choosing each of the three answers in turn: all three end `mode: won` with the banner "Mr. Finch is caught. The pearls are home." and the end text "You named Mr. Case closed." (hotel-heron-01).
2. **Rooms are open from the start.** From a fresh start, in the Guest Wing: Lady Vane's Door, Mr. Finch's Door and the "Cellar Door" all open with one press of interact before Mrs. Hale has been spoken to; the Fake Pearl and the Ledger Page are in the inventory 2.7 s into the game (hotel-heron-06).
3. **Searching first softlocks the game.** Pick up the Fake Pearl before talking to Mrs. Hale, then talk to her: "Delivered Fake Pearl." Later stage 4, "Find the Fake Pearl in Lady Vane's room", can never complete: the pearl was handed over, the Jewel Box is open and empty, the guide has no target. Two minutes later the stage is unchanged (hotel-heron-03).
4. **Only two guests are needed.** The whole quest talks to Mrs. Hale (the owner, not a guest), Lady Vane (to hand over the glove) and Mr. Bram (to choose). Holt, Pell, Finch and Oduya can be ignored; the suspect who did it is never spoken to.

### In the real player

**A full playthrough was achieved on the second continuous run** (`live2/`): from a fresh start, by keyboard and the on-screen guide alone, no injected jump, no death, won in 181 simulated seconds. The first continuous run (`live/`) stalled at the Torn Glove because the script walked into dead-end wall notches under the marker; that was the script, since fixed (wall-aware walking), not the game. Three runs of `scripts/study/play-live.mjs` on the live play page (headless Chromium, 2D renderer, 1280 x 720, about 3.4 frames a second under software WebGL, so every time below is sim time), all in `study-runs/a/hotel-heron/`:

- **Run 1, `live/`, continuous**, guide mode: 148 sim seconds, no death, no injected jump, 0 console errors, 0 failed requests. Gave up at "Pick up the Torn Glove in Guest Wing." after three stuck episodes at (49.4, 43.3) and (42.6, 43.3).
- **`live-states/`, stitched**, tour mode from botplay's saved states (`start`, `area-guest_wing`, `area-grand_lobby`, `area-frozen_garden`): 114 sim seconds over four injected jumps, stopped by the 15-minute budget in the Cold Cellar. Its report counts 7 deaths: one is a real death (hp 0, the "You fell" card); the other six are spike touches that cost 10 hp and put the player back on safe ground (`hazardCheck` in `packages/sim/src/player/common.ts` emits `respawn`, which that script version logged as a fall).
- **Run 2, `live2/`, continuous (full playthrough)**, guide mode with the improved script: the game was in fact played to the end twice in this run. The first win came at sim 188.9 s (tick 11331); its end card was never captured, because about 0.3 sim seconds later the page was back on the title screen at tick 30 (hotel-heron-23). The script then played the whole game again from the title and won at 181 s (tick 10860); that end card is `059-ending_won.png`. 0 deaths by the sim's death event, 0 console errors, 0 failed requests, 1 HUD finding (the cut quest title, seen 51 times). The report's "6 hazard touches" are 3 (each spike touch emits two `respawn` events in the log; there are three 10-hp `player_hurt` events).

Run 1 and the stitched run, in play order:

| Shot | Sim s | What the screen showed | Notes |
|---|---|---|---|
| `live/002-title.png` | 1.3 | Title card: a fine snowbound hotel parlour with six guests and a fire. The inspector in front wears flying goggles and holds a wrench. "YOUR GOAL: Decide what to do." Synopsis: "show each clue to the guest it contradicts to break their lie and open their locked door" | hotel-heron-04, -11 |
| `live/003` to `005-intro_*.png` | 2.1 to 4.0 | "Recover it before the guests leave." (no "it" before it), "Start in the Grand Lobby. Talk to Mrs. Hale at the Front Desk.", "The snow has trapped everyone here, and one guest is lying." | hotel-heron-04 |
| `live/006-briefing.png` | 5.0 | ![briefing](img/hotel-heron-03-briefing-goal.webp) The briefing card "YOUR GOAL Decide what to do. FIRST Talk to Mrs. Hale in the Grand Lobby." over a lobby of cobbles, a castle tower with a lion banner and a cannon. The tracker title is cut by the HUD to "FIND THE LEDGER PAGE AT THE RO…" (the report's one HUD finding: a 329 px span in a 269 px box, seen 18 times) | hotel-heron-04, -12 |
| `live/007`, `008` | 6.2 to 7.3 | Mrs. Hale under a marker, labelled, 4 tiles north of the start: not at the Front Desk the intro names | hotel-heron-16 |
| `live/009` to `012` | 11.8 to 13.2 | Talking to Mrs. Hale: the tracker jumps straight to "Bring the Torn Glove to Lady Vane at the Lobby Fireplace" with "NEXT: Pick up the Torn Glove in Guest Wing" under it; her portrait is the pink princess; her line repeats itself ("Find the Torn Glove at the Linen Closet. Inspector, find the Torn Glove in the Guest Wing. It will help you catch a lie."). The inspector and Mrs. Hale are drawn on top of each other while they talk | hotel-heron-10, -11, -21 |
| `live/013-what_now.png` | 20.6 | The H panel over the lobby: castle walls with suits of armour, gatehouses with flags, braziers | hotel-heron-12 |
| `live/014`, `015` | 23.3 to 23.9 | Guest Wing banner "Search the rooms. The Night Porter patrols the hall." There is no porter (none was ever met in either run) | hotel-heron-08 |
| `live/016` to `023` | 37 to 147 | The Guest Wing's entrance hall, parquet floor, candelabra, lecterns and green banker's lamps (the library set suits a hotel better than the lobby's castle). The glove's marker says 7 to 10 m and points due north, through the hall's top wall. The hall has three gaps in that wall: the corridor north (x 44 to 45) and two one-tile notches either side of it (x 41 to 42 and x 49 to 50), each with a lamp drawn in it. The script walked into the notches under the marker three times and gave up | see below |
| `live-states/017` to `019` | 31 to 50.7 | The stitched run from `start.json` took the same notch once (`018-stuck_1.png`), then found the corridor and picked up the glove at 50.7 s: "+1 Torn Glove" beside a spiral staircase, bookcases, a globe, Dr. Pell (the librarian sprite) and an arched wooden "Cellar Door" that leads nowhere | hotel-heron-06, -07 |
| `live-states/020` to `023` | 56 to 61.7 | Back in the lobby: a black frame on arrival (the area loads), then the lobby: castle gatehouses with portcullises, a moat-like pool, round towers, braziers, a wooden signpost | ![lobby](img/hotel-heron-04-lobby-castle.webp) hotel-heron-12 |
| `live-states/025`, `026` | 25.6 to 26 | (from `area-guest_wing`) Handing the glove to Lady Vane: the tracker moves on to "Open Vane's Jewel Box", and Lady Vane says only "Head on to the Guest Wing next, darling inspector." Her sprite is the pink-haired queen in green (the hue shift does tell her from Mrs. Hale's blonde princess), drawn over the inspector | hotel-heron-02, -21 |
| `live-states/027` | 38.1 | Lady Vane's "room": a pair of giant iron-bound double doors (the `room_of_lady_vane` landmark, "Archive Door") with her small arched door standing open beside them, and the Jewel Box out in the corridor with its marker | ![vane](img/hotel-heron-05-vane-room-door.webp) hotel-heron-06 |
| `live-states/028`, `034` | 42.1 | "NEW OBJECTIVE Bring the Fake Pearl to Mrs. Hale ... Find the Ledger Page at the Room of Mr." | hotel-heron-04 |
| `live-states/029`, `030`, `036` | 61.3 to 61.6 | Handing the Fake Pearl to Mrs. Hale: the tracker moves on to "Open Finch's Case", and she says "Inspector, find the Torn Glove in the Guest Wing. Then show it to Lady Vane here in the Grand Lobby." Both clues are already delivered | ![hale](img/hotel-heron-08-hale-stale-line.webp) hotel-heron-20 |
| `live-states/037` | 71.3 | "Open Finch's Case in Guest Wing to get the Ledger Page." Budget moved on before the case | |
| `live-states/038`, `039` | 57.7 to 88.8 | (from `area-frozen_garden`) A black frame, then the garden at dusk in a storm, very dark: snowy birches and pines, the arched door of the Cold Cellar, and beside it a fluffy white dog with a bell, the Bell Hound. Between 74.6 and 87.5 s it bit the inspector 14 times for 6 hp each at the cellar door (29, 13 to 24.7, 10.3): the player entered the cellar with 16 of 100 hp and one heart left | ![hound](img/hotel-heron-06-hound-cellar-door.webp) hotel-heron-18 |
| `live-states/040`, `041` | 89.6 to 90.3 | Cold Cellar banner "Steam Valves and Cellar Mice guard the Ice Room." and the hint "It is dark.": a stone room lit by candles and a brazier around the player, a bed, a spider web. Readable; the missing lantern changes nothing that shows. No Steam Valve or Cellar Mouse; one small rat drawn as decoration | hotel-heron-07, -08 |
| `live-states/042`, `043` | 97.7 to 98.6 | The hazards room: four blocks of spikes with clear lanes between them, chains, a ring-handled stone block, and the flame jet drawn as a skull breathing green fire. Two spike touches took the last 16 hp: "You fell. The spikes knocked you down in the Cold Cellar. Go around the spikes, or dash over them. Try again. Falls: 1" | ![death](img/hotel-heron-07-death-spikes.webp) hotel-heron-19 |
| `live-states/044` to `048` | 110.3 to 113 | After "Try again" the player stands at (9.1, 33.1), next to the north-west spike block, at full health; the script then touched the spikes five times in three seconds (each time 10 hp and put back), and the budget ended at 70 hp. A teal dash prompt appeared once by the flame jet | |

**Stuck points and deaths, judged:**

- **The Torn Glove stall (continuous run, three times) is the script, not the game, and is not one of #35 or #37.** The glove (47.5, 36.5) is reachable: the stitched run picked it up at 50.7 s, and the bots do every run. The script walks straight at the marker, which points through the hall's north wall, and ends up in the one-tile notches on either side of the real corridor. ![notch](img/hotel-heron-09-guest-wing-alcove.webp) (`live/018-stuck_1.png`: the inspector in the right-hand notch under a lamp, the corridor open to her left.) A person sees the corridor in the middle of the wall (it is drawn plainly in `016-periodic.png`) and walks up it. What the stall does show: the guide has no "how" line inside an area (`how: ""`), and the hall's notches look like doorways. Neither is worth an issue on its own. #35 (Mrs. Hale's double advance) only means the tracker never shows "Find the Torn Glove" as its own stage; it does not hide the glove, which the guide still marks under NEXT. #37 (the early-clue softlock) needs a clue taken before its stage, which this run never did.
- **Seven "deaths" are one death.** The inspector died once: the Bell Hound at the cellar door in the Frozen Garden took 84 of 100 hp, then two spike touches in the hazards room took the rest. The other six are spike touches that cost 10 hp each and put the player back. A person would very likely be bitten too: the hound is a cute white dog sitting on the way into the cellar; nothing on screen says it is hostile, and with no weapon the only answer is to dash past (Dr. Pell's line "dash away when it jingles" is the only warning, given two areas earlier). A person could well die at the spikes after that, although the lanes between the blocks are three tiles wide. That is a fight-shaped hazard in a game asked to have "no fighting at all" (hotel-heron-18). The bots took no damage here because they dash.

#### Run 2 (continuous, full playthrough)

`study-runs/a/hotel-heron/live2/`, from where run 1 stopped (the Torn Glove) to the end. Shots 001 to 014 repeat run 1's title, intro, briefing and Mrs. Hale.

| Shot | Sim s | What the screen showed | Notes |
|---|---|---|---|
| `015-guide.png` | 27.8 | The Guest Wing's entrance hall; the glove's marker 9 m north. This time the script took the corridor | run 1's stall was the script |
| `016`, `017` | 37.3 to 39.6 | "+1 Hot Cocoa" (picked up with the glove at the Linen Closet) beside the carpeted spiral staircase, a globe, Dr. Pell and two arched doors; Vane's Jewel Box and the giant double doors already in view to the east | hotel-heron-06 |
| `018` to `021` | 45.3 to 55.8 | Back through the castle lobby to Lady Vane. The log has "Delivered Torn Glove.", "Lady Vane lied. Her door is open." and "Lady Vane's lie is broken. Her room is open." in one tick; on screen only her line, "Head on to the Guest Wing next, darling inspector.", with the two sprites drawn over each other | hotel-heron-02, -16, -21 |
| `023` to `025` | 64.4 to 73.5 | The Jewel Box in the corridor beside Vane's open door; "+1 Fake Pearl"; the NEW OBJECTIVE card "... Find the Ledger Page at the Room of Mr." | hotel-heron-04, -06 |
| `026` to `028` | 84.8 to 93.4 | Fake Pearl to Mrs. Hale (toasts "Delivered Fake Pearl.", "Mr. Finch's door is open.", "The necklace was glass. Mr. Finch's room is open." in one tick); she answers "Inspector, find the Torn Glove in the Guest Wing. Then show it to Lady Vane here in the Grand Lobby." The inspector is hidden behind her | hotel-heron-20, -21 |
| `029` to `031` | 99.8 to 123.9 | Finch's Case opened (no shot of it); "Reach the Ice Room in the northwest of the Cold Cellar. Take the northeast exit from Guest Wing." The Ledger Page is never asked for again | hotel-heron-02 |
| `032` to `034` | 125.8 to 129.8 | The Frozen Garden, brighter this time: the Boathouse is a snowy wooden watchtower, Mrs. Oduya the bearded fisherman beside a stone lantern, the Cellar Key glowing by a frozen shrine, ice blocks and holly bushes | hotel-heron-07, -11, -12 |
| (no shot) | about 140 to 150 | At the Cold Cellar's door the Bell Hound bit the inspector 11 times for 6 hp (66 hp) at (25.2 to 27.5, 7.6), with the script walking, not dashing | hotel-heron-18 |
| `035` to `037` | 151.2 to 160.2 | "Cold Cellar: Steam Valves and Cellar Mice guard the Ice Room." The cellar is dim but readable: candles, a brazier and a lit circle round the player; two hearts left. No valve, no mouse | hotel-heron-07, -08 |
| `038` to `042` | 162.3 to 166.2 | The hazards room. Three spike touches at (6.7, 33.1), the block beside the lane to the north exit, each 10 hp and a return to (9.0, 35.4): health 34, 24, 14, then 4 of 100 (half a heart). The green-fire skull jet stays to the south-east | hotel-heron-09, -19 |
| `043` | 177.3 | The Ice Room reached (`pearls_found` set): "Talk to Mr. Bram in the Dining Room and make your choice. Take the north exit from the Cold Cellar." The Ice Room is a dungeon armoury shelf with a helmet, a scroll and a mug, a pile of skulls, a key plaque and a rat. The Frozen Pearls chest is there with the prompt "E Open Frozen Pearls" (`057`); the script did not open it, and nothing asks the player to | hotel-heron-05, -12 |
| `044`, `045` | 182.6 to 184.3 | The Dining Room: a cobbled castle court with a gatehouse, a portcullis, banners, suits of armour and a candelabra; Mr. Bram (the baker sprite) under a marker. No long table in view, no other guest | hotel-heron-12, -16 |
| `046` | 186.6 | Mr. Bram: "Chief, you have the pearls. Stand at the Accuse Altar by the Long Table and pick the thief. Choose with care." The player holds no pearls; there is no altar | hotel-heron-05, -16 |
| `047` | 188 | ![accuse](img/hotel-heron-10-accuse.webp) "Inspector Wren: Who is the thief?" with three numbered buttons: "1 Accuse Mr. Finch (the pearls go back to Mrs. Hale)", already highlighted, "2 Accuse Lady Vane (the thief may escape)", "3 Accuse Mr. Bram (the thief may escape)". The labels name the answer and the right one is the default. Holt, Pell and Oduya cannot be named. The script chose 1 | hotel-heron-01 |
| (no shot) | 188.9 | Win, first time: the log has, in one tick, quest done, the banner "Mr. Finch is caught. The pearls are home.", the end text "You named Mr. Case closed." and the narrator node of Bram's conversation ("right": "Mr. Finch bows his head. The real pearls go back to Mrs. Hale. Case closed.") | hotel-heron-22 |
| `048` | (title, tick 30) | About 0.3 sim seconds later: the title screen again. The game had restarted; the first end card was never captured | hotel-heron-23 |
| `049` to `057` | 3.1 to 170 | The whole game again (second time through, new tick count): Mrs. Hale, the glove, Lady Vane, the pearl, Finch's Case, Captain Holt in the garden ("Grunt. Head on to the Cold Cellar next, Wren. I stayed in all night." under a cyan marker), the Ice Room at 170 s with one heart left: the Bell Hound bit 14 times for 84 hp at (27.7 to 30.2, 7.7), no spike touch this time | hotel-heron-18 |
| `058`, `059` | 180.7 to 181 | ![end](img/hotel-heron-11-end-card.webp) Won with "Accuse Mr. Finch" again. The end card: "VICTORY / Pearls in the Snow / You named Mr. Case closed." with the stats TIME 2:46, DEFEATED 0, FALLS 0, DAMAGE DEALT 0, DAMAGE TAKEN 84, ITEMS 4 and "Play again". The banner "Mr. Finch is caught. The pearls are home." and the narrator's line are not on screen: the card covers the scene the tick the quest is done | hotel-heron-04, -22, -24 |

**What run 2 settles:**

- **The accusation (#36):** the three labels are on screen exactly as written, and they give the culprit away: the right answer carries "(the pearls go back to Mrs. Hale)", both wrong ones "(the thief may escape)", and the right one is the highlighted default, so a player who presses Enter accuses Finch without reading. Only three of six guests can be named. The script took choice 1 both times; the sim probe (part 1) showed choices 2 and 3 win identically, and nothing on screen would differ: the card's text comes from the win rule, not from the choice.
- **The end card text (#65):** "You named Mr. Case closed." exactly. The other cut line, "You accused Mr. Mrs. Hale can finally sleep, and the hotel is safe." (`win.text`), is not shown: the rule's `win` action text replaces it (`notices.endText`).
- **"The case is lost" beside the win banner:** neither the narrator's line ("right" or "wrong") nor the banner reaches the screen; the end card is up in the same tick and covers both. A wrong accusation would therefore show the same card, "You named Mr. Case closed.", with "VICTORY" above it.
- **The hound (#127):** a player who walks round obstacles but does not dash loses 66 and 84 hp at the cellar door in the two playthroughs; with the 30 hp of spikes in the first, the inspector reached the Ice Room with 4 of 100 hp. Neither playthrough died, but only just.
- **The dark cellar:** readable throughout; the hint "It is dark." is the only sign the lantern is missing (hotel-heron-07).
- **Length (#94):** the end card says 2:46 of play (it counts play time, not dialogue), the sim 181 s; the first playthrough took 189 s. A careful person reading every line and talking to all six guests might take five or six minutes; the sheet promised "about ten to fifteen minutes", the spec says 14.
- **Hazard touches:** three, all at (6.7, 33.1) on the spike block west of the lane to the cellar's north exit, each returning the player to (9.0, 35.4). The lane itself is three tiles wide; the script cut the corner.

## Issues

Severity: **blocker** (cannot finish, or the game is not what was asked for at all), **major** (a person would likely stop, or a main promise is broken), **minor** (noticed, worked around), **polish**.
Area: sim, worldgen, verify, pipeline, runtime, assets, web, server.

### hotel-heron-01: The accusation decides nothing: all three choices win with "Mr. Finch is caught", and the choice labels give the culprit away
- **GitHub:** [#36](https://github.com/tomavia-game/gen_engine/issues/36)
- **Real player:** Not seen in run 1 or the stitched run (settled by run 2, below).
- **Real player (run 2):** Settled on screen (`live2/047-dialogue.png`, [img](img/hotel-heron-10-accuse.webp)): the three labels read exactly as in the spec, the right one is highlighted by default, and the win card after choosing it is "VICTORY ... You named Mr. Case closed." (`059`). The card text comes from the win rule, so a wrong choice would show the same card; the narrator's "The case is lost." never reaches the screen (hotel-heron-22).
- **Severity / area:** blocker / pipeline (with verify)
- **Evidence:** `dialogues[6]` (`mr_bram_talk`), node `pick`: "Accuse Mr. Finch (the pearls go back to Mrs. Hale)" sets `chose_finch`, `accused`; "Accuse Lady Vane (the thief may escape)" and "Accuse Mr. Bram (the thief may escape)" set `chose_wrong_guest`, `accused`. Quest stage 8 is `choice accused`, so any answer completes the quest; `win` is `quest find_the_pearls`, and rule `finch_caught` (`quest_done`) shows the banner "Mr. Finch is caught. The pearls are home." and wins with "You named Mr. Case closed." Nothing reads `chose_wrong_guest` or `chose_finch` (verify's own warnings `flag.unused` at `dialogues[6].nodes[2].choices[0..1].do[0]`). The `wrong` node ("The guest is innocent. Mr. Finch slips out into the snow with a smile. The case is lost.") plays in the same tick as the win. Probe: choices 0, 1 and 2 from `states/area-dining_room.json` all end `mode: won`, same banner, same end text. Only three of the six guests can be accused, and the host of the accusation (Bram) is one of them. The plan's reveal note promised "Accuse the wrong guest and the thief walks free"; the prompt says "The ending depends on whether I accuse the right guest."
- **Reproduce:** game `4gixj8nngmt8qhwy`, seed 110167165, `states/area-dining_room.json`; walk to Mr. Bram, interact, advance, pick "Accuse Lady Vane".
- **Expected:** a wrong accusation ends the game differently: the vocabulary has the `lose` action (the choice's `do`, or a rule on `chose_wrong_guest`), and the win rule should require `chose_finch`. Labels should not say which answer is right; every guest should be accusable.
- **First guess at the cause:** the model wrote the two endings as dialogue nodes only and tied the win to "a choice was made"; compile has no rule that a `choice` stage whose options set different flags must lead to different outcomes, and regional games have no ending system (`set_ending` and `open.story.endings` are open-world only), so "the ending depends" can only be built with `lose`, which the brief prompt does not suggest (guess). The `(the thief may escape)` labels look like the model following the "choice with visible consequence" card literally.
- **Why the build did not catch it:** the brief's checklist line "The final accusation in the Dining Room is a choice that changes the ending" is checked by `has_choice`, which passes when any choice exists (as in cannery-row-05). `flag.unused` is a warning. The bot picks the first choice and wins; no bot tries the others.

### hotel-heron-02: Nobody is questioned and almost no lie is caught: guests are signposts, one lie is broken by a toast, two clues lead nowhere
- **GitHub:** [#64](https://github.com/tomavia-game/gen_engine/issues/64), [#70](https://github.com/tomavia-game/gen_engine/issues/70)
- **Real player:** Confirmed. Handing Lady Vane the glove gets only "Head on to the Guest Wing next, darling inspector." (`live-states/026-dialogue.png`); handing Mrs. Hale the Fake Pearl gets a line about the glove (hotel-heron-20).
- **Real player (run 2):** Confirmed again: the glove hand-over gets "Head on to the Guest Wing next" (`021`), the pearl hand-over gets the glove line (`028`); Finch is never spoken to; the Ledger Page is picked up and never used.
- **Severity / area:** major / pipeline
- **Evidence:** every suspect's first line is a direction: Lady Vane "Head on to the Guest Wing next, darling inspector."; Captain Holt "Grunt. Head on to the Cold Cellar next, Wren. I stayed in all night."; Dr. Pell "Head on to the Frozen Garden next, my friend. ..."; Mr. Finch "Head on to the Frozen Garden next, dear Inspector. ... I am happy to help."; Mrs. Oduya "Head on to the Cold Cellar next, dear. ..."; Mr. Bram "You have come a long way, chief. The Dining Room is the last stop." (the template `directionLine` in `packages/pipeline/src/text/templates.ts` word for word). None of them has a choice, a line that changes with a clue held (`has_item`), or a reaction to being caught. Of the plan's six secrets only Finch's is acted on; Vane's (borrowed for a photo), Pell's, Oduya's and Bram's never appear. The one lie caught: delivering the Torn Glove to Lady Vane gives the toasts "Delivered Torn Glove.", "Lady Vane lied. Her door is open." and "Lady Vane's lie is broken. Her room is open." in one tick (rule `vane_lie_broken` and the stage's `then` both say it), while Lady Vane's next line is still "... I never touched that safe." The Fake Pearl is shown to the owner. The Ledger Page item says "Show it to Mr. Finch in the Guest Wing" and no stage or line uses it; the Wet Ticket says "Show it to Captain Holt", Holt says "Show me the Wet Ticket if you think I lied.", and his quest was cut. The culprit is never confronted.
- **Reproduce:** `inspect.md`, "Conversations"; in play, talk to each guest before and after picking up a clue.
- **Expected:** each guest gives a statement; showing the clue that contradicts it (a dialogue choice with `if has_item`, or a `deliver` stage to that guest) gets a different line, a confession of the small secret, and the flag the plan's loop needs; Finch is confronted with the Ledger Page.
- **First guess at the cause:** two pushes in the same direction. The writing rules (`skills/writing-directive-dialogue`: "Every conversation must tell the player something they can act on") and the text pass replace or lead a line that carries no instruction with `directionLine`/`stepLine` (`enforcePlainText` in `templates.ts`, the `text.filler_line` branch), and a suspect's testimony reads as filler to that check (guess for which lines were replaced: the authored text is not stored). And the story_adventure recipe offers `talk`, `deliver`, `reach`, `choice`, `defeat` with one "Choice" shape, nothing for "a statement contradicted by an item"; the authoring schema has no interrogation idiom, so the model builds it as deliver stages and toasts.
- **Why the build did not catch it:** `plainTextIssues` rewards the signposts; `min_npcs 6` counts NPCs, not conversations; `has_objective deliver` passes on one deliver; nothing compares the plan's cast secrets or the items' "Show it to ..." with what the game does.

### hotel-heron-03: Searching the rooms before being asked softlocks the game: the Fake Pearl is handed to Mrs. Hale early and "Find the Fake Pearl" can never complete
- **GitHub:** [#37](https://github.com/tomavia-game/gen_engine/issues/37)
- **Real player:** Not reproduced by keyboard: the script follows the guide and never takes a clue early. The finding stands on the sim probe.
- **Severity / area:** blocker / sim
- **Evidence:** probe from a fresh start: into the Guest Wing, open Lady Vane's Door and Vane's Jewel Box (Fake Pearl at 1.5 s), back to the lobby, talk to Mrs. Hale: "Delivered Fake Pearl." and the quest advances to "Bring the Torn Glove to Lady Vane". Take the glove to Lady Vane: stage 4, "Find the Fake Pearl in Lady Vane's room", begins with an empty inventory, the chest already open, guide `target: null`; two minutes of sim later it has not moved. The same happens when every clue is taken first (the prompt's own order: "search their rooms for clues"). The Torn Glove has the same shape (collect stage 2, deliver stage 3) but stage 2 is skipped by Mrs. Hale's `advance_quest` (hotel-heron-10), so it does not lock.
- **Reproduce:** game `4gixj8nngmt8qhwy`, seed 110167165, from the title: walk north into the Guest Wing, open Lady Vane's Door (interact) and the Jewel Box, walk back, talk to Mrs. Hale, then fetch the Torn Glove from the Linen Closet and give it to Lady Vane.
- **Expected:** the collect stage counts an item already handed over for a later stage of the same quest, or a hand-in waits until the stages before it that collect that item have passed.
- **First guess at the cause:** `tryDeliver` and `deliveryWanted` in `packages/sim/src/logic/quests.ts` take a quest item for any later `deliver` stage ("a player may hand over now what a later stage will ask for"), while `OBJECTIVE_IMPLS.collect` counts only what is held (`inventory` plus `gained`), not `q.got` or `g.d.delivered` (confirmed in code). The doors that should have kept the pearl out of reach until stage 4 are not locked (hotel-heron-06).
- **Why the build did not catch it:** the bot follows the guide, which never sends it to a chest before its stage; no verify check plays quest items out of order or looks for "collect X" before "deliver X" in one quest with X reachable earlier.

### hotel-heron-04: The text pass cut the game's key lines into fragments: goal "Decide what to do.", quest title "... at the Room of Mr.", win "You accused Mr. Mrs. Hale ...", "You named Mr. Case closed."
- **GitHub:** [#65](https://github.com/tomavia-game/gen_engine/issues/65)
- **Real player:** Confirmed on screen, and worse in the HUD: the title card and briefing show "YOUR GOAL Decide what to do." (`live/002-title.png`, `live/006-briefing.png`, [img](img/hotel-heron-03-briefing-goal.webp)); the first intro card is "Recover it before the guests leave."; the tracker cuts the 39-character title again to "FIND THE LEDGER PAGE AT THE RO…" (the run's HUD finding, seen 18 and 42 times); every NEW OBJECTIVE card ends "Find the Ledger Page at the Room of Mr." (`live-states/028`).
- **Real player (run 2):** The end card reads "You named Mr. Case closed." exactly ([img](img/hotel-heron-11-end-card.webp)); `win.text` ("You accused Mr. Mrs. Hale ...") is not shown, the rule's text replaces it. The cut title is in every NEW OBJECTIVE card and in the tracker (51 times).
- **Severity / area:** major / pipeline
- **Evidence:** `text.goal` "Decide what to do."; `quests[0].title` "Find the Ledger Page at the Room of Mr." (shown in the tracker the whole game); `win.text` "You accused Mr. Mrs. Hale can finally sleep, and the hotel is safe."; rule `finch_caught` win text "You named Mr. Case closed." (the end card text the probe sees); `text.intro[0]` "Recover it before the guests leave." (an "it" with nothing before it); the synopsis is intact. `inspect.md` reports 0 plain-text issues.
- **Reproduce:** `bundle.json` `spec.text`, `spec.win`, `spec.quests[0].title`, `spec.rules[3]`.
- **Expected:** a goal that names the goal ("Find Mrs. Hale's pearls and name the thief in the Dining Room"), a whole title, whole end lines.
- **First guess at the cause:** `refreshText` in `packages/pipeline/src/text/stale.ts`: the Pearl Necklace (nothing gives it, hotel-heron-05) and the Storm Lantern and `light` (lost with the cut) are `unkeptNames`/`lostNames`, so `dropStale` removes every sentence naming them. Its splitter `t.split(/(?<=[.!?])\s+/)` breaks after "Mr." and "Mrs.", so "You accused Mr. | Finch ... pearls ... | Mrs. Hale can finally sleep ..." loses its middle piece (guess for the exact authored text; the shape fits every fragment). Lines emptied this way fall back to templates: the goal to `goalTemplate`, which phrases the main quest's last stage (`choice accused` gives "Decide what to do"), and the title to `questTitleTemplate`, "Find the Ledger Page at the Room of Mr. Finch" (45 characters) clipped by `clip()` to `PLAIN_LIMITS.questTitle` 44 at the last space (confirmed by length). The same splitter is in `text/final.ts`, `templates.ts` (`trimToSentences`, `itemEffect`), `stages/consistency.ts` and `verify/src/text.ts`.
- **Why the build did not catch it:** `plainTextIssues` checks length, filler and verbs, not sentences that end in an honorific, a dangling pronoun or a goal with no object; the comprehension tester saw "Goal shown on the title screen: Decide what to do." and passed it.

### hotel-heron-05: The pearls are never found: the "Frozen Pearls" chest gives nothing, the Pearl Necklace cannot be had, and Mr. Bram says "you have the pearls"
- **GitHub:** [#98](https://github.com/tomavia-game/gen_engine/issues/98)
- **Real player:** Not seen: the Ice Room was not reached.
- **Real player (run 2):** Seen: the Ice Room's chest shows the prompt "E Open Frozen Pearls" (`057`) but the stage completes on arrival and nothing asks for it; Bram then says "Chief, you have the pearls" (`046`) to an inspector who holds none.
- **Severity / area:** minor / pipeline
- **Evidence:** object `frozen_pearls` (chest, Ice Room) has `item: ""` and `flag: "pearls_found"`; a chest's `flag` does nothing in the sim (`OBJECT_IMPLS.chest.use` gives `o.item` only), so opening it gives nothing. `pearls_found` is set by stage 7 (reach the Ice Room) instead. Item `pearl_necklace` ("The stolen necklace. Find the real pearls frozen in the Ice Room of the Cold Cellar.") has no source (`item.unobtainable` warning). Mr. Bram: "Chief, you have the pearls. Stand at the Accuse Altar by the Long Table and pick the thief." There is no Accuse Altar.
- **Reproduce:** `states/area-cold_cellar.json`, open the Frozen Pearls chest; then talk to Bram.
- **Expected:** the Ice Room's chest gives the Pearl Necklace, and the stage is "Collect the Pearl Necklace".
- **First guess at the cause:** the model used `flag` on a chest (a field the schema documents for switch, plate and torch); compile neither moves the item into `item` nor warns. The unsourced necklace then poisons the text (hotel-heron-04).
- **Why the build did not catch it:** `item.unobtainable` is a warning; no check says "a chest with a flag and no item".

### hotel-heron-06: "Each caught lie unlocks a new room" is not built: the rooms' doors open with one key press from the first minute, and stand inside the rooms
- **GitHub:** [#66](https://github.com/tomavia-game/gen_engine/issues/66)
- **Real player:** Confirmed: Lady Vane's small arched door stands open beside the giant double doors of the "Room of Lady Vane" landmark, and the Jewel Box sits out in the corridor (`live-states/027-periodic.png`, [img](img/hotel-heron-05-vane-room-door.webp)).
- **Real player (run 2):** Seen again: Vane's open door and Jewel Box stand in the corridor next to the giant double doors (`024`).
- **Severity / area:** major / pipeline (with worldgen)
- **Evidence:** objects `vane_room_door` and `finch_room_door` are doors with no `gate`; rules `vane_lie_broken` and `fake_pearl_proof` `open` them at stages 3 and 5. A gateless door is the player's to open (`OBJECT_IMPLS.door.canUse` in `packages/sim/src/objects/index.ts`), and the game's own hint says so on first approach: "Press {interact} to open Lady Vane's Door." Probe: both doors open, and the Fake Pearl and Ledger Page are taken, 2.7 s into a new game. On the play seed's map the doors stand at their landmark points (59.5, 33.5) and (59.5, 20.5), inside rooms `r3` and `r6`, whose rows y 34 and y 20 are open corridor from wall to wall, so a player can walk past the door to the chest without opening it (to confirm in the real player). The "Cellar Door" (also gateless) stands in the Linen Closet's wall in the Guest Wing and leads nowhere; the Cold Cellar is reached through the Frozen Garden.
- **Reproduce:** seed 110167165, from the title, walk into the Guest Wing and press interact at Lady Vane's Door.
- **Expected:** a door that a rule opens on a story beat is locked until then (gate `flag`), and placed in the room's doorway.
- **First guess at the cause:** compile does not give a gate to a door that a rule or a stage opens (guess); worldgen places an authored object at its `at` landmark point rather than on the room's entrance (guess from the map). The brief's loop line is not a checklist entry, so nothing checks it.
- **Why the build did not catch it:** verify's progression solver sees no gate, so nothing is out of order; the bot follows the guide.

### hotel-heron-07: What the cut left behind: two Cellar Keys that open nothing, "the Cold Cellar needs the Cellar Key", a dark cellar with no lantern, a Wet Ticket for a lie that no longer exists
- **GitHub:** [#49](https://github.com/tomavia-game/gen_engine/issues/49), [#96](https://github.com/tomavia-game/gen_engine/issues/96)
- **Real player:** Confirmed: on entering the Cold Cellar the hint "It is dark." appears over a room lit plainly by candles and a brazier (`live-states/040`, `041`); the dark changes nothing a player can see. The "Cellar Door" is an arched wooden door by the spiral staircase in the Guest Wing (`live-states/019-guide.png`).
- **Real player (run 2):** The cellar is readable without the lantern (`035` to `037`); only the hint says it is dark.
- **Severity / area:** minor / pipeline
- **Evidence:** `cellar_key` is placed twice in the Frozen Garden (a pickup by the frozen fountain and the treasure chest `frozen_garden_chest_o4`) and no gate names it (`item.key_unused`); Mrs. Oduya: "The Cold Cellar needs the Cellar Key, dear."; item text "Opens the door to the Cold Cellar from the Frozen Garden". The way into the cellar is ungated. Region `cold_cellar` has `lighting: dark`, two `teach light` beats and the rule hint "It is dark."; the Storm Lantern has no source (`item.unobtainable`) and the player has no `light` ability (`checklist.fail`, error, still in the shipped spec). Holt: "Show me the Wet Ticket if you think I lied."; the Wet Ticket lies at the boathouse. The Snow Globe text says "Find all 5 Snow Globes for a bonus line at the end"; three are placed and no rule gives a bonus line.
- **Reproduce:** `inspect.md`; play the Frozen Garden and the Cold Cellar.
- **Expected:** when a quest is cut, its clues, keys and lines go with it or are re-pointed; when the light source is cut, the dark lighting and the teach beats go too, or the lantern is placed where the plan put it.
- **First guess at the cause:** the lantern was most likely the reward of "Catch Captain Holt's Lie" (the plan puts the Wet Ticket and the Storm Lantern together in the garden), so cutting the quest cut the light (guess: the authored spec is not stored). The degrade step and `refreshText` remove what names a removed thing, but keys, gates and lighting that only made sense with it stay (`packages/pipeline/src/stages/repair.ts`, `degrade`, and `text/stale.ts`).
- **Why the build did not catch it:** `checklist.fail` never blocks (`blocking()` in `stages/fixes.ts` excludes it by design) and the creator was told one line; `item.key_unused` and `progress.teach_order` are warnings.

### hotel-heron-08: The threats the text names are not there and the ones that are there are not named: no Night Porter, no Steam Valves, no Cellar Mice; spikes and a green-fire skull jet in a hotel cellar
- **GitHub:** [#50](https://github.com/tomavia-game/gen_engine/issues/50)
- **Real player:** Confirmed: no Night Porter, Steam Valve or Cellar Mouse appears in either run (one small rat is drawn as decoration). The unnamed threats are real: the Bell Hound took 84 hp at the cellar door (now hotel-heron-18) and the spikes finished the job (hotel-heron-19).
- **Real player (run 2):** No Night Porter, Steam Valve or Cellar Mouse in the whole playthrough, twice over.
- **Severity / area:** minor / pipeline (with worldgen)
- **Evidence:** the Guest Wing banner "Search the rooms. The Night Porter patrols the hall.", Lady Vane "Slip past the Night Porter when his back is turned.", Dr. Pell "wait for his lamp to turn"; the Cold Cellar banner "Steam Valves and Cellar Mice guard the Ice Room." The built world (seed 110167165 and seed 2) has no enemy spawn in the Guest Wing or the Cold Cellar: worldgen places enemies at combat beats, and neither region has one (verify's `region.layout_beats` warning). Auto-balance still tuned `night_porter.damage x1.25`. The brief's checklist line "The Night Porter guards hallways you must sneak past" passes because `uses_archetype` counts an enemy listed in a region (`packages/verify/src/checklist.ts`), not one placed. What is there: two Bell Hounds and a Storm Gull in the Frozen Garden, and in the cellar a hazards room of spikes and a flame jet drawn as a skull breathing green fire (`obj_flame_jet_crypt`). With no weapon, these can only be avoided; "no fighting at all" holds for the player but the cellar is a dungeon.
- **Reproduce:** `buildWorld(spec, 110167165)`, `areas.guest_wing.spawns` and `areas.cold_cellar.spawns`.
- **Expected:** a no-fighting mystery has watchful people to slip past (a porter who patrols) rather than spikes; banners name what is there.
- **First guess at the cause:** the story_adventure recipe's "mystery" region is a top_dungeon with combat, treasure and hazard beats, and the model mixed a stealth intent (a patrolling guard) into beats that place no enemies; nothing reconciles named enemies with placed ones.
- **Why the build did not catch it:** the checklist and `plainTextIssues` read the spec, not the built world; the bot took no damage.

### hotel-heron-09: On seed 2 all three bots die five times in the Cold Cellar's spike room and softlock; the build needed three rerolls of the world
- **GitHub:** [#99](https://github.com/tomavia-game/gen_engine/issues/99)
- **Real player:** On the play seed the script, like the seed-2 bot, kept walking into the spike block next to its safe spot (five touches in three seconds after the respawn, `live-states/044` to `048`). The lanes are three tiles wide and visible, so a person should get through.
- **Real player (run 2):** Three spike touches at (6.7, 33.1), next to a three-tile lane; no death.
- **Severity / area:** minor / verify (with worldgen)
- **Evidence:** `botplay.md`, seed 2, low, mid and high: softlock at (31.3, 38.3), 5 deaths, 550 damage, "no progress for 90s". The replayed trace (`playtest.ts --seed 2 --trace`) shows the bot moving between (29.8, 39.0) and (32.5, 37.5) every half second, losing 10 hp a step, through the spike cells at x 29 to 32, y 36 to 37, while row 35 and column 33 of the room are free. The job's repair note "Adjusting the game (seed+3)" means the first world and two rerolls failed verification before the shipped seed passed. Players only meet seed 110167165 (the browser rebuilds the world from the spec's seed), where the room is crossed untouched.
- **Reproduce:** `pnpm --filter @gen/verify exec tsx scripts/playtest.ts <bundle.json> --seed 2 --log --balance '{"night_porter.damage":1.25}'`.
- **Expected:** the bot walks round the spikes; a hazard room keeps a clean lane the bot and a person can see.
- **First guess at the cause:** `packages/verify/src/dynamic/nav-top.ts` gives `Tile.Hazard` a path cost of 12, so the route may cross spikes, and the steering cuts the corner into them and is knocked back into the same cells (guess); the top_dungeon hazards beat in `packages/worldgen/src/top/beats.ts` scatters spikes near the exit on some seeds.
- **Why the build did not catch it:** it did, on other seeds, and rerolled; the rerolls hide a bot that cannot cross a passable room. No check reports "bot died repeatedly on a hazard with a free lane".

### hotel-heron-10: Mrs. Hale's first line advances the quest twice: "Find the Torn Glove" never shows, and the tracker asks to bring a glove the player does not have
- **GitHub:** [#35](https://github.com/tomavia-game/gen_engine/issues/35), [#70](https://github.com/tomavia-game/gen_engine/issues/70)
- **Real player:** Confirmed: talking to Mrs. Hale moves the tracker from "Talk to Mrs. Hale" straight to "Bring the Torn Glove to Lady Vane", and her line repeats its instruction (`live/009` to `011`).
- **Real player (run 2):** Seen again (`009`, `010`, `050`).
- **Severity / area:** minor / pipeline
- **Evidence:** `mrs_hale_talk` node `first` has `advance_quest find_the_pearls`; stage 1 is `talk mrs_hale`. Bot log at 2.0 s: "advanced: Pick up the Torn Glove in Guest Wing." then "advanced: Bring the Torn Glove to Lady Vane at the Lobby Fireplace" in the same tick. Her line itself repeats its instruction: "Find the Torn Glove at the Linen Closet. Inspector, find the Torn Glove in the Guest Wing. It will help you catch a lie."
- **Reproduce:** seed 110167165, talk to Mrs. Hale.
- **Expected:** one advance per conversation; the collect stage is shown.
- **First guess at the cause:** compile keeps an `advance_quest` in the dialogue of the person a `talk` stage names; the text pass prefixes the step line to a line that already said it (`templates.ts`, "Put an instruction at the front of a line").
- **Why the build did not catch it:** the guide still routes the bot to the glove; no check for "talk stage target's dialogue also advances the same quest".

### hotel-heron-11: The inspector is drawn as a goggled aviator with a wrench (the library's two detectives were in the shortlist), the owner and the actress are a princess and a queen, the birdwatcher a bearded fisherman; the title card copies the goggles and wrench
- **GitHub:** [#55](https://github.com/tomavia-game/gen_engine/issues/55), [#57](https://github.com/tomavia-game/gen_engine/issues/57), [#63](https://github.com/tomavia-game/gen_engine/issues/63)
- **Real player:** Confirmed: the title card's inspector wears flying goggles and holds a wrench (`live/002-title.png`), and the dialogue portraits are the princess and the queen. One correction: the -60 hue turns Lady Vane's hair pink and her gown green, so she is easy to tell from Mrs. Hale's blonde princess (`live-states/026`).
- **Real player (run 2):** Seen again: aviator inspector in the accusation portrait (`047`), bearded fisherman for Mrs. Oduya (`032`).
- **Severity / area:** major / pipeline (asset choice)
- **Evidence:** ![cast](img/hotel-heron-01-cast.webp) `player` (look "slim human inspector, long grey wool coat, red scarf, flat cap, notebook in hand") = `chr_sky_pilot`, an aviator girl with goggles and a wrench, text score 2.2; the slot's alternatives were `chr_m_detective` (trench coat) and `chr_detective` (deerstalker and magnifying glass). Mrs. Hale = `npc_princess` (pink dress, tiara); Lady Vane = `npc_queen` (crown, gown, hue -60): two blonde royals for an anxious hotel owner and an actress. Mrs. Oduya = `npc_fisherman`, a bearded man in a sou'wester. Dr. Pell = `npc_librarian` (`chr_m_doctor` was an alternative). The cast mixes chibi pictures (princess, queen, librarian, fisherman, baker) with adult-proportioned ones (captain, office worker). The title card ([img/hotel-heron-00-titlecard.webp](img/hotel-heron-00-titlecard.webp)) is a fine period hotel parlour with six guests, but its inspector wears flying goggles and holds a wrench beside the notebook: the player's sprite was its reference. The one generated sprite, the Bell Hound, is exactly what its tags say.
- **Reproduce:** `assets.json` slots `player`, `npc:*`; pictures in `library/character/`.
- **Expected:** a detective for the detective (the library has two), an adult woman for each woman, one style for one cast.
- **First guess at the cause:** `rankPool` in `packages/pipeline/src/assets/offline.ts` (role and kind bonuses outweigh look-tag relevance, as in cannery-row-06); the species and sex check in `figure.ts` does not catch "bearded man for Mrs."; the title-card prompt takes the chosen player sprite as its reference, so a wrong player pick spreads to the card (guess).
- **Why the build did not catch it:** the player slot scored 2.2, just over the "poor" line of 2; NPC slots are not flagged; the visual check was skipped.

### hotel-heron-12: The hotel is a medieval castle and a crypt: battlement walls for the front desk, safe and fireplace, cannons and helmets in the lobby, bone chest, bone portal and bone pressure plate in the cellar; the Torn Glove is a pair of claws and the Hot Cocoa a stew
- **GitHub:** [#55](https://github.com/tomavia-game/gen_engine/issues/55), [#58](https://github.com/tomavia-game/gen_engine/issues/58), [#59](https://github.com/tomavia-game/gen_engine/issues/59)
- **Real player:** Confirmed and wider than the landmarks: the whole Grand Lobby is a castle courtyard with cobbles, gatehouses with portcullises, round towers, flags, braziers, a cannon and a pool (`live-states/023-periodic.png`, [img](img/hotel-heron-04-lobby-castle.webp)). The Guest Wing's library set (parquet, banker's lamps, lecterns, a spiral staircase) reads well enough as a hotel.
- **Real player (run 2):** The Dining Room is a castle court too: gatehouse, portcullis, banners, armour, no table in view (`044` to `047`); the Ice Room is drawn with an armoury shelf and a pile of skulls (`043`).
- **Severity / area:** minor / pipeline (asset choice; assets for hotel interiors)
- **Evidence:** ![places](img/hotel-heron-02-places.webp) Regions use biomes `castle` (lobby, dining room), `library` (guest wing), `dungeon` (cellar). `landmark:front_desk`, `landmark:empty_safe`, `landmark:lobby_fireplace` = `prop_castle_battlement_wall` (stone wall with suits of armour); `prop:castle:rock` = Cannon, `prop:castle:small` = Dropped Helmet, `prop:castle:structure` = Castle Gate; `landmark:grandfather_clock` = Wood Checkpoint (a stone shrine); `landmark:ice_room` = Dungeon Crate; `landmark:cake_shelf` = Bone Pressure Plate; `object:frozen_pearls` = Bone Chest (opens full of gold); `object:dining_portal` "warm lit stairway up, red carpet" = Bone Portal (green swirl); `landmark:boathouse` = Watchtower; `item:torn_glove` "torn white satin evening glove" = Climbing Gloves with steel claws; `item:hot_cocoa` = Stew; `item:snow_globe` = Spirit Orb. `landmark:long_table` = Banquet Table fits.
- **Reproduce:** `assets.json`; `library/prop/castle/`, `library/prop/objects/`.
- **Expected:** hotel furniture (a desk, a safe, a fireplace, a clock, stairs) or at least nothing martial or skeletal.
- **First guess at the cause:** the library has no hotel or manor interior set; the model picks the nearest biome (`castle`), and object types draw from the biome's set (`objtype:*:dungeon` is the crypt set). Item ranking matched "glove" and "hot" on single words (same cause as cannery-row-07).
- **Why the build did not catch it:** landmarks and objects are not flagged unless their text score is below 2.

### hotel-heron-13: The sheet never asks about fighting or difficulty for a story adventure, and "no fighting" shipped as standard difficulty
- **GitHub:** [#100](https://github.com/tomavia-game/gen_engine/issues/100)
- **Severity / area:** minor / pipeline (design's question guidance)
- **Evidence:** `state.json` `answersNotOffered`: no question "combat", no question "difficulty". `spec.meta.difficulty: standard`, Cold Cellar difficulty 6, although the combat option "No fighting" implies `difficulty: relaxed` and the story_adventure recipe's difficulty is `relaxed`.
- **Reproduce:** intake of the prompt; `intake.json` questions.
- **Expected:** a creator can choose the difficulty of a story game; a game with no fighting defaults to relaxed.
- **First guess at the cause:** `designSheet` in `packages/design/src/onboarding.ts` takes the first `QUESTION_GUIDANCE` rule that lists the genre; for `story_adventure` that is the "Gentle words" rule (`skip: ["combat", "difficulty"]`), whatever the prompt says. `axesFromChoice` in `packages/pipeline/src/authoring/axes.ts` uses `choice.difficulty`, which always holds the axis fallback `standard`, so `implies.difficulty` from "No fighting" is never read (confirmed in code).
- **Why the build did not catch it:** the sheet's tests check that skipped questions are skipped.

### hotel-heron-14: No notice that this is at the edge of what the engine makes
- **GitHub:** [#101](https://github.com/tomavia-game/gen_engine/issues/101)
- **Severity / area:** minor / pipeline (intake)
- **Evidence:** `Job.notice` absent; the plan review promised "Accuse the wrong guest and the thief walks free" and "Each caught lie unlocks a new room", neither of which the engine builds here.
- **Reproduce:** intake of the prompt.
- **Expected:** a short notice like the tower-defense one: the engine makes this as a story adventure; questioning is talking and choosing, clues are items you hand over, there is no evidence board or deduction, and the ending is a win or a loss.
- **First guess at the cause:** `unsupportedRequest` in `packages/pipeline/src/stages/unsupported.ts` knows eight kinds (tower defense, match-3, cards, rhythm, racing, strategy, fighting, sports); mystery, detective and deduction are not among them, and the mechanism is all-or-nothing (it moves the genre), with no "partly supported" notice.
- **Why the build did not catch it:** nothing compares the prompt's verbs ("question", "catch in lies", "accuse") with what the brief could build.

### hotel-heron-15: The game is a minute and a half long; the sheet promised ten to fifteen
- **GitHub:** [#94](https://github.com/tomavia-game/gen_engine/issues/94)
- **Real player:** Not measured: neither run reached the ending.
- **Real player (run 2):** Measured: 189 s and 181 s for two full playthroughs, 2:46 on the end card; a reader taking every conversation would still be far under ten minutes.
- **Severity / area:** minor / pipeline
- **Evidence:** `meta.minutes: 14`, sheet "About ten to fifteen minutes"; all bots finish in 1:22 on the play seed, of which 0.9 s in the Dining Room. A person reading every line and walking without the guide's shortcuts will take longer, to be measured in the real player.
- **Reproduce:** `botplay.md`.
- **Expected:** the quest chain holds enough for the length asked (six guests questioned, a clue each).
- **First guess at the cause:** the main quest is eight stages with two cut (Holt's quest) and no side quests although `narrative: rich` promises them; compile does not compare the chain's expected length with `meta.minutes` (guess).
- **Why the build did not catch it:** `playtest.region_trivial` is an info note; no check compares the bot's time with the length asked.

### hotel-heron-16: Small text faults: two toasts for one lie, an Accuse Altar that does not exist, "Gather all six guests" with one guest in the room, Mrs. Hale "at the Front Desk" standing elsewhere, Mr. Bram hosting his own accusation
- **GitHub:** [#120](https://github.com/tomavia-game/gen_engine/issues/120)
- **Real player:** Confirmed: Mrs. Hale stands 4 tiles north of the start, not at the Front Desk (`live/008-quest_started.png`).
- **Real player (run 2):** Seen: Bram's "Accuse Altar by the Long Table" (`046`) with neither in view; the Dining Room banner "Gather all six guests" with Bram alone.
- **Severity / area:** polish / pipeline
- **Evidence:** "Lady Vane lied. Her door is open." (stage `then`) and "Lady Vane's lie is broken. Her room is open." (rule) in the same tick; Bram "Stand at the Accuse Altar by the Long Table" (the conversation happens wherever Bram stands; no altar object); Dining Room banner "Gather all six guests, then accuse the thief." (only Bram is in the room); intro "Talk to Mrs. Hale at the Front Desk." (Hale at 28.5, 34.5, the Front Desk at 12.5, 21.5); "Accuse Mr. Bram" is said to Mr. Bram.
- **Reproduce:** `inspect.md`; `buildWorld` anchors for `grand_lobby`.
- **Expected:** one toast; lines that match the room.
- **First guess at the cause:** model text; the text pass checks names, not places.
- **Why the build did not catch it:** no check matches "at the X" in a line against where the person stands.

### hotel-heron-17: An 18+ theme ("police") was found in a cosy detective story
- **GitHub:** [#121](https://github.com/tomavia-game/gen_engine/issues/121)
- **Severity / area:** polish / pipeline (intake)
- **Evidence:** `job.mature: { themes: ["police"], confirmed: false }` for a prompt with no police, only "an inspector"; the sheet will have asked the creator to confirm their age for it.
- **Reproduce:** intake of the prompt.
- **Expected:** no mature theme for a detective with no violence.
- **First guess at the cause:** `detectThemes` keyword backup or the intake model reading "inspector" as police (guess).
- **Why the build did not catch it:** nothing; it toned down nothing that was there.

### hotel-heron-18: An unarmed inspector is mauled at the cellar door: the Bell Hound, drawn as a friendly white dog, bites for 84 of 100 hp, and a person can only run
- **GitHub:** [#127](https://github.com/tomavia-game/gen_engine/issues/127)
- **Real player (run 2):** Run 2: 66 hp (11 bites) and 84 hp (14 bites) at the cellar door in the two playthroughs, by a script that walks round walls but does not dash; health on reaching the Ice Room 4/100 and 16/100.
- **Severity / area:** major / pipeline
- **Evidence:** ![hound](img/hotel-heron-06-hound-cellar-door.webp) `live-states/log.jsonl`: from tick 4487 to 5250 fourteen `player_hurt` of 6 hp each at (29.7, 13.1) to (24.7, 10.3), beside the Cold Cellar's door at (26, 7.5); the inspector enters the cellar with 16/100 hp (`040-area_cold_cellar.png`, one heart). The Bell Hound (`chaser`, toughness 2, speed 3) spawns at (30.5, 6.5), four tiles from the door every player must use. Its generated sprite is a fluffy, smiling white dog with a bell; nothing on screen says it attacks. The player has no weapon (`primary: no_weapon`), so the only answer is to dash past; the one warning is Dr. Pell's line two areas earlier. The bots took no damage because they dash. The prompt: "A detective mystery with no fighting at all."
- **Reproduce:** game `4gixj8nngmt8qhwy`, seed 110167165, `states/area-frozen_garden.json`; walk north to the cellar door without dashing.
- **Expected:** a no-fighting mystery has no chasers that bite, or only watchers that send the inspector back (caught snooping) without harm; at the least a hostile animal looks hostile and does not sit on the only way on.
- **First guess at the cause:** the story_adventure recipe's enemy mix ("light threat", `hopper`, `ambusher`, `flyer`) and the brief still give a combat-none game ambient enemies; worldgen places top_overworld enemies on the route, here next to the exit; contact damage is the normal enemy damage. Nothing turns "no fighting" into "no enemies that hurt" (guess).
- **Why the build did not catch it:** the checklist line "The player has no weapon and never fights" checks the player's weapon only; the bots dash and take no damage, so `playtest.region_trivial` even reports the regions as too easy.

### hotel-heron-19: A spike death in a top-view mystery is announced as "You fell", with a "Falls: 1" counter
- **GitHub:** [#134](https://github.com/tomavia-game/gen_engine/issues/134)
- **Severity / area:** polish / runtime
- **Evidence:** ![death](img/hotel-heron-07-death-spikes.webp) `live-states/043-death.png`: "You fell" over "The spikes knocked you down in the Cold Cellar. Go around the spikes, or dash over them.", "Try again", "Falls: 1". Nothing fell: the inspector, at 16 hp after the hound, touched spikes twice.
- **Reproduce:** `states/area-cold_cellar.json`, lose all health in the hazards room.
- **Expected:** a card that says what happened ("Knocked down", "You were hurt too badly") and counts tries, not falls, outside platformers.
- **First guess at the cause:** the death card's heading and counter are fixed strings from the side-view platformer (runtime HUD); the line under them is the game's own, and right.
- **Why the build did not catch it:** no check reads the runtime's own strings against the view.

### hotel-heron-20: Mrs. Hale's line never moves on: after both clues are handed over she still asks for the Torn Glove
- **GitHub:** [#138](https://github.com/tomavia-game/gen_engine/issues/138)
- **Real player (run 2):** Seen again in run 2 (`028`).
- **Severity / area:** minor / pipeline
- **Evidence:** ![hale](img/hotel-heron-08-hale-stale-line.webp) `live-states/030-dialogue.png` at 61.6 s: the Fake Pearl has just been handed over and the tracker says "Open Finch's Case in Guest Wing to get the Ledger Page", while Mrs. Hale says "Inspector, find the Torn Glove in the Guest Wing. Then show it to Lady Vane here in the Grand Lobby." `mrs_hale_talk` has three entries: `after` (quest done), `repeat` (flag `met_hale`, the glove line) and `first`. Every visit between the first and the end plays `repeat`, through stages 2 to 8.
- **Reproduce:** `states/area-grand_lobby.json`; hand Mrs. Hale the Fake Pearl.
- **Expected:** the quest giver's repeat line follows the quest's stage (a `quest` condition per stage, or the engine's own step line), and handing her the Fake Pearl, which proves the necklace was glass, gets a reaction.
- **First guess at the cause:** the model wrote one repeat node; the text pass checks that a giver's line gives an instruction, not that it is the current one (`stepsGivenBy` in `packages/pipeline/src/text/templates.ts` takes the first step); the card "npcs_change_with_progress" is in the recipe but not checked.
- **Why the build did not catch it:** no check compares a giver's repeat line with the stages it can be heard during.

### hotel-heron-21: The inspector and the person she talks to are drawn on top of each other
- **GitHub:** [#139](https://github.com/tomavia-game/gen_engine/issues/139)
- **Real player (run 2):** Seen again (`021`, `027`, `046`): in `027` the inspector is hidden entirely behind Mrs. Hale.
- **Severity / area:** polish / sim (with runtime)
- **Evidence:** `live/011-dialogue.png`, `live-states/026-dialogue.png`, `029-quest_advanced.png`, `036-quest_advanced.png`: during every conversation the inspector's sprite overlaps Mrs. Hale's or Lady Vane's, so the two faces merge.
- **Reproduce:** walk into Mrs. Hale and press E.
- **Expected:** NPCs block the player, or talking stops the player a step away.
- **First guess at the cause:** in top view NPCs do not collide with the player, and the interact range lets the player walk into them (guess; the script walks at the marker, which sits on the NPC).
- **Why the build did not catch it:** the bots do not look; the HUD overlap pass checks DOM boxes, not sprites.

### hotel-heron-22: The ending is one cut line: the narrator's verdict and the "Mr. Finch is caught" banner are covered by the end card in the tick they appear
- **GitHub:** new (part of what [#36](https://github.com/tomavia-game/gen_engine/issues/36) and [#65](https://github.com/tomavia-game/gen_engine/issues/65) describe; this is the runtime half)
- **Severity / area:** minor / pipeline (with runtime)
- **Evidence:** ![end](img/hotel-heron-11-end-card.webp) `live2/log.jsonl`, tick 11331 and again 10811: quest done, banner "Mr. Finch is caught. The pearls are home.", end "You named Mr. Case closed.", dialogue node (`right`: "Mr. Finch bows his head. The real pearls go back to Mrs. Hale. Case closed.") all in one tick. `058` and `059` (0.3 s later) show only the end card. The player never reads who was caught or whether the accusation was right; the only verdict on screen is "You named Mr. Case closed." under "VICTORY".
- **Reproduce:** `states/area-dining_room.json`; talk to Mr. Bram and choose.
- **Expected:** the verdict line plays and is dismissed, then the end card, whose text says who was named and whether rightly.
- **First guess at the cause:** the choice sets `accused`, the `choice` stage completes in the same `updateQuests` pass, and rule `finch_caught` (`quest_done`) fires `win` at once; the runtime shows the end screen as soon as `mode` is `won`, over an open dialogue. Compile could move `win` after the dialogue closes (a rule on the dialogue's end) or the runtime could hold the end card until the dialogue closes (guess).
- **Why the build did not catch it:** the bots do not read; no check flags a dialogue node that can only be reached in the tick the game ends.

### hotel-heron-23: The first win's end card vanished: about 0.3 sim seconds after winning the game was back on the title screen and was played again
- **GitHub:** new
- **Severity / area:** minor / runtime
- **Evidence:** `live2/log.jsonl`: win at tick 11331 (wall 702057 ms); the next beat, wall 704575 ms (2.5 s of wall time, about 0.3 s of sim), is `mode: "title"`, tick 30 (`048-quest_done.png` shows the title card). The script was pressing Enter to advance Bram's conversation, whose last node arrived in the same tick as the win (hotel-heron-22). The end screen's "Play again" is the focused button and `useMenu(ref, { active, guardMs: 800 })` in `EndScreen` (`packages/runtime/src/ui/screens/Menus.tsx`) accepts it after 800 ms of wall time.
- **Reproduce:** from `states/area-dining_room.json` in the browser, talk to Bram, choose, then keep pressing Enter as if to read on.
- **Expected:** a key press meant for a conversation never restarts the game; "Play again" needs a deliberate press after the card is fully shown (a longer guard, or no default focus on a destructive button).
- **First guess at the cause:** the guard is shorter than a person's (or a slow page's) reaction to a dialogue that was cut off by the win; Enter on the focused "Play again" calls `onRestart` (guess: the log records no key presses, so the exact key is inferred from the timing).
- **Why the build did not catch it:** nothing plays the end of a game in a browser before shipping.

### hotel-heron-24: The end card scores a no-fighting mystery like a fight: "DEFEATED 0", "DAMAGE DEALT 0", "DAMAGE TAKEN 84"
- **GitHub:** same defect class as [#134](https://github.com/tomavia-game/gen_engine/issues/134) (runtime strings made for action games)
- **Severity / area:** polish / runtime
- **Evidence:** `live2/059-ending_won.png`: TIME 2:46, DEFEATED 0, FALLS 0, DAMAGE DEALT 0, DAMAGE TAKEN 84, ITEMS 4. The player has no weapon; nothing could be defeated or damaged. Nothing about the case (clues found, guests questioned, the right person named) is shown.
- **Reproduce:** win the game.
- **Expected:** stats that fit the game (time, clues found, the accused) or only the time when the game has no fighting.
- **First guess at the cause:** `EndScreen` in `packages/runtime/src/ui/screens/Menus.tsx` shows one fixed list of six stats for every regional game.
- **Why the build did not catch it:** no check reads the runtime's own strings against the game.

## What worked well

- The plan review read the prompt well: six guests with a secret each, a culprit with a motive and a method, clues that point at people, and a culprit's room unlocked by proof. Had the game kept the plan, it would be close to what was asked.
- "No fighting" reached the player: no weapon, nothing to attack, no kills in any run.
- Six guests with names and voices ("darling inspector", "Grunt.", "dear Inspector"), and the right person is the jeweller with glass beads in his case.
- The title card: a warm, period hotel parlour in the snow with six guests round a tea table and a fire. Only the inspector's goggles and wrench are wrong.
- The generated Bell Hound sprite is exactly the shaggy white hound with a brass bell its tags describe.
- The engine's own guide line for each stage is clear and names the place ("Open Vane's Jewel Box in Guest Wing to get the Fake Pearl. Take the north exit from the Grand Lobby."), even where the model's stage line is vague.
- On the play seed the game cannot be lost by a bot: no deaths, no damage, every area crossed cleanly.
- In the real player: no console errors and no failed requests; the tracker's NEXT line and the distance marker always named the right thing; the Guest Wing's library set (parquet, banker's lamps, lecterns, a carpeted spiral staircase) and the snowy garden at dusk look good; the death card's own line ("Go around the spikes, or dash over them.") says exactly what to do.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | 3 of 3 on the play seed; 6 of 9 over seeds 110167165, 1, 2 (seed 2: all three softlock) |
| Bot: simulated minutes to finish (mid) | 1.4 (1:22) |
| Bot: falls (low / mid / high) | 0 / 0 / 0 on the play seed; 5 / 5 / 5 on seed 2 |
| Real player: full playthrough (continuous, fresh start, to the ending) | **Yes**, run 2 (`live2/`): won by play alone, no injected jump, in 181 sim seconds (the first time through the same run: 189 s; end card "TIME 2:46"). Run 1 stopped at the Torn Glove (script, since fixed); the stitched run reached the Cold Cellar over 4 jumps |
| Real player: sim minutes played, share reached without an injected jump | Run 2: about 6.2 sim minutes over two full playthroughs, 100% without a jump. Run 1: 2.5 minutes, stage 2 of 8. Stitched: 1.9 minutes, stage 7 of 8 with 4 jumps |
| Console errors / failed requests / HUD findings | 0 / 0 / 1 in every run (the quest title cut to "FIND THE LEDGER PAGE AT THE RO…" in the tracker) |
| Real player: deaths | Run 2: 0 (lowest health 4/100 after 66 hp of hound bites and 3 spike touches; 84 hp of bites the second time). Stitched run: 1 (hound 84 hp, then spikes) |
| Issues: blocker / major / minor / polish | 2 / 5 / 12 / 5 |
