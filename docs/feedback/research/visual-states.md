# Visual states: damage, destruction and feedback in shipped games

Research note for stream B (visuals), deliverable 1 of [../streams/b-visuals.md](../streams/b-visuals.md). Written for the engineer who builds P3 to P6. It covers how games show damage and destruction in stages, the parts of an explosion and how long each lasts, fire and smoke that loop, feedback for the engine's other entity families, and how studios plan asset lists. It ends with ranked recommendations for gen_engine.

Mechanics and craft only. Games are named as sources of technique; nothing here proposes copying a game's art, names, characters or look.

## How this was researched, and how far to trust it

- Web search worked; fetching pages did not (the session's network policy blocks the hosts, for example `pcgamer.com` and `realtimevfx.com`). Every sourced claim below comes from search-result summaries of the named page, not from reading the full page. Numbers marked **[sourced]** appeared in those summaries. Treat them as one source's figure, not an industry standard.
- Numbers marked **[unsourced]** are working figures from general practice or arithmetic, written so an engineer has a starting value. Tune them on screen.
- Several useful sources are community and modding wikis. They describe how a game behaves (thresholds read from the game's data), not how its studio talked about it. They are labelled as such.

At 60 frames per second one frame is 16.7 ms. The open-world sim ticks at a fixed rate; the renderers interpolate. Durations below are in milliseconds of presentation time.

---

## 1. Vehicle damage and destruction in stages

### 1.1 The staged ladder: smoke colour as a health bar

The best-documented ladder is the one the 3D-era open-world city games use, read from game data by the multiplayer modding community. Vehicle health runs 0 to 1000 **[sourced: open.mp]**:

| Health (of 1000) | Share | What the player sees |
|---|---|---|
| above 650 | > 65% | nothing |
| 550 to 650 | 55 to 65% | white smoke from the engine ("running hot") |
| 390 to 550 | 39 to 55% | grey smoke |
| 250 to 390 | 25 to 39% | black smoke |
| below 250 | < 25% | the engine catches fire; the vehicle explodes "a few seconds later" unless repaired |

What to take from it:

- **Four distinct warnings before the blast**, and three of them are only a change of smoke colour. Colour is a cheap health bar that every camera can read.
- **Fire is the last warning, not damage decoration.** A community wiki puts it this way: engine fire signals imminent destruction, and fire from the fuel tank is "the final sign" **[sourced: GTA Fandom wiki, "Fire"]**. A flipped vehicle catches fire at the engine and then explodes **[sourced: same]**. Players learn "fire means get out".
- The same wiki notes that one series step "improved smoke from white, to a mix of white and black, to black", that is, the progression was made smoother over time **[sourced: GTA Fandom wiki, "Fire"]**. The Grand Theft Wiki's damage page says steam and smoke give "a gauge on how much damage a vehicle has before it is on fire" **[sourced]**.
- Some games tie the fuel tank to fire separately: shooting the fuel cap can set a car alight regardless of engine health **[sourced: GTA Fandom wiki; gta5-mods "Vehicle Explosion & Damage Control" changelog, which notes that in the base game an ignited fuel tank also sets the engine on fire]**.

The fuse length is never given as an exact number in the sources ("a few seconds"). gen_engine's `VEHICLE.wreckDelay` is 3 s, which sits inside that.

### 1.2 Top-down 2D: a wreck pointer per vehicle type

The second top-down city game in that series stores, per car type, **a wreck graphic number from 0 to 8, or 99 for "cannot wreck"** **[sourced: GTA2 STY graphics file format, gtamp.com]**. The wrecks themselves are separate entries ("Wreck 0" to "Wreck 9") implemented as technical vehicles whose only job is to replace a destroyed car in place **[sourced: gta.wiki "Wreck 2"; grandtheftwiki "Wreck"]**. A small fire sprite sits in the middle of a damaged car and grows with damage **[sourced: grandtheftwiki "Vehicle Damage"]**. Sprite edits (dents, broken glass) are stored as deltas painted onto the base sprite, up to 32 per sprite **[sourced: gtamp.com STY format]**.

What to take from it:

- **A handful of shared wreck sprites covers a whole fleet**: about ten wrecks for dozens of cars, chosen by size class. This is exactly the design's `vehicle:_wreck_<class>`.
- **"Cannot wreck" is an explicit value**, not an absence. In gen_engine terms: a waiver with a reason in the coverage table, never a silent gap.
- **Damage as overlays painted on the base sprite**, not separate full sprites per damage level. The runtime can do the same procedurally (soot blotches, broken-window darkening) without art.
- In a top-down view the wreck replaces the car **in place and in its heading**. A top-down sprite has one view and is rotated by the heading, so it cannot "turn on the spot". The defect in Heat Run comes from using a three-quarter picture in a world that needs a heading.

### 1.3 Isometric and three-quarter 2D

[unsourced] Isometric games with pre-rendered vehicles render every state in every direction they draw (commonly 8 or 16 directions), because a state picture that lacks directions breaks the moment the vehicle is not facing the one drawn view. Where a studio cannot afford directional wrecks it uses a generic rubble or burnt-patch sprite that has no heading at all (a pile, a crater), which reads from any angle. Either the wreck has every direction the live vehicle has, or it has no direction. The legacy single-view wreck in Heat Run is the one case that cannot work: it has one direction while the car it replaces has many.

### 1.4 The burnt hulk, the scorch mark, and cleanup

- **The hulk is scenery.** In one action series, destroyed vehicles "are not even actually programmed as vehicles and only serve as pieces of scenery" **[sourced: Just Cause Wiki, "Vehicle wrecks"]**. Same idea as the design's `anim: "dead"` entity: solid, not enterable, no logic.
- **Permanence sells the action.** Vlambeer's "The Art of Screenshake" talk adds effects one at a time to a plain shooter; "more permanence (smoke)" is one of the steps, after "bigger explosions" **[sourced: outline in the University of Bayreuth "GxD 10 Game Feel" handout]**. Things that stay (hulks, scorch, shells, bodies) tell the player the world remembers what they did.
- **How long hulks stay** is a cleanup setting, not a fixed rule. Garbage settings in one military sandbox's server mods put destroyed-vehicle lifetime at **2, 5, 15 and about 18 minutes**, with the timer reset while a player is near (one mod resets to 60% of the lifetime) **[sourced: Arma Reforger Workshop pages "Garbage Plus for PVE", "ARKA Garbage System" and others]**. Cleanup mods for the city game remove vehicles only once the player has moved away **and** broken line of sight, and explicitly never while the player is looking **[sourced: LCPDFR "Abandoned Vehicle Remover"]**.
- **Multi-part wrecks leak.** A player report notes that when a vehicle breaks into parts, only the main part despawns and the rest stays forever **[sourced: Steam Workshop comment]**. Debris that lands must have its own lifetime and cap; it must not hang off the hulk's lifetime.
- **Scorch decals are a capped pool with oldest-first eviction.** One engine forum describes a cap of **110 bullet-hole decals where, past the cap, the oldest have their remaining life cut by 10% per new decal**, so the last 10 fade quickly instead of popping **[sourced: Urho3D forum, "Performance issues with decals"]**. A student engine uses a **ring buffer of 512 decal quads** for bullet holes and scorch marks, overwriting the oldest **[sourced: UCSD CSE125 2026 group 2 docs]**. Godot and Unreal both expose a fade start and fade length per decal; zero for both means permanent **[sourced: Godot docs "Using decals"; Unreal docs "Decal materials"]**.

---

## 2. Anatomy of a readable explosion

### 2.1 The layers and their order

Most breakdowns agree on the same layers, differing in count. A stylised explosion breakdown on RealtimeVFX used **18 layers** grouped as shockwave, smoke, instant flash, burst ring, burst core and sparks **[sourced: RealtimeVFX forum, "Stylized frag launcher explosion breakdown"]**. In order:

| # | Layer | Starts | Lasts | Notes |
|---|---|---|---|---|
| 1 | Flash (core sprite and screen tint) | 0 ms | **2 to 3 frames, 33 to 50 ms** [sourced: RealtimeVFX breakdown] | Near-white, slightly warm. The shockwave layer underneath "serves as a background light filler for the flash" [sourced: same]. |
| 2 | Light (temporary point light) | 0 ms | peak at once, decay 300 to 500 ms [unsourced] | Lights the ground and nearby cars; at night this is most of the read. |
| 3 | Shock ring (ground-aligned) | 0 to 17 ms | 200 to 300 ms [unsourced] | Expands to about the damage radius, so it doubles as "this is how far it hurt". |
| 4 | Sparks | 0 ms | 0.5 to 1.5 s, fast, long and thin [sourced: gamedev.net "Make a particle explosion effect"] | Additive. Gravity on, so they arc. |
| 5 | Fireball (flipbook or layered sprites) | 17 to 33 ms | 400 to 700 ms [unsourced] | The main shape. Fast in, slow out. |
| 6 | Debris | 33 to 50 ms | flight 0.6 to 1.2 s, then rest and fade [unsourced] | Gravity, one or two bounces, by material. |
| 7 | Smoke | **2 to 4 frames after frame 1** [sourced: Roblox DevForum "Feedback on my explosion FX"] | 2 to 5 s [unsourced] | Slow-moving, growing; smoke "can hide seams between elements" [sourced: Motion Array 2D explosion guide]. |
| 8 | Scorch decal | 0 ms | 30 s to minutes, capped pool | Under everything; appears at full strength at once. |

Two craft rules that recur:

- **Timing first, looks second.** Studios block an explosion as moving points "just to get the timing and movement the way we want it", then add fire and smoke **[sourced: PC Gamer, "How great game explosions are made", quoting an effects artist on Just Cause 4]**. Much of the tuning time goes into timing, animation and colour so the explosion reads "both close up and at a distance" **[sourced: same]**.
- **Anticipation, climax, dissipation.** Riot's VFX style guide frames every effect in three stages: a brief wind-up, an impact with the most elements and the highest contrast, and a fade that is visible only briefly so it does not hide the next thing **[sourced: Riot Games, "League of Legends VFX Style Guide" (2017), via 80.lv "VFX staples: shape, colour and motion" and VFX Apprentice's summary]**. For a vehicle the wind-up is the 3 s fuse; the explosion itself is climax and dissipation.

Also from Riot's guide **[sourced]**: primary elements are high value, high contrast, clear silhouette, high opacity; secondary elements are lower value, blurrier, less opaque. **Avoid pure 0% and 100% values**, which read as UI or as the environment. For gen_engine: the flash should be warm near-white, not pure white; the darkest smoke around 15 to 20% value, not black.

A minimal version is legitimate: the gamedev.net tutorial notes an explosion can get by with only the flash and the flame and smoke emitters **[sourced]**. That is the low-quality fallback.

### 2.2 Explosion flipbooks: frames and playback

- Free and commercial explosion sheets cluster at **16 frames** (for example 256 x 256 px per frame in a 4 x 4 grid), with detailed packs at **32** and some at 50 **[sourced: OpenGameArt "Explosion sheet"; itch.io packs; Unity Asset Store "Game Explosions"]**. Suggested playback 25 to 60 fps **[sourced: OpenGameArt author note]**.
- Stylised games "typically cap grids at 4 x 4 (16 frames)" for memory **[sourced: VFX Apprentice, "What are flipbooks?"]**. Power-of-two sheets, 128 to 4096 px **[sourced: same]**.
- [unsourced] An **8-frame painted sheet** (the design's `fx_explosion_seq`) is enough for a stylised game if the frames are not played evenly: frame 1 (flash) for one tick, frames 2 to 4 (fireball) at about 60 ms each, frames 5 to 8 (smoke) at about 90 ms each, total about 560 ms. Uneven holds give "fast in, slow out" without more art. Scale the sprite up 10 to 20% across its life and add a slight random rotation per instance so two explosions never look identical.

### 2.3 Screen shake: trauma

The standard model is Squirrel Eiserloh's from "Math for Game Programmers: Juicing Your Cameras With Math" (GDC 2016, SMU Guildhall) **[sourced: GDC Vault session page; Game Developer, "Video: Sprucing up cameras with math"]**:

- Events add **trauma**, clamped to 0..1. Trauma decays linearly every frame.
- Shake amount is **trauma squared** (some use cubed), so small hits stay small and big ones stand out **[sourced: wikidocs summary of the talk; Bevy "2D screen shake" example; drhayes LÖVE gist]**.
- Offset and roll each = `maxOffset * shake * noise(t)` and `maxAngle * shake * noise(t)`, with **smooth noise (Perlin), not random per frame**, so the camera wobbles instead of jittering **[sourced: drhayes gist; gamejuice "Screen shake guide"]**.
- Bevy's example decays trauma at **0.5 per second** (full trauma lasts 2 s) **[sourced]**. gen_engine's camera already uses squared trauma and decays at 1.4 per second (`render3d/camera.ts`).
- Vlambeer's talk added shake and a **6 px camera kick** away from the shot direction **[sourced: Game Developer interview write-up]**: a directional kick reads better than a random shake for something with a source.

### 2.4 Hit-stop

- Smash Bros. freezes both fighters on a hit for a number of frames that grows with damage: a 15% hit gives **8 to 15 frames (133 to 250 ms)** depending on the game **[sourced: SmashWiki "Hitlag"]**. Characters vibrate during the freeze, horizontally on the ground, vertically in the air **[sourced: same]**. Sakurai describes hit-stop as the length of the pause plus the shake during it plus a per-move multiplier **[sourced: Source Gaming translation of Sakurai's Famitsu column vol. 490; wikidocs summary]**.
- A hit flash timer counts in update ticks, so the target stays white for the whole freeze **[sourced: coddy.tech "Hit stop"]**.
- For gen_engine: hit-stop pauses gameplay. The sim is deterministic and the bots verify it, so a renderer cannot pause it. **Hit-stop belongs in the sim or nowhere.** For explosions in a city open world, skip it: the explosion is not the player's hit, and freezing traffic would look like a stutter. Use flash and shake.

### 2.5 Sound layering

- An explosion is built from layers, each with a job: **a transient crack, a low body, mid-range mass, debris and a tail** **[sourced: Pixflow "Explosion sound effects: a complete guide"; Sonilo explosion guide]**. Commercial libraries ship explosions pre-split into "transient", "body" and "tail" **[sourced: Sound Armoury itch.io library]**.
- Sub energy around **40 to 120 Hz**, keyed to the onset; small blasts emphasise the snap with a short tail and little sub **[sourced: Pixflow]**.
- **Debris must match the visible materials** (metal clatter for a car, wood for crates), not turn into broadband hiss **[sourced: Sonilo]**. Outdoors tails are short and dry; streets and interiors are longer **[sourced: same]**.
- Randomise which layer variants combine, so each trigger sounds different from a few files **[sourced: A Sound Effect, "Procedural game sound design"; gamedev.net FMOD explosion tutorial, 7+ layers]**.
- Duck smaller sounds for a moment when an explosion plays so it dominates **[sourced: PC Gamer, Just Cause 4 audio]**.

[unsourced] For a synthesised engine: crack = a 20 to 40 ms noise burst, high-passed; thump = a sine sweep from about 90 Hz down to 40 Hz over 300 to 500 ms; debris = three to six short filtered clicks scattered 150 to 900 ms after the onset; tail = low-passed noise fading over 0.8 to 1.5 s.

---

## 3. Fire and smoke as looping states

### 3.1 Flipbook loops

- A **flipbook** plays frames in strict order and its last frame must blend into its first; a **sprite sheet** of random variants is better for breaking repetition in flames **[sourced: VFX Apprentice, "What are flipbooks?"]**. Pixel fire packs use 64 x 64 px frames, all looping **[sourced: Unity Asset Store "Pixel FX Fire"]**; photographic sets ship 6 x 6 or 8 x 8 flipbooks played additively **[sourced: CGHEVEN "Real fire flipbooks"]**. Unity Labs released CC0 fire, smoke and explosion flipbooks as reference **[sourced: Unity blog, "Free VFX image sequences and flipbooks"]**.
- [unsourced] A 6-frame flame loop (the design's `fx_fire_loop`) at **10 to 12 fps** reads as fire; faster looks like flicker, slower like a cartoon. Run two or three instances on one wreck with **different start frames and a 10% size difference**, so the loop is never seen in step.

### 3.2 Particle budgets on weak devices

- Budget **by how many effects can be on screen at once**, not per effect. A mobile VFX lead sets per-effect limits as low as **3 to 10 particles**, because a 100-particle effect triggered by 200 units is out of control **[sourced: PocketGamer.biz, "VFX optimisation in midcore games"]**.
- **Fewer, larger sprites** for smoke and fire: the same smoke cloud dropped **from 200 particles to 50** **[sourced: same]**. Larger sprites cost overdraw, so watch screen coverage, not only count.
- A richer texture (a flipbook) replaces sprite count: spawn fewer fire sprites and let the texture carry detail **[sourced: Unreal forum "Particle shader optimization"; Unreal 4.27 particle optimisation docs]**.
- Kill particles that come very close to the camera (they fill the screen in first person) **[sourced: Snap Lens Studio "VFX graph optimization"]**.

### 3.3 Reading from three cameras

- A camera-facing quad looks flat as soon as the camera moves around it; several overlapping animated sprites hide this **[sourced: Unity discussion "Keep particle effects looking 3D"]**.
- **Soft particles** fade a sprite's alpha where it meets the ground or a body, so smoke does not show a hard line where it cuts into the road **[sourced: Overgrowth devlog "Soft particles"; Umenhoffer et al., "Spherical billboards", Graphics Interface 2006]**.
- [unsourced] For gen_engine's three cameras:
  - **Overhead.** A camera-facing flame seen from above becomes a disc. Use **vertical-axis (cylindrical) billboards** for flames and smoke columns: they rotate around the up axis only and are seen side-on from the chase camera and foreshortened but still upright from overhead. Lean smoke slightly downwind so it shows as a streak from above. Shock rings and scorch marks lie flat on the ground.
  - **Chase.** The default: upright billboards read well. Keep the column above the hulk so it does not cover the player's car.
  - **First person.** Close smoke fills the screen. Fade smoke particles out within about 1.5 tiles of the camera, and cap a flash's screen tint lower (about half of the chase value).

---

## 4. Other state feedback worth copying

### 4.1 Breakable props, mined blocks, felled trees

- **Progress overlays, not new art per stage.** The best-known block game draws breaking progress as **10 crack overlay textures** (`destroy_stage_0` to `destroy_stage_9`) laid over any block **[sourced: Modrinth and CurseForge resource-pack pages]**; a bug report notes the last stage is never actually seen **[sourced: Mojang bug tracker MC-234739]**. One overlay set serves every block type.
- **Breakables hide rewards and react to everything.** The Diablo wiki describes destructibles as scenery that spells and attacks break, often hiding gold or items, and some (walls, chandeliers) damaging monsters when they fall **[sourced: Diablo Wiki, destructibles; Erin Catto, "Ragdolls" GDC 2012, which notes that destructible wagons and chandeliers are ragdolls]**.
- [unsourced] Stages for a prop with more than one hit: intact, cracked (after the first hit), broken (pieces fly, a stub or rubble stays). Debris by material: wood = planks and splinters, brown, light, bouncy; stone = chunks, grey, heavy, one short bounce; metal = panels, dark, ringing bounce; glass = shards, add-blended glints. What stays: a stump for a tree, a rubble decal for a crate or wall, nothing for a pot. Felled tree: tip over around the base over **600 to 900 ms** with ease-in (slow start, fast fall), a dust burst on impact, the trunk sinks or fades over 1 s, the stump stays.

### 4.2 Enemy and boss hurt and death

- **Hit flash:** pure white for **2 frames** at impact in one guide; a 6-frame counter (about 100 ms) in another; a 4-frame flash for crits **[sourced: freegamesprites "Game feel 2D combat juice tricks"; coddy.tech "Hit flash"; bugnet "How to implement a hit flash"]**. Keep it short so it punctuates the hit.
- **Death:** clear bodies fast in busy fights. One developer drives a glow and dissolve **over about 1 s** and then removes the body **[sourced: Scry LLC, "Creating quick death animations", Medium]**. Separate the visual fade from removal: one strategy game's cleanup mod sets fade at 10 s and delete at 20 s **[sourced: Factorio mod portal, "Faster Fading Corpses"]**. Use a masked dissolve (noise threshold) rather than translucency, which brings sorting problems **[sourced: Unreal forum dissolve threads; Codrops, "Dissolve effect with shaders and particles in Three.js" (2025)]**.
- [unsourced] Squash on hit: scale 1.15 wide by 0.85 tall for 80 to 120 ms, back with an overshoot. Knockback in the sim, not faked in the renderer.

### 4.3 Boss phase changes

- Signal the transition **before** the new pattern; a first draft that changed patterns without a cue left players unable to tell a missed cue from a new rule **[sourced: molbv blog, "Boss phases: readable, learnable, beatable" (2025)]**.
- Change at **visible thresholds (for example 75% and 50%)** and give each boss a consistent audio and visual transition signature **[sourced: salt-and-steel "Boss design" doc]**. The same doc puts light-attack telegraphs at **0.4 to 0.6 s** **[sourced]**; gen_engine's `FAIR.minTell` governs.
- [unsourced] Renderer side of a phase change: a 1 s beat with a flash, a shake of about 0.5 trauma, a colour or emissive change that persists for the whole phase (so a screenshot shows which phase it is), a notch on the health bar at each threshold, and a distinct sound.

### 4.4 Status effects

- Colour conventions exist (red or orange tint for burning, green bubbles for poison, stars for stunned) but are not universal; poison is sometimes purple **[sourced: itch.io forum post; Mighty Bear Games, "How UX design can help with VFX", Medium]**.
- **Never colour alone**: pair colour with a shape or motion, and keep meanings consistent **[sourced: University of Washington UX guide, "Color & icons"]**. Players of one match-three RPG could not tell stacked effects apart, and a red-green colour-blind player could not read them **[sourced: Gems of War community forum]**.
- [unsourced] One shape per effect: burning = small flames rising from the body plus orange tint; chilled = blue tint, frost flecks falling, animation slowed to match the sim's slow; poisoned = bubbles rising plus green tint pulsing at 1 Hz; stunned = three markers orbiting the head at 1 turn per second. At most two shown at once on a body; the rest go to the HUD.

### 4.5 Pickups

[unsourced] Bob 0.08 to 0.12 tiles at about 1 Hz, a glint every 1.5 to 2 s, a soft ground shadow so height reads in the overhead camera. On collect: scale to 1.2 in 60 ms, then to 0 in 120 ms while flying toward its HUD counter, with a rising two-note sound. A pickup that cannot be taken yet (full inventory) shakes once and stays.

---

## 5. How studios plan asset lists from a design

- **State matrix.** Sprite formats organise each entity by named states, each holding frame counts and rows per direction (four directions for ordinary enemies in one engine) **[sourced: Solarus "Sprite data file" spec]**. One animation per sheet so changing one does not disturb the others **[sourced: Sburb wiki, "Animation"]**. The planning sheet is then one row per entity x state x view, with sheet, frames, loop and priority columns (a synthesis, [unsourced] as a template).
- **Start with two columns.** An audio lead's first asset list had only "name" and "created or not"; its value was showing bottlenecks early **[sourced: Valentín Piñeyro, "Lessons from leading game audio", LinkedIn]**. Grow the sheet when needed: type, status, owner, priority, source.
- **Placeholders that never get replaced** are a named failure mode; placeholders exist to work around bottlenecks, so the sheet must track replacement status **[sourced: José Zagal and Roger Altizer, paper on placeholder content in games (University of Utah; title as in the PDF)]**. Unity's blog argues programmer art also distorts playtests **[sourced: Unity, "The placeholder asset problem"]**.
- **Loud missing-content markers.** Source engine games show missing textures as a magenta and black checkerboard. Valve's Half-Life 2 commentary explains why: missing textures used to render black and **went unnoticed in dark scenes** **[sourced: PC Gamer on the HL2 commentary; Valve Developer Wiki, "Missing content"]**. Unity's error shader is magenta; other titles use flashing red **[sourced: Unity manual "Shader error"; Valve wiki]**. The point is not the colour; it is that a gap must be impossible to miss in testing.
- **Wreck as a per-type field with an explicit "none"**, as in 1.2: coverage is checkable because every type states its wreck or says it has none.
- [unsourced] **Automated coverage checks** run in the build: a script walks the content and lists every state an entity can reach without art. Studios run these before content lock so the list is empty at lock. This is what the design's presentation coverage test and `visual.state_uncovered` do.

---

## 6. What this means for gen_engine

Ranked by how much it changes what a player sees per unit of work. Numbers are starting values to tune on screen.

1. **Make the smoke a health bar, in three tints, starting earlier.** The design has one smoke stage at 50% and dark smoke at 25%. The shipped ladder has four warnings with three smoke colours. Recommended `VEHICLE_VISUAL`: white steam at **hp <= 65%** (1 puff every 400 ms, light, short-lived), grey at **<= 45%** (1 puff per 250 ms), dark at **<= 25%** (1 per 150 ms, plus small flames and sparks), then the fuse. Interpolate the tint continuously from white (about 90% value) to dark (about 18% value, never pure black, per Riot's value rule) so there is no hard step. Dark smoke must be alpha-blended, not additive (additive smoke cannot be dark). This is an additive change to the numbers in `visuals.ts`; if 65% is felt to be too early, keep 50% but still use three tints.

2. **Explosion timeline as one data table, shared by all four renderers.** Starting values: flash 0 to 50 ms (world core sprite and screen tint 0.35 in chase, 0.2 in first person and overhead); light peaks at 0 ms, decays over 400 ms; shock ring 0 to 250 ms out to `VEHICLE.explodeRadius`, ground-aligned; sparks 12 to 20 (6 to 10 at low quality), life 0.5 to 1.0 s, gravity on; fireball from 17 ms, 8 frames over about 560 ms with uneven holds (section 2.2); debris from 33 ms; smoke from 50 ms, 4 to 6 large puffs (3 at low), life 3 s, rising 1 to 1.5 tiles/s; scorch at 0 ms. The procedural stand-in and the flipbook use the same timeline, so swapping art changes nothing else.

3. **Shake by distance, directional, per camera.** Trauma 0.6 within 4 tiles of the player, falling linearly to 0 at 16 tiles, plus a 0.1 kick away from the blast. Shake amount stays trauma squared with smooth noise (already in `camera.ts`). Scale: chase 1.0, overhead 0.6 and translation only (roll on an overhead camera reads as a bug), first person 0.5. A "reduce shake" switch belongs in stream D's pause menu; tell D.

4. **No hit-stop for explosions.** Hit-stop pauses gameplay and the renderer cannot pause the deterministic sim. If anyone wants hit-stop for melee later, it is a sim feature (stream C), with bots aware of it.

5. **Debris: 6 to 10 pieces (4 at low quality), launched up and out at 4 to 8 tiles/s, gravity, one bounce with restitution 0.3 (metal 0.4), rest 2 to 3 s, fade 0.5 s, then gone.** Debris does not stay with the hulk (multi-part wrecks leak, 1.4). Cap live debris at 48 across the scene; oldest first.

6. **Hulk and scorch lifetimes, written down for stream C.** The design says "never removed while the player can see it" but gives no cap. Suggest: at most **8 hulks** in the world; when a ninth appears, remove the oldest that is **out of view and at least 60 s old**; if none qualifies, allow the overflow until one does. Hulk smoke: a thin column for 20 s fading to nothing by 30 s. Scorch decals: pool of **24** (12 at low), full strength for 60 s, fade over 20 s, oldest evicted first with accelerated fade (section 1.4). The scorch stays even after its hulk is removed.

7. **Fire and smoke from three cameras.** Flames and smoke columns as vertical-axis billboards; shock rings and scorch as flat ground quads; soft fade where sprites meet the ground; kill smoke within 1.5 tiles of a first-person camera. Fire on a burning wreck: 2 to 3 flame flipbook instances (6 frames at 11 fps, random start frames) or, as stand-in, 8 to 12 live particles (5 at low). Budget at most **4 vehicles with full fire and smoke** at once; others get the low version. Note that `vehicles.ts` today spawns flames at a random 50% per frame per wreck, which ties fire density to frame rate; spawn by time instead.

8. **Sound: four synthesised layers** (section 2.5): crack, thump, debris clatter matched to the vehicle's material, tail. Duck other effects by about 6 dB for 300 ms. Damage stages also want sound: an engine that coughs at the dark-smoke stage and a fire crackle loop on the fuse.

9. **Directional wrecks, or no direction at all.** The design is right to drop the single-view legacy wreck for vehicles that have directional art. For the 2D fallback, the derived wreck must come from the vehicle's own top-view frame (`frames.top`) rotated by heading. If neither directional nor top art exists, draw a heading-free burnt patch plus a dark low box, never a three-quarter picture in a top-down world.

10. **Damage as overlays.** Before the wreck, show damage on the live vehicle as a procedural overlay that darkens and adds soot blotches as hp falls (as the top-down games do with deltas), in addition to smoke. Cheap, works for every bundle, and makes "damaged" visible in a still screenshot, which smoke alone may not be.

11. **Other families, cheapest first.** Hit flash 2 to 4 frames (33 to 67 ms) for every damageable thing; death dissolve over 1 s with the body removed at 1.2 s (the sim already removes it; the renderer keeps a ghost copy for the fade); a 3-stage crack overlay for blocks and props with more than one hit (one overlay set for all, as with the 10-stage block cracks); felled trees tip over in 600 to 900 ms and leave a stump; boss phases keep a visible tint for the whole phase and notch the health bar; status effects get one shape each, not only a colour.

12. **The coverage machinery is right; add the two lessons from production.** (a) In development builds and in the pipeline's visual check screenshots, draw any state with no presentation in **magenta**, so a gap is impossible to miss; in shipped games the derived stand-in shows instead. (b) Give every entity family an explicit "has no such state" value (like the "cannot wreck" 99), so the coverage table never confuses "not needed" with "forgotten".

### What the stream design gets wrong or leaves out

- **Too few damage warnings.** One smoke stage at 50% and fire at 25% is coarser than the shipped ladder (white, grey, black, fire). Item 1.
- **"Critical" shows flames at 25% and "burning" shows large flames at 0 hp.** In the shipped ladder, fire *is* the fuse signal. Two fire stages dilute "fire means get out". Suggest: critical = dark smoke, sparks and at most a small flicker of flame under the bonnet; large flames only during the fuse.
- **No numbers for hulk count, decal pool or debris lifetime.** Items 5 and 6.
- **No hit-stop decision.** Item 4: it must not be a renderer feature.
- **Explosion art brief (8 frames)** is fine for painted art only if played with uneven holds (section 2.2); say so in the brief so stream I paints frame 1 as a flash, not as a small fireball.
- **Smoke art "neutral mid grey" tinted to black**: multiplying a mid grey toward black loses the painted shading. Ask I for a lighter base (about 70% value) with the shading in the alpha and a darker rim, and tint by multiply; the darkest result then still has form.
- **Fire budget is per wreck, not per scene.** Add a scene-wide cap (item 7), since a chase can leave five burning cars in view.
- **Frame-rate-dependent spawning** in today's `vehicles.ts` (item 7) should be fixed in P3 while that code is open.

---

## Sources

All accessed 2026-12-14 through web search summaries; the pages themselves could not be opened from this session.

Vehicle damage, wrecks, cleanup
- "Vehicle Health", open.mp documentation (SA-MP community). https://open.mp/docs/scripting/resources/vehiclehealth
- "GetVehicleHealth", open.mp documentation. https://open.mp/docs/scripting/functions/GetVehicleHealth
- "Fire", GTA Wiki (Fandom community). https://gta.fandom.com/wiki/Fire
- "Vehicle Damage", Grand Theft Wiki (community). https://www.grandtheftwiki.com/Vehicle_Damage
- "Wreck 2", gta.wiki (community). https://gta.wiki/w/Wreck_2 ; "Wreck", Grand Theft Wiki. https://www.grandtheftwiki.com/Wreck
- "GTA2 Style (STY) graphics file format", GTAMP. https://gtamp.com/gta2/gta2-style-sty-graphics-file-format
- "Vehicle Explosion & Damage Control", gta5-mods.com (mod page and changelog). https://www.gta5-mods.com/scripts/vehicle-explosion-control
- "Vehicle wrecks", Just Cause Wiki (Fandom community). https://justcause.fandom.com/wiki/Vehicle_wrecks
- "Abandoned Vehicle Remover", LCPDFR downloads. https://www.lcpdfr.com/downloads/gta5mods/scripts/54997-abandoned-vehicle-remover/
- "Garbage Plus for PVE", Arma Reforger Workshop. https://reforger.armaplatform.com/workshop/66128635FE0BAC98 ; "ARKA Garbage System". https://reforger.armaplatform.com/workshop/6462B6DA177668B9-ARKAGarbageSystem
- Steam Workshop comment on multi-part wreck despawn. https://steamcommunity.com/sharedfiles/filedetails/comments/3369454890

Decals
- "Performance issues with decals", Urho3D forum. https://discourse-urho3d.github.io/t/performance-issues-with-decals/4426
- BulletHoleDecal.hpp, UCSD CSE125 2026 group 2. https://cse125.ucsd.edu/2026/cse125g2/docs/BulletHoleDecal_8hpp_source.html
- "Using decals", Godot Engine documentation. https://docs.godotengine.org/en/stable/tutorials/3d/using_decals.html
- "Decal materials in Unreal Engine", Epic Games. https://dev.epicgames.com/documentation/en-us/unreal-engine/decal-materials-in-unreal-engine

Explosions, timing, readability
- "How great game explosions are made", PC Gamer. https://www.pcgamer.com/how-great-game-explosions-are-made
- "Stylized frag launcher explosion breakdown", RealtimeVFX forum. https://realtimevfx.com/t/stylized-frag-launcher-explosion-overwatch-inspiration-breakdown-posted/1894?page=2
- "Make a particle explosion effect", GameDev.net. https://gamedev.net/articles/visual-arts/make-a-particle-explosion-effect-r2701
- "Feedback on my explosion FX", Roblox DevForum. https://devforum.roblox.com/t/feedback-on-my-explosion-fx/1325348
- "A beginner's guide to creating 2D explosion effects in After Effects", Motion Array. https://motionarray.com/learn/after-effects/2d-explosion-effects-in-after-effects/
- "League of Legends VFX Style Guide", Riot Games (2017). https://nexus.leagueoflegends.com/en-us/2017/10/dev-leagues-vfx-style-guide/ (PDF: https://nexus.leagueoflegends.com/wp-content/uploads/2017/10/VFX_Styleguide_final_public_hidpjqwx7lqyx0pjj3ss.pdf)
- "Dev: Behind the scenes of VFX updates", Riot Games. https://www.leagueoflegends.com/en-us/news/dev/dev-behind-the-scenes-of-vfx-updates/
- "VFX staples: shape, color and motion", Stefan Jevremović, 80.lv. https://80.lv/articles/vfx-staples-shape-color-and-motion/
- "10 design tips from the League of Legends VFX style guide", VFX Apprentice. https://www.vfxapprentice.com/blog/10-league-of-legends-vfx-design-tips
- "The VFX of Diablo", Julian Love, Blizzard, GDC 2013 (session listing). https://gamedeveloper.com/art/video-how-blizzard-created-the-visual-effects-of-i-diablo-iii-i-

Flipbooks, particles, billboards
- "Explosion sheet", OpenGameArt. https://opengameart.org/content/explosion-sheet
- "What are flipbooks? How are they used in game FX?", VFX Apprentice. https://www.vfxapprentice.com/blog/what-are-flipbooks-in-games
- "Free VFX image sequences and flipbooks", Unity Labs blog. https://unity.com/blog/engine-platform/free-vfx-image-sequences-flipbooks
- "Real fire flipbooks for Unity, Unreal, Blender", CGHEVEN. https://cgheven.com/blog/real-fire-flipbooks-for-unity-unreal-blender
- "Pixel FX Fire", Unity Asset Store. https://marketplace.unity.com/packages/vfx/pixel-fx-fire-221146
- "VFX optimisation in midcore games: commonly overlooked techniques", PocketGamer.biz. https://www.pocketgamer.biz/vfx-optimisation-in-midcore-games-commonly-overlooked-techniques-and-advanced-methods/
- "Particle shader optimization?", Unreal Engine forum. https://forums.unrealengine.com/t/particle-shader-optimization/457551
- "VFX graph optimization", Snap Lens Studio docs. https://developers.snap.com/lens-studio/features/graphics/particles/vfx-editor/vfx-graph-optimization
- "Soft particles", Overgrowth devlog (Wolfire), ModDB. https://www.moddb.com/games/overgrowth/news/soft-particles
- Umenhoffer, Szirmay-Kalos, Szijártó, "Spherical billboards and their application to rendering explosions", Graphics Interface 2006. https://graphicsinterface.org/proceedings/gi2006/gi2006-8
- "Keeping particle effects looking 3D without weird billboard rendering", Unity Discussions. https://discussions.unity.com/t/what-are-the-best-ways-to-keep-particle-effects-looking-3d-without-weird-billboard-rendering/711851

Shake, hit-stop, hit flash, death
- "Math for Game Programmers: Juicing Your Cameras With Math", Squirrel Eiserloh (SMU Guildhall), GDC 2016. https://gdcvault.com/play/1023146/Math-for-Game-Programmers-Juicing
- "Video: Sprucing up cameras with math", Game Developer. https://gamedeveloper.com/programming/video-sprucing-up-cameras-with-math
- "2D screen shake" example, Bevy Engine. https://bevy.org/examples/camera/2d-screen-shake/
- LÖVE camera shake gist, drhayes. https://gist.github.com/drhayes/b4877057c0e289871625d08e31c3a13e
- "Screen shake guide", gamejuice. https://gamejuice.pages.dev/articles/screen-shake-guide
- "The Art of Screenshake", Jan Willem Nijman (Vlambeer), 2013; outline in "GxD 10 Game Feel", University of Bayreuth. https://medienwissenschaft.uni-bayreuth.de/wp-content/uploads/GxD-10-Game-Feel.pdf ; interview write-up, Game Developer. https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games
- "Hitlag", SmashWiki. https://ssbwiki.com/Hitlag
- "Thoughts on hitstop", Sakurai's Famitsu column vol. 490, translated by Source Gaming. https://sourcegaming.info/2015/11/11/thoughts-on-hitstop-sakurais-famitsu-column-vol-490-1/
- "Hit stop" and "Hit flash" lessons, Coddy. https://coddy.tech/learn/pygame/sound_and_game_feel/hit_stop , https://coddy.tech/learn/pygame/sound_and_game_feel/hit_flash
- "How to implement a hit flash effect", Bugnet. https://bugnet.io/blog/how-to-implement-a-hit-flash-effect
- "Game feel: 2D combat juice tricks", FreeGameSprites. https://freegamesprites.com/es/news/game-feel-2d-combat-juice-tricks
- "Creating quick death animations", Scry LLC, Medium. https://medium.com/scry-llc/creating-quick-death-animations-8cc70699101c
- "Faster Fading Corpses", Factorio mod portal. https://mods.factorio.com/mod/Faster_Fading_Corpses/discussion/658463ad274ce9129896789c
- "Implementing a dissolve effect with shaders and particles in Three.js", Codrops (2025). https://tympanus.net/codrops/2025/02/17/implementing-a-dissolve-effect-with-shaders-and-particles-in-three-js/

Audio
- "Explosion sound effects: a complete guide", Pixflow. https://pixflow.net/blog/explosion-sound-effects-a-complete-guide
- Explosion sound effect guide, Sonilo. https://sonilo.com/ai-music/explosion-sound-effect-guide
- "Using FMOD Designer to create explosion sound events", GameDev.net. https://gamedev.net/tutorials/audio/music-and-sound-fx/using-fmod-designer-to-create-explosion-sound-e-r2752
- "Procedural game sound design", A Sound Effect. https://www.asoundeffect.com/procedural-game-sound-design
- "Danger: Explosive" sound library, Sound Armoury (itch.io). https://sound-armoury.itch.io/danger-explosive-sound-library

Breakables, blocks, bosses, status effects
- Block breaking stages: resource packs on Modrinth/CurseForge (for example "XCDestruction progress"). https://www.curseforge.com/minecraft/texture-packs/xcdestruction-progress ; Mojang bug MC-234739. https://bugs-legacy.mojang.com/browse/MC-234739
- "Chandelier" and destructibles, Diablo Wiki. https://di.diablowiki.net/Chandelier
- Erin Catto, "Ragdolls", GDC 2012 (Blizzard). https://box2d.org/files/ErinCatto_Ragdolls_GDC2012.pdf
- "Boss phases: readable, learnable, beatable", molbv (2025). https://molbv.github.io/blog/2025-07-08-boss-phases.html
- "Boss design", Salt and Steel design docs. https://salt-and-steel.pages.dev/docs/15/boss-design
- "How UX design can help with VFX", Mighty Bear Games, Medium. https://medium.com/mighty-bear-games/how-ux-design-can-help-with-vfx-a0925f80e0f0
- "Color & icons", University of Washington UX guide. https://depts.washington.edu/ux/user-interface/color-icons
- "Status effect meaning", Gems of War community forum. https://community.gemsofwar.com/t/status-effect-meaning/34192

Asset planning
- "Sprite data file", Solarus engine docs. https://docs.solarus-games.org/files-specs/sprite-data-file/
- "Animation", Sburb-legacy wiki (GitHub). https://www.github.com/tinaun/Sburb-legacy/wiki/Animation
- José Zagal and Roger Altizer, paper on placeholder content in games (University of Utah; title as in the PDF). https://www.eng.utah.edu/~zagal/Papers/zagal-altizer-placeholdercontentingames.pdf
- "The placeholder asset problem: how programmer art kills playtests", Unity blog. https://unity.com/en/blog/placeholder-asset-problem
- "The origin of the Source engine's neon fuchsia checkerboard texture", PC Gamer. https://pcgamer.com/games/fps/the-origin-of-the-source-engines-iconic-neon-fuchsia-checkerboard-texture-as-told-by-half-life-2s-new-commentary-mode
- "Missing content", Valve Developer Community. https://developer.valvesoftware.com/wiki/Missing_content
- "Shader error", Unity manual. https://docs.unity3d.com/2021.2/Documentation/Manual/shader-error.html
- Asset list fields, Valentín Piñeyro, "Lessons from leading game audio" (LinkedIn); Unreal forum thread on tracking assets. https://forums.unrealengine.com/t/how-do-you-solo-devs-keep-track-of-every-mesh-texture-lod-and-material-so-you-actually-know-what-s-done-what-s-almost-done-and-what-you-accidentally-broke-last-sprint/2520236
