# Fog and Rye (`cannery-row`, round A)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/4i84b8mgvg9kd665` (unpublished: opens in the creator's browser only) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/4i84b8mgvg9kd665/draft/9978ff4811/bundle.json` |
| Job / game / seed | `v68c3j2nter745s9` / `4i84b8mgvg9kd665` / `735423814` |
| Kind | top view, 3D render, city sandbox, open family `city`, size S, overhead camera, 18+ confirmed |
| Made | 2026-12-14, 06:49:23 to 06:54:16 UTC, 293 s from start to done, $2.20 (591,554 in, 48,577 out, 3 images: title card and two sprites) |
| Models | default |

## The request

**Prompt.** A crime sandbox in a foggy 1930s harbour town. I am a bootlegger just out of prison: steal trucks, run crates of liquor past the police, shoot it out with the rival gang that took my docks, buy back my old warehouse, and finally kill the gang boss in his cannery. Gritty, violent, strong language.

**Sheet.** Intake summary: "A gritty top-down crime sandbox in a foggy 1930s harbour town where a freshly released bootlegger steals trucks, runs liquor past police, wins back his docks and warehouse, and takes down the gang".

| Question | Intake preselected | Sent |
|---|---|---|
| genre | city_sandbox ("City of crime") | city_sandbox |
| camera | chase | **overhead** |
| size | M | **S** (Compact) |
| combat | mixed | mixed |
| length ("How long should your comeback last?") | standard ("Evening length: about ten to fifteen minutes with a proper ending at the cannery") | standard |
| difficulty ("How tough should the gang fights and police chases be?") | standard | **tough** ("Brutal and unforgiving: enemies hit harder and the police close in fast") |
| narrative | some | some |
| tone | intense | intense |
| features | all nine (interiors, rooftops, secrets, bystanders, street events, companions, side jobs, property, stealth) | all nine |
| notes | (empty) | (empty) |

Not offered: the config's `structure: open_world` (the sheet has no such question; `genre: city_sandbox` already makes an open world).

18+: intake found violence, guns, crime, police, gore, language (not drugs: bootlegged liquor, correctly). Confirmed by the creator. Notes: none.

**Plan review.** Not used.

## How generation went

| Stage | Seconds | Notes shown to the creator |
|---|---|---|
| Reading your idea (intake) | 5.8 | |
| Designing the game (brief) | 45.0 | Designing the game |
| Planning the world (skeleton) | 74.1 | Writing the story, then Building the world |
| Writing, casting and painting (fill) | 27.7 | Writing dialogue, encounters and text; Checking the game's text. **Shown as running from 06:51:26 to the very end**, beside Playtesting and Packaging (cannery-row-17) |
| Choosing the art (assets) | 192.3 | Finding art (in parallel from 06:50:37) |
| Playtesting (verify) | about 45 | Checking the game; Playing the game |
| Fixing what the playtest found (repair) | 51.0 | Trying another world; Simplifying a mission the playtest could not finish; Playtested |
| Packaging (publish) | 25.1 | Final look (`needs_shots` for 27 s; no screenshots are sent through the API, so the visual check was skipped) |

Spend by time: $0.26 after the brief, $1.75 after the skeleton, $2.20 by the end of fill; the playtest and repair cost nothing in model calls.

`Job.changes`, verbatim:

> "The Bookkeeper" was made simpler to be playable: Catch the Black Roadster before it reaches Doyle Warehouse in Pier Row; Defeat the Krall Gunmen guarding the wreck; Escape the Harbour Police.

The creator was told. The simplified mission still makes sense: the Krall Ledger is handed over when the gunmen at the wreck are down.

What of the prompt did not arrive, beyond that line: the boss's lieutenant is never fought although the story says the player kills him (cannery-row-04); the period look (cannery-row-06, -08); the strong language (cannery-row-15); "tough" as a felt difficulty (cannery-row-09).

## What was asked against what was made

| Asked | Made | Verdict |
|---|---|---|
| Crime sandbox, foggy 1930s harbour town | City open world of four districts (Fishtown, Pier Row, Bank Row, Tar Yards) and the Krall Cannery; fog-horn rule rolls fog in every 90 s and drops a wanted star; 1930s names, guns and writing | has it, but the in-game art is modern or fantasy (cannery-row-06, -08); the title card is a fine 1930s picture |
| A bootlegger just out of prison | Eddie Doyle, five years inside; Maggie, Tommy, Sal, Ike, Rosa, Wren, Captain Boyle, Lou Gatto, Victor Krall | has it |
| Steal trucks | "Krall's Beer Truck" (steal and drive), hotwire ability, Rye Parcel Run courier job with the Beer Truck | has it |
| Run crates of liquor past the police | "Hot Crates": collect 4 Liquor Crates, deliver them to Rosa against a timer, then lose the Harbour Police | has it, once (the crate is drawn as a loaf of bread) |
| Shoot it out with the rival gang that took my docks | Krall Outfit gunmen, bruisers, bombers in Pier Row, the Tar Yards and the Cannery; revolver, drum machine gun, fire bottles | has it, but fights end in seconds (cannery-row-09) and the gangster is drawn as a police officer (cannery-row-06) |
| Buy back my old warehouse | "Doyle Warehouse": buy the property for 400 dollars; it becomes a safehouse and opens the Tar Yards | has it (the unused "Doyle Warehouse Deed" item is dead data, cannery-row-16) |
| Kill the gang boss in his cannery | Finale "King of the Cannery": three-phase boss Victor Krall in the Krall Cannery | has it; the stage order collapses (cannery-row-02), he is drawn as a molten rock golem (cannery-row-06) |
| Gritty, violent | "kill", "End him", "I'll burn everything you love", gutting floor | has it, mildly |
| Strong language (18+ confirmed) | not one swear word in the game | lacks it (cannery-row-15) |
| Overhead camera | `meta.camera: overhead` | has it |
| Compact | `open.size: S`, 192 x 192 tiles | has it |
| Tough | `meta.difficulty: tough`, then the boss's damage auto-balanced to x0.32 | weaker (cannery-row-09) |
| Evening length (sheet: ten to fifteen minutes) | `meta.minutes: 30`; the bot plays the story in 10.4 simulated minutes | the sheet's figure and the spec's disagree (cannery-row-18) |
| All nine extra systems | interiors 2, roofs 2, secrets 1 (Silver Flasks), talking bystanders, 3 street event kinds, 2 companions, 3 side jobs (taxi, courier, bounty), 4 properties, a stealth stage | has them in the spec; the one stealth stage passes itself (cannery-row-01) |

## Playthrough

### In Node with the bots

Source: `study-runs/a/cannery-row/botplay.md` (`scripts/study/botplay.ts`, play-page seed 735423814, bundle balance `victor_krall.hp x1.34, victor_krall.damage x0.32`), plus single-mission replays from the saved states with a tracing wrapper around `playMission` (bot decision log and every sim event). Headline: story 10 of 10 passed in one chain, side 3 of 3, no deaths, traffic 77% moving. Escape probes: 3 stars lost in 38 s, 5 stars in 90 s.

| Mission | Sim time | What happened |
|---|---|---|
| Krall's Beer Truck | 17 s | Truck spawned between the Blue Anchor Bar and the Night Fares sign; bot steals it, the engine then says "Drive the Beer Truck to Doyle Flat" (a leg the tracker line never names), then to the bar. Fine. |
| Hot Crates | 52 s | The four crates are one pickup by the bar; delivery to Rosa inside the 2-tier timer; police lost in about 38 s. Stage 4 (talk to Rosa) passes the tick it begins. |
| Ike's Back Room | 14 s | Stages 1, 2 and 4 pass the tick they begin (Ike was talked to when the mission was taken; the pawn shop and the bar were seen before). The Drum Machine Gun is handed over free. Three gunmen appear at Ike's door as the bot steps out and die to brass knuckles in under 3 s. Before they spawn the guide says "Defeat 3 Krall Gunmen in Pier Row". |
| Guns on the Pier | 35 s | Stage 1 (talk to Sal, the giver) passes at once; 4 gunmen and 2 bruisers at the Pier Nine Crane in 5 s. |
| The Bookkeeper (simplified by the build) | 65 s | Chase and wreck the Black Roadster, three gunmen, lose the police. The only mission that plays as written. |
| Doyle Warehouse | 34 s | Stage 1 (reach the warehouse) passes at once (seen during the chase); the bot buys it for 400 dollars. |
| Smoke at the Depot | 157 s | Stage 2, "Find Tommy Shea in the Depot without being seen", passes the tick it begins (Tommy is the giver and stands in Doyle Flat, Fishtown). Stage 3 sends the bot back across the map to Doyle Warehouse in Pier Row to smash the "Krall Stashes" (cannery-row-03). |
| Sal's Price | 11 s | Drive to the boathouse; both "Talk to Sal Moreno" stages pass at once. No choice is made here. |
| Top of the Smokestack | 64 s | 4 gunmen and a bruiser at the ladder, the Cannery Key appears on the ground. Lou Gatto, whom the story says you kill here, stays in the Doyle Warehouse. |
| King of the Cannery | 175 s | Bot walks from the Tar Yards back to Maggie in Fishtown for the offer, back to the Cannery (5 stars from shooting patrolmen on the way), clears the floors with the guide's count going 8, 11, 10 ... 2, then "Defeat the Victor Krall". Boss fight 53 s; the summoned gunmen make the guide flip between "Defeat every enemy in Krall Cannery (2 left)" and "Defeat the Victor Krall in Krall Cannery". On the boss's death, in one tick: stage 3 and 4 pass, Krall's pre-fight call "Five years I kept you in a cage. Now you come to me. Good." plays, then the "Doyle's Docks" ending banner. |
| Flask Hunt (side) | 28 s | Three stashes, then Ike. Fine. |
| Pier Row Bounty (side) | 4 s | Three bruisers spawn 1 to 2 tiles from the bot as Sal's dialogue closes; Sal's bark "Those Bruisers are down. I like a tidy pier." plays as they appear; all three fall in 4 s to brass knuckles; stage 2 (talk to Sal) passes at once. Not satisfied before play: the kills are real, the fight is just that short. |
| Bank Row Sprint (activity) | 6 s | Six checkpoints in a straight line along one street, finished in 5.8 s, 120 dollars, repeatable (cannery-row-14). |

### In the real player

#### Pass 1: continuous, fresh start, 305 s, ending not reached (budget)

`scripts/study/play-live.mjs` in guide mode on the live play page (`study-runs/a/cannery-row/live/`: `report.md`, `log.jsonl`, 95 screenshots). Started 2026-12-14 09:07:56 UTC in headless Chromium at 1280 x 720 with software WebGL, in the game's own overhead camera and the 3D renderer. Input was keyboard and mouse only, following the on-screen guide. The run used 40 wall minutes for 305 simulated seconds (0.13 of real time; median 1.9 fps), so every time below is sim time.

Summary: 4 quests done by play alone (Krall's Beer Truck, Hot Crates, Flask Hunt, Ike's Back Room). No injected jumps, no stuck points, 1 arrest (counted as a death by the script), 0 console errors, 0 failed requests, 6 DOM findings. The run ended in act 2, before "Guns on the Pier". Every screenshot was opened and looked at; the files are named below.

