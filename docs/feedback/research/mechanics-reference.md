# Mechanics reference: how shipped games implement eight mechanic families

Stream C (mechanics) research for the feedback round. The owner called the mechanics of a generated
open-world crime game "janky" and asked that the engine follow well-known shipped games more closely.
This file collects how those games implement each mechanic, the numbers that make it feel right, and
testable "reference behaviours" that can become assertions on `@gen/sim`.

Game names appear here only as sources. Proposals derived from this file copy **structure and
numbers only**, never names, characters, maps or missions.

## How to read this file

- **Confidence tags** on every reference behaviour:
  - **[M]** measured by a source (source code, RAM/disassembly, frame data, timed tests).
  - **[D]** stated by a developer (talk, blog, postmortem, shipped config).
  - **[C]** community convention or general knowledge: widely repeated, not measured by a named
    source here. Treat as a starting point for tuning, not a fact.
- **Units.** Frames are at 60 fps unless marked otherwise (several action games count frame data
  at 30 fps; those are marked "@30"). Distances are converted to **body lengths** (car: one car
  length, about 4.5 m; on-foot character: one body width or one body height) or **tiles** so they
  transfer to our grid.
- **Research limits.** In this session only web search snippets and `raw.githubusercontent.com`
  could be read; wikis such as grandtheftwiki, gta.wiki, open.mp, ki.infil.net and
  maddymakesgames.com could not be fetched (host blocked), so numbers from those pages come from
  search excerpts of them. The Celeste player source was read directly and is the strongest
  source in the file. Several vehicle-damage and wanted-level timings have no published
  measurement; they are marked [C] and should be checked by playing the reference games if they
  become load-bearing.

## Sources

| Id | Title | Author / outlet | URL |
|---|---|---|---|
| S1 | Celeste `Player.cs` (open-sourced player class) | Maddy Thorson, Noel Berry (Extremely OK Games), GitHub | https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs |
| S2 | Celeste & Forgiveness | Maddy Thorson, maddymakesgames.com | https://maddymakesgames.com/articles/celeste_and_forgiveness/ |
| S3 | Celeste dev explains how they made their game feel | GameSpot | https://www.gamespot.com/articles/celeste-dev-explains-how-they-made-their-game-feel/1100-6474775/ |
| S4 | Platformer Toolkit, devlog "Behind the Code" | Mark Brown, Game Maker's Toolkit (itch.io) | https://gmtk.itch.io/platformer-toolkit/devlog/395523/behind-the-code |
| S5 | Sonic Physics Guide: Running, Jumping | Sonic Retro community | https://info.sonicretro.org/SPG:Running , https://info.sonicretro.org/SPG:Jumping |
| S6 | Sonic the Hedgehog game resources | TASVideos | https://tasvideos.org/GameResources/Genesis/SonicTheHedgehog |
| S7 | Acceleration Due to Gravity: Super Mario Brothers | The Physics Factbook (hypertextbook.com) | https://hypertextbook.com/facts/2007/mariogravity.shtml |
| S8 | Super Mario Bros. game resources | TASVideos | https://tasvideos.org/GameResources/NES/SuperMarioBros |
| S9 | Handling guide | ikt32 (GTA V handling modder) | https://ikt32.github.io/scripts-updates/handling-guide |
| S10 | GTA V handling glossary | gtacars.net | https://gtacars.net/gta5/glossary |
| S11 | Tuning custom cars: handling.meta | FreakHosting FiveM docs | https://help.freakhosting.com/games/fivem/tuning-custom-cars-handling-meta |
| S12 | Handling.cfg (3D era) | grandtheftwiki | https://grandtheftwiki.com/Handling.cfg/GTAIV , https://www.grandtheftwiki.com/Handling |
| S13 | Broughy1322 top speed testing methodology | gtacars.net | https://gtacars.net/gta5/topspeed |
| S14 | Vehicle Feel Masterclass: Balancing Arcade Accessibility with Simulation Depth (GDC 2018) | Matthew Harris, Criterion Games, GDC Vault | https://gdcvault.com/play/1025383/Vehicle-Feel-Masterclass-Balancing-Arcade |
| S15 | Implementing racing games: an intro to different approaches and their design trade-offs | Livio De La Cruz, Game Developer | https://gamedeveloper.com/design/implementing-racing-games-an-intro-to-different-approaches-and-their-game-design-trade-offs |
| S16 | Under the hood: the handling model (NFS Heat) | EA / Ghost Games | https://ea.com/games/need-for-speed/need-for-speed-heat/news/under-the-hood-the-handling-model |
| S17 | Collision response | Wikipedia | https://en.wikipedia.org/wiki/Collision_response |
| S18 | Arcade car collision threads (slide along wall, bounce, climbing) | Roblox DevForum, PlayCanvas, Construct, Unity forums | https://devforum.roblox.com/t/help-with-arcade-car-collision-physics/2460380 ; https://forum.playcanvas.com/t/stop-car-from-climbing-the-wall/11331 ; https://www.construct.net/en/forum/construct-2/how-do-i-18/car-slide-against-wall-impact-125605 |
| S19 | Vehicle health (engine smoke and fire thresholds) | open.mp / SA-MP wiki | https://open.mp/docs/scripting/resources/vehiclehealth ; https://sampwiki.blast.hk/wiki/SetVehicleHealth |
| S20 | Fire; Vehicle damage (3D era) | GTA Wiki (fandom), grandtheftwiki | https://gta.fandom.com/wiki/Fire ; https://www.grandtheftwiki.com/Vehicle_Damage |
| S21 | Vehicle Explosion & Damage Control (mod description of base engine-health behaviour) | gta5-mods.com | https://www.gta5-mods.com/scripts/vehicle-explosion-control |
| S22 | Chain Reaction Explosion + Fires (mod: base game does not cascade) | gta5-mods.com | https://www.gta5-mods.com/misc/chain-reaction-explosion-fires |
| S23 | Vehicle wrecks | Just Cause Wiki | https://justcause.fandom.com/wiki/Vehicle_wrecks |
| S24 | Wanted Level in GTA V | grandtheftwiki / gta.wiki | https://www.grandtheftwiki.com/Wanted_Level_in_GTA_V ; https://gta.wiki/wiki/Wanted_Level_in_GTA_V |
| S25 | Wanted Level in GTA IV era; GTA III era | grandtheftwiki | https://www.grandtheftwiki.com/Wanted_Level_in_GTA_IV_Era ; https://grandtheftwiki.com/Wanted_Level_in_GTA_III_Era |
| S26 | Police (law enforcement) | GTA Wiki (fandom) | https://gta.fandom.com/wiki/Police_(law_enforcement) |
| S27 | GTA 5: Police, how to run away | Gamepressure guide | https://www.gamepressure.com/gtav/police-how-to-run-away/z555b9 |
| S28 | NFS Most Wanted pursuits / heat levels | Gamepressure guide; SuperCheats tips; Guru3D review | https://www.gamepressure.com/needforspeedmostwanted/the-basics-racespursuits/zc1fe ; https://www.supercheats.com/xbox/need-for-speed-most-wanted/6957/making-police-chases-easier/ ; https://guru3d.com/review/need-for-speed-most-wanted/page-4 |
| S29 | Rolling (i-frames by equip load) | Dark Souls Wiki (fandom); Fextralife | https://darksouls.fandom.com/wiki/Rolling ; https://darksouls2.wiki.fextralife.com/Agility |
| S30 | Mothwing Cloak; Desolate Dive; Combat | Hollow Knight Wiki | https://hollowknight.wiki/w/Combat_(Hollow_Knight) ; https://hollowknight.wiki/w/Mothwing_Cloak |
| S31 | ALttP invincibility frames | gamertagmythras blog | https://gamertagmythras.com/blog/zelda-a-link-to-the-past/alttp-invincibility-frames |
| S32 | Dodge Roll (Move) | Enter the Gungeon wiki; Steam discussion | https://enterthegungeon.wiki.gg/wiki/Dodge_Roll_(Move) ; https://steamcommunity.com/app/311690/discussions/0/368542585858479737 |
| S33 | Hades combat / dash | Hades Wiki (fandom), Fextralife, PC Gamer | https://hades.wiki.fextralife.com/Combat ; https://www.pcgamer.com/hades-guide-tips-and-tricks |
| S34 | Hitlag | SmashWiki | https://ssbwiki.com/Hitlag |
| S35 | The Art of Screenshake (talk, 2013), and a write-up | Jan Willem Nijman, Vlambeer; Game Developer | https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games |
| S36 | Magnetism; Aim assist | Halopedia | https://halopedia.org/Magnetism ; https://www.halopedia.org/Aim_assist |
| S37 | Witchfire aim assist | The Astronauts (developer blog) | https://www.theastronauts.com/2019/02/witchfire-aim-assist |
| S38 | Weekly Recall: Thanks for the (aim) assist | Blizzard (Overwatch developers) | https://news.blizzard.com/en-us/article/24252008/weekly-recall-thanks-for-the-aim-assist |
| S39 | On Reaction Times | Infil (Killer Instinct guide) | https://ki.infil.net/reaction.html |
| S40 | Ability to react to overheads (human benchmark figures) | Dustloop forums | https://www.forums.dustloop.com/forums/topic/10626-ability-to-react-to-overheads/ |
| S41 | Boss Design: tips from a combat designer | Mike Birkhead (Vigil Games), Game Developer | https://gamedeveloper.com/design/opinion-boss-design---tips-from-a-combat-designer |
| S42 | Enemy attacks and telegraphing | Game Developer | https://gamedeveloper.com/design/enemy-attacks-and-telegraphing |
| S43 | Designing for difficulty readability in ARPGs | Game Developer | https://www.gamedeveloper.com/game-platforms/designing-for-difficulty-readability-in-arpgs |
| S44 | How to design an early boss fight (Wandering Wight) | UX Collective | https://uxdesign.cc/how-to-design-an-early-boss-fight-wandering-wight-boss-in-black-myth-wukong-6ec8408d06e0 |
| S45 | Breaking; mining speed | Minecraft Wiki (mirror), minecraftmaps calculator | https://breezewiki.discard.no/minecraft/wiki/Breaking ; https://www.minecraftmaps.com/tools/mining-speed-calculator |
| S46 | Hunger management; Food; Starving | Minecraft Wiki | https://minecraft.wiki/w/Tutorial%3AHunger_management ; https://minecraft.wiki/w/Starving |
| S47 | Daylight cycle | Minecraft Wiki (fandom), CurseForge blog | https://minecraft.fandom.com/wiki/Daylight_cycle ; https://blog.curseforge.com/how-long-is-a-minecraft-night/ |
| S48 | Day-Night Cycle | Don't Starve Wiki (wiki.gg) | https://dontstarve.wiki.gg/wiki/Day-Night_Cycle |

