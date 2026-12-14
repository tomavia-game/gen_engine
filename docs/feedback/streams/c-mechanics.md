# Stream C: mechanics that handle like the games people know

Branch `claude/dazzling-turing-xmvez6-mechanics`. Budget share: $5. Request 2 in [../../FEEDBACK.md](../../FEEDBACK.md).

## Goal

The owner calls the mechanics of the live open-world game "Heat Run" janky and asks that the engine mimic existing games more closely, from research on how other games do it. Every game inherits the simulation, so each fix here improves every game, including the ones already published.

## What exists today (starting points; check them)

- The simulation: `packages/sim/` (`ARCHITECTURE.md` there), open-world systems in `packages/sim/src/open/` (`core`, `vehicles`, `crime`, `survival`, `missions`, and the fleshing-out systems). Numbers live in `packages/spec/src/tuning.ts` (`VEHICLE`, `WANTED`, `OPEN`, `OPEN_FAIR`, `FAIR` and the tier tables).
- The bots that must still win: `packages/verify/src/dynamic/` and `dynamic/open/`. The acceptance run is described in `CLAUDE.md`.
- Heat Run's bundle is public on the CDN (`/api/games/arhg8c3druvcv2ef` on the live site gives its URL). Build its world and drive it headless to measure what a player feels.
- What earlier rounds already found and fixed: `docs/STATUS.md`, `docs/OPENWORLD.md`, `docs/FLESHOUT.md`.

## Deliverables

1. **Research** in `docs/feedback/research/mechanics-reference.md`: for each mechanic family the engine has (driving, traffic and collisions; vehicle damage and destruction; shooting and melee on foot; the wanted level and pursuit; side-view movement; top-view movement and dodging; boss fights and telegraphs; the survival loop), how well-known games implement it and what makes it feel right: the curves, the timings, the forgiveness windows, the feedback. Public sources (developer talks, postmortems, technical write-ups, community measurements), named. Use web search. Structure and mechanics only: no names, characters, maps or missions of an existing game reach game text or code.
2. **A parity checklist with tests**: for each family, the reference behaviours as assertions on the sim (for example: how long a car takes to reach top speed, how steering tightens and loosens with speed, what the handbrake does, how collision damage scales with closing speed, the sequence from heavy damage to fire to explosion and what the blast does around it, what happens to people inside, what a wreck is afterwards). Where the sim falls short, that test fails first and the fix makes it pass.
3. **The fixes**, driving and vehicle destruction first, then what your measurements and the study's first round rank highest. Numbers go in `tuning.ts`, never in prompts or specs.
4. **The destruction states and events** as a small additive contract in `packages/spec/src/sim.ts` (what a vehicle or a breakable goes through, and the events fired), agreed with stream B, which draws them.
5. **Proof nothing was lost**: determinism (seeded RNG only, no clock), the fairness floors, the golden hashes where they apply, the open-world acceptance run, and the bots still winning both reference games. If driving changes, the open-world bot's driving is yours to keep working.

## Interfaces

- **B (visuals)** draws every state and event you add; agree the contract in the first hours and tell the lead.
- **G (difficulty)** changes the bots' skill model and the balance step in `packages/verify/src/dynamic/`. Keep your verify edits to what the bot needs to drive and fight under the new mechanics, and tell G what you change there.
- **H (telemetry)** reads sim events; new ones flow to it without work from you.
- **J (study)** sends issues in the sim through the lead.

## Acceptance

- The parity tests pass and are part of `pnpm vitest run packages/sim`.
- Heat Run, driven headless with scripted input: a before and after table in this doc for the measures you chose (time to top speed, turning circle at speed, stopping distance, what a head-on crash does, time from fatal damage to explosion).
- The acceptance run passes on seeds 1 to 5 for both reference games; a game without `spec.open` behaves as before.

## Notes and log

### Design (2026-12-14, first hour)

**What was found reading the code** (`packages/sim/src/open/vehicles/`, `VEHICLE` in `tuning.ts`):

- Acceleration is linear to top speed; letting go of the throttle brakes almost as hard as accelerating (`coast` 0.9), so a car feels sticky rather than rolling.
- A wall hit removes the velocity into the wall but never turns the car: a glancing touch leaves the nose pointing into the wall while the car grinds along it. Vehicle pairs exchange momentum along an axis only; an off-centre hit never spins anyone.
- Damage has two states only: fine, then at 0 hp burning for `wreckDelay` 3 s (`Flag.Wrecking`) and gone. The explosion removes the entity (`g.remove`), so there is no wreck: that is why Heat Run has nothing to draw. Damage never changes how the vehicle drives until it burns. The blast damage is flat inside the radius and pushes nothing but enemies.
- The collider is one axis-aligned square per vehicle. That stays (an oriented box would change every lane-fitting rule and the bot); it is listed as a known weakness.

**The destruction contract** (additive; new file `packages/spec/src/destruction.ts`, one flag and optional event fields in `sim.ts`). Proposed to stream B; B draws each stage and event.

- Stages of a vehicle, derived, never stored: `DamageStage = "intact" | "dented" | "smoking" | "burning" | "wreck"`. `damageStage(view)` is a pure function of `hp / maxHp` and flags that every renderer can call on any `EntityView`, including in games published before this round: `Flag.Wrecked` gives `wreck`, `Flag.Wrecking` gives `burning`, at or under `VEHICLE.stage.smoking` of max hp `smoking`, at or under `VEHICLE.stage.dented` `dented`, else `intact`.
- `Flag.Wrecked = 1 << 23`: the burnt husk left after the explosion. It is still an entity of kind `vehicle` (same id, ref, position and heading, `anim: "dead"`, hp 0): solid, pushable by other vehicles, never enterable, never damaged again, never driven. It stays `VEHICLE.wreckLinger` seconds and is then removed once the player cannot see it (or at `wreckLingerMax` whatever they see); at most `VEHICLE.wreckCap` husks exist. A husk is not saved: after a load it is gone.
- New event `{ t: "destruct"; id; kind: EntityKind; ref; stage: DamageStage | "gone"; from: DamageStage; x; y; dir; cause: "crash" | "shot" | "blast" | "fire" | "world" }` at every change of stage (`gone` when a husk is removed, so the renderer can fade it). The existing `vehicle` event with `state: "wreck"` still fires when burning starts, and `explosion` still fires at the blast; both keep their meaning so current audio and effects keep working.
- Optional fields on existing events: `explosion.source?` (entity id of what blew up) and `explosion.chain?` (true when another blast set it off); `crash.other?` (entity hit, 0 for a wall), `crash.nx?`, `crash.ny?` (contact normal, for sparks at the contact side), `crash.dmg?`.
- The sequence: damage lowers hp through the stages (smoking also takes `VEHICLE.smokingTop` off the top speed and misfires acceleration); at 0 hp the vehicle burns for `wreckDelay` with the blast circle telegraphed (unchanged fairness: the player can always get out); the blast hurts with a falloff from the centre, pushes vehicles and walkers outward, and sets a vehicle it kills burning with the shorter `chainDelay` (still at least `FAIR.minTell`); occupants: AI crews get out when burning starts (as today), the player still inside at the blast is thrown out and hurt (as today); the husk remains.
- Breakable objects keep their `object` event with `state: "break"` this round; `destruct` carries `kind` so they can join later without a contract change.

