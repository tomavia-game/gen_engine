# Project status

The state of gen_engine on `main` as of 2026-12-03, written for whoever continues the work. Sources: the code, the test suite run on this commit, the CI history, the pipeline smoke results in `packages/pipeline/smoke-results/`, the live endpoints, and notes from the lead. Where a statement is the lead's observation and not re-checked here, it says so.

## Owner decisions that still stand

- Polish the 2D game (side view and top-down) first, then add 3D. Open worlds are 3D by default with a 2D fallback.
- One art family: painted storybook. Variety comes from palettes, hue rotation and render treatments, not from different styles.
- Game text must be explicit and actionable. A player must be able to read the goal, the next step and where it is at any time ("start at home, go to X, collect Y", never mood in place of an instruction).
- Mature themes (violence, guns, crime, police, drugs, gore, strong language) are written plainly once the creator confirms they are 18 or older; only creators confirm. Four limits always hold: no sexual content, nothing that sexualises minors, no targeting of real people, no real-world harm instructions. The providers' own safety systems still apply and nothing is built to get around them.
- Games are original: structure and mechanics of well-known genres, never the names, characters, maps, missions or look of an existing game.
- AWS deploys run through GitHub Actions with repository secrets; nothing is deployed from a laptop or a build session.
- Open worlds emulate the structure of well-known sandbox games (a seamless world, missions from givers, a final goal) in two families: a city sandbox and a survival sandbox.
- Budgets: about $120 for the art library (about $41 spent, `library/ledger.jsonl`); about $150 for the text and open-world round (model smoke runs and new art); $100 for the fleshing-out round's real-model runs and art (see "The fleshing-out round" for what was spent).
- An open world may take about six minutes and three to four dollars to generate: fuller games matter more than fast ones. The creator reviews the plan before it is built, with a skip. The live daily spend cap is $50.
- A prompt that names a well-known sandbox game means "that kind of game": it gets the matching open-world family with its mechanics, never the game's names, characters, map or missions.

## What works end to end

