# Woolwind (`sky-shepherd`, round A)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/mzx2mip3axz69yff` (unpublished: opens in the creator's browser only) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/mzx2mip3axz69yff/draft/931ae085e9/bundle.json` |
| Job / game / seed | `8zda3vkwymuw8ixp` / `mzx2mip3axz69yff` / `1719460051` |
| Kind | open world, family `core` (open adventure), view `top`, render `3d`, camera `chase`, size `L`, relaxed, about 30 minutes |
| Made | 2026-12-14, 06:56:26 to 07:01:03 UTC, 277 s from start to done, $1.43 (744,999 tokens in, 62,689 out, 1 image: the title card) |
| Models | default |

![Title card](img/sky-shepherd-00-titlecard.webp)

## The request

**Prompt.** A gentle open-world adventure across floating sky islands joined by rope bridges and wind roads. I am a young shepherd who tames and rides giant woolly sky-goats, helps the island villagers with their troubles, finds lost lambs and old shrines, and at last rides to the Storm Crown island to calm the thunder spirit that is scattering the herds.

**Sheet.** Intake read the prompt well (summary: "A gentle open-world adventure where a young shepherd rides sky-goats between floating islands, helps villagers, finds lost lambs and shrines, and calms a thunder spirit at the end."). Every preselection matched the config except size:

| Question | Intake preselected | Sent | Note |
|---|---|---|---|
| genre | `open_adventure` | `open_adventure` | |
| camera | `chase` | `chase` | |
| size | `M` | **`L`** (Sprawling) | the one change |
| combat | `none` (No fighting) | `none` | intake understood "gentle" |
| progression | `collection` | `collection` | |
| length | `standard` | `standard` | |
| difficulty | `relaxed` | `relaxed` | |
| narrative | `some` | `some` | |
| tone | `cozy` | `cozy` | |
| features | `interiors,secrets,bystanders,companions,animals` | the same | |
| structure | not offered | (config asked `open_world`) | the sheet has no such question; genre covers it |

18+: no mature themes found, none confirmed. Notes: none.

**Plan review.** Not used.

## How generation went

| Time (UTC) | % | Spend | What the progress screen said |
|---|---|---|---|
| 06:56:26 | 5 | $0.00 | intake done (4.0 s); build started |
| 06:56:31 | 8 | $0.00 | Designing the game (brief, 38.8 s) |
| 06:57:09 | 22 | $0.10 | Writing the story (skeleton) |
| 06:57:35 | 50 | $0.23 | Writing the story; art search starts in parallel |
| 06:58:07 | 50 | $0.36 | Building the world (skeleton done at 74.2 s) |
| 06:58:23 | 50 | $0.82 | Writing dialogue, encounters and text; Finding art |
| 06:58:50 | 74 | $0.97 | Checking the game's text (fill done at 25.6 s) |
| 06:59:06 | 80 | $0.99 | Checking the game (verify) |
| 06:59:12 | 84 | $0.99 | Fixing 7 problems (round 1): a model repair round, $0.44 |
| 06:59:38 | 86 | $1.43 | Playing the game |
| 06:59:59 | 90 | $1.43 | Trying another world |
| 07:00:15 | 90 | $1.43 | Simplifying a mission the playtest could not finish |
| 07:00:36 | 96 | $1.43 | Final look (art search done at 181.7 s; repair done at 82.4 s) |
| 07:01:03 | 100 | $1.43 | done (packaging 25.1 s) |

From 06:58:50 to 07:00:57 the first running stage in the list stayed "fill: Checking the game's text", so a progress screen that shows the first running stage said "Checking the game's text" for two minutes while the game was being playtested and repaired (see sky-shepherd-18).

`Job.changes`, verbatim:

1. Cut to make the game playable: No fighting: Juniper carries only the Shepherd's Crook and never attacks.
2. "Over the Long Rope Bridge" was made simpler to be playable: Drive to the Long Rope Bridge in the Blossom Terraces; Talk to Rook at the Long Rope Bridge; Reach the Long Rope Bridge in the Blossom Terraces; Bring Dot to Home Fold.
3. "Three Bells Ringing" was made simpler to be playable: Find the lost lambs at the Petal Shrine; Lead the lambs to Home Fold; Talk to Granny Wren at Wren's Cottage.
4. "Fix the Sails at Pip's Mill" was made simpler to be playable (what was caught or grown is now found on the spot): Talk to Pip at Pip's Mill; Find 3 Wool Tufts at Storm Crown; Talk to Pip at Pip's Mill.
5. "Wind Road Roundup" was made simpler to be playable: Escort Dot to the Great Windmill; Defeat the 2 Gust Sprites at the Great Windmill; Drive to Home Fold in Meadowfold.
6. "Dot in the Mist" was made simpler to be playable: Reach the Moss Shrine on Mistpine Isle; Talk to Dot in Rook's pen on Mistpine Isle; Take Dot to Moss Shrine on Mistpine Isle; Talk to Old Moss at the Moss Shrine.
7. "Calm the Storm Crown" was made simpler to be playable: Reach the Thunder Peak at Storm Crown; Ring the 3 Calm Bells at Thunder Peak; Survive Rumble's storm at Thunder Peak.

Six of the seven say what the mission is now, not what it lost, so the creator cannot tell what was simplified. The first one is the most important change of the build and reads as a double negative: what was cut is the rule "no fighting". The crook was turned into a sword swing (sky-shepherd-02).

What of the prompt did not arrive: the floating islands, rope bridges and wind roads (one continuous ground, sky-shepherd-04); sky-goats as the thing you ride (they are horses, sky-shepherd-05); no fighting (sky-shepherd-02); calming the thunder spirit as the ending (the game ends only when Rumble is beaten in a fight, sky-shepherd-01); lost lambs (one lamb, Dot, escorted three times, sky-shepherd-11).

## What was asked against what was made

