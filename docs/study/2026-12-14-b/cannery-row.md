# Fog and Rye (`cannery-row`, round B)

Round A's prompt and answers again, on the Milestone 1 site. Round A's doc: [../2026-12-14/cannery-row.md](../2026-12-14/cannery-row.md).

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/rpcrzhsdpczbrktn` (published, version 1) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/rpcrzhsdpczbrktn/v1/bundle.json` |
| Job / game / seed | `uzptxxbh496mccvr` / `rpcrzhsdpczbrktn` / `1511842571` |
| Kind | top view, 3D, city sandbox (`open.family: city`), size S, overhead camera, 18+ confirmed, tough |
| Made | 2026-12-14 through the web pages (`make-web.mjs`), 545 s from start to done including the plan review; $2.60 (767,117 in, 71,172 out, 2 images: the title card and one sprite) |
| Models | default |
| Data | `data/cannery-row/` (config, job, game, assets, timeline, bundle, `web/` page shots, `botplay.md`, `inspect.md`, `live/`) |

## The request

**Prompt.** A crime sandbox in a foggy 1930s harbour town. I am a bootlegger just out of prison: steal trucks, run crates of liquor past the police, shoot it out with the rival gang that took my docks, buy back my old warehouse, and finally kill the gang boss in his cannery. Gritty, violent, strong language.

