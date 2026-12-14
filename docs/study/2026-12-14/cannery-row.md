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

**TODO (part 2):** not played yet. `scripts/study/play-live.mjs` is still being built; this section is written when it is ready. What to look at, in order:

1. Title card, briefing and the first conversation with Maggie (does the HUD show "Doyle Flat" anywhere before the bot's second leg?).
2. The cast on screen in the overhead camera: can a person tell a patrolman (kobold) from a Krall gunman (police officer) in a street fight; the Riot Squad robot; the Yard Watchman mask warrior; the two Victor Kralls (chibi mechanic NPC in the Cannery and the molten golem boss).
3. Hot Crates: the crate pickup (rye loaf), the timer, the escape.
4. Ike's Back Room: three stages ticking past at once in the tracker; gunmen spawning at the door.
5. Smoke at the Depot: what the tracker shows when the stealth stage passes itself, and the trip back to Pier Row; whether the Depot Strongbox in the Depot gives the Cannery Key early (cannery-row-13).
6. Pier Row Bounty: bruisers appearing on top of the player; Sal's bark.
7. Maggie's finale offer: the stale ledger line and the cut-off choice label.
8. The finale: the tracker while the boss is fought under "Clear the Krall Gunmen", the phase banners, the posthumous call and the ending card.
9. Whether "tough" feels tough to a person (deaths, time per fight), and the fog horn's toasts.
10. Console errors, HUD overlaps, vehicles in the period look.

## Issues

Severity: **blocker** (cannot finish, or the game is not what was asked for at all), **major** (a person would likely stop, or a main promise is broken), **minor** (noticed, worked around), **polish**.
Area: sim, worldgen, verify, pipeline, runtime, assets, web, server.

### cannery-row-01: Stages finish themselves: talk and reach stages pass the tick they begin, and with them the game's only stealth stage
- **GitHub:** [#39](https://github.com/tomavia-game/gen_engine/issues/39)
- **Severity / area:** major / sim
- **Evidence:** botplay "stages never seen active": Ike's Back Room 1, 2, 4 of 4; Guns on the Pier 1; Doyle Warehouse 1; Smoke at the Depot 2; Sal's Price 2 and 3 of 3; Hot Crates 4; Pier Row Bounty 2. Trace of Ike's Back Room at 79.2 s: offered, started, advanced to stage 2, advanced to stage 3, in the same tick. The lost stage in Smoke at the Depot is "Find Tommy Shea in the Depot without being seen" (`talk tommy_shea`, fail `spotted harbour_police`): Tommy is the mission's giver, so talking to him to take the mission already satisfies it. That was the stealth the sheet's "Sneaking" feature promised, and the rescue the act 3 intro describes ("Krall has Tommy at the Tar Yards Depot; get him out").
- **Reproduce:** game `4i84b8mgvg9kd665`, seed 735423814, `states/ikes_back_room.json` or `states/smoke_at_the_depot.json`; take the mission from its giver and watch the tracker.
- **Expected:** a talk stage counts a conversation held while the stage is active; a reach stage counts arriving while it is active (or the build removes a stage that is already true when its mission starts and says so).
- **First guess at the cause:** `packages/sim/src/logic/quests.ts`, `OBJECTIVE_IMPLS.talk` reads `g.d.talked` (everyone ever talked to) and `reach` reads `g.d.landmarksSeen` (every place ever seen); `packages/sim/src/open/core/district.ts` `registerDistrictLogic` wraps reach the same way. `beginStage` sets progress from them, so the stage completes at once (confirmed in code).
- **Why the build did not catch it:** the bots count a stage that passes on its first tick as passed; no verify code flags "a mission stage is already satisfied when it begins" (the plan in `packages/verify/src/open/plan.ts` could compute it: it knows who the giver is and what was seen before). botplay's note is the only signal.

### cannery-row-02: The finale's "Clear the Krall Gunmen" needs the boss dead; "Reach the Gutting Floor" and "Defeat Victor Krall" then pass in the same tick, and Krall's pre-fight taunt plays after he dies
- **GitHub:** [#73](https://github.com/tomavia-game/gen_engine/issues/73)
- **Severity / area:** minor / pipeline (with sim)
- **Evidence:** spec `king_of_the_cannery` stages: `clear krall_cannery`, `reach gutting_floor` (begin: call from Victor Krall "Five years I kept you in a cage. Now you come to me. Good."), `defeat victor_krall`. Trace: 528.6 s stage 2 "Defeat every enemy in Krall Cannery (8 left)" (11 left a moment later as the stage's three bombers and the floors count in), 562.4 s guide "Defeat the Victor Krall in Krall Cannery" while the tracker still reads stage 2; 623.1 s boss death, then in one tick "Reach Gutting Floor ..." advanced, "Defeat the Victor Krall." advanced, mission done, the call from Victor Krall, the "Doyle's Docks" banner. While the boss summons gunmen the guide flips between "Defeat every enemy in Krall Cannery (2 left)" and "Defeat the Victor Krall". The gutting floor is in the west of the Cannery (the bombers spawn there at about 13,33); the boss stands at 46,25, so "Defeat Victor Krall on the Gutting Floor" also names the wrong room.
- **Reproduce:** `states/king_of_the_cannery-2.json` (stage 2 active, inside the Cannery); fight on.
- **Expected:** stage 2 asks for the gunmen only and passes when they are down, the player then walks to the gutting floor, hears Krall's line, and fights him under "Defeat Victor Krall".
- **First guess at the cause:** `clear` counts boss spawns (`regionCleared` in `packages/sim/src/logic/quests.ts` and `districtCleared` in `packages/sim/src/open/core/district.ts` count every enemy and boss spawn; the guide in `packages/sim/src/guide/plan.ts` says so: "A region is clear only once its boss is down too"). The model wrote clear, reach, defeat-boss in that order and nothing in compile (`packages/pipeline/src/compile/open/missions.ts`) rewrites a `clear` of the boss's own region that precedes a `defeat` of that boss. A stage that passes the tick it begins still runs its `begin` actions, so the call plays.
- **Why the build did not catch it:** the bot passes; no check for "a clear stage of the boss's region before the defeat stage of that boss", and none for a `begin` call on a stage that cannot be seen.

### cannery-row-03: "Burn the Krall Stash at the Tar Yards Depot" sends the player to the Doyle Warehouse in Pier Row, the player's own property; the Depot's stash barrels are never asked for
- **GitHub:** [#46](https://github.com/tomavia-game/gen_engine/issues/46)
- **Severity / area:** major / pipeline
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
- **Evidence:** vehicles `rattler_coupe` = Compact Hatchback (hue turned), `beer_truck` = Box Truck, `police_sedan` = Police Cruiser (light bar), `harbour_launch` = pirate Sloop with sails, `delivery_motorcycle` = Street Motorbike; only `black_roadster` = Roadster reads as a period car. `prop:downtown:light` = Lit Vending Machine, `prop:meadow:tall` = Blossom Tree, the hero is `chr_m_driver` "Getaway Driver" (modern). The title card (`titlecard.jpg`) is a convincing 1930s foggy harbour: fog-horn tower, period car, police in peaked caps. Names, guns (revolver, drum machine gun, fire bottles) and text are period.
- **Reproduce:** `assets.json` vehicle and prop slots.
- **Expected:** period vehicles and street furniture, or at least no anachronisms where an alternative exists.
- **First guess at the cause:** the library has no 1930s set; the city art set is chosen by biome (`themeArtBiome`), with no era axis.
- **Why the build did not catch it:** nothing in the pipeline reads "1930s" as a constraint on art.

### cannery-row-09: A game asked to be tough plays gentle: the boss's damage is cut to x0.32 and ordinary fights end in seconds
- **GitHub:** [#51](https://github.com/tomavia-game/gen_engine/issues/51)
- **Severity / area:** major / verify
- **Evidence:** bundle balance `victor_krall.damage: 0.32, victor_krall.hp: 1.34`; with `DIFFICULTY_SETTING.tough.enemyDamage` 1.3 the boss hits at 0.42 of a standard-difficulty boss. Boss toughness tier 2 of 5. Traces: 3 Krall Bruisers (toughness 4) down in 4 s with brass knuckles; 3 Krall Gunmen in under 3 s; the whole Ike's Back Room fight 2.8 s. The bot lost no life in any mission.
- **Reproduce:** `states/a2_pier_row_bounty.json`, `states/ikes_back_room.json`, `states/king_of_the_cannery-2.json` with the bundle balance.
- **Expected:** "Brutal and unforgiving: enemies hit harder" (the sheet's own words) holds after balancing; auto-balance aims at a harder window for a tough game, not the standard one.
- **First guess at the cause:** `packages/verify/src/dynamic/balance.ts` `TARGETS` (`bossHpLost: [30, 70]`, `bossSeconds: [40, 120]`) is one window for every difficulty; `steerBoss` (used by `balanceOpenBosses` in `dynamic/open/balance.ts`) pulls the boss back into it, undoing `meta.difficulty`. Enemy toughness tiers come from the model and are not raised for "tough" (guess).
- **Why the build did not catch it:** the balancer is the build; no check compares the shipped balance with the chosen difficulty.

### cannery-row-10: Mission enemies appear on top of the player, and Sal's bark congratulates the player as the Bruisers arrive
- **GitHub:** [#75](https://github.com/tomavia-game/gen_engine/issues/75)
- **Severity / area:** minor / sim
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
- **Evidence:** `open.life.companions`: Tommy Shea (fighter) and Sal Moreno (gunner) both join "after hot_crates" (act 1), but Tommy is Krall's prisoner at the Depot until act 3 (act 3 intro) and Sal is met in act 2. The Moreno Crew faction's members are `krall_gunman` and `krall_bruiser`. The `cannery_key_chest` ("Depot Strongbox", item `cannery_key`) stands in the Tar Yards Depot interior, reachable during "Smoke at the Depot", two missions before "Top of the Smokestack" hands out the key; the Cannery's gate takes that key (not played: to confirm in part 2).
- **Reproduce:** spec `open.life`, `factions`, `objects`; world `int_tar_yards_depot`.
- **Expected:** a companion joins when the story frees or meets them; the key's only source is the mission that gives it.
- **First guess at the cause:** the fill stages write companions, factions and objects in parallel with the story; compile has no cross-check against acts and mission order.
- **Why the build did not catch it:** the mission plan proves a winning path exists, not that a key cannot be had early; no check of companion timing against the story.

### cannery-row-14: Bank Row Sprint is six checkpoints on one straight street, 6 seconds for 120 dollars, repeatable
- **GitHub:** [#110](https://github.com/tomavia-game/gen_engine/issues/110)
- **Severity / area:** polish / pipeline
- **Evidence:** trace: checkpoints at x 102.8, 114.5, 126.3, 138.1 on y 96, then 139.6,85.8 and the Velvet Room; done in 5.8 s; "Pays cash every win".
- **Reproduce:** `states/a3_bank_row_sprint.json`.
- **Expected:** a route with turns worth the reward, or a rival car as the description says.
- **First guess at the cause:** race checkpoints are laid evenly between the start and finish places, which are 50 tiles apart in a compact world (guess, `packages/sim/src/open/missions/` race layout).
- **Why the build did not catch it:** the bot finishing fast is a pass.

### cannery-row-15: 18+ confirmed and "strong language" asked, but the game has no strong language
- **GitHub:** [#95](https://github.com/tomavia-game/gen_engine/issues/95)
- **Severity / area:** minor / pipeline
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

## What worked well

- The two generated sprites (Krall Bruiser: a huge dockhand with an iron pipe; Krall Bomber: an aproned thug with a burning bottle) are exactly what the look tags say, and the title card is a strong, period-true picture of the prompt.
- The story chain is coherent at the level of missions: out of prison, a stolen truck, a liquor run, guns, the pier war, the ledger, buying back the warehouse, the depot, the cannery. Every promise of the prompt has a mission.
- "The Bookkeeper", simplified by the build, plays well: a chase, a fight at the wreck, an escape; the build said plainly what it changed.
- The wanted system works: the escape probes lose 3 stars in 38 s and 5 in 90 s, and the fog-horn rule (fog rolls in, one star drops) is a good, period idea that fits the prompt.
- Characters have clear voices (Maggie clipped, Sal smooth and greedy, Ike prices first, Boyle loud), and the conversations tell the player what to do.
- The whole story passes for the bot in one chain with no deaths and no softlock; the world check is clean.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | open world: one bot; story 10/10, side 3/3 |
| Bot: simulated minutes to finish (mid) | 10.4 (story chain, 623 s) |
| Bot: falls (low / mid / high) | 0 |
| Real player: sim minutes played, share reached without an injected jump | TODO (part 2) |
| Console errors / failed requests / HUD findings | TODO (part 2) |
| Issues: blocker / major / minor / polish | 0 / 4 / 9 / 5 (part 1) |
