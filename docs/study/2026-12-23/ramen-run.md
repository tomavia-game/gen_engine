# Lantern Broth (`ramen-run`, round F)

| | |
|---|---|
| Play page | https://gen-engine-ten.vercel.app/g/iipb5bdgcp8g4t6h (published, in the gallery) |
| Bundle | `bundles/ramen-run.json` |
| Job / game / seed | `bpzz55t6xshpycvn` / `iipb5bdgcp8g4t6h` / 1575145724 (simulation version 3) |
| Kind | top view, 2D, cosy wander, town and dungeons |
| Made | 2026-12-24, 00:04 UTC, 144 s, $1.24 (283,687 tokens in, 24,668 out, 8 images) |
| Models | default |

## The request

**Prompt.** A cosy cooking game with no fighting. I run a tiny ramen stall in a harbour town. Each day I gather noodles, eggs, seaweed and fresh fish from the market, the farm and the pier, cook the bowls people ask for, earn coins to buy a better pot and stove, and at last cook for the food critic at the lantern festival.

**Sheet.** Sent: top view, cosy wander, town and dungeons, gear, some story, standard length ("about ten to fifteen minutes"), relaxed, cosy, WASD. There was no combat question. No notice was shown.

**Plan review.** Approved unchanged. It promised "take a bowl order ... then serve it for coins", an Iron Stove, and also "dodging grumpy goats", "swooping gulls and pinching crabs" in a game without fighting.

## How generation went

| Stage | Seconds |
|---|---|
| intake / brief | 3.3 / 39 |
| skeleton / fill / assets | 18 / 17 / 44 |
| verify / repair / publish | 18 / 17 / 34 |

Stages overlap. Repair showed "Fixing 1 problems (round 1)". `Job.changes`, verbatim:

1. "Tide Caves" was made simpler to make the game playable: it is easier to get through.
2. You asked for no fighting: the Grumpy Goat and three other creatures that could hurt you were taken out.
3. The game is shorter than asked: about 3 minutes for a first play, against the 15 minutes you chose.

**Are lines 2 and 3 honest?** Yes, both.

- *Creatures.* Compile empties the regions of every creature that hurts when the game promises no fighting (`stages/calm.ts`, #127). That is right for this prompt. It is not clean: the text still warns of them and two of the four new pictures were painted for them (03).
- *Length.* The middle bot's 95 s is doubled for a person: 3 minutes. The same page also says "about 5 minutes", from the slower beginner test player. This is not #296: there the repair cut the puzzles, here nothing was cut to get so short. The asked-for loop has no mechanic, so the quest is a list of pickups (01, 07).

Not told: no cooking, no customers, no second day, no pot, a stove nobody can afford, no recipe choice.

## What was asked against what was made

| Asked | In the game |
|---|---|
| Cook the bowls people ask for | **no**: no bowl, no cooking, no customers (01) |
| Each day | no: one evening |
| Noodles, eggs, seaweed, fish | yes, one errand each, mostly in chests |
| Market, farm, pier | yes, plus caves with spikes |
| Earn coins for a better pot and stove | **no**: 12 coins in the game, the stove costs 30, there is no pot (02) |
| Cook for the critic at the festival | weaker: talk to her and it is over |
| A harbour town | weaker: no sea in it, European cottages (08) |
| No fighting | yes; the spikes in the caves can knock you down |
| 10 to 15 minutes | no: 1:35 for the bots (07) |

## Playthrough

### In Node with the bots

All nine runs won (low, mid, high on three seeds) in 1:31 to 2:05 with no falls. On the play seed: 1:35 at every skill, 26 of 125 health lost in the Tide Caves. The two side quests were never done.

### In the real player

A local copy of the same player with the published bundle, following the guide.

- **From the title** (416 simulated seconds, no jump). Talked to Taro, delivered the noodles, found the eggs and the kelp, reached the Tide Caves at 2:11. Knocked down once on the spikes at 2:45, by walking along a row a person would see. Then it stopped at the block and plate: the marker is on the plate, the player stands on it, the door opens, the guide moves on, the player leaves and the door shuts, 61 times (#181). The block is on the same screen, so a person would push it. I ended the run after 8.5 minutes.
- **From saved states of the bot's run.** From the harbour: Mabel's shop, then stuck for the rest of its time, talking to Mabel instead of opening the chest beside her. That is the script being clumsy: two steps to the left and E opens the chest (`repro/chest.ts`). From Lantern Square: table, critic, victory.

So the ending was seen in the real player, but only from a saved state in the last area. It was not reached in one run from the title.

## Issues

Full text with evidence and steps: `issues/ramen-run.json`.

| Id | Severity | Area | What | Known as |
|---|---|---|---|---|
| ramen-run-01 | major | pipeline | A cooking game with no cooking, and the creator is not told | new |
| ramen-run-02 | major | verify | The Iron Stove cannot be bought; the sign says the gate needs it | #86 |
| ramen-run-03 | minor | pipeline | Creatures taken out are still in the text, and got two of the new pictures | new |
| ramen-run-04 | major | assets | Grandpa Taro is an archer, the ramen stall sells bread, the stove is a key | #55 |
| ramen-run-05 | minor | sim | A gate on a pickup does nothing: kelp without the Swim Ring | new |
| ramen-run-06 | major | pipeline | The recipe choice waits behind the win | #315 |
| ramen-run-07 | major | pipeline | 1:38 long against 10 to 15 minutes | #94 |
| ramen-run-08 | minor | pipeline | A harbour town with no harbour | #317 |
| ramen-run-09 | minor | pipeline | Prices, places and directions that contradict the game | new |
| ramen-run-10 | polish | sim | "Dash over them" to a cook with no dash | new |
| ramen-run-11 | minor | worldgen | A farm puzzle that is only a sign | new |

![Grandpa Taro](img/ramen-run-01-archer-grandpa-stale-line.webp)
![the shop](img/ramen-run-02-shop-stove-is-a-key.webp)

Seen again, no new issue: the plate step (#181), Taro's line that never moves on (#138), dark fans of lines from bushes and rocks (#305), two people merging in a talk (#139), the "gallery" note (#304, not looked at here).

## What worked well

- The title card shows the hero, the bowl, the critic and the festival.
- The guide always named the next step and the exit. Nobody could get lost.
- Farmer Juno and Captain Wren, both painted for this game, look just as written.
- The light turns from day to dusk to night as the errands are done.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | yes / yes / yes |
| Bot: simulated minutes to finish (mid) | 1:35 |
| Bot: falls (low / mid / high) | 0 / 0 / 0 |
| Real player: simulated minutes from the title, share reached | 6:56; 4 of 7 steps |
| Console errors / failed requests / HUD findings | 0 / 0 / 0 |
| Issues: blocker / major / minor / polish | 0 / 5 / 5 / 1 |

## Not checked

- The live play page (it turns away automated browsers); phone size; sound.
- The live build record, so what "Fixing 1 problems" was is not known.
- The two side quests played to their end in the real player.
