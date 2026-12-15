# The Drowned Archive (`drowned-archive`, round B)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/ecdsffnywgtx937j` (published, v1) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/ecdsffnywgtx937j/v1/bundle.json` |
| Job / game / seed | `zaydchy23zt958qy` / `ecdsffnywgtx937j` / `361983706` |
| Kind | top view, 2D render, regional (`top_town` and three `top_dungeon` regions), sheet genre `dungeon_crawler` |
| Made | 2026-12-14, 13:16:11 to 13:18:49 UTC through the site's pages (Milestone 1 build), 149 s of build, $0.56 (247,711 in, 21,880 out, 3 images: title card, Seal Knight, Blotter) |
| Models | default |
| Data | `docs/study/2026-12-14-b/data/drowned-archive/` (config, job, game, assets, timeline, bundle, `web/` pages, `botplay.md`, `inspect.md`, `live/`) |

## The request

**Prompt** (round A's, unchanged). A top-down dungeon adventure. I am a young librarian with a lantern who goes down into the flooded archive under my town: push bookcases onto floor plates, find brass keys, buy lantern oil and a better quill-sword from the shop in town, rescue three lost scribes, and defeat the Ink Warden in the deepest vault.

**Sheet.** Intake summary: "A young librarian with a lantern explores a flooded town archive from above, pushing bookcases onto plates, finding keys, buying supplies, rescuing scribes and beating a boss in the deepest vault." Answers sent equal the sheet's defaults: dungeon_crawler, close combat, gear and a shop, standard length, **standard difficulty**, some story, mysterious. Not offered: `view` and `structure` (the genre implies both). Controls edited on the sheet: the left-handed preset (move I J K L) and Use item rebound to E; the site confirmed "Left-handed, 1 change". Model: default. 18+: not asked.

**Plan review.** Shown and approved as offered (round 0, no change): four places (Inkwell Town, Upper Stacks, Drowned Stacks, Deep Vault), Wren, Mara (who "secretly sealed the vault"), Tolly the lamp seller "who stocks new gear each time a scribe comes home", Pell, Ivo, Dara, six story parts, 14 minutes. The config's later revision ("Add more water to the lower floors and one more bookcase puzzle before the last vault") had not been applied when this game was studied: the game is v1 and the page still offers "3 of 3 edits left".

## How generation went

| Stage | Seconds | Notes shown to the creator |
|---|---|---|
| Reading your idea | 3.9 | |
| Designing the game (plan) | 36 until the plan was shown, then 0 | "Writing the plan"; "Building the plan you approved" |
| Planning the world | 12.7 | Building the world |
| Writing, casting and painting | 19.0 | Writing dialogue, encounters and text; Checking the game's text |
| Choosing the art | 46.7 | Finding art |
| Playtesting | 27.0 | Checking the game; Playing the game |
| Fixing what the playtest found | 26.5 | Fixing 1 problems (round 1); Adjusting the game (seed+1); Playtested |
| Packaging | 31.9 | Final look (`needs_shots` 13:17:58 to 13:18:25) |

`Job.changes`: none. No ladder step ran (only one other world seed), so unlike round A nothing was cut.

## Round B extras

### 1. Difficulty: asked, shown, felt
- Asked: `standard` (config and sheet). The job, the game record and the play page all say standard: `game.json` `difficulty: standard`, the page badge reads **BALANCED** next to the title, the playtest line says "a balanced game".
- Shipped balance: every ordinary enemy's damage x1.25 (Ink Blot, Page Moth, Bookend Guard, Ink Lurker, Inkwell Nest); the boss untouched.
- Feel, from the bots on the play page's seed: low skill loses (4 deaths, gave up at the Ink Warden), mid wins with 2 deaths, high wins with none; 14 deaths over 9 runs, 12 of them in the Deep Vault. The first two floors cost the mid bot almost nothing (verify `playtest.region_trivial` for both), the Deep Vault is a sharp step. That is a fair "standard" overall, with the whole challenge stacked at the end.
- The real player never got past the first puzzle (below), so it took only 21 damage from two Ink Blots and a Page Moth and cannot say how the fights feel.

### 2. Deaths
**Bots** (`botplay.md`; times are bot sim time):

| Run | Time | Place | Cause (last hit) | Card shown |
|---|---|---|---|---|
| play seed, low | 1:35 | Drowned Stacks, combat room | Ink Lurker | "An Ink Lurker knocked you down in the Drowned Stacks..." |
| play seed, low | 3:03 | Deep Vault, combat room | Seal Knight | "The Ink Warden overwhelmed you..." |
| play seed, low | 4:13 | Deep Vault, boss room | Ink Warden shockwave | "The Ink Warden overwhelmed you..." |
| play seed, low | 5:09 | Deep Vault, boss room | Ink Warden shot | same |
| play seed, mid | 2:12 | Deep Vault, combat room by the switch | Seal Knight | "The Ink Warden overwhelmed you..." |
| play seed, mid | 3:16 | Deep Vault, boss room | Ink Warden shot | same |
| seed 1, low | 2:50 | Deep Vault, combat room | Ink Lurker | "The Ink Warden overwhelmed you..." |
| seed 1, low | 4:03 | Deep Vault, boss room | explosion zone | same |
| seed 1, low | 4:43 | Deep Vault, boss room | shockwave | same |
| seed 1, high | 2:47 | Deep Vault | nothing near (a hazard or a status) | same |
| seed 2, low | 2:29 | Deep Vault, combat room | shockwave | same |
| seed 2, low | 3:16 | Deep Vault, combat room | Ink Lurker | same |
| seed 2, low | 4:42 | Deep Vault, boss room | fire pool | same |
| seed 2, mid | 3:10 | Deep Vault, boss room | Ink Warden shot | same |

Every death in the Deep Vault shows the game's lose text, "The Ink Warden overwhelmed you. Bomb the inkwell pylons...", even when a Seal Knight or an Ink Lurker in an ordinary room did it (the Drowned Stacks death gets the specific card). See the comment on #134.

**Real player:** no death in 948 sim seconds.

### 3. The boss
- **Bots:** first try at high skill on every seed (41.5 to 66.5 s, losing 8 to 31% of health) and at mid on seed 1 (47.9 s, 62%); mid needed a second try on the play seed (33.8 s, 0% lost on the winning try) and on seed 2 (58.7 s, 39%); low lost (3 tries, 100% each) on the play seed and seed 1, and won at the second try on seed 2.
- **Real player:** never reached the boss, so there is no boss-touch line.

### 4. Visual check and reused art
- **Visual check: it ran.** The page asked for screenshots once (13:17:58) and the made page uploaded one (status 200, 26 s after the ask); `state.json` `shots: {asked: 1, uploaded: 1}`.
- **Reused reference art: none.** The three generated pictures are this game's own (`games/ecdsffnywgtx937j/a/…`), everything else is from the shared library. The library now holds pictures round A lacked, and this game uses them: Ink Warden (`bos_ink_warden`, a hooded ink spirit with a quill), Archive Librarian (`chr_archive_librarian`), Heavy Bookcase (`prop_heavy_bookcase`), Young Scribe and Scribe Woman.

### 5. The build's playtest sentence
> "Playtested for a balanced game: our average player beat Ink Warden on the first try and finished in about 7 minutes."

It matches the study's bots in part. The high-skill bot did beat the Warden on the first try every time, but the mid bot needed two tries on the play page's seed and on seed 2. The bots finish in 3:19 to 5:58 of sim time. A bot plays faster than a person, so 7 minutes for a person is plausible, but the real player was stopped 16 minutes in at the first puzzle. The sentence also drops the article ("beat Ink Warden").

### 6. Against round A's game from the same prompt
Round A's doc: `docs/study/2026-12-14/drowned-archive.md`.

| Round A finding | GitHub | Round B |
|---|---|---|
| 01 Talking to Maren, Ivo and Wren passes two stages; won in 76 s without meeting the boss | #35 | **Fixed.** No conversation carries `advance_quest`. In the real player, talking to Mara moves the main quest one stage, to Pell (`live/009`). Every winning bot run fights the Ink Warden. |
| 02 The Warden was never fought, so it was never balanced | #54 | **Fixed for this game.** The build played the fight (the playtest sentence) and the bots fight it in every run. |
| 03 The ladder opened every lock and cut the puzzle; keys to nothing | #67 | **Fixed.** No ladder step ran. Brass-key doors (`hall_door`, `raft_door`), the Vault Key door, plate- and switch-held doors and ability gates (light, swim) are all in the world. |
| 04 The flooded archive has no water | #105 | **Still shows.** 13 water tiles in the Upper Stacks, 0 in the Drowned Stacks and the Deep Vault. The swim gate is a door (`drowned_stacks_door_o1`, gate `ability swim`). The banner still says "Ink Lurkers hide in the water". |
| 05 The better quill-sword costs 60 pennies in an 11-penny game | #86 | **Changed, not fixed.** Tolly sells only Tea Cakes (4) and Inkpot Bombs (40). The Steel Quill is now one of Pell's two thank-you gifts and Lantern Oil is handed over by a rule, so the prompt's "buy lantern oil and a better quill-sword from the shop" is not in the game. |
| 06 Promises that do nothing | #50 | **Still shows, new instances.** Lantern Oil "Bought at Tolly's Lamp Shop after Pell returns", Cork Boots "Bought at Tolly's", toasts "Pell is safe. Tolly now sells Lantern Oil" and "Tolly now sells Cork Boots": both are given straight to the player by rules (`pell_home_stock`, `ivo_home_stock`); Tolly's stock never changes. Choosing the Steel Quill gives it twice (choice action and rule `choice_steel_quill`). Six `flag.unused` warnings shipped (pell_home, ivo_home, dara_home, chose_heart_page, torch_a_lit, torch_b_lit). |
| 07 Cast drawn as other things | #55 #57 #60 #61 #63 | **Mostly fixed, one new miss.** Scribes are humans (Young Scribe, Scribe Woman, Old Wizard for Ivo), the boss is a hooded ink spirit, the named bookcase is a Heavy Bookcase, and the title card shows a librarian with glasses and a lantern staff (`img/drowned-archive-01-title.webp`). But the hero's sprite is the library's **Chef Hero**, a cook in a tall white hat with a frying pan, although the spec names `chr_archive_librarian` and the portrait uses it (new finding b-06). The generated puzzle block is still the stone arrow block (#60, partly). |
| 08 "Rescue" is a conversation | #106 | **Still shows.** Each rescue is `talk`. The `*_home` flags are set and read by nothing, so no scribe appears in town. |
| 09 Text slips | #92 #122 | **Partly.** No "jump" in a top view any more. Dara calls the player "Kid". Model stage text "Defeat the Ink Warden in Warden's Vault" still drops "the". |
| 10 Sealed room, guide silent | #135 | Not met in the real run: the first room's fight sealed and opened again normally (doors `o10`/`o11`). |
| 11 Banner repeats the region name | #145 | **Still shows** in the spec's text ("Inkwell Town: Talk to Mara, then shop at Tolly's Lamp Shop."). |

## What was asked against what was made

| Asked | Made | Verdict |
|---|---|---|
| Top-down dungeon adventure, town above | Inkwell Town and three dungeon floors | has it |
| Young librarian with a lantern | Wren, `light` comes with Lantern Oil; the title card and portrait are right | the sprite is a chef (b-06) |
| Flooded archive | dark floors, a swim gate | no water where it is "drowned" (#105) |
| Push bookcases onto floor plates | a generated push-block puzzle in the Upper Stacks (plate holds a door) and the model's hall bookcase and plate guarding a key chest | has it; the guide steers wrongly (b-05) |
| Find brass keys | brass and vault key doors in place | has it |
| Buy lantern oil and a better quill-sword from the shop | oil given by a rule, the Steel Quill a gift from Pell; shop sells cakes and bombs | lacks it (#86, #50) |
| Rescue three lost scribes | three talks, no one goes home | weaker (#106) |
| Defeat the Ink Warden in the deepest vault | three-phase boss with a pylon shield in the Deep Vault | has it |
| Standard length, standard difficulty | `meta.minutes` 14; bots 3:19 to 5:58; challenge stacked in the last floor | roughly |

## Playthrough

### In Node with the bots
Source: `data/drowned-archive/botplay.md` (play seed 361983706 and seeds 1, 2). On the play seed: low lost in 5:33 (4 deaths, gave up on the Warden after 2 failed attempts), mid won in 4:13 (2 deaths, Warden on the second try), high won in 3:19 (no death). Over all seeds 7 of 9 won; 14 deaths, 12 in the Deep Vault. The bots solve the Upper Stacks plate as intended: a replay of the high bot pushes `upper_stacks_push_block_o3` seven tiles left and three up onto the plate, the door opens and stays open, the chest gives the Brass Key.

### In the real player
One continuous run, guide mode, 60 minutes of wall time on the live page (`data/drowned-archive/live/`, 163 frames, 0 console errors, 0 failed requests, one HUD finding: the title screen's synopsis is cut with an ellipsis, "...and defeat the Ink…"). The player's keys were the creator's own left-handed layout, which the page honoured.

**Full playthrough: no.** 948 sim seconds, no quest finished, no death, never past the first puzzle of the Upper Stacks.

| Sim s | Frame | What happened |
|---|---|---|
| 0.8 | `002-title` | Title card: a librarian with glasses holding a brass lantern staff, the vault behind ![title](img/drowned-archive-01-title.webp). The page also shows its new play-data notice. |
| 3.3 to 10.3 | `005` to `011` | Goal card, Inkwell Town (timbered houses, apple trees), Mara (an old woman in a green hood). Talking to Mara moves the main quest one stage and starts the side quest "Free Pell in Upper Stacks": the tracker shows two cards with the same step. |
| 19 to 22 | `012` to `014` | The Upper Stacks: candlelit parquet rooms. Guide: "Push the block onto the pressure plate in the Upper Stacks." with the how-line "A door on the way opens while its pressure plate is held down." ![what now](img/drowned-archive-02-what-now-plate.webp) |
| 26 to 47 | `015`, `016` | Two Ink Blots and a Page Moth die. The marker sits **on the plate** (in a notch of the top wall); the push block (a stone block with an arrow) stands in the middle of the room, unmarked ![marker on the plate](img/drowned-archive-03-marker-on-plate.webp). |
| 47.1 | `016`, `018` | The scripted player walks onto the plate. The plate turns on, the door to the chest room opens, and in the same moment the guide changes to "Open the chest in the Upper Stacks to get the Brass Key" with "the chest 15 m" ![on the plate](img/drowned-archive-04-on-plate-guide-moves-on.webp). |
| 47 to 948 | `017` to `163` | It walks toward the chest, steps off the plate, the door shuts, the guide switches back to "Push the block...". Then the same again: the log has 247 plate on/off pairs and 263 trips between "the pressure plate" and "the chest", none toward the block, for 15 minutes ![still there at 948 s](img/drowned-archive-05-still-at-plate-948s.webp). |

**Why no quest was finished: the script, prompted by the game's guide.** The script follows the guide's marker, and the marker points at the plate, not at the block. When the player stands on the plate the guide treats the step as done and points away to the chest, so the step undoes itself as soon as the script leaves. A person reads "Push the block onto the pressure plate", sees the arrow block seven tiles away and pushes it; the bots do exactly that, and the puzzle works. So a person would not be stuck for fifteen minutes. But the game does steer them wrong for a moment: it points at the wrong thing, and it says "Open the chest" while the door is open only because they are standing on the plate (b-05).

## Findings

| # | Finding | Owner | Severity | Issue |
|---|---|---|---|---|
| b-05 | The plate step marks the plate, not the block, and moves on to "Open the chest" while the player is only standing on a hold plate | L | minor (sim, guide) | new |
| b-06 | The hero is drawn as the library's Chef Hero though the spec, the portrait and the title card use the Archive Librarian | I | minor (pipeline, asset choice) | new |
| | Every Deep Vault death shows "The Ink Warden overwhelmed you", also when a Seal Knight or an Ink Lurker in an ordinary room did it | C | minor | comment on #134 |
| | Lantern Oil and Cork Boots "bought at Tolly's" are given by rules; "Tolly now sells" toasts; Steel Quill given twice; six unused flags shipped | D | minor | comment on #50 |
| | The prompt's shop purchases (oil, better sword) are not in the shop at all | G | minor | comment on #86 |
| | No water in the Drowned Stacks or the Deep Vault; swim is a door | L | minor | comment on #105 |
| | The scribes' `*_home` flags do nothing; nobody comes home | L | minor | comment on #106 |
| | "beat Ink Warden" in the playtest sentence; "in Warden's Vault" in a stage line | L | polish | comment on #92 |
| | Fixed in round B: #35, #54 (for this game), #67 | | | comments |

### b-05: The plate step marks the plate, not the block, and moves on while the player stands on a hold plate
- **Severity / area:** minor / sim (`packages/sim/src/guide/plan.ts`)
- **Evidence:** the guide line is right ("Push the block onto the pressure plate in the Upper Stacks."), but the step's target (`spot`) is the plate itself (`setFlag` in `plan.ts`: `spot: this.spot(p, name)` for the plate `p`, whether or not a block is needed). `setFlag` returns no step once the flag is set, and the flag of a hold plate (`upper_stacks_seal_2`, gating `upper_stacks_door_o12`) is set while anything stands on it, the player included. So standing on the plate jumps the guide to "Open the chest... 15 m" beyond a door that shuts as soon as the player walks off. Live log: 247 on/off pairs of `upper_stacks_pressure_plate_o2` and `upper_stacks_door_o12`, 263 trips alternating between "the pressure plate" and "the chest", 948 s.
- **Reproduce:** game `ecdsffnywgtx937j`, seed 361983706; enter the Upper Stacks, stand on the plate at 22.5,46.5 and read the tracker.
- **Expected:** for a plate a block must hold, the marker goes to the block (and says which way to push); standing on a hold plate yourself does not count as done, or the guide says "The door opens only while something heavy stays on the plate: push the block onto it."
- **Why the build did not catch it:** the bots push blocks by their own planner and never read the marker; no check walks the guide's marker the way a person would.

### b-06: The hero is drawn as the Chef Hero
- **Severity / area:** minor / pipeline (asset choice)
- **Evidence:** spec `player.look.asset: chr_archive_librarian` ("young human librarian, green cardigan, ink-stained apron, brass lantern"); `assets.json` `player: chr_chef` with `chr_archive_librarian` only as the third alternative, while `portrait:player` is `chr_archive_librarian` and the title card shows the librarian. In play Wren is a cook in a tall white hat swinging a frying pan (`live/016`, `018`). The Archive Librarian is tagged `caster` and the player's weapon is a melee sword.
- **First guess at the cause:** the player slot's ranking (`rankPool` in `packages/pipeline/src/assets/offline.ts`) puts the role (melee hero) above the look tags and above the asset the spec names; the portrait slot has no role filter, so it keeps the librarian. Related: #55 (role beats look), #62 (one character, two looks).
- **Expected:** the asset the spec names, when it is a playable hero with the frames the player needs, wins the player slot; the sprite and the portrait are the same character.

## What worked well
- The #35 fix holds: the quest moves one stage per conversation and the Ink Warden is a real fight.
- The puzzle content asked for is there and works (the bots push the block and open the door), as are key doors and ability gates.
- The library's new pictures fit: a hooded ink spirit boss, human scribes, a heavy bookcase, and a title card of a librarian with a lantern.
- The creator's left-handed controls carried into play; the visual check ran; the playtest sentence is close to what the bots show.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high (play seed) | lost / won / won (7 of 9 over three seeds) |
| Bot: simulated minutes to finish (mid, play seed) | 4:13 |
| Bot: deaths (low / mid / high, play seed) | 4 / 2 / 0 (14 over 9 runs, 12 in the Deep Vault) |
| Boss first try (bots) | high 3 of 3, mid 1 of 3, low 0 of 3 |
| Real player: sim minutes played, full playthrough | 15.8 (948 s), no injected jump; full playthrough: no (stopped at the first puzzle, the script's loop) |
| Real player: deaths / boss reached | 0 / no |
| Console errors / failed requests / HUD findings | 0 / 0 / 1 (title synopsis cut) |
| New findings / comments | 2 new (b-05, b-06) / 9 comments (three of them record fixes) |

### drowned-archive-b-lead: at the first frame the hero stands behind a boundary bush; only the tip of the hat shows
- **GitHub:** [#209](https://github.com/tomavia-game/gen_engine/issues/209) (stream B; found by the lead from the round B frames)
- **Severity / area:** minor / runtime
- **Evidence:** the round B real player's first play frame (`data/drowned-archive/live/`): the hero is hidden by a bush on the area's boundary; only the hat's tip is visible.
- **First guess at the cause (the lead's reading):** top-view boundary plants sort in front of whoever stands north of them; nothing fades them or keeps them off the start; the engine's only answer is a 0.3-alpha ghost.
