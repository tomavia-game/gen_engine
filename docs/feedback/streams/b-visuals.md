# Stream B: the visual plan, state visuals and effects

Branch `claude/dazzling-turing-xmvez6-visuals`. Budget share: $15. Request 2 in [../../FEEDBACK.md](../../FEEDBACK.md).

## Goal

Nothing a mechanic can do to a thing on screen is left without a picture. A game's planning finds out, before it ships, which visuals its mechanics need, which the library has, which can be derived and which must be made. The case that started this: in the live game "Heat Run" (id `arhg8c3druvcv2ef`, bundle on the CDN) a car that is blown up is only rotated.

## What exists today (starting points; check them)

- Slot keys and resolved assets: `packages/spec/src/slots.ts`, `assets.ts`; resolution in `packages/pipeline/src/assets/resolve.ts` (library first, a custom sprite within the image cap where the match is poor); `packages/pipeline/scripts/slot-coverage.ts` and `library-survey.ts`.
- Renderers: `packages/runtime/src/render2d/` (PixiJS; particles, telegraphs, treatments), `render3d/` (diorama) and `render3d/open/` (open world, with `flesh/` layers and `view3.ts` helpers for the three cameras), `render2d/open/` (fallback). Audio reacts to sim events in `packages/runtime/src/audio/`. They meet the sim only through `packages/runtime/src/contracts.ts`.
- The sim's events and state: `packages/spec/src/sim.ts` (`SimEvent`, `SimState`); vehicles in `packages/sim/src/open/vehicles/`.
- The visual check with client screenshots: `packages/pipeline/src/stages/visual.ts`.
- Known weak visuals are listed in `docs/STATUS.md` ("Visuals that still look weak", "The newer systems, as they look and feel").

## Deliverables

1. **Research note** in `docs/feedback/research/visual-states.md`: how shipped games show damage and destruction and other feedback (sprite state sets such as intact, damaged, burning, wrecked; explosion sheets; particles, debris and decals; flashes, shake and hit-stop), and how studios plan asset lists from a design. Sources named. Use web search. Mechanics and craft only: nothing copies a game's art, names or look.
2. **A presentation coverage test**, in the spirit of `packages/sim/src/coverage.test.ts`: a table that maps every `SimEvent` kind and every visible state of an entity (vehicle, enemy, boss, object, block, pickup, the player) to what each renderer shows and what the audio plays, and a test that fails when a kind or state has none. Start it as a report, fill the gaps, then make it strict.
3. **The gaps filled**, the vehicle first: damage that shows (smoke, then fire), the explosion (flash, fireball, debris, shake, sound), the wreck that stays (a burnt, crumpled body, not a rotated car), a scorch mark; in the 3D open world in all three cameras and in the 2D fallback. Then the rest the audit finds, including the weak spots STATUS lists where they are cheap.
4. **Derived stand-ins in the runtime**: when a bundle has no art for a state, the renderer derives one from the base sprite (darken, char, crumple, add smoke) so every vehicle in every game, including games published before this round, has a wreck. Library art, when a bundle has it, replaces the stand-in.
5. **The visual plan in the pipeline**: from the compiled spec, list every slot and state the game's mechanics can reach (a game with guns and cars needs wrecks and explosions; a game with fire needs burning states; a boss with phases needs each phase to read). Resolve each against the library; mark what the runtime derives; generate what is worth generating within the image cap, most-seen first; write the result into the bundle's assets and a short coverage report on the job. Add a verify check with a stable code for a reachable state that has no visual.
6. **The slot contract for state visuals** (additive in `slots.ts`), with a one-page art brief per kind (what the picture shows, size, frames) for stream I. Publish it in this doc early and tell the lead, who relays it to I.

## Interfaces

- **C (mechanics)** owns the sim's damage and destruction states and events. Agree them with C in the first hours; your coverage test will then hold C's new events to a presentation.
- **I (art)** is the only writer of `library/`. You define what is needed; I makes it.
- **D (controls)** owns input and the pause menu; **H (telemetry)** adds a collector to the player shell. Stay inside the renderers and audio.
- **A (evals)** will read your coverage report as a metric; keep it a small typed object.

## Acceptance

- The coverage test is strict and passes; a new `SimEvent` kind without a presentation fails it.
- Heat Run's live bundle, loaded in the real player in a headless browser: a car is destroyed and the screenshots show smoke, the explosion and a wreck, in each camera and in the 2D fallback. Screenshots are in your stream doc's folder as small WebP files.
- The visual plan runs inside the pipeline's time budget (measure it), changes nothing for a game whose states are all covered, and its report lists matched, derived, generated and missing (missing must be zero).
- Both reference open worlds and both regional fixtures still render; renderer cost at low quality stays near the figures in STATUS.

## Notes and log

Written by the stream lead (session `session_01J6TbptrzfjVYwAuQ5v2PKz`). Newest decisions are added at the end of "Decisions"; the log at the bottom is dated.

### What the code does today (checked 2026-12-14)

