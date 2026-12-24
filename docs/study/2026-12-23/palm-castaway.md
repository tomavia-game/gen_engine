# Raft Home (`palm-castaway`, round F)

| | |
|---|---|
| Play page | none: made on 24 December by the real pipeline in the `pipeline-smoke` workflow, on the fixed code |
| Bundle | `bundles/palm-castaway.json` |
| Seed / versions | 1234 / generator 3, simulation 4 |
| Kind | open world, survival, first person, size M, standard, "about 30 minutes" |
| Cost | $1.94 (542,818 tokens in, 49,630 out, 0 images) |

**In one line.** A large, working survival island that plays most of what was asked, but the guide of the first mission leads to a cliff the player cannot cross, the jungle temple is a brick town, and the raft the whole game is about is never built.

## The request

**Prompt.** I wash up alone on a tropical island after a shipwreck. A survival open world: gather wood, stone and coconuts, craft an axe, a spear and a fire, build a shelter before night, hunt boar and fish in the lagoon, explore a jungle temple and a volcano, and build a raft to sail home.

**Answers.** Open world, first person, size M, standard, heroic; hunger, animals, fishing and secrets on.

## What the creator was told

1. "The step "Bring the Sail and Raft Parts to the Raft Dock" in "The Sail of Magmaw" was removed." and the same for "Bring the Raft Part to the Raft Dock" in "Stone for a Pick". True, but it does not say that the game now ends without a raft (01).
2. Magmaw hits softer and takes fewer hits than written. True (0.28 and 0.76).
3. "Not checked by the build: "You craft tools that break district seals"." It is so: with the seals shut only the beach and the jungle can be reached, on six seeds (`repro/reach.ts`).

Not told: the seat choice that decides nothing (03), Rosa's lost lines (04).

## Asked against made

| Asked | In the game |
|---|---|
| Alone | seven other people, three of them on the first beach (#102) |
| Gather wood, stone, coconuts | wood and stone yes; coconuts can be picked, no mission wants one |
| Craft an axe, a spear, a fire | the fire yes; axe and spear are in hand from the first second (06) |
| Build a shelter before night | six blocks at camp, then "survive the night" at 11:24 in the morning (05) |
| Hunt boar, fish in the lagoon | a boar is hunted; the fish can be bought instead of caught |
| Jungle temple | a town of brick houses (11) |
| Volcano | yes: ash, lava rock, a fire temple, a crater with the boss; behind a seal |
| Build a raft to sail home | **no** (01) |

## Playthrough

**Bots.** All 13 missions done on seed 1234, the story in one go, no knockdowns, about 19 simulated minutes. Tool ladder complete after ten minutes. Magmaw beaten.

**Real player, from the title.** Rosa, four logs, a workbench and a wood pick in under three minutes, all of it well explained. Then "Mine 2 Stone on the Ash Slopes". It walked to the cliff in front of the marked rock, went home when the guide said it was getting dark, came back at night, and gave up at 9:18 with no stone. A person who follows the guide would be stuck in the same place (02): the rock lies in a district that opens eight missions later. The bots missed this because they do not follow the guide for blocks.

**Real player, from saved states** (about 40 seconds each, 13 states: every mission that comes after the first, some from a later step). In that time it finished one step in the temple (a Stone Guardian beaten, "The Iron Vein"), accepted "Key of Sunstone", was offered three more missions, bought fish from Tamo, was warned of the night, and fought Magmaw for a minute without being knocked down, with little damage done. The "Mission passed" cards in its report came with the loaded states and were not earned. The one "no walkable way" of this tour was the script: the way from the temple to Rosa is 237 steps and open (`repro/way.ts`).

**The ending was not reached by play.** The win card was seen only from a state beside Dax with Magmaw already beaten: one talk, and the raft is "built" (01).

## Do the fixes of this round hold?

| Issue | Here |
|---|---|
| #40 a choice that decides the ending | half: the choice is now asked in a mission, and then overruled (03) |
| #279, #280 recipes that lead somewhere | hold: the tool ladder works from logs to iron |
| #299 guide sends the player to something sealed in | not in open worlds (02) |
| #302 one number in every text | holds: 3 Raft Parts everywhere |
| #316, #327 people hidden behind buildings | nobody seen hidden: Rosa, Nell, Ember and Dax were seen in the open; Tamo's room was not looked at for this |
| #72, #50 text after a cut step | does not hold: goal, banner, talk and win text still send the player to the dock (01) |

## Issues

Full text: `issues/palm-castaway.json`.

| Id | Severity | Area | What | Known as |
|---|---|---|---|---|
| palm-castaway-01 | major | pipeline | The game ends without a raft; the repair removed the dock's altar | new |
| palm-castaway-02 | major | sim | First mission: the guide points at stone in a sealed district | new |
| palm-castaway-03 | major | pipeline | Taking Tamo along changes nothing | #40 |
| palm-castaway-04 | minor | pipeline | Rosa offers the second mission with the first one's words | #138 |
| palm-castaway-05 | minor | pipeline | "Survive the night" before noon | #198 |
| palm-castaway-06 | minor | pipeline | The deeds in the titles are not in the steps | #50 |
| palm-castaway-07 | minor | pipeline | The hero is a hermit crab knight, and other odd pictures | #55 |
| palm-castaway-08 | minor | runtime | The first frame looks past the captain | new |
| palm-castaway-09 | minor | runtime | The Stone Axe is a sword in the hand | new |
| palm-castaway-10 | minor | runtime | Huge Eat buttons over the small map | new |
| palm-castaway-11 | major | pipeline | The jungle temple is a town of brick houses | new, near #146, #317 |

![The first frame: cabbages, the captain out of sight to the right](img/palm-castaway-02-first-frame.webp)
![Stone to mine behind the cliff](img/palm-castaway-03-stone-marker.webp)
![The goal says Raft Dock, the step says Dax](img/palm-castaway-04-goal-against-step.webp)
![Eat buttons over the small map, coconuts drawn as potatoes, the axe a sword](img/palm-castaway-05-eat-buttons.webp)
![The castaway is a hermit crab knight](img/palm-castaway-06-crab-hero.webp)
![Won without a raft, Tamo left behind although he was taken](img/palm-castaway-07-win-without-raft.webp)
![The jungle temple](img/palm-castaway-08-temple-is-a-town.webp)
![Rosa offers the second mission with the first one's words](img/palm-castaway-09-rosa-old-line.webp)

Seen again, no new issue: engine grammar in "Find them all Gold Shells" (#92), the region banner that repeats the region's name (#145). A heading that reads backwards on the offer card: "Fails if: Keep Nell alive. Do not get knocked out."

## What worked well

- Each step names what to do, how, and what comes after it. Crafting is led one item at a time, down to the key.
- The evening warning ("Go back to Driftwood Camp before dark") comes in time.
- Four clearly different districts, and seals that hold.
- The plot has a rival, a rescue and a choice, and every mission can be won.

## Numbers

| Measure | Value |
|---|---|
| Bot: missions done | 13 of 13 (story 10, side 3) |
| Bot: simulated minutes, story | about 19 |
| Real player: simulated minutes from the title, share reached | 9:18; 1 of 2 steps of the first mission |
| Console errors / failed requests / HUD findings | 0 / 0 / 2 |
| Issues: blocker / major / minor / polish | 0 / 4 / 7 / 0 |

## Not checked

- The site's pages, phone size, sound, the overhead camera.
- New pictures: none are drawn in the workflow.
- The missions played whole in the browser; from saved states each was seen for about 40 seconds. The three side missions were never started: Rosa or Ember was the nearer step.