---

## 1. Driving, traffic and collisions

### 1.1 How shipped games do it

**Data-driven handling with a few dozen per-vehicle numbers.** The reference crime sandbox drives
every car from one handling table (`handling.cfg` in the 3D-era games, `handling.meta` later)
[S9-S12]. The fields that matter for feel:

| Field | Meaning | Typical values (community) |
|---|---|---|
| `fMass` | kg; used in impacts (mass ratio) | 1 200-1 800 car, 2 500+ SUV, 5 000-10 000 truck/bus |
| `fInitialDriveForce` | relative engine torque (torque ≈ value × mass) [S10] | ~0.25 sedan, ~0.30-0.35 sports, ~0.45 supercar [S11] |
| `fInitialDriveMaxFlatVel` | top speed on flat ground | sedan ~140-150 km/h, super ~200 km/h shown in game |
| `fDriveInertia` | how fast revs climb; shapes the early curve | ~1.0 |
| `nInitialDriveGears` | gear count; each shift is a small dip, giving a front-loaded curve | 4-6 |
| `fBrakeForce` | foot brake | 0.8-1.2; heavier vehicles need more [S11] |
| `fHandBrakeForce` | locks rear wheels only [S10] | about the foot brake value |
| `fSteeringLock` | max wheel angle, degrees [S12] | ~30-40 car, larger for small/agile |
| `fTractionCurveMax/Min` | peak and sliding grip (g-ish) | ~2.0-2.6 max, ~1.8-2.2 min |
| `fTractionCurveLateral` | slip angle where grip peaks, degrees | ~20-25 |
| `fCollisionDamageMult`, `fDeformationDamageMult`, `fEngineDamageMult` | how impacts turn into body and engine damage | 0.7-1.5 |

The point for us: **grip has a peak and a lower sliding value**. A car that slides keeps 75-90% of
its grip, so a slide is controllable rather than ice; and handbrake = rear-only lock, so the rear
breaks loose and the car rotates around the front.