- **The sim.** A vehicle at 0 hp gets `Flag.Wrecking`, a circle telegraph and a 3 second fuse (`VEHICLE.wreckDelay`), fires `{t:"vehicle", state:"wreck"}`, then `explode()` fires `{t:"explosion"}`, hurts what is near and **removes the vehicle** (`packages/sim/src/open/vehicles/collide.ts`). Nothing stays behind. Damage before 0 hp is visible to a renderer only as `hp / maxHp` and `hurtT`.
- **Heat Run's bundle** (`arhg8c3druvcv2ef`, v1) has the three legacy wreck slots (`vehicle:_wreck_car|heavy|bike`), each one a **single three-quarter view** with no directions. The 3D renderer swaps the directional car for that one picture the moment the fuse starts, whatever the car's heading: the car seems to turn on the spot ("just rotated"), a few procedural flames play, a generic ring-and-sparks explosion fires, and the car is gone. That is the defect the owner saw. The 2D fallback draws the same three-quarter picture upright in a top-down world.
- **Effects** are procedural particles in both renderers (`render2d/fx.ts`, `render3d/fx.ts`); the 30 painted effect sprites in `library/effect/` are single frames and are not used for explosions. There is no fireball, no debris, no scorch mark, no smoke before the fuse.
- **Audio** already has compile-time coverage of every event kind (`EVENT_SOUNDS` in `audio/sfx/mapping.ts` is typed over the `SimEvent` union). The renderers have nothing like it: both `handle()` switches end in `default: break`.

### Design

**1. One table of visual states, in `@gen/spec`** (`packages/spec/src/visuals.ts`, new, pure data and two pure helpers). For every family that can be put in a state (vehicle, object, block, enemy, boss, player, ped, creature, pickup) it lists the states, how a renderer recognises each from an `EntityView`, which slot or frame holds its art, and how the runtime derives a stand-in when the bundle has none. The runtime's coverage test and the pipeline's visual plan both read this table, so they cannot disagree about what "covered" means.

**2. Vehicle states** (agreed with C, see "Contract with stream C"):

