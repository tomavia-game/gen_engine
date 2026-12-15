# Fog and Rye (`cannery-row`, round B)

Round A's prompt and answers again, on the Milestone 1 site. Round A's doc: [../2026-12-14/cannery-row.md](../2026-12-14/cannery-row.md).

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/rpcrzhsdpczbrktn` (published, version 1; version 2 after one edit, see [Edits](#edits)) |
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

**Edits.** The three edit prompts were run after this doc's first write-up: one was made (version 2), two were refused. See [Edits](#edits).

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

## Edits

The play page's "Edit game", run after the first write-up (`data/cannery-row/revisions.json`, page shots `web/rev1-*` to `web/rev3-*`). One edit of three was made; the page now says "2 of 3 edits left". Version 2's bundle is `data/cannery-row/bundle-v2.json`, compared field by field with version 1 (`bundle.json`).

| # | Request, word for word | Outcome | Job, time, cost |
|---|---|---|---|
| 1 | "The fights are too easy for a tough game. Make the gang gunmen and the boss hit harder." | refused, not counted: "This game was made with an older version of the engine, so we can't add or remove things in it. You can still change its text, its difficulty and how it looks." | `3eeh8uuyysr9kpwa`, 16.6 s, $0.0031 |
| 2 | "Rename the rival gang boss to Silas Crane and make him talk more before the last fight." | published, version 2 | `2cdtnmm2gnd7xcie`, 45.6 s, $0.0424 |
| 3 | "Add a mission where I burn the rival gang's liquor stash at their depot." | refused, not counted, the same sentence | `xt3jwh8vp65m4yza`, 13.8 s, $0.0016 |

The refusals:
- Both name the "older version" while the game was made the same day on the same site (#190).
- Edit 1 is a difficulty request, the thing the refusal says can still be changed, and the page's own suggestion "Make the game or a boss easier or harder" (#191).
- Edit 3's request is close to the game's own "Burn the Stills" story mission (the model chose it in version 1); the page does not point to it.

The prompts were written for round A's game, whose boss was Victor Krall. Here the model had already named him Silas Crane in version 1 (plan-0 cast, boss id and balance key `silas_crane`).

### Version 2, line by line

Verdicts: **true**, **false**, or **data only** (in the bundle, but a player never sees it).

| Line on the page | Verdict | What the data and play show |
|---|---|---|
| "Rewrote what Silas Crane says." | true | Both nodes of his conversation (`silas_crane_talk`) are rewritten. He stands in Crane's Office inside the Crane Cannery, the finale's region, so a player can read them only on the finale run before the fight; the bot did not open them. |
| "Rewrote 4 other lines of text." | true in number; "other" is wrong; 3 of 4 seen, 1 data only | The four lines are Silas's again: his boss intro and his three phase barks. `packages/pipeline/src/revise/diff.ts` counts an NPC's speech as dialogue nodes and barks only, and puts boss lines under `otherText`, so one man's lines read as two changes. The phase-1 bark is never shown in play (below). |
| (no line) the rename | no change | Silas Crane in version 1 and version 2: name, title "King of the Cannery", ids, quest and stage text, calls, map labels, death texts, guide lines. The page did not say the boss already had that name. Not listing a rename is correct; saying nothing about it is not. |
| (no line) "talk more before the last fight" | **false** | Before the fight he has 10 lines in both versions: 4 calls (`foghorn_tower`, `runner_on_bank_hill`, `burn_the_stills`, `king_of_the_cannery`), 3 NPC barks, 2 dialogue nodes and the intro. They are not longer in any useful sense: dialogue 46 to 51 words, intro 15 to 17. No new node, call or bark. The model spent the edit on in-fight barks. |

Everything else is identical between the two bundles: the balance (`silas_crane` hp x0.68, damage x0.5), the quests, the missions, the calls, the map, the death texts and the world.

**The text, before and after.**

| Line | Version 1 | Version 2 |
|---|---|---|
| Intro (fight start) | "Cal, you did five years for me. Now you die for me. Boys, get him!" | "Cal, you did five years for me and walked out owing. Now you pay. Boys, kill him!" |
| Phase 1 bark (**never shown**) | "My boys shoot where you stand. Keep moving and the bullets miss you!" | "Nell sent you to die, Cal. My boys shoot where you stand, so keep moving!" |
| Phase 2 bark | "Hide behind my shield, will I? Kill my men and it drops!" | "I built this Cannery on men like you. Kill my men and my shield drops!" |
| Phase 3 bark | "See the red beam? Run sideways out of it, Cal, or it burns you down!" | "No more boys, no more shield. Run sideways out of the red beam, Cal!" |
| Talk, first | "Silas Crane waits here in Crane Cannery. Be ready, Calvin. Crane Bruisers charge in straight lines, so step aside and hit them from behind." | "Silas Crane waits here in Crane Cannery. Crane Bruisers charge in straight lines, so step aside and hit them from behind. I took you in once, Cal." |
| Talk, after Burn the Stills | "My Crane Bruisers still charge in straight lines, my old friend. Silas Crane waits here in Crane Cannery. Come and finish it." | "Come and finish it, Cal. Dodge the Crane Bruisers' charge and the red beam. You burned my stills, and I'll bury you for it." |

The rewrite keeps the how-to in each bark. "Silas Crane waits here in Crane Cannery", in Silas's own mouth, is version 1's line, which the edit kept. "Nell sent you to die" is a new claim about an ally that nothing else in the story carries; it sits in the bark nobody sees.

**The bot finale on version 2** (`v2/chain-cr.ts`: the ten story missions chained with `playMission`, seed 1511842571): all ten done, 0 deaths.
- Silas's calls at 82.2, 186.9, 526.5 and 547.5 s, the same text as version 1.
- King of the Cannery offered at 547.5 s; the Crane Cannery banner at 610.5 s.
- Boss intro at 650.6 s with the new intro line.
- Phase 2 at 669.9 s and phase 3 at 686.3 s, with the new barks.
- Defeated at 700.9 s; "Defeat Silas Crane." passed in the same tick (#73); ending banner "Wharf for the Dockers".
- The phase-1 bark was never shown. `packages/sim/src/boss/machine.ts` emits the intro with `phase: 1` when the fight starts (line 114), and a bark only on a phase change, `def.phases[n].bark` for phase `n + 1` (line 264). `phases[0].bark` is read nowhere in the sim or the runtime. This holds for every boss in every game, not only this edit.

New problems, appended to `issues-b.json` (owner E):
- `b-cr-edit-talk`: the edit asked for a name he already had and for more talk before the fight; neither happened, and the page reads as if both were done.
- `b-cr-boss-bark1`: a boss's phase-1 bark is never shown, so the edit's rewrite of it is unseen.

## Findings

New, appended to `issues-b.json`:

| Key | Title | Owner | Severity |
|---|---|---|---|
| b-08 | The first mission's Liquor Truck is parked on the tavern's doorway: walking to it takes the player inside, 56 s for 4 tiles | K | minor |
| b-09 | The visual check is skipped without a word: the page's screenshots arrive 0.2 s after the job finishes and are refused with 409 | F | minor |

Filed by the lead from this game's frames:

### cannery-row-b-lead: a "For sale" sign is cut in half behind a building, or lies half off screen under the wanted panel
- **GitHub:** [#193](https://github.com/tomavia-game/gen_engine/issues/193) (stream B)
- **Severity / area:** minor / runtime
- **Evidence** (`data/cannery-row/live/`, stream C's continuous run):
  - `006-first_play.webp`, `008-vehicle_rusty_coupe.webp`, `020-vehicle_liquor_truck.webp`: the sign over the Tavern Cellar reads "FOR SA / Tavern C". Its right part is hidden behind the brick building next to the Lamp Tavern. The toast below it reads "Tavern Cellar is for sale: 400 dollars", so the sign is the only thing cut.
  - `050-vehicle_delivery_sedan.webp`: the same kind of sign, whole, on an open street.
  - `056-wanted.webp`: a sale sign at the screen's left edge, half off screen ("ALE: 1800"), with the wanted panel's stars and its text "Harbour Police can see you..." drawn over it.
- **Reproduce:** new game, overhead camera; the sign is in view at the Lamp Tavern's door from the first frame (`006`), and at Gull Wharf while losing the police in Rye to Pier Six (`056`).
- **Expected:** a sign is read whole or not shown, never half a word, and never under the HUD.
- **First guess at the cause:** `packages/runtime/src/render3d/open/flesh/city.ts`, `sign(...)`: the sign is a depth-tested sprite (`depthWrite: false`, depth test on) hung at the door at `SIGN_H.overhead`. In the overhead camera a taller building between the camera and the door covers part of it. The arrow next to it is drawn with `depthTest: false` and is never cut. Nothing keeps a sign out of the HUD's left column.
- **Why the build did not catch it:** the HUD checks read DOM boxes, and the sign is drawn in the 3D scene. No check reads a world sign's screen box against the buildings in front of it or against the HUD.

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
| Findings | 2 new; 2 more from the edit (`b-cr-edit-talk`, `b-cr-boss-bark1`); #193 filed by the lead; 14 comments on filed issues (12, plus #190 and #191 from the edits) |
