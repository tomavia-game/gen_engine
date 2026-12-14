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

(The lead of this stream writes here.)
