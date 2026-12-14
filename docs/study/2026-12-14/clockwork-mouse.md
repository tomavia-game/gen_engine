# Tick Tock Climb (`clockwork-mouse`, round A)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/55vhr4mabxmnegie` (unpublished: opens in the creator's browser only) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/55vhr4mabxmnegie/draft/061ad05296/bundle.json` |
| Job / game / seed | `dwx7p8qmrs8j6449` / `55vhr4mabxmnegie` / `1257617179` |
| Kind | side view, 2D render, genre `precision_platformer`, one region (`side_arena`), no open world |
| Made | 2026-12-14, 07:01:04 to 07:04:04 UTC, 175 s from start to done, $0.86 (243,222 in, 17,597 out, 2 images: title card and the boss sprite) |
| Models | default |

## The request

**Prompt.** A precision platformer seen from the side. I am a clockwork mouse climbing up the inside of a giant grandfather clock: wall jumps, a mid-air dash, swinging pendulums, spinning gears and falling weights. Short hard rooms with quick restarts, a few beetles to stomp, and a mechanical owl boss at the top by the clock face.

**Sheet.** Intake summary: "A clockwork mouse climbs the inside of a giant clock using wall jumps and a dash, dodging swinging pendulums, gears and falling weights, then defeats a mechanical owl at the clock face." A good reading of the prompt.

| Question | Intake preselected | Sent |
|---|---|---|
| genre ("What kind of game should it be?") | precision_platformer ("Tricky jumping challenge") | precision_platformer |
| structure ("How should the world be laid out?") | stages ("A journey of stages: one place after another") | stages |
| camera (marked "Only used if you pick an open world") | chase | chase (default, unused) |
| size (marked the same) | M | M (default, unused) |
| combat ("Should the mouse only stomp beetles, or also throw something at the owl?") | mixed ("Stomp plus thrown cogs") | mixed |
| progression | abilities ("New moves") | abilities |
| length | standard ("An evening snack: about ten to fifteen minutes") | **quick** ("About five to eight minutes") |
| difficulty | tough ("Bring it on: hard fights and tricky jumps for practised hands") | tough |
| narrative | light | light |
| tone ("Should the clock feel mysterious or tense?") | mysterious ("Dim brass rooms with hidden corners and soft ticking") | mysterious |
| features (marked "Only used if you pick an open world") | interiors, secrets, bystanders, companions, animals | the same (default, unused) |
| notes | (empty) | (empty) |

Not offered: the config's `view: side`. That is by design: the genre's recipe fixes the view (`designSheet` in `packages/design/src/onboarding.ts` skips the view question when `recipe.view !== "any"`), so the lead about a missing view question is dismissed. The open-world questions that were offered instead are clockwork-mouse-11.

18+: no themes found, not asked. Notes: none.

**Plan review.** Not used.

## How generation went

| Time (UTC) | Stage | Seconds | Notes shown to the creator |
|---|---|---|---|
| 07:01:04 | Reading your idea (intake) | 3.9 | the sheet |
| 07:01:14 | Designing the game (brief) | 32.0 | Designing the game ($0.26 after) |
| 07:01:46 | Planning the world (skeleton) | 14.6 | Building the world ($0.57 after) |
| 07:01:57 | Writing, casting and painting (fill) | 9.7 | Writing dialogue, encounters and text; Checking the game's text. Shown as running until 07:04:04, as in cannery-row-17 |
| 07:01:57 | Choosing the art (assets) | 126.4 | Finding art (in parallel, also shown running to the end) |
| 07:02:13 | Playtesting (verify) | (no time recorded) | Playing the game |
| 07:02:18 | Fixing what the playtest found (repair) | 105.2 | 07:02:18 "Adjusting the game (seed+1, counts, bosses)"; 07:02:39 "Adjusting the game (bosses)"; 07:02:55 "Reworking what the playtest found" (the one model call in repair, $0.71 to $0.86); 07:03:21 "Leaving out optional extras"; 07:03:27 "Opening locked ways"; 07:03:32 "Softening the fights"; 07:03:37 "Clearing the stuck spots"; 07:03:43 "Making a sure path"; 07:04:04 "Playtested" |
| 07:04:04 | Packaging (publish) | 0.005 | Ready |

The repair notes are the steps of the regional ladder in `packages/pipeline/src/stages/repair.ts` (`verifyAndRepair`), read against the code: rung 1 (code fixes) ran twice, first `seed+1`, `counts` and `bosses` (so the first full playtest had a navigation fault, a count fault and a boss fault), then `bosses` alone (so after the new world seed only the boss fault was left; a remaining navigation fault would have produced `seed+2` or `simplify:`). Rung 2 (one model repair) did not pass. Rung 3, the simplification ladder, then ran to its very last step: `trim`, `open`, `softer`, `bare` and finally `spineFix(true)`, "Making a sure path", which keeps only the final boss's region. The poll that recorded the timeline ran every 5.3 s and every poll saw a new step, so "Simplifying the levels" (`layoutFix`) and "Keeping the main path only" (`spineFix(false)`) may have run unseen.

During the build the loading screen showed the game as written (`Job.reveal`): places "Pendulum Hall, Gear Works, Weight Shaft, Clock Face"; cast "Whisk, Old Tock, Nib, Lumen"; notes "Every pendulum, gear and weight moves to one shared tick", "Stomp a Tick Beetle to bounce to a higher ledge", "Break the Chime Bells with cogs to crack the Owl's shield".

`Job.changes`, verbatim:

> Cut to make the game playable: The climb has 4 stages, ending at the Clock Face.
> Cut to make the game playable: Weight Shaft is a vertical climb past crushing weights.
> Places were cut to make the game playable: Pendulum Hall, Gear Works and Weight Shaft.
> A quest was cut to make the game playable: "Find 4 Gear Teeth".

The creator was told that three of four places went. They were not told that the three other characters, both beetles, every platforming, hazard and moving-platform section, the double jump and three tiers of the boss went too (clockwork-mouse-07). `creatorChanges` (`stages/changes.ts`) reports a checklist line only if the written game met it, so the written game did have four regions and a `side_vertical` Weight Shaft.