**Speed-sensitive steering is near universal.** "Almost every racing game improves car handling by
limiting the front wheels' maximum steering angle based on how fast the car is travelling" [S15].
The usual implementation scales the angle by a speed ratio with a floor so the car still turns at
top speed [S15, S18 Roblox thread]. Criterion's masterclass [S14] frames arcade handling as giving
players a simple core (steer, accelerate, brake, drift) with simulation-derived depth underneath;
NFS Heat's write-up [S16] describes the same split: a grip model plus deliberate assists that let
a drift be entered by a brake-tap or handbrake and held with throttle.

**Acceleration is front-loaded.** Real cars and gear-based game models accelerate hardest at low
speed: drag grows with speed squared and each gear gives less force. Games that use the handling
tables above inherit that shape; Broughy1322's timed tests [S13] measure top speed after
acceleration has finished over a fixed 0.2 mile, which only makes sense because the last 10% of
speed takes a long time. A linear ramp (constant acceleration until a hard cap) is the classic
"arcade jank" tell: the car feels sluggish off the line and then hits an invisible wall.

**Wall contacts.** Physically, a frictionless impact changes only the velocity along the contact
normal; the tangential part is untouched [S17]. Developer threads show what goes wrong when this
is not respected: cars "bouncing away from the wall and overrotating horribly", climbing walls
when hit sideways, or stopping dead [S18]. The arcade fix every one of those threads converges on:
split velocity into normal and tangent, apply low restitution to the normal part only, scale the
tangent part by a slide factor near 1, and push out of penetration with zero restitution.

**Traffic.** Ambient drivers follow lanes and signals, brake for obstacles in front, and switch to
a panic or flee state when shot at or rammed; GTA V drivers are noted for both cutting in
recklessly and over- or under-reacting [community lists]. Pedestrians flee from drawn weapons and
gunfire and may report a crime [S26]. Run-overs: a pedestrian hit by a car is knocked down
(ragdoll) and damaged in proportion to speed; at low speed they stumble and swear, at high speed
they die; it counts as a witnessed crime when police or a reporting pedestrian sees it.

### 1.2 Curves, timings, numbers

| Quantity | Ordinary car | Sports car | Heavy (van/truck/bus) | Confidence |
|---|---|---|---|---|
| Time 0 → top speed (arcade city game) | 8-12 s | 5-8 s | 12-20 s | [C] |
| Time 0 → 50% of top speed | 20-30% of the 0 → top time | 20-30% | 25-35% | [C] (front-loaded shape is [M] from real cars) |
| Top speed, body lengths per second (4.5 m car) | ~8-10 | ~12-14 | ~6-8 | [C] |
| Foot brake, top → stop | 2.5-4 s, i.e. ~3× faster than accel | 2-3 s | 4-6 s | [C] (real cars brake at ~0.9 g vs 0.3-0.4 g average accel) |
| Coasting (engine braking) top → stop | 10-20 s | 10-20 s | 8-15 s | [C] |
| Handbrake | rear lock; rotates the car; scrubs speed ~1.5× slower than the foot brake in a straight line | | | [D] rear-only [S10]; ratio [C] |
| Reverse top speed | 25-40% of forward | | | [C] |
| Steering lock at standstill vs top speed | full lock (30-40°) at ≤ 20% top speed, falling to 25-40% of full lock at top speed | | | [D] principle [S15]; numbers [C] |
| Turning circle at low speed | ~2-2.5 car lengths radius | | larger, 3-4 | [C] |
| Grip in a slide vs peak | 75-90% of peak | | | [C] from typical traction curve values [S9, S11] |

**Wall hits.** Measure the angle between the car's velocity and the wall:

| Impact | Speed kept along the wall | Bounce off (normal restitution) | Damage | Confidence |
|---|---|---|---|---|
| Glancing, < 20-30° | 80-95% of tangential speed | 0.1-0.3 | scales with normal speed only; usually cosmetic | [C] (physics basis [S17]) |
| Medium, 30-60° | 50-80% | 0.2-0.3 | moderate | [C] |
| Head-on, > 60° | 0-20% | 0.1-0.3 (no trampoline) | full; engine damage | [C] |

**Car-on-car.** Momentum is exchanged by mass: a 1 400 kg car rear-ending a stationary one at
speed v leaves both moving at about v/2; a car hitting a bus barely moves the bus (mass ratio
~1:8). An impact that lands behind the target's centre of mass and to the side produces yaw:
that is the PIT manoeuvre (push the rear quarter sideways at matched speed, the target spins
~90-180°). [physics, C]

**Traffic AI.** Gap-keeping ~1.5-2 s at speed; braking when the path ahead is blocked within
~2-3 car lengths; a horn after being blocked ~1-2 s or after a near miss; panic (accelerate away,
ignore lights) on gunfire within ~30-50 m or after being rammed. [C]

### 1.3 Reference behaviours

1. From rest, a standard car reaches 50% of its top speed within the first 20-35% of its time to
   top speed (front-loaded curve, not linear). [C; shape M from real vehicle data]
2. Time to 90% of top speed: ordinary 6-10 s, sports 4-7 s, heavy 10-16 s; class order is always
   sports < ordinary < heavy. [C]
3. The foot brake stops a car from top speed at least 2.5× faster than it took to accelerate to
   it; releasing the throttle (engine braking) takes at least 3× as long as the foot brake. [C]
4. Maximum yaw rate per unit of steering input falls with speed: at top speed the steering
   angle is 25-45% of its standstill value, but never zero. [D principle S15; numbers C]
5. Handbrake held while steering above ~40% top speed rotates the car at least 45° within
   0.6-1.0 s while it loses no more than 30% of its speed (a handbrake turn). [C]
6. While sliding, lateral grip stays at 75-90% of peak, so releasing the handbrake and
   counter-steering recovers straight travel within ~1 s. [C from traction-curve values S9-S11]
7. A wall hit at under 25° from parallel keeps at least 80% of the speed along the wall and does
   not reverse the car; the car's heading rotates toward the wall direction. [C, physics S17]
8. A head-on wall hit above 50% of top speed leaves under 20% of the speed, bounces back no more
   than 0.3 × impact speed, and deals engine damage. [C]
9. Car-to-car: post-impact velocities conserve momentum within 10-20% (mass-weighted); a light
   car hitting a vehicle ≥ 4× its mass changes that vehicle's speed by under 25%. [physics, C]
10. An off-centre hit on the rear quarter at matched speed spins the target at least 60° (PIT). [C]
11. Reverse top speed is 25-40% of forward top speed. [C]
12. Ambient drivers never accelerate into a stopped obstacle; they brake to a stop within ~2 car
    lengths when blocked and leave the lane (or panic) after gunfire nearby. [C]

---