| Sim s | Shot | What the screen showed, what the guide said, what was done |
|---|---|---|
| 0 | `001-content_notice` | Content notice: "Contains: violence, guns, crime, police, gore, strong language" (the game has no strong language, cannery-row-15). |
| 0.8 | `002-title` | Title over the period title card. The synopsis is cut with an ellipsis ("...face Victor Krall o..."; DOM finding). |
| 1.4–1.9 | `003`, `004` | Two intro cards, plain and correct. |
| 2.6–3.9 | `005-briefing`, `006-first_play`, `007-act_1` | Fishtown at night: brick walk-ups, cobbles, gas lamps and a green two-door car. **A red fire hydrant taller than the car and as high as the second floor stands at Doyle Flat** (cannery-row-20). Grey fog puffs hang over the street (cannery-row-23). The NEXT panel overlaps the region banner by 38 x 9 px (DOM finding). Guide: "Talk to Maggie Doyle in Blue Anchor Bar in Fishtown." |
| 13.3–18.7 | `008`–`012` | Inside the Blue Anchor Bar: a walled room standing on an endless cobble plane (cannery-row-24), with sofas, neon "V" signs and **flat-screen television units** on the back wall (cannery-row-08). Maggie's portrait is the Clerk sprite and reads as a boy in a green cap. Dialogue as written; the "THEN" line of the tracker is cut (DOM finding). |
| 19.5 | `013-offer` | Offer card: "Steal the Beer Truck at Blue Anchor Bar in Fishtown." Fails if: "Do not wreck the Beer Truck. Do not wreck your vehicle." Reward: 50 Dollars, The Revolver, bad blood with the Krall Outfit. |
| 21.7 | `016-what_now` | The "What now?" sheet: goal, next step and the full control list. Clear. |
| 24.7–25.3 | `017-area_open`, `018-guide` | Out of the bar: **the 3D view is black** (HUD only) for at least 0.6 s of sim time (cannery-row-19). The tracker now says "Steal the Beer Truck at the Night Fares in Fishtown", while the offer card said "at Blue Anchor Bar" (cannery-row-12). |
| 32.6–43.7 | `019`–`025` | In the truck: a modern grey box truck (cannery-row-08). "Drive the Beer Truck to Doyle Flat in Fishtown" (the leg no line names, cannery-row-12). Arrived at 42.8 s; 1 wanted star at once. Victor Krall's call. Driving notes below. |
| 53.2–54.5 | `026`–`028` | Mission passed, 50 dollars. The hint "Press K to fire the Revolver" appears while the HUD shows **REVOLVER 0/10 \| 0**: the gun Maggie hands over has no rounds (cannery-row-22). The call card covers the top of the screen; a "For sale ... Cellar" label is cut at the left edge (`026`). |
| 58–68.6 | `029`–`036` | Back to Maggie; "Harbour Road Sign" read (portrait "H"). Pause menu (`030`): goal, next step, music, effects, graphics 3D/2D, camera "From above (switch to Behind)", controls. Clear. Offer card for Hot Crates (`033`): "Step 2 is timed: 30 seconds", reward "**2 Bandagess**" (cannery-row-21). |
| 72.4–74.1 | `037`, `038` | Out of the bar: black view again. The four crates were one pickup lying at the bar's door. "Bring 4 Liquor Crates to Rosa Vance in the Velvet Room in Bank Row (0 of 4)", timer **0:30**, 50 m. |
| 90.9 | `039-district_bank_row` | Bank Row banner on foot, timer 0:12 left. A tall timbered building fills the top of the frame between the camera and the street. |
| 93.4–100.2 | `040`–`044` | Inside the Velvet Room: **a green lawn for a floor, café parasols, a park bench, a lit vending machine and a pink neon star** (cannery-row-08, -24). "INSIDE VELVET RO..." is cut (DOM finding). A Torn Ledger Page pickup opens a note box at 0:06 left (the timer holds while it is open). Delivered to Rosa at 100.2 s with about 3 s to spare, **on foot** (the script did not use the truck the stage hands out). |
| 100.2–114.8 | `044`–`050` | 2 wanted stars; "Lose the Harbour Police". Passed at 113.2 s **without leaving the Velvet Room**: no officer came in, and the fog horn took one star at 105 s. Ike's call covers "OBJECTIVE COMPLETE Hot Crates" (`048`, DOM finding). Stage 4 (talk to Rosa) passed the same tick (cannery-row-01). |
| 119.8 | `051` | Out of the Velvet Room: black view. |
| 132.9–134.4 | `053`–`055` | Ike's place offers the side job Flask Hunt first: "Find 3 hidden Silver Flasks around Fishtown." Accepted. |
| 137–164.7 | `056`–`065` | Inside Ike's Pawn (gun racks, a roller-shutter counter), out (black `059`), into an ordinary building (`int_b16`) whose **minimap is an empty dark circle** (`060`–`064`, cannery-row-24). First stash: 18 dollars. Out again (black `065`). |
| 182.3–206.7 | `066`–`070` | "Search the hidden stash in Pier Row (2 of 3)": the Fishtown hunt leads into Pier Row. Fog-horn toast (`068`); the toast covers the "Silver Flask 0 / 6" chip (DOM finding). A park in the harbour with a pink blossom tree and **a sofa on the lawn** (`069`). The stashes gave dollars, bandages and a drum magazine; the "Silver Flask 0 / 6" chip never moved (cannery-row-25). |
| 197.4 | `068` | The script **punched a patrolman, who died from one 24-damage punch**: 1 star, "murder". Next to the player stands a man in a peaked cap and a police uniform with a pistol: from the log he is a **Krall Gunman** (the script assaulted a gunman at that spot 14 s later). Cannery-row-06 confirmed on screen. |
| 214–218.9 | `071`, `072` | Hit for 18 by the gunman (72/90); the gunman died to one punch. 1 star again. A bystander's speech bubble is half hidden behind the minimap (`071`). A small orange figure chasing in `072` is most likely the kobold patrolman (too small to be sure). |
| 233.6–237.2 | `073-busted`, `074-respawn` | A patrolman 1.3 tiles away hit the player three times for 12 at 1 star, and the player was **arrested at 36/90**: two toasts in the same tick, "Busted. You paid 14 dollars and kept your gear." and "You went down. You woke up at Doyle Flat. You lost 14 Dollars." There was no card. The screen shows only a "Saved" chip and the player 13 tiles away at full health (cannery-row-26). |
| 249.6–258 | `075`–`082` | Ike: Flask Hunt passed (120 dollars). His shop (`081`) is clear, with prices and owned counts ("Drum Magazine owned 24"). The script meant to buy Revolver Rounds; the sim bought the highlighted **Steel Vest** for 60 (toast "Steel Vest on: it takes the next 36 damage"). This is probably the script's keyboard focus, to check. |
| 263.1–265.8 | `083`–`087` | Offer "Ike's Back Room: ... buy the Drum Machine Gun with your crate money ... Lou Gatto's shotgun men." Accepted at 264.0 s; **"Step 3 of 4" at 265.1 s**: "Reach Ike's Pawn" and "Talk to Ike Lunt" passed themselves (cannery-row-01 confirmed on screen, `086`). The Drum Machine Gun was handed over free, and never shows among the weapon buttons (K revolver, L fire bottle, F bandages) for the rest of the run. Inside the shop the guide says "Defeat 3 Krall Gunmen **in Pier Row**". |
| 270.0–271 | `088-call`, `089-guide` | Out of the door: **black view, "a Krall Gunman 1 m"** on the minimap chip and Ike's call "Krall's men are outside. Try the new gun on them." Now "in Fishtown". The three gunmen were spawned at the door (cannery-row-10 confirmed). The script stepped back inside (`090`, "Pier Row" again), then out. |
| 273–294.1 | `091`, `092` | The fight: the Steel Vest's 36 points went in two shots, then 18, 18, 18 off health (90 to 36). Each gunman died to one punch (16, 16, 32 crit). "a Krall Gunman" is labelled over **a uniformed police officer** (`091`). Done at 294.1 s, 24 s after the door. |
| 294–295.8 | `093`–`095` | Mission passed, 50 dollars, 3 Fire Bottles; act 2 "Taking Pier Row"; Krall's call. Guide: "Talk to Sal Moreno at Moreno Boathouse in Pier Row", 90 m. The run ends here. |

**Driving (for stream C).** One drive, in the Beer Truck (heavy, speed tier 2):

| | |
|---|---|
| In the cab | 32.6 s at 113.5,37.9 |
| Starting off | 0.6 tiles in the first 1.8 s |
| First leg, to Doyle Flat | about 25 tiles, arrived 42.8 s: 10.2 s |
| Second leg, back to the Blue Anchor Bar | about 27 tiles, done 53.2 s: 10.4 s |
| Speeds on the HUD | 8, 22, 1, 0 and 26 km/h. It stopped dead beside the giant hydrant at 42.8–43.7 s (`024`, `025`), where the stage turned the truck round. |
| Crashes, stuck, injections | 3 crash events in the run's totals; no stuck beat and no injected jump |

