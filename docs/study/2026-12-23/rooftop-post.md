# Rooftop Post (`rooftop-post`, round F): the build failed, there is no game

This page has two parts: the first attempt on the live site, which failed, and the [second attempt](#second-attempt-rooftop-express-rooftop-post-on-the-fixed-code) on the fixed code, which made a game.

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

---

# Second attempt: Rooftop Express (`rooftop-post`, on the fixed code)

The same prompt and answers, made on 24 December by the real pipeline in the `pipeline-smoke` workflow with the round's fixes in. There is no play page, and no new pictures were drawn.

| | |
|---|---|
| Bundle | `bundles/rooftop-post.json` |
| Seed / versions | 9153 (the first world, 1234, could not be finished) / generator 3, simulation 4 |
| Kind | side view, 2D, five streets, no fighting, tough |
| Cost | $0.73 (214,280 tokens in, 19,680 out, 0 images) |

**This time the game is built, and it can be won.** It is a small, working parkour game with the right shape: five streets, five deliveries, a move on each street, the clock tower last. Its words and its first street let it down.

## What the creator was told

1. "You asked for no fighting: the Nosy Gull and four other creatures that could hurt you were taken out." True, though they are still in the text (11).
2. "You wrote "before the post office closes"; the game has no time limit." True, and good to say.
3. "Not checked by the build: "Each new move opens the next street through an ability gate"." It is true: every way out needs its move. One door on Harbor Roofs can be passed without the dash, but the exit behind it stays shut.
4. The notice about moves is not in the workflow's record. For this prompt the code gives "Missing in a game seen from the side: sprint, slide and swing", with the closest ones (`repro/notice.ts`).

Not told: the first street is a village.

## Asked against made

| Asked | In the game |
|---|---|
| Rooftops of a sunny seaside city | the first street is a country garden (07); the second looks right |
| Bike messenger whose bike was stolen | in the text; the picture is a hiker in a straw hat |
| Sprint, wall jump, slide, swing | wall jump; dash, double jump and glide for the rest |
| Five letters | five deliveries, but "1 Letters" in the title, the intro and Pim's lines (06), and 20 in the bag (08) |
| Before the post office closes | no clock, and said so |
| No fighting | yes |
| A new move on each street | yes, from a chest just before the mailbox that should pay it (08) |
| Last delivery at the clock tower | yes |
| Quick (5 to 8 minutes), tough | 4:50 for the bots; not tough for them: no knockdown at any skill |

## Playthrough

**Bots.** Nine runs of nine won (three skills, seeds 9153, 1 and 2) in 4:50 to 5:10, 15 to 20 of 54 health lost, no knockdowns.

**Real player, from the title.** 867 simulated seconds at about 10 frames a second. It delivered the first letter, crossed to the Market Awnings, finished the stamp errand and stopped beside the second mailbox. "E: Use Fruit Stall Mailbox" was on the screen, and the script ran from wall to wall without pressing it. One press delivers the letter (`repro/fruit.ts`), so a person would go on. It fell 51 times and was knocked down 6 times, mostly in three pits. The bots lose nothing there, so I read this as the script's late jumps, not as a fault.

**Real player, from saved states of the bot's run.** Lighthouse Pier: played to its end, key, mailbox and exit, then into the Clock Tower. Laundry Lanes and the Clock Tower: the script could not climb the thin platforms and was moved ahead, so nobody has climbed them in the browser. From a state made beside the Bell Mailbox: the last letter, "VICTORY, All 5 Letters are delivered before the bell".

So the ending was seen in the real player, but not reached by play.

## Do the fixes of this round hold?

| Issue | Here |
|---|---|
| #291 hero without moves crashes the test player | holds: built and won |
| #292 bounce pad traps the test player | no softlock in nine runs; whether a pad is on the route was not looked at |
| #293 a crash told as "too hard" | nothing crashed, so not tested |
| #294 slide and swing swapped silently | holds in the code (the notice above) and in the text, which promises neither |
| #302 one number in every text | **makes it worse here**: five became "1" everywhere (06) |
| #307 one copy of a key item | does not reach side-view games (08) |
| #317 the place matches the words | not on the first street (07) |
| #322 creatures taken out stay in the text | still open, seen again (11) |

## Issues

Full text: `issues/rooftop-post.json`. Numbers 01 to 05 are the first attempt's (#291 to #295; their full text is in `issues-f.json`).

| Id | Severity | Area | What | Known as |
|---|---|---|---|---|
| rooftop-post-06 | major | pipeline | "deliver 1 Letters": five deliveries read as one | #302 |
| rooftop-post-07 | minor | pipeline | Harbor Roofs is a country garden; mailboxes are altars | #317 |
| rooftop-post-08 | major | pipeline | Letters handed out four times, moves in chests before their mailbox | #307 |
| rooftop-post-09 | minor | sim | "The Bakery Mailbox needs the Quick Laces", which it gives | new |
| rooftop-post-10 | minor | pipeline | Postmaster Pim has a blue face | new |
| rooftop-post-11 | minor | pipeline | Gulls and Sock Puffs that are not there | #322 |
| rooftop-post-12 | minor | runtime | The backdrop ends and a flat slab fills the lower quarter | new |

![title](img/rooftop-post-04-title-one-letters.webp)
![first frame](img/rooftop-post-05-first-frame-garden.webp)
![Pim and the guide](img/rooftop-post-06-blue-pim-needs-laces.webp)
![the mailbox beside a mailbox](img/rooftop-post-07-mailbox-stone-altar.webp)
![the Clock Tower](img/rooftop-post-08-tower-flat-floor.webp)

Seen again, no new issue: the stamp counter reads 7/5, later 27/5 (#284); spikes at the bottom of a pit are below the screen (#283); the Quick Laces are drawn as an orange (#55).

## What worked well

- The guide always names the next step, the place and the way out.
- Market Awnings and the Clock Tower are handsome: chimneys, tiled roofs, and dusk by the last street.
- Each new move is taught by one obstacle right after it is found, and the pit there really needs it (7 tiles against a jump of 6.4).

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high | yes / yes / yes |
| Bot: minutes to finish (mid) | 4:50 |
| Real player: simulated minutes from the title, share reached | 14:27; 2 of 7 steps |
| Console errors / failed requests / HUD findings | 0 / 0 / 0 |
| New or repeated issues: blocker / major / minor / polish | 0 / 2 / 5 / 0 |

## Not checked

- The site's own pages for this game, phone size, sound.
- New pictures: none are drawn in the workflow.
