# Tick Tock Climb (`clockwork-mouse`, round B)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/pkui4nxjqzkerj8t` (published, v1) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/pkui4nxjqzkerj8t/v1/bundle.json` |
| Job / game / seed | `n5rrjjfciihijgsj` / `pkui4nxjqzkerj8t` / `651536832` |
| Kind | side view, 2D render, regional: `side_linear` x2, `side_vertical`, `side_arena`; sheet genre `precision_platformer` |
| Made | 2026-12-14, 13:13:20 to 13:15:29 UTC through the site's pages (Milestone 1 build), 145 s of build, $0.74 (202,420 in, 14,788 out, 2 images: the title card and the Gear Mite) |
| Models | default |
| Data | `docs/study/2026-12-14-b/data/clockwork-mouse/` (config, job, game, assets, timeline, bundle, plan, `web/` pages, `botplay.md`, `inspect.md`, `live/`) |

## The request

**Prompt** (round A's, unchanged). A precision platformer seen from the side. I am a clockwork mouse climbing up the inside of a giant grandfather clock: wall jumps, a mid-air dash, swinging pendulums, spinning gears and falling weights. Short hard rooms with quick restarts, a few beetles to stomp, and a mechanical owl boss at the top by the clock face.

**Sheet.** Intake summary: "A clockwork mouse climbs the inside of a giant clock using wall jumps and a dash, dodging swinging pendulums, gears and falling weights, then beats a mechanical owl at the clock face." Sent: precision_platformer, stages, mixed combat, abilities, **quick**, **tough**, light story, mysterious. Not offered: `view` (the genre fixes it). Unlike round A, the sheet asked no open-world camera, size or feature questions (#119 fixed). Controls edited on the sheet: the arrows preset, jump on Z, dash on X; the site confirmed "Arrow keys, 2 changes", and the pause card in play shows Jump Z, Dash X / Right Shift (`live/012`). Model: default. 18+: not asked.

**Plan review.** Shown and approved as offered (round 0): four places (Clock Base: "teaches wall jump, dash and stomping Tick Beetles; first spike pits"; Gear Works: "ride spinning gears and dodge Bolt Turrets; earn the Spring Boots"; Pendulum Shaft: "climb with double jump past swinging pendulums, falling weights and Brass Moths"; Clock Face), Whit, Old Tinker, Pip ("a shy cricket who tells you ... how the Chime Gates blink"). The config's two revisions ("Add two more rooms to climb before the owl ..." and "Make the owl boss a bit easier") had not been applied when this game was studied: the game is v1 and the page offers "3 of 3 edits left".

## How generation went

| Time (UTC) | Stage | Seconds | Notes shown |
|---|---|---|---|
| 13:13:20 | Reading your idea | 4.3 | |
| 13:13:23 to 13:13:55 | Designing the game (plan) | 32 to the plan, then 0 | "Writing the plan"; review; "Building the plan you approved" |
| 13:13:56 | Planning the world | 11.5 | Building the world |
| 13:14:08 | Writing, casting and painting | 9.3 | Writing dialogue, encounters and text; Checking the game's text (shown done at 13:14:17, #112 not seen here) |
| 13:14:08 | Choosing the art | 53.3 | Finding art |
| 13:14:17 | Playtesting | 41.6 | Playing the game |
| | Fixing what the playtest found | | Playtested (no step note was captured) |
| 13:15:01 to 13:15:29 | Packaging | 28.8 | Final look (`needs_shots`) |

`Job.changes`: none. The game shipped with the four places of the plan, unlike round A, where the ladder cut it to one arena.

The build's playtest sentence (`job.playtest.line`): "Playtested for a tough game: our practised player beat Brass Owl on the 4th try and finished in about 7 minutes. Brass Owl was made easier than written, because that player could not beat it as written."

## Round B extras

### 1. Difficulty: asked, shown, felt (is tough fair?)
- **Asked** `tough`; **shown** everywhere: `game.json` `difficulty: tough`, the page's **TOUGH** badge next to the title, the playtest line "a tough game".
- **Shipped balance:** every ordinary enemy's damage x1.25 (Tick Beetle, Bolt Turret, Brass Moth, Gear Mite), the Brass Owl's damage **x0.2**. Written boss: toughness 1 of 5. With `DIFFICULTY_SETTING.tough` a Tick Beetle touch costs 15 of the mouse's 54 health (a heart and a half of three), a spike touch 5.
- **Felt, bots, as shipped:** the climb is easy for them (5 damage in Clock Base, 0 to 34 in the Gear Works and the Shaft on the play seed), the boss room is a wall: 0 of 3 skills won on the play seed with the default two boss attempts. Every death in that room is to a Brass Moth or the spikes, never to the owl.
- **Can it be won:** yes. Rerun with eight boss attempts (`botplay.ts --boss-attempts 8 --wall 600`, same seed): high won on the **3rd** try (7:51, 2 deaths), mid on the **6th** (10:29, 5 deaths), low lost all 8 (12:00 cap, 7 deaths). That matches the build's "4th try" for a practised player.
- **Felt, real player:** three deaths in 286 sim seconds before the end of the Gear Works (two to Tick Beetles, one to spikes).
- **Fair?** The climb is fair and readable. The boss is fair to beat by persistence but is the wrong kind of hard: the owl itself does a fifth of its written damage, and the summoned and region Brass Moths (made x1.25 harder) do the killing. See the comment on #52. For a "tough" game the curve is flat then a wall.

### 2. Deaths, one line each
**Bots** (`botplay.md`, default two boss attempts; 15 deaths in 9 runs):
- Play seed, low: 4:32 boss room, spike attack zone; 5:36 boss room, Brass Moth.
- Play seed, mid: 4:11 and 5:38 boss room, Brass Moth.
- Play seed, high: 5:19 and 6:57 boss room, Brass Moth.
- Seed 1, low: 1:38 Gear Works spikes (x 120); 2:13, 2:35, 2:57, 3:19 Gear Works x 196, a Bolt Turret standing one tile from the Spring Boots chest of that world.
- Seed 1, mid 1:45 and high 1:59: the same turret.
- Seed 2, low: 1:40 and 2:05 Gear Works x 125, a Bolt Turret.

The death card for every boss-room death is the game's lose text, "The Brass Owl knocked you off the Clock Face. Stomp Tick Beetles to bounce higher ...", whoever did it (comment on #134).

**Real player** (`live/`):
- 57.7 s, Clock Base (53,18): a Tick Beetle, one hit of 15 on low health; card "A Tick Beetle knocked you down in Clock Base. Keep out of its reach and strike between its attacks." (`011-death`).
- 166.4 s, Clock Base (225.6,17): four Tick Beetle hits of 15 in 4.3 s while walking right beside it; no card: the respawn came 5 ticks after the death, which only the page's "respawn" command does, so most likely the script's own key press (not confirmed).
- 228.6 s, Gear Works (83.9,16.4): spikes, after being put back on safe ground 11 times between 215 and 229 s, health 49 to 4; card "The spikes knocked you down in the Gear Works. Go around the spikes, or dash over them." (`030-death`).

**The put-back spot (checked against the world).** The Gear Works floor at x 75 to 79 and 83 to 87 (row 17) is spikes, with a three-tile island between them ![spikes](img/clockwork-mouse-03-spikes-put-back.webp). The put-back spot is 73.04,17: on the floor, two tiles **before** the first strip, not in or on it. That is the sim's rule (`trackSafeSpot` in `packages/sim/src/player/common.ts`: grounded, no hazard tile within one tile for 0.15 s). The second spot, 94.35,19 (and 89,17 on the island), is past both strips. The log shows the script walking right from 73 into the first strip seven times and later walking back from 94.35 to 87.05 into the second strip, each touch 5 health. The world is fine; the script did not jump. A person sees the spikes clearly and has a two-tile run-up to jump five tiles, which every bot clears.

### 3. The boss
- **First try:** no skill, on any seed, with default attempts; with eight attempts high on the 3rd, mid on the 6th.
- **Boss touch:** the real player never reached the Clock Face (stopped at 286 s in the Gear Works), so there is no boss-touch line, and #126 (boss bar over the player) and #142 (hit flash) could not be checked.

### 4. Visual check and reused art
- **Visual check: it ran.** Asked once (13:15:01), the page uploaded one screenshot (status 200, 0.7 s after the ask), `state.json` `shots: {asked: 1, uploaded: 1}`.
- **Reused reference art: none from other games.** The two generated pictures are this game's (`games/pkui4nxjqzkerj8t/a/…`: title card, Gear Mite). Everything else is the shared library, which now holds what round A lacked (#58): Clockwork Mouse hero (wind-up key, goggles, red scarf), Brass Clockwork Owl boss, Wind-Up Beetle, Clockwork Owlet, Throwing Gear, Gear Shot, and a clock prop set (Giant Clock Face, Great Pendulum, Chime Bell Frame) ![cast](img/clockwork-mouse-07-cast.webp).

### 5. The build's playtest sentence against what the study saw
"Our practised player beat Brass Owl on the 4th try and finished in about 7 minutes": consistent. The study's bots need the 3rd (high) and 6th (mid) try and finish in 7:51 and 10:29. The sentence also says the owl "was made easier than written", which is true for the owl's own damage (x0.2) and hides that the moths were made harder (x1.25). It drops the article ("beat Brass Owl").

The build's verdict passed although the mid bot lost the boss twice: verify's re-run gives 1 of 3 playtests won (high), and `verdict` (`packages/pipeline/src/stages/fixes.ts`) counts any won playtest.

### 6. Against round A's game from the same prompt
Round A's doc: `docs/study/2026-12-14/clockwork-mouse.md`.

| Round A finding | GitHub | Round B |
|---|---|---|
| 01 One flat boss arena, no climb, rooms, jumps or hazards | #38 | **Fixed.** Four places as planned, a 176-tile `side_vertical` shaft with a wall-jump chimney and a ladder, spikes, saws, lifts, nothing cut. |
| 02 The ladder answered a lost boss fight by cutting the places | #53 | **Fixed for this game** (no ladder step ran). The boss fight is still lost to the minions (row #52). |
| 03 No build record | #47 | Not needed here (no cut). |
| 04 Tough boss at the floor, balance out of window | #51, #52 | **Still, new shape.** The boss's damage is now x0.2 while ordinary enemies are x1.25; every boss-room death is a Brass Moth or spikes. Comment on #52. |
| 05 Verify errors shipped | #49 | **Fixed for this game.** Static verify 0 errors, 0 warnings; checklist met. |
| 06 Beetles never placed, dead items | #96 | **Fixed.** Tick Beetles patrol Clock Base and the Gear Works; no unused enemy or unobtainable item. New: the collectible quest is done by walking (b-12). |
| 07 Job.changes incomplete | #48 | Nothing to report (no changes). |
| 08 Goal shown three times; "in Clock Face"; clipped tone | #118, #92, #93 | **#118 fixed** (three different intro lines, `003`, `004`). **#92 mostly fixed** ("in the Clock Face"; still "Reach Pendulum Hall in Pendulum Shaft" and "beat Brass Owl"). **#93:** the tone line is whole; the title screen cuts the synopsis with an ellipsis (comment on #140). |
| 09 A castle for a clock | #59 | **Fixed.** `factory` everywhere: brick and hazard-striped girders, pipes, boilers, gears, a giant clock face, a pendulum ![Clock Base](img/clockwork-mouse-02-clock-base.webp) ![Gear Works](img/clockwork-mouse-06-gear-works-clock.webp). |
| 10 Owlets as gargoyles, cog as a shuriken | #55, #58, #61, #88 | **Mostly fixed.** Gear Shot projectile, Throwing Gear, clockwork hero and owl. Still: the Brass Moth is drawn with the Tick Beetle's picture (both `enm_windup_beetle`, flagged "shared"); comment on #55. |
| 11 Open-world questions on the sheet | #119 | **Fixed.** |
| 12 Far shorter than asked | #94 | **Fixed.** `meta.minutes` 8; bots 7:51 to 10:29 with retries; the build says about 7 minutes. |
| 13 Progress list | #112 | **Not seen**: fill showed done before playtesting. |
| 14 Wall-jump shaft the bot cannot route, checkWorld passes | #97 | **Still, sharper evidence**, not in the shipped world (section 7). Comment on #97. |
| 15 Boss bar over the player | #126 | Not reached in the real run. |
| 16 Shield never explained | #136 | **Gone with the attack**: the owl has no `shield_phase` now and no text mentions bells. The plan's "Chime Gates" are in neither text nor world. |
| real player: tough not tough | #124 | **Fixed in the other direction**: the climb takes minutes, the boss many tries (section 1). |
| real player: hit flash hides the player | #142 | Not reached. |
| Region banners repeat the region's name | #145 | **Still**: "Clock Base: Tick Beetles patrol here. Stomp them.", "Gear Works: Bolt Turrets fire on the tick. Find Pip." under the region name. |

### 7. Seeds 1 and 2: faults of those worlds or of the bot, and the shipped world's risk
- **"10 jumps to a moving platform none landed" (Gear Works, every seed including the play seed):** the Gear Works opens with a lift (`gear_works_moving_platform_o1`, 3 wide, riding from y 22 to y 15 at x 20.5) up a six-tile wall. The bot never boards a vertical lift, tries ten jumps, then climbs round by wall jumps; on the play seed it went on at once. A bot skill gap, not a world fault; a person can ride the lift. On seed 1, low skill, the run ended in the Gear Works for another reason: four deaths at x 196 to a Bolt Turret placed one tile from that world's Spring Boots chest; the stuck note repeats the older lift line.
- **"No jump route" in the Pendulum Shaft (seeds 1 and 2, every skill):** both are wall-jump chimneys (a `vertical` beat built as a 3-wide shaft, 15 to 18 tiles tall) whose outer wall has **bumps that stick into the chimney**. Seed 1: the shaft at x 29 to 31, rows 133 to 149, with the right wall one tile thicker at rows 138 to 140 (a 2-wide neck). Seed 2: the shaft at x 2 to 4, rows 81 to 92, with wall tiles at x 2 on rows 86, 90 and 91; the bot stood on that bump ("the ledge at x 2-3, y 90") and found no route up. On the play seed the chimney (x 29 to 31, rows 136 to 150) has a clean wall and every bot climbs it. Round A's reconstruction (#97) had the same bumps (left wall at rows 44, 45, 47). `checkWorld` passes all three seeds. Whether a person can climb a bumped chimney was not tested; either the generator should keep chimney walls smooth or the checker and the bot must agree.
- **Shipped world:** no such risk on the main route. Its chimney is clean, the shaft also has a ladder (x 3, rows 151 to 165), and all three bots reached the Clock Face on the play seed in 3:19 to 3:23.

## What was asked against what was made

| Asked | Made | Verdict |
|---|---|---|
| Precision platformer from the side | four side-view places, spike pits, saws, lifts, a 176-tile climb | has it |
| A clockwork mouse climbing inside a giant grandfather clock | Whit, the Clockwork Mouse sprite; factory set with gears, a giant clock face, a pendulum | has it |
| Wall jumps | `wall_jump` from the start, taught in Clock Base, needed in the Shaft's chimney | has it |
| A mid-air dash | `dash` from the start, taught in Clock Base; X as asked | has it |
| Swinging pendulums, spinning gears, falling weights | pendulums and gears are scenery; 3 saws, 2 lifts and spike tiles are the hazards; no crusher or swinging hazard; the Clock Face has no hazard | weaker (b-13) |
| Short hard rooms with quick restarts | long `side_linear` places (242 and 221 tiles) with checkpoints | weaker |
| A few beetles to stomp | Tick Beetles in Clock Base and the Gear Works; stomp taught | has it |
| A mechanical owl boss at the top by the clock face | Brass Owl, three phases, in the Clock Face | has it (balance: #52) |
| Quick, tough (sheet) | 8 minutes; boss needs several tries | has it, with the curve in section 1 |

## Playthrough

### In Node with the bots
Source: `data/clockwork-mouse/botplay.md` (play seed and seeds 1, 2) and the eight-attempt rerun above. On the play seed every skill climbs the whole clock (Clock Base 54 s, Gear Works 56 s, Pendulum Shaft 88 to 92 s) and then loses the Brass Owl twice. On seeds 1 and 2 the bots stop in the Gear Works (a turret by the chest) or in the Shaft (bumped chimneys, section 7). The side quest "Find 3 Brass Cogs" finishes in 19 to 114 s in every run without any secret being opened (b-12).

### In the real player
Stream G's continuous run (`data/clockwork-mouse/live/`, 33 frames, guide mode, 60 wall minutes at about 1 frame a second): **286 sim seconds, no injected jump, no quest finished, the Owl never met.** 0 console errors, 0 failed requests, one HUD finding (the title synopsis cut). **Full playthrough: no** (the wall-clock budget ran out in the Gear Works).

| Sim s | Frame | What happened |
|---|---|---|
| 1.1 | `002-title` | The new title card: a clock interior with a clock face, hanging weights, gears, red banners and, through the window, a castle. The synopsis is cut: "... defeat the Brass Owl in the Clock Face with…" ![title](img/clockwork-mouse-01-title.webp). The play-data notice. |
| 2.2 to 4.5 | `003` to `005` | Three different intro lines; the briefing: "Collect 3 Brass Cogs in Clock Base (0 of 3)" as a new objective, the main tracker "Talk to Old Tinker in Clock Base.", the hint "Use Arrows to run and Z to jump". Clock Base: a pendulum, pipes, a smokestack, hazard-striped floors. |
| 21 | `009` | What now: goal, next step, the side quest, and the controls as the creator set them (Coil Spring A / left mouse, Dash X / Right Shift). |
| 57.7 | `011` | First fall, to a Tick Beetle. |
| 92 to 93 | `014` to `016` | Old Tinker, a grey mouse in a green coat, sends the player to the Gear Works ("east of here"); the tracker moves to the Spring Boots. |
| 99 to 194 | `017` to `022` | A long walk to the right end of Clock Base (242 tiles) with the marker "the way to the Gear Works"; a saw in the floor (`019`); the second death at 166.4 s (no card). At 193.4 s the player enters the Gear Works and is back in Clock Base 0.8 s later (the script turning round at the arrival point), then enters again at 197.7 s. |
| 197.7 to 229 | `023` to `030` | The Gear Works: steps, a crane, a furnace, the first spike strips. Eleven put-backs and the spike death (section 2) ![death](img/clockwork-mouse-04-spike-death.webp). |
| 253.8 | `031` | Past the spikes, a hover lift next to a robot; health one heart. |
| 259.9 | (log) | The Spring Boots chest at 152,17: "You learned Double Jump. Go to Pendulum Shaft.", hint "Press Z again in mid-air to jump a second time." |
| 260.9 to 284.4 | `032`, `033` | The guide moves to "Reach the Pendulum Hall in Pendulum Shaft. Take the exit at the right end of the Gear Works."; a giant clock face and a great gear on the wall. At a sign the interact prompt reads **"Use gear works sign o9"** ![sign o9](img/clockwork-mouse-05-sign-o9.webp) (b-11). |

## Findings

| # | Finding | Owner | Severity | Issue |
|---|---|---|---|---|
| b-11 | Raw ids reach the player: the prompt "Use gear works sign o9" at a generated sign, and the Winding Key text "Opens the face_door to the Clock Face" | D | minor (runtime, with pipeline text) | new |
| b-12 | "Find 3 Brass Cogs hidden in secret nooks" is done by walking: the generator lays 39 Brass Cogs along the route as pickup trails because the game has no currency | L | minor (worldgen) | new |
| b-13 | The prompt's swinging pendulums, spinning gears and falling weights are scenery; the intro says "Every pendulum and weight moves to the clock's tick, so watch the rhythm" | L | minor (pipeline, with worldgen) | new |
| | The owl's damage cut to x0.2 while every ordinary enemy is raised to x1.25; every boss-room death is a Brass Moth or the spike attack | G | major | comment on #52 |
| | Wall-jump chimneys with bumps on the outer wall on seeds 1 and 2; the clean one on the play seed climbs | L | minor | comment on #97 |
| | Every boss-room death shows the lose text "The Brass Owl knocked you off ..." also for a Brass Moth | C | minor | comment on #134 |
| | The Brass Moth is drawn with the Tick Beetle's picture; Pip the "shy cricket" is a moth peddler | I | minor | comment on #55 |
| | Title synopsis cut with an ellipsis | D | polish | comment on #140 |
| | Region banners still repeat the region's name | L | polish | comment on #145 |
| | Fixed in round B for this game: #38, #49, #53, #59, #96, #118, #119, #124 (now hard), #94; #58 and #88 for this game's art | | | comments |

### b-11: Raw ids reach the player
- **Severity / area:** minor / runtime (`packages/runtime/src/ui/labels.ts`), with pipeline text
- **Evidence:** `live/033-periodic.webp`: at the sign `gear_works_sign_o9` (world-generated, text "Jump again in mid-air to reach high ledges.") the interact chip reads "E Use gear works sign o9". `interactTarget` looks the entity up in `spec.objects`; a sign the generator placed is not there, so `type` falls back to the entity's ref, the verb to "Use" and the name to `humanize(ref)` (confirmed in code). Item text (model): Winding Key "Opens the face_door to the Clock Face." (`inspect.md`, Items).
- **Expected:** "Read sign" for any sign the world placed (the world's spawn knows its object type); item text names the Clock Face Door, never an id.
- **Why the build did not catch it:** `plainTextIssues` does not flag snake_case ids in item text; no runtime test feeds a generated object to `interactTarget`.

### b-12: The hidden-cog quest is done by walking
- **Severity / area:** minor / worldgen (with pipeline: the game has no currency)
- **Evidence:** spec quest `find_cogs`: "Old Tinker collects Brass Cogs hidden in secret nooks", "Find 3 Brass Cogs in hidden nooks"; item text "A hidden collectible. Find all 3". The built world on the play seed holds 39 `brass_cog` pickups (4 in Clock Base, 4 in the Gear Works, 31 in the Shaft, in lines up the climbing route) beside the three hidden chests. Bots finish the quest in 19 to 114 s; the real player had 2 of 3 by 57 s without opening a nook (`011`).
- **First guess at the cause:** `trailItem()` in `packages/worldgen/src/side/kit.ts`: "The item used for pickup trails that teach a route: currency, else a collectible" (confirmed in code). With `progression.currency` empty, the quest's own collectible becomes the trail.
- **Expected:** trails use currency or a neutral pickup, never an item a quest counts; or no trail.

### b-13: The clock's moving parts are scenery
- **Severity / area:** minor / pipeline (with worldgen)
- **Evidence:** the prompt asks for "swinging pendulums, spinning gears and falling weights"; the plan promises "ride spinning gears", "past swinging pendulums, falling weights"; the intro says "Every pendulum and weight moves to the clock's tick, so watch the rhythm." The built world's hazards on the play seed: spike tiles (16, 10, 18), three saws on short tracks, two lifts; no crusher, nothing that swings, no hazard in the Clock Face. The pendulum (`prop_great_pendulum`) and the gears are props. The vocabulary has `crusher` ("slams on a rhythm") and `moving_platforms`; spec objects can be crushers, but the model placed none and the `hazards` band picks spikes and saws.
- **Expected:** a prompt that names moving hazards gets them (a crusher for a falling weight, a saw or a rotating platform for a gear), or the text does not promise them.
- **Why the build did not catch it:** the brief's checklist has no line for named hazards; nothing compares the intro's promises with the world.

## Edits

The lead made the config's two edits on the live site through the Revise panel, one after the other; the page now plays v3 ("1 of 3 edits left"). Record: `data/clockwork-mouse/revisions.json`, bundles `bundle.json` (v1), `bundle-v2.json`, `bundle-v3.json`, pictures `web/rev1-*.webp`, `web/rev2-*.webp`. No request was refused. The diffs compare the bundles' spec and balance entity by entity (regions, objects, enemies, bosses, quests, rules, text) and the worlds built from them on the play seed (tile hashes per area). Bots: `data/clockwork-mouse/botplay-v2.md`, `botplay-v3.md` (three skills on the play seed and seeds 1, 2, two boss attempts), plus the play seed with eight boss attempts (`--boss-attempts 8 --wall 600`, quoted below).

Marks: **true** (in the data and seen in play), **false** (not what was made), **data only** (in the spec, but play does not show it or it has no effect).

### Edit 1 (v2): "Add two more rooms to climb before the owl, with pendulums and moving gears to jump across."
Job `2dxy7pq95rhskmt3`, 71.2 s, $0.25, published. The page showed one line.

| Change line shown | Mark | Evidence |
|---|---|---|
| Added 2 places: Escapement Hall and the Mainspring Loft. | **true** for the places, **partly** for what is in them | Two regions on the main path, not a side branch: the Pendulum Shaft's key-gated exit now leads to Escapement Hall (`side_linear`, 161 x 40), then the Mainspring Loft (`side_vertical`, 34 x 116), then the Clock Face. Every bot on the play seed passes through both (Escapement Hall 53 to 89 s, the Loft 45 s). What they hold on the play seed: Escapement Hall two **crushers** slamming from the ceiling (x 24.5 and 29.5, period 2.6 s: the falling weights round A and #189 missed) and two vertical **lifts** up six-tile walls; the Loft two lifts, two saws and 18 spike tiles. Nothing swings: no pendulum in either room. The lifts carry the player up a wall; there is no gap to jump across on a moving gear. The new banners promise more than that: "Escapement Hall: jump across pendulums and turning gears."; "Mainspring Loft: climb the moving gears and dodge Brass Moths." (the Loft has no enemies at all). |
| (not listed) six new objects in the **old** rooms | **data only / worse** | The pendulums and gears the request asked for went into the Gear Works and the Pendulum Shaft, not the new rooms: "Gear Blade" (`saw`) and "Swinging Gear Lift" (`moving_platform`) at the Great Gear; "Low Pendulum" and "High Pendulum" (both `saw`, drawn with the Metal Saw sprite), "Rising Gear Plate" (`moving_platform`) and "Loose Gear Step" (`falling_platform`) in the Pendulum Shaft. None has a path, so the sim gives each its default: a saw sweeps four tiles along the floor, a platform slides four tiles along the floor (`packages/sim/src/objects/index.ts`). The Gear Works' tiles changed with them (play-seed tile hash `d69fe4ad` to `cb07f0d2`); Clock Base, the Pendulum Shaft and the Clock Face are unchanged. |
| (not listed) the Gear Blade on other seeds | **false** (a regression) | On seeds 1 and 2 the Gear Blade sits on the route at the Great Gear (seed 1: x 96.5 on the floor beside a dip, with the cog chest and the platform at the same spot, x 100) and every bot dies to it 20 to 23 times without ever reaching the Spring Boots ("A Gear Blade knocked you down in the Gear Works. Watch its rhythm and pass while it is off."). In v1 five of the six runs on those seeds got past the Gear Works. On the play seed the bots pass it (20 damage). |
| (not listed) balance | **data only** | The edit's playtest re-balanced the game: the owl's damage x0.2 to **x0.1** and the Tick Beetle's x1.25 dropped. So the owl was made easier one edit before the creator asked for it, without a line saying so. |
| (not listed) stale text | **false** | The Winding Key still "Opens the face_door to the Clock Face" and Old Tinker still says "find the Winding Key. It opens the Clock Face."; the door it opens is still named "Clock Face Door", but it now leads to Escapement Hall. Quest step 5 "Reach the Clock Face Perch" is unchanged and fine. The synopsis does not mention the new places. |

Bots on v2: play seed low lost (3 deaths, 2 boss attempts; with 8 attempts it fought 4 times and then stood on a ledge in the boss room until the time cap), mid won on the first try with no death (7:10), high won on the first try (7:00, one death in Escapement Hall to a Gear Mite). Seeds 1 and 2: 0 of 6, all stopped by the Gear Blade in the Gear Works (20 to 23 deaths each).

### Edit 2 (v3): "Make the owl boss a bit easier."
Job `g2vuryu35cae3u3c`, 67.2 s, $0.001, published. The page showed two lines.

| Change line shown | Mark | Evidence |
|---|---|---|
| The Brass Owl is easier to beat. | **true against v1, mixed against v2** | Every one of the owl's eleven attacks lost one power tier (charge 2 to 1, slam 2 to 1 and 3 to 2, spikes 2 to 1, laser 2 to 1, summon 2 to 1, wall 3 to 2, enrage 3 to 2); its health x0.8 (`balance.brass_owl.hp`, with a new `bias` of hp 0.8 and damage 0.75); but its damage multiplier went **up** from v2's x0.1 to x0.18. Per hit (`BOSS_DAMAGE` 10/14/18 by power, before the tough and region factors): a power-2 attack did 2.8 in v1 and 1.4 in v2, its power-1 form does 1.8 in v3. So against the version the creator edited, the owl now hits about 30% **harder** and has 20% less health. |
| (what kills) | **not touched** | The Brass Moths keep damage x1.25, and the summon still brings two (`1 + ceil(power / 2)` is 2 at power 2 and at power 1). The spike attack, the other cause of boss-room deaths, now does 1.8 per hit against v2's 1.4. Every bot death in the boss room on v3 is again a Brass Moth. |
| Playtested for a tough game: our practised player beat Brass Owl on the second try and finished in about 12 minutes. Brass Owl was made easier than written | **true** | The bots agree: mid wins on the 2nd try (7:28, one death to a moth), high on the 1st (7:03), low loses with 2 attempts and wins on the 4th of 8 (10:25, 4 deaths). 12 minutes for a practised person is plausible (the bots reach the owl in about 5 minutes with the new rooms). |

Do the three bot levels win on v3 (play seed)? With two attempts: low no, mid yes (2nd), high yes (1st). With eight: all three (low 4th, mid 2nd, high 1st). Compared with v1 (eight attempts: low never, mid 6th, high 3rd) the edits together made the owl much easier, but most of that came from edit 1's silent re-balance: on v2 mid and high already won on the first try, and on v3 the mid bot needs one more try than on v2.

Seeds 1 and 2 on v3: unchanged from v2, 0 of 6 (the Gear Blade).

**Real player:** not played on v2 or v3. One browser run would show whether a person can pass the new rooms' crushers and lifts and how the easier owl feels. Exact command (live v3, starting from the bot's saved states at the two new rooms and the boss): `scripts/heavy.sh --browser node scripts/study/play-live.mjs --url https://gen-engine-ten.vercel.app/g/pkui4nxjqzkerj8t --from-state docs/study/2026-12-14-b/data/clockwork-mouse/states-v3 --mode tour --per-state 150 --budget 40 --play-size 640x360 --out docs/study/2026-12-14-b/data/clockwork-mouse/live-v3`. The states (`states-v3/area-escapement_hall.json`, `area-mainspring_loft.json`, `boss-brass_owl.json`) were saved by `botplay.ts` on `bundle-v3.json`, play seed.

### Findings from the edits

| Finding | Owner | Severity | Issue |
|---|---|---|---|
| Edit 1 put the asked-for pendulums and gears into the old rooms as pathless floor saws and sliding floor platforms, not into the new rooms and not as anything to jump across; on seeds 1 and 2 the new Gear Blade stops every bot in the Gear Works; none of this is in the change line | E | minor | new (b-17) |
| Edit 1 re-balanced the owl (x0.2 to x0.1) and dropped the Tick Beetle's x1.25 without a line, and left text saying the Winding Key opens the Clock Face (it now opens Escapement Hall) and a Loft banner about Brass Moths in a room with none | E | minor | new (b-18) |
| Edit 2 "a bit easier" lowered every attack tier and the owl's health but raised its damage multiplier from v2's x0.1 to x0.18, so per hit the owl is harder than in the version edited; the moths that do the killing were not touched | E | minor | new (b-19) |

## What worked well
- The game round A could not make: four places, a real climb with a wall-jump chimney and a ladder, nothing cut, and the creator told nothing was cut.
- The art now fits the prompt end to end: a clockwork mouse, a brass owl, wind-up beetles, a gear mite, clock faces and pendulums in a factory interior; the title card is right too.
- Wall jump and dash are there from the start and taught by name; the double jump from the Spring Boots opens the Shaft as the text says.
- The creator's controls (arrows, Z, X) carried into play and into the help cards.
- The intro, the guide and the conversations are plain and directive ("Find the Spring Boots in the Gear Works, east of here").
- The visual check ran; the playtest sentence matches what the bots show.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high (play seed) | lost / lost / lost with two boss attempts; with eight: lost / won (6th try) / won (3rd try); 0 of 9 over three seeds |
| Bot: simulated minutes to finish (mid, play seed) | 10:29 with eight attempts (climb about 3:20) |
| Bot: deaths (low / mid / high, play seed) | 2 / 2 / 2 (two attempts); 7 / 5 / 2 (eight attempts), all in the boss room |
| Boss first try (bots) | 0 of 3 skills |
| Real player: sim minutes played, full playthrough | 4.8 (286 s), no injected jump; no (budget ran out in the Gear Works) |
| Real player: deaths / boss reached | 3 / no |
| Console errors / failed requests / HUD findings | 0 / 0 / 1 (title synopsis cut) |
| New findings / comments | 3 new (b-11 to b-13) / 6 comments plus fixed-in-round-B notes |