## 2. Vehicle damage and destruction

### 2.1 How shipped games do it

**One health number with visible stages.** The 3D-era crime games keep vehicle health on a
0-1000 scale with a documented ladder of effects [S19]:

| Health (of 1000) | Share | Visible state |
|---|---|---|
| > 650 | > 65% | no engine effect (dents and panels only) |
| 550-650 | 55-65% | white smoke ("overheats") |
| 390-550 | 39-55% | grey smoke |
| 250-390 | 25-39% | black smoke |
| < 250 | < 25% | engine on fire; explodes "a few seconds later unless repaired" |

The GTA wiki describes the same progression: smoke goes from white to white-and-black to black as
"a gauge of how much endurance is left before a fire", then "a small flame will emerge from the
vehicle and grow until the entire vehicle explodes" [S20]. A **flipped** vehicle catches fire
and explodes in the 3D-era games [S20]. In GTA V, engine and body health are separate; mod
documentation of the base behaviour says low engine health makes the car smoke and stop working,
with fire and explosion reserved for extreme damage or a hit fuel tank [S21]. The fuse length is
not published; the commonly cited 3D-era value is about **5 seconds** from catching fire to
exploding (reverse-engineered source widely quoted as a 5 000 ms "fire blow-up" timer) [C].

**Damage from closing speed.** Collision damage is proportional to the impulse along the normal,
times `fCollisionDamageMult`; low-speed scrapes do nothing (a threshold), so parking-lot nudges
never set a car smoking [S9-S11, C].

**Performance loss.** Visible damage stages come with lost top speed and acceleration, and at the
worst stage the engine cuts out or stutters [S21]. Deformed wheels pull the steering.

**Explosion and aftermath.** A vehicle explosion damages and pushes everything in its radius, sets
nearby people on fire, and kills occupants who are still inside. Occupants of a burning car bail
out (AI drivers leave and flee; the player gets the fuse time to leave). The base game does *not*
chain-react reliably: a mod exists specifically because "blowing one car up won't result in a
sudden cascade of exploding vehicles in the default game" [S22]; nearby cars take damage and may
catch fire if already weak. The wreck stays as a **blackened husk**: a solid, pushable physics
object that cannot be driven, which despawns when out of view like any ambient vehicle. Open-world
action games also place permanent static wrecks as scenery [S23].

### 2.2 Numbers

| Quantity | Value | Confidence |
|---|---|---|
| Smoke thresholds | white < 65%, grey < 55%, black < 39%, fire < 25% health | [M/D] config docs S19 |
| Fire → explosion fuse | ~5 s (3D era); a few seconds to ~10 s in later games | [C] |
| Flipped (roof down, stationary) → fire | ~2-4 s, then normal fuse | [C] |
| Damage threshold | impacts below ~10-15% of top speed (normal component) do no damage | [C] |
| Damage vs closing speed | roughly linear in normal impulse (≈ quadratic feel in energy terms) | [C] |
| Performance at black smoke | top speed and accel down ~20-40%; engine may stall | [C], S21 |
| Blast radius | lethal core ~1 car length; damage and push to ~2-3 car lengths; linear falloff | [C] |
| Push | nearby cars shoved and lifted; people ragdolled | [C] |
| Chain reaction | not automatic: neighbours take blast damage; already-damaged ones may ignite | [M] by negation S22 |
| Wreck | stays, solid, pushable, undriveable, burnt texture; despawns out of view (tens of seconds to minutes) | [C] |
| Occupants | AI bail out when the car catches fire; anyone inside at explosion dies | [C] |
| Water | car sinks; engine dies; no explosion; occupants swim out | [C] |

### 2.3 Reference behaviours

1. Vehicle damage is shown in at least four stages before destruction (dents, light smoke,
   dark smoke, fire) and each starts at a fixed health share (about 65/55/39/25%). [D S19]
2. A collision whose normal closing speed is below ~10% of top speed deals no damage. [C]
3. Damage from a collision grows monotonically with normal closing speed; glancing hits (the
   tangential component) deal little. [C]
4. A vehicle on fire explodes after a fixed fuse of 3-6 s unless the fire is put out or the
   vehicle repaired; the fuse is visible (growing flame) for the whole time. [D S19-S20 ordering, C timing]
5. A vehicle left upside down catches fire within ~2-4 s. [D S20 behaviour, C timing]
6. An explosion damages things within ~2-3 car lengths with falloff to zero at the edge, and
   applies an outward impulse to every vehicle and person in range. [C]
7. Explosions do not cascade by default: a healthy neighbour survives one adjacent blast;
   a neighbour already under the fire threshold ignites. [M by negation S22]
8. AI occupants leave a burning vehicle within ~1 s of the fire starting; occupants inside at
   the explosion die. [C]
9. A destroyed vehicle leaves a wreck that stays in place, blocks movement, can be pushed by a
   live vehicle, cannot be entered, and is removed only when off-screen. [C]
10. At the black-smoke stage, top speed and acceleration are reduced by 20-40%. [C, S21]

---

## 3. Shooting and melee on foot

### 3.1 How shipped games do it

**Aim assist** for controllers has two components in nearly every shooter: *friction/slowdown*
(turn rate drops when a target is near the reticle) and *magnetism* (the reticle follows a moving
target) [S36]. Witchfire's developers describe two rings: slowdown starts when the outer ring
touches the enemy and is full at the inner ring; bullet magnetism belongs to the gun, not the
enemy [S37]. Strength falls with distance and stops past the weapon's range [S36]; Overwatch's
developers describe an "aim assist bubble" per hero hitbox and a 6-8% base increase by distance
[S38]. Top-down twin-stick and third-person crime games often go further with a **hard lock-on**:
the nearest valid target in a forward cone is selected and the shot goes to it.

**Hit feedback.** Vlambeer's "Art of Screenshake" talk lists the cheap layers: a muzzle flash,
bigger bullets, enemy knockback, a hit flash, camera shake, **hit pause of about 20 ms** (1-2
frames) on an enemy hit, permanence (shells, corpses) [S35]. Fighting games formalise the pause:
Smash Melee's hitlag grows with damage and is capped at 20 frames; a 15% hit gives 8 frames, which
matches `floor(damage/3 + 3)` [S34].

**Melee timing** uses startup / active / recovery frames with an input buffer and cancel windows.
Dodge rolls grant invincibility for part of the roll: Dark Souls medium roll 11 i-frames @30
(~0.37 s), fast roll 13 @30 (~0.43 s), slow roll 9 @30; equip load changes recovery, not
i-frames [S29]. Gungeon's roll is invulnerable for roughly the first three quarters, then
vulnerable on landing [S32]. Hades makes the whole dash immune but cancels immunity if you
attack out of it [S33].