What of the prompt did not arrive: the climb, every room, the pendulums, gears and falling weights, the beetles, the need for wall jumps and the dash, "tough", and the inside of a clock (the arena is a stone castle hall). What did arrive: a clockwork-mouse hero, a cog-throwing weapon, a three-phase mechanical owl boss with a very good sprite, and a title card that is exactly the prompt.

## What was asked against what was made

| Asked | Made | Verdict |
|---|---|---|
| Precision platformer, side view | Side view; one 130 x 32 arena (`side_arena`) whose floor is flat apart from low bumps and a few one-way ledges; no gap, pit, spike or moving part | lacks it (clockwork-mouse-01) |
| Climbing up the inside of a grandfather clock | No climb: walk right to the boss. Ground, platforms and props are the `castle` set; on screen a stone castle hall with a turreted tower, a gatehouse with a portcullis, suits of armour, lion banners, chandeliers, a cannon and cannonballs (live `004`, `017`) | lacks it (clockwork-mouse-01, -09) |
| Short hard rooms with quick restarts | One room; `lose.death: respawn` at two checkpoints | lacks the rooms |
| Wall jumps | `player.abilities: [wall_jump, stomp]`; nothing in the arena needs a wall jump | weaker: the ability without a use |
| A mid-air dash | `spring_boots` ("Grants a mid-air dash") in a chest at x 39.5, 70 tiles before the boss; nothing needs it | weaker |
| Swinging pendulums, spinning gears, falling weights | None. The vocabulary has close matches (`crusher` "slams on a rhythm", `saw` "moving blade on a track", `moving_platforms`); the shipped region has no `hazards` or `moving_platforms` beat, and the world has no hazard tile | lacks it |
| A few beetles to stomp | Tick Beetle and Spring Beetle are written but placed nowhere (`enemy.unused`); the arena's enemies are owlets and a cuckoo turret | lacks it (clockwork-mouse-06) |
| A mechanical owl boss at the top by the clock face | Brass Owl, "Keeper of the Twelfth Hour", three phases, in "Clock Face"; drawn as a fine brass owl | has it, softened to the floor (clockwork-mouse-04) |
| Thrown cogs (sheet: mixed) | Cog Toss, a boomerang, from the start; drawn as a flintlock and a shuriken | has it (art: clockwork-mouse-10) |
| New moves (sheet: abilities) | One ability item obtainable (the dash); Brass Wings (double jump) unobtainable | weaker |
| Stages, one place after another (sheet) | One place | lacks it |
| Quick, about five to eight minutes (sheet) | `meta.minutes: 8`; the bots finish in 0:49 to 3:19 | shorter (clockwork-mouse-12) |
| Tough (sheet: "hard fights and tricky jumps") | `meta.difficulty: tough`, but boss toughness 1 of 5, every attack power 1 and speed 1, balance hp x0.38 and damage x0.13; no jumps | lacks it (clockwork-mouse-04) |
| Mysterious tone | Eerie lighting, `frost_moon` palette, spooky UI theme, mechanical and mysterious music; tone line cut mid-phrase ("... sudden mechanical") | has it in the settings |

## Playthrough

### In Node with the bots

Source: `study-runs/a/clockwork-mouse/botplay.md` (`scripts/study/botplay.ts`: low, mid and high skill on the play-page seed 1257617179 and on seeds 1 and 2, bundle balance `brass_owl.hp 0.38, brass_owl.damage 0.13`). 8 of 9 runs won; mid skill on seed 1 lost.

| Seed | Skill | Outcome | Sim time | Deaths | Boss fight | Notes |
|---|---|---|---|---|---|---|
| 1257617179 (play) | low | won | 1:45 | 0 | 88.7 s, 113% of max health lost, 1 attempt | |
| 1257617179 | mid | won | 2:03 | 0 | 107.1 s, 144% lost | |
| 1257617179 | high | won | 1:35 | 0 | 79.1 s, 96% lost | |
| 1 | low | won | 1:58 | 2 | 70.8 s | both deaths at x 40.4 before the fight, last hit by the cuckoo turret |
| 1 | mid | **lost** | 3:19 | 2 | lost, 3 attempts | both deaths in the boss room, last hit by an owlet; "gave up on boss brass_owl after 2 failed attempts" |
| 1 | high | won | 0:49 | 1 | **15.4 s, 9% lost** | 2 kills in the whole game |
| 2 | low | won | 2:34 | 1 | 61.4 s, 2 attempts | death in the boss room to an owlet |
| 2 | mid | won | 1:27 | 0 | 64.7 s | |
| 2 | high | won | 2:51 | 0 | 144.2 s, 193% lost | 39 kills: owlets keep coming |

Health is 54 (`PLAYER_HP[0]` 60 x `DIFFICULTY_SETTING.tough.playerHp` 0.9). A fight that "costs 144% of max health" is won only because owlets drop oil (healing) and the player respawns at full. Every death in every run names an owlet or the turret as the last thing that hit, never the owl itself: the boss is no longer the danger in its own fight (clockwork-mouse-04).

`verify` re-run now on the shipped spec (inspect.md): 2 errors (`checklist.fail` x2, clockwork-mouse-05), 6 warnings, 1 of 2 playtests won (the unbalanced mid playthrough on the play seed lost, 2 deaths; the confirmation run with balance won), `balance.boss_window`: "won in 92s at 141% of the player's health; the target is 40-120s and 30-70%".

**What the bot could not do in the cut regions.** Nothing of the game as written survives: the bundle holds only the final spec, the job record holds `reveal` and `changes`, and the server drops the pipeline's report and debug output (clockwork-mouse-03). To see what the bot may have met I rebuilt a plausible four-region version from the shipped spec: Pendulum Hall and Gear Works as `side_linear`, Weight Shaft as `side_vertical`, all `factory`, with the genre recipe's beats (`packages/design/src/genres.ts`, `precision_platformer`), both beetles placed, the boss at toughness 3, no balance. This is a reconstruction, not the authored game. With `packages/verify/scripts/playtest.ts`:

