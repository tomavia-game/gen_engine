# Rain Courier (`ringside-couriers`, round A)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/ubc7ijqbagif6md2` (unpublished: opens in the creator's browser only) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/ubc7ijqbagif6md2/draft/f5148a0807/bundle.json` |
| Job / game / seed | `z2986ztmn5pb4p9b` / `ubc7ijqbagif6md2` / `1321390350` |
| Kind | open world, city family, top view rendered in 3D, chase camera, size M (256 x 256 tiles, 4 districts and the Spire) |
| Made | 2026-12-14, 06:49:17 to 06:56:20 UTC, 417 s from start to done (with one plan revision), $2.28 (626,693 tokens in, 59,622 out, 2 images) |
| Models | default |

![Title card](img/ringside-couriers-00-titlecard.webp)

## The request

**Prompt.** An open-world city game on a rain-soaked orbital ring station. I am a hover-bike courier who smuggles medicine past corporate security. I can take any hover-bike or cargo hauler I find, earn the trust of two rival dock crews, lose the security patrols when they chase me, and at the end break into the Governor's spire to switch the station's medicine supply back on.

**Sheet.** Intake took 6.0 s and summarised the idea as "A hover-bike courier smuggles medicine across a rain-soaked orbital station, earning trust of rival dock crews, escaping security patrols, and breaking into the Governor's spire to restore the" (cut off mid-sentence, see 22). The sheet was well fitted to the prompt: the difficulty question read "How tough should the patrols and the spire be?", the tone question "How should the rain-soaked station feel?".