### 3.2 Numbers

| Quantity | Typical | Confidence |
|---|---|---|
| Soft-lock cone (twin-stick / third-person) | 15-30° half-angle in front of aim; range ~1-1.5 screen widths | [C] |
| Slowdown ring vs full ring | outer ~2× inner radius | [D] structure S37; ratio [C] |
| Pistol fire rate | 3-5 shots/s; SMG 10-15/s; shotgun ~1/s | [C] |
| Reload | 1-2.5 s; pistol shortest | [C] |
| Spread recovery (bloom) | returns to base in 0.2-0.5 s after the last shot | [C] |
| Time to kill, ordinary enemy, pistol | 0.5-1.5 s (2-5 hits) | [C] |
| Time to kill the player, one ordinary shooter | 4-8 s of continuous hits at low wanted / early game | [C] |
| Hit pause | 1-3 frames light, up to ~6-10 heavy; cap ~20 frames | [D] ~20 ms S35; [M] formula S34 |
| Hit flash | 1-3 frames white / tint | [C] |
| Knockback (enemy) | 0.3-1 body width per light hit | [C] |
| Melee light attack | startup 4-8 f, active 2-4 f, recovery 8-15 f | [C] |
| Combo input buffer | 6-12 f before the current attack ends | [C] |
| Stagger | light hits interrupt weak enemies; heavy enemies need 2-3 hits or poise break | [C] |
| Roll i-frames | 0.3-0.45 s (DS1 9-13 @30) of a 0.6-0.8 s roll | [M] S29 |

### 3.3 Reference behaviours

1. With aim assist, a shot fired with the aim within ~20° of an enemy inside weapon range hits
   the nearest such enemy; outside that cone it goes where aimed. [C]
2. Aim slowdown or lock never selects a target behind a wall (line of sight required). [C]
3. Every confirmed hit produces feedback within the same tick: a flash on the target and a
   knockback impulse; heavier weapons add 1-6 frames of hit pause, never more than 20. [D S35, M S34]
4. Spread after sustained fire returns to base within 0.5 s of releasing the trigger. [C]
5. Reload takes 1-2.5 s and can be interrupted by sprinting or rolling without losing ammo. [C]
6. A melee attack buffered up to ~8 frames before the previous attack's recovery ends executes
   on the first allowed frame. [C]
7. A dodge roll makes the player invulnerable for 50-75% of its duration starting within 1-3
   frames of the press. [M S29, S32]
8. A light hit staggers a basic enemy for 0.2-0.5 s, cancelling its attack if it was in startup. [C]
9. Ordinary enemies die in 2-5 pistol hits; the player survives at least ~4 s under fire from one
   ordinary gunman. [C]

---

## 4. Wanted level and pursuit

### 4.1 How shipped games do it

**Heat from witnessed crimes.** Stars come from crimes seen by police or reported by witnesses.
At one star in the 3D-era games, any officer who spots the player chases and tries to arrest;
police cars follow but are "easily outrun" [S25]. One-star is the only level where police do not
fire, so it is the arrest level [S26]. Shooting at an officer jumps to three stars [S24].
Escalation (GTA V, community wikis [S24, S27]): 1-2 stars local police; 3 stars more units,
helicopter, single-car roadblocks sometimes with spike strips; 4 stars tactical units and heavy
SUVs, roadblocks with armoured vans; 5 stars military-style response and more helicopters.
NFS Most Wanted uses the same ladder with roadblocks from heat 3, spike strips from heat 4 and
federal units plus helicopter at heat 5, around 25 cruisers [S28].

**Escape.** GTA IV used a **search circle** on the radar (about two city blocks at one star,
larger per star); leave it and stay out of it until stars flash off [S25]. GTA V moved to
**line-of-sight search**: police show vision cones on the minimap, search the last known
position, and the search area is not confined to a fixed radius [S24]. While out of sight the
stars flash grey; switching vehicles while unseen moves the search centre [S26]. Approximate
times out of sight to clear [S24, community-timed]:

| Stars | Time out of sight to lose it (GTA V, approx.) |
|---|---|
| 1 | ~30 s |
| 2 | ~45 s |
| 3 | ~60 s |
| 4 | ~75 s |
| 5 | ~90 s |

NFS Most Wanted splits escape into two phases: first evade (break line of sight until the pursuit
meter empties), then a cooldown meter that fills while hidden, faster when stopped with the
engine off [S28].

**Busted.** Arrest happens when the player is knocked down near an officer, or pulled out of a
car by an officer at low speed [S26]. Consequence: respawn at a police station, lose some money
and the weapons [S26].

**Spawning.** Units arrive from off-screen, ahead on the player's road at high levels (roadblocks),
and never pop into view [C].

### 4.2 Reference behaviours

1. Heat is gained only from crimes a police unit witnesses or a witness reports; an unseen
   crime with no witness adds no stars. [D S24-S26]
2. At one star, police chase on foot and by car and try to arrest, but do not shoot. [D S25, S26]
3. Attacking an officer raises the level to at least three stars at once. [C/S24]
4. Each star adds a new responder type or tactic: L1-2 patrol cars; L3 helicopter and roadblocks;
   L4 heavier units and spike strips; L5 maximum. Unit cap grows per star. [C/S24, S28]
5. Breaking line of sight starts the search phase (stars flash); being seen again resets it. [D S24]
6. Out of sight, the level clears after about 30 s at one star plus ~15 s per extra star
   (1: 30, 2: 45, 3: 60, 4: 75, 5: 90 s). [C, community-timed S24]
7. Changing vehicles while unseen moves the search centre (police search the old car's last
   position). [C/S26]
8. New police units spawn outside the camera's view and at least ~1 screen away; at three stars
   and above, roadblocks are placed ahead on the road the player is on. [C]
9. Busted only triggers when the player is on foot and knocked down or stopped near an officer,
   or is at low speed in a car whose door an officer reaches; never while the player is driving fast. [D S26]
10. Being busted costs money and weapons but less than dying would cost progress; the player
    respawns at a police station with no stars. [D S26]

---

## 5. Side-view platformer movement

### 5.1 Reference implementation: Celeste (source code, [M])

Celeste's player class is public [S1]. Madeline's hitbox is **8 × 11 px** (tile = 8 px). The
constants and their transferable form:

