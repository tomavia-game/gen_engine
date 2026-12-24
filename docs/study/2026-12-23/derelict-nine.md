# Hollow Orbit (`derelict-nine`, round F): the second build works; the first attempt built nothing

| | |
|---|---|
| Play page | none (built by the pipeline in a workflow, played on a local copy) |
| Bundle | `bundles/derelict-nine.json` |
| Seed / versions | 9153 / generator 3, simulation 4 |
| Kind | side view, metroidvania, five decks, ranged weapon |
| Made | 114.7 s, $0.80 (213,332 tokens in, 19,070 out, no pictures drawn) |
| Models | default (Claude); the art matching call failed after 57 s |

The study of the first attempt on the live site, which failed, is kept at the end ("The first attempt").

## The request

**Prompt.** Science-fiction horror on a dead space station. I am the engineer sent to find out why it went silent. One connected station seen from the side: explore dark decks with a torch and a plasma cutter, find a jetpack, magnet boots and access cards that open old doors, read crew logs, and destroy the thing in the reactor core.

**Sheet.** Side view, connected, ranged weapon, new moves, some story, long, balanced, spooky. **Plan.** Five decks, Ren Vasko the engineer, Chief Ida Mosk, Bolt the repair robot, Dr. Hale who brought the Hive aboard; "about 25 minutes".

## How generation went

Built in 114.7 s, 41 s of it in the full check. The repair ladder ended at "code" after three full runs: another try of the seed, the Hive Heart made softer, fewer creatures, and the Hive Heart's helpers and shield taken out.

What the creator reads: the Hive Heart was made easier; Crawler and Drifter hit a quarter harder; Shellback, Lurker, Husk and Guard Turret hit about half as hard; "one connected world" was not checked. True, all of it. The playtest line is not (06).

## What was asked against what was made