**Driving** (numbers in `VEHICLE`, measured before and after on Heat Run's own spec and world):

1. Front-loaded acceleration: thrust falls as speed nears the top, so half the top speed comes early and the last tenth takes a while; time to top speed stays per kind.
2. Coasting rolls: engine braking is a fraction of what it is now; the footbrake and handbrake keep their strength.
3. Glancing wall hits deflect: under a contact angle the heading swings along the wall and most of the speed is kept, no damage under the crash speed; a square hit still stops and damages.
4. Off-centre vehicle hits spin the lighter vehicle (a tap on the rear quarter turns a car round), with AI drivers recovering through their normal steering.
5. Damage that drives: the smoking stage lowers the top speed and acceleration.
6. Explosion: falloff, push, chain reaction, husk.

**Other families**: side-view and top-view movement, on-foot combat, the wanted level, bosses and the survival loop get parity tests from the research note; fixes where a test fails and the fix is safe for the bots.

**Parity tests** live in `packages/sim/src/parity/` (one file per family), run in `pnpm vitest run packages/sim`, and read their thresholds from one table (`parity/reference.ts`) that cites the research note.

**Measurement**: `packages/verify/scripts/handling.ts <bundle.json>` builds the game's world from its seed and drives its vehicles with scripted input; it prints the table in "Measurements" below.

**Work packages**

| Package | Who | Files |
|---|---|---|
| R: research note | worker | `docs/feedback/research/mechanics-reference.md` |
| M: measurement script and the before table | stream lead | `packages/verify/scripts/handling.ts` |
| X: destruction contract, stages, blast, husk | stream lead | `packages/spec/src/destruction.ts`, `sim.ts`, `tuning.ts`, `vehicles/collide.ts` |
| D: driving handling and collisions feel, the bot's driving kept working | worker | `vehicles/drive.ts`, `vehicles/collide.ts` (pair and wall contact), `tuning.ts`, `verify/src/dynamic/open/drive.ts` only if needed |
| F: side-view and top-view movement parity | worker | `packages/sim/src/parity/`, movement code |
| K: combat, wanted, boss, survival parity | worker | `packages/sim/src/parity/`, the systems the tests point at |

**Decisions**

- A husk is not saved and world-spawned vehicles that blew up stay gone (as today). Reason: saves stay the same shape and old saves load unchanged.
- The square collider stays. Reason: lane fitting, traffic and the bot's driving are all built on it; the gain does not pay for the risk in this round.
- The player inside a vehicle at the blast is thrown out and hurt, not killed. Reason: the open-world fairness floors; the burning warning already tells them to get out.
- Verify edits are kept to what the bot needs to drive under the new handling; stream G is told of each.

### Spend

$0.00 of $5. No paid model or image call was made: research used the session's own web search, everything else ran locally.

### Evidence (rows of docs/feedback/ACCEPTANCE.md)

- **2.2** (with B): sim side proven by `packages/sim/src/parity/destruction.test.ts` (11 tests: stages and their events, slower when smoking, fuse, blast falloff, push, chain reaction, the wreck that stays, removal out of sight, the cap, saves) and by `handling.ts` on Heat Run's bundle: after the blast the vehicle is "burnt wreck (solid)" with events `vehicle:wreck destruct:burning explosion destruct:wreck` (before: "nothing (entity removed)"). The browser replay after the deploy is B's and J's.
- **2.3**: the table below (Heat Run) and `packages/sim/src/parity/driving.test.ts` (26 assertions; the value before and now for each is in "Parity results" below).
- **2.4**: `docs/feedback/research/mechanics-reference.md`; each parity file cites the section its thresholds come from.

### Parity results (what each family's tests found and what changed)

Tests are in `packages/sim/src/parity/` (its README says which thresholds are measured reference values and which are chosen here). Totals on this branch: 8 files; every assertion passes, 1 is skipped and 13 are kept as todos with their measured value and the reason.

**Driving** (`driving.test.ts`; sedan unless said; all bands chosen here, no measured source exists):

| Behaviour | Band | Before | Now |
|---|---|---|---|
| Time to 50% of top speed as a share of time to 99% | 0.2 to 0.35 | 0.51 | 0.29 |
| Time to 90% as a share of the kind's `accel` seconds | 0.6 to 1.2 | passes | 0.92 |
| Coasting from top speed to a stop | 4 to 6 s | 2.4 s | 4.5 s |
| Coast time against footbrake time | at least 3 times | 2.9 (distance) | 5.3 |
| Footbrake against the time to reach 99% | at least 2.5 times faster | passes | 3.1 |
| 30 degree glance at top speed: speed kept, heading | at least 0.6, within 10 degrees of the wall | 0.40, nose-in | about 0.85, 1.5 degrees |
| 20 degree glance: damage, speed kept | none, at least 0.8 | not asserted | passes |
| Yaw rate at top speed against its peak | 0.45 to 0.6 | 0.71 | 0.55 |
| Handbrake turn from 60% of top speed: 45 degrees | within 1 s, losing at most 30% | not asserted | 0.25 s, 26% |
| Tap on the rear quarter: the struck car turns | 60 to 120 degrees | 0 | about 64 |
| A van turns from the same tap | under 0.6 of a car | 0 | about 0.4 |
| Centred hit | under 5 degrees | 0 | 0 |
| Ramming a parked twin at top speed: own damage | at least 5% of hit points | 0 | about 13% |
| Traffic driving into a still player | no damage, no spin | passes | passes |
| A scooter into a van: the van's speed change | under 25% | not asserted | about 18% |

**Destruction** (`destruction.test.ts`): 11 tests, listed under Evidence 2.2.

**Side view** (`side.test.ts`; measured sources for most bands): already inside the bands before this round: run to top speed 6 frames, stop 5, coyote time 6 frames, jump buffer 7, shortest hop 0.27 of a full jump, apex hang gravity 0.55, fall gravity 1.6 times rise, head corner correction, wall-jump lock 9 frames, dash 4.1 tiles in 11 frames. Built, off by default: a dash that clips a ledge's lip pops onto it (`SIDE.dashLedgeSnap`); a wall jump works with the wall up to 0.2 tiles away (`SIDE.wallJumpReach`; reach 0.07 to 0.27 body widths). Built but off (`SIDE.ledgeSnap: 0`): catching a ledge the player falls just short of, because the guide-following bot then climbs somewhere it never leaves. Todos: the hang band is narrower than the reference (0.12 against 0.25 to 0.5; widening it raises the jump past `sideEnvelope`), terminal fall speed against jump speed (1.33 against 1.5 to 2.3; worldgen reads it).

**Top view** (`top.test.ts`): already inside: walk to top speed 5 frames, stop 4, diagonals normalised, dodge 13 frames and invulnerable throughout, presses buffered 10 frames, 0.9 s of invulnerability after a hit. Built but off: in regional games a hit that pushes the player clear (0.27 to 1.27 body widths with `TOP.knockbackHold` at 0.1 s). It is 0 because two committed gameplay elements lost their bot proof with it; a todo. Tried and taken back: the dodge cooldown at 0.55 s (convention 0.2 to 0.6): with the combat changes the open-world bot lost the survival reference game's finale on seed 4, so it is 0.7 as before and a todo. Todos: dodge length (5.7 body widths, longer than the reference, must not shrink), a vulnerable tail on the roll.

**Combat** (`combat.test.ts`): built, off by default (see the table of switches in the Log): top-view guns with `facing` or `twin_stick` aim soft-lock within 20 degrees of the aim when the line of fire is clear (`FEEL.aimAssistDeg`; before, a shot 12 degrees off missed). Already inside: no gun startup, 5 to 13 shots a second, reloads 0.8 to 1.8 s that can start early, 2 to 4 pistol hits on an ordinary enemy, hit-stop 3 to 9 frames, melee startup 1 frame and whole swing 11 to 20, combo presses buffered, stagger 0.25 s.

**Wanted level** (`wanted.test.ts`): changed: five stars clear in 90 s out of sight (was 92; `WANTED.escape[5]`). Already inside: heat only from seen crimes, arrest and no shooting at one star, more responders per star, pursuers spawn past every camera, the search circle, the garage. Todos, each would make the chase harder: three stars at once for hitting an officer, roadblocks, a car switch moving the search.

**Bosses** (`boss.test.ts`): built, off by default: a boss does no contact damage during its intro and its phase change (it hurt a player standing in it). Already inside: every telegraph at least 0.4 s at every speed tier, 1.0 s recovery, no pattern twice running, at most four minions, a telegraph-reading bot takes no hits. Skipped, for stream G: 0.8 s minimum on area warnings (0.425 s today at speed 5); every version made the bot miss the Emberwake boss's time budget.

**Survival** (`survival.test.ts`): changed: each tool tier is at least 1.5 times faster than the one below (`BLOCKS.power` tiers 3 to 5), hunger lasts 8 to 20 minutes from full (was 5 to 15; `NEEDS.hungerSeconds`), dusk is announced 60 s ahead (was 30; `CLOCK.duskWarning`). Already inside: the right tool is 3.2 times faster than a bare hand, wrong-tier blocks never break, first tool in about 12 s, starving never kills, night is 37.5% of the cycle, no hostile spawns in light or near home.

### Replay gate

`scripts/replay-gate.sh` against `docs/feedback/replay/main-before.tsv`; verdicts in `docs/feedback/streams/c-mechanics/replay-after.tsv`. The compare output is in the Log below (latest run). What the runs taught:

- The bots' paths are sensitive to any timing change: a stored game can flip between pass and fail with no fault in the change. Three such flips were traced to faults that exist on the round's opening code and show only on some paths:
  1. A sealed room with a non-objective enemy left alive in it: the hunt goal reports "no walkable path" instead of clearing the room (flesh-b and flesh-c "make GTA", seed 9153). Reproduced on the opening code by playing the finale on its own. Stream K has it.
  2. A hunt that walks into another region's entrance and then stands inside it (flesh-d "make minecraft", seed 9153, `gloom_den`). Stream K has it.
  3. A vehicle boarded inside a lot ringed by posts: the bot drove at the same post, reversed straight back and repeated. Fixed here in the bot (`verify/src/dynamic/open/drive.ts`: from the second reverse in a row it comes forward to one side, and headway is not judged meanwhile). This was the one case where the handling change itself (more thrust off the line, less yaw) removed the luck the old path depended on.

**Final run for the 23:00 hand-in** (code of `2653037b`, body rule off; verdicts in `replay-after.tsv`, output in `replay-after.txt`): 14 pass, 27 fail. Against a gate run on the integration branch earlier the same evening: 19 unchanged, 0 fixed, 9 "broken", and every one of those nine carries only static codes of the open-world stream's newer checks (`open.ending_unreachable`, `open.companion_early`, `open.faction_shared_member`, `open.key_early`, `city.job_unnamed`) or the documented finale codes; none has a playtest line. Playtest lines that differ from that integration run:
- `ringside-couriers` seed 1321390350 (already failing on static codes): the story mission "Nell's Way Out" now fails ("The Spire Security saw you", after a retry). This stream's: taking the vehicle floor, the loaded gun or the doorway parking out each makes it pass, taking the Interact rule out breaks another mission instead. A stealth escort whose result turns on bot timing; not fixed.
- the frozen island seed 24991 #1: a mission timeout became a mission stuck ("The Starglass Key", reach a place); it fails either way on integration.
- the frontier valley seed 9153: its mission timeout is gone.
- Clockwork Mouse seed 651536832 passes with the body rule off (fails with it on, see the Log).
- `ringside-couriers` seed 1542599689: every story mission won; the activity "Parcel Run" is never taken (its giver offers another job first, for ever), which is the same on integration alone and is with the open-world stream.

### Evidence for the design review's items (docs/feedback/reviews/design-review-1.md)

- **Design review 14, motion in the browser**: `packages/runtime/scripts/motion-check.mjs` drives the real player in a headless browser (virtual 60 Hz, real key events) on Heat Run's bundle and the city fixture in the three cameras and the 2D fallback. Before and after tables: `c-mechanics/motion-before.md`, `motion-after.md`. Headline numbers on Heat Run: camera lag behind the car's heading in a full-lock turn, chase 98.6 to 12.6 degrees mean and first person 98.6 to 5.4; on a 50 Hz display 20 of 49 cruising frames repeated or skipped a sim step, now 0; frames per second in the slalom where the car's picture stepped by more than 10 degrees, chase 2.51 to 0; input reaches the sim and the drawn car in the same frame, before and after (no input fault found). Blind judging: `c-mechanics/motion-judging.md` (three judges: chase and first person 3 of 3 for the new build; overhead 0 of 3, two preferred the old fixed view with low confidence; 2D no visible difference). The pass or fail flow for the combined browser run: `scripts/heavy.sh --browser node packages/runtime/scripts/motion-check.mjs --flow --out DIR` (14 steps, about 30 s; 14 of 14 pass on this branch, and the 50 Hz and camera-lag steps fail on the code before it).
- **Design review 9, stored games**: see "Replay gate".
- **Design review 34, sources**: `packages/sim/src/parity/README.md` and the head of each parity file say which thresholds are measured and which are chosen here; the blocked pages were sent to the lead and are listed at the top of the research note.

### Measurements

Heat Run (`arhg8c3druvcv2ef`, its own spec, world and seed), `packages/verify/scripts/handling.ts`. Before is the round's opening code; after is this branch. Each cell is before → after.

| Measure | rust_scooter | street_sedan | neon_viper | cargo_van | police_cruiser |
|---|---|---|---|---|---|
| time to 50% of top speed (s) | 0.8 → 0.55 | 1.12 → 0.77 | 0.92 → 0.62 | 1.7 → 1.17 | 1.1 → 0.77 |
| time to 99% of top speed (s) | 1.6 → 1.92 | 2.18 → 2.63 | 1.78 → 2.15 | 3.37 → 4.08 | 2.18 → 2.63 |
| coasting from top speed to a stop (s) | 1.75 → 3.27 | 2.4 → 4.5 | 2.23 → 4.22 | 3.3 → 6.12 | 2.42 → 4.53 |
| coasting distance (tiles) | 12.59 → 19.34 | 19.42 → 29.83 | 34.9 → 53.62 | 16.48 → 25.3 | 24.28 → 37.3 |
| stopping distance, footbrake (tiles) | 4.28 (same) | 6.64 (same) | 5.76 (same) | 6.29 (same) | 8.29 (same) |
| turning circle radius at full throttle, 60 degree steer (tiles) | 3.03 → 3.44 | 5.61 → 6.41 | 11.24 → 12.79 | 5.48 → 6.29 | 7.08 → 8.02 |
| head-on into a wall at top speed: hit points lost (%) | 27.5 (same) | 13.33 (same) | 50.5 (same) | 2.14 (same) | 18.67 (same) |
| 30 degree glance along a wall, stick held: share of speed kept | 0.03 → 0.76 | 0.06 → 0.82 | 0 → 0.12 | 0.39 → 0.8 | 0.06 → 0.82 |
| ... heading swung along the wall (degrees) | 0 → 27.28 | 0 → 28.41 | 0 → 23.3 | 0 → 28.99 | 0 → 28.41 |
| ramming a parked twin at top speed: own hit points lost (%) | 0 → 27.5 | 0 → 13.33 | 0 → 50.5 | 0 → 2.14 | 0 → 18.67 |
| fatal damage to blast (s) | 3.02 (same) | 3.02 (same) | 3.02 (same) | 3.02 (same) | 3.02 (same) |
| what is left after the blast | nothing (entity removed) → burnt wreck (solid) | nothing (entity removed) → burnt wreck (solid) | nothing (entity removed) → burnt wreck (solid) | nothing (entity removed) → burnt wreck (solid) | nothing (entity removed) → burnt wreck (solid) |

Reading it: a car now gets off the line faster and takes longer over the last tenth (the reference shape: half the top speed in the first 20 to 35% of the time), rolls when the throttle is released instead of stopping in two seconds, turns less sharply at speed, slides along a wall it brushes instead of sticking nose-in, is damaged by the crashes its driver causes, and leaves a burnt wreck. Stopping distance, head-on damage and the fuse were already inside the reference ranges and are unchanged. The fast car (speed tier 5) still loses most of its speed and half its hit points on a 30 degree glance at its top speed: at 31 tiles per second the speed into the wall is itself a hard crash.


### Log

- 2026-12-14: design written; research worker started.
- Contract agreed with stream B and the lead: one derivation (`damageStage` in `destruction.ts`, thresholds in `VEHICLE.stage`), stages `intact, dented, smoking, burning, wreck`, `gone` only as an event value. B dropped its own thresholds.
- Research note written (48 sources; its limits are stated at its top: most vehicle numbers are conventions, the platformer numbers are measured from source code).
- Destruction landed (`12f3ef1`): stages, the `destruct` event, blast falloff, push and chain reaction, the wreck that stays. Sim, open-world bot, runtime tests and the acceptance run passed on it.
- Driving landed (worker D, merged): `thrustAt` (front-loaded), rolling coast for the player's vehicle only (AI traffic keeps its engine braking so junction timing is unchanged), `turnRateAt` falling to `turnAtTop` of its peak, glancing wall hits (`glanceAngle`), spin from off-centre hits (`ai.spin`), and the player's car paying for the share of a crash its own motion brought. The bot needed no change. One recorded hash (`combat/look.test.ts`, city) was re-recorded on purpose: traffic drives with the new model.
- Movement and combat workers merged (see "Parity results"). The top-view dodge cooldown was tried at 0.55 s and put back to 0.7: with the combat changes the bot lost the survival reference finale on seed 4.
- Browser motion merged (worker P): `render3d/open/smooth.ts`, camera follow in `rig.ts` and `orbitCam.ts`, interpolation from the pose one tick back. Open question from the blind judging: from above, two of three judges preferred the old view that turns later; the overhead follow (`MOTION.follow.overhead`, 0.15 s) is the knob.
- Two faults handed to stream B's `draw()`: the view hysteresis hook (`dirFrame(c.dir, camYaw, c.view)`; C adds the line once B's drawing work is on the integration branch) and the wreck's apparent heading (B fixed it: the burnt body uses the car's own directional frames).
- Decisions after review: the driven vehicle takes `VEHICLE.spinPlayer` (0.4) of a spin, so the player's tap turns the other car more than their own; smoking AI vehicles are slower too (`damageTop`); the crash event carries `other`, `dmg` and, for vehicle pairs, `nx, ny` (a wall hit has no direction yet).