| Constant | Value | In body units / frames | Notes |
|---|---|---|---|
| MaxRun | 90 px/s | 11.25 body widths/s | |
| RunAccel | 1 000 px/s² | 0 → max in **0.09 s (5-6 f)** | same rate used to stop: stop in 0.09 s, slide 4 px (½ body) |
| RunReduce | 400 px/s² | over-max speed decays 2.5× slower | keeps momentum from dashes and boosts |
| AirMult | 0.65 | air accel 0 → max in 0.14 s (8-9 f) | air control is strong, not weak |
| Gravity | 900 px/s² | | |
| HalfGravThreshold | 40 px/s | gravity × 0.5 while \|vy\| < 40 and jump held | **apex hang** |
| JumpSpeed | 105 px/s | | |
| VarJumpTime | 0.2 s (12 f) | while jump is held, rise speed is held at 105 | release ends the hold; gravity takes over |
| JumpHBoost | 40 px/s | horizontal kick on jump | |
| MaxFall / FastMaxFall | 160 / 240 px/s | 14.5 / 22 body heights/s | fast-fall by holding down, approached at 300 px/s² |
| JumpGraceTime (coyote) | 0.1 s | **6 f** | |
| UpwardCornerCorrection | 4 px | ½ body width | ceiling corner nudge |
| DashCornerCorrection | 4 px | ½ body width | |
| WallJumpCheckDist | 3 px | ⅜ body width | wall jump allowed slightly off the wall |
| WallJumpForceTime | 0.16 s | ~10 f input lock after a wall jump | |
| WallJumpHSpeed | 130 px/s | MaxRun + JumpHBoost | |
| WallSlideStartMax / WallSlideTime | 20 px/s, 1.2 s | slide starts slow, lerps to MaxFall over 1.2 s | |
| DashSpeed / DashTime | 240 px/s / 0.15 s | **36 px = 4.5 tiles in 9 f** | end speed 160 |
| DashCooldown | 0.2 s | 12 f | no invincibility in visible code |
| ClimbMaxStamina | 110 | ~2.4 s climbing up | |

Derived jump arc (computed from the constants): **full jump ≈ 28 px = 2.5 body heights =
3.5 tiles, apex at 0.36 s**; fall back to the floor ≈ 0.30 s, so **rising takes longer than
falling** (0.36 vs 0.30 s). A one-frame tap gives ≈ 6-8 px, about **25% of full height**.
Thorson lists these as deliberate forgiveness: coyote time, jump buffering (a press shortly
before landing jumps on the landing frame), halved apex gravity, corner correction, wall-jump
grace, and dash "corner" handling [S2, S3]. The buffer length lives in the input class, which
was not read; it is commonly quoted as ~0.08 s (5 f) [C].

### 5.2 Other references

- **Sonic (Genesis)** [S5, S6], per frame at 60 fps (Sonic ~19 × 39 px): ground accel
  0.046875 px/f², friction the same, deceleration when pressing the other way 0.5 px/f²
  (10× accel: turning is snappy), top speed 6 px/f reached in ~128 f (2.1 s); jump 6.5 px/f,
  gravity 0.21875 px/f² (apex at ~30 f, ~97 px ≈ 2.5 body heights); air acceleration is twice
  ground; air drag of 1/32 of x speed per frame while rising slowly (vy between 0 and -4).
  Releasing jump clamps upward speed to 4 px/f, so the minimum jump is ~38% of the maximum [C:
  the clamp is from the SPG, not re-read here].
- **Super Mario Bros.** Apparent gravity ~91 m/s² measured from video (≈ 9.3 g) [S7]; a minimum
  jump is "holding A for 1 frame" [S8]. Gravity while the button is held is several times lower
  than after release [C]; a full running jump is commonly given as about 4-5 blocks high [C].
- **Platformer Toolkit** [S4] exposes the same knobs: separate up and down gravity multipliers, a
  jump cut-off multiplier on release, coyote time "usually something like 0.2" in its units,
  and a jump buffer that keeps retrying the jump until landing.

### 5.3 Comparison

| Quantity | Celeste [M] | Sonic [M] | Common convention [C] |
|---|---|---|---|
| Time to top run speed | 0.09 s | 2.1 s (momentum game) | 0.05-0.2 s for precision platformers |
| Stop from top speed | 0.09 s | 0.2 s (reversing) / 2.1 s coasting | ≤ 0.15 s |
| Air vs ground accel | 0.65× | 2× | 0.5-1× |
| Full jump height | 2.5 body heights / 3.5 tiles | 2.5 body heights | 2-4 body heights |
| Min / max jump | ~25% | ~38% | 25-50% |
| Coyote | 6 f | none | 4-8 f |
| Buffer | ~5 f (quoted) | none | 4-8 f |
| Fall vs rise gravity | equal + half-gravity apex, capped fall | equal | fall 1.5-2.5× rise |
| Terminal fall | 14.5 body heights/s | 16 px/f | cap at 1.5-2× jump speed |

### 5.4 Reference behaviours

1. From rest, the player reaches full run speed in 0.05-0.2 s (3-12 f) and stops from full speed
   in under 0.15 s without input. [M S1]
2. Air acceleration is 50-100% of ground acceleration (air control is never near zero). [M S1, S5]
3. Coyote time: a jump pressed up to 4-8 frames after walking off a ledge still jumps. [M S1: 6 f]
4. Jump buffer: a jump pressed up to 4-8 frames before landing fires on the landing frame. [D S2; length C]
5. Releasing jump early: minimum jump height is 25-50% of maximum. [M S1 ~25%, S5 ~38%]
6. Near the apex (|vy| under ~40% of jump speed) with jump held, gravity is halved. [M S1]
7. Time to apex is at least as long as time to fall the same height (apex hang / faster fall). [M S1]
8. Fall speed is capped (terminal velocity 1.5-2.3× jump speed); holding down raises the cap by ~50%. [M S1]
9. Hitting a ceiling corner with up to ½ body width of overlap nudges the player around it
   instead of stopping the jump. [M S1: 4 px]
10. A wall jump is allowed up to ~⅜ body width away from the wall and locks horizontal input
    toward the wall for ~0.16 s (10 f). [M S1]
11. Wall slide starts slow (≈ 12% of max fall) and reaches full fall speed over ~1.2 s. [M S1]
12. Dash: ~4.5 tiles in ~0.15 s, then speed decays from ~2/3 of dash speed; cooldown ~0.2 s;
    corner correction of ½ body width applies during the dash. [M S1]

---

## 6. Top-view movement and dodging

### 6.1 How shipped games do it