- **The live site.** The web app on Vercel proxies to the API on AWS (`us-east-2`). `main` is the deployed branch; a push that touches `packages/`, `infra/` or `library/` deploys automatically.
- **The player is told what to do.** The simulation writes every quest instruction, objective target, next-step guide and control hint from the spec and the real world (`packages/sim/src/guide/`). The HUD shows them: tracker with a "Next" step and its reason, a waypoint marker or edge arrow with distance, the goal on the title screen and a briefing card, and a "What now?" panel. A bot that only follows the guide wins both reference games (`packages/verify/src/dynamic/guide.test.ts`).
- **Names read naturally in sentences.** `packages/spec/src/words.ts` decides articles and prepositions for boss and place names ("Defeat the Crab King in the Fog Shallows", "at Beacon Summit", but "Defeat Madame Orrin"); the simulation's instructions and the pipeline's templates both use it.
- **Model-written text is plain.** Seven writing skills in `skills/` are loaded into the stage prompts; `plainTextIssues` in `@gen/verify` checks the result; the pipeline's text pass runs a comprehension check (a small model sees only the first two minutes and must name the goal, the first step and the place), rewrites failing lines once, and rebuilds anything still failing from templates. On six test prompts the comprehension check passed 0 of 6 before this work and 6 of 6 after; text issues per game went from 12 to 19 down to 0 (see `packages/pipeline/smoke-results/text-before` and `text-after`, which hold a readable text dump of each game).
- **Verification.** Static checks, the progression solver, the world stage (real item counts, fragile paths, shop affordability), bot playtests, state injection and auto-balance all run inside `verify()`.
- **The simulation.** Every enabled vocabulary id is implemented, including all 20 enemy archetypes and 18 boss patterns, each with telegraphs enforced in code. Balance was re-measured against the real enemy and boss behaviours.
- **World generation.** All nine layouts generate, with a geometry checker and stress script.
- **The runtime.** PixiJS 2D renderer, a three.js diorama renderer for top-view games (chosen when `spec.meta.render` is `"3d"`), HUD and menus in six themes, keyboard, gamepad and touch input, synthesised sound and music.
- **Open worlds.** A prompt that asks for one gets a game with `spec.open`: five districts in one seamless 256-tile world with roads, points of interest, building interiors, missions offered by givers and a finale. City sandbox: vehicles to drive and steal, traffic and pedestrians, police with a five-rank wanted level, factions, guns with ammo, money and shops. Survival sandbox: gathering, crafting at stations, building, tool tiers that open sealed districts, day and night. Rendered in 3D with three cameras (2D top-down fallback), with a minimap and route, a map screen, mission cards, wanted meter, weapon wheel, inventory, crafting and a build bar, and one browser save per game. Details and what is proven are in "Open worlds" below.
- **Fuller open worlds** (the fleshing-out round, [FLESHOUT.md](FLESHOUT.md)). On top of the core, each switched on by one spec field: a story in three acts with phone calls, a rival and endings chosen by the player; buildings to enter, roofs to climb, secrets, a collectible and notes; passers-by who talk, can be robbed and react, street events, companions who follow and fight; side jobs (taxi, courier, vigilante, bounty, rampage), places to buy that pay income, armour; hunger and warmth, food and cooking, animals to hunt, herd, tame and ride, crops and fishing; stealth, tails on foot and by car. The engine teaches the controls in the first minutes, keeps a to-do list for free roaming, and writes a "how" line (the control and the method) under every step. Both reference games carry every system that fits them.
- **A design sheet and a plan review.** Onboarding is a sheet of grouped questions (world, play, story, systems, camera, size, a free note) with intake's reading of the prompt as the defaults; every answer becomes a typed choice the pipeline reads. With "review the plan first" (on by default), the job stops after the brief and the story bible, shows the plan (premise, cast, acts, missions, systems), and builds it or revises it from the creator's change request.
- **Three cameras.** Overhead, chase (behind the shoulder) and first person, chosen by the creator on the sheet and switchable by the player in the pause menu, on a key, a pad button and a touch button; mouse look with pointer lock, right stick and touch drag; first-person hands and held items; fog and a fade band at the edge of what the fairness rules let the player see.
- **The 18+ confirmation.** Intake lists the mature themes in a prompt; the creator can tick "I am 18 or older and want these themes written plainly"; a confirmed game is written plainly and reviewed once more against the four limits, an unconfirmed one is toned down; the play page shows a content notice and the gallery a Mature tag. Walked end to end in the web app with the fixture pipeline.
- **Skills for the generating agents.** Sixteen in `skills/`: seven on writing game text and nine on open worlds (layout, mission design, mission chains, sandbox systems, survival loop, vehicles and traversal, onboarding, side activities, mature themes), loaded into the stage prompts and, through `.claude/skills`, available to coding agents.
- **The art library.** 2,394 assets: the 1,875 of the first library (30 biomes, 133 enemies, 32 bosses, 93 characters), 396 for open worlds (vehicles and mounts as directional sets, modern characters, guns, tools, materials, block and street textures, three city biomes, set pieces for points of interest) and the fleshing-out round's item icons (food, seeds, armour, notes, collectibles), crop plants and 54 animals, served from the CDN.
- **Tests and types.** About 2,740 tests in 184 files pass, run package by package on 2026-12-03 (one suite, the open-world acceptance run, is skipped unless `GEN_OPEN_ACCEPTANCE=1`; it passes). `pnpm typecheck` passes for every package. The web app's production build passes.

## Open worlds: what is proven and what is not

Design and contracts: [OPENWORLD.md](OPENWORLD.md) (its Status table records what each work package delivered and measured). This section is the short version for whoever continues.

### Proven