| Asked | In the game | Verdict |
|---|---|---|
| Floating sky islands | Four quadrant districts of one 320 x 320 ground (Meadowfold village, Blossom Terraces meadow, Windmill Reach "sky_islands" biome, Mistpine Isle forest), plus Storm Crown as a 60 x 64 arena behind a door. No gaps, no edges, no void: 89,924 of 102,400 tiles reachable with every gate closed. The title card shows islands; the game does not. | **missing** |
| Rope bridges | "Long Rope Bridge" is a point of interest drawn as a wooden plank bench. Nothing to cross. | **missing** (a name only) |
| Wind roads | Ordinary dirt paths (156 path, 7 street, 8 avenue edges). | **missing** (a name only) |
| Young shepherd hero | Juniper, drawn as the library's Farm Girl with a pitchfork | has it |
| Tame giant woolly sky-goats | One tame stage, which tames a Cloud Sheep (the engine's pick), not a goat. A Wild Sky-Goat creature that tames into a mount exists in Blossom Terraces, but nothing asks for it; the player already owns the mount Bramble from the start. | weaker |
| Ride sky-goats | Bramble and Cloudhorn are `mount` vehicles drawn as a brown and a grey horse. Barley, "Juniper's first sky-goat", is a talking NPC drawn as an old king. | weaker |
| Help island villagers | Four givers (Granny Wren, Fennel, Pip, Old Moss), ten story missions, a shop, bystanders who talk | has it |
| Find lost lambs | One lamb, Dot, escorted home in three missions and rescued in a fourth; 15 "Lamb Bell" collectibles hidden in stashes | weaker |
| Find old shrines | Petal, Breeze and Moss Shrines, each with an altar; two of them are mission stages | has it |
| Ride to Storm Crown | A key-gated door on Mistpine Isle (the Wind Chime) leads to the Storm Crown arena | has it |
| Calm the thunder spirit | Finale: reach Thunder Peak, ring one bell three times, survive 30 s. Then the game does not end: the guide says "Defeat Rumble at Storm Crown. Hit it with {attack}." | **missing**: the ending is a boss fight |
| Gentle, no fighting (sheet: combat none, relaxed, cozy) | The crook does a sword swing (damage tier 2); a "Defeat the 2 Gust Sprites" stage; enemies in every district but home; companions with the role "fighter"; a two-phase boss with rings, rain, a wall and a laser sweep | **missing** |
| Size L (Sprawling) | 320 x 320, the largest size; 4 districts, 11 places, 7 interiors, 34 hidden stashes. The bot finishes the story in about 10 simulated minutes against a 30 minute target. | has it (big, but thin) |
| Chase camera | `meta.camera: chase` | has it (to be seen in play) |
| Features: interiors, secrets, bystanders, companions, animals | 7 interiors (3 named, 3 generated, 1 arena), 34 secrets, 3 bystander kinds (the Mill Worker has no region in the spec but does walk Meadowfold in play), Barley and Dot as companions, 7 creature kinds | has it |

## Playthrough

### In Node with the bots

Source: `study-runs/a/sky-shepherd/botplay.md`, plus reruns of single missions with a script that chains `playMission` from `packages/verify/src/dynamic/open/playtest.ts` and prints the full decision log and the sim state after each mission. Seed 1719460051 (the play page's). All ten story missions passed in one chain with no deaths; the bot's story took 594.7 simulated seconds (about 10 minutes).

| Mission | Outcome | Sim s | What happened |
|---|---|---|---|
| A Goat Named Barley | done | 45.0 | Stage 1 (talk to Granny) passed on the tick it began (the bot took the mission from her). Tamed a Cloud Sheep with the Clover Bundle Tamsin hands over free. |
| Over the Long Rope Bridge | done | 80.4 | Boarded Bramble, "drove" to the bridge, talked to Rook (who stands at the Petal Shrine, not the bridge), Dot recruited, escorted home on the mount. |
| Petal Shrine Morning | done | 31.8 | The "secret stash" was a Lamb Bell pickup; the reach stage passed on arrival; altar used. |
| Three Bells Ringing | done | 68.2 | Stages 1 and 3 never active: the Petal Shrine had been seen and Granny talked to before, so both passed instantly. Only the escort of Dot (again) was played. |
| Fix the Sails at Pip's Mill | done | 51.4 | **All three stages passed in the same tick the mission was accepted** (`[276.8s] quest pips_mill started ... advanced ... advanced ... done`): Pip already talked to, and the player held 224 Wool Tufts (the currency) against the 3 asked. The 51 s were the ride to the mill. |
| Wind Road Roundup | done | 95.5 | Escorted Dot to the Great Windmill; killed the 2 Gust Sprites with the crook in 1.4 s; rode back to Home Fold inside the timer. |
| Wake the Breeze Shrine | done | 57.4 | Plain. |
| Old Moss Listens | done | 88.7 | Stages 1 and 2 passed instantly; the bot found a new place and reached the Moss Shrine. |
| Dot in the Mist | done | 12.4 | Stages 1 and 4 never active: the final "Talk to Old Moss" passed instantly and the Wind Chime was handed over with no conversation. |
| Calm the Storm Crown | done | 63.9 | Rode to Storm Crown (31.7 s); "Ring the 3 Calm Bells" took 1.3 s (the First Calm Bell pressed three times); survived 30 s. **The quest was done but the game was not won**: `mode` stayed `playing`, the boss Rumble was alive at 672 HP, and the guide said "Defeat Rumble at Storm Crown." |
| (after the finale) | lost | 73.5 | Given a boss goal, the bot fought Rumble with the crook and died with the boss at 30% in phase 2, respawning at Home Fold in Meadowfold, the far corner of the map. |
| Tamsin's Bun Run (activity) | failed, twice | 80.6 | Timed out delivering the buns to Fennel: the bot mounted and dismounted Bramble every 1.5 s for 70 s (sky-shepherd-15). |
| Wind Road Race (activity) | failed, twice | 209.6 | Rode Cloudhorn over the doorway of Pip's Mill, was taken inside, walked out, did it again, for three minutes (sky-shepherd-14). |
| Lost Pages (side) | done | 7.7 | Both stages passed almost at once: a Lamb Bell counted as a "hidden stash", and the player (on the plan's start state) already held 2 Journal Pages, so the collect stage was met before it began. |

Bot numbers: 0 deaths in the story, 1 death against the boss after it. Traffic: 87% of 417 driven-vehicle samples moving.

### In the real player

#### Pass 1: continuous, fresh start, 456 s, ending not reached (budget)

`scripts/study/play-live.mjs` in guide mode on the live play page (`study-runs/a/sky-shepherd/live/`: `report.md`, `log.jsonl`, 67 screenshots). Started 2026-12-14 11:39:53 UTC in headless Chromium at 1280 x 720 with software WebGL, in the game's own chase camera and the 3D renderer. Input was keyboard and mouse only, following the on-screen guide. The run used 40.0 wall minutes for 456 simulated seconds (0.19 of real time; median 2.2 fps), so every time below is sim time.

Summary: 1 quest done by play alone (A Goat Named Barley); "Over the Long Rope Bridge" accepted, step 1 of 4 done. No injected jump, 1 stuck point, 0 deaths, 2 hits taken, 0 console errors, 0 failed requests, 4 DOM findings. I opened and looked at every screenshot; they are named below.

| Sim s | Shot | What the screen showed, what the guide said, what was done |
|---|---|---|
| 0–2.4 | `001-page`–`004-intro_2` | Loading, then the title over the title card: "Woolwind", tagline, **"YOUR GOAL: Defeat Rumble at Storm Crown."** (sky-shepherd-01, -12), synopsis "...earn Lamb Bells to open new islands..." (sky-shepherd-11). The card is the best picture in the game: floating islands, a woolly goat, a line of lambs. Two intro cards, plain. |
| 3.5–5.5 | `005-briefing`–`007-act_1` | **The first view: a flat village of red-tiled half-timbered houses on a dirt road with zebra crossings and dashed centre lines. Next to the player stand Barley, a crowned old king in a red cape, and Bramble, a saddled brown horse**, beside a quilt bed in the open air and a wooden chest (Home Fold). The horizon is flat land and haze: no sky, no edge, no island (sky-shepherd-04, -05). Juniper is not in frame. HUD: six full hearts and a faint seventh at full health (125/125), "Lamb Bell 0 / 15", minimap, clock 08:01, 0 tufts. NEXT panel: "Talk to Granny Wren in Wren's Cottage in Meadowfold. HOW: Walk up to Granny Wren and press E." The panel overlaps the region banner "MEADOWFOLD: GRANNY WREN WAITS AT HER COTTAGE..." (DOM finding, sky-shepherd-28). Act card "Bells of Home". ![Home Fold at the start](img/sky-shepherd-08-home-fold-start.webp) |
| 16–22.3 | `008`–`012` | Inside Wren's Cottage: **no walls; a painted backdrop of an apple orchard and houses, maypoles, lanterns and beer tables on a lawn, and in the middle a whole log cabin** (the "Wren's Safe Bed" safehouse object, `prop_log_cabin`; sky-shepherd-24). The camera sits low behind Juniper, whose hat is all of her in frame (#148). Tip 3/6. "What now?" (`010`) is clear: goal, next step, "Also on offer", the control list, which includes "Attack J or LMB". Granny Wren (a fitting grandmother) speaks; the "Act 1 of 3" chip sits on the dialogue box (DOM finding). She says "Buy a Clover Bundle there" (sky-shepherd-07). ![a cabin inside the cottage](img/sky-shepherd-09-cabin-in-cottage.webp) |
| 22.8–24.7 | `013-offer`–`016` | Offer card "A Goat Named Barley": reward "50 Wool Tufts, The Bramble, Goodwill with the Island Villagers". The player already owns The Bramble, parked at Home Fold (sky-shepherd-07). Accepted; step 1 (talk to Granny) passed as it should, the giver having just been spoken to; 3 Wool Tufts. |
| 31–97 | `017`–`027` | To Tamsin's Stall, 40 m on foot: **66 s**. On the way out the script walked back into the cottage (34 s, the door is on the route), opened the map (`021`: Meadowfold's streets, Home Fold and Wren's Cottage listed; the rest of the world grey) and the pause menu (`023`: "Camera: Behind"). At 42 s the **camera was inside a roof** (`022`: a screen of red roof tile, then a grey wall top; sky-shepherd-21). At 60–66 s, passing Home Fold, the script's E opened Barley's lines instead: "Bleat! Head on to the Blossom Terraces next, my shepherd. Bring clover, please." from the crowned king (`025`), while Barley's bark "Snort. Rook is near. I do not like it." **is drawn as a speech bubble as big as a quarter of the screen** (`024`, `025`; sky-shepherd-22, -23). A baker ped (the Mill Worker, `npc_baker`) walks the road (`025`). Juniper walks half inside a house wall in `017` and `018`. |
| 97–112 | `027`–`035` | Tamsin's Stall is a market stall built into the front of a generated house. **Walking up to Tamsin the player passed that house's doorway and was taken inside (`int_b13`, 98 s)**: the same orchard, no walls, **a black minimap**, "the way out 2 m" (`029`, `030`; sky-shepherd-20). Back out; Tamsin (a fitting market girl): "Take this Clover Bundle, dear shepherd. Next step: tame an animal. Hold out the clover to a wild goat and it will follow you." Two Clover Bundles were given in the same tick (her line and the stage), so the quick slot shows 4. Then her shop (`036`) opens on its **Sell** tab: "Clover Bundle, sell one for 8"; the player has 3 tufts, so the Buy tab's 20 and 60 are out of reach until the first reward (sky-shepherd-17). The hint at the same tick: **"Eat Clover Bundle with F, or from your inventory. Food fills your hunger and heals a little."** This game has no hunger, and the clover is the taming food (sky-shepherd-25). |
| 126–182 | `037`–`042` | Toward the Blossom Terraces (160 m). **At 129.7 s into `int_b13` again** through the same doorway, and **stuck there for 53 s** (`038`–`041`): the script pressed forward into a bench 2 m from the exit, turning the camera, and the view showed only orchard, benches and a black minimap. **Script or person:** both. The script did not try another heading. A person would also have trouble: there is no wall, no door and no map inside to show which way is out, and the doorway that pulls you in sits right where the guide sends you. On leaving (`042`, `043`), **the camera was inside the house's roof and then inside a red wall**, with the prompt "Go in: walk through the door" (sky-shepherd-21). ![stuck in the house behind the stall](img/sky-shepherd-04-house-interior-stuck.webp) ![camera in the roof](img/sky-shepherd-05-camera-in-roof.webp) |
| 186–238 | `043`–`048` | On foot to the Blossom Terraces: **the land is one flat plain**. Meadowfold's open ground is orange wooden floorboards (`tex_village_floor`), meeting the green meadow in long straight seams (`044`–`051`; sky-shepherd-26); sunflower and blossom trees at the edges; no terraces, no edge, no sky below. In the meadow: sheep, small white goats (the Wild Sky-Goats nobody asks you to tame), hares, and **purple space blobs, the Thistle Hoppers**, one beside the path (`045`–`047`). The guide flickered once to "Tame a Cloud Sheep in Meadowfold" at the district border (226.8 s). Tamed a Cloud Sheep at 238.1 s: the toast says it "stays here and gives Wool Tufts once a day", and the prompt "E Collect Wool Tufts from the Cloud Sheep" appears. |
| 238.6–247 | `049`–`052` | "A Goat Named Barley" passed: 50 Wool Tufts (53 in all). Granny's call: **"Well done. Now ride Barley to the Long Rope Bridge..."** (Barley is the king; sky-shepherd-07). **A Thistle Hopper telegraphs (a "!" warning over it) and hits Juniper for 3** (`050`, 241 s). The script swung the crook (the hint "Press J to swing Shepherd's Crook" had shown at 225 s) and killed it with one 12-damage hit; a second hopper was killed by a passing Wool Cart (a covered wagon behind a horse, `051`). The tamed sheep stands inside Juniper's sprite (`049`). ![a hopper attacks in a no-fighting game](img/sky-shepherd-07-hopper-floorboards.webp) |
| 247–311 | `052`–`059` | Walked back to Wren's Cottage (70 m, 56 s). Granny: "Drive to the Long Rope Bridge in the Blossom Terraces. Lost lambs wander there." Offer card "Over the Long Rope Bridge": FIRST "Drive to the Long Rope Bridge in the Blossom Terraces. Get in a vehicle first. Leave Wren's Cottage."; "Fails if: Keep Dot alive. Do not get knocked out."; 120 Wool Tufts (sky-shepherd-09). Accepted. |
| 320–340 | `060`–`062` | "NEXT: Get on the Bramble at Home Fold in Meadowfold. HOW: Walk up to it and press E to get in, then steer with WASD." Leaving the cottage, **the camera was again inside a red wall** (`060`). At the horse, E opened Barley's lines a second time ("Head on to the Blossom Terraces, my shepherd. Rook is there. Snort."), under a giant bubble "Snort. Rook is near. I do not like it." that covers a third of the screen (`061`). On the Bramble at 340.2 s. ![giant bark bubble](img/sky-shepherd-06-giant-bark-bubble.webp) |
| 340–401 | `062`–`066` | **Riding: a saddled brown horse with nobody on it** (`062`, `065`; sky-shepherd-19), a car's speed card "Bramble YOURS 0 km/h, Condition" (sky-shepherd-27), the hint "Steer with WASD: push where you want to go. Hold Shift to gallop. E gets you off." Down the village street, past the wagons, out over the meadow; hit once for 3 at 385 s while riding. Reached the marker at 401.3 s: **no bridge, no gap**, a low grey wall and a pale building at the marker beam (`065`), and the toast "Discovered Long Rope Bridge". Step 2: "Talk to Rook at Petal Shrine in the Blossom Terraces." Fennel's bark "Guess what! The whole terrace is talking about your goat." (`066`) is a fine line. ![riding: the rider is not drawn](img/sky-shepherd-03-riderless-goat.webp) |
| 401–456 | `066`, `067` | Riding south toward Rook (60 m) among sunflowers at dusk (18:51); the budget ran out at 456 s, 25 m from Rook. |

**Where the 456 s went.** Title and first talk, 24 s. Walking on foot in a size-L world: 40 m to the stall in 66 s, 160 m to the sheep in 56 s, 70 m back in 56 s. The script walks about 1.3 tiles a second and does not take Bramble for the first mission; the guide suggests it ("Press E beside a vehicle to get in and get there faster") only in the HOW line. The house behind Tamsin's stall cost about 80 s (two entries and the stuck point). Barley standing at the horse cost about 8 s. The ride took 61 s for 110 m, where the bot does the same leg in 12.6 s. So about half the time was the script's slowness, a quarter the stall's doorway and the interiors, and a quarter real distance.

**Riding (for stream C).** One ride, on Bramble (`mount`, speed tier 2), from 340.2 s to the end:

| | |
|---|---|
| Getting on | The guide points at the Bramble at Home Fold; Barley stands beside it, so the first E opens Barley's lines (4 s; sky-shepherd-23). Then E mounts. |
| The mount on screen | A saddled horse with an empty saddle: the rider is not drawn (`062`–`067`). The library has no goat mount (#58). |
| HUD | A car's card: "0 km/h", a "Condition" bar, "YOURS" (sky-shepherd-27). Gallop is Shift; the hint says so. |
| Speed | Speeds read 0, 18, 33, 23 and 12 km/h at the screenshots; 110 m to the Long Rope Bridge in 61 s (about 1.8 m/s on average). The bot rides the same leg in 12.6 s, so most of the 61 s was the script's steering at 2 fps, not the goat. |
| Turning and camera | The chase camera follows from behind and above. Its distance varies a lot: at 343.6 s (`064`) it sits on the horse's rump, with the head and saddle filling the bottom third of the frame; at 396 s (`065`) it is far behind. On the turn toward Rook (`066`, `067`) the horse is shown side-on while the camera lags. No clipping into buildings while riding; the clipping (sky-shepherd-21) happened on foot after leaving buildings. |
| Damage | One hit for 3 (of 125) while mounted at 385 s; no crash or skid recorded on the ride. |
| Traffic | Wool Carts (covered wagons) on the village road honk often (16 horn events); one ran over a Thistle Hopper. |

**What the fights cost (difficulty, relaxed):** 0 deaths in 456 s. No fight was looked for, but two came to the player: a Thistle Hopper telegraphed and hit for 3 at 241 s, and another hit for 3 while riding at 385 s, 6 of 125 health in all. The report counts 12 enemy telegraphs and 12 enemy attacks. One hopper died to the crook (one 12-damage swing) and one to a Wool Cart. Cheap in health, but a "no fighting" game hits the shepherd on the main path and the tutorial teaches the swing (sky-shepherd-02, -25).

**Not seen in this pass:** Rook, Dot and every escort; Petal Shrine and the shrines; Windmill Reach, Mistpine Isle and Storm Crown; Fix the Sails (#39 on accept); the Gust Sprites' defeat stage; the Wind Road Race doorway (#91) and Tamsin's Bun Run; Cloudhorn; the bells, the storm, the boss and whether the game ends (#33); the ending choice; night.

#### Pass 2: stitched, every mission from botplay's saved start

TODO (pass 2): the stitched run (each mission from `states/`, tour mode) follows; it will cover the missions pass 1 did not reach, in particular Fix the Sails, the race start at Pip's Mill, the finale and Rumble.

#### Pass 3: a longer continuous run

TODO (pass 3): a continuous run with a larger budget, if one is made, to see the story order, the ride lengths between districts and night as a person meets them.

## Issues

Severity: **blocker** (cannot finish, or the game is not what was asked for at all), **major** (a person would likely stop, or a main promise is broken), **minor** (noticed, worked around), **polish**.
Area: sim, worldgen, verify, pipeline, runtime, assets, web, server.

### sky-shepherd-01: Calming the storm does not end the game; you must then beat Rumble in a fight
- **GitHub:** [#33](https://github.com/tomavia-game/gen_engine/issues/33)
- **Severity / area:** blocker / pipeline (and verify)
- **Evidence:** `spec.win = { kind: "boss", ref: "rumble", text: "You defeated Rumble and calmed the storm on Storm Crown..." }`. The finale `calm_the_storm_crown` has no defeat stage: reach Thunder Peak, activate `calm_bell_a` x3, survive 30 s, rewards `[]`. After the bot finished it, the sim state was `mode: "playing"`, `area: storm_crown`, boss `rumble` at 672 HP with flags Hostile, Flying, Elite, and the guide `{"instruction":"Defeat Rumble at Storm Crown.","how":"Hit it with {attack}. Keep moving with {move} so you are hard to hit."}`. Rumble's phases: ring, rain, summon; then wall, laser sweep, ring. The OpenBot, sent at the boss, died at 30% boss health in phase 2 and respawned at Home Fold, the opposite corner of the map from Storm Crown. The intro line also says "Defeat Rumble at Storm Crown to calm the storm", and the goal on the title screen is "Defeat Rumble at Storm Crown."
- **Reproduce:** game `mzx2mip3axz69yff`, seed 1719460051. Load `study-runs/a/sky-shepherd/states/calm_the_storm_crown-3.json` (the survive stage), wait 30 s and read `state.mode` and `state.guide`. In Node: chain the story with `playMission` and read the sim after the finale.
- **Expected:** a cozy game whose prompt ends "calm the thunder spirit" is won by the finale mission (the bells and the storm), with no fight; or, if there is a boss, the finale's last stage is that boss and the creator asked for combat.
- **First guess at the cause:** the skeleton model wrote `win.kind: "boss"` and compile kept it. `packages/pipeline/src/compile/compile.ts` (win and lose, around line 768) only points an open world's win at its finale when the model wrote kind `quest`; a model-written `boss` win stays even when the finale mission does not fight that boss and the sheet said `combat: none`. The ladder's `plainFinale` ("go to the boss's place, defeat the boss") would have made the fight explicit, but it only runs when the finale fails.
- **Why the build did not catch it:** the open-world playtest counts a mission as passed when its quest is `done` (`playMission` in `packages/verify/src/dynamic/open/playtest.ts`: "Finishing the finale wins the game; that is the mission passing"), which is not true here; nothing checks `state.mode === "won"` after the finale. The static plan solver (`packages/verify/src/open/plan.ts`) treats the boss as beatable on paper. No check ties `win.kind: boss` to a defeat stage in the finale, or a peaceful sheet to a win without a fight.
- **Real player (pass 1):** Not reached (the run ended in act 1). The title screen and the first intro card already state the goal as "Defeat Rumble at Storm Crown." (`002`, `003`), and the What now sheet repeats it (`010`).

### sky-shepherd-02: The "no fighting" game has fighting
- **GitHub:** [#43](https://github.com/tomavia-game/gen_engine/issues/43), [#48](https://github.com/tomavia-game/gen_engine/issues/48)
- **Severity / area:** major / pipeline
- **Evidence:** sheet `combat: none`, brief checklist `c_uses_weapon_kind_none` "No fighting: Juniper carries only the Shepherd's Crook and never attacks." Shipped: `weapons[0] = { id: "shepherds_crook", kind: "melee_swing", damage: 2 }` drawn as `wpn_steel_shortsword` (a steel sword, [img](img/sky-shepherd-01-cast.webp)); stage "Defeat the 2 Gust Sprites at the Great Windmill" (`defeat gust_sprite x2`) while Pip says "Dodge the Gust Sprites!"; enemies in Blossom Terraces, Windmill Reach, Mistpine Isle and Storm Crown (Thistle Hopper, Gust Sprite, Storm Wisp, Hail Cloud lobbing ice, Spark Puff turrets); `open.life.companions` Barley and Dot with `role: "fighter"`; prey animals (hare, quail, boar) whose meat drops only when they are killed; the boss fight of sky-shepherd-01. `Job.changes` line 1 says only "Cut to make the game playable: No fighting: ...".
- **Reproduce:** read `bundle.json` `.spec.weapons`, `.spec.quests[5].stages[1]`, `.spec.regions[*].enemies`, `.spec.open.life.companions`.
- **Expected:** a peaceful game: the crook herds and does not hurt; hazards are dodged; no defeat stages; companions are followers.
- **First guess at the cause:** the authored game had the crook as kind `none` (the checklist passed on it, which is why `creatorChanges` in `packages/pipeline/src/stages/changes.ts` reports the entry as cut). A repair then ran `weaponFix` (`packages/pipeline/src/stages/fixes.ts`: "The player must defeat something but holds nothing that hurts: give the primary weapon a plain swing"), from `staticCodeFix` on `player.cannot_damage` or `softerFix`/the boss class in `packages/pipeline/src/stages/repair.ts`. The real fault is upstream: the skeleton wrote a boss win and a defeat stage for a `combat: none` game, and the repair resolved the contradiction by arming the player instead of removing the fight. The authored spec is not stored in the bundle, so which step added the defeat stage is not confirmed.
- **Why the build did not catch it:** `checklist.fail` never blocks (sky-shepherd-03). Nothing checks `combat: none` against defeat stages, a boss win or weapons that damage.
- **Real player (pass 1):** Confirmed on screen. The control list offers "Attack J or LMB" (`010`); the hint "Press J to swing Shepherd's Crook." showed at 225 s; Thistle Hoppers (purple blobs) wait beside the main path in the Blossom Terraces, one telegraphed ("!") and hit Juniper for 3 at 241 s, another for 3 at 385 s while she rode; the script's crook killed one with a single 12-damage swing, and a passing Wool Cart killed the other (`045`–`051`). ![a hopper attacks](img/sky-shepherd-07-hopper-floorboards.webp)

### sky-shepherd-03: The game shipped with a verify error
- **GitHub:** [#49](https://github.com/tomavia-game/gen_engine/issues/49)
- **Severity / area:** major / pipeline
- **Evidence:** `verify()` on the shipped spec, static and full: `error checklist.fail brief.checklist[2]: Brief requirement "No fighting: ..." is not met: 0 none weapon the player can uses (need 1).` (also note the message's grammar, "can uses").
- **Reproduce:** `node_modules/.bin/tsx scripts/study/inspect.ts study-runs/a/sky-shepherd` (or `verify(spec)` on the bundle).
- **Expected:** a requirement the brief wrote from the creator's own words ("gentle", sheet "No fighting") either holds in the shipped game or the build fails or asks; at least the creator is told plainly ("the game now has fighting").
- **First guess at the cause:** by design. `blocking()` in `packages/pipeline/src/stages/fixes.ts` excludes `checklist.fail` ("Checklist misses are design goals, reported but never blocking"), every repair loop in `repair.ts` skips it (`i.code !== "checklist.fail"`), and `finishResult` relabels the remaining ones as warnings before the verdict (`repair.ts`, `if (i.severity === "error" && i.code === "checklist.fail") i.severity = "warn"`). A checklist entry that comes from a sheet answer (combat none) is not a soft design goal.
- **Why the build did not catch it:** it saw it and let it through; the only trace is line 1 of `Job.changes`.
- **Real player (pass 1):** Not visible in play.

### sky-shepherd-04: No sky islands, rope bridges or wind roads: one continuous ground
- **GitHub:** [#44](https://github.com/tomavia-game/gen_engine/issues/44)
- **Severity / area:** major / worldgen (and pipeline)
- **Evidence:** `buildWorld(spec, 1719460051)`: area `open` 320 x 320, four districts as quadrants (`meadowfold` {144,144,172,172}, `blossom_terraces` {4,152,164,164}, `windmill_reach` {144,4,172,164}, `mistpine_isle` {4,4,164,164}); tile census: floor 91,337, wall 7,757, path 1,300, roof 2,006, no void or water; reach 89,924 tiles with every gate closed, 89,925 with gates open. The only gate in the whole world is the Wind Chime door to Storm Crown. "Long Rope Bridge" is a landmark drawn with `obj_moving_platform_wood` (a plank bench, [img](img/sky-shepherd-02-enemies-props.webp)); roads are 156 path, 7 street and 8 avenue edges. Text that promises islands: the tagline, synopsis ("rides woolly sky-goats between floating islands"), Granny ("The bridge sways, so ride slow"), the Goat Hop Charm ("Lets you vault over island gaps"; there are none), Pip ("hop gaps with the Goat Hop Charm"). The title card shows floating islands, a stone bridge and wind streams.
- **Reproduce:** `buildWorld` on the bundle's spec and seed; count tiles and reach (inspect.md "World").
- **Expected:** islands separated by sky, crossed by bridges and wind roads, or, if the generator cannot make them, the creator told before the build ("the islands will be districts of one land").
- **First guess at the cause:** the open-world generator (`packages/worldgen/src/open/`) has no island or chasm layout at all (no file there mentions an island); the `sky_islands` biome only changes textures and props. The pipeline accepts the prompt's islands into names and text without a check that the world can show them.
- **Why the build did not catch it:** no check compares the prompt's geography with the built world; the checklist had `min_regions` 5 and a `manual` "tame and ride sky-goats" entry, which always passes.
- **Real player (pass 1):** Confirmed on screen. Every outdoor frame (`005`–`007`, `017`–`027`, `043`–`067`) is one flat plain to a hazy horizon: a village of red-tiled houses on dirt roads with zebra crossings, orange floorboard ground (sky-shepherd-26), green meadow with sunflowers. No edge, gap, cloud below or island anywhere. At the Long Rope Bridge marker (401 s, `065`) there is a low grey wall and a pale building, no bridge; the toast "Discovered Long Rope Bridge" is the only sign of it.

### sky-shepherd-05: The sky-goats you ride are horses, and Barley the goat is an old king
- **GitHub:** [#57](https://github.com/tomavia-game/gen_engine/issues/57), [#58](https://github.com/tomavia-game/gen_engine/issues/58), [#61](https://github.com/tomavia-game/gen_engine/issues/61), [#62](https://github.com/tomavia-game/gen_engine/issues/62)
- **Severity / area:** major / assets (and pipeline)
- **Evidence:** asset table: `vehicle:bramble` (cream woolly sky-goat) and `vehicle:cloudhorn` (large grey-blue woolly sky-goat) are `veh_brown_horse` and `veh_grey_horse`; `vehicle:breeze_skiff` (wooden skimmer with a sail) is `veh_hover_bike`; `npc:barley` ("ally, Juniper's first sky-goat") is `npc_king` (a crowned old man in a cape); `npc:dot` (the smallest lamb) is `npc_sheep_farmer` (a sheep villager in a shawl, acceptable); Rumble is `npc_ghost_lady` as a person and `bos_shadow_lord` (a towering horned shadow lord) as the boss, two looks for one spirit, neither a storm. Pictures checked in `library/`: [img/sky-shepherd-01-cast.webp](img/sky-shepherd-01-cast.webp). The library has no goat mount (mounts are `veh_brown_horse`, `veh_grey_horse`, `veh_riding_lizard`); it has goats as creatures (`crt_white_goat`, `crt_mountain_goat`), a `bos_storm_roc` and a `chr_spirit_wisp` (the inspect table's best text match for Rumble, 6.2 against 1.0).
- **Reproduce:** `study-runs/a/sky-shepherd/assets.json` slots; the files in `library/vehicle/`, `library/character/`, `library/boss/`.
- **Expected:** the main fantasy of the prompt (riding giant woolly goats) is drawn as goats; a goat character is a goat; one character has one look.
- **First guess at the cause:** the library lacks a goat mount, and with zero images generated for entities (only the title card), the nearest mount was used. Barley: the skeleton made the first sky-goat an NPC rather than the mount, and the cast-slot rules (`figure.ts`) do not stop a human sprite for an animal character. Rumble: the person and the boss are separate slots matched separately. Custom sprites are meant for poor matches (`packages/pipeline/src/assets/resolve.ts`), but none were made.
- **Why the build did not catch it:** the asset table flags only `text < 2` or shared slots; the horses scored 2.5 and 4.9, Barley 3.1. No check asks whether a mount's picture is the animal its tags name.
- **Real player (pass 1):** Confirmed on screen. Bramble is a saddled brown horse (`005`, `024`, `062`–`067`), and the rider is not drawn on it (sky-shepherd-19). Barley is the crowned old king, standing next to the horse at Home Fold, and his portrait says "Bleat!" and "Snort." (`025`, `061`). The Wild Sky-Goats in the meadow are small white farm goats (`045`–`047`), not giant woolly ones. ![riderless horse](img/sky-shepherd-03-riderless-goat.webp)

### sky-shepherd-06: A "Talk to ..." stage passes on the spot if you ever talked to that person
- **GitHub:** [#39](https://github.com/tomavia-game/gen_engine/issues/39)
- **Severity / area:** major / sim
- **Evidence:** bot log, Fix the Sails: `[276.8s] quest pips_mill started ... advanced: Collect 3 Wool Tufts (3 of 3) ... advanced: Talk to Pip ... quest pips_mill done` in one tick. Dot in the Mist: the last stage "Talk to Old Moss at the Moss Shrine" was never active, so the Wind Chime (the key to the finale) is handed over with no conversation. Three Bells Ringing stage 3 (Granny) and Old Moss Listens stages 1 to 2 the same. `packages/sim/src/logic/quests.ts`: `talk: { progress: (g, o) => (g.d.talked.includes(o.ref) ? 1 : 0) }`, and `g.d.talked` (`logic/dialogue.ts`) is a list of everyone ever talked to, never reset per stage.
- **Reproduce:** load `states/dot_in_the_mist-3.json`, finish the escort, watch the quest complete without Old Moss being spoken to.
- **Expected:** a talk stage needs a conversation after the stage begins (as `activate` counts from the stage start when it repeats an object, `repeatedActivate`). Story missions end on the person who sent you.
- **First guess at the cause:** the `talk` objective is "has talked to X ever", fine for a regional game's first meeting, wrong for an open-world mission that returns to its giver. Confirmed in code.
- **Why the build did not catch it:** the mission bot counts "done" however fast; `botplay.md` lists "stages never seen active" but nothing in verify treats a stage satisfied before the player does anything as a fault.
- **Real player (pass 1):** Not reached for the cases named (Fix the Sails, Dot in the Mist). In "A Goat Named Barley" step 1 "Talk to Granny Wren" passed 0.4 s after the offer was accepted (`014`, `015`), which is right for a giver's own first step.

### sky-shepherd-07: Taming is muddled: the tame stage tames a sheep, and you already own the goat
- **GitHub:** [#82](https://github.com/tomavia-game/gen_engine/issues/82)
- **Severity / area:** minor / pipeline
- **Evidence:** "A Goat Named Barley": "Feed it to Barley to tame your first sky-goat"; stage 4 text "Tame an animal" (`tame`, empty ref), engine instruction "Tame a Cloud Sheep in the Blossom Terraces: feed it Clover Bundle." The mission's reward `give_vehicle bramble`, but `open.startVehicle` is already `bramble`. The call afterwards: "Now ride Barley to the Long Rope Bridge" (Barley is an NPC; the mount is Bramble). The creature `wild_sky_goat` (kind `steed`, `vehicle: bramble`) exists and nothing asks for it. Granny: "Buy a Clover Bundle there"; Tamsin gives it free, and the player starts with 2.
- **Reproduce:** `quests[0]`, `open.startVehicle`, `creatures[6]`, Granny's and Tamsin's dialogue.
- **Expected:** "Tame the Wild Sky-Goat in the Blossom Terraces: feed it a Clover Bundle", and that goat becomes the ride; no mount before that.
- **First guess at the cause:** the skeleton wrote a `tame` objective with no ref and a start vehicle at once; compile does not resolve the empty ref to the steed the mission names (the sim picks the first tameable creature). Guess.
- **Why the build did not catch it:** `text.no_verb` fired on "Tame an animal" for the wrong reason (sky-shepherd-17); nothing checks that a tame stage names a steed when the story says the tamed animal is the ride.
- **Real player (pass 1):** Confirmed. The step read "Tame a Cloud Sheep in the Blossom Terraces: feed it Clover Bundle." while Tamsin says "Hold out the clover to a wild goat" (`034`); Wild Sky-Goats graze in the same field and nothing points at them (`045`–`047`). The sheep was tamed at 238.1 s (toast: it "stays here and gives Wool Tufts once a day"), the mission passed, its reward named "The Bramble" which stood saddled at Home Fold from the start (`013`, `024`), and Granny's call said "Now ride Barley" (`051`). Granny's "Buy a Clover Bundle" (`012`) was followed by two free bundles (4 in the quick slot).

### sky-shepherd-08: Fix the Sails asks for "3 Wool Tufts at Storm Crown", which the player already has
- **GitHub:** [#76](https://github.com/tomavia-game/gen_engine/issues/76), [#83](https://github.com/tomavia-game/gen_engine/issues/83)
- **Severity / area:** minor / pipeline
- **Evidence:** stage 2 "Find 3 Wool Tufts at Storm Crown" (`collect wool_tufts x3`, `spawn_item wool_tufts 3 at great_windmill`): Storm Crown is the locked finale arena; the tufts lie at the Great Windmill. Wool Tufts are also the currency (`progression.currency`), and the player holds 3 from Granny's first stage and 120 to 1,000 from each mission reward (224 when the mission starts in the bot's chain), so the stage is satisfied at once (sky-shepherd-06). The bot's instruction read "Collect Wool Tufts from your Cloud Sheep in Pip's Mill in Windmill Reach." The Goat Hop Charm is given twice (stage 3 and rewards).
- **Reproduce:** `quests[5]`; bot log of `pips_mill`.
- **Expected:** a stage that asks for something the player has to go and get, at the place it says.
- **First guess at the cause:** the ladder's caught-only rule (`simplify` in `packages/pipeline/src/stages/open-ladder.ts`) put the tufts at the Great Windmill; the line was then rewritten by the text pass (`text/templates.ts` `collect`), whose place for the item does not come from the stage's `spawn_item` (guess). A `collect` of the currency itself is accepted by compile.
- **Why the build did not catch it:** no check for a collect stage of the currency or of an item already held, or for a stage line naming a place other than the target's.
- **Real player (pass 1):** Not reached.

### sky-shepherd-09: "Drive to" for a goat you ride
- **GitHub:** [#90](https://github.com/tomavia-game/gen_engine/issues/90)
- **Severity / area:** minor / sim (and pipeline)
- **Evidence:** stage lines "Drive to the Long Rope Bridge in the Blossom Terraces", "Drive to Home Fold in Meadowfold", "Drive to Pip's Mill in Windmill Reach"; engine instructions "Drive to the Long Rope Bridge in the Blossom Terraces. Get in a vehicle first."; dialogue (Granny "Drive to the Long Rope Bridge", Pip "Drive to Pip's Mill", "Drive to the Great Windmill"). Every vehicle in reach is a `mount` or a `cart`.
- **Reproduce:** inspect.md stage tables; `quests[1].stages[0]`.
- **Expected:** "Ride Bramble to the Long Rope Bridge" (the guide already says "Get on the Bramble" for mounts, so it knows).
- **First guess at the cause:** `drive()` in `packages/sim/src/open/missions/describe.ts` always writes "Drive"; `packages/pipeline/src/text/open.ts` and `compile/open/missions.ts` (`case "drive": return \`Drive to ${to}\``) the same. The drive stages came from the ladder turning escorts into drives (`simplify`, "escort became a drive"), so a model-written "Ride" line was replaced.
- **Why the build did not catch it:** `plainTextIssues` has no verb-against-vehicle-kind rule.
- **Real player (pass 1):** Confirmed on screen: Granny "Drive to the Long Rope Bridge in the Blossom Terraces." (`055`), the offer card and tracker "Drive to the Long Rope Bridge ... Get in a vehicle first." (`056`–`059`) next to the engine's own "Get on the Bramble at Home Fold" (`060`) and the tip "Hold Shift to gallop" (`063`), which are right. The speed card in km/h adds to it (sky-shepherd-27).

### sky-shepherd-10: "Ring the 3 Calm Bells" is one bell rung three times
- **GitHub:** [#84](https://github.com/tomavia-game/gen_engine/issues/84)
- **Severity / area:** minor / pipeline
- **Evidence:** finale stage 2 `activate calm_bell_a x3`; engine "Use the First Calm Bell at Storm Crown (0 of 3)". `calm_bell_b` and `calm_bell_c` (gated on the first and second) are never needed. The bot pressed the first bell three times in 1.3 s. The rule `crown_first_bell` shows "Rumble roars. Ring the other 2 Calm Bells." while the guide keeps pointing at the first bell. The mission description says "use the First Calm Bell at the Calm Bells, then survive until the end".
- **Reproduce:** `states/calm_the_storm_crown-2.json`; press Interact three times at the first bell.
- **Expected:** three bells, each rung once, in order (three stages, or an objective over the three objects).
- **First guess at the cause:** the model, or the ladder's merge of three activate stages, wrote one object with n 3; `OBJECTIVE_IMPLS.activate` counts uses of that one object (`g.d.used[ref]`), so pressing it again counts. Guess about which step wrote it (the authored spec is not stored).
- **Why the build did not catch it:** no check for `activate` with n greater than 1 on a single switch while sibling objects exist.
- **Real player (pass 1):** Not reached.

### sky-shepherd-11: Lamb Bells open nothing, and the lost lambs are one lamb
- **GitHub:** [#41](https://github.com/tomavia-game/gen_engine/issues/41)
- **Severity / area:** minor / pipeline
- **Evidence:** text: Meadowfold sign "3 Lamb Bells open Windmill Reach", Lamb Bell item "Gather 3 to open Windmill Reach and 6 to open Mistpine Isle", toasts "The wind road to Windmill Reach is open" and "Mistpine Isle is open", synopsis "earn Lamb Bells to open new islands", the brief's twist "returned lambs open the wind roads". Built: no district connection has a gate except Storm Crown (inspect "Districts"), and verify warns that the flags these set (`windmill_road_open`, `windmill_reach_open`, `mistpine_open`, `lambs_home_six`, `storm_crown_open`) are never read. Lambs: Dot is escorted home in "Over the Long Rope Bridge", again in "Three Bells Ringing" ("Herd two more lambs"), escorted again in "Wind Road Roundup", then kidnapped and rescued. The player ends with 10 Lamb Bells and 15 more lie in stashes.
- **Reproduce:** inspect.md "Districts" and "Regions"; `rules[0..1]`.
- **Expected:** bells that open districts as the text says (the `openworld-layout` skill: seal one district per act), and several lambs to find.
- **First guess at the cause:** the skeleton wrote flag gates as rules and toasts but not as `connections[].gate`; compile does not connect a rule's flag to a district crossing. Guess.
- **Why the build did not catch it:** `flag.unused` is a warning; no check compares "X opens Y" text with real gates.
- **Real player (pass 1):** The HUD chip "Lamb Bell 0 / 15" is on screen from the first frame; no bell was found in pass 1. The synopsis on the title promises bells that "open new islands" (`002`).

### sky-shepherd-12: Lines that name the wrong place, a cut stage, or things that are not there
- **GitHub:** [#50](https://github.com/tomavia-game/gen_engine/issues/50), [#70](https://github.com/tomavia-game/gen_engine/issues/70), [#72](https://github.com/tomavia-game/gen_engine/issues/72), [#76](https://github.com/tomavia-game/gen_engine/issues/76)
- **Severity / area:** minor / pipeline
- **Evidence:**
  - "Talk to Rook at the Long Rope Bridge"; Rook stands at the Petal Shrine (engine: "Talk to Rook at Petal Shrine").
  - "Talk to Dot in Rook's pen on Mistpine Isle": there is no pen (engine: "at Moss Shrine").
  - "Talk to Old Moss at the Moss Shrine": he is in the Hermit's Hut (engine).
  - Old Moss: "Escape the pursuit first. Rook's Storm Wisps are after you." The escape stage was cut by the ladder.
  - Dot (on Mistpine Isle, during her rescue): "Talk to Old Moss at Hermit's Hut ... Then take me home." The stage takes her to the Moss Shrine.
  - Rumble, as a person, in the third person: "Rumble waits here at Storm Crown. Be ready. Storm Wisps chase you, small one." (the template in `text/templates.ts` for a boss region's NPC).
  - Rook: "I got to the other bells before you." (mood, no instruction).
  - Goal and intro "Defeat Rumble at Storm Crown"; win text "You defeated Rumble", in a story whose every other line says calm, soothe, lonely.
  - Old Moss teaches `climb` ("you learn to climb the misty ledges"); the world has 0 climbs and 0 walkable roofs.
  - Climbing Gloves, Magnet Bell and Swift Boots are described as abilities and upgrades but nothing gives them (verify `item.unobtainable`); Roast Hare, Roast Quail, Boar Roast and Fried Egg: "Cook it at a campfire", but there is no campfire, no cooking and no hunger (`open.needs` absent).
  - Pip: "Hurry, Shepherd Juniper!", "Quick, Shepherd Juniper!" in a relaxed game with no timer on those missions.
  - Mill Worker bystanders have `regions: []` (they do appear in play; see the real-player line below).
- **Reproduce:** inspect.md "Conversations", "Items", stage tables.
- **Expected:** every line names the place the guide points at, and nothing is promised that the game does not have.
- **First guess at the cause:** `refreshText`/`reconcileQuests` (`packages/pipeline/src/text/final.ts`) rewrite quest lines after the ladder but not every dialogue line that mentions a cut stage; stage lines keep the model's place where the engine's target differs. Guess.
- **Why the build did not catch it:** `plainTextIssues` checks form, not whether a line's place matches the stage's target or names a stage that no longer exists.
- **Real player (pass 1):** Partly seen. The tracker shows the engine's line "Talk to Rook at Petal Shrine", so the model's "at the Long Rope Bridge" is not shown in the tracker; it is in the mission description on the offer card (`056`). Correction: the Mill Worker does appear, as a baker walking the village road (`025`, `031`); `regions: []` does not keep him out.

### sky-shepherd-13: The ending choice is hidden, and two Rumbles stand on Storm Crown
- **GitHub:** [#40](https://github.com/tomavia-game/gen_engine/issues/40)
- **Severity / area:** minor / pipeline
- **Evidence:** endings `guardian_of_the_herds` (needs flag `chose_rumble_stays`) and `clear_blue_skies` (default). The flag is set only in Rumble's (the NPC's) `after` node, offered once `calm_the_storm_crown` is done, which is while the boss Rumble is still fighting (sky-shepherd-01); the NPC `rumble` stood at (26.5, 53.5) and the boss at (30.5, 18.5) in the same arena. Rules `crown_guardian_end` and `crown_sleep_end` test flags `chose_guardian` and `chose_sleep`, which nothing sets (verify `flag.never_set`), so their toasts never show. Nothing tells the player there is a choice to make.
- **Reproduce:** `open.story.endings`, `rules[3..4]`, `dialogues[8]`.
- **Expected:** the choice offered as the finale's last stage, then the ending.
- **First guess at the cause:** the skeleton split Rumble into a boss and an NPC and put the choice after the win; compile does not reconcile choice flags with rule flags of different names.
- **Why the build did not catch it:** `flag.never_set` is a warning; the `has_choice` checklist entry passes because a choice exists somewhere.
- **Real player (pass 1):** Not reached.

### sky-shepherd-14: Wind Road Race: riding past Pip's Mill takes you inside
- **GitHub:** [#91](https://github.com/tomavia-game/gen_engine/issues/91)
- **Severity / area:** minor / sim (and worldgen, verify)
- **Evidence:** the race gives Cloudhorn at Pip's Mill (`give_vehicle cloudhorn at pips_mill`); the mill is a 4 x 3 building at (237, 139) with its door at x 238.5 to 240.5, y 142 to 143.4; checkpoint 1 is at (233, 141), west, past the door. Guide trace: `3.25 s open me=240,143 drv=true` then `3.50 s int_pips_mill me=9,11 drv=false`: riding the goat over the doorway put the rider inside the mill on foot. The bot did this about 150 times in 210 s and failed twice on "Time ran out."
- **Reproduce:** `node_modules/.bin/tsx` with a bot on `a2_wind_road_race` from `states/a2_wind_road_race.json`; or in the player: take the race, ride straight west.
- **Expected:** a rider does not enter a building by passing its door (a person on a mount stays on it), and a race does not start on a doorstep.
- **First guess at the cause:** the door exit (`to_int_pips_mill`) triggers for the player entity while mounted; the race's start is the POI's door point. Guess.
- **Why the build did not catch it:** activities are not part of the build's proof; the bot's failure is visible only in the study's bot run. A person may steer around it; to be checked in the real player.
- **Real player (pass 1):** Not reached. A related doorway trap was met on foot at Tamsin's Stall (sky-shepherd-20).

### sky-shepherd-15: The bot cannot deliver to Fennel, and side activities are not part of the build's proof
- **GitHub:** [#85](https://github.com/tomavia-game/gen_engine/issues/85)
- **Severity / area:** minor / verify
- **Evidence:** Tamsin's Bun Run: from 8.3 s the bot alternated `goal talk` (dismount, walk) and `goal go` (board Bramble) every 0.5 to 1.5 s, about 65 tiles from Fennel, until the 40 s timer ran out, twice. The guide's target gained and lost `entity` as Fennel was streamed in and out (`target.entity` 24, gone, 36, gone, 40), and `guideGoal` (`packages/verify/src/dynamic/open/director.ts`) turns a target with an NPC entity into a `talk` goal that is walked on foot (`travel(..., true)`), however far away. A person would ride to Fennel; the stage is probably fine.
- **Reproduce:** a bot on `a1_buns_for_tamsin` from `states/a1_buns_for_tamsin.json`, logging `state.guide` every 0.25 s.
- **Expected:** the bot rides to a distant NPC and dismounts only near them; the build plays each activity once.
- **First guess at the cause:** confirmed in code as above; the stream radius is where the flip happens (guess on the radius).
- **Why the build did not catch it:** the pipeline plays story missions and the finale only; both failing activities shipped unplayed.
- **Real player (pass 1):** Not applicable (a bot defect). Tamsin's Bun Run was offered in her dialogue ("Hear about the Bun Run", `035`) and not taken.

### sky-shepherd-16: Enemies and places drawn with the wrong pictures
- **GitHub:** [#55](https://github.com/tomavia-game/gen_engine/issues/55), [#56](https://github.com/tomavia-game/gen_engine/issues/56), [#59](https://github.com/tomavia-game/gen_engine/issues/59)
- **Severity / area:** minor / pipeline (asset choice; and assets)
- **Evidence ([img/sky-shepherd-02-enemies-props.webp](img/sky-shepherd-02-enemies-props.webp), checked in `library/`):** Thistle Hopper is `enm_alien_blob`, a purple space blob with antennae (biomes alien, space station), when `enm_moss_slime` scored 11.2 against 1.3; Storm Wisp, Hail Cloud and Spark Puff all use `enm_cloud_puff` (a good storm cloud, but three enemies look the same; the library has `enm_thunder_bird`); Cliff Quail is `crt_hover_ray` (a glowing alien manta); Pine Marten is `crt_bear_cub`; Home Fold is `obj_laser_gate_wood` (crystal posts with a laser beam); the Calm Bells are `obj_switch_wood` (levers); the Storm Crown way in, `poi_1`, is `prop_black_spire_gate` (a black spire with glowing orange cracks); Tamsin's Stall's POI is a pawn shop and the three hangouts are chrome neon diners; the village and sky roofs are `tex_city_roof`, the village pavement `tex_city_sidewalk`; Hermit's Hut is a pine tree.
- **Reproduce:** `assets.json` slots; inspect.md asset table.
- **Expected:** a cozy sky-farm set: a thistle creature, three distinct storm foes, real bells, a sheep pen.
- **First guess at the cause:** the small model's `asset_match` pick (`AssetJob.matchEntities` in `packages/pipeline/src/assets/resolve.ts`) is allowed to overrule a much better offline match (alien blob chosen for the `hopper` role); world slots for POI kinds (`poi:shop:village`, `poi:hangout:*`) fall back to city props when the biome has none.
- **Why the build did not catch it:** the asset flags are informational; no image was generated for a poor match.
- **Real player (pass 1):** Confirmed for the Thistle Hopper (purple space blob in the meadow, `045`–`051`) and Home Fold (two crystal laser-gate posts beside an outdoor quilt bed and a chest, `024`). Tamsin's Stall is drawn as a market stall in a house front, which fits; the pawn shop and diner props were not seen. Inside Wren's Cottage stands a log cabin (sky-shepherd-24). The Wool Cart is a covered wagon behind a horse, which fits.

### sky-shepherd-17: Two verify false alarms, and an economy with nothing to buy
- **GitHub:** [#86](https://github.com/tomavia-game/gen_engine/issues/86), [#115](https://github.com/tomavia-game/gen_engine/issues/115)
- **Severity / area:** polish / verify
- **Evidence:** `world.shop_unaffordable`: "tamsin sells clover_bundle for 20 wool_tufts, but the player never holds more than 1": in play Granny gives 3 in the first stage and mission rewards pay 120 (tier 2), 250 (tier 3) and 1,000 (finale); the bot held 1,205 at the end. The check (`packages/verify/src/dynamic/world.ts`) counts world pickups only, not open-world mission rewards or herd produce (Cloud Sheep give Wool Tufts). `text.no_verb`: "Tame an animal does not start with a verb": "Tame" is the verb (the line's fault is that it names no target). With 1,205 tufts and a shop that sells two items, money means nothing.
- **Expected:** the shop check counts mission currency rewards; the verb check knows "tame"; prices that matter.
- **First guess at the cause:** as above. **Why the build did not catch it:** these are the checks.
- **Real player (pass 1):** Seen. Tamsin's shop opens on the Sell tab ("Clover Bundle, sell one for 8") with 3 tufts in hand (`036`); after the first mission the player has 53, enough for the 20-tuft clover.

### sky-shepherd-18: The progress screen and Job.changes do not say what is happening or what changed
- **GitHub:** [#48](https://github.com/tomavia-game/gen_engine/issues/48), [#112](https://github.com/tomavia-game/gen_engine/issues/112)
- **Severity / area:** polish / server (and pipeline)
- **Evidence:** the timeline: "fill: Checking the game's text" stayed the first running stage from 06:58:50 to 07:00:57 while verify ("Playing the game") and repair ("Trying another world", "Simplifying a mission...") ran; `verify` never got a duration. `Job.changes` lines 2 to 7 list a mission's new stages but not what was taken out (an escort that became a drive, three bells that became one).
- **Expected:** the screen shows the latest running stage; each change says what was lost ("the escort of Dot became a ride to Home Fold").
- **First guess at the cause:** the stage list is shown in order with the first running stage as the label, and the fill stage is marked done only at the end; `creatorChanges` in `packages/pipeline/src/stages/changes.ts` prints `q.stages.map((s) => s.text)` of the new mission.
- **Why the build did not catch it:** not checked.
- **Real player (pass 1):** Not applicable to play.

### sky-shepherd-19: On the goat, the rider is not drawn: a saddled horse runs off with nobody on it
- **GitHub:** [#158](https://github.com/tomavia-game/gen_engine/issues/158); new (related to [#58](https://github.com/tomavia-game/gen_engine/issues/58))
- **Severity / area:** minor / runtime
- **Evidence:** pass 1, `062`–`067` (340–456 s): from the moment Juniper gets on the Bramble, the screen shows the library's `veh_brown_horse` with an empty saddle, seen from behind and side-on, and Juniper nowhere. In the "goat" fantasy of the prompt, riding is the one thing the player does most. ![riderless](img/sky-shepherd-03-riderless-goat.webp)
- **Reproduce:** game `mzx2mip3axz69yff`, fresh start or `states/over_the_long_rope_bridge-1.json`; walk to the Bramble at Home Fold, press E, ride.
- **Expected:** the player sits on the mount (a rider card on the saddle, or a mounted sprite), as on a bike or in the box-geometry fallback.
- **First guess at the cause:** `filterEntities` in `packages/runtime/src/render3d/open/OpenWorld3D.ts` drops the player's walker while `Flag.Driving` is set, and `render3d/open/vehicles.ts` draws a mount with directional art (`artFrames`) without a rider; the `rider` flag only reaches `buildVehicleGeometry`, the fallback used when there is no art. Partly confirmed in code. Library mounts are drawn "no rider" on purpose.
- **Why the build did not catch it:** the build's visual check was skipped for this game (no screenshots uploaded), and no runtime test draws a mounted player with mount art.

### sky-shepherd-20: Walking up to Tamsin walks you into the house behind her stall, where there is no wall, door or map to find the way out
- **GitHub:** [#159](https://github.com/tomavia-game/gen_engine/issues/159); same defect as [#144](https://github.com/tomavia-game/gen_engine/issues/144) for the inside (interiors look like yards, ordinary buildings have no minimap), related to [#148](https://github.com/tomavia-game/gen_engine/issues/148); new for the stall on a doorway
- **Severity / area:** minor / worldgen (and runtime)
- **Evidence:** pass 1: Tamsin's Stall (the shop POI at 230, 258) is built into the front of a generated house (`int_b13`) whose doorway is beside her. Going to Tamsin at 98.3 s and leaving her toward the terraces at 129.7 s, the player was taken inside twice (`028`, `038`). Inside: a painted orchard and houses, a lawn with benches, **no walls and no door**, a black minimap, "the way out 2 m" (`029`–`041`). The script stood at (5, 5.5) pressing forward into a bench for 53 s (stuck beat at 172.4 s, `041`). With nothing on screen to say which way is out, a person would lose time here too. ![inside int_b13](img/sky-shepherd-04-house-interior-stuck.webp)
- **Reproduce:** fresh start; follow the guide to Tamsin at Tamsin's Stall, then turn toward the Blossom Terraces.
- **Expected:** a shop's or giver's spot is not on another building's doorway; inside any building the walls and the door are drawn and the minimap shows the room.
- **First guess at the cause:** the open-world generator puts `explore.interiors` doors on generated houses (`packages/worldgen/src/open/`) without keeping them clear of a POI's NPC spot and approach. Guess. The interior look and the blank minimap are #144.
- **Why the build did not catch it:** the bots walk around doorways (`onDoorway` in the open bot) and never enter a building by mistake.

### sky-shepherd-21: After leaving a building, the chase camera is inside a roof or a wall
- **GitHub:** [#160](https://github.com/tomavia-game/gen_engine/issues/160); new (related to [#148](https://github.com/tomavia-game/gen_engine/issues/148), which is the camera inside small rooms)
- **Severity / area:** minor / runtime
- **Evidence:** pass 1: `022` (42 s, out of Wren's Cottage): the whole frame is red roof tile and a grey wall top; `042` (182.5 s, out of `int_b13`): red roof tile, with the prompt "Go in: walk through the door"; `043` (186 s): a red wall filling the lower half; `060` (320 s, out of Wren's Cottage again): a red wall. Each time it lasts a second or two of play, until the player walks away from the door. ![camera in the roof](img/sky-shepherd-05-camera-in-roof.webp)
- **Reproduce:** fresh start; go into Wren's Cottage and come out.
- **Expected:** the camera comes out on the street side of the door, clear of the building.
- **First guess at the cause:** on the change from an interior back to the open area, the rig (`packages/runtime/src/render3d/open/rig.ts`) puts the camera at its usual offset behind the player, who faces out of the door, so the camera lands inside the house; the rig does not pull in when a building is between it and the player. Guess.
- **Why the build did not catch it:** not checked; the visual check was skipped for this game.

### sky-shepherd-22: A bark's speech bubble grows to a quarter of the screen when the speaker is near the camera
- **GitHub:** [#161](https://github.com/tomavia-game/gen_engine/issues/161); new (ringside-couriers pass 1 saw a bubble run off the screen's edge)
- **Severity / area:** polish / runtime
- **Evidence:** `024`, `025` (60–66 s) and `061` (336 s): Barley's bark "Snort. Rook is near. I do not like it." is drawn in letters about 60 px high across the top of the frame, cut at the left edge, under a giant "!" job marker. ![giant bubble](img/sky-shepherd-06-giant-bark-bubble.webp)
- **Reproduce:** fresh start; walk past Barley at Home Fold with the chase camera.
- **Expected:** bubbles keep a readable, capped size and stay on screen.
- **First guess at the cause:** world-anchored bubbles and markers scale with distance from the camera without a cap. Guess.
- **Why the build did not catch it:** the DOM pass sees these as world sprites, not HUD boxes.

### sky-shepherd-23: Barley stands at the mount, so E to get on the Bramble talks to Barley instead
- **GitHub:** [#162](https://github.com/tomavia-game/gen_engine/issues/162); related to [#153](https://github.com/tomavia-game/gen_engine/issues/153) (a companion's prompts take the action keys)
- **Severity / area:** polish / runtime (and worldgen for the placement)
- **Evidence:** both times the player went to the Bramble at Home Fold, the first E opened Barley's lines ("Bleat! Head on to the Blossom Terraces next...", 66.3 s, `025`; "Head on to the Blossom Terraces, my shepherd. Rook is there. Snort.", 336.3 s, `061`); the guide had said "Get on the Bramble at Home Fold". Mounted at 340.2 s.
- **Expected:** the step's target takes E (the guide says to get on the goat), or the NPC does not stand on the mount.
- **First guess at the cause:** Barley's spot and the start vehicle's spot are both Home Fold, and Interact goes to the nearest interactable, a person before a vehicle. Guess.
- **Why the build did not catch it:** the bot steps to the far side of a target when a person is closer (`closerPerson` in the open bot).

### sky-shepherd-24: Inside Wren's Cottage stands a whole log cabin in an orchard
- **GitHub:** [#163](https://github.com/tomavia-game/gen_engine/issues/163); new (related to [#144](https://github.com/tomavia-game/gen_engine/issues/144) and to ringside-couriers' log-cabin safehouse slot)
- **Severity / area:** polish / pipeline
- **Evidence:** `009`–`016`, `054`–`059`: the interior of Granny's cottage shows a lawn, apple trees, maypoles and beer tables, and in the middle a two-storey log cabin with a porch: the safehouse object "Wren's Safe Bed" (tags "small cottage bed with patchwork quilt") drawn with `prop_log_cabin`. ![cabin inside](img/sky-shepherd-09-cabin-in-cottage.webp)
- **Expected:** a bed inside a cottage room.
- **First guess at the cause:** the object's look names `prop_log_cabin`, and the safehouse slot (`objtype:safehouse:*`) prefers building props, which suit a safehouse on the street but not one placed inside an interior. Guess.
- **Why the build did not catch it:** the asset table does not flag building-sized props placed in interiors.

### sky-shepherd-25: The tutorial teaches swinging the crook and eating for hunger, in a game with no fighting and no hunger; the taming food is the "eat" item
- **GitHub:** [#164](https://github.com/tomavia-game/gen_engine/issues/164); the attack hint belongs to [#43](https://github.com/tomavia-game/gen_engine/issues/43); the hunger hint is new
- **Severity / area:** minor / sim
- **Evidence:** `log.jsonl`: tick 6635 (112 s), on Tamsin's free Clover Bundles: "Eat Clover Bundle with F, or from your inventory. Food fills your hunger and heals a little." The quick slot (F) then holds the 4 Clover Bundles (`037` on), the very item the next step needs for taming. Tick 13501 (225 s): "Press J to swing Shepherd's Crook." The spec has no `open.needs`.
- **Expected:** no hunger hint without hunger; the item a tame step needs is not offered as a snack (a person pressing F would eat the only way to finish the mission); no attack lesson in a no-fighting game.
- **First guess at the cause:** `WILD_ITEM_KINDS.food.gain` in `packages/sim/src/open/wild/logic.ts` gives the hint in every open world, whether or not `open.needs` is on (confirmed in code). The clover is of kind `food` because the authoring schema has no "bait" kind. The attack hint comes from `packages/sim/src/guide/hints.ts` for the melee weapon that the repair added (#43).
- **Why the build did not catch it:** hints are not checked against the spec's systems.

### sky-shepherd-26: Meadowfold's open ground is wooden floorboards, meeting the meadow in long straight seams
- **GitHub:** [#165](https://github.com/tomavia-game/gen_engine/issues/165); related to [#59](https://github.com/tomavia-game/gen_engine/issues/59) (the tile set follows the wrong kind of place)
- **Severity / area:** minor / pipeline (world slots)
- **Evidence:** `044`–`053`: wide stretches between the village and the Blossom Terraces are orange plank flooring (`terrain:village:floor` = `tex_village_floor`, a wooden-floor texture: checked in `library/texture/village/`), with ruler-straight seams against the green meadow floor. From the chase camera it reads as a huge wooden deck. ![floorboards](img/sky-shepherd-07-hopper-floorboards.webp)
- **Expected:** grass, earth or cobbles outdoors; interior floors indoors; soft district edges.
- **First guess at the cause:** the open-world generator paints a district's open ground with its biome's `floor` material, and the village kit's `floor` is an indoor plank floor. The pipeline's world slots have no outdoor-ground slot for the village biome. Guess.
- **Why the build did not catch it:** no check that a district's ground texture is an outdoor one.

### sky-shepherd-27: The goat has a car's dashboard: km/h and a "Condition" bar
- **GitHub:** comment on [#90](https://github.com/tomavia-game/gen_engine/issues/90); new (the same wording family as [#90](https://github.com/tomavia-game/gen_engine/issues/90))
- **Severity / area:** polish / runtime
- **Evidence:** `062`–`067`: the vehicle card reads "Bramble · YOURS", a speedometer "0 / 18 / 33 km/h" and a "Condition" bar for a ridden animal.
- **Expected:** for a mount, something like a stamina or gallop bar and no km/h; "Condition" fits a cart, not a goat.
- **First guess at the cause:** `packages/runtime/src/ui/open/OpenHud.tsx` draws one vehicle card for every kind. Guess.
- **Why the build did not catch it:** not checked.

### sky-shepherd-28: HUD boxes overlap and cut their text
- **GitHub:** same defect as [#140](https://github.com/tomavia-game/gen_engine/issues/140) (and [#141](https://github.com/tomavia-game/gen_engine/issues/141) for cut lines)
- **Severity / area:** polish / runtime
- **Evidence:** the report's 4 DOM findings: the NEXT panel over the region banner "MEADOWFOLD: GRANNY WREN WAITS..." (`005`) and "BLOSSOM TERRACES: THREE LOST LAMBS..." (`045`); the "Act 1 of 3" chip drawn on every dialogue box and modal (`011`, 11 times); the THEN line "Over the Long Rope Bridge: Drive to the Long Rope Bridge..." cut with an ellipsis (`048`, 9 times).
- **Expected and cause:** as #140.

## What worked well

- Intake read a long prompt correctly and preselected every answer a person would have chosen (no fighting, relaxed, cozy, chase, open adventure, animals and companions); only the size was changed.
- The title card is lovely and on point: the shepherd, a huge woolly goat, a line of lambs with bells, floating islands with three bells on the storm peak.
- The text is plain and directive in most places: Granny's opening ("Reach Tamsin's Stall in Meadowfold and talk to Tamsin..."), the region banners, the item lines. Names are good and original (Woolwind, Meadowfold, Mistpine Isle, Rumble).
- The story chain is coherent and paced across three acts with calls between missions, a rival who comes round, and a choice of ending (even if hidden).
- All ten story missions were played through by the bot in one chain with no deaths, and the world check passed.
- Gust Sprite (`enm_wind_spirit`) and the Cloud Puff storm cloud are good fits; the Wild Sky-Goat, Cloud Sheep, Meadow Hare and Pine Boar creatures look like what they are.
- **In the real player (pass 1)** the opening reads well: title, two plain intro cards, a goal card, a NEXT panel with how and what comes next, six short tips, a clear What now sheet and pause menu, and an offer card that names the reward and the fail conditions. Granny Wren, Tamsin and the Cloud Sheep look like what they are. The taming toast says plainly what a tamed sheep does. The riding tip ("push where you want to go. Hold Shift to gallop") fits a mount. Fennel's bark "Guess what! The whole terrace is talking about your goat." is charming. No console errors, no failed requests, no black view after leaving a building.
- The Blossom Terraces at dusk, sunflowers and blossom trees with sheep and goats grazing (`066`, `067`), is the one place that looks like the cozy game the prompt asked for.

## Numbers

| Measure | Value |
|---|---|
| Bot: story missions passed | 10 of 10 in one chain (seed 1719460051); game not won after the finale (sky-shepherd-01) |
| Bot: side missions and activities | 1 of 3 (both activities failed twice on "Time ran out") |
| Bot: simulated minutes for the story | 9.9 (target length 30) |
| Bot: deaths | 0 in the story; 1 against Rumble after the finale (boss at 30%) |
| Real player: sim minutes played, share reached without an injected jump | pass 1: 7.6 min (456 s), all without an injected jump; 1 quest done, ending not reached (budget); 0 deaths, 6 of 125 health lost |
| Console errors / failed requests / HUD findings | 0 / 0 / 4 (panel over banner twice, act chip over dialogue, cut THEN line) |
| Issues: blocker / major / minor / polish | 1 / 5 / 15 / 7 (18 from part 1, 10 more from the real player, pass 1) |