Top-view action games use near-instant acceleration (a few frames) and analog or 8-way movement;
the challenge comes from enemies, not inertia. The established tools:

- **Dodge / dash.** Hades: a short dash with full immunity, ~7 frames per a community sheet [S33,
  unverified]; immunity is lost if the dash is cancelled into an attack [S33]. Gungeon: 8-way
  roll, invulnerable for roughly the first three quarters, vulnerable on landing; upgrades make it
  quicker [S32]. Hollow Knight (side view, same family of design): dash cooldown 0.6 s, 0.4 s with
  an upgrade [S30]; post-hit invulnerability around 1.3 s [C]. Dark Souls rolls: 9/11/13
  i-frames @30 by roll speed [S29].
- **Contact damage and knockback.** A Link to the Past: after a hit, an invulnerability counter is
  set to 58 frames (~0.97 s) and knockback ignores the d-pad for 19 frames (~0.32 s) [S31, single
  blog source]. Classic action games flash the sprite during invulnerability.
- **Sword arcs.** A forward arc of ~90-180° with active frames early in the swing; a spin attack
  covers 360° after a charge [C].

### 6.2 Numbers

| Quantity | Typical | Confidence |
|---|---|---|
| Walk/run speed | 4-8 body widths/s (≈ 4-6 tiles/s) | [C] |
| Accel to full speed | 2-6 f (0.03-0.1 s) | [C]; Celeste-like 0.09 s [M S1] |
| Stop | 2-6 f | [C] |
| Diagonal speed | normalised (no √2 boost) | [C] |
| Dash distance | 2-4 body widths (Celeste side-view 4.5 tiles [M]) | [C] |
| Dash duration | 0.1-0.25 s | [C]; Hades ~7 f [S33 unverified] |
| Dash i-frames | most or all of the dash (50-100%) | [M S29, S32, S33] |
| Dash cooldown | 0.2-0.6 s | [M S1 0.2 s; S30 0.6 s] |
| Sword swing | startup 3-6 f, active 3-6 f, recovery 8-12 f; arc 90-180° | [C] |
| Post-hit invulnerability | 0.75-1.5 s, with flicker | [M S31 0.97 s; C HK ~1.3 s] |
| Knockback on taking a hit | 1-2 body widths over 0.2-0.35 s; input locked for that time | [M S31 19 f] |

### 6.3 Reference behaviours

1. The player reaches full walking speed within 6 frames and stops within 6 frames of release. [C; M S1 analogue]
2. Diagonal movement is no faster than cardinal movement. [C]
3. A dash covers 2-4.5 body widths in 0.1-0.25 s and is invulnerable for at least half its duration. [M S1, S29, S32]
4. Dash cooldown is 0.2-0.6 s; a dash pressed during cooldown is buffered, not dropped, if
   within ~6 frames of it ending. [M S1, S30; buffer C]
5. After taking damage the player is invulnerable for 0.75-1.5 s and is visibly flashing. [M S31]
6. Contact damage knocks the player 1-2 body widths away from the source and locks movement
   input for 0.2-0.35 s (12-20 f). [M S31]
7. A sword swing hits every enemy in a ~120° arc in front within ~1.5 body widths, on its active
   frames only. [C]
8. A hit enemy is knocked back and flashes; a second hit cannot land on the same enemy from the
   same swing. [C]

---

## 7. Boss fights and telegraphs

### 7.1 What developers and measurements say

- **Anticipation is the readable part of an attack.** Birkhead (Vigil Games) borrows animation's
  anticipation principle: the wind-up tells the player what is coming; he also notes that longer
  wind-ups do not automatically make an attack easier to avoid (players dodge early) [S41].
  "Enemy attacks and telegraphing" frames each attack as a question the player answers with a
  tool [S42]. Sekiro adds a symbol and sound to attacks that need a specific counter [S43].
  Short anticipation suits attacks meant to catch a player at range; recovery frames are the
  opening [S44].
- **Human reaction.** Simple visual reaction averages ~250-265 ms (human-benchmark figures
  quoted on Dustloop) [S40]; Infil's analysis of fighting games puts the practical reaction limit
  at about **16 frames (~270 ms)** of startup, and notes that a strong visual tell (a raised
  weapon) is easier to react to than a subtle one with the same startup, and that a player
  watching many things reacts slower [S39].
- **Fakeouts** need a clear tell too, and are paired with generous dodge windows [community].

### 7.2 Numbers

| Quantity | Typical | Confidence |
|---|---|---|
| Minimum telegraph, attack the player must react to | ≥ 0.4-0.6 s (2× raw reaction, room to decide and move) | [C] from S39-S40 |
| Telegraph for fast, short-range attacks | 0.25-0.4 s with a strong tell (only if a dodge is one press) | [M] reaction floor S39 |
| Telegraph for big area attacks | 0.8-1.5 s with an area marker | [C] |
| Recovery (punish window) | 0.6-1.5 s after a big attack; ≥ 1 player combo | [C], S44 |
| Phases | at ~66% and ~33% hp (or 50%); a short invulnerable transition 1-3 s | [C] |
| Pattern | no attack repeats more than 2× in a row; 3-6 attacks per phase | [C] |
| Minions | ≤ 2-4 alive at once | [C] |
| Enrage | soft timer or below ~20% hp: shorter recoveries, never shorter telegraphs | [C] |
| Checkpoint | right outside the arena, no run-back longer than ~10-20 s | [C] |

### 7.3 Reference behaviours

1. Every boss attack's telegraph lasts at least 0.4 s (24 f), and any attack whose telegraph
   is shorter than 0.6 s has a distinct visual and audio tell. [M floor S39-S40; rest C]
2. Area attacks show their area for at least 0.8 s before they land. [C]
3. After each major attack the boss has a recovery window of at least 0.6 s in which it does not attack. [C]
4. The same attack is not chosen more than twice in a row. [C]
5. Phase changes happen at fixed hp thresholds and include a 1-3 s transition during which
   the boss deals no damage. [C]
6. Enrage shortens recovery and raises speed but never shortens telegraphs below the floor. [C, S41]
7. Minions alive at once stay at or below a small cap (2-4). [C]
8. Dying to a boss restarts at a checkpoint within ~20 s of travel from the arena, with full health. [C]

---

## 8. The survival loop

### 8.1 How shipped games do it

**Breaking blocks** (Minecraft) [S45]: base time = hardness × 1.5 s with a tool that can harvest
the block, × 5 s without; divided by the tool's speed when the tool type matches: hand 1, wood 2,
stone 4, iron 6, diamond 8, netherite 9, gold 12. Wrong tier yields no drop (iron ore with a wood
pick). Time rounds up to 1/20 s ticks. With common hardness values (dirt 0.5, stone 1.5, log 2,
iron ore 3 [C]):