- **Both reference games are won by the bot with every system on.** `open_saltmarrow` (city: ten story missions in three acts, with a side job and a purchase, a tail on foot, a tail by car, a delivery that fails when the gang sees you, a choice of ending) and `open_sundered_vale` (survival: seven story missions with cooking and taming): every story mission and the finale, chained, on seeds 1 to 5, with the boss fights auto-balanced (`GEN_OPEN_ACCEPTANCE=1`, see CLAUDE.md). Both are in `FIXTURES`, so every package's fixture tests cover them, and both survive the pipeline's decompile and compile field for field (`packages/pipeline/src/compile/open.test.ts`).
- **The first ten minutes were played beat by beat in the real 3D player** on both (`packages/runtime/scripts/open-shell.mjs --beats`): title, walking to the giver, the offer card, accepting, the route, stealing the van, the pursuit and losing it, the map; chopping, crafting, the build ghost, torches, dusk, night, sleeping. A model-generated city and forest were played the same way for the first beats.
- **The web flow** (create, 18+ checkbox, progress, play page, content notice, the 3D player with its HUD) works in the Next.js app with the fixture pipeline (`PIPELINE=fake`, answer "A big open world").
- **Live on the deployed stack** (2026-12-02, after the merge to `main`): a crime-city prompt with the 18+ confirmation made "Getaway Heat" through the production API in 163 seconds for $1.36: four districts and the boss's tower, six story missions, a finale and three activities, every story mission and the finale won by the bot, 169 art slots resolved from the library, the boss balanced. The site's home page, the API through the site and the gallery were checked in a browser. The game was left as an unpublished draft.
- **Renderer cost** at low quality in headless Chromium: city 62 draw calls, 25k triangles, 36 MB of textures; vale 52 calls, 41k triangles, 18 MB.

### Generated open worlds (the weak part; measure after every change)

Real-model runs with Claude (`packages/pipeline/smoke-results/open-a` to `open-f`), on 2026-12-01 and 02:

