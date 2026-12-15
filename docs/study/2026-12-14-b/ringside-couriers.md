# Rain Ring Courier (`ringside-couriers`, round B)

Round A's prompt and answers again (round A's game: "Rain Courier", [../2026-12-14/ringside-couriers.md](../2026-12-14/ringside-couriers.md)), made on the Milestone 1 site through the pages, as a person does.

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/py2vam2ki6zbnduu` (published, version 1, in the gallery) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/py2vam2ki6zbnduu/v1/bundle.json` (copy: `data/ringside-couriers/bundle.json`) |
| Job / game / seed | `75irdbqzi99xqna6` / `py2vam2ki6zbnduu` / `1542599689` |
| Kind | open world, city family, top view rendered in 3D, chase camera, size M (256 x 256 tiles, 5 districts and the Spire) |
| Made | 2026-12-14, 12:53:27 to 13:02:43 UTC, 556 s from the home page to "Play now" (build 543 s, with one plan revision), $2.82 (824,943 tokens in, 87,381 out, 2 images) |
| Models | default (the site offered the model switch; default sent) |

![Title card](img/ringside-couriers-01-title-card.webp)

## Round B extras

### 1. Difficulty

| | |
|---|---|
| Asked (`config.json`) | `standard` |
| Offered on the sheet | yes, "How tough should ..." (`difficultyOffered: true`); `standard` sent |
| Job and game record | `answers.difficulty: "standard"`; `game.json` `difficulty: "standard"`; `spec.meta.difficulty: "standard"` |
| What the player sees | the play page's header chip says **BALANCED** (`live/001`, `002`) |
| Shipped balance | `{}`: auto-balance changed nothing (round A's game shipped the boss at hp x1.83, damage x0.6) |

### 2. Deaths

- **Bots (1):** Break the Valve Locks, stage 3 ("Lose the Ring Security"), Coil Yards at (26.3, 206.7), 1:22 into the mission: "A Tower Marksman shot you down in the Coil Yards." The bot retried and passed.
- **Real player (0 deaths, 2 arrests):**
  - 160.5 s, Lantern Row (68.5, 119.2): after stealing a Cab Pod (theft, 1 then 2 stars), hit seven times for 14 by the Ring Security, arrested at 1/100 ("Busted. You kept your gear." and "You went down. You woke up at Nix's Loft.", `035`).
  - 189.8 s, Lantern Row (95.1, 122.0): after stealing the mission's own Rain Skimmer (theft, 1 star) and an assault, arrested ("You woke up at Night Clinic.").
  - The report counts both as "hazard touches": they are the arrests' teleports.

### 3. Bosses

- **Bots:** Warden Kessler beaten on the **first try**: Lockdown Run stage 3 began at 33.8 s and stage 4 at 106.6 s (73 s, no retry, no death), with the spec's own numbers (no balance applied).
- **Real player:** not reached (the run never finished the first mission), so no boss-touch probe.

### 4. Visual check and art

- **The visual check ran.** The progress page said "Taking test photographs of your game" (`web/08-progress-shots.webp`); one screenshot set was asked for and uploaded (`state.json` `shots: asked 1, uploaded 1, status 200`). The done page reports "How it looks: Checked 82 things this game can show, such as a hurt enemy, an opened chest or a burning car: 36 use painted art, 46 are drawn by the engine." (`job.json` `visuals`: 82 reachable, 36 matched, 46 derived, 0 generated, 0 missing).
- **No reused reference art.** Every slot in `assets.json` is library art (243) or generated for this game (4: the boss, used again for Kessler's NPC and portrait, and the title card). No slot comes from another game's references. Many picks are newer library sets (`chr_fb_*`, `veh_fb_*`, `prop_poi_*`, `tex_fb_*`).

### 5. The four missions made simpler

What the done page told the creator, word for word ("What we changed to make it playable", `web/09-done.webp`, `state.json` `changesShown`):

> The game differs from what you asked for in these ways:
>
> "Hauler at Pier Nine" was made simpler to be playable: Defeat 3 Dock Brawlers at Pier Nine; Steal the Cargo Hauler and drive it to the Rust Crew Hangar at the Kettle Docks; Escape the Ring Security; Drive to Night Clinic in Lantern Row.
> "Garden Shadows" was made simpler to be playable: Follow Wick to the Rain Garden Tower in the Hush Gardens without being seen; Defeat 3 Sec Gunners at Rain Garden Tower; Talk to Sela Marr at the Tide Crew Den.
> "Witness Run" was made simpler to be playable: Talk to Pell at Skybridge Plaza; Defeat 3 Riot Wardens at Skybridge Plaza; Take Pell to the Tide Crew Den in the Hush Gardens; Talk to Pell at the Tide Crew Den.
> "Lockdown Run" was made simpler to be playable: Drive to the Spire Gate in the Glass Mile; Reach the Spire Lobby in Governor's Spire; Defeat Warden Kessler in the Spire; Use the Medicine Switch in the Spire.

**The lists match the bundle**: each mission's stage lines are exactly those (`inspect.md`, "Missions and quests"). They still say what each mission is *now*, not what was lost ([#48](https://github.com/tomavia-game/gen_engine/issues/48)):

- **Lockdown Run** stage 1 is `{"type":"drive","ref":"","to":"spire_gate"}` with `begin: []` and `fail: []`, the ladder's chase-to-drive form. Plan 1, written after the same change request as round A, promised "With your crew companion, you chase the Lockdown Skimmer on hover-bikes across Glass Mile to the Spire Gate". **The hover-bike chase was cut again** ([#42](https://github.com/tomavia-game/gen_engine/issues/42)). Doc Juno still says "Catch the Lockdown Skimmer before it reaches the Spire Gate" ([#72](https://github.com/tomavia-game/gen_engine/issues/72)).
- **Hauler at Pier Nine** stage 4 is `drive heavy -> night_clinic` with `fail: vehicle_wrecked`, and the engine's line reads "Drive to Night Clinic in Lantern Row. **Get in a heavy first.**" ([#92](https://github.com/tomavia-game/gen_engine/issues/92)).
- **Garden Shadows** and **Witness Run**: the shipped stages carry no timer and Witness Run only `npc_dies pell`. The likely loss is a softened fail or timer (the authored spec is not stored).

### 6. Against round A's Rain Courier

| Round A issue | Round B | Evidence |
|---|---|---|
| [#39](https://github.com/tomavia-game/gen_engine/issues/39) talk and reach stages pass by themselves | **still** | Pick Your Crew stages 1 and 2 both begin at 36.4 s, stage 3 at 36.8 s; Witness Run stage 1 to 2 in 0.1 s; Bring 3 Med Cases stage 1 to 2 in 0.2 s (`botplay.md`). Every stage is now "seen", because the bot sees a stage that lasts a tick. |
| [#40](https://github.com/tomavia-game/gen_engine/issues/40) the crew choice is never offered | **improved** | The choice node is reached: a replay of `pick_your_crew.json` ends with the flag `chose_rook` set (the choice was reached during stage 2, 0.4 s after the mission began). The two endings read `chose_rook`. "That leader joins you for the finale" is still only words: both leaders are companions after mission 2 whatever the choice ([#50](https://github.com/tomavia-game/gen_engine/issues/50)). |
| [#41](https://github.com/tomavia-game/gen_engine/issues/41) the Spire open from the start, the keycard opens nothing | **fixed in this game** | `glass_mile -> governors_spire` has `gate: key spire_keycard` and `-> coil_yards` has `gate: flag coil_yards_open`. Reach is 34,530 tiles with gates closed and 42,224 opened, and the map shows "Locked crossing (opens later)". |
| [#42](https://github.com/tomavia-game/gen_engine/issues/42) the asked-for hover-bike chase cut | **still** | Above. Data Car Chase kept its chase (the bot wrecked the Patrol Cruiser after one retry). |
| [#46](https://github.com/tomavia-game/gen_engine/issues/46) "3 Relay Mast As" | **not seen** | "Destroy 4 Valve Locks" counts `valve_lock_a` to `_d`, all at Valve Lock Row. |
| [#48](https://github.com/tomavia-game/gen_engine/issues/48) the notice lists new stages, not losses | **still** | Extra 5. |
| [#50](https://github.com/tomavia-game/gen_engine/issues/50) promises the game does not keep | **still** | "That leader joins you for the finale"; the Koi Charm Hunt says "Find 5 hidden stashes" and counts 3; Doc Juno's first line sends the player to Dex for a Stun Pistol that the mission's reward gives. |
| [#62](https://github.com/tomavia-game/gen_engine/issues/62) one character, two looks | **fixed in this game** | The generated Kessler is used for the boss, the NPC and the portrait. |
| [#70](https://github.com/tomavia-game/gen_engine/issues/70) directions in the wrong mouths | **still** | Kessler: "Warden Kessler waits here at the Governor's Spire. Be ready. Dock Brawlers rush in a line..."; Doc Juno: "Talk to Doc Juno at the Night Clinic. That is me, so you are in the right place."; Ivo, the antagonist: "Head on to the Coil Yards next. That is the protocol for couriers like you." |
| [#72](https://github.com/tomavia-game/gen_engine/issues/72) text describes removed stages | **still** | "Catch the Lockdown Skimmer before it reaches the Spire Gate" (Doc Juno, before and during the finale). |
| [#73](https://github.com/tomavia-game/gen_engine/issues/73) boss fought under "Clear the guards" | **not seen** | The finale is drive, reach the lobby, defeat Kessler, use the switch; the boss stage ran 73 s in the bot. |
| [#74](https://github.com/tomavia-game/gen_engine/issues/74) after an escort the guide names the NPC's home | **still** | Witness Run stage 4: "Talk to Pell at Skybridge Plaza in the Glass Mile" after Pell was taken to the Tide Crew Den (bot log at 51.5 s; `inspect.md`). |
| [#76](https://github.com/tomavia-game/gen_engine/issues/76) lines name the wrong place | **still** | Captain Rook's offer line: "Defeat 3 Dock Brawlers **at the Governor's Spire**", for brawlers at Pier Nine. |
| [#79](https://github.com/tomavia-game/gen_engine/issues/79) two places with one name | **not seen** | Map: Nix's Loft (home) and three properties for sale with their own names (`live/012`). |
| [#87](https://github.com/tomavia-game/gen_engine/issues/87) vehicles drawn as other vehicles | **fixed in this game** | Rain Skimmer `veh_hover_bike`, Viper `veh_fb_racing_hover_bike`, Cab Pod `veh_taxi`, Cargo Hauler `veh_delivery_van`, Patrol Cruiser `veh_fb_highway_patrol_car`, Dock Barge `veh_fb_harbour_ferry`. On screen the Rain Skimmer is a hover-bike (`live/009`, `029`) and the Cab Pod a yellow taxi. |
| [#110](https://github.com/tomavia-game/gen_engine/issues/110) six-second races | **better** | Kettle Sprint took the bot 13.2 s. |
| [#111](https://github.com/tomavia-game/gen_engine/issues/111) "Static Grenade" and "Static Grenades" | **not seen** | One Static Grenade in the shop. |
| [#113](https://github.com/tomavia-game/gen_engine/issues/113) 5% and no stage while the plan is written | **fixed** | Timeline: "brief: Writing the plan", "Writing the story", "Revising the plan with your change", "Revising the story", 8% to 15%. |
| [#117](https://github.com/tomavia-game/gen_engine/issues/117) minutes against the length asked | **still** | `meta.minutes: 40` for `length: standard` ("about ten to fifteen minutes"); round A had 30. |
| [#128](https://github.com/tomavia-game/gen_engine/issues/128) collectible count | **not seen** | "Neon Koi Charms 0 / 10" and the text says 10. |
| [#132](https://github.com/tomavia-game/gen_engine/issues/132) black view after leaving a building | **still** | Out of the Night Clinic at 65 s: the 3D view is black, HUD only, at 65.0 s and 68.9 s (`022`, `023`). ![black view](img/ringside-couriers-05-black-after-clinic.webp) |
| [#134](https://github.com/tomavia-game/gen_engine/issues/134) arrest card and toasts | **still** | Two arrests, each "Busted. You kept your gear." plus "You went down. You woke up at ...", and no card (`035`, `045`). ![busted](img/ringside-couriers-08-busted.webp) |
| [#140](https://github.com/tomavia-game/gen_engine/issues/140) HUD overlaps and cut text | **still** | The "Act 1 of 3" chip over What now (5 times); the title synopsis cut with an ellipsis (`002`); "Rain Skimmer" cut in the vehicle card (`009`). |
| [#146](https://github.com/tomavia-game/gen_engine/issues/146) the station drawn as a red-brick old town | **still** | Lantern Row's facades are `tex_fb_facade_old_town_brick`: brick terraces, cobbles and gas lamps at night and by day (`007`, `094`). Glass Mile's towers show in the distance. The new title card shows a sci-fi ring with a spire (`002`), so the card and the world differ more than in round A. ![opening](img/ringside-couriers-02-opening-street.webp) |
| [#148](https://github.com/tomavia-game/gen_engine/issues/148) chase camera in small interiors | **still** | Night Clinic frames are walls and the back of Nix's head, 45 s at a time (`052`, `057`–`059`). |
| [#156](https://github.com/tomavia-game/gen_engine/issues/156) job markers over people with no job | **not seen** | Doc Juno's cyan "!" stood for a real offer. |
| [#71](https://github.com/tomavia-game/gen_engine/issues/71), [#75](https://github.com/tomavia-game/gen_engine/issues/75), [#147](https://github.com/tomavia-game/gen_engine/issues/147), [#153](https://github.com/tomavia-game/gen_engine/issues/153) | **not reached** | The real player never got past the first step; the bots pass these stages. |

## The request

**Prompt.** An open-world city game on a rain-soaked orbital ring station. I am a hover-bike courier who smuggles medicine past corporate security. I can take any hover-bike or cargo hauler I find, earn the trust of two rival dock crews, lose the security patrols when they chase me, and at the end break into the Governor's spire to switch the station's medicine supply back on.

**Sheet** (made through the pages by `make-web.mjs`). Intake took 5.7 s and summarised the prompt as "A rain-soaked orbital ring station where a hover-bike courier smuggles medicine, takes jobs from rival dock crews, escapes security patrols".

| Question | Preselected | Sent |
|---|---|---|
| genre | `city_sandbox` | `city_sandbox` |
| camera | `chase` | `chase` |
| size | `M` | `M` |
| combat | `mixed` | `mixed` |
| length | `standard` | `standard` |
| difficulty | `standard` | `standard` |
| narrative | `some` | **`rich`** |
| tone | `retro_scifi` | `retro_scifi` |
| features | all nine | all nine |
| structure | not offered | (config's `open_world`; the genre covers it) |

- **Controls:** WASD layout, touch stick on the left, large touch buttons. Only `touch.size: large` was sent, because the other two are the defaults ("Large touch buttons").
- **18+:** intake found `crime` and `police` and asked; not confirmed.
- **Notes:** none.
- **Revisions:** the config's two revisions ("Add a hover-bike chase through Neon Mile right before the fight in the Governor's spire." and "Make the security patrols tougher and quicker to notice me.") were **not applied** in this run: the play page still says "Edit game, 3 of 3 edits left" and the game is version 1.

**Plan review.** One change request, the same as round A's: "Make the last mission start with a chase on hover-bikes before the fight in the spire, and give me a companion from one of the dock crews."

- *Plan 0* (99 s): acts "Empty Shelves", "Two Crews", "Up the Spire" and a finale "fight past the Spire Sentries with your chosen crew leader, beat Warden Kessler and turn on the Medicine Switch". The cast had companions Moth and Ivy.
- *Plan 1* (100 s later): Captain Rook and Sela Marr are "possible companion", and the finale reads "With your crew companion, you chase the Lockdown Skimmer on hover-bikes across Glass Mile to the Spire Gate, open it with the Spire Keycard, climb past the Spire Sentries, beat Warden Kessler and switch on the Medicine Switch."
- *What shipped:*
  - The companion arrived: both leaders can follow from mission 2 on (`open.life.companions`).
  - The chosen leader is not made to join, and the chase was cut (extra 5).
  - The final boss is the Governor's security chief, Warden Kessler; the Governor never appears, as in plan 0.

## How generation went

| Time (UTC) | Status | What the progress page said |
|---|---|---|
| 12:53:37 | intake (5.1 s) | the design sheet |
| 12:53:43 to 12:55:22 | 8 to 15%, review | "Writing the plan", "Writing the story" ($0.48) |
| 12:55:28 to 12:57:08 | 15%, review | "Revising the plan with your change", "Revising the story" ($0.74) |
| 12:57:13 | 26% | "Building the world" (skeleton 25.8 s) |
| 12:57:37 to 12:58:06 | 46 to 74% | "Finding art"; "Writing dialogue, encounters and text", "Checking the game's text" (fill 52.4 s) |
| 12:58:31 to 12:58:32 | 80 to 84% | "Checking the game"; "Fixing 4 problems (round 1)" |
| 12:59:12 to 13:00:20 | 86 to 90% | "Playing the game"; "Simplifying a mission the playtest could not finish"; "Trying another world"; "Simplifying a mission ..." ($2.81) |
| 13:00:44 | 96% `needs_shots` | "Final look"; "Taking test photographs of your game" (screenshots uploaded) |
| 13:02:13 | done | publish 90 s; assets 185 s in parallel; verify 132 s; repair 131 s |

`Job.changes` is quoted in extra 5. The done page's tagline is "...smuggle medicine, and storm the Governor's Spire", while the game's own tagline is "...smuggle Med Cases past security and reach the Governor's Spire".

## What was asked against what was made

| Asked | Made | |
|---|---|---|
| City open world on a rain-soaked orbital ring station | "Halo Ring": Lantern Row, Kettle Docks, Hush Gardens, Glass Mile, Coil Yards and the Spire; rain set on the districts | weaker: the streets are a red-brick old town (#146) |
| Hover-bike courier | Nix on the Rain Skimmer; the Viper hover-bike for sale | has it, drawn right this time |
| Smuggles medicine past corporate security | Med Case runs with Ring Security on your tail in four missions | has it |
| Take any hover-bike or cargo hauler | `hotwire`; Cargo Hauler steal mission; Cab Pods, Patrol Cruisers in traffic | has it |
| Two rival dock crews' trust | Rust Crew (Kettle Docks) and Tide Crew (Hush Gardens), reputation per mission | has it |
| Lose the patrols | escape stages; the bot's 3-star escape probe in 38 s; two arrests in the real player | has it |
| Break into the Governor's spire | The Spire is locked until the Spire Keycard from the Valve Locks mission | **has it now** (round A: open from the start) |
| Switch the medicine back on | Medicine Switch after Kessler | has it |
| Story first: a choice that changes the ending | Choose Rook or Sela for the keycard copy; two endings read it | has it (the bot's choice set the flag) |
| Change: a hover-bike chase opening the last mission | "Drive to the Spire Gate" | **lacks it**, cut again |
| Change: a companion from a dock crew | Rook (fighter) and Sela (gunner) follow after mission 2 | has it |
| Length standard (10 to 15 min) | `meta.minutes: 40`; the bot's story chain 12.1 simulated minutes | the spec's number is wrong (#117) |

## Playthrough

### In Node with the bots

`data/ringside-couriers/botplay.md`, on the play page's seed:
- Story 10 of 10 as one chain, every story stage seen (some for one tick); 1 death.
- Side activities: 2 of 3. Parcel Run never started (below).
- 74% of 2,435 driven-car samples moving; the 3-star escape probe done in 38 s.

| Mission | Sim time | Notes |
|---|---|---|
| First Run | 36.9 s | Steal the Rain Skimmer (11.7 s), Med Case, escape, deliver. |
| Hauler at Pier Nine | 145.3 s | 3 Dock Brawlers, steal the Cargo Hauler, a 64 s escape, drive it to the clinic. |
| Bring 3 Med Cases | 15.2 s | Four stages in 3 s after Tally (the crates are at the clinic). |
| Garden Shadows | 77.4 s | A 59 s tail of Wick, three gunners, Sela. |
| Data Car Chase | 83.8 s | The chase kept: the Patrol Cruiser wrecked after one retry. |
| Juno's Old Badge | 44.7 s | |
| Witness Run | 52.7 s | Talk to Pell passed in 0.1 s; the escort took 18 s. |
| Break the Valve Locks | 115.8 s | 1 death to a Tower Marksman while escaping. |
| Pick Your Crew | 39.6 s | Both talks in 0.4 s; `chose_rook` set. |
| Lockdown Run | 115.6 s | Drive (27 s), the lobby, Kessler (73 s), the switch. |
| Kettle Sprint | 13.2 s | |
| Koi Charm Hunt | 39.8 s | Three stashes for "Find 5". |
| Parcel Run | timeout 240 s | Never taken: Dex offers the Koi Charm Hunt on every visit (ringside-couriers-b-02, #183). |

### In the real player

#### Pass 1: continuous, fresh start, 486 s, ending not reached (budget)

`data/ringside-couriers/live/` (`report.md`, `log.jsonl`, 101 WebP frames). Run details:
- Started 2026-12-14 13:52:56 UTC in headless Chromium at 1280 x 720, software WebGL (median 1.5 fps), the game's chase camera, 3D renderer, keyboard and mouse, following the guide.
- 486 simulated seconds in 60 wall minutes.
- 0 quests done, 0 deaths, 2 arrests, 2 stuck points, 0 console errors, 0 failed requests, 3 DOM findings.

I opened every frame.

| Sim s | Shots | What the screen showed, what the guide said, what was done |
|---|---|---|
| 0–5.3 | `001`–`008` | A play-data notice ("This game records anonymous play data..."); the **BALANCED** chip; the new title card, a courier in the rain with a sci-fi spire and ring arches. The synopsis is cut ("...Finish by beating Warden..."). Three clear intro cards; act 1 "Empty Shelves". Night in Lantern Row: brick terraces, a cobbled street, faint rain streaks. "Talk to Doc Juno in Night Clinic in Lantern Row", 20 m. |
| 10.8 | `009` | Before any mission the script got on Nix's own Rain Skimmer (marked **YOURS**), parked at Nix's Loft: a white-and-purple hover-bike. |
| 20.6–50.8 | `010`–`014` | What now; the map (Nix's Loft home, three properties for sale, a "Locked crossing (opens later)" legend item). Into the Night Clinic: a hospital bed, two neon arrow signs on the inner wall, Doc Juno and Tally. |
| 51.7–56.1 | `015`–`020` | Doc Juno: "Reach Dex's Armory in Lantern Row. Dex gives you a Stun Pistol for the first Med Case run." (the mission is to steal a bike at Nix's Loft, and the Stun Pistol is Juno's own reward). Offer card "First Run ... Fails if: Do not wreck the Rain Skimmer. Reward: 50 Credits, The Stun Pistol, Goodwill with the Clinic Runners". Accepted. |
| 65–78.5 | `022`–`027` | Out of the clinic: **the 3D view black, HUD only** (`022`, `023`, #132). The script went back in and out once. |
| 84.1–92.9 | `028`–`030` | Back on its own Rain Skimmer: the guide said "**Ride the Rain Skimmer to Dex's Armory** in Lantern Row", "Dex's Armory 7 m": the player's own bike counts for the steal. The script stopped 7 m out (the stage needs 6 tiles) and got off. The guide then said "**Get back on the Rain Skimmer at Nix's Loft**", "the Rain Skimmer 25 m", pointing at the mission's spawned bike across the district rather than the one standing beside the player (`030`, ringside-couriers-b-01). ![own bike counts](img/ringside-couriers-03-own-bike-counts.webp) ![sent back to the loft](img/ringside-couriers-04-guide-sends-back-to-loft.webp) |
| 97–161 | `031`–`037` | The script took a Cab Pod (theft, 1 then 2 stars), crossed Lantern Row and was arrested at 160.5 s: woke at Nix's Loft. |
| 163–190 | `038`–`046` | From the loft it mounted the mission's Rain Skimmer: **theft, 1 star, for taking the bike at Nix's own loft** (177 s). It rode toward the armory and got off again, then was arrested a second time at 189.8 s (an assault on the way). |
| 190–299 | `047`–`060` | **Stuck in the Night Clinic** twice, 2 tiles from the way out, looking at brick walls (`052`, `053`, `057`–`059`): 45 s and 50 s, then a re-path got it out. |
| 299–486 | `060`–`101` | The mission's Rain Skimmer stands at (95.0, 122.9), beside a building corner, "Dex's Armory 9 m" straight down an open street. **For 180 s the script mounted it and got off again 57 times, the bike never moving (0 km/h, the same position in every enter and exit event)**, while taxis queued past and a street event ("Someone is being robbed to the east, at the Kettle Docks") came and went (`066`–`100`). ![stopped 9 m out](img/ringside-couriers-06-bike-stopped-9m.webp) ![mount and dismount](img/ringside-couriers-07-mount-dismount-loop.webp) The run ended on the budget at 486 s with "Get back on the Rain Skimmer at Dex's Armory". |

**Why no quest was finished: mostly the script, with one game fault in the way.**
- **The script:**
  - It gets off the bike before the destination: 7 m from Dex's Armory, where the stage needs 6 tiles (`MISSION.arriveRadius` 3, doubled for a steal).
  - Its riding controller gives up within a second when the bike does not move: 82 Rain Skimmer mounts in 486 s, most lasting 0.3 to 1 s. The 57 cycles at the end never moved the bike once.
  - It stalls for 45 to 50 s two tiles from the clinic's exit.
  - A person on the keyboard rides the 9 m down an open street, which is what the bot does in 11.7 s.
- **Not the pass-2 route-search limit.** There is no "no walkable way" in this run. The script's route to the target existed (`routeLeft` of about 30 tiles, 29.8 to 33.7, in the `ride-fetch` lines near the target); it failed in the last metres and in the saddle.
- **The game's share:**
  - The guide sends a player who just stepped off their own Rain Skimmer back 25 m to the mission's bike at Nix's Loft.
  - Taking that bike is a theft that brings the Ring Security.
  - That detour led to both arrests and most of the lost minutes (ringside-couriers-b-01).

**Driving (for stream C):**
- One real ride before the mission: Nix's Loft to the clinic, about 25 tiles in about 9 s (10.8 to 20 s).
- After that, no ride longer than a second.
- The Cab Pod drove at 23 to 50 km/h (`033`).
- The chase camera follows well outdoors and fails indoors (#148).

**Not seen in this pass:** any mission past its first step, the companions, the Spire, Kessler and the ending.

## Issues

Severity: **blocker**, **major**, **minor**, **polish** (as in the template). Area: sim, worldgen, verify, pipeline, runtime, assets, web, server.

Round A's issues that still show are listed in extra 6 and carried as comments in `issues-b-additions.json`; the new ones follow.

### ringside-couriers-b-01: the guide sends a player off their own Rain Skimmer back across the district to "the Rain Skimmer at Nix's Loft", and taking that one is a theft
- **GitHub:** [#182](https://github.com/tomavia-game/gen_engine/issues/182) (study key b-06)
- **Severity / area:** minor / sim (with pipeline)
- **Evidence:**
  - First Run stage 1 is `steal rain_skimmer -> dexs_armory`, begun with a Rain Skimmer spawned at Nix's Loft, while the player starts with Nix's own Rain Skimmer (HUD "YOURS") parked at the same loft.
  - On the owned bike the guide says "Ride the Rain Skimmer to Dex's Armory" (`029`): it counts, because `steal` accepts any vehicle with the same ref (`packages/sim/src/open/missions/objectives.ts`).
  - Off it, 7 m from the armory, the guide says "Get back on the Rain Skimmer at Nix's Loft", 25 m away (`030`).
  - Mounting the loft's bike is logged as `crime: theft`, wanted 1 (177 s), at the player's own home. Both arrests of the run followed from this detour.
- **Reproduce:** new game; ride your own Rain Skimmer to the clinic; accept First Run; ride toward Dex's Armory and get off short of it.
- **Expected:** "Get back on the Rain Skimmer" points at the nearest one that counts (the one just left). The first mission does not ask Nix to steal a bike at Nix's own loft when Nix owns one, or says why.
- **First guess at the cause:**
  - Guess: the guide's target for a steal stage is the mission's spawned placement, while the objective counts any vehicle of that ref.
  - The pipeline gave the start vehicle and the steal target the same id and place.
- **Why the build did not catch it:** the bot takes the nearest valid bike and rides on, so it never sees the guide's other target; no check compares a steal target with `open.startVehicle`.

### ringside-couriers-b-02: a giver with two activities only ever offers the first: Parcel Run can never be taken while Dex has the Koi Charm Hunt
- **GitHub:** [#183](https://github.com/tomavia-game/gen_engine/issues/183) (study key b-07)
- **Severity / area:** minor / sim
- **Evidence:**
  - `botplay.md`, Parcel Run: "timeout ... take Parcel Run from dex", with the log showing the Koi Charm Hunt offered and declined every 0.4 s for 240 s.
  - Both activities have `giver: dex`, and the Koi Charm Hunt is repeatable, so it is always available.
  - Confirmed in code: `onInteract` in `packages/sim/src/open/missions/offers.ts` opens `openOffer(g, list[0].id)`, only the first offer at that giver.
- **Reproduce:** after Break the Valve Locks, talk to Dex: the card is the Koi Charm Hunt; decline and talk again: the same card.
- **Expected:** the offer card lists every mission the giver has (or alternates); Parcel Run can be taken.
- **First guess at the cause:** the offer card was built for one mission per giver; the pipeline gives one giver two repeatable activities.
- **Why the build did not catch it:** side activities that time out do not fail a build (the story passed); verify reports nothing for an activity that can never start.

## What worked well

- **What round A got wrong and this one gets right:**
  - The Spire is locked until the keycard.
  - The crew choice is offered and read by the endings.
  - The boss has one look.
  - Vehicles are drawn as what they are (hover-bikes, a taxi, a van, a patrol car).
  - The plan phase shows what it is doing.
- **The making pages:** the sheet now asks about controls and difficulty, the screenshots for the visual check were taken and uploaded, and the done page says what was checked and what changed.
- **The bot plays the whole story in one chain** with every stage seen, a kept car chase (Data Car Chase), a four-lock timed smash and a first-try boss.
- **The opening reads clearly:** title, three intro cards, a goal card, a NEXT panel with HOW and THEN, What now and the map with the locked crossing explained.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished | story 10/10 in one chain; side 2/3 (Parcel Run never offered) |
| Bot: simulated minutes for the story (mission time) | 12.1 |
| Bot: deaths | 1 (Tower Marksman, Coil Yards) |
| Bot: boss | Warden Kessler, first try, 73 s |
| Real player: sim minutes played, share without an injected jump | pass 1: 8.1 min (486 s), all of it without an injected jump; 0 quests; ending not reached (budget). Stitched pass: not run |
| Real player: deaths / arrests | 0 / 2 |
| Console errors / failed requests / HUD findings | 0 / 0 / 3 |
| Round A issues: fixed or not seen here / still / not reached | 12 / 14 / 4 (extra 6) |
| New issues: blocker / major / minor / polish | 0 / 0 / 2 / 0 |

## Found by replaying the published game on the Milestone 2 tree (the lead, 2026-12-14 evening)

### ringside-couriers-replay-1: a death passes the escape stage of "Break the Valve Locks"
- **GitHub:** [#211](https://github.com/tomavia-game/gen_engine/issues/211) (stream K)
- The bot "wins" the escape by dying 8 s into it: the respawn clears the stars and the stage counts as done. A real escape takes 170 to 200 s.

### ringside-couriers-replay-2: the hide holds gang gunmen also listed under the law
- **GitHub:** [#212](https://github.com/tomavia-game/gen_engine/issues/212) (stream K)
- Every hit on them is a crime against the law (stream C: 28 crimes from 570 to 633 s), so the hide is never quiet.