- Play seed, every skill: softlock in Weight Shaft at its very first floor, 0 jumps tried: "no jump route from the ledge at x 2-32, y 64 to 0.5,12.0 within the jump envelope (max climb 3.6, max gap 6.4)". `checkWorld` passes the same world. Narrowed: a `vertical` beat directly after the opening landing, which the generator turns into a wall-jump shaft 40% of the time (`packages/worldgen/src/side/vertical.ts`, `case "vertical": b.kind = rng.chance(0.4) ? "shaft" : "climb"`, 14 to 17 tall), gives a world the bot cannot route; the same region with `hazards` first, or with a `teach wall_jump` shaft, plays through (clockwork-mouse-14).
- Seeds 1, 2 and 4, mid: through all three climbing regions in about two minutes, then lost the boss twice (2 deaths each, from 117 to 132 damage taken in the Clock Face). Seed 3: stuck in Pendulum Hall ("no progress for 90s").

That matches the timeline: a navigation fault on the first seed, then only a boss fault, which no ladder step that cuts places can fix (clockwork-mouse-02).

### In the real player

Two runs of `scripts/study/play-live.mjs` on the live play page (headless Chromium, software WebGL, 1280 x 720, the 2D renderer; about 3 frames a second, so every time below is sim time). Folders `study-runs/a/clockwork-mouse/live/` and `live-states/`.

**The full playthrough was continuous and reached the ending by play alone**: `live/`, guide mode from a fresh page, keyboard only, no injected jump, no death, won at 37.3 s of sim time (2.8 wall minutes). 0 console or page errors, 0 failed requests, 0 HUD findings from the DOM check (the overlap in clockwork-mouse-15 is between the HUD and the canvas, which the DOM check cannot see).

| Shot | Sim s | What the screen showed | Guide / text |
|---|---|---|---|
| `001-page` | 0 | Black "LOADING" under the site bar (Publish, Share). | |
| `002-title` | 0.9 | The title card full screen, "TICK TOCK CLIMB", the tagline "Wall jump and dash up a giant clock, then defeat the Brass Owl.", a "YOUR GOAL" box, the synopsis, "Press Enter to begin". It looks like the prompt. | goal "Defeat the Brass Owl in Clock Face." |
| `003-briefing` | 1.8 | ![briefing](img/clockwork-mouse-04-briefing.webp) The first view of play: a stone castle hall, a turreted tower with a red roof standing indoors, a column, a crystal checkpoint shrine, a suit of armour, banners, a chandelier. The mouse is small at the far left. The briefing card reads "YOUR GOAL Defeat the Brass Owl in Clock Face." over "FIRST Defeat the Brass Owl in Clock Face."; the tracker top right says it a third time. The control hint names only run and jump. | "Use WASD to run and Space to jump. Hold Space to jump higher." |
| `004-first_play` | 2.9 | The region banner "CLOCK FACE: THE BRASS OWL GUARDS THE CLOCK." above "CLOCK FACE"; the waypoint chip "the Brass Owl 110 m". | |
| `005-quest_started` | 4.0 | The same hall; nothing but the waypoint says where to go. | |
| (log only) | 6.4, 8.6, 9.5 | Hints: "Jump into a wall to slide down it, then press Space to kick off it." (there is no wall to use it on); "Press J to throw the Cog Toss. It comes back to you."; "Press E to open the chest." The script did not open the Spring Boots chest; the end card says 0 items, so the game was won without the dash. | |
| `006-boss_brass_owl` | 14.8 | The boss room after the door closes: banner "BRASS OWL, Keeper of the Twelfth Hour" and its line; the hint "Land on an enemy's head to hurt it and bounce off."; the boss bar along the bottom edge, with the mouse behind "BRASS OWL" (clockwork-mouse-15). | "I am the Brass Owl ... Stay off my ground when I charge in a line. Jump over me!" |
| `007-boss_phase` | 20.9 | ![bossbar](img/clockwork-mouse-03-bossbar-over-player.webp) Phase 2. The owl sprite is excellent and huge; the mouse stands under its feet, hidden by the caption "Then my shield falls and you can hit me!" and the boss bar. No shield is visible and none was needed: phase 2 lasted 4.4 s. | |
| `008-what_now` | 21.5 | The help card (H): "YOUR GOAL Defeat the Brass Owl in Clock Face." and "NEXT Defeat the Brass Owl in Clock Face."; controls Move, Jump, Cog Toss (J, left mouse), Interact, Pause. Nothing on how to hurt or shield-break the owl. | |
| `009-boss_phase` | 25.3 | Phase 3, "The clock ticks faster now. Keep moving and jump the pins!"; a faded waypoint label behind the owl, a red "3" damage number; the mouse again under the bar. | |
| `010-periodic` | 34.2 | One heart left of three, the boss bar almost empty; the mouse visible only because it jumped onto the bar's text. | |
| `011`, `012`, `013` | 36.7 to 37.3 | The victory card (the three beat shots caught the same card): "You defeated the Brass Owl. You won!", time 0:33, 1 defeated, 0 falls, 240 damage dealt, 35 taken (of 54), 0 items. | |
| | | The boss fight took 22 s (14.8 to 36.7). | |