| Asked | In the game |
|---|---|
| Dead station, engineer, find out why it went silent | yes: Dr. Hale tells you |
| One connected station from the side | yes: five decks, back and forth |
| Dark decks with a torch | yes, and it looks right; the plant deck is under an open sky (11) |
| Plasma cutter | yes |
| Jetpack, magnet boots | yes, a double jump and a wall jump |
| Access cards that open old doors | yes; each lies in two places (10) |
| Read crew logs | **no**: chips to count, nothing to read (08) |
| Destroy the thing in the reactor core | yes, the Hive Heart |
| Long (20 to 30 minutes) | no: 9 to 10 minutes for the bots (#94) |

It is the game asked for.

## Playthrough

### In Node with the bots

| Seed | Low | Mid | High |
|---|---|---|---|
| 9153 (the game's) | lost at the Vine Warden, 3:39 | **won 9:17**, no fall | **won 9:50**, 1 fall |
| 1 | lost | won 13:09 | won 13:07 |
| 2 | lost | lost at the Hive Heart | lost |

21 falls in nine runs, 10 of them at the Vine Warden, the first boss. No run finished the crew logs.

### In the real player

- **From the title** (197 simulated seconds): never left the first room. The way on is a ladder between Ren and the first door; the script runs past it at 4 frames a second and pushes the shut door beside the sign. A person would climb it: the ladder is drawn, though dark on dark, and the arrow points up and right. **No step of the story was passed by play from the title.**
- **From seven saved states of the bot's run** (202 simulated seconds): the Vine Warden, all five decks and the Hive Heart were seen. Knocked down three times on the way. No boss was beaten and **the ending was not reached in the real player**.

**First frame: can I see who I am, who to talk to, and where the goal text is?** Yes. Ren stands in their own light, the arrow reads "Chief Ida Mosk 30 m" and the goal is top right. The chief is on the deck above, out of sight. It is a good first picture for a horror game.

![first frame](img/derelict-nine-04-first-frame.webp)

## Issues

Full text with evidence and steps: `issues/derelict-nine.json`.

| Id | Severity | Area | What | Known as |
|---|---|---|---|---|
| derelict-nine-06 | major | verify | The creator reads that both bosses were made easier for the test player; the easing was taken back | new |
| derelict-nine-07 | major | verify | The test player cannot climb a ladder through a door it holds the card for, and reports a dead end | new, next to #312 |
| derelict-nine-08 | major | pipeline | The crew logs have nothing to read, and the creator is not told | new, next to #297 |
| derelict-nine-09 | minor | pipeline | "The Hive Heart is shielded. Dodge the lasers and wait": there is no shield and there are no Drifters | #72 |
| derelict-nine-10 | minor | worldgen | Each access card, the Jetpack and the Jetpack Fins lie in two places | #307 |
| derelict-nine-11 | minor | assets | The Hydroponics Deck is open country on an alien planet | new |
| derelict-nine-12 | minor | assets | Blue and red card share a picture though the library has both; the Jetpack is a silver bell | #55 |

![the Hydroponics Deck](img/derelict-nine-05-hydroponics-open-sky.webp)

Seen again, no new issue: Dr. Hale's reward for helping is the Cutter Overcharge, which is the second weapon from the start, and refusing "stops the Hive Heart's helpers", which it no longer has (#50); 9 minutes against 25 (#94).

## Do the earlier fixes hold?

| Fix | Here |
|---|---|
| #310, #313 (a station with locked doors can be built; a hub is not flattened) | hold: built in one go, five decks kept |
| #311 (breakable wall in a doorway) | holds: the only breakable wall hides a crew log |
| #314 (switch on a chest) | holds: every switch stands clear of the chests |
| #312 (door opened from afar) | holds for plain doors; a door across a ladder is a second case (07) |
| #307 (one copy of a key) | **does not reach side-view games** (10) |
| #301 (falls on spikes) | not tested: the bots' falls were in fights |

## What worked well

- The dark: each deck is lit by Ren's own light, lamps and gears. It is a horror game at first sight.
- The guide always names the next step and the exit, and says how many logs are on this deck.
- Boss attacks are announced clearly, with a shape on the floor or in the air.
- A person at the foot of the blue door's ladder climbs through it in 8.6 s with the card, and is stopped without it.

![the Hive Heart](img/derelict-nine-06-hive-heart.webp)

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill (the game's seed) | no / yes / yes |
| Bot: simulated minutes to finish (mid) | 9:17 |
| Bot: falls (low / mid / high) | 2 / 0 / 1 |
| Real player: simulated minutes from the title, share reached | 3:17; 0 of 6 steps |
| Console errors / failed requests / HUD findings | 0 / 0 / 0 |
| New issues: blocker / major / minor / polish | 0 / 3 / 4 / 0 |

## Not checked

- The game played from title to end in the real player; the ending screen.
- The Hive Heart's second phase in the real player: it was run in Node.
- Dr. Hale's choice in the real player; phone size; sound.

## The first attempt (live site, 2026-12-23): the build failed, there was no game

| | |
|---|---|
| Play page | none (nothing was published) |
| Bundle | none (the failed spec is only in the live build record, not read) |
| Job / game / seed | `va5wchijmeyafrfm` / `szkfs5yycyq8p559` / unknown |
| Kind | side view, metroidvania, one connected station, ranged weapon |
| Made | 2026-12-23, failed 18:53:56 UTC after 171 s, $1.43 (365,940 tokens in, 30,735 out, 8 images) |
| Models | default |

### The request

**Prompt.** Science-fiction horror on a dead space station. I am the engineer sent to find out why it went silent. One connected station seen from the side: explore dark decks with a torch and a plasma cutter, find a jetpack, magnet boots and access cards that open old doors, read crew logs, and destroy the thing in the reactor core.

**Sheet.** Preselected: metroidvania, ranged weapon, new moves, standard length, balanced, some story, spooky. Sent: long; the rest as preselected. The config's view and structure are not questions on the sheet. Usual controls. Intake found the theme "gore"; it was not confirmed.

**Plan review.** Accepted unchanged. Five decks (Docking Ring, Hydro Bay, Cargo Shaft, Med Lab, Reactor Core), Tess Marlow as the engineer, Dr. Imra Vance, Kettle the shopkeeper, Juno Reyes, 8 Crew Logs, and the moves light, dash, Magnet Boots, Jetpack and Grav Boots.

![plan](img/derelict-nine-02-plan.webp)

### How generation went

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

### What was asked against what was made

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

### Playthrough

**None.** With no bundle, `inspect.ts`, `botplay.ts` and `play-live.mjs` had nothing to run on. The time went into the cause.

### How the cause was looked for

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

### Issues

Full text with evidence and steps: `issues/derelict-nine.json`.

- **derelict-nine-01** (blocker, pipeline): a game that promises locked doors never gets the ladder's last resort. Confirmed in code and on the reconstruction; inferred for the live job.
- **derelict-nine-02** (major, worldgen): a hub's "secret" wall stands in the doorway, and a gun breaks only its lower half. Confirmed.
- **derelict-nine-03** (major, verify): the test player does not notice a door it opened from more than 18 tiles away. Confirmed.
- **derelict-nine-04** (major, worldgen): flattening a hub puts every gate before every exit. Confirmed.
- **derelict-nine-05** (minor, worldgen): a seal's switch can stand on a chest's spot. Confirmed.

### What worked well

The plan follows the prompt closely. The title card shows the engineer, the plasma cutter and the growth in the reactor.

![title card](img/derelict-nine-03-title-card.webp)

### Not checked

- The live build record, so the live spec, its seed and the first broken level are unknown.
- Hydro Bay's remaining stalls on the reconstruction.
- Whether 03 also affects top-down games (same function, not run).
