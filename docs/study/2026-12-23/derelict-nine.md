# Hollow Orbit (`derelict-nine`, round F): the build failed, there is no game

| | |
|---|---|
| Play page | none (nothing was published) |
| Bundle | none (the failed spec is only in the live build record, not read) |
| Job / game / seed | `va5wchijmeyafrfm` / `szkfs5yycyq8p559` / unknown |
| Kind | side view, metroidvania, one connected station, ranged weapon |
| Made | 2026-12-23, failed 18:53:56 UTC after 171 s, $1.43 (365,940 tokens in, 30,735 out, 8 images) |
| Models | default |

## The request

**Prompt.** Science-fiction horror on a dead space station. I am the engineer sent to find out why it went silent. One connected station seen from the side: explore dark decks with a torch and a plasma cutter, find a jetpack, magnet boots and access cards that open old doors, read crew logs, and destroy the thing in the reactor core.

**Sheet.** Preselected: metroidvania, ranged weapon, new moves, standard length, balanced, some story, spooky. Sent: long; the rest as preselected. The config's view and structure are not questions on the sheet. Usual controls. Intake found the theme "gore"; it was not confirmed.

**Plan review.** Accepted unchanged. Five decks (Docking Ring, Hydro Bay, Cargo Shaft, Med Lab, Reactor Core), Tess Marlow as the engineer, Dr. Imra Vance, Kettle the shopkeeper, Juno Reyes, 8 Crew Logs, and the moves light, dash, Magnet Boots, Jetpack and Grav Boots.

![plan](img/derelict-nine-02-plan.webp)

## How generation went

| Stage | Seconds | Result |
|---|---|---|
| Reading your idea | 3.3 | done |
| Designing the game | 38 | done |
| Planning the world | 14 | done |
| Writing, casting and painting | 14 | done |
| Choosing the art | - | marked failed (it was still running) |
| Playtesting | - | failed: `playtest.unreachable`, `inject.quest_stage` |
| Fixing what the playtest found | 96 | failed: `structure.core_lost` |

The repair notes, in order: a model fix for two problems, three new seeds with small changes, a model rework, "Leaving out optional extras", "Opening the locked ways where the test player got stuck", "Simplifying the levels", "Making the hard places easier", "Softening the fights". The last 37 s used no model.

The creator read:

> We could not make the jumps, hazards, gauntlets and climbs and the locked doors in Docking Ring, Hydro Bay, Cargo Shaft and Med Lab playable, so we stopped instead of giving you a single Reactor Core. Try again, or ask for a shorter or easier game.

![the failed page](img/derelict-nine-01-build-stopped.webp)

## What was asked against what was made

Nothing was made, so this compares with the plan only.

| Asked | In the plan |
|---|---|
| Dead station, engineer, find out why it went silent | yes |
| One connected station from the side | yes, five decks |
| Torch and plasma cutter | yes |
| Jetpack and magnet boots | yes, plus a dash and Grav Boots |
| Access cards that open old doors | "locked doors"; no card is named |
| Crew logs | yes, 8 |
| Destroy the thing in the reactor core | yes, the Bloom |

## Playthrough

**None.** With no bundle, `inspect.ts`, `botplay.ts` and `play-live.mjs` had nothing to run on. The time went into the cause.

## How the cause was looked for

The live spec cannot be read from here, so I rebuilt the approved plan by hand as a spec and ran the pipeline's own checks and repair ladder on it, without model calls. My levels are not the live levels. Faults 02 to 05 are real faults of the engine that a game like this meets, but I cannot say which of them stopped the live job.

| Spec | Repair ladder |
|---|---|
| `base`, seeds 1 / 2 / 3 / 4 | last resort / simplified / simplified / **failed** |
| `cards` (one more checklist line, the access cards), seeds 1 / 2 | **failed, with the live sentence word for word** / simplified |

Before repair, the mid bot fails in the first deck on all four seeds, for a mix of three reasons:

| Seed | What must be changed for the mid bot to leave Docking Ring |
|---|---|
| 1 | the wall (02) and the switch on the chest (05) |
| 2 | the bot's route map (03) and the switch on the chest (05) |
| 3 | the wall (02) and the bot's route map (03) |
| 4 | the wall (02) |

Two of them on one map (seed 1):

```
 10 #           p                                    p          p      <- the doorway is rows 10 to 12
 11 #          =====       %                        =======    ===
 12 #          S###        %         p                o
 13 ################################ H ############################
               ^           ^ the breakable wall (%), one tile in front of the doorway
               the seal's switch (S), on the same spot as a chest
```

With trial changes for 02 to 05 (`repro/trial-changes.diff`, made on a copy, never in the repository) the bot leaves the first deck on all four seeds, then stops in Hydro Bay: once at a boss of my own making, three times for reasons I did not find.

## Issues

Full text with evidence and steps: `issues/derelict-nine.json`.

- **derelict-nine-01** (blocker, pipeline): a game that promises locked doors never gets the ladder's last resort. Confirmed in code and on the reconstruction; inferred for the live job.
- **derelict-nine-02** (major, worldgen): a hub's "secret" wall stands in the doorway, and a gun breaks only its lower half. Confirmed.
- **derelict-nine-03** (major, verify): the test player does not notice a door it opened from more than 18 tiles away. Confirmed.
- **derelict-nine-04** (major, worldgen): flattening a hub puts every gate before every exit. Confirmed.
- **derelict-nine-05** (minor, worldgen): a seal's switch can stand on a chest's spot. Confirmed.

## What worked well

The plan follows the prompt closely. The title card shows the engineer, the plasma cutter and the growth in the reactor.

![title card](img/derelict-nine-03-title-card.webp)

## Not checked

- The live build record, so the live spec, its seed and the first broken level are unknown.
- Hydro Bay's remaining stalls on the reconstruction.
- Whether 03 also affects top-down games (same function, not run).