| Run | Prompts | Shipped as a proven open world | Notes |
|---|---|---|---|
| A | 3 | 0 | All three "passed" only by being cut to two districts and one quest with no playtests: the regional ladder was applied to open worlds. Led to the open-world ladder. |
| B | 3 | 0 | All three failed honestly with five districts kept: bot routing across rivers and through interiors, an unobtainable mission item, a block with no placing item. |
| C | 5 | 3 | Both crime cities and the haunted forest: five districts, every kept story mission and the finale won by the bot. Fantasy kingdom and frozen island failed on routes through gated districts; build stages were dropped. |
| D | 7 | 3 of the 5 that reached the open pipeline | Haunted forest (134 s, $1.18), crime city (186 s, $1.56), gang-war city (169 s, $0.52). Frozen island and desert border town failed on authoring defects no step repaired. Two prompts got no intake answer under the smoke's concurrency and were made as regional games (fixed: intake now reads "open world" from the prompt itself). |
| E | 7 | 4 | One prompt at a time. Crime city (138 s, $1.37), gang-war city (156 s, $1.38), frozen island (105 s, $0.56, passed first time with all seven story missions), desert border town (156 s, $0.60, through the sure path with all six story missions). Failed: haunted forest (wood needed an axe that needed wood), fantasy kingdom (the bot could not reach the final fight's far entrance) and pirate archipelago (the player's boats stood on dry land in front of the home's door). |
| F | 8 open-world prompts, 1 regional | 6 | Crime city (162 s, $1.53), haunted forest (124 s), gang-war city (144 s), frozen island (145 s), desert border town (129 s, four of six story missions kept) and pirate archipelago (154 s, only one story mission kept beside the finale). Failed: fantasy kingdom and a taxi-driver city, both on an item count the game could not meet (a collect of three seals when two are given; a door asking for pages handed out later). Both pass on replay with the count repair added after this run. The content review ran on all three mature games (about 3 s each). Routing: "roam a whole city as a taxi driver" was read as an open world; "a rowing adventure across foggy islands" stayed a regional game and passed. |

So the share of open-world prompts that end with a proven open world rose from three in five (runs C and D) to four in seven (E) to six in eight (F), in 105 to 190 seconds for $0.50 to $1.60. Every stored result of runs C to F passes when replayed through the current ladder, so each run's failures were new kinds, not the old ones again; expect the next run to find one or two more. What a passing game keeps varies: most keep every story mission or all but one, a few are cut hard (the archipelago kept one). The rest end in "We couldn't make that game playable this time" after two to three minutes. A game never ships unproven: an open world passes only when the bot won every story mission it keeps and the finale on the final spec.

What makes them fail, in the order found:

- **Bot limits read as game defects.** Most failures so far were the bot (long detours, hidden foes, unnamed build blocks, doors, guns), fixed one by one. It still does not sail boats, and escape stages at three stars or more and chases are fragile; the ladder drops those stages.
- **Authoring defects with no code repair.** Each run finds a new kind: a recipe input nothing gives, a gather target no block drops, a fail condition on the wrong character, a gate nothing opens, wood that needs an axe that needs wood, an item count the game cannot meet. Compile now repairs the ones seen (`packages/pipeline/src/compile/open/`), and the sure path strips what a remaining static error points at, so the next one should cost content, not the game.
- **Time.** Verification of an open world takes 25 to 50 seconds per full run and the ladder needs several; runs that reach verification late leave it no room. The content review and the visual check are the first things skipped.

The ladder (`packages/pipeline/src/stages/open-ladder.ts`, described in [PIPELINE.md](PIPELINE.md)): another world seed, open the way through gates, soften or simplify the failing stage, drop a stage, cut a side mission, cut a story mission from the middle of the chain, then the sure path (every district, the first mission and the finale, the way opened, whatever a blocking static error points at stripped, unproven missions between cut), and last "the finale comes home" (when only the bot's way to the final fight is unproven: its giver becomes the first mission's giver, the fight's entrance moves to the start district, and the finale is played from home). `scripts/replay.ts --ladder` replays stored results through it without model calls; use it before spending on a smoke run.

### The fleshing-out round (2026-12-03)

Design, contracts and every work package's notes: [FLESHOUT.md](FLESHOUT.md). Built in three waves by parallel work packages on `claude/cool-pascal-05g0qz` and merged to `main`.

What a generated open world now gets, when the design sheet's systems (or the family's defaults) ask for it: a story bible (premise, rival, a cast of eight to twelve, three acts with turning points, endings), nine or ten story missions written one act at a time plus four to six side missions and activities, calls between missions, dialogue with choices that set flags, barks and bystander lines; and two more model parts, `streets` (side jobs, places to buy, armour, companions, notes, the collectible, passer-by lines) and `wild` (food, animals, crops, fishing, cooking). Which systems a game has is decided in code from the sheet (`fleshPlan`), compile settles their constraints (a seed has a source, a purchase is affordable, a steed has a mount, sneak is granted before a stage that needs it), and a consistency pass repairs promises the text makes that the game does not keep. The deadline for an open world is 360 seconds and the cost cap four dollars.

Real-model runs with Claude (`packages/pipeline/smoke-results/flesh-a`, `flesh-b` and `flesh-c`):

| Run | Prompt | Result |
|---|---|---|
| A | "make GTA" (18+) | Failed after 325 s, $2.64. The bot stood stuck inside generated interiors, could not lose a wanted level, and the finale's tower of police guards stood neutral. All three are fixed (see below); the stored result now passes on replay with eight of nine story missions. |
| A | "make minecraft" | Made as a side-view collecting game ($0.89): intake did not read the name as a request for an open world. Fixed: a prompt that names a well-known sandbox takes that family (`namedSandbox`). |
| A | Crime city, first person (18+) | Passed: 285 s, $2.35, seven story missions and the finale won by the bot, three acts, three side jobs, three places to buy, armour, interiors, roofs, secrets, notes. Two story missions were cut (one a tail) and the world was quieted, which removed street events and companions. |
| A | Fantasy kingdom, chase camera | Passed: 203 s, $1.92, eight story missions and the finale, two tame stages, eight kinds of animal, fourteen foods. One story mission cut, companions off. |
| B | "make GTA" (18+) | Failed after 281 s, $2.16, on a false alarm: the plan check called a key unsourced that lay in a district's treasure chest. Fixed; the stored result passes on replay with all nine story missions and the finale (one timer softened). |
| B | "make minecraft" | Passed: 218 s, $1.96, first person, ten story missions and the finale won by the bot, three acts, three endings, hunger, taming, crops and fishing. One destroy stage of the finale dropped. |
| B | Frozen island, first person, large | Failed at the deadline (340 s, $0.98). A rock "dropped the Stone Pick" and the furnace was made of eight of them, so the tool ladder could not be climbed. Fixed in the consistency pass (`splitToolMaterial`); passes on replay with all ten story missions and the finale (one drive stage dropped). |
| B | Neon courier city, chase camera (18+) | Failed after 218 s, $2.03. Its first mission asked the player to hand over money they did not hold, a stage that asked for armour never completed because armour is worn and not held, and marksmen posted one stage before their defeat stage stood idle. All three fixed; passes on replay with all ten story missions and the finale, nothing changed. |
| B | Side-view platformer (regional, to see nothing else moved) | Passed: 171 s, $0.96. |
RUN_C_ROWS

What run A led to: the bot walks out of a building whose stage is outside, hides in a nearby building (never a police station) to lose a wanted level, tails by car, sneaks, and eats when starving; foes a defeat stage spawns and guards posted in a boss's tower fight whatever their faction thinks of the player; a "clear" stage names the region's boss when only the boss is left; the ladder turns a failing tail, side-job or purchase stage into a plain visit before it cuts the mission, and quiets the world only for the finale or after a first cut; AI cars no longer stall at corners and reach places off the car roads.

What run B led to: a key in a district's treasure chest counts as a source for the mission plan; a stage that asks the player to get something counts the copy used up on the spot (armour, a heart, a blueprint); a block that drops a tool recipes are made of gets a material of its own; a hand-over of money the mission never gave becomes a talk, and the ladder turns any hand-over the bot cannot make into one before it cuts the mission; foes posted a stage early fight when their defeat stage begins and are sent again when none is left; the Interact prompt marks only what the press goes to when a car and a person are both in reach; a drive stage taken on foot says which vehicle to get in; an AI car rocking against a wall is reset (a car the player tails could rock in place for good); the bot steps to a clear spot to talk and rams while it fires in a car chase.

Test spend of the round: RUN_SPEND.

### Known weak spots

- **City balance.** The tower boss is tuned for melee; with guns the auto-balance multipliers land at 0.45 to 0.69 for health, and each measurement is one fight.
- **One star brings officers on foot, not a cruiser** (the reference game's one-star rank has no vehicle). A mission's steal target is marked as watched by reading the mission's text for the law's name; an explicit marker written by compile would be more reliable.
- **What the player sees is wider than the spawn rings on some screens.** Measured: 27 tiles on foot at 16:9, 31 on a phone held sideways; 68 and 76 driving. `OPEN_FAIR.view` is 28 and 66. Widening it means moving the ambient and pursuit rings with it; a first attempt broke `view.test.ts` and `life.test.ts` in `packages/sim/src/open/core/` (an ambient spawn at the edge of a safe circle, a deferred spawn at 67 tiles) and was backed out.
- **Visuals that still look weak** (from the polish pass): flat lit bands on downtown towers, ragged window light on some facade art, piers as tall boxes, a see-through tree while it is chopped, a fade through black with pop-in when leaving a building, plain cubes for placed beds, large padlock beacons up close.
- **Generated content only:** a "haunted forest" can come out as a sunny meadow by day (biome and palette choice); a boss tower can wear an ordinary brick facade.
- **Phones.** The HUD of both reference games with every system on was laid out and screenshotted at phone size in both orientations (`packages/runtime/scripts/flesh-hud.mjs` reports overlapping HUD boxes), but only the survival game held sideways was played with touch. Real GPU frame cost on phones is unmeasured, as for the rest of the engine.
- **The newer systems, as they look and feel.** First-person hands and held items are blocky shapes drawn in code; generated building interiors are bare rooms; animals are single side-view pictures with no walk frames; crop growth stages are drawn in code; the 2D fallback renderer shows the new entities as simple marks and was not screenshotted. Nobody has judged by hand how the chase and first-person cameras feel while driving, or how hunger, street events and companions pace a long session.
- **What the bot cannot prove.** It does not grow crops or fish: the prompts say never to make a required stage depend only on those, and a mission that does fails its playtest and is simplified or cut. A car tail can crawl for a long time in traffic, and the bot may steal a car during a tail. Hiding from the law needs a door within 45 tiles; with none it falls back to outrunning.
- **Kept content varies.** A passing generated game keeps most of its story, but each run so far lost one or two story missions to the ladder, and a world made quiet for the finale loses its street events and companions.
- **Saves** are per browser; there are no accounts.
- **Dialogue falls back to one template line per character** when the narrative call fails; the call is now cut at 50 seconds so its retry fits, but the fallback itself is plain.

## Weak, broken or unverified

### Regional games: generation reliability (fixed and merged on 2026-12-01; keep measuring)

This is about games without `spec.open` (side view and regional top view). Before: with full verification on, most real generations ended in "We couldn't make that game playable this time": 3 of 13 Claude smoke runs ended with a game (`smoke-results/text-before`, `text-after`, `text-check`), 1 of 6 on the six prompts re-run below.

After, on ten varied prompts with Claude (`smoke-results/reliability-c`, 2026-12-01): **10 of 10 verified games**, none ended in that error; median 123 s (63 to 155 s) from intake to bundle and median $0.36 ($0.34 to $1.00). Eight kept every authored region; two were reduced to their spine (start region and final boss region). Paths: 2 passed first time, 4 after code repairs (seeds, counts, softer bosses), 2 after light simplification (optional content cut, gates opened), 2 after the spine step. Runs A and B on the way (`reliability-a`, `reliability-b`) were 8 of 10 and 9 of 10; their failures (a top-model brief that timed out, twice; a hovering boss a stomp-only player could not hurt) led to the mid-model brief fallback and the weapon fix. Across the three runs the playability error occurred once (run A).

Root causes found, by layer:

- **Model repair** (the largest): a repair reply that returned only the entries it changed replaced whole arrays, so every one- or two-region game in the failed runs had lost its other regions (and their items, people and gates) to a repair round. Replies are now merged by id.
- **Sim**: altars could not receive a quest delivery of anything but their own item, never set their flag, and a sealed room whose foe had left it never opened.
- **World generation (side view)**: a ground-pound floor was a one-way drop; extra exits stood in the walkway and were taken by accident; a secret mound's breakable face was its only step; a key could be placed behind its own door.
- **Bots**: could not swim, ground-pound through weak floors, fetch an ability the route needed, leave a foe it could not hurt, clear a sealed room before a boss beyond it, find a hidden foe, or hold a post longer than the softlock window.
- **Repair ladder**: one last resort that rarely passed; static errors the repair steps created themselves blocked every later step; no fallback for a slow brief.
- **Authoring defects** the code now fixes: no damaging weapon for a game that must fight; dialogue starts written with the unconditional one first.

Worst-case time: the ladder may run up to 60 seconds past the 170-second deadline (`LADDER_GRACE_MS` in `packages/pipeline/src/stages/repair.ts`) before it jumps to the sure path, so a bad run can take close to four minutes against the three-minute target; the ten measured runs took 63 to 155 seconds. One judgement call to revisit: a timed-out `inject.quest_stage` replay is a warning, not a failure, when the bot won the full playthrough.

Re-checked on the open-world branch before the merge (`smoke-results/regional-check`, the same ten prompts): 9 of 10, median 118 s and $0.39. The one failure was a prompt that did not ask for an open world ("a rowing adventure across foggy islands") being guessed into the open-world pipeline; intake now makes an open world the default only when the prompt asks for one. Two games were again reduced by the ladder (the metroidvania to a single region, the mountain climb to its spine).

Still weak: side hubs and climbs and top dungeons with combat rooms still fail on some seeds and are rescued by the ladder (two of ten games lost middle regions); cost is above $0.70 when model repair rounds run (metroidvania $1.00, fox courier $0.82); the visual check is often skipped as "behind schedule" after a long ladder.

### Measured weak spots

- **Time and cost per game** with the text pass and full verification: 63 to 155 seconds (median 123) and $0.34 to $1.00 (median $0.36) in `reliability-c`. The target is under three minutes on the progress screen and $0.30 to $0.70 per game; cost is above target when model repair rounds run. The brief (Opus) and the four skeleton calls (Sonnet) are about $0.25 of every game; a repair round adds $0.05 to $0.25.
- **Intake runs inside the 30-second API request** (`POST /api/jobs` on a Lambda with a 30 s timeout). Its own model call is capped at 30 s, leaving little margin.
- **The guide's limits** (`packages/sim/ARCHITECTURE.md`): `clear` gates are treated as open; it finds doors but does not prove side-view jumps; steps that depend on random drops and on unusual rule triggers are vaguer than the rest.

### Observed by the lead, not re-checked here

- **Level shape.** Side-view layouts still keep most of the action near ground level; `side_vertical` and `side_hub` layouts are only fair.
- **The 3D diorama is not reachable from the pipeline.** For regional games `compile()` always writes `render: "2d"`; only hand-written specs use the diorama renderer. Open worlds are 3D by default; regional top-view games still need a way to choose it.
- **Treatments.** `neon` is disabled because edge glow on painted art stays noisy; it needs art made for it.
- **Art consistency.** Some boss `hurt` poses and a few enemy facings in the library are inconsistent with the rest of their sheet.
- **Occlusion in top view.** Tall tree canopies can hide the player in dense scenes.
- **Audio** has never been listened to by a person. Synthesis and event mapping are unit-tested and rendered offline for silence, clipping and loudness checks, but nobody has judged how it sounds.
- **Phone performance.** Real GPU frame cost on phones is unmeasured.
- **Headless checks run far below real time.** Software WebGL plays the game at roughly a tenth of real speed and freezes for seconds while a level loads, so timed HUD behaviour must be judged by the page clock, not by wall time (`packages/runtime/scripts/guide-check.mjs` waits on what is on screen for this reason).

### Gaps in the system

- **No unpublish API.** `.github/workflows/ops-request.yml` deletes games listed in `infra/ops-request.json`; there is no button for it. The live gallery was emptied of test games.
- **Making a game needs a shared access code** (since 2026-12-02; the create form asks for it and remembers it). Playing and the gallery are public. Beyond the code, abuse is bounded by 8 games per IP per day (spoofable by direct callers of the function URL) and a $50 daily spend cap. There are no alarms or dashboards, and no accounts.
- **Per-game generated sprites are not added back to the library.**
- **No portrait art.** Dialogue uses character sprites.
- **Playwright is not a repo dependency.** The runtime's headless scripts rely on a global install found through `NODE_PATH`.

## Next steps, in priority order

1. **Open-world generation reliability**, still the weakest part of the product, now with twice the content per game to prove. After any change to the open-world pipeline, compile, bot or ladder: replay the stored runs (`replay.ts --ladder` on `smoke-results/flesh-a` and `flesh-b`, then `open-c` to `open-f`), run the acceptance test, then a real-model smoke run of five to seven open-world prompts that includes "make GTA" and "make minecraft". Aim for nine in ten as for regional games, and count what a passing game keeps (story missions cut, systems switched off), not only whether it passed. The cheapest wins left: teach the bot boats; make escapes at three stars and chases pass without being simplified; give verification of open worlds more of the time budget by starting playtests as soon as the skeleton compiles; store the spec of a failed job in production so failures can be replayed.
2. **Keep measuring regional reliability** with the `pipeline-smoke` workflow after any change to the pipeline, the generators or the bots; make side hubs, side climbs and top combat rooms pass more often on their own.
3. **Play a generated open world on real devices**: a desktop with a GPU, a mid-range phone in both orientations. Judge the city's driving feel in the chase and first-person cameras, the wanted system's pressure, the survival loop's pace with hunger on, and whether street events, companions and side jobs make the hour between story missions fun; nobody has yet played one with a real controller for more than the scripted first ten minutes.
4. **City balance and police**: tune the tower boss for guns, give the one-star rank a cruiser, have compile mark watched steal targets.
5. **Widen the spawn rings to what phones show** (`OPEN_FAIR.view`, see the weak spots above), with the two tests re-examined.
6. **Operational safety before wider sharing:** an unpublish button, an alarm on failed jobs and on daily spend, and moving the access code from the workflow file into a repository secret (docs/OPERATIONS.md). Open worlds cost $2 to $3 each (up to the $4 per-game limit) against a $50 daily cap; `OPEN_WORLDS=0` switches them off (docs/OPERATIONS.md). Consider moving intake out of the 30 s API request.
7. **Let regional top-view games choose 3D** (an onboarding answer and compile support).
8. **Level quality** in side view (more vertical structure, better `side_vertical` and `side_hub`), **text polish** (guide steps for drops and rule triggers; naming heuristics in `packages/spec/src/words.ts`), and **library touch-ups** within budget (inconsistent boss hurt poses, portrait art, a spooky forest set, tower facades).