- Hand-in for Milestone 1 sent: commit `80a2c7d8` (typecheck of everything clean; sim, spec and runtime 2218 tests passed; open-world bot tests 85 passed; acceptance run 2 of 2; replay gate 24 unchanged, 1 fixed, 2 broken, both bot softlocks stream K took; browser flow 14 of 14).
- Study round A, issues #90 and #91 (the goat-riding game), merged after the hand-in:
  - **#90, a mount told to "Drive to".** Root cause: every engine-written line about vehicles had car words written into it, with two unrelated special cases for mounts; tests only used the city fixture and no text check ties the verb to the vehicle kind. Fix: one table, `VEHICLE_WORDS` in `packages/spec/src/vehicle-words.ts` (drive, ride, sail; get in or on; the noun), read by the sim through `guide/ride.ts` and by the pipeline's text pass; a line that names no vehicle takes the words of what the player is in, else of what the game has. Tests: `guide/ride.test.ts` (9 cases fail on the old code), `vehicle-words.test.ts`, `pipeline/src/text/open-text.test.ts`, `runtime/src/ui/labels.test.ts`. Left: compile's default stage text (`compile/open/missions.ts`) still says "Drive to" when a model leaves a stage line empty, and model-written dialogue is not checked for the verb.
  - **#91, riding over a doorway took the rider inside on foot.** Root cause: `checkExits` took any exit the player's centre touched, and a driver's centre is the vehicle's, so every vehicle kind entered buildings and left the vehicle behind; no test drove over a door. Fix: a driving or riding player does not take an exit (a hint says to get off or out first), and the guide's "enter" line says so. Test: `open/vehicles/doorway.test.ts` (8 cases fail on the old code, including a race started on a doorstep).