| State | Recognised by | Shown as |
|---|---|---|
| intact | `hp > 50%` | the vehicle |
| damaged | `hp <= 50%` | grey smoke from the engine end, more as hp falls |
| critical | `hp <= 25%` | dark smoke, small flames licking, sparks |
| burning | `Flag.Wrecking` (the fuse; the sim's telegraph stays) | body charred in place **keeping its heading**, large flames, dark smoke column, flicker light |
| exploding | `{t:"vehicle", state:"explode"}` then `{t:"explosion"}` | white flash, fireball (flipbook art when the bundle has it, layered procedural otherwise), shock ring, debris that arcs and lands, smoke that rises, shake, sound |
| wreck | the entity stays with `anim: "dead"`, `hp 0`, no `Wrecking` | burnt, crumpled body in the vehicle's heading, a scorch mark under it, thin smoke that dies down |

**3. Art, in this order of preference** (each renderer):
1. the vehicle's own state art: slot `vehicle:<id>#wreck`;
2. the size class's directional wreck: slot `vehicle:_wreck_<class>` when its asset has `frames.dir` (new art from I) and, for 2D, `frames.top`;
3. a **derived stand-in** baked in the browser from the vehicle's own directional frames: desaturate, darken toward soot, burn the windows out, rust flecks from a position hash, a squash and a small skew so it sits crumpled. This is what every game published before this round gets, Heat Run included;
4. the low-poly model, charred and squashed, when the vehicle has no art at all.
The legacy single-view wrecks are no longer used for a vehicle that has directional art (they are why the car "rotates").

**4. Effects.** One effects vocabulary shared by all four renderers (`render2d`, `render3d` diorama, `render3d/open`, `render2d/open`): `smokePlume`, `fire`, `fireball`, `debris(material)`, `scorch`, `flashBang`. Each has a procedural implementation (the stand-in) and uses a flipbook from slot `fx:<name>` when the bundle resolves one. Decals (scorch marks) are a small pooled layer per renderer, capped, faded with age.

**5. The presentation coverage test** (`packages/runtime/src/presentation/`): a table over every `SimEvent` kind (and each `state` of the kinds that have one) and every state in the spec table, with one cell per presenter: `r2d`, `r3d`, `open3d`, `open2d`, `audio`, `hud`. A cell is a probe (the test fires a sample event or state into the real handler with a recording sink and asserts it drew, shook, flashed or played something) or an explicit waiver with a reason ("HUD only: toast"). The test reads the `SimEvent` union's kinds from `sim.ts` itself, so a kind added by any stream fails the test until it has a row. Report mode first (`PRESENTATION_STRICT=0` prints the gaps), strict by default once the gaps are filled and C's events have landed.

**6. The visual plan** (`packages/pipeline/src/visuals/`): after compile and repair, before the asset stage. `reachableStates(spec)` walks the spec with the table: vehicles that can take damage (any game with vehicles), fire and explosions (weapons, enemies and bosses with the fire element or exploder archetype, bomb patterns), breakables, blocks that are mined, boss phases, status effects. Each need is then classed: **matched** (the library has it and the asset stage resolves the slot), **derived** (the runtime stand-in covers it), **generated** (worth an image within the game's image cap, most-seen first, default off until measured), **missing** (none of these; a verify issue `visual.state_uncovered`, which must not happen while the table and the runtime agree). The result is `VisualCoverage` (counts plus a short list), written on the job (`Job.visuals`, one optional field) and into the bundle's assets as resolved `fx:*` and `#state` slots. A game whose states are all covered gets byte-identical prompts and spec: the plan adds no model call on the default path.

### Contract with stream C: agreed 2026-12-14 06:55 UTC (C's version; it replaces the proposal below)

C's proposal and B's crossed. C owns the sim, and C's is the richer one, so B accepted it as written (`docs/feedback/streams/c-mechanics.md`, "The destruction contract", on C's branch):

- `damageStage(view)` in `packages/spec/src/destruction.ts`: `intact`, `dented` (hp <= 60%), `smoking` (hp <= 30%), `burning` (`Flag.Wrecking`), `wreck` (`Flag.Wrecked`, new, `1 << 23`); thresholds in `VEHICLE.stage`. B's `vehicleVisualState` becomes a call to it when it lands.
- The husk stays after the blast (same id, position and `dir`; `anim: "dead"`, hp 0; solid, pushable, not enterable), about 20 s, removed out of view, at most about 12.
- `{t:"destruct", id, kind, ref, stage, from, x, y, dir, cause}` at every stage change; stage `"gone"` when a husk is removed. `{t:"vehicle", state:"wreck"}` and `{t:"explosion"}` stay; optional `explosion.source`, `explosion.chain`, `crash.other`, `crash.nx`, `crash.ny`, `crash.dmg`.
- There is no `{t:"vehicle", state:"explode"}`. B asked that `destruct` to `wreck` fires in the same tick as the explosion with `explosion.source` set, and that the husk keeps the vehicle's last heading.
- B draws: dented = light grey smoke wisps; smoking = dark smoke, small flames, sparks; burning = charred body and big flames; `destruct` to `wreck` = the blast and the husk; `gone` = fade out.

### B's first proposal to C (superseded, kept for the record)

What B needs from the sim, all additive:

1. **The hulk stays.** After `explode()`, the vehicle entity remains in `state.entities` with `anim: "dead"`, `hp: 0`, `Flag.Wrecking` cleared, heading and position kept, solid, not enterable, no telegraph. C decides how long (suggested: until it streams out of view or a cap of hulks is passed, oldest and out of sight first; never removed while the player can see it). A new `Flag.Wrecked` is welcome but B reads `kind === "vehicle" && anim === "dead"`.
2. **`{t:"vehicle", state:"explode"}`** added to the state union, fired in the same tick just before `{t:"explosion"}`, so renderers and audio know the blast is a vehicle and which one (debris size, the body to char). The generic `explosion` event stays.
3. **Damage stages need no new field**: B reads `hp / maxHp` with the thresholds in `VEHICLE_VISUAL` (`packages/spec/src/visuals.ts`: smoke at 50%, flames at 25%). If C gives those stages behaviour (a sputtering engine), the numbers move to `VEHICLE` in `tuning.ts` and B reads them from there.
4. **Anything new C adds** (a knocked-over lamp post, a burst hydrant, a breakable's stages, a ped on fire) arrives as a `SimEvent` kind or state, a flag, or an `anim`; B's coverage test fails until it has a presentation, so C only needs to tell B the names.
5. Until C's change is merged B develops against injected states; if it has not landed by B's milestone 2, B asks C for the smallest version of point 1 and 2 only.

### The slot contract for state visuals (for stream I)

Additive in `packages/spec/src/slots.ts`:

| Helper | Key | Meaning |
|---|---|---|
| `slot.state(base, state)` | `<base>#<state>` | A state of something another slot draws: `vehicle:cargo_van#wreck`, `objtype:crate:forest#broken`. Optional everywhere; the runtime falls back to the class art, then to a derived stand-in. |
| `slot.wreck(cls)` | `vehicle:_wreck_<cls>` | The wreck shared by a size class (the key exists since the open-world round; now `cls` is `car`, `heavy`, `bike`, `boat`, `cart` or `hover`, and the asset is directional). |
| `slot.fx(name)` | `fx:<name>` | A game-wide effect: `explosion`, `fire`, `smoke`, `debris_metal`, `debris_wood`, `debris_stone`, `scorch`. |

No new `AnimName`: effect flipbooks use `frames.idle` as an ordered sequence; directional wrecks use `frames.dir` (five views) and `frames.top` exactly like vehicles, and also keep `frames.wreck` (the south-east view) so older players of a new bundle still draw something.

#### Art brief (one page). Style: the library's painted storybook family, transparent background, no text, no logos.

| # | Asset ids | Kind, roles | What the picture shows | Layout |
|---|---|---|---|---|
| 1 | `veh_wreck_car_dirs`, `veh_wreck_truck_dirs`, `veh_wreck_bike_dirs`, `veh_wreck_boat_dirs`, `veh_wreck_cart_dirs`, `veh_wreck_hover_dirs` | `vehicle`; roles `wreck` + class (`car`, `heavy`, `bike`, `boat`, `cart`, `hover`); `dirs: 5` | A burnt-out hulk of that class: paint gone to soot black and rust brown, glass gone, tyres flat or burnt off, bonnet or panels buckled, roof sagging. **No flames, no smoke, no ground shadow, no debris on the ground** (the runtime adds those). The boat is a scorched hull low in the water line; the cart a charred frame with a broken wheel. Same proportions as the class's vehicles so it can replace them in place. | The vehicle `dirs` sheet: five views S, SE, E, NE, N as seen from above and behind, then a straight-down `top` view facing east. Same sizes as the vehicle sheets (about 1760 by 270 to 330 px), pivot bottom centre for `dir`, centre for `top`. `tiles` is the class length (car 1.9, heavy 2.8, bike 1.3, boat 2.6, cart 2.2, hover 1.6). |
| 2 | `fx_explosion_seq` | `effect`; roles `effect`, `explosion`, `flipbook` | A fuel explosion over eight frames: (1) a white-yellow flash filling most of the cell (a flash, not a small fireball), (2) fireball bursting out, (3) full fireball, orange with yellow core, (4) fireball rolling up, dark edges, (5) half fire half black smoke, (6) smoke with embers, (7) thinning smoke, (8) last wisps. Centred, no ground, no ring. | 8 cells of 256 by 256 in a 4 by 2 grid (1024 by 512), read left to right, top row first. Pivot centre. `frames.idle` = the 8 cells in order. `tiles: 3` (the fireball's width at frame 3). |
| 3 | `fx_fire_loop` | `effect`; roles `effect`, `fire`, `flipbook`, `loop` | A flame that loops: six frames of one fire licking upward, base stays put, tips change. Orange and yellow, a little red at the edge. | 6 cells of 192 by 256 in one row (1152 by 256). Pivot bottom centre. `tiles: 1.2` (height). |
| 4 | `fx_smoke_seq` | `effect`; roles `effect`, `smoke`, `flipbook` | One puff of smoke growing and thinning over six frames. **Light neutral grey (about 70% value)** so the runtime can tint it by multiply from white steam to black oil smoke. Soft edges, painted, not photographic. | 6 cells of 192 by 192 in one row. Pivot centre. `tiles: 1.2`. |
| 5 | `fx_debris_metal`, `fx_debris_wood`, `fx_debris_stone` | `effect`; roles `effect`, `debris`, material | Eight separate small pieces each: metal = a buckled panel, a door, a wheel, a bumper, a bent pipe, a hubcap, two shards; wood = planks, splinters, a barrel stave; stone = chunks and chips. Scorched edges on the metal set. | 8 cells of 128 by 128 in a 4 by 2 grid. Pivot centre. `frames.idle` = the 8 pieces. `tiles: 0.5`. |
| 6 | `fx_scorch` | `effect`; roles `effect`, `scorch`, `decal`, `top` | A burn mark on the ground seen straight down: black centre, brown ragged edge fading to nothing, a few radiating streaks. Three different marks. | 3 cells of 256 by 256 in one row. Pivot centre. `tiles: 3` (diameter). |
| 7 | `fx_water_blast` | `effect`; roles `effect`, `splash`, `flipbook` | For a boat: a column of white water going up and falling, six frames. | As #4. `tiles: 2`. |

Priority for I: 1 (car, truck, bike first), 2, 6, 3, 4, 5, then the other wreck classes and 7. Everything above has a runtime stand-in, so nothing here blocks a game; the art replaces the stand-in when a bundle resolves it. More rows will follow from the coverage audit (broken containers and doors, stumps, boss phase looks); they will be added to this table and announced.

How the pipeline finds them: wrecks by roles `wreck` + class + `dirs` (see `strictPool` in `packages/pipeline/src/assets/open.ts`); effects by roles `flipbook` or `decal` + the name. B writes that resolution; I only needs the roles above to be exact.

### Work packages and order

| # | Package | Who | Touches |
|---|---|---|---|
| P0 | The spec table, slot helpers, this doc | lead | `packages/spec/src/visuals.ts`, `slots.ts`, `index.ts` |
| P1 | Research note | worker | `docs/feedback/research/visual-states.md` |
| P2 | Presentation coverage table and test in report mode, with the audit of every gap | worker | `packages/runtime/src/presentation/` |
| P3 | Vehicle destruction in the 3D open world: damage smoke, fire, the fireball, debris, scorch decals, the derived wreck (bake in `assets/`), all three cameras | worker | `render3d/open/`, `render3d/fx.ts`, `runtime/src/assets/derive.ts` |
| P4 | The same in the 2D open fallback and the two regional renderers (explosion, fire, debris, scorch), reusing P3's bake | worker, after P3's bake lands | `render2d/`, `render2d/open/`, `render3d/` |
| P5 | The visual plan, its resolution of `fx:*` and `#state` slots, `Job.visuals`, the verify code | worker | `packages/pipeline/src/visuals/`, `assets/`, `packages/verify`, one field in `api.ts` |
| P6 | Fill the rest of the audit's gaps (events with no presentation, the cheap STATUS weak spots), audio for the new states | workers, from P2's list | renderers, `audio/sfx/` |
| P7 | Proof: Heat Run's live bundle in the real player, a car destroyed in each camera and in 2D, screenshots as WebP in `docs/feedback/streams/b-visuals/`; renderer cost at low quality; the plan's time on both open fixtures; full suite; acceptance run if the sim changed | lead | scripts in `packages/runtime/scripts/` |

Milestones: **M1** P0 + P2 (report) + P3, pushed. **M2** P4 + P5 + C's states, coverage strict. **M3** P6 + P7, hand-in.

### Decisions

1. **Stand-ins first, art second.** Every state has a runtime stand-in before any image is generated, because the published games cannot get new bundles and because the image cap of a game is small. Art is an upgrade, never a requirement.
2. **A derived directional wreck beats the legacy single-view wreck art.** The single view is what makes the car appear to rotate. The legacy art is still used for a vehicle that has no directional art of its own.
3. **Damage stages are read from `hp / maxHp`**, not from new sim state, so they work in every published game without a sim change.
4. **Flipbooks use `frames.idle` as a sequence**, so the asset contract (`AnimName`) does not change.
5. **The visual plan makes no model call on the default path** and image generation for states is off until measured, so `identity.test.ts` needs no re-record.
6. **The coverage test reads the event kinds from `sim.ts`'s source**, because a type-only check does not fail under vitest and the acceptance asks for a failing test.

7. **From the research note** (`docs/feedback/research/visual-states.md`; its sources are search summaries of named pages, because page fetches were blocked): smoke changes tint smoothly with health (light at `dented`, dark at `smoking`, never pure black, alpha blended); large flames are kept for `burning` so fire always means "the blast is coming" (`smoking` gets at most a small flicker); no hit-stop from the renderer; flames and smoke columns turn only around the vertical axis so they read from overhead; effects spawn on time, not per frame; caps: 24 scorch decals (12 at low quality), 6 to 10 debris pieces with one bounce, full fire on at most 4 vehicles at once; shake scaled per camera (chase 1, overhead 0.6, first person 0.5). The explosion flipbook's first frame is a flash and frames are held unevenly (about 560 ms in all); the smoke flipbook's base is a light grey (about 70% value) so a multiply tint keeps its shading.

### Evidence (rows of `docs/feedback/ACCEPTANCE.md` this stream owns)

| Row | What was run | Result | Files |
|---|---|---|---|
| 2.1 visual plan | `packages/pipeline/scripts/visual-plan.ts` over the four fixtures and the stored real results, with the library that holds stream I's state art; `scripts/heavy.sh pnpm vitest run packages/pipeline/src/visuals packages/pipeline/src/assets packages/pipeline/src/elements packages/verify/src/visuals` | pass. Reachable / matched / derived: side_emberwake 26 / 14 / 12, top_lanternfox 32 / 19 / 13, open_saltmarrow 87 / 61 / 26, open_sundered_vale 62 / 31 / 31, stored crime city 80 / 53 / 27. Missing 0 and generated 0 everywhere. 0.3 to 4 ms per game, no model call, `identity.test.ts` unchanged. `Job.visuals` carries the report; `visual.state_uncovered` is the verify code. Not yet run through a whole real-model job. | `packages/pipeline/src/visuals/`, `packages/pipeline/src/assets/states.ts`, `packages/verify/src/visuals/` |
| 2.2 Heat Run | `scripts/heavy.sh --browser node packages/runtime/scripts/wreck-shots.mjs --bundle <Heat Run's published bundle>`: the real sim and 3D renderer, a vehicle stepped through the stages with stream C's events, three cameras | frames show smoke, the body charred in its own heading, the flash and fireball, the husk on a scorch mark (the lead looked at the chase and overhead sheets). Not yet a machine check and not yet on the deployed site: P7 builds the PASS/FAIL flow with pixel thresholds and the before frames | `docs/feedback/streams/b-visuals/open3d/heat_run_*.webp`, `heat_run_art_*.webp` |
| 2.2 coverage test | `scripts/heavy.sh pnpm vitest run packages/runtime` (65 files, 1557 tests) | passes in report mode: 213 rows, 354 probes, 376 source checks, 518 waivers, **30 gaps** (open3d 13, open2d 17; r2d, r3d, audio and hud 0). Strict mode goes on when P4 and P6c close them | `packages/runtime/src/presentation/`, `b-visuals/coverage-report.md` |
| 2.4 research (B's part) | research note with named sources (search summaries; page fetches were blocked) | merged; the changes it caused are decision 7 above, each naming the finding | `docs/feedback/research/visual-states.md` |

### Design review 1 (`docs/feedback/reviews/design-review-1.md`): B's items and what was done

| Item | Ruling | State |
|---|---|---|
| 13 | The plan must be able to answer "new art is needed" and act on it; cover base art; a written rule for when a state earns an image; one real job that generates a state image | accepted; worker `visuals-plan2` (P8) is building it, with at most $4 for the real job |
| 35 | Row 2.2 needs a machine proof: states differ by more than a threshold in the real renderer, the wreck is drawn in the vehicle's heading; `visual.state_uncovered` must fire on the real table | accepted; the pixel check is part of P7 after P3; the verify part is in P8 |
| 14 | C owns motion in the browser | C was sent the map of the renderer's interpolation and heading code; `sync()`, `dirFrame()`, `rig.ts` and `orbitCam.ts` are C's from now, `draw()` in `vehicles.ts` stays B's until the destruction work is merged |
| 1 | One finishing function for a new job and a revision (E) | E was sent B's two calls (`resolveStateSlots`, `planVisuals`) and what a revision must recompute |
| 9 | Replay the stored results before and after a milestone that changes the sim or verification | run once on B's tip with C's sim and the integration branch of 07:50 UTC (see the log): 26 unchanged, 1 broken, reported to the lead and C; to be run again at B's milestone |
| 12 | Progress notes from one list fed by job fields (F's component) | F was sent the shape of `Job.visuals` and suggested plain lines |
| 19 | Open-world presentation gaps the study finds come to B | standing |

### Spend

| Date | What | Dollars |
|---|---|---|
| 2026-12-14 | (nothing yet) | 0.00 |
| | **Total of $15** | **0.00** |

### Log

- 2026-12-14 06:50 UTC: read the protocol, the code and Heat Run's live bundle; design, contract for C and the slot contract with the art brief for I written here.
- 2026-12-14 06:55 UTC: pushed the design and the spec contract at `74c6653`; told the lead, C (the destruction contract) and I (the slot contract and art brief). Started four workers on local branches: `visuals-research` (P1), `visuals-coverage` (P2), `visuals-open3d` (P3), `visuals-plan` (P5). P4 (the 2D renderers) starts when P3's bake in `assets/derive.ts` exists.
- 2026-12-14 07:00 UTC: accepted C's destruction contract (above). Lead's ruling on `packages/pipeline/src/assets/`: I owns `open.ts`, B keeps state-visual resolution in new files with one call site in the resolver and announces the line to I and F before pushing. Workers told.
- 2026-12-14: P1 done: the research note is merged (`916dd14`). Its recommendations are decision 7; the art brief's explosion and smoke rows were sharpened and I was told.
- 2026-12-14 07:15 UTC: merged the lead's first integration (`4167dce`). I's 14 state assets exist on its branch (`8d9893e`) and were accepted from the contact sheets. P2 done and merged (`visuals-coverage`): the coverage table has 177 rows (261 probes, 280 source checks, 457 waivers) and **64 gaps** in report mode: r3d 1, open3d 18, open2d 39, audio 4, hud 2, plus 7 planned rows waiting for C's `destruct` event and `Flag.Wrecked`. The list is `b-visuals/coverage-report.md`. Next packages from it: P6a audio and HUD gaps, P6b the open 2D fallback's missing layers (speech, markers, roofs, crops, fishing, blocks), P6c the open 3D non-vehicle gaps (crash, skid, race, secret, doors, owned, sneaking, reload) after P3.
- 2026-12-14 07:25 UTC: C pushed its destruction contract and sim (`12f3ef1`: `destruction.ts`, `Flag.Wrecked`, the `destruct` event, the husk that stays). **B's branch now contains C's branch tip `011bf6f`**, merged so the renderers can be built and proven against the real sim; the lead should merge C before or with B. `vehicleVisualState` and `VEHICLE_VISUAL` are deleted from `visuals.ts`; the vehicle rows are named after C's stages. The coverage test failed on the new event as designed; its parser now reads a union member whose payload is an imported interface (`inlineImported` in `presentation/source.ts`), and the planned rows are live: 184 rows, 94 gaps in report mode.
- 2026-12-14 07:40 UTC: P6a done and merged (`visuals-audio`): audio gaps 8 to 0, HUD 2 to 0, 84 gaps left (all in the renderers). New: a fire crackle loop for anything burning, the fuse loop that rises to the blast, an engine that misses at the smoking stage, a layered vehicle blast on `destruct` to `wreck` (crack, thump, metal debris from 300 ms, other effects ducked 6 dB for 400 ms; the generic explosion stays silent for that blast), glass and scrape on fast crashes, a card when a gang's or guild's attitude changes. Weak: nobody has heard the sounds (no Web Audio in tests; recipes and ducking are checked as data).
- 2026-12-14 07:45 UTC: stream I reported three renderer faults that keep its new art from showing; they go into P6c (after P3 frees `OpenWorld3D.ts`): (1) a built block with an object (a bed, a chest) is always drawn as a cube because `asCube` tests `CUBE_KINDS` first: draw it as an upright card when `block:<id>` resolves to prop art, and add such blocks to the station signature so chunks rebuild when art loads; (2) `render2d/entities.ts` advances the walk cycle for player, enemy, boss and npc only, so a creature with walk frames stands frozen; (3) a block item shows its `item:` slot instead of the block's art in the 3D pickup pop (`flesh/items.ts`), 2D pickups (`render2d/entities.ts`) and objective counters (`ui/play/Status.tsx`), so a picked-up workbench can pop as a wrong icon.
- 2026-12-14 07:55 UTC: P5 done and merged (`visuals-plan`). The visual plan: `reachableStates` (in `packages/verify/src/visuals/reach.ts`, because the verify check needs it and verify cannot import the pipeline; keyed by every vocab id so a new id fails until it is classed), `planVisuals`, `resolveStateSlots` (one call in `AssetJob.finish`, after the title-card block; announced to I and F), `Job.visuals` and `PipelineOutput.visuals` (announced to the lead), one line in `packages/server/src/jobs/run.ts`, the verify code `visual.state_uncovered`. `VISUAL_STATES` grew by 33 rows (world, object, block, enemy, boss, player). Those rows reached the presentation coverage table as unclassified cells: 213 rows, 258 gaps in report mode until P6d classes them. Known weak points of the plan: `<base>#<state>` slots are counted but not resolved by the asset stage; objects placed by worldgen are not walked; peds, creatures and pickups have no rows; `resolveAssetsOffline` (dev tools) does not add the state slots; a sprite reused from another game (`ref:` ids, stream F) counts as matched.

- 2026-12-14: P6b done on `visuals-open2d-flesh`: the 2D open fallback draws speech bubbles, companion and ally badges (down cross), tame hearts, sight cones with "?" and "!", the street event beacon, the tail marker, raised bodies on roofs with a drop shadow, sneaking bodies dimmed, crops by stage, the fishing line, a crack on a block being mined, and effects for block, climb, race, secret, building, grown, tame, companion, world_event and fish events (`render2d/open/flesh2d/`, README "2D renderer"). open2d gaps 39 to 10 (only the vehicle rows remain, for P4); all 64 gaps to 35. Proofs in `b-visuals/open2d/`.
- 2026-12-14 08:05 UTC: P6b merged (I looked at `open2d/city_flesh.webp`: bubbles, cones, badges and the event beacon read at a glance). Its open2d gaps are down to the vehicle rows. Whole runtime suite after the merge: 55 files, 1306 tests pass. The table stands at 213 rows and 229 gaps, most of them the 33 unclassed visual rows (P6d is classing them). Weak in P6b: interiors have no flesh layer in 2D; marks are not interpolated between ticks; the Pixi drawing is proven by screenshots and a wiring test, the probes cover the pure planning code.
- 2026-12-14 08:15 UTC: P6d merged (`visuals-regional`): the 33 visual rows are classed and the regional gaps fixed. Gaps 229 to **46**: r2d 0, r3d 0, audio 0, hud 0, open3d 29, open2d 17 (the vehicle rows of P3 and P4, crash and skid, and in open3d: reload in first-person hands, race gate, secret, building door, own-car mark, sneaking look, and the player's status states in first person, where the body is hidden). Fixed: wall jump in the diorama; the stunned player wobbles with stars; doors drawn ajar and chests, plates, switches and lights given a drawn open/on/off stand-in when the art has no frame (`assets/stateLook.ts`); creatures and peds walk in 2D; pickups and objective counters show a block's or gun's own art (`itemIconRef`, shared with the bag). Runtime suite: 63 files, 1519 tests pass. Weak: none of these new looks was checked in a browser yet (pure helpers tested, wiring held by source checks); a felled tree vanishes in dust instead of falling; in the diorama a creature has no drawing of its own.
- 2026-12-14 08:25 UTC: the lead's design review 1 arrived; the table above records each of B's items. Started P8 (`visuals-plan2`): base-art fit in the plan's report, the rule for when a state earns an image and its generation behind `PIPELINE_STATE_IMAGES=1`, a `visual.state_uncovered` that fires on the real table, and one real job as proof.
- 2026-12-14 08:35 UTC: study round A, finding 7 (J's docs in `docs/study/2026-12-14/`) is B's with I: in every generated open world the cast and vehicles were drawn as the wrong kind of thing, and one image allowance went unused. I fixes the picker and the library; B's part is in P8: the plan's base-art report must detect a wrong-kind match (not only a low text score), and remaining image allowance goes to the most prominent wrong-kind things (hero, starting vehicle, named characters, final boss). Proposed to I: picks carry a fit of `ok`, `poor`, `wrong_kind` or `none` with a reason. The round A bundles are P8's test cases. Stream K (new) owns open-world missions and layout; C keeps vehicles, destruction and motion. E asked how state slots survive a revision: they are resolved in `AssetJob.finish` and are game-wide; per-game state images will be `<base>#<state>` and follow their base slot.
- 2026-12-14 08:55 UTC: replay gate on B's tip (C's sim at `011bf6f` plus the integration branch at `40824ae4`; B itself changes no sim, worldgen, bot or balance code, only a warning-level static check): `scripts/replay-gate.sh compare docs/feedback/replay/main-before.tsv docs/feedback/streams/b-visuals/replay/after-c-sim.tsv` gives

  ```
  CHANGED   a_neon_city_where_you_are_a_courier_who_climbs_r.json seed 24991 #1  playtest.open_mission_stuck,playtest.open_mission_timeout -> playtest.open_mission_stuck
  BROKEN    make_gta.json seed 9153 #1  playtest.open_mission_stuck
  26 unchanged, 0 fixed, 1 broken, 0 missing
  ```

  The broken game is the stored "make GTA" of run A (`stored ok false`, passes on main): the finale "Penthouse Roof" sticks at stage 3, "Defeat 5 Tower Guards in the Halcyon Tower (3 of 5)", the bot "cannot reach the goal" inside the tower. Nothing of B's is on that path; it comes with the sim or bot changes B merged (C's destruction, and whatever the integration branch held). Sent to the lead and C with the line. The lead also asked every stream for a browser flow script (PASS or FAIL per step, `--out DIR`); B's is part of P7 together with the pixel proof of review item 35. F's notes list for the progress screen has a placeholder source `visuals` for B to fill once F's branch is integrated.
- 2026-12-14 08:20 UTC: P3 merged (`visuals-open3d`): vehicle destruction in the 3D open world. A vehicle shows light smoke when dented, dark smoke and sparks when smoking, chars in place in its own heading with large flames while the fuse burns, blows up (flash, fireball or the painted flipbook, shock ring, sparks, 6 to 10 debris pieces, smoke column, shake scaled by camera, a scorch decal), and stays as a crumpled husk drawn from `Flag.Wrecked`; a husk the sim removes sinks away. Burnt body, in order: `vehicle:<id>#wreck`, the class's directional wreck, the vehicle's own art charred in the browser (`assets/derive.ts`), the legacy single view only without directional art, the low-poly model charred. Cost at low quality with a vehicle burning: Heat Run 56 to 59 draw calls, city fixture 80 to 81. Runtime suite 65 files, 1557 tests. Weak: states read less strongly in the overhead camera; the derived char reads as a dark rusty car more than a gutted one; the harness feeds the stages to the renderer (the sim cannot set a vehicle's health from outside), so no car is yet destroyed by play in a browser; painted fire and smoke flipbooks are not used yet. Integration merged (conflicts with F in `resolve.ts` and `run.ts` resolved keeping both). The notes source `visuals` in F's `apps/web/lib/notes.ts` is filled. Started P7 (`visuals-flow`: the PASS/FAIL flow with the pixel proof and the before frames), P4 (`visuals-open2d-veh`) and P6c (`visuals-open3d-rest`). Milestone 1 freeze is 10:00 UTC; C hands in first.
- 2026-12-14 08:45 UTC: stream I's finding from the study (a medieval village's dirt road drawn with white lane dashes) fixed by the lead: lane paint and zebra crossings are drawn only on roads of modern district styles (`PAINTED_ROAD_STYLES` in `packages/spec/src/visuals.ts`: downtown, residential, industrial, harbor), in the 3D world (`roadDecals` takes a predicate) and the 2D fallback (`roadMarkings`); a village, old town, park or wild road is bare. Test on both reference worlds in `render2d/open/open.test.ts`. Not checked in a browser yet. E's `finishGame` is on the integration branch: `planVisuals` moves into it as its step 6 when P8 is merged. C reports the broken replay line (make_gta seed 9153) as a latent bot fault that exists at the round's opening commit and flips with small differences in play; it is K's to fix and does not block B.

- 2026-12-14 08:20 UTC: P5b (`visuals-plan2`, design review items 13 and 35, study finding 7): the plan can answer "yes, new art is needed". `VisualCoverage` gains `base` (every entity slot matched, poor, wrong_kind, generated, reused or none, with why no image replaced it), `stateImages`, `needsNewArt`, `madeNewArt`. A wrong-kind check (`visuals/kind.ts`) finds most of what the study saw drawn wrong in its three round A bundles (`b-visuals/plan/README.md`). The rule for when a state earns an image made for this game is written in `visuals/stateImages.ts` and docs/PIPELINE.md; with `PIPELINE_STATE_IMAGES=1` the plan spends the remaining allowance on prominent wrong-kind and poor slots, then on the poses a custom sprite lacks, as image edits of the sprite written as frames of its own asset (no runtime change). `visual.state_uncovered` now fires on the real table when a thing's own art is unresolved. One real job made 3 state images (hero hurt, enemy hurt, enemy wind-up); four runs of the prompt cost $3.83 in all.
- 2026-12-14: open3d rest done on `visuals-open3d-rest`: open3d gaps 13 to **0** (whole table 30 to 17, all in open2d). Pure helpers in `render3d/open/feedback.ts` (tested): skids (tyre smoke at the rear wheels, dark streaks in a second instance of the decal layer, capped 14/32, fading over about 12 s), crashes (sparks aimed along `nx, ny`, scaled by speed, a camera kick for the player's own car only on top of the sim's shake), race gates, secrets and doors (bursts and a light, in `Fx3`, so they are fx3 probes), the own parked vehicle (ground glow and a slow pulsing ring in the accent colour, cyan when the accent is red), sneaking (crouch, slower bob, dimmed), reload (hands dip and return in first person, a glint at the hands in overhead and chase), first-person status tint at the screen edge (in the hands' overlay scene: one draw while a status is on). Stream I's faults: a built block with an object (a bed) stands as its prop art once loaded and joins the chunk-rebuild signature; the diorama draws `creature:<id>` art with walk frames; a felled tree tips over, bursts into dust where it lands and sinks. Not done: the painted `fx:fire` / `fx:smoke` flipbooks for vehicle fire (procedural still). Proofs: `open3d/rest_*.webp` (scripts/rest-shots.mjs). Cost at low quality, overhead, city: 81 draw calls with a vehicle burning (unchanged), 83 with the own-vehicle mark and skid marks showing (the skid layer and one glow sprite sheet).