So the truck averaged about 2.5 tiles a second. On foot with sprint, the script covered the 44 tiles from the bar to Bank Row in 16.8 s, 2.6 tiles a second. For this player the truck was no faster than running, which is why the timed crate run was done on foot (cannery-row-27; to compare with a person's driving in the stitched pass). Traffic moved round the player (48 horn events in the log).

**What the fights cost (difficulty, cannery-row-09):**
- 1 arrest and no knockout in 305 s.
- Damage taken: 18, then 12 x 3 from one patrolman (arrest), then 36 armour plus 18 x 3 in Ike's Back Room.
- Every enemy the script hit died to one punch of the brass knuckles: a patrolman, a Krall gunman, and the three mission gunmen.

Fights were short but not free: the only mission fight took a fresh Steel Vest and 60% of health in 24 s. That partly contradicts the part-1 reading "gentle" for street fights. Enemies are fragile, but they hit for a fifth of the player's health. The boss balance (x0.32) is still unseen in the real player.

**Not seen in this pass:** Pier Row onward, the stash trip back to the warehouse (cannery-row-03), the Bruisers (cannery-row-10's bounty), the Cannery and the finale (cannery-row-02), Maggie's ledger choice (cannery-row-05), the detective, riot squad and boss sprites on screen.

#### Pass 2: stitched, every mission from botplay's saved start (tour mode, 13 injected jumps; not a playthrough)

`study-runs/a/cannery-row/live-states/` (`report.md`, `log.jsonl`, 156 screenshots), started 2026-12-14 09:47:59 UTC. Same page, renderer and camera as pass 1.

Each of the 13 mission states botplay saved was loaded through the player's own `sim.load` and played for about 50 sim seconds in tour mode: about 620 sim s in all, in 77 wall minutes. **This is stitched and does not count as a playthrough (ruling 32).**

The run was stopped from outside during the 13th state, so the report says "script crashed". Its header line "Played 10 sim seconds" is wrong for a multi-state run; the times below come from the log.

Totals: 7 quests done, 1 knockout, 1 stuck point (walking to Sal, 89.8 tiles out, freed by re-pathing), 0 console errors, 0 failed requests, 14 DOM findings. The times in the table are sim seconds inside each state.

**50 seconds was mostly too short to reach a mission's key moment.** A chained state starts where the mission before ended, often a district away from the next giver. For example, the finale state starts in the Tar Yards with Maggie 180 m away in Fishtown.

| State (sim s played) | Shots | What the screen showed |
|---|---|---|
| Krall's Beer Truck (50.8) | `007`–`026` | Same opening as pass 1, in daylight (`018`–`025`: clear streets, trees, cobbles, a period roadster in traffic beside modern box trucks). Stage 1 (drive to Doyle Flat) took 9.3 s. On "Drive to Blue Anchor Bar" the scripted driver went the wrong way into Pier Row (`024`, `025`, 26–35 km/h) and was still 45 m off when the state ended (`026`, map). The "Mission passed" card showed only after the next state loaded (`028`). |
| Hot Crates (52) | `027`–`046` | Offer card again with "2 Bandagess" (`033`). Crates picked up at the door (`036`, "+4 Liquor Crate"); 0:30 for the 50 m to the Velvet Room on foot (`037`–`040`). **The timer ran out on the Velvet Room's threshold**: 0:01 left inside (`042`, `043`), then the card "Mission failed: Time ran out", with Retry and Abandon (`044`, `045`). Retry put the player back in Fishtown with 0:30 (`046`). The scripted player made this timer in pass 1 with 3.5 s to spare, failed it here, and made it in the third try (state Flask Hunt, below) in about 23 s. |
| Ike's Back Room (51.3) | `047`–`060` | Loaded inside the Velvet Room. Out (black view, `048`), toward Ike. Ike's place offers Flask Hunt first (`049`); the script took it and went into `int_b16` (`057`–`060`, empty minimap, black again in `059`/`060`). Ike's Back Room itself was not reached (it was seen in pass 1). |
| Guns on the Pier (51.3) | `061`–`070` | 72/90; guide "Talk to Sal Moreno at Moreno Boathouse in Pier Row", 90 m. The weapon card reads "FIRE BOTTLE No ammo needed" with a count badge of 3 (`061`). Stuck at 110 s; then Flask Hunt again and a stash (`070`). **Not reached.** |
| The Bookkeeper (51.1) | `071`–`078` | 37/90. Sal Moreno follows as a companion (left panel, "Sal Moreno, wait here"). Wren Pike, drawn as an elderly woman with "Shine, mister? Two bits." (`072`, `073`). The offer card (`074`) and "Wreck the Black Roadster before it reaches Doyle Warehouse in Pier Row" (`075`). **Four interact prompts stack in the middle of the street**: "Talk to Wren Pike / Talk to Sal Moreno / Tell Sal Moreno to wait here / Part ways with Sal Moreno" (`075`–`077`, cannery-row-31). A street event, "A trader has stopped to the southwest, in the Tar Yards selling Revolver, which no shop sells", points into the Tar Yards, which are still locked in act 2 (`076`, `077`, cannery-row-30). The chase began into Pier Row (`078`, a park with sunflowers and a blossom tree); the wreck was not reached. Bank Row is a wall of **dark blue glass and steel towers** (`040`, `048`, `072`–`077`, `147`–`156`; cannery-row-08). |
| Doyle Warehouse (52) | `079`–`090` | Loaded inside the Doyle Warehouse: a lawn with a bench and pots. **The weapon card shows "DRUM MACHINE GUN 13/40 \| 32"** (`079`), so the drum gun can be held and fired (cannery-row-22 changed). Outside, the property prompt "Buy Doyle Warehouse for 400 dollars: it becomes a safehouse ... earns 40 dollars a day" stands at the door (`080`). The guide still sends the player 70 m to Maggie first for the mission. Offer (`083`); **"Step 2 of 2" at once** ("Reach Doyle Warehouse" passed, `084`; cannery-row-01). Back toward the warehouse, through `int_b16` again, and a night warning "Night falls in about 30 seconds. Stay in the light, or sleep in a bed until morning." (`090`). **Purchase not reached.** |
| Smoke at the Depot (51.3) | `091`–`094` | Captain Boyle's call, "YOUR SAFEHOUSE Doyle Warehouse" sign (`091`). Night falls (`093`: "Night has fallen. Krall Gunmen and Riot Squads come out in the dark, away from light."). Into Doyle Flat to Tommy (`094`). **Offer not reached; the stash trip back to the warehouse (cannery-row-03) is still not seen.** |
| Sal's Price (51.3) | `095`–`106` | Smoke at the Depot's "Mission passed" and Krall's "You burned my stash" arrive with the load (`096`, `097`). Sal and Tommy both follow. Sal, standing beside the player in the street, gives the mission whose first step is "Drive to Moreno Boathouse in Pier Row" to talk to him there (`100`–`103`). Tommy's bark "I'll drive you anywhere now, Eddie." The Beer Truck is "YOURS" (`105`). The drive was under way at night (`105`, `106`); the two talk stages were not reached. |
| Top of the Smokestack (51.3) | `107`–`116` | A lighthouse and a moored pirate ship in Pier Row (`107`–`109`, cannery-row-08). One star from a patrolman. Tommy in Doyle Flat gives the offer: "Climb the Smokestack Ladder in the Tar Yards and kill Lou Gatto to take the Cannery Key" (`113`); the opening follows (`114`–`116`). **The fight and the key were not reached.** |
| King of the Cannery (51.1) | `117`–`130` | Loaded in the Tar Yards at night with 2 stars. Guide: "Talk to Maggie Doyle in Blue Anchor Bar in Fishtown", **180 m** (`117`, `118`, cannery-row-32). Sal, following, offers **"Pier Row Bounty: Sal pays you cash to put down 3 Krall Bruisers on Pier Row" with "FIRST Defeat 3 Krall Bruisers in the Tar Yards (0 of 3)"** (`119`, cannery-row-29). The guide led to ambient Bruisers at the Cannery gate (the gate opened for the player's Cannery Key). The companions shot three patrolmen and the player punched a fourth (3, then 4 stars), Tommy went down ("I'm hit! I'm down!", `122`), and **a Krall Bruiser and a bomber's fire knocked the player out** (31 + 23 + 31 damage) at 470.7 s. No knockout card: a toast "A Krall Bruiser took you down. You woke up at Doyle Warehouse. You lost 140 Dollars." (`123`, cannery-row-26). From the warehouse the stage now said "in Pier Row" (`125`); the companions killed the three spawned Bruisers and the bounty passed (`128`–`130`). **The finale was never offered; the Cannery, Victor Krall and the detective were not seen.** |
| Flask Hunt, derived (51.1) | `131`–`142` | A start-of-game state, so Maggie offered Hot Crates instead. Done in about 23 s on foot; the escape again passed inside the Velvet Room (`139`–`142`). Flask Hunt was not offered (it was seen in pass 1). |
| Pier Row Bounty, derived (52.9) | `143`–`150` | An act 2 state: "Ask Sal Moreno to come along" (`143`), Wren offers The Bookkeeper again (`147`–`150`). The bounty itself was not offered here (it was played in the finale state above). |
| Bank Row Sprint, derived (cut off) | `151`–`156` | Activity card: "Race the Black Roadster ... Timed: 30 seconds" (`151`–`154`); checkpoint 1 at 10 m (`155`, `156`). Two checkpoints were passed, then the run was stopped. |

**Settled by pass 2:**
- The Drum Machine Gun can be selected and used (`079`).
- Bank Row's towers are modern glass.
- Knockouts, like arrests, have no card.
- A companion gives his missions wherever he stands.
- Street events point into locked districts.

**Still open, for pass 3:**
- the stash trip (cannery-row-03);
- the finale and the posthumous taunt (cannery-row-02);
- Victor Krall, the detective and the riot squad on screen (cannery-row-06);
- the Depot strongbox (cannery-row-13);
- the ledger choice (cannery-row-05);
- what the shop buys (no shop visit in pass 2).

#### Pass 3: continuous long run toward the ending

**TODO:** follows pass 2.

## Issues

Severity: **blocker** (cannot finish, or the game is not what was asked for at all), **major** (a person would likely stop, or a main promise is broken), **minor** (noticed, worked around), **polish**.
Area: sim, worldgen, verify, pipeline, runtime, assets, web, server.

### cannery-row-01: Stages finish themselves: talk and reach stages pass the tick they begin, and with them the game's only stealth stage
- **GitHub:** [#39](https://github.com/tomavia-game/gen_engine/issues/39)
- **Severity / area:** major / sim
- **Real player (pass 1):** Confirmed on screen. Ike's Back Room was accepted at 264.0 s and showed "Step 3 of 4" at 265.1 s (`086`; ![step 3 at accept](img/cannery-row-14-step3-at-accept.webp)). Hot Crates' "Talk to Rosa Vance" passed the tick it began (113.2 s). A person sees the tracker jump past two stages, and the mission's "buy the gun" never happens.
- **Real player (pass 2, stitched):** "Reach Doyle Warehouse" passed the tick Doyle Warehouse was accepted: "Step 2 of 2" at once (`084`).
- **Evidence:** botplay "stages never seen active": Ike's Back Room 1, 2, 4 of 4; Guns on the Pier 1; Doyle Warehouse 1; Smoke at the Depot 2; Sal's Price 2 and 3 of 3; Hot Crates 4; Pier Row Bounty 2. Trace of Ike's Back Room at 79.2 s: offered, started, advanced to stage 2, advanced to stage 3, in the same tick. The lost stage in Smoke at the Depot is "Find Tommy Shea in the Depot without being seen" (`talk tommy_shea`, fail `spotted harbour_police`): Tommy is the mission's giver, so talking to him to take the mission already satisfies it. That was the stealth the sheet's "Sneaking" feature promised, and the rescue the act 3 intro describes ("Krall has Tommy at the Tar Yards Depot; get him out").
- **Reproduce:** game `4i84b8mgvg9kd665`, seed 735423814, `states/ikes_back_room.json` or `states/smoke_at_the_depot.json`; take the mission from its giver and watch the tracker.
- **Expected:** a talk stage counts a conversation held while the stage is active; a reach stage counts arriving while it is active (or the build removes a stage that is already true when its mission starts and says so).
- **First guess at the cause:** `packages/sim/src/logic/quests.ts`, `OBJECTIVE_IMPLS.talk` reads `g.d.talked` (everyone ever talked to) and `reach` reads `g.d.landmarksSeen` (every place ever seen); `packages/sim/src/open/core/district.ts` `registerDistrictLogic` wraps reach the same way. `beginStage` sets progress from them, so the stage completes at once (confirmed in code).
- **Why the build did not catch it:** the bots count a stage that passes on its first tick as passed; no verify code flags "a mission stage is already satisfied when it begins" (the plan in `packages/verify/src/open/plan.ts` could compute it: it knows who the giver is and what was seen before). botplay's note is the only signal.

### cannery-row-02: The finale's "Clear the Krall Gunmen" needs the boss dead; "Reach the Gutting Floor" and "Defeat Victor Krall" then pass in the same tick, and Krall's pre-fight taunt plays after he dies
- **GitHub:** [#73](https://github.com/tomavia-game/gen_engine/issues/73)
- **Severity / area:** minor / pipeline (with sim)
- **Real player (pass 2, stitched):** Not reached: in the finale state the mission was never offered (Maggie was 180 m away), see cannery-row-32.
- **Evidence:** spec `king_of_the_cannery` stages: `clear krall_cannery`, `reach gutting_floor` (begin: call from Victor Krall "Five years I kept you in a cage. Now you come to me. Good."), `defeat victor_krall`. Trace: 528.6 s stage 2 "Defeat every enemy in Krall Cannery (8 left)" (11 left a moment later as the stage's three bombers and the floors count in), 562.4 s guide "Defeat the Victor Krall in Krall Cannery" while the tracker still reads stage 2; 623.1 s boss death, then in one tick "Reach Gutting Floor ..." advanced, "Defeat the Victor Krall." advanced, mission done, the call from Victor Krall, the "Doyle's Docks" banner. While the boss summons gunmen the guide flips between "Defeat every enemy in Krall Cannery (2 left)" and "Defeat the Victor Krall". The gutting floor is in the west of the Cannery (the bombers spawn there at about 13,33); the boss stands at 46,25, so "Defeat Victor Krall on the Gutting Floor" also names the wrong room.
- **Reproduce:** `states/king_of_the_cannery-2.json` (stage 2 active, inside the Cannery); fight on.
- **Expected:** stage 2 asks for the gunmen only and passes when they are down, the player then walks to the gutting floor, hears Krall's line, and fights him under "Defeat Victor Krall".
- **First guess at the cause:** `clear` counts boss spawns (`regionCleared` in `packages/sim/src/logic/quests.ts` and `districtCleared` in `packages/sim/src/open/core/district.ts` count every enemy and boss spawn; the guide in `packages/sim/src/guide/plan.ts` says so: "A region is clear only once its boss is down too"). The model wrote clear, reach, defeat-boss in that order and nothing in compile (`packages/pipeline/src/compile/open/missions.ts`) rewrites a `clear` of the boss's own region that precedes a `defeat` of that boss. A stage that passes the tick it begins still runs its `begin` actions, so the call plays.
- **Why the build did not catch it:** the bot passes; no check for "a clear stage of the boss's region before the defeat stage of that boss", and none for a `begin` call on a stage that cannot be seen.

### cannery-row-03: "Burn the Krall Stash at the Tar Yards Depot" sends the player to the Doyle Warehouse in Pier Row, the player's own property; the Depot's stash barrels are never asked for
- **GitHub:** [#46](https://github.com/tomavia-game/gen_engine/issues/46)
- **Severity / area:** major / pipeline
- **Real player (pass 1):** Not reached in pass 1 (305 s ended in act 2).
- **Real player (pass 2, stitched):** Not reached: the Smoke at the Depot state ran out while walking to Tommy (`091`–`094`).
- **Evidence:** engine instruction "Smash 3 Krall Stashes in Doyle Warehouse in Pier Row (0 of 3)". World: `int_doyle_warehouse` holds `krall_stash_a/b/c` (no look tags, so the library's default breakable) next to Lou Gatto; `int_tar_yards_depot` holds the model's "Stash Barrel A/B" (ids `relay_box_a/b`, "stack of oak liquor barrels, stencilled K") that no stage names. Bot: stage 3 began at 44.8 s in the Tar Yards and passed at 94.4 s after driving back to Pier Row. Tommy's own line agrees with the engine, not the story: "Destroy 3 Krall Stashes at Doyle Warehouse in Pier Row. Stay unseen in the Depot."
- **Reproduce:** `states/smoke_at_the_depot-3.json`.
- **Expected:** the stash is in the Depot, the stage names the Depot, the barrels the model wrote are the targets.
- **First guess at the cause:** `ensureTargets` in `packages/pipeline/src/compile/open/missions.ts`: the destroy objective has `to: ""` and no object id matches `krall_stash`, so it creates three breakables at the fallback place, "the first non-start top_open region" (Pier Row) and its first landmark (Doyle Warehouse). It ignores the mission's other places (stage 1 reaches the Tar Yards, the text names the Tar Yards Depot) and the breakables already standing at the Depot (confirmed in code).
- **Why the build did not catch it:** verify checks that destroy targets exist and can be reached, not that they are where the stage line and the mission say; the text pass (`packages/pipeline/src/text/final.ts`) rewrites a stage line only when the stage's objective changed, and this one did not.

### cannery-row-04: The story says the player kills Lou Gatto for the Cannery Key; Lou is never fought and stands in the player's warehouse for the whole game
- **GitHub:** [#50](https://github.com/tomavia-game/gen_engine/issues/50)
- **Severity / area:** minor / pipeline
- **Evidence:** "Top of the Smokestack": "Climb the Smokestack Ladder in the Tar Yards and kill Lou Gatto to take the Cannery Key"; stage 4 "Collect the Cannery Key from Lou Gatto" is `collect cannery_key` with `spawn_item cannery_key at smokestack_ladder`. Lou Gatto is an NPC (`lou_gatto`, faction krall_outfit) placed in `int_doyle_warehouse`, which the player buys and makes a safehouse two missions earlier; his bark after the purchase is "Sell the warehouse back? Krall will hear of this." Krall's call afterwards: "Lou was a fool." There is also no ladder to climb (`reach smokestack_ladder`). Stage 3's line says "Defeat the Krall Bruiser in Pier Row"; the bruiser is at the Smokestack in the Tar Yards.
- **Reproduce:** `states/top_of_the_smokestack.json`; then visit the Doyle Warehouse.
- **Expected:** Lou is a fight (an enemy or a second boss at the Smokestack) or the text does not promise one; he leaves the warehouse when the player buys it.
- **First guess at the cause:** the model cast the lieutenant as an NPC only; compile has no rule that a named person the description says to kill must be an enemy or boss somewhere; `text/final.ts` checks conditions, items and counts, not people.
- **Why the build did not catch it:** `plainTextIssues` and the comprehension tester read style and plainness, not whether a described act happens; no verify code compares mission descriptions with stages.

### cannery-row-05: The ledger choice is muddled: it sits in Maggie's finale offer under a stale warehouse line, its label is cut off, it promises Sal's crew in the Cannery (nothing comes), and "Sal's Price", which says "Your choice decides", has no choice
- **GitHub:** [#40](https://github.com/tomavia-game/gen_engine/issues/40), [#93](https://github.com/tomavia-game/gen_engine/issues/93)
- **Severity / area:** minor / pipeline (with verify)
- **Evidence:** Maggie's `finale_offer` leads to `ledger_q`: "Reach the Doyle Warehouse in Pier Row and buy it with your Dollars. Then we go after Victor Krall." (the warehouse was bought two missions before) with choices "Give it to Sal (his crew fights beside you in the Cannery, he takes half the" and "Keep it (Maggie buys you a Steel Vest, the docks stay yours)". Keeping it gives a Steel Vest twice (the choice's `give_item` and rule `ledger_kept`). Giving it changes only the ending text ("Half the Harbour") and Sal's bark; no ally fights in the Cannery. The brief's checklist line "Choosing who gets the Krall Ledger changes help in the finale" is therefore not met, but `has_choice` passes. "Sal's Price" is drive, talk to Sal, talk to Sal; description: "Drive to Moreno Boathouse in Pier Row, talk to Sal Moreno at the Moreno Boathouse, then talk to Sal Moreno at the Moreno Boathouse. Your choice decides who stands with you at the Cannery."
- **Reproduce:** `states/king_of_the_cannery.json`, talk to Maggie; `states/sals_price.json`.
- **Expected:** one choice, made with Sal in "Sal's Price", whose label fits its box, and whose promised effect happens (Sal's crew spawned as allies in the Cannery) or is not promised.
- **First guess at the cause:** the choice stage of Sal's Price was turned into a talk by `packages/verify/src/open/consistency.ts` (the choice-flag fix: "offers no choice to set ... make the stage a talk") because the model put the choice in Maggie's dialogue; `text/final.ts` then rebuilt the description from the final stages and kept the last sentence. The label is clipped by a length limit in the dialogue schema or text pass (guess). No engine system turns a flag into finale allies.
- **Why the build did not catch it:** the consistency fix is reported as a repair, not as a broken promise; the checklist check `has_choice` only asks that some choice exists.

### cannery-row-06: The cast is drawn as the wrong things: a kobold patrolman, an alien detective, a robot riot squad, a molten golem for Victor Krall, and the gang's gunman as a police officer
- **GitHub:** [#55](https://github.com/tomavia-game/gen_engine/issues/55), [#56](https://github.com/tomavia-game/gen_engine/issues/56), [#57](https://github.com/tomavia-game/gen_engine/issues/57), [#61](https://github.com/tomavia-game/gen_engine/issues/61), [#62](https://github.com/tomavia-game/gen_engine/issues/62)
- **Severity / area:** major / pipeline (asset choice; assets for the missing 1930s figures)
- **Real player (pass 1):** Confirmed on screen. The label "a Krall Gunman" sits over a uniformed police officer with a peaked cap and pistol (`091`; ![gunman as police](img/cannery-row-10-gunman-as-police.webp)). At 198 s a man in the same uniform stands beside the player right after the script had killed a patrolman (`068`); the log shows him to be a Krall gunman. A person in a street fight cannot tell which uniform is the law: the script itself punched a patrolman to death and then a gunman. Maggie's portrait (the Clerk sprite) reads as a boy in a green cap (`010`).
- **Real player (pass 2, stitched):** Victor Krall, the detective and the riot squad were not on screen in pass 2. Wren Pike's portrait is an elderly woman (`072`).
- **Evidence:** ![cast](img/cannery-row-01-cast.webp) Patrolman ("blue-coat cop, domed helmet, nightstick") = `enm_kobold_miner`; Krall Gunman ("thug in pinstripe suit, fedora") = `enm_m_officer_pistol`, a uniformed police officer; Detective ("trench coat, grey fedora") = `enm_alien_grunt`, a green alien in a space helmet with a ray gun; Riot Squad = `enm_shield_bot`; Yard Watchman ("heavy black coat, oil lantern") = `enm_tribal_mask`; boss Victor Krall ("broad man in white suit, red tie") = `bos_m_hollow_king`, a molten rock golem; NPC Victor Krall = `npc_mechanic`, a chibi mechanic (two pictures for one man, both in the Cannery); Lou Gatto ("mean, collects debts with his fists") = `chr_m_businesswoman`. In a street fight the police look like monsters and the gangsters look like police. The library had closer pictures: `enm_m_riot_officer` (4.7), `enm_m_security_guard` (4.7), `enm_m_dock_bruiser` and `enm_m_gang_shooter` were in the shortlists (`assets.json` alts). The two sprites the build generated (Krall Bruiser, Krall Bomber) are exactly right.
- **Reproduce:** `assets.json` slots `enemy:*`, `boss:victor_krall`, `npc:*`; pictures in `library/enemy/`, `library/boss/`, `library/character/`.
- **Expected:** humans for human enemies, police that look like 1930s police, a boss who looks like a man in a white suit; a custom sprite for the final boss when nothing fits.
- **First guess at the cause:** `packages/pipeline/src/assets/offline.ts` `rankPool`: the archetype role bonus (+4 for the first preferred role) outweighs the look-tag relevance (kobold "chaser" at 1.3 beats riot officer at 4.7), there is no setting filter (fantasy, sci-fi and monster assets compete for a 1930s city), and the species/sex check in `figure.ts` covers cast slots only, not enemies. The asset-match model's `fit` then replaces the offline "poor" flag (`resolve.ts`, `this.picks.set(... fit: mp.fit)`), so the final boss (genPriority 90) was not regenerated although only 3 of the 4 allowed images were used (guess for the boss: the model rated the golem "ok").
- **Why the build did not catch it:** inspect's flags (poor match) are not a build check; nothing fails a "monster" or "alien" asset on a slot whose tags say "man" or "cop"; the visual check was skipped (no screenshots through the API).

### cannery-row-07: Items, weapons and projectiles drawn as the wrong objects: the Revolver is a wooden sword, the Liquor Crate a loaf of rye bread, the Krall Ledger a magic tome
- **GitHub:** [#55](https://github.com/tomavia-game/gen_engine/issues/55), [#88](https://github.com/tomavia-game/gen_engine/issues/88)
- **Severity / area:** minor / pipeline (asset choice)
- **Evidence:** ![props](img/cannery-row-02-props.webp) `item:revolver_item` = Wooden Sword; `item:liquor_crate` = Rye Loaf (matched on the word "rye"); `item:krall_ledger` = Magic Tome; `weapon:fire_bottle` = Fire Staff; `weapon:brass_knuckles` = Dagger; `item:drum_ammo` = Sniper Rounds; `item:silver_flasks` = Silver Star; `item:sneak_boots` = Iron Boots; projectiles: revolver = Wooden Arrow, Krall gunman = Black Bomb, detective = Candy Shot, Krall's "machine gun" = Laser Bolt, fire bottle = Rocket; chests and pickups are the crypt set (Bone Chest, Bone Pickup) for a dock footlocker and a silver flask; the Krall Cannery lair is the Black Spire Gate.
- **Reproduce:** `assets.json`; `library/item/itm_wooden_sword_2.webp`, `itm_rye_loaf.webp`, `itm_magic_tome.webp`.
- **Expected:** a revolver, a crate, a ledger; bullets.
- **First guess at the cause:** same ranking as cannery-row-06 (`rankPool`: a single shared word or the role decides), and projectile needs are searched with `"${element} projectile ${tags}"` where the element is "none" and the tags describe the shooter, not the shot (`packages/pipeline/src/assets/slots.ts`).
- **Why the build did not catch it:** items and projectiles are not flagged at all unless their text score is below 2 (the loaf scored 6.4).

### cannery-row-08: The world is not 1930s: modern hatchback, box truck and police cruiser, a lit vending machine, a blossom tree in a harbour town; only the title card is in period
- **GitHub:** [#89](https://github.com/tomavia-game/gen_engine/issues/89)
- **Severity / area:** minor / assets (with pipeline)
- **Real player (pass 1):** Confirmed and widened. The Beer Truck is a modern box truck (`019`, `073`). The Blue Anchor Bar has flat-screen television units on its back wall (`010`). The Velvet Room, a 1930s club, is a lawn with café parasols, a park bench and a lit vending machine (`042`; ![velvet room](img/cannery-row-15-velvet-room.webp)). A sofa stands on the grass in a harbour park (`069`). The street itself (brick, cobbles, gas lamps) reads as period.
- **Real player (pass 2, stitched):** Bank Row is a district of dark blue glass and steel towers (`040`, `048`, `072`–`077`, `147`–`156`; ![bank row](img/cannery-row-22-bank-row-glass.webp)). A pirate ship lies moored by the Pier Row lighthouse (`107`, `128`). The Doyle Warehouse's floor is a lawn (`079`, `098`). In daylight the Fishtown streets read well (`018`–`025`).
- **Evidence:** vehicles `rattler_coupe` = Compact Hatchback (hue turned), `beer_truck` = Box Truck, `police_sedan` = Police Cruiser (light bar), `harbour_launch` = pirate Sloop with sails, `delivery_motorcycle` = Street Motorbike; only `black_roadster` = Roadster reads as a period car. `prop:downtown:light` = Lit Vending Machine, `prop:meadow:tall` = Blossom Tree, the hero is `chr_m_driver` "Getaway Driver" (modern). The title card (`titlecard.jpg`) is a convincing 1930s foggy harbour: fog-horn tower, period car, police in peaked caps. Names, guns (revolver, drum machine gun, fire bottles) and text are period.
- **Reproduce:** `assets.json` vehicle and prop slots.
- **Expected:** period vehicles and street furniture, or at least no anachronisms where an alternative exists.
- **First guess at the cause:** the library has no 1930s set; the city art set is chosen by biome (`themeArtBiome`), with no era axis.
- **Why the build did not catch it:** nothing in the pipeline reads "1930s" as a constraint on art.

### cannery-row-09: A game asked to be tough plays gentle: the boss's damage is cut to x0.32 and ordinary fights end in seconds
- **GitHub:** [#51](https://github.com/tomavia-game/gen_engine/issues/51)
- **Severity / area:** major / verify
- **Real player (pass 1):** Mixed. Ordinary enemies are fragile: every one the script hit died to one punch (a patrolman, a gunman, three mission gunmen; damage 16–32). But they hit hard: the only mission fight (Ike's Back Room) cost a fresh Steel Vest and 54 of 90 health in 24 s. A patrolman's three hits at one star ended in an arrest. So street fights are short but not free for a scripted player. The boss (the x0.32 that this issue is about) is still unseen in the real player.
- **Real player (pass 2, stitched):** One knockout in about 620 sim s. In the finale state, at the Cannery gate at night with 2–4 stars, a Krall Bruiser (31, 31) and a bomber's fire (23) took 85 health in under 3 s. Ambient enemies there hit hard; the scripted player arrived with 90/90 and lost.
- **Evidence:** bundle balance `victor_krall.damage: 0.32, victor_krall.hp: 1.34`; with `DIFFICULTY_SETTING.tough.enemyDamage` 1.3 the boss hits at 0.42 of a standard-difficulty boss. Boss toughness tier 2 of 5. Traces: 3 Krall Bruisers (toughness 4) down in 4 s with brass knuckles; 3 Krall Gunmen in under 3 s; the whole Ike's Back Room fight 2.8 s. The bot lost no life in any mission.
- **Reproduce:** `states/a2_pier_row_bounty.json`, `states/ikes_back_room.json`, `states/king_of_the_cannery-2.json` with the bundle balance.
- **Expected:** "Brutal and unforgiving: enemies hit harder" (the sheet's own words) holds after balancing; auto-balance aims at a harder window for a tough game, not the standard one.
- **First guess at the cause:** `packages/verify/src/dynamic/balance.ts` `TARGETS` (`bossHpLost: [30, 70]`, `bossSeconds: [40, 120]`) is one window for every difficulty; `steerBoss` (used by `balanceOpenBosses` in `dynamic/open/balance.ts`) pulls the boss back into it, undoing `meta.difficulty`. Enemy toughness tiers come from the model and are not raised for "tough" (guess).
- **Why the build did not catch it:** the balancer is the build; no check compares the shipped balance with the chosen difficulty.

### cannery-row-10: Mission enemies appear on top of the player, and Sal's bark congratulates the player as the Bruisers arrive
- **GitHub:** [#75](https://github.com/tomavia-game/gen_engine/issues/75)
- **Severity / area:** minor / sim
- **Real player (pass 1):** Confirmed on screen. Stepping out of Ike's Pawn at 270.0 s, the minimap chip read "a Krall Gunman 1 m" while the 3D view was still black (`088`; ![black after door](img/cannery-row-11-black-after-door.webp), cannery-row-19). The fight that followed cost the Steel Vest and 54 health.
- **Real player (pass 2, stitched):** The bounty's Bruisers were spawned at the boathouse while the player stood in the Tar Yards, so they did not land on the player this time. The guide sent the player to ambient Bruisers instead (cannery-row-29).
- **Evidence:** Pier Row Bounty trace: player at about 18.7,50.0; bruisers spawned at 17.5,50.5, 19.5,47.5, 19.5,47.5 on the tick the mission started (0.1 s), with Sal's bark "Those Bruisers are down. I like a tidy pier." in the same tick (the bark's condition is `guns_on_the_pier` done). Ike's Back Room: three gunmen 1 to 3 tiles from Ike's door the moment the player steps out. `OPEN_FAIR.minSpawnDistance` is 24 tiles and "never on screen".
- **Reproduce:** `states/a2_pier_row_bounty.json`, accept Sal's offer.
- **Expected:** mission foes appear off screen or arrive (run in, drive up), with the tell; a bark that matches the moment.
- **First guess at the cause:** `spawn_enemy` in `packages/sim/src/logic/index.ts` places foes within 2.5 tiles of the named place (`findSpot(g, at.x, at.y, 0, 2.5)`) whatever the player's position; `packages/sim/src/open/core/safety.ts` applies the fairness rules to ambient spawners only. The giver stands at the same place the model names for the spawn.
- **Why the build did not catch it:** no fairness check covers mission spawns; the bot wins anyway.

### cannery-row-11: "Defeat the Victor Krall": the engine puts "the" before the boss's personal name
- **GitHub:** [#92](https://github.com/tomavia-game/gen_engine/issues/92)
- **Severity / area:** polish / sim (the helper is in `packages/spec/src/words.ts`)
- **Evidence:** engine instruction of the finale's last stage "Defeat the Victor Krall in Krall Cannery."; guide during the fight "Defeat the Victor Krall in Krall Cannery."
- **Reproduce:** any finale state.
- **Expected:** "Defeat Victor Krall".
- **First guess at the cause:** `bossInSentence` adds "the" to any boss name of two or more words without an honorific or "the"; it cannot tell "Iron Golem" from "Victor Krall". A boss that is also an NPC (`npcs[].id === bosses[].id`, as here) is a person and takes no article (confirmed in code).
- **Why the build did not catch it:** `plainTextIssues` reads the model's text, not the engine's instructions; guide tests have no boss with a personal name.

### cannery-row-12: Lines name the wrong place or promise what the stage does not do
- **GitHub:** [#50](https://github.com/tomavia-game/gen_engine/issues/50), [#70](https://github.com/tomavia-game/gen_engine/issues/70), [#76](https://github.com/tomavia-game/gen_engine/issues/76)
- **Severity / area:** minor / pipeline
- **Real player (pass 1):** Confirmed. The offer card says "Steal the Beer Truck at Blue Anchor Bar" (`013`) and the tracker "at the Night Fares" (`017`). "Drive the Beer Truck to Doyle Flat" appears only once the player is in the cab (`020`). Ike's offer card promises "buy the Drum Machine Gun" and "shotgun men" (`083`). New: inside Ike's Pawn the guide says "Defeat 3 Krall Gunmen in Pier Row" while the mission's own three wait at Ike's door in Fishtown (`084`–`087`, `090`). The stage's spawns are made only when the player is outside, so meanwhile the hunt points at ambient gunmen in another district.
- **Evidence:**
  - Krall's Beer Truck: tracker "Steal the Beer Truck near the Blue Anchor Bar"; engine "Steal the Beer Truck at the Night Fares in Fishtown" (the truck lands between the bar and the taxi-job sign; the engine names the nearest landmark, a job sign a newcomer does not know). The stage's objective is `steal beer_truck -> doyle_flat`, so the player must first drive to Doyle Flat, which the tracker line and the description ("drive it back to Maggie Doyle") never say; only Maggie's offer does. Maggie's in-mission line `truck_active` is unreachable, so during the mission she repeats the offer.
  - Ike's Back Room: "buy the Drum Machine Gun with your crate money" (it is handed over free) and "Lou Gatto's shotgun men" (the gunmen carry pistols).
  - Smoke at the Depot: "Find Tommy Shea in the Depot" (Tommy is in Doyle Flat, Fishtown); fail "spotted by the Harbour Police" in a district the police do not patrol; "You get the sneak skill" (the player starts with sneak).
  - Sal: "Talk to Sal Moreno at the Moreno Boathouse. That's me, friend."; "Defeat 3 Krall Bruisers in Krall Cannery" (the bounty is in Pier Row). Victor Krall's NPC: "Victor Krall waits here in Krall Cannery. Be ready, convict." (about himself, in the third person).
  - Doyle Warehouse: "at the city auction" (a shop-style buy); engine "Earn 400 more dollars with Night Fares at Night Fares in Fishtown".
  - Bank Row Sprint: "Race the Black Roadster" (there is no rival; the player is given the roadster).
- **Reproduce:** `inspect.md`, "Missions and quests" and "Conversations".
- **Expected:** every line names the place the engine points to and promises only what happens.
- **First guess at the cause:** the text pass makes dialogue directive by putting the giver's next step first, which yields self-reference for a giver who is the talk target (guess, `packages/pipeline/src/text/`); `text/final.ts` rewrites only lines whose stage changed; the engine's own "Earn ... with <job> at <place>" doubles the name when the job and its place share it (`packages/sim/src/guide/`, guess).
- **Why the build did not catch it:** `plainTextIssues` checks form, not truth against the world; the comprehension tester sees only the first two minutes.

### cannery-row-13: Companions and characters contradict the story; the Cannery Key can be had early
- **GitHub:** [#80](https://github.com/tomavia-game/gen_engine/issues/80), [#81](https://github.com/tomavia-game/gen_engine/issues/81)
- **Severity / area:** minor / pipeline
- **Real player (pass 2, stitched):** The Depot strongbox was not reached. Tommy and Sal both follow as companions from act 2 on (left panel from `071`), and Tommy also stands in Doyle Flat giving missions (`094`, `112`).
- **Evidence:** `open.life.companions`: Tommy Shea (fighter) and Sal Moreno (gunner) both join "after hot_crates" (act 1), but Tommy is Krall's prisoner at the Depot until act 3 (act 3 intro) and Sal is met in act 2. The Moreno Crew faction's members are `krall_gunman` and `krall_bruiser`. The `cannery_key_chest` ("Depot Strongbox", item `cannery_key`) stands in the Tar Yards Depot interior, reachable during "Smoke at the Depot", two missions before "Top of the Smokestack" hands out the key; the Cannery's gate takes that key (not played: to confirm in part 2).
- **Reproduce:** spec `open.life`, `factions`, `objects`; world `int_tar_yards_depot`.
- **Expected:** a companion joins when the story frees or meets them; the key's only source is the mission that gives it.
- **First guess at the cause:** the fill stages write companions, factions and objects in parallel with the story; compile has no cross-check against acts and mission order.
- **Why the build did not catch it:** the mission plan proves a winning path exists, not that a key cannot be had early; no check of companion timing against the story.

### cannery-row-14: Bank Row Sprint is six checkpoints on one straight street, 6 seconds for 120 dollars, repeatable
- **GitHub:** [#110](https://github.com/tomavia-game/gen_engine/issues/110)
- **Severity / area:** polish / pipeline
- **Real player (pass 2, stitched):** The activity card says "Timed: 30 seconds" (`151`); the run was stopped after checkpoint 2.
- **Evidence:** trace: checkpoints at x 102.8, 114.5, 126.3, 138.1 on y 96, then 139.6,85.8 and the Velvet Room; done in 5.8 s; "Pays cash every win".
- **Reproduce:** `states/a3_bank_row_sprint.json`.
- **Expected:** a route with turns worth the reward, or a rival car as the description says.
- **First guess at the cause:** race checkpoints are laid evenly between the start and finish places, which are 50 tiles apart in a compact world (guess, `packages/sim/src/open/missions/` race layout).
- **Why the build did not catch it:** the bot finishing fast is a pass.

### cannery-row-15: 18+ confirmed and "strong language" asked, but the game has no strong language
- **GitHub:** [#95](https://github.com/tomavia-game/gen_engine/issues/95)
- **Severity / area:** minor / pipeline
- **Real player (pass 1):** The content notice on the play page lists "strong language" (`001`), so the creator and the player are told to expect it.
- **Evidence:** every line of text in `inspect.md`: the strongest words are "kill", "End him", "jailbird", "convict", "I'll burn everything you love". Maggie's character bible says she "swears once, hard, when pushed"; no line does. Gore: a "blood-stained blanket" and the "Gutting Floor". The writing is plain and directive and stays inside all four `CONTENT_LIMITS`; the one borderline name is the pedestrian type "Night Lady" (reads as a euphemism for a sex worker; her lines make her a shoeshine), which should be renamed.
- **Reproduce:** `inspect.md`, "Player-facing text".
- **Expected:** with `language` confirmed, the hard-boiled characters swear where it fits (the `mature-themes` skill), still inside the four limits.
- **First guess at the cause:** the mature block reaches the writing stages (`packages/pipeline/src/prompts/mature.ts`), but the directive-dialogue and plain-language skills, and the text pass's rewrites into instruction lines, crowd it out (guess).
- **Why the build did not catch it:** nothing checks that a confirmed theme appears; the checks only stop themes from appearing when not confirmed.

### cannery-row-16: Verify's shipped warnings are partly false and partly noise; the real defects above raised none
- **GitHub:** [#114](https://github.com/tomavia-game/gen_engine/issues/114)
- **Severity / area:** polish / verify
- **Evidence:** `flag.unused` for `chose_give_ledger` is false: Sal's bark and the "Half the Harbour" ending read it. The other four (`rosa_buyer`, `act1_done`, `warehouse_bought`, `cannery_open`) are harmless leftovers. `dialogue.unreachable_node truck_active` is real (cannery-row-12). `item.unobtainable sneak_boots` is harmless (the player starts with sneak); `item.unobtainable warehouse_deed`: the purchase did arrive as a property buy (`buy doyle_warehouse`, safehouse, flag opens the Tar Yards), so the deed is dead data, not a missing purchase.
- **Reproduce:** `inspect.md`, "Verify, static only".
- **Expected:** no false warnings; leftovers removed by compile.
- **First guess at the cause:** `flagUses` in `packages/verify/src/dialogue.ts` collects reads from dialogue starts and choices, rules, gates, choice objectives and the win, but not from `npcs[].barks[].if` or `open.story.endings[].if` (confirmed in code).
- **Why the build did not catch it:** these are warnings, which never block; false ones teach everyone to ignore them.

### cannery-row-17: The progress list shows "Writing, casting and painting" running during playtesting and packaging
- **GitHub:** [#112](https://github.com/tomavia-game/gen_engine/issues/112)
- **Severity / area:** polish / server
- **Evidence:** `timeline.jsonl`: `fill:running:27691:Checking the game's text` from 06:51:52 until the last entry, while `verify:running`, `repair:running` and `publish:running` follow; it turns done only with everything at 06:54:16. The stage carries its final `ms` while still marked running.
- **Reproduce:** poll `GET` on job `v68c3j2nter745s9`'s record during a build (or read the stored timeline).
- **Expected:** fill is done when its time is recorded.
- **First guess at the cause:** the stage's status is set from the text pass's last note rather than its end (guess, `packages/server/src/` job runner stage updates).
- **Why the build did not catch it:** no test of the stage list's states over a run.

### cannery-row-18: The sheet promised ten to fifteen minutes; the spec says thirty; the tone line is cut off
- **GitHub:** [#93](https://github.com/tomavia-game/gen_engine/issues/93), [#117](https://github.com/tomavia-game/gen_engine/issues/117)
- **Severity / area:** polish / pipeline
- **Evidence:** sheet option "Evening length: About ten to fifteen minutes with a proper ending at the cannery"; `meta.minutes: 30` (`OPEN_LENGTH_MINUTES.standard` is [30, 45] in `packages/pipeline/src/authoring/axes.ts`, while the sheet's text comes from the regional `length` axis in `packages/design/src/onboarding.ts`, [10, 15]). The bot plays the story in 10.4 simulated minutes, so a person may land near either. `meta.tone`: "Gritty 1930s harbour noir: foggy, violent, hard-boiled revenge with blunt" (cut mid-phrase).
- **Reproduce:** `intake.json` question `length`; `bundle.json` `spec.meta`.
- **Expected:** the sheet's hint for an open world states the open-world range.
- **First guess at the cause:** intake offers the regional length options for open-world prompts; `decidedMinutes` then clamps to the open-world range.
- **Why the build did not catch it:** no check compares the sheet's promise with `meta.minutes`.

### cannery-row-19: Leaving any building, the 3D world is black for a while, and the game runs on: a gunman 1 m away while the screen shows nothing
- **GitHub:** [#132](https://github.com/tomavia-game/gen_engine/issues/132)
- **Severity / area:** minor / runtime
- **Real player (pass 2, stitched):** Seen again on every exit: `016`/`017`, `036`–`038`, `048`, `055`/`056`, `059`/`060`, `080`, `088`, `090`, `095`–`097`, `117`/`118`, `126`, `143`–`146`. The views stay black for 0.5–15 s of sim time; `143`–`146` stay black for 5 s in the open street right after a state load.
- **Evidence:** every exit from an interior in pass 1 shows a black 3D view with the HUD drawn over it: `017`/`018` (24.7–25.3 s, the bar's exit at 23.7 s), `037`/`038` (73.3–74.1 s), `051` (119.8 s), `059` (144.1 s), `065` (164.7 s), `088`/`089` (270.3–271.0 s, exit at 270.0 s). The world is drawn again by the next screenshot, 2 to 17 s of sim time later. In `088` the minimap chip reads "a Krall Gunman 1 m" with the mission's three gunmen at the door, and the armour took its first hit at 273 s. ![black after door](img/cannery-row-11-black-after-door.webp)
- **Reproduce:** game `4i84b8mgvg9kd665`, any save; walk out of the Blue Anchor Bar or Ike's Pawn.
- **Expected:** the street is drawn on the first frame outside, or the sim holds (no input, no enemies acting) until it is.
- **First guess at the cause:** the open-world renderer rebuilds the street's meshes and textures on the area switch (`packages/runtime/src/render3d/open/`), and the player controller does not wait for the first drawn frame before the sim steps on (guess). Software WebGL makes the gap longer in wall time, but the gap is measured here in sim time, which a fast GPU does not shorten if the sim does not wait.
- **Why the build did not catch it:** the build's visual check uses still screenshots after load; no check measures frames drawn after an area change.

### cannery-row-20: The Doyle Flat landmark is a fire hydrant as tall as a two-storey house, the first thing the player sees
- **GitHub:** [#129](https://github.com/tomavia-game/gen_engine/issues/129)
- **Severity / area:** minor / pipeline (landmark art choice; runtime for the size)
- **Evidence:** `005`–`007`, `023`–`025`, `066`, `074`: a red hydrant taller than the green car beside it, reaching the second-floor windows, at the start position. `assets.json`: `landmark:doyle_flat` = `prop_city_fire_hydrant`. Other landmarks got a sign or a lamp (`night_fares` = Metal Sign, `krall_office` = Pendant Lamp). ![giant hydrant](img/cannery-row-12-giant-hydrant.webp)
- **Reproduce:** a fresh start; the hydrant is in the opening view.
- **Expected:** a landmark is a building-scale piece (a doorway, a sign over a door) or a small prop drawn at its own size.
- **First guess at the cause:** landmark slots take any prop of the city set by tags (`worldSlotNeeds` in `packages/pipeline/src/assets/slots.ts`), and the renderer scales every landmark prop to the same landmark height (guess, `packages/runtime/src/render3d/open/`).
- **Why the build did not catch it:** landmarks are not flagged by the asset table (all "11 alts", unflagged); the visual check was skipped.

### cannery-row-21: The offer card promises "2 Bandagess"
- **GitHub:** [#92](https://github.com/tomavia-game/gen_engine/issues/92) (same family: engine grammar of names; a new instance)
- **Severity / area:** polish / sim (the helper is in `packages/spec/src/words.ts`)
- **Evidence:** the Hot Crates offer card, reward chip "2 Bandagess" (`033`). ![bandagess](img/cannery-row-13-offer-bandagess.webp)
- **Reproduce:** take Hot Crates from Maggie.
- **Expected:** "2 Bandages".
- **First guess at the cause:** `pluralWord` in `packages/spec/src/words.ts` treats a word ending in a consonant + "s" as plural, but "Bandages" ends in "-es" after a consonant ("g-e-s"). It falls through to `word + "s"` (confirmed by reading the rules; "Supplies", "Matches" and the like would fare the same).
- **Why the build did not catch it:** the reward chip is made in the sim (`packages/sim/src/open/missions/offers.ts`) and no text check reads it.

### cannery-row-22: The Revolver Maggie hands over has no rounds, and the tutorial tells the player to fire it
- **GitHub:** [#130](https://github.com/tomavia-game/gen_engine/issues/130)
- **Severity / area:** minor / sim
- **Real player (pass 2, stitched):** Changed: the Drum Machine Gun can be held and fired. The weapon card shows "DRUM MACHINE GUN 13/40 \| 32" in the states the bot played (`079`–`090`), so pass 1's "never on the HUD" was only the current-weapon card. The empty Revolver stands ("REVOLVER 0/10 \| 0" in every fresh-start state: `027`–`046`, `131`–`156`). Also the weapon card says "FIRE BOTTLE No ammo needed" over a count badge of 3 (`061`, cannery-row-33).
- **Evidence:** from 53.2 s (the reward) to the end of the run the weapon card reads **REVOLVER 0/10 | 0** (`026`–`095`). The hint "Press K to fire the Revolver." appears at 46.8 s and again at 53.2 s (`026`). The spec's `player.secondary` is the revolver, so it was already on the wheel; the reward item `revolver_item` added nothing the player could fire. Ike's "Try the new gun on them" (the Drum Machine Gun, picked up at 263.5 s) never shows on the HUD's weapon buttons (K revolver, L fire bottle, F bandages); the script did not open the weapon wheel, so whether it was selectable is to check. The whole Ike's Back Room fight was fought with brass knuckles. ![empty revolver](img/cannery-row-16-empty-revolver.webp)
- **Reproduce:** a fresh start; finish Krall's Beer Truck and look at the weapon card.
- **Expected:** a gun given by the story comes with a magazine; the fire hint waits until it has rounds, or says where to buy them.
- **First guess at the cause:** a weapon item for a weapon already on the wheel is meant to add a magazine (`addToWheel` in `packages/sim/src/open/crime/arsenal.ts`, "A second copy is a magazine of ammo"), but `give_item` of a weapon item seems not to go through it, and the starting secondary begins with an empty magazine (guess; the bot's trace shows "revolver empty" at the start too).
- **Why the build did not catch it:** the bots fight with whatever works (brass knuckles), so an empty gun costs them nothing.

### cannery-row-23: The fog is drawn as brown blurred blobs over the camera, like smudges on a lens
- **GitHub:** [#143](https://github.com/tomavia-game/gen_engine/issues/143)
- **Severity / area:** polish / runtime
- **Evidence:** round, out-of-focus brown and grey discs hang over the whole view from the start and thicken after the fog horn (`005`–`007`, `021`–`028`, `066`–`072`). In `066` they cover the street around the player. ![fog smudges](img/cannery-row-17-fog-smudges.webp)
- **Reproduce:** a fresh start at night.
- **Expected:** fog that lies on the ground and thins with distance; the player and the next marker stay readable.
- **First guess at the cause:** the fog weather draws camera-facing sprites near the overhead camera rather than a ground layer (guess, `packages/runtime/src/render3d/open/`).
- **Why the build did not catch it:** no visual check of weather.

### cannery-row-24: Interiors look like walled yards on a street, and ordinary buildings have no minimap
- **GitHub:** [#144](https://github.com/tomavia-game/gen_engine/issues/144)
- **Severity / area:** polish / runtime (with pipeline for the furniture)
- **Real player (pass 2, stitched):** Confirmed in more rooms: the Doyle Warehouse is a lawn with a bench and pots (`079`, `098`); `int_b16` again has an empty minimap (`057`–`060`). Doyle Flat is a plain room (`094`).
- **Evidence:**
  - Every interior seen (the Blue Anchor Bar `008`, Ike's Pawn `056`, the Velvet Room `040`, the ordinary `int_b16` `060`) is a roofless box of brick walls standing on a cobblestone plane that runs to the screen edges. None was blank or floating.
  - The Velvet Room's floor is a lawn, with parasols and a park bench (`042`).
  - In `int_b16` the minimap is an empty dark circle labelled "FISHTOWN" (`060`–`064`), while named interiors show a room plan and "INSIDE ...".
  - A bystander's speech bubble is half hidden behind the minimap (`071`).
- **Reproduce:** enter the Blue Anchor Bar and any marked door in Fishtown.
- **Expected:** a dark surround (or the street's ground, darkened) outside the room; indoor floors; a minimap plan in every building.
- **First guess at the cause:** the interior renderer keeps the district's ground texture as the backdrop; furniture is picked from the "hangout" set, which holds outdoor café pieces (#27's place pools); generic buildings (`int_b*`) carry no minimap layout (guess).
- **Why the build did not catch it:** no visual check of interiors; the DOM pass does not see canvas-drawn bubbles.

### cannery-row-25: "Flask Hunt" finds stashes, not flasks: the Silver Flask counter stays 0 / 6, the item text says 10, and the hunt leads into Pier Row
- **GitHub:** [#128](https://github.com/tomavia-game/gen_engine/issues/128)
- **Severity / area:** minor / pipeline
- **Evidence:** offer "Find 3 hidden Silver Flasks around Fishtown" (`053`). The stage is `discover secret x3`; the three stashes gave 18 dollars, a bandage and a drum magazine (log ticks 9576, 10851, 12316). The HUD chip "Silver Flask 0 / 6" never moved (`005`–`095`), while the item text says "Find all 10 hidden flasks". Stash 2 of 3 is "in Pier Row" (`066`). The log counts 27 secrets in the world.
- **Reproduce:** take Flask Hunt at Ike's Pawn after Krall's Beer Truck.
- **Expected:** the hunt's finds are the flasks it names, counted on the chip, in Fishtown, with one total everywhere.
- **First guess at the cause:** the side mission was written for the collectible but compiled as a `discover secret` stage, which counts any secret anywhere (`openStageText` "Find 3 hidden stashes" in `packages/pipeline/src/compile/open/missions.ts`). The collectible count comes from the world's placements, not the item text.
- **Why the build did not catch it:** the bot passes on any three secrets; no check compares a collectible's stated total with the world's.

### cannery-row-26: Arrested with no card and two contradicting toasts; the law is lost by standing in the delivery room
- **GitHub:** [#134](https://github.com/tomavia-game/gen_engine/issues/134)
- **Severity / area:** minor / sim (with runtime for the card)
- **Real player (pass 2, stitched):** A knockout also shows no card. At 470.7 s a Krall Bruiser and a bomber took the player down at the Cannery gate, and the only message was the toast "A Krall Bruiser took you down. You woke up at Doyle Warehouse. You lost 140 Dollars." (`123`). The escape stage again passed inside the Velvet Room (`139`–`142`).
- **Evidence:**
  - At 1 star a patrolman 1.3 tiles away hit the player three times for 12 (72 to 36/90). The player was then arrested (log tick 14173) with two toasts in the same tick: "Busted. You paid 14 dollars and kept your gear." and "You went down. You woke up at Doyle Flat. You lost 14 Dollars."
  - The screen shows neither: only a "Saved" chip, and the player 13 tiles away at full health (`073`, `074`). The script's report counts it as a death "without the death screen".
  - In Hot Crates the 2-star "Lose the Harbour Police" passed after 13 s without the player leaving the Velvet Room (`044`–`047`); no officer came in.
- **Reproduce:** pass-1 log ticks 14017–14174; or get one star near a patrolman and let him hit you.
- **Expected:** an arrest card ("Busted: you paid 14 dollars"), one message, and police who wait outside the door at 2 stars.
- **First guess at the cause:** the arrest path (`packages/sim/src/open/crime/`) emits its own toast and then reuses the knockout respawn, which emits the knockout toast. The runtime shows its knockout card only on a death event, not on `busted` (guess). Interiors count as out of sight for the search circle.
- **Why the build did not catch it:** the escape probes count only that stars go out, not how.

### cannery-row-27: The Beer Truck is no faster than running
- **GitHub:** [#131](https://github.com/tomavia-game/gen_engine/issues/131)
- **Severity / area:** minor / sim (vehicle tuning; stream C)
- **Real player (pass 2, stitched):** Hot Crates' 30 s timer was failed once in three tries by the scripted player on foot, on the Velvet Room's threshold (`042`–`045`; ![time out](img/cannery-row-20-crates-time-out.webp)). The drive in the Beer Truck reached 35 km/h in daylight (`023`), then took a wrong turn into Pier Row (`024`).
- **Evidence:** pass 1 drove the truck about 25 tiles in 10.2 s and 27 tiles in 10.4 s (about 2.5 tiles/s, top speed on the HUD 26 km/h), stopping dead once at a turn (`024`, `025`). It then ran the 44 tiles to Bank Row on foot in 16.8 s (2.6 tiles/s) and delivered the crates on foot inside the 30 s timer, not using the truck the stage hands out. The bot also drove the truck slowly (botplay "drove 0.8 s" in Hot Crates).
- **Reproduce:** pass-1 beats 019–026 (positions in `log.jsonl`).
- **Expected:** even a heavy truck is clearly faster than a sprinting man on a straight street; a timed delivery is worth driving.
- **First guess at the cause:** `beer_truck` is `kind: heavy, speed: 2`, and the tier table puts a tier-2 heavy vehicle near the on-foot sprint speed (guess, `packages/spec/src/tuning.ts` vehicle speeds). The scripted driver's steering in town lowers it further, to be compared with the stitched pass.
- **Why the build did not catch it:** the timer check (`OPEN_FAIR.minSecondsPer100`) is measured on the fastest vehicle the stage provides; nothing compares vehicle speed with running speed.

### cannery-row-28: HUD boxes overlap or cut their text
- **GitHub:** [#140](https://github.com/tomavia-game/gen_engine/issues/140)
- **Severity / area:** polish / runtime
- **Real player (pass 2, stitched):** Pass 2's 14 DOM findings are the same kinds as #140 (and #141 for cut lines): the THEN line cut in 6 more trackers; the flask chip under three different toasts; the NEXT panel over the region banner, now by 82 x 31 px; "INSIDE VELVET RO..."; the title synopsis. One new kind: the vehicle card cuts its name, "Beer Tr... YOURS", seen 7 times (`105`–`111`).
- **Evidence:** the DOM pass of pass 1:
  - the title synopsis is cut with an ellipsis (`002`);
  - the NEXT panel overlaps the region banner by 38 x 9 px (`005`);
  - the tracker's "THEN" line is cut, seen 6 times (`008`);
  - "INSIDE VELVET RO..." is cut, 6 times (`040`);
  - the phone-call card covers "OBJECTIVE COMPLETE Hot Crates" (`048`);
  - the "Silver Flask 0 / 6" chip sits under a toast (`068`).
  Also, by eye, a world label "For sale ... Cellar" is cut at the left screen edge (`026`).
- **Reproduce:** pass-1 screenshots at 1280 x 720.
- **Expected:** no overlaps; long lines wrap.
- **First guess at the cause:** fixed-height boxes in the open-world HUD (`packages/runtime/src/ui/open/`) and the call card and centre banner sharing the top centre.
- **Why the build did not catch it:** no HUD layout check in the build.

### cannery-row-29: A companion gives his side mission wherever he follows: "Pier Row Bounty" offered in the Tar Yards, whose card says both "on Pier Row" and "in the Tar Yards"
- **GitHub:** new (the wrong-district line is in the family of [#76](https://github.com/tomavia-game/gen_engine/issues/76))
- **Severity / area:** minor / sim
- **Evidence:**
  - Pass 2, finale state, the Tar Yards at night. Sal Moreno, following as a companion, opens his offer card: "Pier Row Bounty. Sal pays you cash to put down 3 Krall Bruisers on Pier Row. FIRST Defeat 3 Krall Bruisers in the Tar Yards (0 of 3)." (`119`; ![bounty card](img/cannery-row-18-bounty-card-tar-yards.webp)).
  - The stage's own Bruisers were spawned at the Moreno Boathouse in Pier Row, so until they were near, the guide's hunt pointed at the ambient Bruisers guarding the Cannery gate. The player was knocked out there (`122`, `123`). Back in Pier Row the line became "in Pier Row" (`125`), and the companions killed the three (`128`–`130`).
  - In the same way Sal, walking beside the player, gives "Sal's Price", whose first step is to drive to his boathouse to talk to him (`100`–`103`).
- **Reproduce:** game `4i84b8mgvg9kd665`, `states/king_of_the_cannery.json` (Sal following); stand still until his offer card opens.
- **Expected:** a giver who is a companion offers his missions at his place (or the mission is rewritten to start where he stands), and a defeat stage names the place of its own spawns.
- **First guess at the cause:** the offer opens when the giver is beside the player (`packages/sim/src/open/missions/offers.ts`), and a companion is always beside the player. The defeat guide's hunt (`packages/sim/src/guide/plan.ts`) picks the nearest enemy of the ref before the stage's own spawns exist or are near (the same cause as the Ike's Back Room line in cannery-row-12).
- **Why the build did not catch it:** the bots take each mission at its giver's start; the plan never has the giver following the player.

### cannery-row-30: Street events send the player into a district that is still locked: "A trader ... in the Tar Yards selling Revolver" in act 2
- **GitHub:** new (the missing article is the family of [#92](https://github.com/tomavia-game/gen_engine/issues/92))
- **Severity / area:** minor / sim
- **Evidence:** pass 2, The Bookkeeper state (act 2, before the Doyle Warehouse is bought, which is the flag that opens the Tar Yards). Street event: "A trader has stopped to the southwest, in the Tar Yards selling Revolver, which no shop sells. Go and buy one before they move on." (`076`, `077`; log tick 7746 at 66.5,122.5). The same event came again in the finale state (tick 27766). The player starts with a Revolver, and the line lacks "a".
- **Reproduce:** `states/the_bookkeeper.json`, wait about 10 s in Bank Row.
- **Expected:** street events happen only where the player can go now; "selling a Revolver" (or skip goods the player already holds).
- **First guess at the cause:** the trader event (`packages/sim/src/open/life/events/`) picks a spot by distance and road, not by the open districts; its line puts the item name in without an article.
- **Why the build did not catch it:** street events are not part of any bot run.

### cannery-row-31: With a companion, three or four interact prompts stack in the middle of the screen all the time
- **GitHub:** new
- **Severity / area:** polish / runtime
- **Evidence:** "Talk to Sal Moreno / Tell Sal Moreno to wait here / Part ways with Sal Moreno", plus "Talk to Wren Pike" when an NPC is near. They sit centred over the street just below the player in `075`–`077`, `081`, `100`–`104`, `117`–`121`, `128`–`130`, whenever a companion stands next to the player, which is always. A left-hand panel also lists each companion with "Following/Fighting" and buttons "Sal Moreno, wait here" / "All wait here". ![prompts](img/cannery-row-21-companion-prompts-trader.webp)
- **Reproduce:** any state from act 2 on with Sal following.
- **Expected:** one prompt for the main action; the companion orders on a key or in the left panel only, or shown only while the player stands still facing the companion.
- **First guess at the cause:** the HUD's interact prompts list every action of every interactable in reach (`packages/runtime/src/ui/open/`), and a following companion is always in reach.
- **Why the build did not catch it:** no HUD check with companions.

### cannery-row-32: The finale is given by Maggie in Fishtown, 180 m from the Cannery gate where the mission before ends, and the open gate waits with Bruisers beside it
- **GitHub:** new
- **Severity / area:** minor / pipeline
- **Evidence:** "Top of the Smokestack" ends at the Smokestack Ladder beside the Cannery Gate, in the Tar Yards. The finale state starts there with "Talk to Maggie Doyle in Blue Anchor Bar in Fishtown", 180 m (`117`, `118`). The bot made the same round trip in part 1 (Tar Yards, the bar, back to the Cannery: about 80 s of its 175). The gate opens for the key the player holds (`cannery_door` opened, log tick 27833). Ambient Bruisers and bombers stand at it at night: the scripted player was knocked out there in pass 2.
- **Reproduce:** `states/king_of_the_cannery.json`.
- **Expected:** the finale is offered where the player stands when the key is taken (a call from Maggie, or a giver at the gate), or the walk back is part of the story.
- **First guess at the cause:** the model gave every Maggie mission to Maggie at the bar, and compile has no rule about the distance between the last mission's end and the finale's giver (`packages/pipeline/src/compile/open/missions.ts`).
- **Why the build did not catch it:** the bot does the round trip without complaint; a long walk is not a failure.

### cannery-row-33: The weapon card says "No ammo needed" for the Fire Bottle, a counted throwable
- **GitHub:** new
- **Severity / area:** polish / runtime
- **Evidence:** "FIRE BOTTLE No ammo needed" with a count badge "3" on its button (`061`–`070`).
- **Reproduce:** select the Fire Bottle after Ike's Back Room.
- **Expected:** "3 left" or "Throws: 3".
- **First guess at the cause:** the card treats every weapon without an `ammo` item as unlimited (`packages/runtime/src/ui/open/`), but thrown specials are counted by their item.
- **Why the build did not catch it:** no HUD text check for weapons.

## What worked well

- The two generated sprites (Krall Bruiser: a huge dockhand with an iron pipe; Krall Bomber: an aproned thug with a burning bottle) are exactly what the look tags say, and the title card is a strong, period-true picture of the prompt.
- The story chain is coherent at the level of missions: out of prison, a stolen truck, a liquor run, guns, the pier war, the ledger, buying back the warehouse, the depot, the cannery. Every promise of the prompt has a mission.
- "The Bookkeeper", simplified by the build, plays well: a chase, a fight at the wreck, an escape; the build said plainly what it changed.
- The wanted system works: the escape probes lose 3 stars in 38 s and 5 in 90 s, and the fog-horn rule (fog rolls in, one star drops) is a good, period idea that fits the prompt.
- Characters have clear voices (Maggie clipped, Sal smooth and greedy, Ike prices first, Boyle loud), and the conversations tell the player what to do.
- The whole story passes for the bot in one chain with no deaths and no softlock; the world check is clean.
- In the real player (pass 1), the guide carried a scripted newcomer through four missions with no stuck point: the NEXT/HOW/THEN panel, the beacon line on the road, the offer cards (what, where, fails if, reward), the pause sheet and Ike's shop all read clearly. Brick walk-ups, cobbles and gas lamps at night give Fishtown a period street, and there were no console errors or failed requests in 40 minutes.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | open world: one bot; story 10/10, side 3/3 |
| Bot: simulated minutes to finish (mid) | 10.4 (story chain, 623 s) |
| Bot: falls (low / mid / high) | 0 |
| Real player: sim minutes played, share reached without an injected jump | Pass 1 (continuous, fresh start): 5.1 sim min, no jump; 4 of 13 missions done (3 of 10 story); ending not reached. Pass 2 (stitched, does not count): about 10.3 sim min in 13 states, 13 injected jumps, 7 quests done; key moments of Guns on the Pier, the Bookkeeper's wreck, the purchase, Smoke at the Depot, the Smokestack fight and the whole finale not reached. Pass 3: TODO |
| Real player: deaths, arrests | Pass 1: 0 knockouts, 1 arrest (236 s, 36/90). Pass 2: 1 knockout (470.7 s, Krall Bruiser and bomber at the Cannery gate, -140 dollars), 1 Hot Crates time-out in 3 tries |
| Console errors / failed requests / HUD findings | Pass 1: 0 / 0 / 6, plus 3 by eye. Pass 2: 0 / 0 / 14 (one new kind: the vehicle name cut), plus the companion prompts by eye (cannery-row-31) |
| Issues: blocker / major / minor / polish | 0 / 4 / 18 / 11 (18 from the written pass, 10 from real-player pass 1, 5 from pass 2) |