| Block | Hand | Wood tool | Stone tool | Iron tool |
|---|---|---|---|---|
| Dirt (shovel) | 0.75 s | 0.4 s | 0.2 s | 0.15 s |
| Log (axe) | 3.0 s | 1.5 s | 0.75 s | 0.5 s |
| Stone (pick needed) | 7.5 s, no drop | 1.15 s | 0.6 s | 0.4 s |
| Iron ore (stone pick needed) | 15 s, no drop | 7.5 s, no drop | 1.15 s | 0.75 s |

So: **each tier roughly halves the time**, and the wrong tier is 5-7× slower *and* gives
nothing. Time to first wooden tools is about a minute (punch a tree, ~4 logs, craft); first stone
pick ~2-3 minutes; a basic dirt or wood shelter before the first night (~10 minutes) [C].

**Hunger** (Minecraft) [S46]: an exhaustion counter; at 4.0 it removes one saturation point, or
one hunger point when saturation is empty. Sprinting costs 0.1 per metre, jumping 0.05, attacking
0.1, breaking a block 0.005; walking costs nothing in Java. Healing at food ≥ 18 is the main
drain. Starving at zero food deals 1 HP every 4 s, stopping at 10 HP on easy and 1 HP on normal.
Sprinting alone empties a full bar in about 2.5 minutes once saturation is gone [S46 estimate].
**Don't Starve** [S48]: a day is 8 minutes, 16 segments of 30 s, split into day/dusk/night by
season; hunger 150 for the default character draining ~75 per day, i.e. about 2 days (16 min)
from full to starving [C].

**Day and night** [S47]: Minecraft's cycle is 20 minutes (24 000 ticks): about 10 min day,
1.5 min dusk, 7 min night, 1.5 min dawn (another source gives 8 min 20 s night). Hostile spawns
depend on light: in current versions hostiles spawn only at block light 0 on the surface at
night; the night sky light level falls to 4 [S47; sources disagree by version]. Don't Starve's
night is full darkness that kills a player without light [S48, C].

**Death penalty.** Minecraft drops the inventory at the death spot (recoverable for 5 minutes)
and loses experience; Don't Starve ends the run unless revived [C].

### 8.2 Reference behaviours

1. Each tool tier cuts break time for its block family by roughly 1.5-2×; the right tool type is
   3-6× faster than the hand. [M S45]
2. A block above the player's tool tier takes at least 5× longer and drops nothing (tier is a key). [M S45]
3. Ordinary blocks break in 0.2-1.5 s with the right tool of the right tier; no block the
   player must break on the story path takes longer than ~3 s with the expected tool. [M S45]
4. A new player can make the first tool within ~1-2 minutes and the first shelter before the
   first night (~8-10 minutes). [C]
5. Hunger goes from full to empty in 8-20 minutes of ordinary play; hard actions (sprinting,
   fighting) drain it 2-4× faster than standing. [M S46, C S48]
6. At zero food the player loses health slowly (about 5% of max health every 4 s) instead of
   dying at once; on easier settings starving stops at half health. [M S46]
7. Night is 30-40% of the full cycle; dusk gives a 60-90 s warning. [M S47, S48]
8. Hostile creatures spawn only in darkness and never inside a lit area or within a lit radius
   of a light source. [D/M S47]
9. Death drops carried items at the death spot for a recovery window (minutes), or costs a
   fixed share; it never deletes built structures. [C]

---

## Where an arcade engine most often feels janky

Ranked by how much players notice them, across all eight families. Each names the fix's
reference behaviour above.

1. **Sticky or bouncy wall collisions.** Stopping dead or ricocheting off a wall at a shallow
   angle is the single most visible driving fault; developers hit it on every engine [S18].
   Keep tangential speed, low normal restitution (1.3 #7-8).
2. **Linear or instant acceleration and instant stops.** Cars that ramp linearly to a hard cap
   (or reach top speed in a second), and characters that stop in one frame or slide on ice.
   Front-loaded vehicle curves; 3-12 frame foot acceleration (1.3 #1-3, 5.4 #1, 6.3 #1).
3. **Vehicles that vanish or pop when destroyed.** No smoke stages, no fuse, no wreck: the car
   is just gone. Players read the damage ladder as the vehicle's health bar (2.3 #1, #4, #9).
4. **Steering that does not change with speed.** Twitchy at top speed or sluggish in a car park;
   every racing game limits steering by speed [S15] (1.3 #4).
5. **Dropped inputs: no jump buffer, no coyote time, no attack buffer.** The player pressed the
   button and nothing happened (5.4 #3-4, 3.3 #6, 6.3 #4).
6. **Unreadable or too-fast telegraphs** and attacks with no recovery window; damage that feels
   unavoidable (7.3 #1-3).
7. **Hits with no feedback.** No flash, knockback, hit pause or sound on a hit, so shooting and
   punching feel like nothing happens (3.3 #3, 6.3 #8).
8. **Police that appear on screen, arrest during a fast drive, or never let go.** Spawns in view,
   instant busts, no search phase (4.2 #5-9).
9. **Traffic that ignores the player or drives into things.** Cars that do not brake for a stopped
   car, do not react to gunfire, or clip through each other (1.3 #12).
10. **Floaty or symmetric jumps.** A jump that rises and falls at the same slow speed, with no
    early-release cut and no fall-speed cap, feels like the moon (5.4 #5-8).

## Gaps and disagreements

- **Fire-to-explosion fuse and wreck despawn times** for the reference crime games are not
  published; ~5 s fuse is a widely repeated reverse-engineering figure [C]. If it matters, time
  it in play.
- **Wanted cooldown seconds** are community-timed on fan wikis; GTA V does not use a fixed
  radius, so "seconds per star" is an approximation of a line-of-sight search [S24].
- **Responder tables per star** differ between fan wikis and between game versions (and mods
  are frequently confused with the base game) [S24, S28].
- **Dodge i-frame counts** differ by source and by game version (DS1 medium 11 vs the often-quoted
  13; Dark Souls frame data is @30) [S29].
- **Minecraft day split and spawn light level** differ by version: night 7 min vs 8 min 20 s;
  spawn at light 0 (current) vs ≤ 7 (older) [S47].
- **Celeste's jump buffer length** was not read (it lives in the input class); 0.08 s is a
  common quote [C].
