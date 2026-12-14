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

(The lead of this stream writes here.)