**Sheet.** These answers were sent:
- camera overhead, size S, difficulty tough, tone intense;
- genre city_sandbox, combat ranged, length standard and narrative some (the sheet's own defaults);
- all nine extra systems.

The difficulty question was offered. The config's `structure: open_world` has no question on the sheet. The Controls section was set to the "arrows" keyboard layout ("Arrow keys: Move with the arrows; attacks on A, S and D"), with no issues.

18+: violence, guns, crime, police, gore and language were found, and the 18+ box was ticked.

**Plan review.** The plan was shown (`plan-0.json`: five places, nine people, three acts) and approved without changes.

**Edits.** The config lists three edit prompts, all **not applied**: the play page still offers "Edit game, 3 of 3 edits left" and the game is version 1. The three prompts were:
1. Harder gunmen and boss.
2. Rename the boss to Silas Crane.
3. Add a mission to burn the gang's stash at their depot.

The model chose the name Silas Crane and a "Burn the Stills" mission by itself.

## Round B extras

**Difficulty asked against the card and play.**
- Asked: tough. The play page shows a TOUGH chip next to MATURE (`live/001`), and `meta.difficulty` is tough.
- Auto-balance still cut the boss: `silas_crane.hp x0.68, damage x0.5` (#51 still holds).
- The bots: 0 deaths in 10 story missions and 3 activities.
- The real player (stream C's continuous run, fresh start, 505 sim s): **4 knockouts in the first fight mission** ("Rye to Pier Six": 2 Crane Torpedoes on the Gull Wharf). A Torpedo hits for 18–23 of 90 health.
- The main reason it was lethal is the gun. The story's Revolver came with 10 rounds (`live/037`, "10/10 | 0"), they were gone in the first fight, and nothing more could be had without 20 dollars at Iggy's. After that the player had "REVOLVER 0/10 | 0" and fists against gunmen (`live/045`–`069`).
- So the game was hard for the wrong reason (no ammunition), while the bots' fights and the boss stay gentle.

**Deaths, one line each.**
- Bots: none.
- Real player, 198.0 s: Gull Wharf (35.5,90.3), shot by a Crane Torpedo 4.6 tiles away. Card "You fell" with "A Crane Torpedo shot you down on the Gull Wharf..." (`live/045`).
- Real player, 261.9 s: by Pier Six (30.9,61.0), a Crane Torpedo; same card (`live/049`).
- Real player, 319.7 s: Pier Six (29.6,65.3), a Crane Torpedo 0.9 tiles away, at 4 stars after three patrolmen died in the fight; same card (`live/053`).
- Real player, 490.6 s: Pier Six (25.6,57.8), five hits of 19 over 22 s. Meanwhile **E opened Knox Varga's dialogue 68 times** (the guide said "Talk to Nell Vance ... press E"; Knox stands beside Nell and takes E, `live/065`–`068`). The toast said "You went down. You woke up at Lamp Tavern. You lost 25 Dollars.", with no cause, and the run has no death frame for it.

**Bosses.** Not reached by the real player. The bot beat Silas Crane on its first try inside the finale's first stage ("Defeat every enemy in Crane Cannery"); stage 2 "Defeat Silas Crane" passed the tick it began (round A's #73, now flagged by verify, see below).

**Visual check.** It did not run.
- The site asked the page for screenshots at 1797253098321 (`needs_shots`), and the page started rendering 0.5 s later.
- The job finished 98.6 s later without them (`done` at 1797253196894).
- The page's upload came 98.8 s after the ask, 0.2 s after the job had finished, and the server answered **409 Conflict** (`web/log.jsonl`, `state.json.shots`: asked 1, uploaded 0).
- The creator was not told that the check was skipped (new finding b-09).

**Reused reference art.** None. `assets.json` has no asset from another game, and the only game-specific files are its own title card and one generated sprite (the Cannery Guard). Everything else is library art; much of it is new period art (`chr_fb_*`, `veh_fb_*`, `prop_poi_*`).

**The two missions made simpler.** The change list says:
> "The Foghorn Tower" was made simpler to be playable: Reach the Foghorn Tower in Gull Wharf; Talk to Nell Vance at the Foghorn Tower; Defeat the Crane Bruisers at the Foghorn Tower.
> "Bottle Cap Hunt" was made simpler to be playable: Find 3 hidden stashes around town; Bring 3 Brass Bottle Caps to Iggy Sloane at Iggy's Pawn Shop.

Against the bundle:
- **Foghorn Tower.** The stages match the words, but the engine says "Talk to Nell Vance **at Pier Six**". Nell stands at Pier Six, not at the tower, so the walk goes tower, then Pier Six, then tower.
- **Bottle Cap Hunt.** Matches, but the HUD chip counts "Brass Bottle Caps 0 / 6" while the item text says "Find all 10" (round A's #128 class).
- **Neither line says what was lost** (#48 still holds).
- **An unlisted gap:** "Rye to Pier Six" promises "Haul 3 Liquor Crates to Pier Six", but it has no delivery stage. The crates are picked up at the tavern door and go nowhere (#50 or #72 class).

**Mature content.**
- The content notice lists all six themes.
- The writing is plain and inside the four limits.
- Strong language: one mild "Damn Crane." (Nell). Nothing else, so #95 mostly still holds.
- Violence and guns are present.
- Gore: none on screen or in text.

## Compared with round A's Fog and Rye

| Round A issue | Round B | Evidence |
|---|---|---|
| #129 giant hydrant landmark | fixed here | landmarks are period buildings (`prop_poi_brick_row_house`, `prop_poi_gun_shop`, ...); no hydrant in 69 frames |
| #55, #57 kobold police, alien detective, golem boss, gangster drawn as a cop | **fixed for the cast** | Patrol Officer, Gang Shooter, Riot Officer, Police Marksman, White Suit Boss (`inspect.md` asset table; `live/044`, `live/055`) |
| #55 item and weapon icons | still | `item:revolver_item` and `item:submachine_gun_item` = **Ray Gun**; `weapon:submachine_gun` = the Revolver picture; `weapon:molotov` = Seed Bomb; `item:hunting_rifle_item` = Sniper Rounds |
| #62 one character, two looks | fixed | the NPC and the boss share `bos_fb_white_suit_boss` (flagged "kind: boss asset for a character slot", which is harmless) |
| #89 modern cars in a 1930s town | **fixed** | Vintage Sedan, Vintage Delivery Truck, Vintage Police Sedan, Cabin Launch, Vintage Motorcycle; brick and cobbles (`live/043`) |
| #46 stash targets at home | fixed here | the Crane Stills' targets sit at the Crane Stills |
| #152 finale 180 m from the gate | fixed | the finale is offered at the place `cannery_gate` |
| #112 fill shown running during the playtest | fixed | timeline: fill is done before verify and repair run |
| #132 black world after a door | not seen | `live/016` draws the street on leaving the tavern |
| #130 empty Revolver | **partly** | starts "0/10 \| 0" (`live/005`); the story's Revolver now comes with 10 rounds (`live/037`); empty again after the first fight and for the rest of the run |
| #134 knockout card does not fit | still | "You fell" over "A Crane Torpedo shot you down" (`live/045`); the 4th death has no text |
| #51 tough plays gentle (boss) | still | boss damage x0.5, health x0.68 |
| #73 boss fought under "Clear the guards" | still, now flagged | verify warns `playtest.open_stage_unplayed` on the finale's stage 2, but the game ships with it (#49 class) |
| #140, #141 HUD cuts | still | "Rusty C...", "INSIDE LAMP TAVE...", the THEN line cut; new kind: the "Act 1 of 3" chip drawn over the dialogue box (`live/011`) |
| #143 fog as blobs | still | brown discs over the street (`live/005`–`008`, `043`–`055`) |
| #144, #163 interiors | still | Harlan Warehouse's floor is a lawn; whole buildings stand inside rooms: a brick row house in the Lamp Tavern (`live/009`), a warehouse in Harlan Warehouse (`live/058`) |
| #128 collectible counts | still | chip "0 / 6", item text "10" |
| #70, #92 text | still | Nell: "Defeat 2 Crane Bruisers in Crane Cannery" (the fight is on the Gull Wharf); Silas: "Silas Crane waits here in Crane Cannery" about himself; engine "Crane Torpedos" against the model's "Torpedoes"; trader "selling Molotov" |
| #95 strong language | mostly still | one "Damn" |

## Playthrough

### In Node with the bots

`botplay.md`: story 10 of 10 in one chain, side 3 of 3, 0 deaths, traffic 68% moving; escape probe at 3 stars 38 s. The finale's stage 2 was never seen active. The longest missions were Harlan Warehouse (163 s, including 109 s of Night Fares driving to earn the purchase money) and King of the Cannery (167 s).

### In the real player (stream C's run; my reading of the frames)

Continuous, fresh start, 505 sim s in 60 wall minutes, no injected jump, 2 quests done, 4 knockouts, 0 console errors, 5 DOM findings.

- **0–19 s:** title and intro (`002`–`004`). A Rusty Coupe ("YOURS") is parked at the tavern door (`005`–`008`). Ma Dolan's offer "Borrowed Truck" (`011`, `012`), with the "Act 1 of 3" chip drawn over the dialogue box (`011`).
- **19–58 s:** the Liquor Truck stands at the Lamp Tavern's door. Walking to it took the player back inside twice (`016`–`019`): **56 s for 4 tiles**. While the truck was the target, the prompt was "Get in the Rusty Coupe" (`016`, `017`). The drive to the Back Alley Garage: 14–35 km/h, smooth (`020`–`026`).
- **58–128 s:** one star, lost in the fog (the fog-horn rule works). Ma's call; mission passed; the Revolver comes with 10/10 (`037`). The weapon wheel shows a single gun (`031`, "Revolver 0 loaded · 0 spare" before the reward).
- **130–369 s:** Rye to Pier Six. The crates are at the tavern door (a single pickup). Then "Defeat 2 Crane Torpedos on the Gull Wharf" in a period street (`043`, vintage cars, gang shooters in fedoras). Three knockouts (`045`, `049`, `053`); the gun is empty after the first. Mission passed at 369 s inside the Harlan Warehouse after losing 2 stars (`058`–`062`, lawn floor, a warehouse building inside the room).
- **373–505 s:** "Talk to Nell Vance at Pier Six". At Pier Six, Knox Varga (the gang's lieutenant) stands at Nell's side. The prompts read "E Talk to Knox Varga / T Talk to Nell Vance / U Ask Nell Vance to come along" while the guide's HOW says press E (`066`–`068`). Knox's line came up 68 times while unseen shots took the player down (490.6 s). The run ended walking back (`069`).

## Findings

New, appended to `issues-b.json`:

| Key | Title | Owner | Severity |
|---|---|---|---|
| b-08 | The first mission's Liquor Truck is parked on the tavern's doorway: walking to it takes the player inside, 56 s for 4 tiles | K | minor |
| b-09 | The visual check is skipped without a word: the page's screenshots arrive 0.2 s after the job finishes and are refused with 409 | F | minor |

Comments on filed issues (`issues-b-additions.json`):

| Issue | What round B adds |
|---|---|
| #130 | The story's Revolver now carries 10 rounds, but the starting gun is empty and a ranged-only game has no rounds after the first fight. That caused 3 of the 4 knockouts. |
| #134 | "You fell" title for being shot; the 4th knockout has no cause at all. |
| #162 | Knox Varga takes E beside Nell Vance: 68 openings of his dialogue, then a knockout (C reports a fix on e6e3bcfd). |
| #51 | Still x0.5 boss damage on tough; the bots 0 deaths. |
| #73 | Still in the finale; verify now warns `playtest.open_stage_unplayed` and the game ships anyway. |
| #55 | Revolver and Submachine Gun items as a Ray Gun, the SMG weapon as a revolver, the Molotov as a Seed Bomb. |
| #140 | New kind: the act chip over the dialogue box; vehicle and place names cut. |
| #143 | Fog blobs again. |
| #163 | Whole buildings inside the Lamp Tavern and the Harlan Warehouse. |
| #128 | "0 / 6" against "Find all 10". |
| #50 | "Rye to Pier Six" promises a delivery it does not have. |
| #95 | One "Damn" in the game. |

## Numbers

| Measure | Value |
|---|---|
| Bot: story / side | 10/10 in one chain, 3/3; 0 deaths |
| Bot: simulated minutes for the story | 11.7 (701 s) |
| Real player: sim minutes, injected jumps | 8.4 min (505 s), none; 2 of 13 missions done |
| Real player: deaths | 4 (Crane Torpedoes; the last unexplained) |
| Console errors / failed requests / HUD findings | 0 / 0 / 5 |
| Findings | 2 new, 12 comments on filed issues |
