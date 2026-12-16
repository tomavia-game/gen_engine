# Saltbound (`sunken-library`, round C)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/qvjzuvrpgpvj3tvi` (published, v1, "Edit game, 3 of 3 edits left") |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/qvjzuvrpgpvj3tvi/v1/bundle.json` |
| Job / game / seed | `h6wphp3yy2ges5bh` / `qvjzuvrpgpvj3tvi` / `371268831` |
| Kind | top view, 2D render, regional: `top_town` (Gull Landing) and three `top_dungeon` floors (library, underwater, crypt); sheet genre `dungeon_crawler` |
| Made | 2026-12-16 on the live Milestone 2 site, 03:18:34 to 03:22:01 UTC: 206 s from the job to done (the done page's dial: 2:40 after the plan), $1.02 (277,154 tokens in, 24,268 out, 4 images: title card, Binding Needle, Bone Folder, Blot Crawler) |
| Models | default |
| Data | `docs/study/2026-12-16/data/sunken-library/` (`config.json`, `intake.json`, `state.json`, `job.json`, `game.json`, `bundle.json`, `assets.json`, `timeline.jsonl`, `plan-0.json`, `inspect.md`, `botplay.md`, `web/` pages of the making, `live/`: the real player's `report.md` and `log.jsonl`) |

Config: `scripts/study/rounds/c/08-sunken-library.json`, the reference library's live proof: round B's The Drowned Archive (published, so a reference card) asked for again in other words. Round B's documents of the subject: `docs/study/2026-12-14/drowned-archive.md` (round A's game) and `docs/study/2026-12-14-b/drowned-archive.md` (round B's, game `ecdsffnywgtx937j`, the card this build found).

## The request

**Prompt.** A top-down dungeon game in a great library that sank under the sea long ago. I play a young bookbinder who wades through half-flooded reading rooms and stacks, fights ink creatures that crawl out of ruined books, pushes shelves and blocks to open the way, frees the trapped archivists one by one, and at the bottom faces the spirit of spilled ink that keeps the library under water.

**Sheet.** Intake's summary: "A young bookbinder wades through a sunken, half-flooded underwater library, fights ink creatures, pushes blocks to open paths" (cut without a full stop). Sent: genre `dungeon_crawler` (preselected), combat close (preselected), progression **gear** (preselected `abilities`; the sheet's own question "How should your bookbinder grow stronger as the library goes deeper?"), length standard, difficulty standard, narrative some, tone mysterious (all preselected), notes empty. Not offered: `view` and `structure` (the genre implies both). Controls: the arrow-keys preset ("Arrow keys: Move with the arrows; attacks on A, S and D."). 18+: not asked.

**Plan review.** Shown and approved as offered after 2 s (`plan-0.json`, `web/05-plan-0.webp`): "Saltbound", four places (Gull Landing, Salt Reading Rooms: "signature moment is Fenn's lamp draining the first hall", Sunken Shelves: "Tests swimming, dark water ambushes and held plates", Blot Cellar: "guarded rooms and pylon puzzles"), Nell Thimble, Sable, Odo, Fenn, Lune, Corvin ("The Head Archivist who secretly spilled the ink that woke the Great Blot"), five story parts, 15 minutes.

## How generation went

| Time (UTC) | Stage | Seconds | Notes shown |
|---|---|---|---|
| 03:18:34 | Reading your idea | 3.7 | |
| 03:18:39 to 03:19:20 | Designing the game (plan) | 38.2, then review 2.0, then 0.01 | "Writing the plan", "Plan ready", "Building the plan you approved" |
| 03:19:21 | Planning the world | 17.9 | Building the world |
| 03:19:40 | Writing, casting and painting | 24.4 | Writing dialogue, encounters and text; Checking the game's text |
| 03:19:40 | Choosing the art | **109.5** | Finding art (in parallel; the last stage to finish, 03:21:29) |
| 03:20:05 | Playtesting | 84.6 | Checking the game; Playing the game |
| 03:20:08 | Fixing what the playtest found | 80.4 | "Fixing 1 problems (round 1)", "(round 2)" (two model rounds: $0.89 to $1.02), "Adjusting the game (counts, bosses)", "(bosses, summons)", "Playtested" |
| 03:21:29 to 03:22:01 | Packaging | 26.5 | Final look (`needs_shots` at 03:21:30, 25.9 s); no screenshot was uploaded (below) |

The done page (`web/08-done.webp`) shows three boxes: what changed, "Built on games like it" (the reference check, below) and the playtest sentence: "Playtested for a balanced game: our test player (average skill), a simulated player that reacts later than a bot, makes mistakes and has a limited number of tries, beat The Great Blot on the first try and finished in about 11 minutes."

### `Job.changes`, line by line against the bundle

| Line | Mark | Evidence |
|---|---|---|
| 1. "The boss "The Great Blot" was made easier to make the game playable: it has less health and its attacks are softer." | **true** | The shipped boss sits at the floor: toughness 1, all eight attacks of its three phases power 1 and speed 1 (`spec.bosses[0]`), and the human check took its damage down further (`balance` `the_great_blot.damage` 0.77; `inspect.md` `human.balanced`: "outside its time window (won by 100% of seeds, usual try 2, 71.5s); now health x1, damage x0.77: won by 100%, usual try 1, 65.3s"). The "before" is not in any record, so "less health" can only be read from the floor it now sits at. No text left behind: the barks speak of blots, the shield and the slam, all of which are still there (the phase-2 shield is the rule banner "Smash the ink pylon" with the `blot_pylon` object). |
| (not listed) Ordinary foes made harder | **missing** | Auto-balance: `blot_crawler.damage` x1.25 and `quill_spitter.damage` x1.25 (`playtest.region_trivial`: the Salt Reading Rooms "cost the mid-skill bot almost nothing (0% health in 77s)"). A Quill Spitter shot or a Blot Crawler's touch does 12 of the hero's 100; four such hits ended the real player's life after the pit (addition to #48). |

Nothing was cut. What of the prompt did not arrive in full: half-flooded rooms (13 to 14 water tiles a floor; nothing drains, #105), archivists who are trapped and freed (Fenn waits at the floor's entrance, #106), shelves that are pushed (the named Heavy Shelf puzzle is never needed, c-sl-03).

## The reference proof

Source: `REFERENCES-LIVE.md` (the worker's log line) and `job.json` `reuse`: "Looked at 1 published game like this one.", "Used art that already worked there for 1 character or object.", "Used the same ground and scenery art for 66 parts of the world." (`games 1, art 1, sprites 0, combinations 0`). The check found The Drowned Archive (round B) at **0.90** (bar 0.62) among 13 cards, 3 compared, mode `art`.

### No name, text or story line came across

Every string of both specs compared (`spec` of this bundle against `docs/study/2026-12-14-b/bundles/drowned-archive.json`; ids, asset ids and key codes left out):

- **Names in `taken`** (what a card lets later games avoid: hero, title, places and landmarks, named people and bosses, quest titles): **none shared.** Nell Thimble against Wren; Saltbound against The Drowned Archive; Gull Landing, Salt Reading Rooms, Sunken Shelves, Blot Cellar against Inkwell Town, Upper Stacks, Drowned Stacks, Deep Vault; Sable, Odo, Fenn, Lune, Corvin against Mara, Tolly, Pell, Ivo, Dara; The Great Blot, Spirit of Spilled Ink against Ink Warden, Keeper of the Sealed Vault; landmarks (Library Stair, Fenn's Cell, Corvin's Desk ...) against (Archive Stair, Dara's Cell, Pell's Desk ...); quest titles all different.
- **Whole strings shared (11), all harmless:** the item name **"Brass Key"**; the upgrade text "You take less damage."; the checklist line "Enemies to fight or dodge across the game." (written by compile, `compile.ts`, not shown in play); sizes, key codes and an empty string.
- **Shared phrases, not copies:** "Reading Lamp" (round B: a checkpoint's name; here "Fenn's Reading Lamp", "Lune's Reading Lamp"); the boss's defeat line opens with the same four words, "The ink drains away." (round B: "...The Warden's Vault is open and the archive is free."; here: "...The water falls and the library rises into daylight."); a region banner of the same shape ("Drip Lurkers hide in the water." against "Ink Lurkers hide in the water."); "Restores (your) health right away. Buy it from <shopkeeper>." for the heal item. Paired names with one word in common: Cork Vest and Cork Boots (the swim item), Heavy Shelf and Heavy Bookcase, Sturdy and Tough Binding, Sharp Point and Sharp Nib, Lucky Page and Lucky Bookmark, Heart Ribbon and Heart Page, Tea Flask and Tea Cake, Ink Bottle Pylon and Inkwell Pylon.
- **Story:** the same skeleton because both prompts ask for it (a town above, three rescues, an ink boss at the bottom). One beat rhymes: round B's Mara "secretly sealed the vault", here Corvin "secretly spilled the ink that woke the Great Blot". No line, quest, dialogue or ending is the same.

None of this went through the reference pack: the mode is `art` (`combinations 0`), so no stage got a "Proven in similar games" block, and a pack carries no text in any mode (`docs/REFERENCES.md`, "What a card holds"). The echoes are the same model writing about the same subject. The taken-names block worked for what it covers; item and object names ("Brass Key", "Reading Lamp") and lines are outside it by design. **Within the rules.**

### "art 1, world 66": what it is in the bundle

- **art 1 = `item:brass_key`, the Brass Key's picture `itm_gear_key`.** Rebuilt with the pipeline's own functions (`buildReferenceCard` on round B's bundle, then `lookOverlap`, `attributesAgree` and the role and vocabulary match of `assets/reference.ts` `provenFor` against this spec's needs): two entity slots meet the bar, `enemy:blot_crawler` (round B's `enm_ink_blob`, 0.50 / 5 words; not counted, the slot ended as a generated sprite) and `item:brass_key` (round B's `itm_gear_key`, 0.53 / 4 words: "small brass key, round bow ..."), which is the slot's final asset. `counts()` counts only slots whose final asset is the proven one, so the "1" is the key.
- **world 66 = every world slot of the village, library and crypt sets.** 89 world slots in this bundle; 66 have round B's asset under the same key: terrain 9 (floor, path and wall of `village`, `library`, `crypt`), props 31, object types 17 (signs, doors, chests, checkpoints, the pressure plate, the push block, torch, pylon, switch, portal) and backdrops 9. The 23 that differ are the `underwater` set (the Sunken Shelves, a biome round B did not have), `prop:crypt:water` and a few object types. So Gull Landing is drawn as Inkwell Town (timbered houses, apple-tree rows; compare `img/sunken-library-02-first-frame.webp` with round B's `data/drowned-archive/live/006-first_play.webp`), the Salt Reading Rooms as the Upper Stacks (candlelit parquet, the arrow block, fireplace and green lamp; `img/sunken-library-03-plate-and-block.webp` against round B's `img/drowned-archive-04-*.webp`), the Blot Cellar as the Deep Vault. How many of the 66 the reference moved and how many the offline picker would have chosen anyway is not recorded (`preferWorld` records a slot whenever the proven asset is among its candidates).
- **Within `docs/REFERENCES.md`:** yes. Art reuse is "a proven library asset for an entity with the same role and vocabulary id whose look tags overlap enough"; world slots "prefer a proven choice among their own candidates"; no sprite was copied (`sprites 0`), no set-up offered. Neither path carries a name or a line. The creator was told in plain words. One thing a creator who knows round B's game would notice: two of four places look the same as there. That is what the rules allow, not a fault.
- **The hero did not come across.** Round B's hero slot was the Chef Hero (#176); the code keeps a good offline pick ahead of a proven one ("a chef that worked in a similar game must not lead the list for a librarian"). Here the hero is the library's Sky Pilot (below, addition to #176), chosen offline.

## Why the visual check uploaded no screenshot

`state.json` `shots: {asked: 1, uploaded: 0, status: []}`; `web/log.jsonl`: `shots-started` 200 at +316 ms; nothing else. `07-progress-shots.webp` shows "Taking test photographs of your game" at 96%, 2:11 of 6:00; `08-done.webp` shows the game ready 31 s later.

1. The page did its part: it loaded the draft and posted `/shots/started` 0.3 s after the ask, so the server's own wait became 90 s (`requestShots`, `packages/server/src/jobs/host.ts`; `SHOTS_LIMITS.slowWaitMs`).
2. The pipeline did not wait that long. `visualCheck` (`packages/pipeline/src/stages/visual.ts`) races `requestShots` against `visualWaitMs(run.deadline.remaining())` = the time left before the regional deadline (170 s from the plan's approval, 03:19:20) minus 15 s. The ask came 129.9 s after the approval, so about 40 s were left and the race was **25.1 s**. Art took 109.5 s and the two model repair rounds about 30 s, which is where the time went.
3. At +25.9 s the race was lost (`skipped: "client did not answer in time"`), the pipeline published, and the job went from `needs_shots` straight to `done`. The page's `ShotTaker` is rendered only while the job is `needs_shots` (`apps/web/components/make/JobFlow.tsx`), so it unmounted mid-render and its `send` returned on `!alive`: no upload, no 409, no console line. The same harness needed 23.4 to 39.6 s to render a draft today (paper-fox 23.4 s, tide-knight 30.6 s, dry-gulch 39.6 s), so 25 s was too short by the page's normal pace, not by a fault in it.
4. Nothing tells the creator that the check did not run. Addition to #185 (a third way the visual check is skipped without a word).

## What was asked against what was made

| Asked | Made | Verdict |
|---|---|---|
| Top-down dungeon game in a sunken library | Gull Landing (a dock town) above three dungeon floors: Salt Reading Rooms (library), Sunken Shelves (underwater), Blot Cellar (crypt) | has it |
| A young bookbinder | Nell Thimble, "young girl, leather apron, rolled sleeves, teal scarf, brass lantern on belt, long silver binding needle"; drawn as the library's **Sky Pilot** (an aviator girl with cap, goggles and a wrench, text score 2.6); the title card copies her ![title](img/sunken-library-01-title.webp) | weaker (addition to #176) |
| Wades through half-flooded reading rooms and stacks | 13 water tiles in the Salt Reading Rooms, 13 in the Sunken Shelves (the swim gate to the Blot Cellar), 14 in the Blot Cellar, of about 1,000 to 1,300 floor tiles each; the toasts "The water drains" change no tile | weaker (#105) |
| Fights ink creatures that crawl out of ruined books | Blot Crawler (generated: a black ink puddle with white eyes), Quill Spitter (a black crow), Drip Lurker (moray eel), Ink Pot, Smudge (ink blob), Spine Guard | has it |
| Pushes shelves and blocks to open the way | A generated block-and-plate room that holds a door to a chest with the Brass Key, and the model's own Heavy Shelf, Shelf Plate and Brass Key Chest behind it (the shelf drawn as a mushroom stump), never needed | has it, the shelf part hollow (c-sl-03) |
| Frees the trapped archivists one by one | Each "Free" is reaching an empty cell, then a talk; Fenn stands at the floor's entrance from the start; nobody moves | weaker (#106) |
| The spirit of spilled ink at the bottom | The Great Blot, Spirit of Spilled Ink, three phases with a pylon shield, drawn as round B's Ink Warden (a hooded ink spirit) | has it |
| Gear from a shop (sheet) | Odo's Bindery: Steel Needle 40, Waxed Thread 30, Tea Flask 10, Armour Apron 35 Gilt Leaf; each freed archivist gives 5 | has it |
| Standard length, standard difficulty | `meta.minutes` 15; bots 6:05 to 7:14; 55 of 57 bot deaths in the Blot Cellar, whose ordinary rooms the human check never judges | roughly (c-sl-02) |

## The first frame

![first frame](img/sunken-library-02-first-frame.webp)

`006-briefing` (the first frame with the HUD, before any key):

- **Who am I:** clear. The hero stands alone on the cobbled path between two rows of apple trees, the whole sprite visible, with a ground shadow. **Round B's #209** (the hero behind a boundary bush, only the hat showing) **is not seen here**; the issue is still open and this start has no plant south of the hero, so this is not proof of a fix.
- **Who to talk to:** not shown. The intro's second line said "Start in Gull Landing: talk to Sable at Sable's Lamp." and the region banner says the same, but Sable is off screen with no marker; the only marker is "the way to the Salt Reading Rooms 40 m" to the north, and the goal card's **FIRST** is "Push the block onto the pressure plate in the Salt Reading Rooms. Take the north exit from Gull Landing." The third tracker card "Talk to Sable at Gull Landing" sits below the main card. The real player followed the main card and never met Sable in 44 minutes (c-sl-01).
- **Where the goal text is:** plain and in two places: the "YOUR GOAL" card in the middle ("Free Fenn, Lune and Corvin, then defeat the Great Blot in the Blot Cellar.") and the tracker top right. Five hearts and the Gilt Leaf count top left, the move hint "Use Arrows to walk." top centre, roll (Shift) and Bone Folder (S) bottom right.

## Playthrough

### In Node with the bots

Source: `data/sunken-library/botplay.md` (three skills on the play seed and on seeds 1 and 2, the shipped balance).

| Seed | Low | Mid | High |
|---|---|---|---|
| 371268831 (play) | softlock 11:33, 16 deaths, at the boss | **won 6:26**, 6 deaths | **won 6:05**, 5 deaths |
| 1 | lost 9:17, 17 deaths, gave up on the boss | won 6:50, 7 deaths | won 7:14, 6 deaths |
| 2 | timeout 22:30, Salt Reading Rooms puzzle | timeout, same place | timeout, same place |

- **Gull Landing, Salt Reading Rooms, Sunken Shelves:** 0 to 48 damage, no death except two low-skill ones in the Sunken Shelves (verify warns `playtest.opening_hard` for them).
- **The Blot Cellar is the wall:** 55 of the 57 deaths of all runs (37 in combat rooms, 13 in the miniboss room, 5 at the boss), nearly all to Spine Guards (shielded, toughness 4, power 4, not touched by auto-balance). On the play seed the mid bot falls six times and the high bot five times before the boss, losing 695% and 660% of a health bar there. Every one of these deaths shows the game's lose text "The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board ..." though no boss is near (addition to #134).
- **The puzzle, solved the intended way:** the mid bot's trace (`traces/mid-s371268831.jsonl`): it pushes the arrow block onto the generated plate (7.5 to 40 s), opens the chest at 41,20.5 for the Brass Key (43 s), walks through Fenn's Cell Door to the cell at 27.5,6.5 (48 s), and then walks back to 9,44 to talk to Fenn, who never was in the cell (61 s). It never touches the Heavy Shelf or the Brass Key Chest.
- **Seed 2:** all three skills stand for 22 minutes at the Salt Reading Rooms' generated plate ("blocked by flag salt_reading_rooms_seal_4, key brass_key"). Another world of this spec, not met by a player of this game; not read further.
- **Verify now, full:** ok, 0 errors; one of its four mid runs softlocks at the boss (100.8 s, "no progress for 90s"); warnings `flag.never_set` `chose_forgive`, `rule.never_fires` `forgive_corvin_heal` and three `flag.unused` (Corvin's choice, below).

**The boss (question 4).** The bots: on the play seed, mid won on the first attempt (66.1 s, 40% of health lost) and high on the first (72.9 s, 33%); on seed 1 mid and high needed two attempts (50.1 s, 53%; 46 s, 13%); low lost on both (2 and 3 attempts, 100% each). The build's average-player profile (`bundle.human`): won by every seed, first try on 67%, 65.3 s, **86%** of its health lost, verdict ok. The real player never reached the Blot Cellar, so there are **no boss touches**: `node scripts/study/live/fights.mjs study-runs/c/live/sunken-library` lists one death and ten hits, none from the boss.

### In the real player

One continuous run on the live page, guide mode, 640x360, the creator's arrow-key layout, no injected jump: 45 wall minutes, **2,667 sim seconds**, 300 frames (`data/sunken-library/live/`). 0 console errors, 0 failed requests, 0 HUD findings. Quest stages passed: **0**. Deaths 1, hazard touches 6, stuck points 0 (the script never stood still; it went round in a loop).

| Sim s | Frame | What happened |
|---|---|---|
| 3.8 | `002-title` | Title card: a white-haired girl in an aviator cap and goggles with a wrench before a misty sunken library with lit obelisks and an ink-tentacle shape in the arches ![title](img/sunken-library-01-title.webp). Tagline, goal, synopsis; the play-data notice on top. |
| 5.9 to 9.8 | `003` to `005` | Three intro lines: the goal; "Start in Gull Landing: talk to Sable at Sable's Lamp. Then reach Fenn's Cell in the Salt Reading Rooms."; "Each archivist you free lights a lamp and drains the water." |
| 11.9 | `006-briefing` | The first frame (above). |
| 15.6 to 21 | `008` to `011` | Three quests start at once: "Talk to Sable" (side), "Free the Three Archivists" (main), "Find 3 Gilt Leaf for Odo" (side). The script follows the main card north. |
| 29.9 | `012` | The Salt Reading Rooms: candlelit parquet, red armchairs, a fireplace (round B's library set). Guide: "Push the block onto the pressure plate in the Salt Reading Rooms." with the how-line "A door on the way opens while its pressure plate is held down." and the marker "the pressure plate 35 m". |
| 37 | (log) | Hint "Press E to talk to Fenn.": Fenn stands in the west rooms near the entrance (9.5,47.5), not in his cell. |
| 40.2 to 50.6 | `014` to `019` | The script's walker steps six times into a two-tile pit at 10,37 on its way to the plate (10 damage each, put back at 9,38.2), 100 to 40 health ![pit](img/sunken-library-06-pit.webp). |
| 52 to 61.6 | `020` to `022` | The first sealed room: Blot Crawlers and Quill Spitters (black crows). The guide shows "Clear the room: the doors open when every enemy is down." ![fight](img/sunken-library-07-first-fight.webp). It kills a crawler and a spitter; three spitter shots and one crawler touch (12 each, after the x1.25) take the last 40. Card: "A Quill Spitter knocked you down in the Salt Reading Rooms. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can." with Try again ![card](img/sunken-library-08-death-card.webp). |
| 63 to 82 | `023` to `026` | Respawn at the floor's entrance, the last spitter dies (a Gilt Leaf and a Tea Flask drop), the marker leads to the plate's room. |
| 82 to 89 | `026`, `027` | The plate (a round stone slab) in the room's top-left corner, the arrow block in the middle, a sign "The way on answers to something in this room." ![plate and block](img/sunken-library-03-plate-and-block.webp). The script walks onto the plate; door `o13` opens, and in the same moment the guide changes to "Open the chest in the Salt Reading Rooms to get the Brass Key." (how-line "Fenn's Cell Door needs the Brass Key.") with "the chest 20 m" ![on the plate](img/sunken-library-04-on-plate-guide-moves-on.webp). |
| 89 to 2,667 | `028` to `300` | It walks toward the chest, steps off the plate, the door shuts, the guide goes back to "Push the block ...", it walks back onto the plate. **1,521 on/off pairs** of `salt_reading_rooms_pressure_plate_o3` and of `salt_reading_rooms_door_o13`; **481 trips to "the pressure plate"** (21.5,18.5), all reached, **234 toward "the chest"** (41.5,20.5), none reached; not one step toward the block (28.5,22.5). The last frame at 2,667 s is the first again ![2667 s](img/sunken-library-05-still-at-plate-2667s.webp). |

### What the script did for 44 minutes, and whose fault it is

**The guide's, then the script's: round B's #181, unchanged.** The game's guide step for a block-and-plate puzzle marks the plate, not the block, and treats the step as done while anything stands on the hold plate, the player included; so standing on it jumps the guide to the chest beyond a door that shuts as soon as the player walks toward it. The script follows the marker and never reads "block"; it cannot leave that loop. The numbers are round B's again, at three times the length (round B: 247 pairs in 948 s; here 1,521 in 2,667 s), in the same tile set and with the same arrow block.

A person reads "Push the block onto the pressure plate", sees the arrow block seven tiles from the plate in the same room, and pushes it; the bots do exactly that in 33 s. So a person is not stuck here for 44 minutes, but the game points them at the wrong thing and then tells them a step is done that is not. The one in-world help, the puzzle sign, says only "The way on answers to something in this room." (c-sl-04).

The first minute is the script's: it walks into the same pit six times (its walker cuts the corner by the pit; a person sees a black hole in the floor, `img/sunken-library-06-pit.webp`), and it fights the crawlers and the spitter in place, as in paper-fox. The pit took 60 of the 100; the card names only the Quill Spitter (#134, known). Not a game fault worth an issue.

## Round B's issues for this subject

| Issue | Here | Evidence |
|---|---|---|
| #181 the plate step marks the plate and moves on | **still there** | the run above; addition |
| #105 no water where the library is drowned | **still there, smaller** | 13 / 13 / 14 water tiles on the three floors (round B: 13 / 0 / 0); the Sunken Shelves' water now carries a real swim gate (Cork Vest from Lune), so the vest is needed; but "half-flooded" is about 1% of the floor, and the three "drains the water" promises (intro, the main quest's description, Fenn's toast "The water drains", the win "dry again") change no tile; addition |
| #106 rescue as a conversation | **still there, in a new form** | each "Free X in X's Cell" is a `reach` of the cell's landmark, then "Talk to X"; Fenn stands at 9.5,47.5 by the entrance from the start (the `npc` beat), while his cell (27.5,6.5) behind the Brass Key door is empty; the bot walks back 40 tiles to talk to him; nobody goes anywhere afterwards; addition |
| #176 hero drawn as a cook | **changed, not fixed** | the cook is gone (still an alternate), the bookbinder is now the Sky Pilot aviator with a wrench (text 2.6 against a needle, apron and lantern); round B's Archive Librarian (apron, brass lantern) is not among the alternates; addition |
| #177 library pictures replaced under old names | **not exercised** | `chr_chef` is not drawn; the Sky Pilot's frames cut cleanly in every frame of the run |
| #192 the water edit refused | **not exercised** | no edit was made to this game (the config's edit, "Make the ink spirit at the end a little easier.", has not been run) |
| #209 hero behind a bush at the start | **not seen** | first frame above; the issue is open, this start is clear |

## Issues

Severity and area as in the template. Keys in `issues-c.json` (new, `c-sl-NN`) and `issues-c-additions.json` (existing issues).

### c-sl-01: the intro says to talk to Sable first; the goal card's first step and the marker skip her
- **GitHub:** [#259](https://github.com/tomavia-game/gen_engine/issues/259)
- **Severity / area:** minor / pipeline (with the sim's guide). Owner L.
- **Evidence:** intro line 2 "Start in Gull Landing: talk to Sable at Sable's Lamp. Then reach Fenn's Cell in the Salt Reading Rooms."; banner "Gull Landing: talk to Sable at Sable's Lamp. Odo sells gear."; goal card "FIRST Push the block onto the pressure plate in the Salt Reading Rooms. Take the north exit from Gull Landing." and the only marker "the way to the Salt Reading Rooms" (`img/sunken-library-02-first-frame.webp`). `quests`: `meet_sable` is a side quest that starts by itself; the main quest `free_archivists` starts at "reach fenns_cell". The real player never met Sable in 2,667 s; Sable's reward (a Tea Flask) and her tip "Back up and stab Blot Crawlers" were never had.
- **Reproduce:** game `qvjzuvrpgpvj3tvi`, seed 371268831; start and read the goal card.
- **Expected:** the person the intro sends the player to first is the first step of the main quest (or the guide's FIRST), with the marker on her; or the intro does not say "Start ... talk to Sable".
- **First guess at the cause:** the brief writes "meet the mentor" as its own side quest; the guide's first step comes from the main quest only (`packages/sim/src/guide/`), and nothing compares the intro's first instruction with it.
- **Why the build did not catch it:** the comprehension tester reads the intro and the first conversation, not the first marker; the bots go straight to the main quest's target.

### c-sl-02: the human check never judges the boss's region: the Blot Cellar's guarded rooms kill the mid and high bots five or six times and ship as "balanced"
- **GitHub:** [#260](https://github.com/tomavia-game/gen_engine/issues/260)
- **Severity / area:** major / verify. Owner G. Related: #222 (a "balanced" game ships with a region its own bots nearly die in; the ladder softened the boss instead).
- **Evidence:** `botplay.md`: 55 of 57 deaths over nine runs are in the Blot Cellar, 50 of them in its combat and miniboss rooms (Spine Guards: shielded, toughness 4, power 4); on the play seed mid 6 and high 5 deaths before the boss. `bundle.human.regions` lists Gull Landing, Salt Reading Rooms and Sunken Shelves only; the Blot Cellar, which holds the boss, has no verdict. In `packages/verify/src/dynamic/human/stage.ts` the region pass reads `if (!reg || reg.boss) continue;` (confirmed in code): a region with a boss is judged only by its boss fight. The creator was told "beat The Great Blot on the first try and finished in about 11 minutes"; the build eased the boss (toughness 1, damage x0.77) and left the Spine Guards as written.
- **Reproduce:** `docs/study/2026-12-16/data/sunken-library/bundle.json`, seed 371268831; `scripts/study/botplay.ts` on the run folder, or the human stage on the bundle.
- **Expected:** the ordinary rooms of a boss's region are judged like any region (falls before the boss fight counted as the region's), and eased when they pass `regionFalls` for the difficulty.
- **Why the build did not catch it:** the skip above; the mid bot's six falls are not an error for verify (`verdict` counts a won run).

### c-sl-03: two Brass Key puzzles on one floor: the generated block-and-plate room comes first, so the model's "push the shelf" puzzle is never needed, and its shelf is a mushroom stump
- **GitHub:** [#261](https://github.com/tomavia-game/gen_engine/issues/261)
- **Severity / area:** minor / worldgen (with compile). Owner L.
- **Evidence:** world of seed 371268831, Salt Reading Rooms: the `puzzle` beat's own push block `o4` (28.5,22.5), plate `o3` (21.5,18.5, flag `salt_reading_rooms_seal_4`), door `o13` and chest `o5` (41.5,20.5, item `brass_key`); behind that door, the model's `heavy_shelf` (41.5,22.5), `brass_key_chest` (44.5,22.5, item `brass_key`, gated by flag `shelf_plate_held`) and `shelf_plate` (50.5,22.5), with the chest on the straight line between the shelf and its plate. The mid bot takes the key from `o5` and never touches the shelf (trace above). `assets.json`: `object:heavy_shelf` is `prop_autumn_woods_mushroom_stump` (round B's named bookcase was a Heavy Bookcase). The prompt's "pushes shelves and blocks to open the way" is thereby one block; the brief's checklist "push shelves onto plates to open doors" passes.
- **Expected:** a region whose model objects already make a push puzzle for an item gets no second generated puzzle that hands out the same item; or the generated puzzle uses the model's block, plate and chest. The named shelf is drawn as a shelf or bookcase.
- **First guess at the cause (guess):** the `puzzle` beat in `packages/worldgen/src/top/beats.ts` places its own block, plate, door and a chest with the region's key item whether or not the spec's objects already hold a puzzle for that key.
- **Why the build did not catch it:** the solver needs one way to the key; a second, never-needed puzzle is not an error; no check asks whether a named object is ever used.

### c-sl-04: the puzzle room's sign says "The way on answers to something in this room."
- **GitHub:** [#262](https://github.com/tomavia-game/gen_engine/issues/262)
- **Severity / area:** minor / worldgen (text). Owner L.
- **Evidence:** sign `salt_reading_rooms_sign_o2` (26.5,23.5) in the plate room (`img/sunken-library-03-plate-and-block.webp`); the text is the engine's fallback in `packages/worldgen/src/top/beats.ts` (`c.hint("puzzle") ?? "The way on answers to something in this room."`). It is the one in-world help at the puzzle where the guide marks the wrong object (#181), and it says nothing a player can do. The repo's rule: "Never add mood-only or cryptic lines where the player needs an instruction."
- **Expected:** the fallback says what to do with what is in the room: "Push the block onto the plate to open the door."
- **Why the build did not catch it:** `plainTextIssues` reads the model's text; the engine's own fallback lines are not checked.

### Additions to existing issues

- **#181** (the plate step marks the plate and moves on): the same fault in round C on the Milestone 2 site, in a game made from the same subject: 2,667 sim s of one run, 1,521 plate on/off pairs, 481 trips to the plate and 234 toward the chest, none toward the block; the bots solve it in 33 s.
- **#185** (the visual check is skipped without a word): a third way. The page posted `/shots/started` at +316 ms, so the server would wait 90 s, but `visualCheck` raced `requestShots` against `visualWaitMs(run.deadline.remaining())` = 25.1 s (the regional deadline less 15 s; 129.9 s of it were gone at the ask, after 109.5 s of art and two model repair rounds); the job went `needs_shots` to `done` at +25.9 s, `ShotTaker` unmounted while rendering and sent nothing, so there is not even a 409.
- **#176** (the hero pick does not fit): the bookbinder is now the Sky Pilot (aviator cap, goggles, wrench; text 2.6) instead of a cook; `chr_chef` is still the third alternate; the Archive Librarian (apron, brass lantern, the round B portrait) is not among the alternates. The title card copies the aviator.
- **#105** (no water where it is drowned): 13 / 13 / 14 water tiles on the three floors, a real swim gate now; the four "drains the water" promises change no tile.
- **#106** (rescue is a conversation): "Free Fenn in Fenn's Cell" is reaching an empty cell; Fenn stands at the entrance from the start; the bot walks 40 tiles back to talk to him.
- **#50** (text promises what the game lacks): Corvin's choice. "Forgive Corvin" sets `chose_forgive_corvin`, but the rule that heals ("In the fight with the Great Blot, I will heal you once.") reads `chose_forgive`, which nothing sets; the rule `blame_corvin_leaf` fires when `chose_forgive` is not set, that is always, so forgiving him also gives his 10 Gilt Leaf with the toast "You take Corvin's Gilt Leaf." Verify warned (`flag.never_set`, `rule.never_fires`) and the game shipped. Also "Fenn's Reading Lamp is lit. The water drains." and the win "dry again" with no water drained.
- **#48** (Job.changes incomplete): Blot Crawler and Quill Spitter damage x1.25 by auto-balance, not told.
- **#134** (the knockout card): every death in the Blot Cellar's ordinary rooms (50 of the bots' 57) shows the lose text "The Great Blot overwhelmed you ..." though a Spine Guard did it, as in round B's Deep Vault.

Not re-filed: the body-contact rule (known), #135, #146.

**For the study harness (not a game issue):** the walker should treat a pit as a wall when it plans a route, and, when a guide step changes the moment the player arrives and changes back when the player leaves, stop and look for the object the step names (here the block).

## What worked well

- The reference proof holds: the check found round B's game at 0.90, took pictures and scenery only, and no name the card protects came across; the creator was told what was reused in plain lines.
- The tile set fits the prompt: a candlelit library, an underwater floor with kelp, a crypt; a generated ink-puddle crawler with white eyes, a hooded ink spirit for the boss.
- The goal is plain on the title, the goal card and the tracker; the sealed-room line "Clear the room: the doors open when every enemy is down." shows where #135 was.
- The arrow-keys layout reached every card and the hint lines ("Use Arrows to walk.", "Press A to thrust with the Binding Needle.").
- The swim gate gives the Cork Vest a real use this time.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high (play seed) | softlock / won / won; 4 of 9 over three seeds (all three timed out on seed 2, another world of this spec) |
| Bot: simulated minutes to finish (mid, play seed) | 6:26 |
| Bot: deaths (low / mid / high, play seed) | 16 / 6 / 5; 55 of 57 over all runs in the Blot Cellar |
| Boss first try (bots) | play seed: mid and high first try (40%, 33% lost); seed 1: second try; low lost |
| Real player: sim minutes played, share reached without an injected jump | 44.5 (2,667 s), no injected jump; 0 of 6 main stages; never left the Salt Reading Rooms |
| Real player: deaths / hazard touches / boss reached | 1 / 6 (a pit) / no |
| Console errors / failed requests / HUD findings | 0 / 0 / 0 |
| Visual check | asked 1, started at +0.3 s, uploaded 0 (the pipeline's 25 s race) |
| Reference reuse | closest The Drowned Archive 0.90; art 1 (`item:brass_key`), world 66 (village, library, crypt sets), sprites 0, set-ups 0 |
| Issues | 0 blocker, 1 major, 3 minor new (c-sl-01 to c-sl-04); additions to #181, #185, #176, #105, #106, #50, #48, #134 |

## Edits on Milestone 2b (the lead's machine, 16 Dec 07:24 to 07:31 UTC)

Records: `data/sunken-library/revisions.json`, pictures `data/sunken-library/web/rev*.webp`.

| # | Request | Outcome | Time, cost | Change list | Check |
|---|---|---|---|---|---|
| 1 | "Make the ink spirit at the end a little easier." | published v2 | 54 s, $0.001 | "The Great Blot is easier to beat." plus the playtest line ("beat The Great Blot on the first…") | `data/sunken-library/bundle-v2.json` against `bundle.json`: not yet diffed by the study (no new study work was asked); the request is the kind the round B checks found made right when it touches only the boss |
