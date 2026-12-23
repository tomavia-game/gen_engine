# Rooftop Post (`rooftop-post`, round F): the build failed, there is no game

| | |
|---|---|
| Play page | none (nothing was published) |
| Bundle | none (the failed spec is only in the live build record, not read) |
| Job / game / seed | `shkuvrkpkwef5e4s` / `uuukjsztn2e4ubg5` / unknown |
| Kind | side view, 2D, precision platformer, stages, no fighting |
| Made | 2026-12-23, 18:44 UTC, failed after 208 s, $0.88 (219,369 tokens in, 18,257 out, 4 images) |
| Models | default |

## The request

**Prompt.** A parkour game across the rooftops of a sunny seaside city. I am a bike messenger whose bike was stolen, so I run: sprint, wall jump, slide and swing over gaps to deliver five letters before the post office closes. No fighting. I learn a new move on each street, and the last delivery is the clock tower.

**Sheet.** Preselected: precision platformer, stages, no fighting, new moves, standard length, relaxed, some story, heroic. Sent: quick, tough, light story, playful; the rest as preselected. The config's `view` is not a question on the sheet. Keyboard layout WASD, which is the default. No notice, no 18+ question.

**Plan review.** Shown and accepted unchanged. Five streets, each with a move and a mailbox; the hero "finds Grip Gloves" (wall jump) on the first; the Clock Tower is last. ![plan](img/rooftop-post-03-plan.webp)

## How generation went

| Stage | Seconds | Result |
|---|---|---|
| Reading your idea | 3.7 | done |
| Designing the game | 48 | done |
| Planning the world | 18 | done |
| Writing, casting and painting | 13 | done |
| Choosing the art | - | marked failed (it was only still running) |
| Playtesting | - | failed: `playtest.bot_error`, `verify.stage_failed` |
| Fixing what the playtest found | - | failed: `structure.core_lost`; last step "Clearing the stuck spots" |

`Job.changes` is absent. The creator read:

> We could not make the jumps, hazards, moving platforms and climbs in Pier Street, Lantern Lane, Market Steps, Washline Row and Clock Tower playable, so we stopped instead of giving you a single Clock Tower. Try again, or ask for a shorter or easier game.

![the failed page](img/rooftop-post-01-build-stopped.webp)

That sentence is not what happened. The test player crashed, so no level was judged.

## What was asked against what was made

Nothing was made, so this compares with the plan only.

| Asked | In the plan |
|---|---|
| Sunny seaside city, rooftops, bike messenger on foot | yes |
| Five letters, last one at the clock tower | yes |
| A new move on each street | yes, and this is what broke the build (01) |
| Wall jump | yes |
| Slide, swing | no: a dash and a glide, not said (04) |
| Sprint | "run"; there is no side-view sprint |
| Before the post office closes | a bell tolls; no time limit mentioned |
| No fighting | yes; Gulls and Pigeon Flocks are named as things to dodge |

The plan card also gives away the ending ("secretly found your stolen bike in the belfry").

## Playthrough

**None.** There was no bundle, so `inspect.ts`, `botplay.ts` and `play-live.mjs` had nothing to run on, and there is no first frame to judge. The time went into the cause.

A five-street game in the plan's shape was written by hand (`data/rooftop-post/repro/spec.ts`) and put through `verify()`:

| Game | Result |
|---|---|
| Rebuilt, a move at the start | played, no crash (several softlocks, at least those with a bounce pad from 02) |
| Rebuilt, no move at the start | crash at 0 s on every seed, the live job's two verify codes |
| `side_emberwake` as stored | ok, won |
| `side_emberwake`, starting move removed | the same crash |
| The same with the one-line guard patched in memory | ok, won |
| Rebuilt, no move, guard patched, no loose objects | won on seeds 1 to 4; ok on all four with a climb in Market Steps |

With Market Steps flat instead, those four seeds were also won but the report was not ok; on seed 1 the reason was `inject.quest_stage`, which the pipeline does not count against a game the bot won.

## Issues

The full bodies are in [issues/rooftop-post.json](issues/rooftop-post.json).

### rooftop-post-01: a hero who starts with no moves crashes the test player, so the game cannot be built
- **Severity / area:** blocker / verify
- **Cause (confirmed):** `SideNav`'s `env` getter in `packages/verify/src/dynamic/nav-side.ts`: the cache key starts as `""`, which is also the key of an empty ability list, so the jump envelope is never computed.
- **Not proven:** that the live spec had no starting move. It is inferred from the plan and the matching codes. The build record of the job would settle it.

### rooftop-post-02: a bounce pad on the route traps the test player
- **Severity / area:** major / verify
- **Evidence:** six of nine runs softlock when one pad is added to a working game. A person holding a direction leaves the pad. Not seen in the live job.
- **Cause (confirmed):** `SideNav.drive` gives no direction while airborne.

### rooftop-post-03: an engine crash is told and handled as a level that is too hard
- **Severity / area:** major / pipeline (also verify, server)
- **Cause (confirmed):** crash codes are classed as navigation faults in `fixes.ts`; the creator's sentence ignores the codes; the stack is dropped; `failure.stage` says "assets".

### rooftop-post-04: slide and swing are swapped for a dash and a glide without saying so
- **Severity / area:** minor / pipeline

### rooftop-post-05: the progress page freezes and shows the host's "requires a challenge" text
- **Severity / area:** minor / web
- **Limit:** seen only in the study's automated browser. ![message](img/rooftop-post-02-challenge-message.webp)

## What worked well

The sheet guessed no fighting, stages and new moves from the prompt. The plan is specific and close to the request, and arrived in under a minute. The build refused to ship a game it could not prove.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | not run, no game |
| Real player: sim minutes played | 0 |
| Failed requests while making it | 14 polls answered 403 |
| Issues: blocker / major / minor / polish | 1 / 2 / 2 / 0 |