- Second hand-in sent: commit `423704f8` (the two study fixes and the overhead camera decision below). Checked: typecheck clean; sim, spec, runtime and the pipeline's text and identity tests 2283 passed; acceptance run 2 of 2; verify 480 passed.
- Decision, from the lead after the blind judging: the overhead camera keeps its old trail (commit `6f8cad28`); the damped follow is used for chase and first person only, and stays available from above behind `MOTION.overheadFollow` (off) until a second judging round with more captures.
- Whole suite run on the branch (`pnpm test`): 4138 passed, 6 failed. Four failures are in `packages/evals` (a slot count of 18 against 17 in the match suite's gold files) and fail the same way on the integration branch without this stream's work: stream A's. Two were ours: `packages/pipeline/src/elements/library.test.ts`, the proofs of the gameplay elements `tithe` (top view, healer) and `overreach_warden` (top view, shielded), broken by the knockback carry in regional top view (the bot was pushed out of reach on every seed). The pipeline package's tests had not been run before the first hand-in; that was the miss. Fix: `TOP.knockbackHold` is 0 (the old behaviour), the target kept as a todo. Lesson: a change to on-foot feel must run `packages/pipeline/src/elements` too, because the element library is proven by bots on the sim.
- Ruling from the lead after the stacked integration run: for Milestone 1 a regional game plays on foot exactly as before. The stacked run showed what this stream's own checks had missed: the element proofs (above), the difficulty stream's recorded bot runs on a regional top-view game (times, deaths and damage moved) and a stored side-view game whose boss an invulnerable bot no longer beat inside the limit. The replay gate reports only pass or fail of stored games, so it did not show that drift.
- Answer (the lead's option a): every on-foot change that can alter a regional bot's playthrough is behind a number or switch and off. With them off, `packages/pipeline/src/elements/library.test.ts` and the whole of `packages/verify/src/dynamic/human` pass unchanged, which shows nothing else in this stream's merge moves regional play. The boss body rule (`FEEL.bossBodyInAttackOnly`) is one more such switch: built, tested, off (see the 21:15 entry).

  | Change | Switch | Now | Built value (tested by the parity file, which turns it on for itself) |
  |---|---|---|---|
  | Top-view aim assist | `FEEL.aimAssistDeg` | 0 | 20 |
  | Boss harmless during intro and phase change | `FEEL.bossCalm` | false | true |
  | Dash pops onto a clipped ledge | `SIDE.dashLedgeSnap` | 0 | 0.25 |
  | Wall jump from slightly off the wall | `SIDE.wallJumpReach` | 0.06 (the old reach) | 0.2 |
  | Catching a ledge when falling short | `SIDE.ledgeSnap` | 0 | 0.2 |
  | Knockback that carries (regional top view) | `TOP.knockbackHold` | 0 | 0.1 |
  | Top-view dodge cooldown | `TOP.dashCooldown` | 0.7 (as before) | 0.55 |
  | Overhead camera's damped follow | `MOTION.overheadFollow` | false | true |

  They go on in Milestone 2 one at a time, each with the bots taught first and the element proofs, the recorded bot runs and the replay gate rerun.
- Still on, on purpose, and open-world only: driving, destruction, the chase and first-person camera follow, hunger, the dusk warning, tool tiers, the five-star escape time, the mount wording and the doorway rule. Two recorded open-world bot runs in `verify/src/dynamic/open/human.identity.test.ts` differ because of them (a city mission 81.9 s to 76.6 s; a survival mission's log); the difficulty stream re-records those once.
- Final tip for Milestone 1: `25596c60`. On it: typecheck clean; acceptance run 2 of 2; vehicle, parity, element-proof, recorded-bot and open-world bot tests pass except the two recorded open-world runs that differ on purpose.
- Two stored games the lead traced to this stream's merge:
  - Tick Tock Climb (`docs/study/2026-12-14/bundles/clockwork-mouse.json`): an invulnerable bot no longer beat its boss inside the limit. Passes again with the on-foot changes off. Which of them did it is not isolated (the boss switch, the wall-jump reach or the dash ledge pop); it must be named before any of them goes on.
  - flesh-f "make GTA", seed 1234, "Burn Notice": the giver stood between a van the bot had left, a parked car and a wall; the van's door was nearer, so the sim's prompt and the press went to the van, and the bot kept trying a "clear spot" that was not clear. A fix in the bot (`open/bot.ts`) was made and later removed in favour of stream K's own. A sim rule was tried too (the guide's target takes the press over a vehicle parked beside them) and taken out: it is the better behaviour for players, but it shifted a knife-edge finale of the city reference game on seed 2 in the acceptance run. It is a Milestone 2 candidate. Still open in that file: the next mission, "Ride Out", now sticks on its escape stage; not diagnosed.
- The eval result files a workflow committed to this branch were removed.
- Code review 5 (an independent reader on the simulation changes) and the follow-up tip `caf1f330`:
  - The guide and the side jobs pointed at a burning vehicle or its wreck as the next target ("Wreck 3 police cars" stayed on the first wreck). Fixed: `describe.ts` (destroy planner, `trackedEntity`) and `jobs.ts` (`liveEntity`, `lastVehicle`) skip `Flag.Wrecking` and `Flag.Wrecked`. Test in `missions.test.ts`.
  - A rider told "Get off to go in" who got off on the doorway was not taken in (a guard waited for them to step off and back on, and the vehicle left on the door blocked the way). Fixed in `logic/index.ts`: getting off or out on a doorway goes in (`exitRide` holds the exit's id). Tests in `open/vehicles/doorway.test.ts`.
  - A mount went through smoking, burning and a blast like a car. Fixed: a mount has no damage stages, is not slowed, never burns or explodes and leaves no wreck; at 0 hit points the rider is put down unhurt, the animal leaves, missions see a wrecked vehicle, and renderers get one `destruct` event with stage `gone`. `damageStage(view)` cannot know the kind, so renderers must not call it for mounts (stream B's rule does not).
  - The vehicle the player is in always gets the long fuse, also when a blast finishes it off. Not done: chained blasts 1.2 s apart can outlast the 0.8 s of invulnerability of a player on foot between two cars.
  - This stream's two edits in the open-world bot's talk step were removed again: stream K's bot handles a giver wedged behind a parked vehicle, and the two together lost a finale of the city fixture in the acceptance run. Only the driving sidestep remains of this stream's bot edits.
  - Checked: acceptance run 2 of 2; the stored city game flesh-f seed 1234 has all eleven missions won (its only issue is the old static one); Tick Tock Climb passes; element proofs and recorded bot runs pass except the two open-world recordings that differ on purpose.
- Isolated after the hand-in, each switch turned on alone against the recorded runs (`packages/verify/src/dynamic/human`, the element proofs, the acceptance run, the Tick Tock Climb replay):
  - `FEEL.bossCalm` on: everything passes unchanged. Nothing is known against it; it can be the first on-foot change to come back.
  - `SIDE.dashLedgeSnap` 0.25: `human/tough.test.ts` passes.
  - `SIDE.wallJumpReach` 0.2: `human/tough.test.ts` fails. This is what slowed the invulnerable bot against the stored side-view boss. The slide still uses the old reach; the wider one only decides whether a jump press in the air counts as a wall jump (`player/side.ts`, `nearWall`). So with it on, a jump pressed within 0.2 tiles of a wall, for instance beside an arena's wall, becomes a wall jump away from it where it was a double jump or nothing before, and the bot's planned jumps go elsewhere. Before it comes back it needs a condition a person would expect (for example only when the stick points at the wall) and the bot's jump planning must know the rule.
- Study round A, second batch (#130 a gun handed over with no rounds, #131 a truck no faster than sprinting, #139 the player walking into the person they talk to): with a fixing worker, for Milestone 2.
- Study round B (Fog and Rye, Pearls in the Snow):
  - **#131, the Beer Truck no faster than running.** Root cause: a vehicle's top speed came from its tier and kind alone (heavy tier 2: 13 x 0.75 = 9.75 tiles/s) while the player's sprint came from the player's tier (tier 3: 6 x 1.45 = 8.7), and nothing compared the two; the handling script and the timer floor (`OPEN_FAIR.minSecondsPer100`) only look at vehicles. On the road the keyboard's steering (a target 60 degrees off the nose costs up to `cornerSlow` of the speed) took the rest. Fix: `VEHICLE.minOverSprint` (1.6): while the player drives, a land vehicle tops out at least 1.6 times the game's sprint; acceleration and turn rate scale with it, so the vehicle drives the same lines at each share of its top speed, only quicker (a heavy keeps its 3.4 s to top speed and its turning circles; with the turn rate scaled only by the square root, the driving bot's sidestep round a row of posts in `verify/src/dynamic/open/sidestep.test.ts` no longer fitted). Traffic, AI drivers, mission timers and chase shares keep the tier speed (`vehicleStats(spec, ref, player)`, `statsOf` picks by `vdata(g).drive`). Fog and Rye's truck: 9.75 to 13.92 tiles/s, time to half speed 1.17 s before and after, sprint 8.7. Test: `open/vehicles/floor.test.ts` (five cases fail on the old code: the whole table, the player-only floor, and three slow vehicles against a measured sprint).
  - **#130, the story's Revolver with 0 rounds.** Root cause: the arsenal's "first magazine for free" filled only from rounds already held, so a gun in the starting secondary slot with no ammo among the starting items began empty, and the reward copy of it joined the wheel without rounds (the second-copy rule looked only at the wheel); a new gun was drawn only over melee, so the Drum Machine Gun stayed holstered behind the empty Revolver (it was on the wheel: the HUD reads `arsenal.weapons`, which had it; the card shows the current weapon). The tutorial lesson never looked at ammo. The bots fight with whatever works, so nothing failed. Fix (`open/crime/arsenal.ts`): a gun (not a thrown weapon) seen for the first time gets a full magazine; a weapon item for a gun already owned (wheel, secondary or special) tops it up to full, else adds a magazine of reserve; a new gun is drawn over melee or a dry gun. `guide/hints.ts`: a gun with no rounds gets "The Revolver has no rounds. Buy Revolver Rounds from Ike." Tests: five cases in `open/crime/arsenal.test.ts` ("guns arrive loaded"), four fail on the old code; two older cases changed on purpose (a given pistol arrives loaded).
  - **#139, the player and the person they talk to merged.** Root cause: NPCs are not solid to the player (`collide = false`), the interact range (1.4 tiles from the NPC's edge) lets the player walk onto them, and nothing moved anyone apart once a conversation opened; the bots do not look and the HUD overlap pass checks DOM boxes. Fix (`player/space.ts`, called from the dialogue mode in `modes.ts`): while a conversation is open the player eases back to `TOP.npcSpace` tiles from that person at `TOP.npcPush` (4) tiles a second, through the grid's collision (never into a wall). Walking is untouched: a first version kept the space while walking (solid NPCs with a slide, skipping narrow passages) and the acceptance run showed it blocking a garage entry next to its giver and changing where a chase ended; that version was dropped. Switch: `TOP.npcSpace` 0 for regional games (off; Pearls in the Snow, the game of the report, is regional and stays as it was until the switch goes on), `TOP.npcSpaceOpen` 0.95 for open worlds. Test: `player/space.test.ts` (two cases fail on the old code; the off case shows regional play unchanged).
  - Found while proving #139: `spawn_item` without a place dropped the item 1.5 tiles in front of the player, inside a wall when they faced one (the city fixture's ledger, seed 2, once a chase ended against a building; the bot never reached it). Open worlds now drop it at the player's feet when that spot is blocked; regional games keep the old spot. Test: `logic/spawn-item.test.ts` (fails on the old code).
  - **#125, the Stag back to full health after every fall (Straw Sentinel, regional).** Root cause: `respawn` (`modes.ts`) calls `resetBoss` (`boss/machine.ts`), which puts the boss to sleep at full health for a clean retry, written for a boss room; nothing resets the waves (`d.wave` lives on through a fall), and in a survivor arena the boss shares the wave room, so the boss alone reset while the waves climbed. The bots never fall in that fight, so no playtest saw it. Fix: when the boss's area is still running its waves, `resetBoss` keeps the boss's hit points and phase (it still goes back to sleep and wakes when the player returns, showing the phase it is in); a boss fought on its own resets as before. On, not behind a switch: it changes only that combination, and the element proofs, the recorded regional bot runs and the verify suite pass unchanged. On the study's state `boss-harvest_moon_stag.json`, after the player falls with the Stag at 487 of 1291: 487 kept (was 1291). Test: `boss/respawn.test.ts` (the arena case fails on the old code; the lone-boss case shows the old reset kept). The bots' retry logic does not read the boss's health across a death.
- Milestone 2 work on this branch (the session's worker was restarted mid-afternoon; the 15:00 and 18:00 UTC times were missed and the lead was told):
  - Study fixes merged: #131 (a land vehicle the player drives tops out at least `VEHICLE.minOverSprint` 1.5 times the game's sprint speed; AI drivers and mission timers keep the tier speed), #139 (while a conversation is open the player eases back to `TOP.npcSpaceOpen` from the person; open worlds on, regional off behind `TOP.npcSpace` 0), #125 (a boss sharing its area with running waves keeps its hit points and phase across a fall; a boss fought alone resets as before), spawned items never inside a wall, and from the runtime batch #134 (death and arrest cards say the real cause and cost; additive `SimState.deathTitle`), #153 (the city's offers get their key before a companion's acts), #154 (the end card ignores a key that was down before it appeared; `ui/screens/endGate.ts`), #157 (the weapon card says what a weapon has).
  - The vehicle floor's value: 1.6 and 1.7 each tipped a timing-sensitive bot mission (a stealth stage of a stored game, a tail in the city fixture) while 1.3, 1.45, 1.5 and 1.75 did not. That is the bots' sensitivity, not a property of the rule; 1.5 is in.
  - #130 (a gun handed over arrives loaded; branch `c-study-b`, commit `5e7ea977`) was held back until the difficulty stream's balance step changed and is NOW APPLIED (`0c1a2633` on this branch, on top of that stream's `bc6b4482`; acceptance 2 of 2 with both). Why it was held: with loaded guns the bot does better in the single measured fight of the open-world boss balance (`OPEN_TARGETS.samples: 1`), the balancer strengthens the city fixture's finale boss, and the finale is then lost about half the time on old and new arsenal code alike. Stream G is changing the balance step; re-run the commit on top of that.
  - Switches: `FEEL.bossCalm` on was committed and reverted. Two tests written since Milestone 1 assume it is off (`packages/sim/src/logic/waves-boss.test.ts`, `packages/verify/src/dynamic/human/lost-at-boss.test.ts`), so turning it on needs their owners (streams L and G). Screened alone against the element proofs and the recorded bot runs: the aim assist moves all three top-view recordings; the ledge catch and the wall-jump reach break `human/tough.test.ts`; the knockback carry breaks two element proofs; the dash ledge pop needs one clean re-run (its screen ran with the boss switch on underneath). None is on.
- Study round B, play share: "Fog and Rye" played for an hour in the live player on this machine (`docs/study/2026-12-14-b/data/cannery-row/live`). Two faults of this stream found and fixed:
  - The guide said "walk up to Nell Vance and press E" while E talked to another person standing nearer; the player's target was on T, and the scripted player reopened the wrong dialogue for two minutes. Root cause: `openPull` in `objects/index.ts` only weighted the guide's target (a quarter of the squared distance), so someone more than twice as near still won. Fix: the guide's target always takes the Interact press when in reach. Guard: `open/missions/givers.test.ts` ("E by the person the guide sends the player to").
  - The truck a mission gave stood by the tavern's door, and walking up to it took the player indoors twice. Root cause: `kerbSpot` took the nearest free lane spot to the place asked for, which for a building is at its door. Fix: a spot within `VEHICLE.doorClear` tiles of a doorway is passed over when the lanes near offer a clear one. Guard: `open/vehicles/doorpark.test.ts` (0 of 6 clear before, 6 of 6 now on the city test world).
  - Also seen there, already known: the starting gun empty (#130), a death with no words (#134, fixed here, not yet live). No vehicle was wrecked in that run, so it shows the damage stages firing on the live build (two `destruct` events) but no fire, blast or wreck.

- **21:15 UTC, hand-in tree for the 23:00 deadline.** Onto the stream's tip were merged the difficulty stream's branch (for #130), the loaded-gun fix (`0c1a2633`), the boss body rule (`26a25bf7`, `c55376f3`), the open-world stream's head and the integration branch.
  - City hash `2875241135`: with the Interact rule, doorway parking and the loaded gun taken out of the merged tree the test records the open-world stream's `694517520` exactly, so the value has those causes and the to-do line only. The body rule moves neither hash.
  - **Boss body rule (`FEEL.bossBodyInAttackOnly`): built, tested, shipped OFF.** Decision and reason: with it on, the replay gate loses a stored game (`docs/study/2026-12-14-b/bundles/clockwork-mouse.json` seed 651536832: the mid bot wins the main run, auto-balance then tunes the Brass Owl and the mid bot gives up; PASS with the rule off on the same tree), and twelve recorded human-model tests in `packages/verify/src/dynamic/human` and `study-proof.test.ts` move (legacy five runs, bitbounce, fight, lost-at-boss, plain, purse, tough, #53). With it on: typecheck clean, acceptance 2 of 2, element proofs and state hashes unmoved, `boss/body.test.ts` 43 of 43. The rule: the body deals damage only while `charge` or `dash_combo` strikes after its tell; harmless in idle, stalk, wind-up, stun, recovery, transition and intro; the body was never solid and is not now. Known gap left as is: a charge's front half runs up to half the body's width past the end of the drawn line. To switch on: one line in `feel.ts`, then the balancer's step and those twelve tests (the difficulty stream has the list).
  - Replay gate on the merged tree against a run on integration: the new stuck missions ("take the mission: talk to X", an interior fight at 0 of 3) reproduce on the open-world stream's head alone and not on integration; they are that stream's and it was told with the commands. Two lines are this stream's or this stream's with that one: ringside-couriers seed 1542599689 ("Break the Valve Locks" timeout) and seed 1321390350 ("Nell's Way Out", seen after a retry). Taking any one of the vehicle floor, the loaded gun or (for 1321) doorway parking out makes both win; taking the Interact rule out breaks a different mission. Bot timing, no single cause.

- **Answers to the independent review of the tip (`docs/feedback/reviews/m2-mechanics-tip.md`).**
  - Body rule, 1c: ran myself with it ON (merged tree `57337ecc`): typecheck clean; acceptance 2 of 2; sim, spec, runtime and pipeline suites 4670 passed, 2 failed (the old premise in `boss/dodge-tall.test.ts`, since restated); verify 770 passed, 13 failed (twelve recorded human-model runs and verdicts, and the known `human.identity` m5_relays); replay gate: Clockwork Mouse seed 651536832 PASS to FAIL. Not run by me: the scripted real-player fights (the difficulty stream's). So it ships off. 1a and 1b (the warning must cover the body's rear half and the whole run; today's test allows the overshoot) are accepted and are the first work on the rule after round C, with an open-world boss under the rule and a save and load in mid strike.
  - 7a fixed: the companion to-do line no longer names `{option}` (beside a property or a job sign that key buys or starts the job); it names the choice, `pick "Ask <name> to come along" from the choices shown beside them`, which shows its own key (`open/life/todo.ts`, `open/tutorial/glue.test.ts`). Left open: with a property and a job sign both in reach the choice has no key of its own (T and U are taken) and is reached only from the list.
  - 7b fixed: one list of thrown kinds, `THROWN_WEAPON_KINDS` in `@gen/spec` tuning, read by `open/crime/arsenal.ts` and the HUD's `ui/open/ammo.ts` (`ammo.test.ts`).
  - What the player is sent to takes the Interact press when in reach (open worlds only, `objects/index.ts` `goalEntity` and `openPull`). Stated exactly, after the second review: the favoured entity is the guide's target, which can be a person or an object, and when the guide has no target in this area it is the target of ANY active quest there, not only the guided one. While that holds, another person or object inside the same reach (a chest, a switch, a shop) does not get the press. "Talk to them first" clears it only when talking moves the target on; a chest beside a giver whose quest is active and not the guided one can stay out of reach of the press for as long as that quest is active, unless the player stands where the giver is out of reach (`FEEL.interactRange`) and the chest is not. That is a fault of the rule as built, on the list after round C with a test of exactly that case (narrow the favour to the guided step's target, and let a second press within a moment go to the next nearest). Getting into a vehicle is decided by the vehicle system and is as before; a door needs no press.
  - The step back while talking (`player/space.ts`) moved through wall collision only, so it could put the player on a pit or a hazard tile. Fixed in two steps: first by the middle's tile, which the second review showed was not enough (a hazard hurts by the body's overlap, so the body could be eased over a hazard's edge with the middle still on floor, and the hazard check after the talk hurt the player and put them back); now the step is taken and judged where it really ends, the way `hazardCheck` judges the player (the same overlap and margin, `HAZARD_MARGIN`; a pit and water by the middle), and undone if it left safe ground. That also settles the reader's smaller note: `moveBody` resolves x and y apart, so the point aimed at is not always where the step ends; judging the end point after the move removes the difference. `player/space.test.ts`: from safe ground beside a hazard, a pit and water; and the reader's case, with `hazardCheck` run after the talk (fails on the first guard).
  - Vehicle floor 1.5 times sprint: 1.6 and 1.7 each lost one bot mission (a stealth stage of the stored flesh-f `make_gta` seed 1234, a tail in the city fixture). Stored games whose result moves with it on the merged tree: `ringside-couriers` seeds 1542599689 and 1321390350 (see the 21:15 entry; neither is a chase or a race, both flip with other changes too) and `open/human.identity` m5_relays (a recorded drive, 76.6 to 101.2 s). The chases and races of the two fixtures pass in the acceptance run on seeds 1 to 5.
  - Contract additions of this stream (all additive): `VEHICLE.minOverSprint`, `VEHICLE.doorClear`, `TOP.npcSpace`, `TOP.npcSpaceOpen`, `TOP.npcPush`, `TOP.knockbackHold`, `SIDE.dashLedgeSnap`, `SIDE.ledgeSnap`, `SIDE.wallJumpReach`, `THROWN_WEAPON_KINDS`, `SimState.deathTitle`, `Flag.Wrecked`, the `destruct` event, the optional `explosion.source/chain` and `crash.other/nx/ny/dmg` fields, `damageStage` and `DamageStage` (`destruction.ts`), `vehicle-words.ts`.

### What the next agent must know

- The bots are sensitive to timing: any change to movement, combat or driving can flip a stored game between pass and fail through a latent fault somewhere else. When the replay gate reports a BROKEN line, first play that mission on its own on the opening code (`scripts/open-playtest.ts <file> <seed> <quest> --log`); if it fails there too, the fault is old.
- `wrecking(v)` is true for a burning vehicle and for a burnt wreck; `wrecked(v)` only for the wreck. Anything that must skip dead vehicles should use `wrecking`.
- `e.ai.stg` exists only on vehicles that were damaged at least once; do not set it at spawn, or every recorded state hash changes.
- AI drivers do not roll when they lift off (only the player's vehicle does), on purpose: junction timing depends on it.
- A change to on-foot feel must be checked against `packages/pipeline/src/elements/library.test.ts` and `packages/verify/src/dynamic/human` as well as the sim and verify suites: both record how the bots play and move with any feel change.
- The boss body rule is in and off (`FEEL.bossBodyInAttackOnly`); see the Log's last entry for what must move with it.
- First destruction change after round C (stream B's finding on the real sim): a burnt wreck is removed 45 s after the blast (`VEHICLE.wreckLingerMax`) even in full view, so "a wreck that stays" shows only a scorch mark a minute later. Agreed rule: remove a husk only when it is out of the player's sight and beyond a distance, the cap (`wreckCap`) taking the oldest unseen first, with a long fallback time. Needs its own acceptance run and replay gate (it changes what bots drive around); the contract does not change.
- Also after round C: side-view hoppers hurt on contact through their whole arc with no mark where they land (top view marks the landing and is harmless in the air); the charge warning must cover the body's rear half and the whole run before the body rule goes on.
- After round C, with a test first: a chest or switch beside a person whose quest is active and not the guided one cannot get the Interact press (see the answers to the review).
- Open items: turning the switched-off on-foot changes on one at a time (table in the Log), a second judging round for the overhead camera's follow (off for now), the view hysteresis line in stream B's `draw()`, a contact direction for wall crashes, the 0.8 s floor on boss area warnings and the 0.55 s dodge cooldown (both waiting on the bots), an oriented collider.