| Question | Preselected | Sent | Note |
|---|---|---|---|
| genre | `city_sandbox` | `city_sandbox` | |
| camera | `chase` | `chase` | |
| size | `M` | `M` | |
| combat | `mixed` | `mixed` | |
| length | `standard` (10 to 15 min) | `standard` | the spec ships `meta.minutes: 30` |
| difficulty | `standard` | `standard` | |
| narrative | `some` | **`rich`** ("a choice that changes the ending") | the only answer changed |
| tone | `retro_scifi` | `retro_scifi` | |
| features | all nine | all nine | interiors, rooftops, secrets, bystanders, street events, companions, side jobs, property, stealth |
| notes | empty | empty | |
| structure | not offered | (the config's `open_world`) | the sheet has no such question; the genre answer covers it |

18+: intake found `crime` and `police`; not confirmed (the creator did not say they are 18 or older), so the themes are toned down. Notes: none.

**Plan review.** Used, with one change request.

- *Plan 0* (after 112 s, $0.47): "Rain Courier". Five places (Lantern Ring, Tide Docks, Neon Mile with "chase a hauler through heavy traffic", Rust Yards "destroy the Relay Masts with Vesh before time runs out", Governor's Spire "sneak and fight up the Spire"); ten cast members (an informant called Kit, "Captain Roan", Moss as "ally"); three acts plus "Open the Med Valve: you open the door with the Spire Keycard, fight past the Spire Guards with your chosen crew, beat Governor Calder in his shield suit, and switch the Med Valve on"; "A story in 3 acts with 2 endings".
- *Change asked:* "Make the last mission start with a chase on hover-bikes before the fight in the spire, and give me a companion from one of the dock crews."
- *Plan 1* (91 s later, $0.25): the revision took both points on board in words. Tide Docks now says "Moss joins you"; Moss became "companion, Tide Crew runner"; the finale reads "Juno and Moss chase Roan's Interceptor on hover-bikes through Neon Mile to the Spire Gate, then fight up the Governor's Spire past the Guard Hall, beat Governor Calder and switch on the Med Valve"; the Spire place says "Fight up the Spire with Moss". It also renamed missions and the informant (Kit became Tock), dropped "open the door with the Spire Keycard" and "with your chosen crew" from the finale text, and made act 3 "Pier Nine is locked down; open a new route through the Rust Yards and get the Spire Keycard".
- *What shipped:* Moss arrived (a fighter companion with a Shock Baton, recruited at the end of "Pier Nine Pickup" in act 1). The hover-bike chase did not: the finale's first stage is "Drive to the Spire Gate in Neon Mile", no Interceptor, no pursuit, no hover-bike required (any vehicle counts). The build's notice said only that "Spire Gate Run" was "made simpler to be playable" and listed the new stages. See 04.

## How generation went

| Time (UTC) | Status | What the progress screen said |
|---|---|---|
| 06:49:17 to 06:49:23 | intake (3.4 s model, 6.0 s request) | the design sheet |
| 06:49:23 to 06:51:15 | running 5%, then review | every stage "pending" while the plan was written (112 s) |
| 06:51:24 | change asked | |
| 06:51:30 to 06:52:55 | running 5%, then review | every stage "pending" again (85 s) |
| 06:52:55 | plan 1 approved | |
| 06:53:01 | running 26% | "Building the plan you approved" (11 ms), "Building the world" |
| 06:53:22 | 50% | skeleton done (26.6 s); "Finding art" ($1.68) |
| 06:53:27 to 06:53:49 | 50 to 74% | "Writing dialogue, encounters and text", then "Checking the game's text" (fill 25.5 s) |
| 06:54:10 | 86% | "Playing the game" ($2.27, the last model spend but for the art) |
| 06:54:26 | 90% | "Simplifying a mission the playtest could not finish" |
| 06:54:37 | 90% | "Trying another world" |
| 06:55:00 | 90% | "Simplifying a mission the playtest could not finish" |
| 06:55:59 | 96% `needs_shots` | "Final look" (repair 90.9 s; assets 153 s in parallel) |
| 06:56:20 | done | publish 25.2 s; the screenshot check was skipped (the harness uploads none) |

The model work was over by 06:54:10. The last two minutes were the open-world repair ladder (`packages/pipeline/src/stages/repair.ts`, `open-ladder.ts`): simplify, another world seed, simplify again. While the plan was being written (twice, 3.3 minutes in all) the progress screen showed 5% with every stage pending (23).

**`Job.changes`, verbatim:**

- "Pier Nine Pickup" was made simpler to be playable (what was caught or grown is now found on the spot): Reach Pier Nine in Tide Docks; Collect 3 Med Crates at Pier Nine; Escape the Spire Security; Bring 3 Med Crates to Doc Ilsa at Ilsa's Clinic.
- "Catch the Hauler" was made simpler to be playable: Reach the Security Station in Neon Mile; Drive to the Spire Gate in Neon Mile; Escape the Spire Security.
- "Masts Down" was made simpler to be playable: Clear the Spire Marksmen in Rust Yards; Destroy 3 Relay Mast As at the Relay Masts in the Rust Yards; Escape the Spire Security patrol.
- "Spire Gate Run" was made simpler to be playable: Drive to the Spire Gate in Neon Mile; Clear the Spire Guards in Guard Hall; Defeat Governor Calder in the Governor's Office; Use the Med Valve Lever at the Med Valve.

What these hide, read from the shipped stages (the authored spec is not stored, so the "before" is inferred from what the ladder's rungs leave behind: `simplify` in `open-ladder.ts` empties `fail` and keeps only `give_vehicle` in `begin` when a chase, race, escort or steal becomes a drive, and `soften` sets `fail: []` and drops the timer):

- **Catch the Hauler**, stage 2: `{"type":"drive","ref":"","to":"spire_gate"}` with `begin: []`, `fail: []`: a chase that became a drive. The description still says "Chase Roan's security hauler through Neon Mile and wreck it". The hauler chase of plan 0 and plan 1 is gone.
- **Spire Gate Run**, stage 1: the same shape, the chase the creator asked for. Calder's call after the mission before still says "Roan's Interceptor now guards my gate".
- **Masts Down**, stage 2: `fail: []` and no timer: the "before time runs out" of the plan was softened away.
- **Pier Nine Pickup**, stage 4: `fail: []`: the delivery lost a fail condition or timer. Nothing in this game is caught or grown; that parenthesis is wrong (21).

Not reported anywhere: the Spire is open from the first minute and the Spire Keycard opens nothing (03).

## What was asked against what was made

| Asked | Made | |
|---|---|---|
| Open-world city on a rain-soaked orbital ring station | Four districts (Lantern Ring, Tide Docks, Neon Mile, Rust Yards) and the Governor's Spire; neon, rain and a "ring" in the names. Harbour biome with water and a sailing sloop for the Dock Skiff | has it; the orbital part is words only (to confirm in the real player) |
| A hover-bike courier | Juno Vale starts with the Drizzle, a hover-bike, and Ilsa's first job is to steal the Comet, a hover-bike | has it; the Comet is drawn as a bubble-canopy hover car (16) |
| Smuggles medicine past corporate security | "Pier Nine Pickup": three Med Crates, carrying one raises the wanted level, lose Spire Security, deliver | has it, in one mission |
| Take any hover-bike or cargo hauler I find | `hotwire` from the start; Drizzle, Comet, Ring Cab and Cargo Hauler drive in traffic | has it; the Cargo Hauler is drawn as a rusty pickup truck (16) |
| Earn the trust of two rival dock crews | Tide Crew (Brakka, Tide Docks) and Gutter Crew (Vesh, Rust Yards, a factory district, not a dock), rivals of each other; missions raise their reputation | has it, weaker: the Gutter Crew is not a dock crew; what trust changes in play is to be seen in the real player |
| Lose the security patrols when they chase me | Spire Security is the law faction with four star ranks; escape stages in three missions; escape probe at 3 stars passed in 38 s | has it; one escape stage passes in one tick (05) |
| At the end, break into the Governor's spire | The finale enters the Spire, a dungeon of seven rooms with guards and the boss | weaker: there is nothing to break into. The Spire is open from the start, the Keycard opens nothing, and a player can win without any mission (03) |
| Switch the medicine supply back on | Med Valve Lever after Calder falls; win text says medicine flows again | has it |
| Narrative "Story first": a choice that changes the ending | Two endings keyed on choosing the Tide Crew or the Gutter Crew at Doc Ilsa | **lacks it**: the choice can never be offered; every playthrough gets the Gutter Route ending (02) |
| Change request: a chase on hover-bikes to start the last mission | "Drive to the Spire Gate in Neon Mile" | **lacks it**: cut by the ladder; the creator was told only "made simpler" (04) |
| Change request: a companion from a dock crew | Moss of the Tide Crew follows and fights from act 1 on | has it (whether Moss is still at your side in the finale: real player) |
| Camera: chase | `meta.camera: "chase"` | has it |
| Length: standard (10 to 15 minutes) | `meta.minutes: 30`; the bot plays the story in 9.5 simulated minutes | roughly; the spec's own number is wrong (22) |
| Difficulty: standard | Calder auto-balanced to hp x1.83, damage x0.6; no bot death | to judge in the real player |
| All nine optional systems | interiors (53), rooftops (89 climbs), secrets (89), a collectible (8 Rain Charms), bystanders who talk, street events, Moss, three side jobs, three properties, stealth stages | has them on paper; the stealth stages are hollow (01) |

## Playthrough

### In Node with the bots

`botplay.md` on the play page's seed with the shipped balance: story 10 of 10 missions passed as one chain, 3 of 3 side activities passed, no deaths, 84% of 1,115 driven-car samples moving, the 3-star escape probe passed in 38 s. Every run below was re-read with a stage-by-stage trace from the saved states (`states/<mission>.json`), printing each stage change with its sim time, place and wanted level.

| Mission | Sim time | What happened |
|---|---|---|
| Borrowed Wheels (story) | 14.2 s | Steal the Comet at Pim's Garage and ride it to the clinic (13 s); two Patrol Drones spawn at the clinic, where the player has just arrived, and die in 1.1 s; "Talk to Doc Ilsa" passes the tick it begins (she was talked to before). Ends with 1 wanted star. The reward is a Dart Pistol the player has held since the start. |
| Pier Nine Pickup (story) | 65.6 s | The cleanest mission of the game: ride to Pier Nine, pick up the crates (1 then 2 stars), lose Spire Security by hiding in a building (32 s), deliver to Ilsa; Moss joins. |
| A Roof in the Rain (story) | 24.1 s | Buy the Drip Loft for 400 credits at Pim's, then "Reach the Drip Loft", which is a different place of the same name 33 tiles away (13). Calder calls. |
| Word from the Tower (story) | 30.4 s | Offered by Tock at the Signal Tower; stage 1 is a timed "Drive to the Signal Tower", from where the player already stands (12). "Talk to Tock" passes the tick it begins (01). Then a hidden stash in Neon Mile (5 s). |
| Catch the Hauler (story) | 41.2 s | Accepted from Ilsa in Lantern Ring; "Reach the Security Station in Neon Mile" passes at once because the station was seen in the mission before (01). Drive 17 tiles to the Spire Gate. "Escape the Spire Security" adds 2 stars (to 3) and passes 0.1 s later with the 3 stars still on (05). No hauler anywhere. |
| Nell's Way Out (story) | 84.6 s | 62 s of it losing the 3 stars left by the mission before (the mission is quiet, so the bot is not offered it while wanted). "Talk to Brakka" passes at once; ride to Glass Plaza; take Nell to the Drip Loft by Comet (10 s; the wanted level rose to 1 on the way and the "do not be seen" fail did not fire: to look at in the real player). The last stage says "Talk to Nell at the Glass Plaza in Neon Mile" while Nell stands at the Drip Loft in Lantern Ring (08). |
| Masts Down (story) | 138.9 s | The longest and best mission: two Spire Marksmen (wanted climbing to 4 stars), three breakables named "Relay Mast A" (09), then an escape from 4 stars in 83 s. |
| The Coolant Key (story) | 28 s | "Reach the Coolant Pump" and "Reach the Coolant Pump unseen" pass in the same tick (01): the two Security Gunners the second stage spawns appear after the stealth stage is already over. Pick up the Keycard. |
| Two Crews, One Route (story) | 16.8 s (0.1 s in the mission) | All three stages ("Reach Ilsa's Clinic", "Talk to Doc Ilsa", "Talk to Doc Ilsa") pass in the tick the mission is accepted. The crew choice is never shown (02). |
| Spire Gate Run (finale) | 125 s | Drive to the Spire Gate (26 s; the bot buys three grenade packs and two Patch Kits first). "Clear the Spire Guards in Guard Hall" is "Defeat every enemy at Governor's Spire", which includes Calder, so the boss is fought under that line and "Defeat Governor Calder" passes the tick it begins (07). The lever wins. |
| Ring Race (activity) | 6 s | Six checkpoints in 4.9 s of riding (11 to 12 tiles apart): over before it starts (24). |
| Bounty Board (activity) | 1.3 s | Four Security Gunners spawn within 2.5 tiles of the player at the Security Station, where the activity is accepted; the baton clears them in 1.3 s; "Reach the Security Station" passes at once (10). The offer card said "Defeat 4 Security Gunners in the Rust Yards". |
| Yard Courier (activity) | 52.9 s | Written as Patch Kit deliveries from Gutter Crew Camp; the engine sends the player from the Rust Yards to Cab Rank in Lantern Ring to drive two Night Fares taxi rides (11). |

Two extra runs, outside the shipped game, to understand what the build removed and what it left open:

- **The chase the creator asked for, put back** (finale stage 1 as `chase interceptor -> spire_gate`, the Interceptor spawned at Ilsa's Clinic, fail `target_escapes`, the shape of the reference game's chase): the bot boards the nearest vehicle, the Drizzle (speed tier 2), and cannot gain on the Interceptor (tier 5): "no headway on chase", softlock after 133 s. With the Interceptor spawned at Glass Plaza the bot found a Comet (tier 5) first and wrecked it in 75 s, then finished the finale. So the chase is playable on a fast bike and not on the courier's own; a likely reason the ladder cut it (04).
- **Winning without the story**: a fresh game (no mission taken), the player placed in Neon Mile beside the Spire's entrance with god mode on, the bot told only to enter, fight and pull the lever: it walked in through the open entrance, cleared the guards, beat Calder and pulled the lever; the game ended in a win with the flag `ending:gutter_route` after 130 simulated seconds (03).

### In the real player

#### Pass 1: continuous, fresh start, 413 s, ending not reached (budget)

`scripts/study/play-live.mjs` in guide mode on the live play page (`study-runs/a/ringside-couriers/live/`: `report.md`, `log.jsonl`, 95 screenshots). Started 2026-12-14 11:05:32 UTC in headless Chromium at 1280 x 720 with software WebGL, in the game's own chase camera and the 3D renderer. Input was keyboard and mouse only, following the on-screen guide. The run used 45.1 wall minutes for 413 simulated seconds (0.15 of real time; median 2.4 fps), so every time below is sim time.

Summary: 3 quests done by play alone (Borrowed Wheels, the Ring Race, Pier Nine Pickup); "A Roof in the Rain" accepted and not finished. No injected jump, 1 stuck point, 1 arrest (the report's "hazard touch" is the arrest's teleport, not a hazard), 0 deaths, 0 console errors, 0 failed requests, 3 DOM findings. Every screenshot was opened and looked at; the files are named below.

| Sim s | Shot | What the screen showed, what the guide said, what was done |
|---|---|---|
| 0–1 | `001-page`, `002-title` | Loading, then the title over the title card: "RAIN COURIER", tagline, goal, synopsis, "Press Enter to begin". Clear and fitting. |
| 1.8–3.1 | `003`–`005` | The three intro cards over the blurred card, plain and correct. |
| 3.8–5.1 | `006-briefing`, `007-first_play`, `008-act_1` | **The first view of the game is a red-brick wall with sash windows, a cobbled pavement, a Victorian gas lamp and a pink neon arrow sign twice the player's height** (the Drip Loft landmark, `prop_city_neon_arrow`). Night, stars, no rain to be seen, nothing of a station in orbit (ringside-couriers-25, -30). Goal card and NEXT panel clear: "Talk to Doc Ilsa in Ilsa's Clinic in Lantern Ring. Doc Ilsa offers Borrowed Wheels." The HUD reads "Rain Charm 0 / 10" while the item text promises a set of 8 (ringside-couriers-32). Tip 1/6 "Walk with WASD". ![opening](img/ringside-couriers-05-opening-brick-street.webp) |
| 9.2–13.5 | `009`–`012` | The script walked into an ordinary building (`int_b58`, a gun rack and two market stalls in a brick room) and out again. The view after leaving is the street at night, not black: [#132](https://github.com/tomavia-game/gen_engine/issues/132) was not seen here or at any of the eight later exits. |
| 20.3 | `013-what_now` | "What now?": goal, NEXT, "Also on offer" (34 hidden things, Night Fares, Parcel Run), the whole control list. Clear. The "Act 1 of 3" chip is drawn over it (DOM finding, ringside-couriers-34). |
| 27.8–37.8 | `014`–`018` | Inside Ilsa's Clinic. **The chase camera sits low behind the player in the small room: most frames are a brick wall with the top of her cap at the bottom edge, and Doc Ilsa is not in view while the marker says "Doc Ilsa 4 m"** (`014`, `015`; ringside-couriers-29). Two outdoor neon arrow signs hang on the clinic's inner wall. The Ring Notice reads "...Pim's Garage clears your wanted level." Doc Ilsa (a nurse in green scrubs, fitting) speaks; offer card (`018`): "Steal the Comet at Pim's Garage... Fails if: Do not wreck the Comet. Reward: 50 Credits, The Dart Pistol" (which the player already holds). |
| 38.4–61 | `019`–`029` | Accepted. Tracker "Step 1 of 3". Map (`022`): **two "Drip Loft" markers**, "Drip Loft (Home)" and "For sale: Drip Loft (400)", a block apart (ringside-couriers-13 confirmed on screen). Legend: route, target, home, clinic, side job, property, door. The weapon wheel (`026`) holds only the Shock Baton. Tip 5/6 "Walk up to a **Drizzle** and press E" while the step says to steal the Comet (ringside-couriers-33). Pause menu (`029`): goal, next step, music, effects, graphics, "Camera: Behind (switch to first person)", the controls. Clear. Street at night (`028`): brick walk-ups, cobbles, gas lamps, yellow road lines, a yellow hatchback taxi. |
| 82.3–94.9 | `031`–`035` | In the Comet at Pim's Garage. **The Comet, "a low magenta hover-bike", is a teal-and-silver bubble-canopy hover car** (`031`, `033`, ringside-couriers-16 confirmed). "Drive the Comet to Ilsa's Clinic" (40 m): arrived at 92.3 s. Two Patrol Drones were spawned at the clinic as the player arrived (ringside-couriers-10 confirmed) and died to two rams of the Comet (24 and 23 damage) in 2.6 s. Doc Ilsa's call "Drones followed you here. Use the Dart Pistol from range" and the hint "Press K to fire the Dart Pistol" while **the Dart Pistol card reads 0/16 \| 0: no darts** (`035`; ringside-couriers-27). "Talk to Doc Ilsa" passed 0.4 s after it began, from the saddle, without a word with her (ringside-couriers-01 confirmed). Mission passed, 50 credits; "+1 Dart Pistol" toast for a gun already held. ![drones and the Comet](img/ringside-couriers-07-comet-drones-spawn.webp) ![no darts](img/ringside-couriers-08-dart-pistol-no-ammo.webp) |
| 99.7–104.6 | `038`–`040` | Ilsa's call sends the player to Brakka. The Comet's condition bar is already red. "TIDE DOCKS" banner over containers and a harbour with water. |
| 108.6–125.4 | `041`–`046` | The Ring Race offered on the way and accepted: "Timed: 30 seconds", 6 checkpoints. Finished at 124.8 s with 0:16 left: 14.5 s of racing along the waterfront to Pier Nine, the Comet skimming over the water at the end (`044`, a nice moment). 120 credits. |
| 133.9–152.4 | `047`–`054` | Rode along the quay (the Comet hovers over the harbour water), left the Comet at 141.9 s and walked into the Tide Crew Hangout: **inside, a green lawn with sofas, benches and a painted harbour backdrop** (`049`; [#144](https://github.com/tomavia-game/gen_engine/issues/144)). Brakka, an old sea captain: "Reach the Pier Nine at the Tide Docks, kid! Grab the Med Crate and lose the patrols. You get Quiet Boots and Moss as a rider. Ha!" Offer: 500 credits, goodwill with the Tide Crew. Accepted at 151.1 s; **"Step 2 of 4" 0.7 s later**: "Reach Pier Nine" passed by itself because the race had ended there (ringside-couriers-01). ![hangout lawn](img/ringside-couriers-13-hangout-lawn.webp) |
| 157.9–192.9 | `055`–`059` | Brakka's call; on foot along the docks under red shipping containers and a corrugated warehouse; glass towers of Neon Mile in the distance (`056`, `057`). At Pier Nine Moss stands with an **"!" job marker over his head, though he has no job** (ringside-couriers-31) and says "Head on to Neon Mile next, boss! Ride the Tide Docks road to get there." (`058`, [#70](https://github.com/tomavia-game/gen_engine/issues/70)). |
| 194.2–195.3 | `060`–`062` | The three crates are one pickup ("+3 Med Crate"); **two wanted stars in the same tick** (the rule's +1 and the stage's +1), the toast "Spire Security is after your Med Crate" and the lesson "The Spire Security are after you..." stacked over the Rain Charm chip (DOM finding). The wanted meter names Spire Security: "Spire Security can see you. Break line of sight, then leave the circle." ![two stars](img/ringside-couriers-10-escape-two-stars.webp) |
| 195–242 | `063`, `064-stuck_1` | The escape on foot: hit for 32, 9, 6, 6, 6, 6 and 6 (71 of 100) over 47 s; day broke at 05:00 ("Morning: the night's danger is going."). The script ran east along the waterfront into Lantern Ring and stopped at the map's eastern edge (248, 218) with "no marker here" (the escape step has no target). **Script or person:** mostly the script, which has no way to use the search circle on the minimap; a person would duck into a building as the bot did (32 s). The guide does not point to a hiding place either. |
| 241.9–243.8 | `065`–`068` | **Arrested** at 2 stars and 29/100: two toasts in one tick, "Busted. You paid 8 credits and kept your gear." and "You went down. You woke up at Drip Loft. You lost 8 Credits.", then "You lost the Spire Security." **and the stage "Lose the Spire Security" passed: being arrested counts as escaping** (ringside-couriers-26). No card; the screen shows the Drip Loft room (a green door, a sofa and a locked chest) with full health and the crates still carried (ringside-couriers-33). ![busted](img/ringside-couriers-11-busted-no-card.webp) |
| 250.8–281.1 | `069`–`076` | Out of the Drip Loft by day: **a blue sky over red-brick terraces and cobbles, dry streets, no rain** (`069`, `070`; ringside-couriers-25). On foot to the clinic (37 tiles in 23 s); "Get in the Drizzle" was offered and not used. Crates delivered at 279.4 s; Moss joined ("Moss · Following", "Moss, wait here" on the left); Pim's call; "OBJECTIVE COMPLETE Pier Nine Pickup"; 500 credits. Doc Ilsa still has the "!" marker and only "Keep the Med Crates moving, courier." The THEN line "A Roof in the Rain: Earn 237 more credits with Night Far..." is cut (DOM finding). |
| 286.5–329.8 | `077`–`086` | Moss follows on foot (a delivery rider with a yellow backpack); his speech bubble "Pier Nine was wild, boss. Best run I ever had." runs off the left edge of the screen (`078`). The script went twice into the wrong building (`int_b127`, an empty brick room with a bench and a wall-mounted sign) on the way to Pim: the script's doing, the door was on its line. Pim's Garage (`085`, `086`): a big shop-window prop fills the left half of the frame in front of the camera; Pim is the bearded old mechanic (the text calls Pim "her"; ringside-couriers-18). |
| 330.8–332.2 | `087`–`090` | Pim: "Patch Kit heals you fast. Static Grenade and Static Grenades stun crowds." (ringside-couriers-20). Offer "A Roof in the Rain", 50 credits. Accepted. "Buy Drip Loft in Lantern Ring for 400 credits. HOW: Stand at its door and press T to buy it." |
| 340–412 | `091`–`095` | To the "For sale: 400 / Drip Loft" sign by day. **Moss stands beside the player at the door, so the prompt stack reads "E Talk to Moss / T Tell Moss to wait here / U Part ways with Moss" and the purchase comes fourth, "Buy Drip Loft for 400 credits", with no key.** For 60 s the script pressed Interact and got Moss's two lines 17 times (ringside-couriers-28). The run ends here on the budget, with 663 credits and the Drip Loft unbought. ![buy prompt under Moss](img/ringside-couriers-12-buy-prompt-under-moss.webp) |

**Driving (for stream C).** One drive, in the Comet (`hover`, speed tier 5), from 82.3 s to 141.9 s:

| | |
|---|---|
| Getting in | Walked up to the parked Comet at Pim's Garage and pressed E (82.3 s); the hint "Steer with WASD: push where you want to go. Hold Shift to brake hard and drift. E gets you out." Speed 0 for the first second. |
| Leg 1: Pim's Garage to Ilsa's Clinic | about 42 tiles in 10.0 s (4.2 tiles/s); speeds on the HUD 30 to 39 km/h |
| Ram fight | Two drones killed by ramming at 36 km/h; no damage to the player |
| Leg 2 and the race | Lantern Ring to the Tide Docks and the 6-checkpoint race to Pier Nine: 14.5 s for about 55 tiles of race route (20 to 60 km/h), 16 s of the 30 left |
| Out | 141.9 s on the quay beside the Tide Crew Hangout |
| Skids and crashes | 63 skid events in 60 s of driving (one a second) and 24 crash events in the run. The Comet's condition bar went from full to red within the first two legs. A drift every second is the script's full-lock steering, but a bike that loses half its condition on a short ride across town would end "Do not wreck the Comet" for a person still learning |
| Camera | The chase camera stayed behind and a little above the bike at every speed, including on the quay and over the water (`040`–`048`); no clipping into buildings while driving. On foot in the narrow interiors it did not cope (ringside-couriers-29) |
| Traffic | Yellow hatchback Ring Cabs (68 horn events), 5 Cargo Hauler horns and 2 Patrol Cruiser sirens in the log; none of the haulers or cruisers is in a frame, so their art (#87) was not seen on screen |

After the race the script never drove again: the escape, the delivery and the walk to Pim's were on foot.

**What the fights cost (difficulty):**
- 0 knockouts and 1 arrest in 413 s.
- The only mission fight (2 Patrol Drones) was won by ramming them with the Comet, in 2.6 s, without damage; the drones appeared on the player (ringside-couriers-10).
- A street ambush ("Dock Bruisers are closing in to the northwest") came and went in 0.5 s as the player walked into the Hangout.
- The 2-star escape on foot cost 71 of 100 health in 47 s (hits of 32, 9 and five of 6; the log does not name the shooters), then the arrest at 29/100 for 8 credits, which also passed the escape stage (ringside-couriers-26).

So far "standard" plays gentle in fights and costly in chases: losing two stars on foot is the hard part, and it can be skipped by being caught.

**Not seen in this pass:** Neon Mile and the Rust Yards up close, every mission after "A Roof in the Rain" (Catch the Hauler's escape with stars on, ringside-couriers-05; Nell's escort, -08; the Relay Masts, -09; the crew choice, -02; the Spire, the boss and the finale, -03, -07), Calder's two looks, the Cargo Hauler, Patrol Cruisers and Dock Skiff on screen, the map legend with police on it (#103), the POI props below (the log-cabin safehouse slot, the lighthouse Signal Tower, the volcanic Spire Gate), Moss in the finale.

![POI props to check in the renderer](img/ringside-couriers-04-poi-props.webp)

#### Pass 2: stitched, every mission from botplay's saved start

TODO (pass 2): the stitched run (each mission from `states/`, tour mode) follows; it will cover the missions pass 1 did not reach.

#### Pass 3: a longer continuous run

TODO (pass 3): a continuous run with a larger budget, to reach Neon Mile and act 2 by play alone.

## Issues

Severity: **blocker** (cannot finish, or the game is not what was asked for at all), **major** (a person would likely stop, or a main promise is broken), **minor** (noticed, worked around), **polish**.
Area: sim, worldgen, verify, pipeline, runtime, assets, web, server.

Reproduction for every issue: the bundle above on seed `1321390350` with the bundle's balance; `scripts/heavy.sh node_modules/.bin/tsx scripts/study/botplay.ts study-runs/a/ringside-couriers` writes the states named below.

### ringside-couriers-01: "Talk to" and "Reach" stages finish the moment they begin when the player has ever talked to that person or seen that place, so several stages, two stealth stages among them, never happen
- **GitHub:** [#39](https://github.com/tomavia-game/gen_engine/issues/39)
- **Severity / area:** major / sim
- **Evidence:** the trace of every story mission: Borrowed Wheels stage 3 (talk Doc Ilsa), Word from the Tower stage 2 (talk Tock), Catch the Hauler stage 1 (reach Security Station, seen in the mission before), Nell's Way Out stage 1 (talk Brakka), The Coolant Key stages 1 and 2 in one tick (the second is "Reach the Coolant Pump in Rust Yards unseen" with `fail: spotted spire_security`; its `spawn_enemy security_gunner x2` fires after the stage is over), Two Crews, One Route stages 1, 2 and 3 in the tick it is accepted (`[443.8s] quest two_crews_one_route started` then advanced, advanced, done in the same tenth of a second). `botplay.md` lists these as "Stages never seen active".
- **Reproduce:** load `states/the_coolant_key.json` or `states/two_crews_one_route.json`, accept the mission from its giver, watch the tracker.
- **Expected:** a talk stage needs a conversation after the stage begins; a reach stage needs the player to arrive after it begins (or at least to be there, not to have been there once). A stealth stage must be playable.
- **First guess at the cause:** confirmed in code. `OBJECTIVE_IMPLS` in `packages/sim/src/logic/quests.ts`: `talk` is `g.d.talked.includes(o.ref)` and `reach` is `g.area.regionId === o.ref || g.d.landmarksSeen.includes(o.ref)`, both remembered for the whole game; `beginStage` evaluates progress at once ("Progress already made counts from the start"). That suits regional quests (talk to the elder once) but not open-world missions, which revisit the same givers and places. The model also wrote two "talk to Doc Ilsa" stages in a row and a reach and a reach-unseen of the same place, which the pipeline let through.
- **Why the build did not catch it:** the open-world bot passes these missions (a stage that passes by itself is a pass); no verify check flags a mission stage that completes in the tick it begins. The study's botplay flags it; verify has nothing like it.
- **Real player (pass 1):** Confirmed on screen twice. Borrowed Wheels: "Talk to Doc Ilsa" passed 0.4 s after it began while the player sat on the Comet outside the clinic (`035`, `036`). Pier Nine Pickup: accepted at 151.1 s, "Step 2 of 4" at 151.8 s, because the Ring Race the player had just taken ended at Pier Nine (`052`–`054`). A person sees the tracker skip a step they never did.

### ringside-couriers-02: the crew choice, the "choice that changes the ending" the creator asked for, can never be made; every game ends on the Gutter Route
- **GitHub:** [#40](https://github.com/tomavia-game/gen_engine/issues/40)
- **Severity / area:** major / sim (with verify)
- **Evidence:** Doc Ilsa's dialogue offers the choice only in the entry `[quest two_crews_one_route active & flag chose_tide_route not & flag chose_gutter_route not] -> route_choice`. The mission is completed in the tick it is accepted (01), so it is never active when the player can talk. The endings are `tide_route` if `chose_tide_route`, else `gutter_route` (no condition). The skip run ended with `ending:gutter_route` set without any choice.
- **Reproduce:** `states/two_crews_one_route.json`: talk to Doc Ilsa, accept, talk again: "The route is set. Go to the Security Station in Neon Mile, then drive to the Spire Gate..." (`route_after`).
- **Expected:** Ilsa asks "Who gets it?" and the answer picks the ending, as the plan and the mission description promise ("That crew rides with you to the Spire", which is not true either way, see 15).
- **First guess at the cause:** 01 (the talk stages pass by themselves). Second cause: the pipeline wrote the choice as dialogue gated on the mission being active instead of a `choice` stage the mission waits on, so nothing makes the mission wait for the answer.
- **Why the build did not catch it:** the brief's checklist item `c_has_choice_5` ("You choose Brakka or Vesh to run the medicine route, and the ending changes") is a static check (`has_choice`: some dialogue has choices) and passes. No bot looks for the choice nodes it never reached, and no check asks whether more than one ending is reachable.
- **Real player (pass 1):** Not reached in pass 1 (the run ended in act 1).

### ringside-couriers-03: the Governor's Spire is open from the first minute, the Spire Keycard opens nothing, and the game can be won without doing a single mission
- **GitHub:** [#41](https://github.com/tomavia-game/gen_engine/issues/41)
- **Severity / area:** major / pipeline (with verify)
- **Evidence:** no region connection has a gate (`neon_mile -> governors_spire` is `{"to":"governors_spire"}`); the only gate in the spec is the Med Valve Lever's `{kind:"boss", ref:"governor_calder"}`. Verify's own warnings: `item.key_unused` "Key spire_keycard opens nothing: no gate names it" and `flag.unused` for `spire_open` (set by The Coolant Key, read by nothing). The world's exit `to_governors_spire` at (123.5, 118) in Neon Mile is open; the boss and eight guards are there from the start. The skip run (fresh game, nothing done, god mode): entered, cleared, beat Calder, pulled the lever, won in 130 simulated seconds, with the Gutter Route ending. The win condition is `{kind:"flag", ref:"med_valve_on"}`, which the lever sets. The Keycard's own text: "Opens the door to the Governor's Spire in Neon Mile."
- **Reproduce:** new game; ride to the Spire Gate in Neon Mile (the "Spire Gate" landmark at 124, 115) and walk in.
- **Expected:** the Spire is sealed until the Keycard (the prompt's "break into the Governor's spire" and plan 0's "you open the door with the Spire Keycard"); the win comes only through the finale.
- **First guess at the cause:** guess: either the model never put a key gate on the Spire's connection, or a repair removed it: compile's gate settling (`packages/pipeline/src/compile/open/missions.ts`, "the gate is removed" when no mission gives the key before the way is needed) or the ladder's `openWays` (`open-ladder.ts`). `creatorChanges` (`packages/pipeline/src/stages/changes.ts`) does not report removed gates, so neither path would tell the creator. Independently, an open world whose win is a flag that a reachable lever sets can be won out of order.
- **Why the build did not catch it:** `item.key_unused` and `flag.unused` are warnings and do not block. Verify plays missions in story order; nothing tries to reach the finale's region or the win before the finale, and the brief's checklist has no "the Spire is locked until the Keycard" item.
- **Real player (pass 1):** Not tested in pass 1 (the Spire is in Neon Mile, which the run did not reach).

### ringside-couriers-04: the hover-bike chase the creator asked for in the plan review was cut, and so was the hauler chase; the creator was told only that the missions were "made simpler"
- **GitHub:** [#42](https://github.com/tomavia-game/gen_engine/issues/42), [#48](https://github.com/tomavia-game/gen_engine/issues/48)
- **Severity / area:** major / pipeline (with verify)
- **Evidence:** plan 1: "Juno and Moss chase Roan's Interceptor on hover-bikes through Neon Mile to the Spire Gate". Shipped finale stage 1: `{"text":"Drive to the Spire Gate in Neon Mile","objective":{"type":"drive","ref":"","to":"spire_gate"},"begin":[],"fail":[]}`, the exact shape `simplify` leaves when a chase becomes a drive. Catch the Hauler stage 2 is the same. The notice: "\"Spire Gate Run\" was made simpler to be playable: Drive to the Spire Gate in Neon Mile; Clear the Spire Guards in Guard Hall; ...". The reconstructed chase (above) softlocks when the bot takes the Drizzle (speed 2) after the Interceptor (speed 5), and passes on a Comet (speed 5).
- **Reproduce:** read the shipped stages; for the chase itself, put the stage back as above and run `trace` from `states/spire_gate_run.json`.
- **Expected:** the chase ships (it is the one thing the creator asked for in review), tuned so the courier's own bike can win it: a pursued vehicle no faster than the vehicle the stage gives or the player has, or the stage giving a Comet (`give_vehicle`), with Moss along. If it must go, the notice says so in plain words: "The hover-bike chase that opens the last mission was removed: the playtest could not catch the Interceptor."
- **First guess at the cause:** the ladder's `simplify` (`packages/pipeline/src/stages/open-ladder.ts`, `case "chase"`) turns any failing chase into a drive. Guess, from the reconstruction: the pursued vehicle (Interceptor, speed tier 5) outruns the starting hover-bike (tier 2) and the stage gives no faster one; the model chose the fastest law car as the target. `creatorChanges` lists the new stage lines instead of naming what was lost, and does not check the result against the plan the creator approved or the change they asked for.
- **Why the build did not catch it:** the ladder did what it is built to do; nothing compares the shipped finale with the approved plan or with the review's change request. The chase bot takes the nearest vehicle, not the fastest it can get, so it may fail chases a person would win by picking a Comet.
- **Real player (pass 1):** Not reached in pass 1.

### ringside-couriers-05: "Escape the Spire Security" passes 0.1 s after it begins, with 3 wanted stars still on, in a stage whose fail condition is "reach 3 stars"
- **GitHub:** [#71](https://github.com/tomavia-game/gen_engine/issues/71)
- **Severity / area:** minor / sim (with pipeline)
- **Evidence:** Catch the Hauler stage 3: `objective {"type":"escape","ref":"spire_security"}`, `begin add_wanted 2`, `fail wanted 3`. Trace: `t=175.4s ... active:2:0/1 | Get out of sight of the Spire Security. | wanted 3` then `t=175.5s ... done | wanted 3`. The next mission then waits 62 s for the 3 stars to go.
- **Reproduce:** `states/catch_the_hauler-3.json`.
- **Expected:** an escape stage ends when the wanted level is gone (the instruction elsewhere: "Lose the Spire Security: get out of sight and leave the search circle"), and a stage never starts by meeting its own fail condition.
- **First guess at the cause:** `escaped()` in `packages/sim/src/open/missions/objectives.ts`: with `o.ref` set it is only `!seenBy(faction)`, which holds at once when no officer has line of sight. The compile let a `begin add_wanted 2` sit beside `fail wanted 3`, which fails the moment one more star is gained (or at once, if the player arrived with one).
- **Why the build did not catch it:** the bot passes; no check for an escape stage finishing with stars on, or for a begin action that meets its own stage's fail condition.
- **Real player (pass 1):** Not reached in pass 1 (Catch the Hauler is act 2). A related defect was seen in Pier Nine Pickup: the escape stage passed when the player was arrested (ringside-couriers-26).

### ringside-couriers-06: the text still describes the missions the ladder removed: "Chase Roan's security hauler ... and wreck it", "Heard you wrecked a hauler"
- **GitHub:** [#72](https://github.com/tomavia-game/gen_engine/issues/72)
- **Severity / area:** minor / pipeline
- **Evidence:** Catch the Hauler description: "Reach the Security Station in Neon Mile, then escape the Spire Security. Chase Roan's security hauler through Neon Mile and wreck it to get Doc Ilsa's medicine back." Ilsa while it is active: "The hauler is heavy, so wreck it and get out clean." Brakka's call after: "Heard you wrecked a hauler. Nice." The finale description ends "Reach the Glass Plaza in Neon Mile and meet Moss", which no stage asks for; Calder's call before the finale: "Roan's Interceptor now guards my gate".
- **Reproduce:** the quest log and calls in play, or `inspect.md`.
- **Expected:** what a mission says matches what it asks.
- **First guess at the cause:** `reconcileQuests` (`packages/pipeline/src/text/final.ts`) drops sentences that name a removed target, matching names by phrase; "Roan's security hauler" does not phrase-match the removed vehicle's name, and calls, dialogue nodes and the finale's description are not reconciled the same way. Guess for the finale's "meet Moss": a stage at Glass Plaza was dropped and its sentence survived.
- **Why the build did not catch it:** `plainTextIssues` checks style, not whether text matches the stages; the "fresh text" pass reported nothing.
- **Real player (pass 1):** Not reached in pass 1.

### ringside-couriers-07: the boss fight happens under "Clear the Spire Guards in Guard Hall"; "Defeat Governor Calder" is never shown as a step
- **GitHub:** [#73](https://github.com/tomavia-game/gen_engine/issues/73)
- **Severity / area:** minor / sim (with pipeline)
- **Evidence:** finale stage 2 is `clear governors_spire`; `regionCleared` (`packages/sim/src/logic/quests.ts`) counts spawns of kind `enemy` or `boss`, so Calder must die for it to finish, and stage 3 (`defeat governor_calder`) passes in the tick it begins. The bot's log during the fight alternates "Defeat every enemy at Governor's Spire (1 left)" and "(2 left)" as Calder summons guards.
- **Reproduce:** `states/spire_gate_run-2.json`.
- **Expected:** the tracker names the boss when the boss is what is left, and the boss's own stage is the one that ends on his defeat.
- **First guess at the cause:** the compile accepted a `clear` stage of the boss's own region before the boss stage; the clear objective includes bosses by design.
- **Why the build did not catch it:** the bot passes; no check that a stage after a clear of the same region can still be meaningful.
- **Real player (pass 1):** Not reached in pass 1.

### ringside-couriers-08: after the escort the guide sends the player to the wrong district: "Talk to Nell at the Glass Plaza in Neon Mile" while Nell stands at the Drip Loft in Lantern Ring
- **GitHub:** [#74](https://github.com/tomavia-game/gen_engine/issues/74)
- **Severity / area:** minor / sim
- **Evidence:** trace at 258.2 s: player at (194.8, 187.3) beside the Drip Loft, instruction "Talk to Nell at the Glass Plaza in Neon Mile." The bot (which follows the target, not the words) finished it in 1.9 s; a person reading the tracker would ride 90 tiles back to Neon Mile.
- **Reproduce:** `states/nells_way_out-4.json`, read the tracker.
- **Expected:** "Talk to Nell at the Drip Loft in Lantern Ring" (the stage's own line says so).
- **First guess at the cause:** confirmed in code: `Planner.npcWhere` (`packages/sim/src/guide/plan.ts`) words the place from the NPC's home landmark when the placement's *spawn* point is near it (`p.spawn.x`, `p.spawn.y`), not from where the NPC is now; an escorted NPC keeps the spawn point of home.
- **Why the build did not catch it:** the bot steers by the target position; no check compares the words of the guide with where the target actually is.
- **Real player (pass 1):** Not reached in pass 1.

### ringside-couriers-09: "Destroy 3 Relay Mast As"; the masts named B and C are in the world but do not count
- **GitHub:** [#46](https://github.com/tomavia-game/gen_engine/issues/46), [#92](https://github.com/tomavia-game/gen_engine/issues/92)
- **Severity / area:** minor / pipeline
- **Evidence:** stage `destroy relay_box_a x3`, text "Destroy 3 Relay Mast As at the Relay Masts in the Rust Yards", engine line "Smash 3 Relay Mast As ... (0 of 3)". Objects: `relay_box_a` "Relay Mast A", `relay_box_b` "Relay Mast B" at the Relay Masts, `relay_box_c` "Relay Mast C" at the Coolant Pump, plus `relay_box_a_b` and `relay_box_a_c`, both named "Relay Mast A". A player who smashes B (beside A) sees no progress; C sits at the Coolant Pump, a mission away.
- **Reproduce:** `states/masts_down-2.json`.
- **Expected:** "Destroy the 3 Relay Masts", counting A, B and C.
- **First guess at the cause:** confirmed in code: `ensureTargets` in `packages/pipeline/src/compile/open/missions.ts` counts only objects whose id is the ref or starts with `ref_`, so for `relay_box_a` it found one and added two copies of A with A's name. The guide's plural adds "s" to a name ending in a letter.
- **Why the build did not catch it:** `plainTextIssues` has no rule for plurals of names ending in a single capital letter or digit; nothing flags breakables no stage counts.
- **Real player (pass 1):** Not reached in pass 1.

### ringside-couriers-10: Bounty Board's four Security Gunners spawn on top of the player and the activity is over in 1.3 s; its offer card names the wrong district
- **GitHub:** [#75](https://github.com/tomavia-game/gen_engine/issues/75), [#76](https://github.com/tomavia-game/gen_engine/issues/76)
- **Severity / area:** minor / sim
- **Evidence:** trace from `states/a2_bounty_board.json`: accepted at (141.5, 122.5) beside the Security Station; kills at 1.0, 1.1 and 1.3 s; "Reach the Security Station" passes at once (01). Offer card: "Defeat 4 Security Gunners in the Rust Yards (0 of 4)"; after accepting: "in Neon Mile". The same spawn rule puts Borrowed Wheels' two drones on the player as they arrive at the clinic.
- **Reproduce:** `states/a2_bounty_board.json`, accept at the Security Station.
- **Expected:** the gunners arrive from out of sight (`OPEN_FAIR`: nothing hostile appears inside what the player can see), and the fight is a fight.
- **First guess at the cause:** `spawn_enemy` in `packages/sim/src/logic/index.ts` places enemies within 2.5 tiles of the named place with no regard for the player; the open-world fairness floor is applied to ambient spawns, not to mission begin actions. The offer text is worded before the stage begins, apparently from the nearest gunner placement elsewhere (guess).
- **Why the build did not catch it:** the bot passes; the study's 1.3 s note is the only flag. No verify check for mission spawns in sight.
- **Real player (pass 1):** Confirmed on screen for Borrowed Wheels: the two Patrol Drones appeared at the clinic as the player rode up and died to two rams of the Comet in 2.6 s (`033`–`035`). The Bounty Board was not reached.

### ringside-couriers-11: "Yard Courier" promises Patch Kit deliveries from Gutter Crew Camp and sends the player to drive taxi fares in Lantern Ring
- **GitHub:** [#77](https://github.com/tomavia-game/gen_engine/issues/77)
- **Severity / area:** minor / pipeline
- **Evidence:** stage `{"type":"job","ref":""}`, text "Finish 2 deliveries from Gutter Crew Camp", description "Carry Patch Kits from Gutter Crew Camp to clinics in the ring"; engine line "Go to Cab Rank in Lantern Ring to start Night Fares (0 of 2)"; the bot drove from the Rust Yards to Lantern Ring and did two taxi fares. The game has a courier job (Parcel Run at Dock Depot), and no job at Gutter Crew Camp.
- **Reproduce:** `states/a3_yard_courier.json`.
- **Expected:** a courier job at Gutter Crew Camp, or the stage naming the job it really is.
- **First guess at the cause:** the model left the job ref empty and the compile did not resolve it or add a job at the camp; the sim takes any job.
- **Why the build did not catch it:** an empty job ref is valid; no text check compares the stage line with the job it runs.
- **Real player (pass 1):** Not reached in pass 1.

### ringside-couriers-12: "Word from the Tower" starts with a timed "Drive to the Signal Tower" given at the Signal Tower; the description says "Climb the Signal Tower"
- **GitHub:** [#78](https://github.com/tomavia-game/gen_engine/issues/78)
- **Severity / area:** minor / pipeline
- **Evidence:** Tock stands at `signal_tower`; stage 1 `drive -> signal_tower`, timer tier 2, `fail time_out`, call "Come up and I'll sell you the good parts." The bot was 1.3 tiles from the tower when the stage began and needed 5 s only to get into a vehicle. Nothing is climbed.
- **Reproduce:** `states/word_from_the_tower.json`.
- **Expected:** the first stage goes somewhere: climb to the tower's roof (the game has rooftops), or the mission is offered elsewhere.
- **First guess at the cause:** the pipeline does not check a stage's destination against where the mission is offered; the "climb" intent has no objective and was written as a drive.
- **Why the build did not catch it:** the bot passes; no check for a travel stage whose destination is the start.
- **Real player (pass 1):** Not reached in pass 1.

### ringside-couriers-13: two different places called "Drip Loft" in Lantern Ring, 33 tiles apart
- **GitHub:** [#79](https://github.com/tomavia-game/gen_engine/issues/79)
- **Severity / area:** minor / pipeline
- **Evidence:** world POIs: `drip_loft` (safehouse, 197.5, 182) and `drip_loft_2` (property, 173.5, 200), both named "Drip Loft". The property for sale sits at `drip_loft_2`; "A Roof in the Rain" stage 2 "Reach the Drip Loft" and the home are `drip_loft`.
- **Reproduce:** the map in the real player; `inspect.md` landmarks.
- **Expected:** one Drip Loft, bought and lived in at the same door.
- **First guess at the cause:** the property's `at` was written as a new landmark with the same name (`compile/open/flesh/prepare.ts` adds a landmark for a property whose place is missing, guess) instead of reusing the safehouse landmark.
- **Why the build did not catch it:** no duplicate-landmark-name check.
- **Real player (pass 1):** Confirmed on screen: the map lists "Drip Loft (Home)" and "For sale: Drip Loft (400)" as two markers (`022`, ![map](img/ringside-couriers-09-map-two-drip-lofts.webp)); the run discovered "Drip Loft" (the property) at 19.9 s, and the purchase sign stands at the second one (`091`–`095`).

### ringside-couriers-14: lines in the wrong mouths and engine grammar: the villain tells you where he waits, the security chief and the whistleblower give directions, people talk about themselves in the third person
- **GitHub:** [#50](https://github.com/tomavia-game/gen_engine/issues/50), [#70](https://github.com/tomavia-game/gen_engine/issues/70), [#92](https://github.com/tomavia-game/gen_engine/issues/92)
- **Severity / area:** minor / pipeline
- **Evidence:** Calder: "The Governor Calder waits here at Governor's Spire. Be ready. Dock Bruisers charge in straight lines, little courier; sidestep, then strike." Roan (antagonist): "Head on to the Rust Yards next, if you can." Nell before you meet her: "Head on to the Rust Yards next, courier." Brakka: "Talk to Brakka at the Tide Crew Hangout. That is me, kid!" Doc Ilsa: "Talk to Doc Ilsa at Ilsa's Clinic once more when you are ready" and, at her clinic, "Reach Ilsa's Clinic in Lantern Ring, and we pick a crew". Engine lines: "Defeat the Governor Calder at Governor's Spire", finale description "defeat the Governor Calder". Boss text: phase 3 "Run the other way and jump the gap!" (top view, no gap); lose text "Hit him from behind when his shield is down" against the bark "Beat my guards to break it".
- **Reproduce:** talk to each in play; `inspect.md` "Conversations".
- **Expected:** a rival threatens, a giver gives, nobody names themselves as a destination; "Governor Calder" without "the".
- **First guess at the cause:** confirmed in code: `directionLine` (`packages/pipeline/src/text/templates.ts`, "A bystander's useful line") is applied by the text pass to any NPC (`templates.ts:319`, `stale.ts:68`, `briefing.ts:55`), including rivals and the boss's NPC, using the region list order; stage instructions are pasted into the giver's own mouth unchanged. `bossInSentence` (`packages/spec/src/words.ts`) adds "the" because `HONORIFICS` has no "governor" (it has "mayor", "judge", "sheriff").
- **Why the build did not catch it:** `plainTextIssues` checks length and plainness, not speaker role or self-reference.
- **Real player (pass 1):** Confirmed on screen: Brakka's "Reach the Pier Nine at the Tide Docks, kid!" (`050`) and Moss's "Head on to Neon Mile next, boss! Ride the Tide Docks road to get there." before he has joined (`058`).

### ringside-couriers-15: promises the game does not keep
- **GitHub:** [#50](https://github.com/tomavia-game/gen_engine/issues/50)
- **Severity / area:** minor / pipeline
- **Evidence:** "That crew rides with you to the Spire" (no crew in the finale; 02); "Vesh helps" (Masts Down: Vesh stays in camp); loop "each delivery wins trust that opens new districts" and Vesh's call "Nell is safe, so the Rust Yards are open" (every district is open from the start); act 3 "Pier Nine is locked down" (it is not); Spire Keycard "Opens the door to the Governor's Spire" (03); Quiet Boots "A gift from the Tide Crew at Pier Nine" (Brakka gives them in Nell's Way Out, at the Hangout, and the player has `sneak` from the start); Dart Pistol "Doc Ilsa gives it to you after your first story mission" and her call "Use the Dart Pistol from range" during that mission (it is the player's secondary weapon from the start); Doc Ilsa before the finale: "Go to the Security Station in Neon Mile, then drive to the Spire Gate" (the finale has no Security Station stage); Nell "can be lost or saved" (failing the escort retries it; no ending reads it).
- **Reproduce:** `inspect.md` "Player-facing text".
- **Expected:** each sentence true in this game.
- **First guess at the cause:** the text was written for the plan, and `refreshText` (`packages/pipeline/src/text/`) only rewrites lines that name removed things; a promise about a mechanic (a gate, a follower, a gift's place) is not checked.
- **Why the build did not catch it:** no check that a gift, a gate or a follower a line promises exists.
- **Real player (pass 1):** Confirmed on screen: the offer card lists "The Dart Pistol" as the reward, Doc Ilsa calls "Use the Dart Pistol from range" during the mission, and the toast "+1 Dart Pistol" comes for a gun already held, which has no darts at all (ringside-couriers-27). Brakka promises "Quiet Boots and Moss as a rider" at Pier Nine; Moss joined at the clinic and no boots came.

### ringside-couriers-16: vehicles are drawn as other vehicles: the Comet hover-bike as a bubble car, the Cargo Hauler as a rusty pickup, the law's cruisers as civilian sports cars, the Dock Skiff as a pirate sloop
- **GitHub:** [#87](https://github.com/tomavia-game/gen_engine/issues/87)
- **Severity / area:** minor / pipeline (asset choice)
- **Evidence:** ![vehicles](img/ringside-couriers-01-vehicles.webp) Rows from the top: `veh_hover_car` for the Comet ("low magenta hover-bike, long swept body"), `veh_hover_bike` for the Drizzle, `veh_pickup` for the Cargo Hauler ("wide grey cargo truck, stacked crate bed"), `veh_muscle_car` (orange, black stripes, no light bar) for the Interceptor ("black low interceptor, red light bar, gold Spire crest"), `veh_sports_coupe` (red, white stripe) for the Patrol Cruiser ("white and navy sleek cruiser, blue light bar"), `veh_pirate_sloop` (patched sail, crow's nest) for the Dock Skiff. The library has `veh_box_truck`, `veh_police_cruiser` (roles `police`, `law`, `siren`) and `veh_taxi`; the Ring Cab got the plain `veh_hatchback`.
- **Reproduce:** `assets.json` slots `vehicle:*`; library files under `library/vehicle/`.
- **Expected:** both hover-bikes drawn as hover-bikes; police cars that look like police; a cargo truck.
- **First guess at the cause:** confirmed in code: `packages/pipeline/src/assets/offline.ts` gives every vehicle one group and prefers an asset not yet used in the group if it scores within 75% of the best, so the second hover vehicle took the hover car; `openNeeds` (`packages/pipeline/src/assets/open.ts`) makes the strict pool by kind role, and `veh_police_cruiser` has role `car`, not `fast_car`, so a siren vehicle of kind `fast_car` never reaches it (the `prefer: ["siren","police"]` hint cannot help outside the pool).
- **Why the build did not catch it:** the asset table's "poor match" flag is informational; no check that two vehicles of the same kind keep their shape, or that siren vehicles get police art.
- **Real player (pass 1):** The Comet is confirmed on screen as the teal-and-silver bubble-canopy hover car (`031`–`048`). Ring Cabs are the yellow hatchback. The Cargo Hauler, the Patrol Cruisers and the Dock Skiff were in the log but in no frame.

### ringside-couriers-17: item icons that are other things: the Comet Bike is a crystal shard, the Dart Pistol a golden sword, Static Grenades a firebomb bottle
- **GitHub:** [#55](https://github.com/tomavia-game/gen_engine/issues/55), [#88](https://github.com/tomavia-game/gen_engine/issues/88)
- **Severity / area:** polish / pipeline (asset choice)
- **Evidence:** ![icons](img/ringside-couriers-02-item-icons.webp) Left to right: Comet Bike (`itm_comet_shard`), Dart Pistol item (`itm_sunsteel_sword`), Static Grenades ammo (`itm_firebomb`, fire, not electric), Static Grenade item (`itm_round_bomb`), Rain Charms (`itm_silver_star`), Rain Charm (`itm_lantern_charm`: one collectible, two icons, neither a raindrop), Med Crate (`itm_health_pack`, fine), and the Static Grenade *weapon* held in the hand: `wpn_blaster`, a ray gun, for a thrown canister; `wpn_pistol` for the Dart Pistol is fine.
- **Reproduce:** `assets.json`, `library/item/`, `library/weapon/`.
- **Expected:** icons that show the thing; a vehicle item shows the vehicle's art.
- **First guess at the cause:** text matching on names ("comet", "sword"-less "pistol" lost to colour words); no rule that a `vehicle` item takes its vehicle's art or that a thrown weapon takes a thrown sprite.
- **Why the build did not catch it:** flagged as poor match in only two of these; not blocking.
- **Real player (pass 1):** Seen: the Dart Pistol's HUD card shows a plain pistol (fine). The other icons were not opened in the run.

### ringside-couriers-18: one character, two looks, two art styles: Calder is a chibi mad scientist when you talk to him and a white-and-gold paladin when you fight him
- **GitHub:** [#55](https://github.com/tomavia-game/gen_engine/issues/55), [#57](https://github.com/tomavia-game/gen_engine/issues/57), [#62](https://github.com/tomavia-game/gen_engine/issues/62)
- **Severity / area:** polish / pipeline (asset choice)
- **Evidence:** ![cast](img/ringside-couriers-03-cast.webp) Left to right: Vesh (`chr_steam_mechanic`, a chibi girl with a giant wrench among an otherwise realistic cast), Roan the security chief (`chr_m_clerk`, a clerk in a green visor holding a coffee), Governor Calder as an NPC (`npc_scientist`, chibi, wild white hair, beaker), Governor Calder as the boss (generated, armoured paladin with a glass shield), Pim (`chr_m_mechanic`, an old bearded man; the text calls Pim "her"). Spire Guard and Riot Warden share `enm_m_riot_officer`. The Rain Commuter ped ("clear hooded raincoat, glowing umbrella") is `chr_m_businesswoman` on a phone.
- **Reproduce:** `assets.json` slots `npc:*`, `boss:*`, `enemy:*`, `ped:*`.
- **Expected:** a boss who is also an NPC uses one look; one style across the cast.
- **First guess at the cause:** the NPC slot and the boss slot are chosen separately; the generated boss image is not reused for the NPC; chibi assets are not kept out of a realistic cast.
- **Why the build did not catch it:** only "shared" is flagged; no check for the same character in two slots.
- **Real player (pass 1):** Pim on screen is the bearded old mechanic in overalls (`085`–`087`), while the Rain Charm text says "her garage wall". Calder, Vesh and Roan were not reached.

### ringside-couriers-19: the map legend calls Spire Security "the police"
- **GitHub:** [#103](https://github.com/tomavia-game/gen_engine/issues/103)
- **Severity / area:** minor / runtime (to confirm in the real player)
- **Evidence:** `packages/runtime/src/ui/open/markers.ts` hard-codes "Police chasing you", "Garage (repair, lose the police)" and "Police station" (the Security Station is a `station` POI). The wanted advice (`ui/open/status.ts`) uses the faction name, so the HUD and the legend will disagree.
- **Reproduce:** open the map with a wanted level (real player, part 2).
- **Expected:** "Spire Security chasing you", "Security Station".
- **First guess at the cause:** legend labels are constants, not read from `spec.open.wanted.faction`.
- **Why the build did not catch it:** no text check on runtime labels.
- **Real player (pass 1):** Not seen: the map legend in pass 1 had no police entry (`022`), and the wanted meter names the faction correctly ("Spire Security can see you. Break line of sight, then leave the circle.", `061`–`064`).

### ringside-couriers-20: the shop sells "Static Grenade" (150) and "Static Grenades" (20), and Pim says "Static Grenade and Static Grenades stun crowds"
- **GitHub:** [#111](https://github.com/tomavia-game/gen_engine/issues/111)
- **Severity / area:** polish / pipeline
- **Evidence:** items `static_grenade_item` (weapon, "Static Grenade") and `static_grenades` (ammo, "Static Grenades"); Pim's shop line.
- **Expected:** the ammo is called something else ("Grenade Pack", "3 Static Grenades").
- **First guess at the cause:** the arsenal closure names an ammo item after its weapon in the plural.
- **Why the build did not catch it:** no near-duplicate name check across items.
- **Real player (pass 1):** Confirmed on screen: Pim says "Patch Kit heals you fast. Static Grenade and Static Grenades stun crowds." (`087`).

### ringside-couriers-21: the change notice is wrong about Pier Nine and silent about what each simplification removed
- **GitHub:** [#48](https://github.com/tomavia-game/gen_engine/issues/48)
- **Severity / area:** minor / pipeline
- **Evidence:** "\"Pier Nine Pickup\" was made simpler to be playable (what was caught or grown is now found on the spot)": this game has no creatures and no crops. All four entries list the new stage lines and never the lost thing (a chase, a timer, a fail condition).
- **Expected:** "Pier Nine Pickup: the delivery no longer fails when [condition]"; "Spire Gate Run: the hover-bike chase that opened it was removed".
- **First guess at the cause:** confirmed in code: `creatorChanges` (`packages/pipeline/src/stages/changes.ts`) sets `fished` when any authored stage with the same item ref lacked a `spawn_item`, which the deliver stage of the same crates always does, even though the collect stage's `spawn_item` was put there by the compile. The message is built from `q.stages.map(s => s.text)` of the shipped mission rather than from the difference.
- **Why the build did not catch it:** `changes.ts` has tests for the cases it names, not for a collect-then-deliver mission.
- **Real player (pass 1):** (Build-time issue; nothing to see in the player.)

### ringside-couriers-22: truncated and contradictory metadata: the sheet summary ends "to restore the", `meta.tone` ends "against a", `meta.minutes` is 30 for a 10 to 15 minute game
- **GitHub:** [#93](https://github.com/tomavia-game/gen_engine/issues/93), [#117](https://github.com/tomavia-game/gen_engine/issues/117)
- **Severity / area:** polish / server (intake summary) and pipeline (meta)
- **Evidence:** intake `summary` (shown on the sheet); `meta.tone` "Rainy, neon-lit and tense, with a hopeful heart: small kindnesses against a"; `meta.minutes: 30` while the sheet said `standard` and both plans said 15.
- **Expected:** whole sentences; minutes from the chosen length.
- **First guess at the cause:** a hard character cap on model strings without cutting at a sentence end; `meta.minutes` taken from the model rather than the length answer (guess).
- **Why the build did not catch it:** no check on cut-off strings outside the player-facing text set.
- **Real player (pass 1):** (Build-time issue; nothing to see in the player.)

### ringside-couriers-23: while the plan is written (twice, 3.3 minutes) the progress screen shows 5% and every stage pending
- **GitHub:** [#113](https://github.com/tomavia-game/gen_engine/issues/113)
- **Severity / area:** polish / server
- **Evidence:** `timeline.jsonl` from 06:49:23 to 06:51:15 and 06:51:30 to 06:52:55: `pct 5`, `brief:pending`, no note.
- **Expected:** "Designing the game" running, with a note ("Writing the plan", "Revising the plan with your change").
- **First guess at the cause:** the plan phase does not update the `brief` stage; it is only marked done (11 ms) after approval.
- **Why the build did not catch it:** no test on stage notes during review.
- **Real player (pass 1):** (Build-time issue; nothing to see in the player.)

### ringside-couriers-24: the Ring Race is six seconds long
- **GitHub:** [#110](https://github.com/tomavia-game/gen_engine/issues/110)
- **Severity / area:** polish / pipeline
- **Evidence:** six checkpoints between (116, 195) and Pier Nine (120, 236), passed at 0, 2.4, 3.4, 4.4, 5.3 and 6.0 s by the bot on the Comet the stage gives.
- **Expected:** a race worth a reward: the route through other streets or districts, a minute or more.
- **First guess at the cause:** start and finish are 45 tiles apart and the checkpoints are spaced at the minimum (`raceSpacing` in tuning); the pipeline accepted a race between two places in one district.
- **Why the build did not catch it:** no minimum race length.
- **Real player (pass 1):** Seen: the script's race took 14.5 s with 16 s of the 30 left (`042`–`046`): a short run along one waterfront, but it reads as a race on screen, with a gate beam at each checkpoint.

### ringside-couriers-25: the "rain-soaked orbital ring station" is drawn as a dry red-brick old town with gas lamps and cobbles under a blue sky
- **GitHub:** new (related to [#59](https://github.com/tomavia-game/gen_engine/issues/59) and [#89](https://github.com/tomavia-game/gen_engine/issues/89))
- **Severity / area:** major / pipeline (with runtime for the rain)
- **Evidence:** every outdoor frame of pass 1: red-brick terraces with sash windows, cobbled roads, Victorian gas lamps and park benches in Lantern Ring (`006`–`008`, `028`, `069`–`095`), wooden quays and corrugated warehouses at the Tide Docks (`040`–`060`), a starry night sky and, from 05:00, a clear blue day sky (`069`–`095`). The only sci-fi touches are a few neon arrow signs, the bubble car and glass towers far off in Neon Mile. Rain is at most a few faint white streaks at night and gone by day, although every district but the Rust Yards has `weather: "rain"`. The spec chose `biome: "city"` with `style: "oldtown"` for the home district, `harbor` and `downtown`; the library has a space-station street kit (`tex_fb_facade_station_hull`, `tex_fb_facade_station_module`, `tex_fb_space_station_road`, `_roof`, `_sidewalk`, `plat_space_station`) that the game does not use. The title card (a neon spire, armoured guards, rain) promises a different place. ![opening](img/ringside-couriers-05-opening-brick-street.webp) ![by day](img/ringside-couriers-06-day-no-rain.webp)
- **Reproduce:** load the play page and look around Lantern Ring; wait for 05:00 sim time.
- **Expected:** station streets: hull and module facades, metal decks, neon, and rain that reads as rain (and a night that stays night if the world is "rain-soaked neon"), as the prompt and the tone answer ("Neon sci-fi city: glowing signs, wet streets") asked.
- **First guess at the cause:** guess: the district style comes from the model's skeleton (`oldtown`, `harbor`, `downtown`), and the terrain slots (`terrain:city:*`, `terrain:harbor:*`) are picked by biome, with no setting axis (sci-fi, period, fantasy) that would send a station prompt to the station kit; the same gap as the 1930s town that got modern cars (#89). The day and night clock overrides the districts' `lighting: "night"`, and the rain particles are too faint to read at 1280 x 720 (guess, runtime).
- **Why the build did not catch it:** nothing compares the world's look with the prompt's setting; the visual check (screenshots at build time) was skipped for this harness-made game, and it looks for broken frames, not for the wrong setting.
- **Real player (pass 1):** found here.

### ringside-couriers-26: getting arrested completes "Lose the Spire Security"
- **GitHub:** new (related to [#71](https://github.com/tomavia-game/gen_engine/issues/71))
- **Severity / area:** minor / sim
- **Evidence:** `log.jsonl` tick 14496 (241.9 s): `busted` (cost 8), `wanted 2 -> 0`, then in the same tick `quest pier_nine_pickup advanced: Bring 3 Med Crates to Doc Ilsa...` and the toast "You lost the Spire Security." The player was caught at 29/100, kept the crates, woke in the Drip Loft and delivered them. ![busted](img/ringside-couriers-11-busted-no-card.webp)
- **Reproduce:** `states/pier_nine_pickup-3.json`; stand still in sight of the Spire Security until arrested.
- **Expected:** an arrest fails the escape (or the mission, "You were caught: try again"); the crates are taken.
- **First guess at the cause:** `escaped()` in `packages/sim/src/open/missions/objectives.ts` checks only that the wanted level is under the goal (or that no officer sees the player); an arrest clears the wanted level, so the stage passes. Nothing in the mission listens for `busted`.
- **Why the build did not catch it:** the bot escapes by hiding and never gets caught; no test of an arrest during an escape stage.
- **Real player (pass 1):** found here.

### ringside-couriers-27: the Dart Pistol has no darts, while the call and the hint say to fire it
- **GitHub:** same defect as [#130](https://github.com/tomavia-game/gen_engine/issues/130) (cannery-row's Revolver with no rounds)
- **Severity / area:** minor / sim
- **Evidence:** from the first second the weapon card reads "DART PISTOL 0/16 \| 0" (`031`–`095`); the hint "Press K to fire the Dart Pistol." (92.0 s and 94.7 s), Doc Ilsa's call "Use the Dart Pistol from range." and the reward "+1 Dart Pistol" (95 s) change nothing. Dart Packs are sold at Pim's. ![no darts](img/ringside-couriers-08-dart-pistol-no-ammo.webp)
- **Reproduce:** new game; look at the weapon card.
- **Expected:** a starting gun with a magazine, and a reward of the gun with ammo, or no hint to fire it.
- **First guess at the cause:** the player's `secondary` weapon and `give_item dart_pistol` grant the gun without its `dart_ammo`; same path as #130.
- **Why the build did not catch it:** the bot fights with the baton and by ramming; no check that a weapon the tutorial names can fire.
- **Real player (pass 1):** found here.

### ringside-couriers-28: with Moss beside you the Drip Loft cannot be bought from the keyboard: his orders take E, T and U, and the purchase gets no key while the guide says "press T"
- **GitHub:** new
- **Severity / area:** minor / runtime
- **Evidence:** `091`–`095` (340–412 s): at the for-sale sign the prompt stack is "E Talk to Moss / T Tell Moss to wait here / U Part ways with Moss / Buy Drip Loft for 400 credits" (no key on the last), while the tracker's HOW says "Stand at its door and press T to buy it." The script pressed Interact 17 times and opened Moss's lines each time; the story mission did not move for 60 s. ![buy prompt under Moss](img/ringside-couriers-12-buy-prompt-under-moss.webp)
- **Reproduce:** after Pier Nine Pickup (Moss following) accept A Roof in the Rain and walk to the "For sale: Drip Loft" sign with Moss.
- **Expected:** the step the guide names keeps the key the guide names (the purchase on T, or the companion's orders moved off the keys while a story step's action is on offer).
- **First guess at the cause:** confirmed in code: `packages/runtime/src/input/prompts.ts` gives Interact, option (T) and option2 (U) in list order, with the nearby (companion) acts before the city prompts, so a companion standing within talk reach pushes "Buy" to a button only. The guide's how line (`registerHow("buy", ...)` in `packages/sim/src/open/city/how.ts`) always says `{option}`. A person who presses T tells Moss to wait at the very door, which keeps him in reach.
- **Why the build did not catch it:** the bot buys through the sim's command, not the keys; no test of the prompt stack with a companion at a door.
- **Real player (pass 1):** found here. A person with a mouse can click the button; one who follows the guide on the keyboard cannot buy.

### ringside-couriers-29: in small interiors the chase camera looks at a wall, with the player cut off at the bottom of the screen and the person to talk to out of view
- **GitHub:** new (related to [#144](https://github.com/tomavia-game/gen_engine/issues/144))
- **Severity / area:** minor / runtime
- **Evidence:** Ilsa's Clinic (`014`, `015`, `071`), `int_b58` (`010`, `011`), `int_b127` (`079`–`083`), Pim's Garage (`085`): most frames are a brick wall or a corner, the top of the player's cap at the bottom edge, while the marker says "Doc Ilsa 4 m" or "Pim 8 m". In Pim's Garage a shop-window prop fills half the frame in front of the camera (`086`, `087`). ![interior camera](img/ringside-couriers-14-interior-camera-wall.webp)
- **Reproduce:** enter Ilsa's Clinic in the chase camera.
- **Expected:** indoors the chase camera pulls up or in so the room and the person are in view (or the game switches to the overhead camera indoors).
- **First guess at the cause:** guess: the rig in `packages/runtime/src/render3d/open/rig.ts` keeps its street distance indoors and pushes the camera in only when a wall is between it and the player, so in a 14 x 10 room it ends up low and close behind the head, facing the far wall.
- **Why the build did not catch it:** the build's screenshots are overhead; no camera check indoors.
- **Real player (pass 1):** found here.

### ringside-couriers-30: a landmark sign is drawn at house scale: a pink neon arrow twice the player's height fills the opening view
- **GitHub:** same defect as [#129](https://github.com/tomavia-game/gen_engine/issues/129) (cannery-row's hydrant as tall as a house)
- **Severity / area:** polish / pipeline
- **Evidence:** `006`, `007`: the Drip Loft landmark (`prop_city_neon_arrow`) beside the start, its arrow wider than a shop front; more of the same arrows are mounted inside Ilsa's Clinic (`016`, `075`). ![opening](img/ringside-couriers-05-opening-brick-street.webp)
- **Expected:** a sign at sign size over a door.
- **First guess at the cause:** landmark props are scaled as landmarks whatever the asset is; same as #129.
- **Why the build did not catch it:** no size check on landmark props.
- **Real player (pass 1):** found here.

### ringside-couriers-31: the "!" job marker hangs over Moss, who has no job, and over Doc Ilsa when she has none
- **GitHub:** new
- **Severity / area:** polish / sim
- **Evidence:** Moss at Pier Nine with "!" (`058`, `059`) and while following (`084`, `093`–`095`); Doc Ilsa with "!" after Pier Nine Pickup, when all she says is "Keep the Med Crates moving, courier." (`073`–`076`). Tip 3/6 says "A marker over someone means they have a job for you."
- **Expected:** the job marker only over someone with a mission to offer now.
- **First guess at the cause:** guess: the marker is set for any named character with a dialogue that has unseen lines, not only for mission givers with an offer.
- **Why the build did not catch it:** no check of markers against offers.
- **Real player (pass 1):** found here.

### ringside-couriers-32: the HUD counts "Rain Charm 0 / 10" while the item text promises a set of 8
- **GitHub:** new
- **Severity / area:** polish / pipeline
- **Evidence:** HUD chip from `007` on; item text "Rain Charms (collectible): Hidden set of 8 charms. Find all 8 and Pim pays for the full set." and "One of the 8 Rain Charms."
- **Expected:** one number.
- **First guess at the cause:** the explore system places its own count of the collectible (10) and the model's text names 8; the text pass does not read the placed count.
- **Why the build did not catch it:** no check of numbers in item text against the world.
- **Real player (pass 1):** found here.

### ringside-couriers-33: the arrest shows no card, two toasts say both "Busted" and "You went down", and tip 5/6 names the Drizzle while the step is the Comet
- **GitHub:** the arrest part is the same defect as [#134](https://github.com/tomavia-game/gen_engine/issues/134); the tip is new
- **Severity / area:** minor / runtime
- **Evidence:** 241.9 s: "Busted. You paid 8 credits and kept your gear." and "You went down. You woke up at Drip Loft. You lost 8 Credits." in the same tick, then the Drip Loft room at full health with no card saying what happened (`066`–`068`). The script's report counted the teleport as a "hazard touch". Tip 5/6 at 51–69 s: "Walk up to a Drizzle and press E to get in" while "Steal the Comet at Pim's Garage" is the step (`025`–`030`).
- **Expected:** an arrest card ("Caught by the Spire Security: you paid 8 credits"); the driving tip names the vehicle the step asks for.
- **First guess at the cause:** the respawn path writes the knockout toast for every respawn, as in #134; the tutorial's drive lesson names `open.startVehicle`.
- **Why the build did not catch it:** no test of the arrest presentation or of the tutorial's wording against the current step.
- **Real player (pass 1):** found here.

### ringside-couriers-34: HUD boxes overlap or cut their text: the "Act 1 of 3" chip over every dialogue and the What now sheet, toasts over the Rain Charm chip, the tracker's THEN line cut, Moss's speech bubble off the screen
- **GitHub:** same defects as [#140](https://github.com/tomavia-game/gen_engine/issues/140) and [#141](https://github.com/tomavia-game/gen_engine/issues/141)
- **Severity / area:** polish / runtime
- **Evidence:** DOM findings: `div.gx-ow-actchip` "Act 1 of 3" drawn over the What now screen (`013`, seen 14 times) and inside every dialogue box (`016`, `050`, `058`, `086`); "Rain Charm 0 / 10" under the two toasts at 194 s (`060`); "THENA Roof in the Rain: Earn 237 more credits with Night Far..." cut (`072`–`076`; the missing space after "THEN" is also visible). Moss's bubble "Pier Nine was wild, boss. Best run I ever had." starts off the left edge (`078`).
- **Expected:** nothing over a modal; text that fits its box; bubbles kept on screen.
- **First guess at the cause:** the act chip is outside the modal layer; the THEN line has a fixed height; speech bubbles are not clamped to the viewport.
- **Why the build did not catch it:** the runtime's DOM checks run on fixtures without these strings.
- **Real player (pass 1):** found here.

## What worked well

- **The sheet read the prompt.** The difficulty and tone questions were written for this game ("How tough should the patrols and the spire be?", "Neon sci-fi city"), and every default was what the prompt implied.
- **The plan review listened**, in words: one change request produced a revised plan in 91 s that named the hover-bike chase, made Moss a companion who joins at the Tide Docks and walks into the Spire with you.
- **The companion arrived.** Moss of the Tide Crew is recruited at the end of the second mission and fights with a Shock Baton.
- **Pier Nine Pickup** is the prompt in one mission: ride to the docks, grab the medicine, the crates bring Spire Security down on you ("Spire Security is after your Med Crate. Lose them, then deliver."), lose them in a building, deliver to Ilsa. Clear lines, a real chase, 66 s for the bot.
- **Masts Down** is the best-paced mission: marksmen with a red laser tell and Vesh's advice about it, three targets, then a four-star escape that takes the bot 83 s.
- **The world fits the brief**: four districts with distinct roles (home streets, docks under the Tide Crew, the busy Neon Mile with the Security Station and the Spire Gate, the factory yards), a law faction with four ranks and its own vehicles, three side jobs, three properties, and a three-phase boss whose barks say how to dodge each phase.
- **The title card** (a courier in a red jacket with a medicine case, armoured security and patrol cars behind, the spire in the rain) is the prompt.
- **In the real player (pass 1)** the opening is easy to follow: title, three intro cards, a goal card with the first step, a NEXT panel with how and what comes after, six short tips, a clear What now sheet and pause menu, and a map that lists every job and place for sale. The Ring Race reads as a race (gate beams, a countdown, the Comet skimming the harbour water to the finish), and the wanted meter names the Spire Security and says what to do. No console errors, no failed requests, no black view after leaving a building.
- **The engine's own instructions are plain and specific** wherever they are right ("Lose the Spire Security: get out of sight and leave the search circle.", "Bring 3 Med Crates to Doc Ilsa in Ilsa's Clinic in Lantern Ring (0 of 3).").

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | open world (one bot): story 10/10, side 3/3, one seed |
| Bot: simulated minutes to finish (mid) | 9.5 (story chain 568 s, mission time only) |
| Bot: falls (low / mid / high) | 0 deaths |
| Real player: sim minutes played, share reached without an injected jump | pass 1: 6.9 min (413 s), all of it without an injected jump; 3 quests done, ending not reached (budget) |
| Console errors / failed requests / HUD findings | 0 / 0 / 3 (act chip over modals, chip overlap, cut THEN line) |
| Issues: blocker / major / minor / polish | 0 / 5 / 19 / 10 (24 from part 1, 10 more from the real player, pass 1) |