**The stitched run** (`live-states/`, tour mode, from botplay's two saved states; 78 s of sim time, 2 state loads, no ending, by design of the per-state time limit) added what the continuous run did not meet:

- `010-periodic` (30.9 s): ![owlets](img/clockwork-mouse-06-owlets-tells.webp) the owlets: three purple stone gargoyles around the owl, the screen tinted red from a hit, a charge telegraph (a cyan box with arrows) standing over the boss bar.
- `011-death` (44.5 s): "YOU FELL. The Brass Owl knocked you off the Clock Face. TRY AGAIN. Falls: 1". The log: killed in the boss room with an owlet 0.49 tiles away, not by the owl (the same as every bot death, clockwork-mouse-02 and -04).
- `012-pause_menu` (60.3 s): the pause card repeats "YOUR GOAL" and an identical "NEXT"; the hint "This door opens once the Brass Owl is defeated." from the exit door.
- `014`/`015` (boss state loaded): the mouse in the boss room doorway at the bottom left corner, partly behind the boss bar; `015` a charge telegraph box across the room with the mouse inside it under the bar.
- `016-stuck_1` (57.8 s): the second fall, the owl at the room's left edge; the script stood 3.4 tiles from it for 25 s while the charge telegraphs swept the floor.
- `017-respawn` (60.6 s): ![castle](img/clockwork-mouse-05-castle-hall.webp) respawn at the checkpoint at x 69.5, outside the boss room: a castle gatehouse with a portcullis and two suits of armour, a cannon, a pile of cannonballs, the "Chime Bell" (a stone obelisk with a blue crystal) and the checkpoint shrine. The clearest picture of what the game looks like instead of a clock.
- `018`/`019` (70 to 78 s): the fight again from its start; phase 2 at 70.1 s, owlets circling (`019`), the mouse again behind the bar.

What a person would meet: an 80-tile walk to the right through a castle hall with nothing to jump over, then one fight in which the player character is hidden behind the HUD for most of the time, which a clumsy script wins in 22 seconds.

## Issues

Severity: **blocker** (cannot finish, or the game is not what was asked for at all), **major** (a person would likely stop, or a main promise is broken), **minor** (noticed, worked around), **polish**.
Area: sim, worldgen, verify, pipeline, runtime, assets, web, server.

### clockwork-mouse-01: A precision platformer about a climb ships as one flat boss arena: no climb, no rooms, no jumps, no pendulums, gears or weights
- **GitHub:** [#38](https://github.com/tomavia-game/gen_engine/issues/38)
- **Severity / area:** blocker / pipeline
- **Evidence:** `spec.regions` is one region, `clock_face`, `side_arena`, beats `intro > treasure(spring_boots) > landmark > rest > boss`. The built world (`buildWorld(spec, 1257617179)`) is 130 x 32 with a flat floor at y 24, low bumps, two short runs of one-way ledges in the boss room, no hazard tile, no moving object: spawns are a checkpoint, the Spring Boots chest, one owlet, the Chime Bell pylon, a second checkpoint, two doors and the boss. The bots walk right and fight; high skill on seed 1 finishes the game in 49 s with 2 kills. The written game (from `Job.reveal` and `Job.changes`) had Pendulum Hall, Gear Works, Weight Shaft ("a vertical climb past crushing weights") and the Clock Face. The tagline still promises "Wall jump and dash up a giant clock". The genre recipe the brief followed asks for 3 to 5 regions with `platforming`, `hazards`, `moving_platforms` and `vertical` beats and says "hazards and movement are the challenge".
- **Real player:** confirmed. The continuous run (`live/`) went from the title to the victory card in 37.3 s of sim time by walking right and throwing cogs: no jump was needed, the Spring Boots chest was never opened (0 items) and the dash never used; the "wall jump" hint (6.4 s) appeared with no wall to use it on.
- **Reproduce:** game `55vhr4mabxmnegie`, seed 1257617179; load the bundle and build the world, or play the page.
- **Expected:** the climb the prompt asked for, with its rooms and hazards; if the build truly cannot make that playable, fail the job (as the ladder does for open worlds that lose their story) or say plainly before play that the game became a single boss fight.
- **First guess at the cause:** the regional ladder's last step `spineFix(true)` in `packages/pipeline/src/stages/fixes.ts` ("Making a sure path": "only the final region remains") keeps the boss's region and filters every region's beats to `ESSENTIAL` (`intro, npc, shop, landmark, treasure, boss, exit, rest, waves`), and `bareRegionsFix` before it does the same. Those sets are genre-blind: for a precision platformer they remove exactly the beats that make the genre (`platforming`, `hazards`, `moving_platforms`, `vertical`, `gauntlet`). Why the ladder got that far is clockwork-mouse-02 (confirmed in code; which step first removed which beat is not recorded, clockwork-mouse-03).
- **Why the build did not catch it:** the ladder accepts any step the mid bot wins (`verdict` in `fixes.ts`); the checklist lines it breaks are not blocking (clockwork-mouse-05); no check asks whether what ships is still the genre and structure the sheet chose (a `stages` structure with one region, a platformer with no platforming beat).

### clockwork-mouse-02: The repair ladder answered a boss fight it could not win by cutting the places; the fight's real danger (summoned owlets) was never touched
- **GitHub:** [#53](https://github.com/tomavia-game/gen_engine/issues/53)
- **Severity / area:** major / pipeline (with verify)
- **Evidence:** timeline: rung 1 "Adjusting the game (seed+1, counts, bosses)" then "Adjusting the game (bosses)" (no second seed: the navigation fault was gone and only a boss-class fault was left, `classify` in `fixes.ts`: `playtest.lost`, `balance.failed`, `inject.boss_phase`, `boss.too_tough`); the model round did not pass; then every simplification step to "Making a sure path". In the shipped game every bot death is last hit by an owlet (the boss's `summon` and `shield_phase` minion in phase 2, and the region's enemy mix, weight 3) or the cuckoo turret, never by the owl. In the reconstruction (see Playthrough) the bots climbed all three cut regions on seeds 1, 2 and 4 and lost only at the boss. The shipped boss was softened at least four times on the way (`bossFix` twice in rung 1, once in `softerFix`, once more inside `spineFix`): toughness 1, all 11 attacks at power 1 and speed 1, the floor of every scale.
- **Real player:** the stitched run's first fall (`live-states/011-death.png`, 44.5 s) was in the boss room with an owlet 0.49 tiles away; `010-periodic` shows three owlets around the owl.
- **Reproduce:** `study-runs/a/clockwork-mouse/botplay.md`, seed 1 mid (deaths at 2:19 and 3:18 by owlets); `states/boss-brass_owl.json` on the play seed.
- **Expected:** a boss-class failure leads to boss-class fixes, including the minions (fewer, slower, no summon in phase 2, the region's flyers kept out of the boss room), and the ladder does not cut places that were proven playable.
- **First guess at the cause:** in `verifyAndRepair` (`stages/repair.ts`) rung 3 is one fixed list of steps whatever the failing class; only `softerFix` targets fights, and it calls `bossFix`, which lowers toughness and attack tiers but never `summon` counts, minion choice or the region's enemy weights; `stuck` (the regions to bare) falls back to every region when no issue names one. `spineFix` is applied for any remaining failure.
- **Why the build did not catch it:** the ladder records which steps it took (`ladder.steps`), not whether a step addressed the class of fault that was failing; verify's `playtest.lost` names the region and the boss but not what dealt the damage.

### clockwork-mouse-03: Nothing of the game as written or of the ladder's runs is stored, so why the places were cut cannot be found out
- **GitHub:** [#47](https://github.com/tomavia-game/gen_engine/issues/47)
- **Severity / area:** minor / server (with pipeline)
- **Evidence:** the bundle has `spec`, `assets`, `balance`; the job record has `stages`, `reveal`, `cost`, `changes`. `runPipeline` returns `report` (with every ladder step as `repair.code` issues and every `pipeline.note`) and a `debug` with `sections`, `notes` and `repair.ladder` (including `ladder.runs`: one line per full verify with its first three blocking codes and messages); `packages/server/src/jobs/run.ts` uses only `out.bundle`, `out.cost`, `out.changes` and logs `report ok=`. A failed job keeps its sections in `PipelineError.detail` for `scripts/replay.ts`; a successful one that was cut to one region keeps nothing.
- **Reproduce:** fetch `job.json` and `bundle.json` for job `dwx7p8qmrs8j6449`.
- **Expected:** for every job whose ladder went past rung 1: the authored sections (or the authored spec), `ladder.runs`, `ladder.fixes`, `ladder.codes` and the final report's issues, stored next to the bundle (for example `games/<id>/draft/<v>/build.json`, not served to players), so `replay.ts` can rebuild the game as written and a study can name the failing code.
- **First guess at the cause:** the server was written to keep the player-facing result only; nothing asks for the debug output (confirmed in code).
- **Why the build did not catch it:** not a check; an observability gap.

### clockwork-mouse-04: A game asked to be tough ships with the weakest boss the scales allow, and auto-balance still finds the fight out of its window
- **GitHub:** [#51](https://github.com/tomavia-game/gen_engine/issues/51), [#52](https://github.com/tomavia-game/gen_engine/issues/52)
- **Severity / area:** major / verify
- **Evidence:** boss `brass_owl`: toughness 1 (of 5), every attack power 1 and speed 1; bundle balance `brass_owl.hp 0.38`, `brass_owl.damage 0.13`; with `DIFFICULTY_SETTING.tough` (enemy damage x1.3) the owl deals 0.17 of what a standard boss of tier 1 would. verify: "After auto-balance (hp x0.38, damage x0.13) the fight with brass_owl is won in 92s at 141% of the player's health; the target is 40-120s and 30-70%." High skill on seed 1 kills it in 15.4 s losing 9% health. The genre recipe says the boss's "attacks are dodged by movement alone"; this one fights through a stream of owlets.
- **Real player:** confirmed. A "tough" precision platformer was won by a clumsy keyboard script in 37 s of sim time with no death: the boss fight took 22 s (below the balancer's own 40 s floor), phase 2 lasted 4.4 s, 35 of 54 health lost. The stitched run fell twice in the boss room, both times to the owlets and charges, not to the owl's own hits.
- **Reproduce:** `states/boss-brass_owl.json` (play seed) with the bundle balance.
- **Expected:** the sheet's "Hard fights and tricky jumps for practised hands" holds after balancing; the balancer moves the knob that causes the damage.
- **First guess at the cause:** `measureFight` in `packages/verify/src/dynamic/balance.ts` counts all damage taken while the boss lives (`stats.damageTaken`), minions and region enemies included, but `steerBoss` can only scale the boss's own hp and damage; with the damage coming from owlets it drives `damage` towards its floor (0.1) and still misses. `TARGETS` is one window for every difficulty (also cannery-row-09). The repeated `bossFix` calls (clockwork-mouse-02) stack on top.
- **Why the build did not catch it:** `balance.boss_window` is a warning; nothing compares the shipped boss with `meta.difficulty`, and no check reports that a boss's fight damage comes mostly from adds.

### clockwork-mouse-05: verify reports two errors on the shipped spec; the build treats them as warnings and the job says "done"
- **GitHub:** [#48](https://github.com/tomavia-game/gen_engine/issues/48), [#49](https://github.com/tomavia-game/gen_engine/issues/49)
- **Severity / area:** minor / pipeline (with verify)
- **Evidence:** static and full verify of the shipped spec: `error checklist.fail brief.checklist[3]` "The climb has 4 stages ... 1 region (need 4)" and `error checklist.fail brief.checklist[4]` "Weight Shaft is a vertical climb ... 0 side_vertical regions (need 1)".
- **Reproduce:** `node_modules/.bin/tsx scripts/study/inspect.ts study-runs/a/clockwork-mouse`.
- **Expected:** one meaning for a checklist miss. Either it is an error (the brief's checklist is the list of what the prompt asked for, so a game that breaks it is not the game asked for, and the job should say so before the creator plays) or verify should report it as a warning.
- **First guess at the cause:** `blocking()` in `stages/fixes.ts` excludes `checklist.fail` ("design goals, reported but never blocking"); the static repair loop gives them one model round at most (`repair.ts`, "Checklist misses are design goals ... never a second"); `finishResult` rewrites their severity to `warn` in the shipped report; `creatorChanges` turns them into "Cut to make the game playable: ..." lines (confirmed in code). So a game with verify errors ships by design, and the creator sees a sentence like "Cut to make the game playable: The climb has 4 stages" in a game called "Tick Tock Climb".
- **Why the build did not catch it:** it did, and chose to ship.

### clockwork-mouse-06: The beetles the prompt asked to stomp never appear; written enemies and items are left behind as dead data
- **GitHub:** [#96](https://github.com/tomavia-game/gen_engine/issues/96)
- **Severity / area:** minor / pipeline
- **Evidence:** `enemy.unused` for `tick_beetle` (walker) and `spring_beetle` (hopper); `item.unobtainable` for `brass_wings` (double jump, the recipe's earned ability) and `cog_toss` (an item copy of the starting weapon). The loading-screen note promised "Stomp a Tick Beetle to bounce to a higher ledge". The `stomp` ability and its checklist line pass, with nothing stompable but owlets. `gear_teeth` survives only as the boss's drop (chance 1), with the text "Find all 4 to complete the Find 4 Gear Teeth quest" for a quest that was cut.
- **Reproduce:** `inspect.md`, "Verify, static only".
- **Expected:** when a cut leaves the prompt's named enemy unused, it is put back into the region that remains (the Clock Face can hold beetles); items with no source after a cut are removed or given a source; text naming a cut quest is rewritten.
- **First guess at the cause:** `spineFix` keeps `enemies` and `items` whole and only filters regions, NPCs, dialogues and objects; `tidyAfterCut` (`stages/tidy.ts`) re-homes abilities the checklist asks for (that is how the Spring Boots reached a chest in the Clock Face) but not enemies or other items; `refreshText` (`text/stale.ts`) looks for names of removed things, and a quest title is not among them (guess for the last part).
- **Why the build did not catch it:** `enemy.unused` and `item.unobtainable` are warnings; no checklist line names the beetles (`min_enemies 3` passes on the written enemies, whether placed or not).

### clockwork-mouse-07: The creator is told four lines; three characters, both beetles, every jump and hazard section, the double jump and the boss's softening went unmentioned
- **GitHub:** [#48](https://github.com/tomavia-game/gen_engine/issues/48)
- **Severity / area:** minor / pipeline
- **Evidence:** `Job.reveal.cast` during the build: Whisk, Old Tock, Nib, Lumen; the shipped `npcs` and `dialogues` are empty. `Job.changes` lists the two checklist lines, the three places and the side quest only.
- **Reproduce:** `job.json` (`reveal`, `changes`) against `bundle.json`.
- **Expected:** everything the loading screen showed and the build removed is listed, and a softened fight is said ("The Brass Owl was made much easier").
- **First guess at the cause:** `creatorChanges` (`stages/changes.ts`) compares checklist results, regions, quests and mission stages only; NPCs, enemies, beats and boss tiers are not compared (confirmed in code).
- **Why the build did not catch it:** no test compares `reveal` with what ships.

### clockwork-mouse-08: The duplicated briefing and stale lines: the goal is shown three times, one boss line is a fragment
- **GitHub:** [#92](https://github.com/tomavia-game/gen_engine/issues/92), [#93](https://github.com/tomavia-game/gen_engine/issues/93), [#118](https://github.com/tomavia-game/gen_engine/issues/118)
- **Severity / area:** polish / pipeline
- **Evidence:** `text.goal` "Defeat the Brass Owl in Clock Face." and `text.intro` ["Defeat the Brass Owl in Clock Face.", "Defeat the Brass Owl in Clock Face."]. Phase 2 bark "Then my shield falls and you can hit me!" (starts with "Then", the first half went); "in Clock Face" without an article for a place called "Clock Face" (the engine's guide says the same, `packages/sim/src/guide/`); `meta.tone` cut mid-phrase: "... soft ticking, sudden mechanical".
- **Real player:** confirmed and wider. The briefing card shows "YOUR GOAL Defeat the Brass Owl in Clock Face." over "FIRST Defeat the Brass Owl in Clock Face." with the tracker saying it a third time (`live/003-briefing.png`); the help card (`008-what_now`) and the pause card (`live-states/012-pause_menu`) show the same sentence as both "YOUR GOAL" and "NEXT"; the region banner reads "CLOCK FACE: THE BRASS OWL GUARDS THE CLOCK." above "CLOCK FACE" (the region intro begins with its own name, `004-first_play`). The fragment "Then my shield falls and you can hit me!" is the caption of phase 2.
- **Reproduce:** `inspect.md`, "Player-facing text".
- **Expected:** a goal line and one different line (the first step, or one line of setting), whole sentences, "at the Clock Face".
- **First guess at the cause:** `refreshText` with `restructured` (after the spine) sets `text.intro = [goalTemplate(spec), firstStep(spec)]` (`packages/pipeline/src/text/stale.ts`); with a main quest of one `defeat` stage the two templates give the same sentence and nothing removes the duplicate (confirmed in code). The bark and tone clipping: length limits in the text pass (guess).
- **Why the build did not catch it:** `plainTextIssues` checks each line alone, not repeats across lines.

### clockwork-mouse-09: The inside of a grandfather clock is drawn as a stone castle hall with towers, banners and suits of armour
- **GitHub:** [#59](https://github.com/tomavia-game/gen_engine/issues/59)
- **Severity / area:** major / pipeline (asset choice; the library has a usable `factory` set)
- **Evidence:** ![setting](img/clockwork-mouse-01-setting.webp) Left: the title card, which is exactly the prompt (brass gears, a pendulum, hanging weights, the clock face, the owl, the mouse with a wind-up key). Right: what the game draws, region biome `castle`: `bg_castle_far` (green hills with a castle on the horizon under the sky), `bg_castle_mid` (castle walls and towers), `bg_castle_near` (red battlements with banners), grey flagstone ground, battlement platforms; props `prop_castle_banquet_table` (a roast and fruit), `prop_castle_cannon`, `prop_castle_dropped_helmet`, `prop_castle_battlement_wall` as both landmarks "Chime Bells" and "Owl Perch". The library has a `factory` biome with three backdrop layers, a cap, gear piles, pipes, pendant lamps, boilers, and the vocabulary describes `factory` as "Machines, conveyor belts, gears, steam".
- **Real player:** confirmed, with one correction: in play the camera never shows the sky layers, so it is not outdoors but an indoor castle hall (stone brick back wall, a turreted tower with a red roof standing inside, a gatehouse with a portcullis, suits of armour, lion banners, chandeliers, a cannon and cannonballs): `live/003-briefing.png`, `live-states/017-respawn.png` (![castle](img/clockwork-mouse-05-castle-hall.webp)). No gear, brass or clock part is on screen anywhere except the boss.
- **Reproduce:** `assets.json` slots `backdrop:castle:*`, `terrain:castle:*`, `prop:castle:*`, `landmark:*`; pictures at `https://d1zhf2wxpvvme5.cloudfront.net/lib/backdrop/castle/`.
- **Expected:** a clockwork interior: the `factory` set (gears, brass, pipes), no sky.
- **First guess at the cause:** the model chose `biome: castle` for the Clock Face (perhaps the written Gear Works was `factory` and the boss room a "castle" for its grandeur; not stored, clockwork-mouse-03); terrain, backdrop and props follow the biome with no check against the prompt's setting or the look tags ("giant brass roman-numeral ring ... huge clock hands"). The landmark slots score 11 alternatives and still pick a battlement wall (guess: biome filter first, tags second).
- **Why the build did not catch it:** the visual check was skipped (no screenshots through the API); no check compares the biome with the brief's setting.

### clockwork-mouse-10: The cast and props are the wrong things: owlets are purple stone gargoyles, the Chime Bell a crystal obelisk, the thrown cog a flintlock firing a shuriken
- **GitHub:** [#55](https://github.com/tomavia-game/gen_engine/issues/55), [#58](https://github.com/tomavia-game/gen_engine/issues/58), [#61](https://github.com/tomavia-game/gen_engine/issues/61), [#88](https://github.com/tomavia-game/gen_engine/issues/88)
- **Severity / area:** minor / pipeline (asset choice; assets for owlet and clock pieces)
- **Evidence:** ![cast](img/clockwork-mouse-02-cast.webp) `enemy:owlet` ("Owlet", flyer) = `enm_gargoyle` (purple stone gargoyle, text 4.7); `enemy:cuckoo_turret` = `enm_cannon_turret` (a little castle tower with a cannon and legs; flagged poor, the library's best was the gargoyle again); `object:chime_bell_pylon` ("golden hanging bell with a glowing rim") = `obj_pylon_wood` (stone obelisk with a blue crystal); `weapon:cog_toss` ("spinning brass cog") = `wpn_cannon_arm` (a flintlock pistol), its projectile `proj:cog_toss` = `prj_shuriken` while `item:cog_toss` is the right `itm_gear`; `proj:brass_owl` = `prj_bullet`; `proj:cuckoo_turret` = a wooden arrow. The hero (`chr_mouse_knight`, thimble helmet, red cape, needle sword) is a good mouse but not clockwork (no key, no brass) and holds a sword in a game where he throws cogs. The unused Spring Beetle would have been a bog frog. The generated boss sprite (a riveted brass owl with gear-wheel chest and amber eyes) is excellent.
- **Real player:** confirmed: the owlets are purple stone gargoyles beside a brass owl (`live-states/010-periodic.png`, `019-periodic.png`); the "Chime Bell" is a crystal obelisk next to the checkpoint shrine (`017-respawn.png`). The thrown cog was too small to judge at 1280 x 720.
- **Reproduce:** `assets.json` slots; pictures under `https://d1zhf2wxpvvme5.cloudfront.net/lib/`.
- **Expected:** a small brass owl for the owlets (generate one: only 2 images were used), a bell for the bell, a cog for the cog.
- **First guess at the cause:** the same ranking that put wrong pictures on cannery-row-06 and -07 (`rankPool` in `packages/pipeline/src/assets/offline.ts`: archetype role and biome outweigh look tags); the weapon slot searched with the weapon's kind (`boomerang`) and found no cog; pylons and checkpoints come from one material family (`wood`), whatever the tags.
- **Why the build did not catch it:** only three slots were flagged poor; the owlet and the pylon scored above the threshold.

### clockwork-mouse-11: The sheet offers open-world questions for a side-view platformer, with five open-world systems pre-ticked
- **GitHub:** [#119](https://github.com/tomavia-game/gen_engine/issues/119)
- **Severity / area:** polish / pipeline (the sheet is `designSheet` in `packages/design/src/onboarding.ts`)
- **Evidence:** `intake.json`: questions `camera` ("Behind your shoulder", "Through your eyes"), `size` ("Districts worth a ride between them") and `features` with `interiors, secrets, bystanders, companions, animals` ticked, each marked "Only used if you pick an open world"; `structure` offers "A big open world". The prompt names a side-view precision platformer.
- **Reproduce:** intake of the prompt above.
- **Expected:** a sheet for a side-view game asks nothing about districts, rides or companions; the open-world questions appear when the creator picks an open world.
- **First guess at the cause:** `designSheet` adds them whenever `structure` offers `open_world`, and it offers it for every regional genre ("A regional guess whose sheet can still turn into an open world ... asks the open-world questions too") (confirmed in code).
- **Why the build did not catch it:** by design; no rule that the open-world layout is offered only for genres an open world can carry (a side view cannot).

### clockwork-mouse-12: "A quick game, about five to eight minutes" plays in one to three
- **GitHub:** [#94](https://github.com/tomavia-game/gen_engine/issues/94)
- **Severity / area:** polish / pipeline
- **Evidence:** `meta.minutes: 8`; bot runs 0:49 to 3:19, median about 1:58. Real player: the continuous run finished in 37 s of sim time (the end card says 0:33). A person who is still learning will take longer, but the build cut the content that made up the length.
- **Reproduce:** `botplay.md`.
- **Expected:** the shipped game's measured length is compared with the sheet's promise, and the creator is told when a cut halves it.
- **First guess at the cause:** consequence of clockwork-mouse-01; nothing re-derives the length after the ladder.
- **Why the build did not catch it:** no check of measured play time against `meta.minutes`.

### clockwork-mouse-13: The progress list shows "Writing, casting and painting" and "Choosing the art" running until the end
- **GitHub:** [#112](https://github.com/tomavia-game/gen_engine/issues/112)
- **Severity / area:** polish / server
- **Evidence:** `timeline.jsonl`: `fill:running:9737:Checking the game's text` from 07:02:07 and `assets:running:Finding art` from 07:01:57 to 07:04:04, beside verify and repair. Same defect as cannery-row-17.
- **Reproduce:** the stored timeline.
- **Expected / first guess / why:** see cannery-row-17 (one issue for both).

### clockwork-mouse-14: (lead, from a reconstruction) a `side_vertical` region whose `vertical` beat follows the opening landing gives a world the bot cannot route, while `checkWorld` passes it
- **GitHub:** [#97](https://github.com/tomavia-game/gen_engine/issues/97)
- **Severity / area:** minor / verify (or worldgen: whichever is wrong about the geometry)
- **Evidence:** reconstruction of the cut Weight Shaft: the shipped spec with one region `weight_shaft` (`side_vertical`, `factory`, size M, beats `intro, vertical, rest, exit` or `intro, vertical, hazards, rest, exit`) before the Clock Face, start there. Seed 1257617179, every skill: SOFTLOCK after 20 s, 0 jumps tried, "no jump route from the ledge at x 2-32, y 48 (or 64) to 33.5,12.0 within the jump envelope (max climb 3.6, max gap 6.4)". `checkWorld(spec, world)` ok on the same seed. With `hazards` before `vertical`, or with `teach wall_jump` (always a shaft) in its place, the same seed plays through. The built map has a 3-wide wall-jump shaft (pillar at x 5, one-way at its top) entered from the floor of the landing band.
- **Reproduce:** edit `bundle.json` as above (one python or jq edit of `regions` and `start`), then `node_modules/.bin/tsx packages/verify/scripts/playtest.ts <file> --skill high`. Not the shipped game; it shows one way the written game may have failed on its first seed.
- **Expected:** the checker and the bot agree; a shaft the generator builds is either climbable and found by the bot, or rejected by the checker so the generator re-rolls.
- **First guess at the cause:** the `shaft` band of a `vertical` beat (`packages/worldgen/src/side/vertical.ts`, 14 to 17 tiles, taller than the `teach` shaft's 13 to 16) next to a `landing` band; the bot's wall edge (`nav-side.ts`, `wallColumn`) or the checker's reach model disagree about it (not confirmed).
- **Why the build did not catch it:** `checkWorld` passed; the bot's softlock was treated by the ladder as a seed problem (`seed+1`), which is right for a single world but hides a generator and bot disagreement.

### clockwork-mouse-15: In the boss fight the boss bar and the caption cover the floor where the player stands, so the mouse is hidden for most of the fight
- **GitHub:** new
- **Severity / area:** major / runtime
- **Evidence:** ![bossbar](img/clockwork-mouse-03-bossbar-over-player.webp) In the boss room the camera puts the floor on the bottom edge of the screen, and the bottom-centre HUD stack (the boss's name and title, its health bar, the phase pips, and above them the bark caption) sits on exactly that strip. Live run: `006-boss_brass_owl` (the mouse behind "BRASS OWL"), `007-boss_phase` (under the caption "Then my shield falls ..." and the bar), `009-boss_phase` (behind the bar), `010-periodic` (visible only while jumping onto the bar's text). Stitched run: `014`, `015`, `016`, `018`, `019`; in `015` and `016` a charge telegraph box crosses the strip and the mouse cannot be found. Outside the boss room (`003` to `005`) the floor sits at mid-height and the mouse is clear.
- **Reproduce:** game `55vhr4mabxmnegie`, play page at 1280 x 720, walk right to the boss room (x 82); or load `study-runs/a/clockwork-mouse/states/boss-brass_owl.json`.
- **Expected:** the player and the floor stay readable through a boss fight: the camera keeps the floor above the HUD's bottom strip, or the boss bar goes to the top of the screen in side view, or the HUD fades where the player is.
- **First guess at the cause:** `packages/runtime/src/render2d/camera.ts` clamps the view to the sim's camera bounds, and the locked boss room's bounds end at its floor, so the floor is drawn at the bottom of the view; `PlayHud.tsx` puts `<Bark />` and `<BossBar />` in the bottom-centre slot (`gx-bc`) whatever the view (guess for the bounds; the HUD placement is confirmed in code).
- **Why the build did not catch it:** the harness's DOM check compares HUD boxes with each other, not with the player's position on the canvas; the build's visual check was skipped for API-made games; no runtime test asks whether the player sprite is covered by the HUD.

### clockwork-mouse-16: Nothing tells a person how the owl's shield works, and the item text points to a Chime Bell outside the locked boss room
- **GitHub:** new
- **Severity / area:** minor / pipeline (with sim for the guide's how-to line)
- **Evidence:** the Cog Toss text says "Break the Chime Bells with it to drop the Owl's shield." The `chime_bell_pylon` object stands at x 50, before the boss room; the room's door (x 81.5) closes when the fight starts (log: `clock_face_door_o5 close` at the boss intro). The shield is the boss's `shield_phase` attack, whose minion is `owlet`: in the sim (`packages/sim/src/boss/patterns/shield_phase.ts`) the boss is shielded while those minions live, and the spec's pylon has no part in it. In both live runs the guide's `how` stayed empty for the whole fight; the only teaching in the room is the hint "Land on an enemy's head to hurt it and bounce off." at the owl's entrance, and the phase 2 bark "Then my shield falls and you can hit me!" says neither what raises it nor what drops it. In the continuous run phase 2 passed in 4.4 s, so no shield was seen; whether a shield was raised in the stitched run cannot be told from the shots.
- **Reproduce:** `states/boss-brass_owl.json`, fight to phase 2 and wait for the shield.
- **Expected:** text that matches the fight ("Defeat the owlets to drop the Brass Owl's shield"), and a guide line while the shield is up.
- **First guess at the cause:** the model wrote a pylon-based shield into the item text and placed the pylon as a landmark object, while the boss's attack names a minion; nothing in compile ties an object of type `pylon` to the boss's shield or checks that the item text matches the attack (guess). The guide in `packages/sim/src/guide/` has no how-to line for a shielded boss (not confirmed).
- **Why the build did not catch it:** `plainTextIssues` reads form, not truth against the fight; verify has no check that a `pylon` object is reachable during the fight it belongs to.

## What worked well

- Intake read the prompt exactly, and wrote the combat question in the game's own words ("Should the mouse only stomp beetles, or also throw something at the owl?", "Stomp plus thrown cogs").
- The title card is the prompt as a picture: brass gears, a swinging pendulum, hanging weights, the clock face, a brass owl and the mouse with a wind-up key, in a warm, coherent style.
- The generated Brass Owl sprite (riveted feathers, gear-wheel chest, amber eyes, clock-hand talons) is exactly its look tags and would carry the final fight.
- The boss's lines tell the player what to do ("Watch my eyes glow before I charge. Jump over me or dash through!").
- In the real player the game loads quickly, runs with no console error or failed request, and the title screen, the boss entrance banner, the fall card and the victory card are clean and readable. The boss's charge telegraphs are large and clear.
- The creator was told, in plain words, that three places were cut, which is more than a silent cut.
- The build was quick and cheap (175 s, $0.86).

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | 3/3, 2/3 (seed 1 lost), 3/3 |
| Bot: simulated minutes to finish (mid) | 2.05 on the play seed (1.45 to 3.3 over seeds) |
| Bot: falls (low / mid / high) | 3 / 2 / 1 deaths over three seeds (none on the play seed) |
| Real player: sim minutes played, share reached without an injected jump | continuous: 0.6 (37 s), the whole game, won by play alone, 0 falls; stitched: 1.3 (78 s) from 2 saved states, 2 falls |
| Console errors / failed requests / HUD findings | 0 / 0 / 0 by the DOM check in both runs; by eye: the boss bar over the player (clockwork-mouse-15) |
| Issues: blocker / major / minor / polish | 1 / 4 / 7 / 4 |
