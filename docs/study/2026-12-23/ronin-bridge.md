# Red Maple Pass (`ronin-bridge`, round F)

| | |
|---|---|
| Play page | https://gen-engine-ten.vercel.app/g/p3ujdcwhd7pjtvrf (published, in the gallery) |
| Bundle | `bundles/ronin-bridge.json` |
| Job / game / seed | `p7tefrkr9qq2kj5f` / `p3ujdcwhd7pjtvrf` / 1356509552 (simulation version 3) |
| Kind | top view, 2D, top-down adventure, town and dungeons |
| Made | 2026-12-23, 18:48 UTC, 173 s, $0.587 (262,469 tokens in, 24,785 out, 3 images) |
| Models | default |

## The request

**Prompt.** Feudal Japan in autumn. I am a wandering swordswoman who comes to a mountain village that pays tribute to a bandit lord. Talk to the villagers, fight bandits with a katana and a bow, buy better armour from the smith, free the three bridges to the castle, and duel the bandit lord Kuroda. I can spare him or not.

**Sheet.** Sent: mixed combat, gear, rich story, standard length, tough, bittersweet, WASD. `view` and `structure` were not on the sheet. The 18+ box was shown ("Your idea involves violence and guns", though the idea has a katana and a bow) and not confirmed. No notes.

**Plan review.** Shown and accepted unchanged. Part 6 read "Akane chooses: spare Kuroda or defeat him for good".

## How generation went

| Stage | Seconds |
|---|---|
| Intake | 3.8 |
| Brief | 43 |
| Skeleton | 12.8 |
| Fill | 17 |
| Assets | 55 |
| Verify | 37 |
| Repair | 37 |
| Publish | 37 |

Stages overlap, so they add up to more than the total. `Job.changes`:

> "Kuroda Castle" was made simpler to make the game playable: it is easier to get through.
> "Kuroda" hits harder than written (about a third more damage each hit): the playtest found it too easy for the difficulty you chose.
> "Spear Rusher", "Shield Bearer" and "Pot Thrower" hit softer than written (about half less damage each hit): the playtest found them too hard for the difficulty you chose.
> The game is shorter than asked: about 4 minutes for a first play, against the 15 minutes you chose.

Nothing tells the creator that the choice, the captains or the Japanese art did not arrive.

## What was asked against what was made

| Asked | In the game |
|---|---|
| Feudal Japan in autumn | the autumn woods and title art, yes; village and castle are European (05) |
| Wandering swordswoman | yes, and she looks right |
| Talk to the villagers | four people, three of them drawn behind buildings or a fire (02) |
| Katana and bow | yes |
| Buy better armour | on sale, but not affordable (03) |
| Free the three bridges | three chests beside bridges that are never crossed (06) |
| Duel Kuroda | yes, drawn as a gunslinger (04) |
| Spare him or not | promised twice, never offered (01) |
| About 15 minutes | about 2 for the bots (11) |

## Playthrough

### In Node with the bots

Three seeds. Low skill lost all three, giving up on Kuroda (3, 5 and 4 deaths). Middle skill won all three in 139, 134 and 147 s with one death each. High skill won all three in 100, 187 and 120 s with 0, 3 and 0 deaths. Every win ended with 1 of 2 quests done: no bot did Fumi's errand.

### In the real player

**First frame, as a picture** ([image](img/ronin-bridge-01-first-frame.webp)). Clean and readable: the heroine stands on the path and the goal is legible. But it is a European market street, and the creator's gallery note sits over the top centre.

**Live site, guide run** (25 minutes of browser time, 1,343 simulated seconds). No injected jumps. It talked to Elder Sato, crossed Maple Pass, took three seals from three chests, entered the castle and reached Kuroda at about 400 s: 4 of 5 stages. It then lost to Kuroda until the time ran out. **The ending was not reached by play.** It died 61 times. I put that down to the scripted player, which hardly landed a hit on the boss, because the middle and high bots beat the same boss.

**Live site, second run: blocked.** The page answered 403 for a script file (the site's bot check against this machine) and play never started. I sent it no more requests.

**Local copy of the player, same bundle.** Everything below comes from there, not from the live site.

- A 14-minute tour from saved states: 735 simulated seconds, 24 deaths, ending not reached. Two of my saved states had put the player inside a house, so their "stuck" points are my mistake, not a fault.
- Views from walkable tiles: Fumi, Tomoe, Tomoe's shop, Jiro. With 17 coins given to the player, the bracer can be bought and the shop works.
- The ending, with Kuroda's health cut to 5 and the player's kept full: the VICTORY card comes straight after the last hit, with no choice ([image](img/ronin-bridge-08-end-no-choice.webp)).

## Issues

Full text, causes and what a fix must show: `issues/ronin-bridge.json`.

| Id | Severity / area | What the player sees | Cause | Existing |
|---|---|---|---|---|
| 01 | major / pipeline | the choice to spare Kuroda is never offered | confirmed | #40 |
| 02 | major / worldgen | Fumi, the smith and Jiro are hidden behind houses and a brazier | confirmed | |
| 03 | major / verify | the smith's armour costs more than a player earns, and the boss tells you to use it | confirmed | #86 |
| 04 | major / pipeline | Kuroda is a cowboy with two revolvers | confirmed | #55 |
| 05 | major / assets | Japan is a European market town | confirmed (library gap) | |
| 06 | minor / pipeline | "beat each Bridge Captain" is opening chests | confirmed in part | #50 |
| 07 | minor / worldgen | Jiro is not at the Second Bridge | confirmed | |
| 08 | minor / sim | the tracker says to bring a letter you do not have | confirmed | |
| 09 | minor / web | the gallery note stays over the game | confirmed | |
| 10 | minor / verify | the sign says east, the exit is north | confirmed (no check) | |
| 11 | minor / pipeline | about 2 minutes instead of 15 | not traced | #94 |

![Kuroda](img/ronin-bridge-02-gunslinger-boss.webp)
![Fumi is behind the bakery on the left](img/ronin-bridge-06-fumi-hidden.webp)
![Jiro is behind the fire](img/ronin-bridge-07-jiro-hidden.webp)

Smaller things, not written up as issues:

- Two doors drawn over each other in Kuroda Castle ([image](img/ronin-bridge-05-two-doors.webp)): the castle door at (37.5,49) and the room door at (38.5,49).
- The puzzle sign says only "The way on answers to something in this room."
- Maple Candy is in the item list and cannot be found.
- The region banner repeats the village's name.
- "in the Kuroda Castle".
- The castle checkpoint is beside the path, so a fall in the captain's room can send the player back to the entrance.

## What worked well

- The title card: a swordswoman with a bow, a castle, maples and the moon.
- Maple Pass looks like autumn, and its trees and paths read clearly.
- The engine's guide: the next step was always clear, down to which chest to open.
- Defeat texts name the enemy and say what to do.
- Kuroda's attacks are announced, and touching Kuroda between attacks does not hurt.
- The build told the creator about the damage changes and the short length.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | 0 of 3 / 3 of 3 / 3 of 3 |
| Bot: simulated minutes to finish (mid) | 2.2 to 2.5 |
| Bot: falls (low / mid / high) | 3, 5, 4 / 1, 1, 1 / 0, 3, 0 |
| Real player: sim minutes, share without an injected jump | 22.4 on the live site, 4 of 5 stages, none injected |
| Console errors / failed requests / HUD findings | live guide run: 8 console errors, 8 failed requests (403, the bot check of the site), 0 HUD findings |
| Issues: blocker / major / minor / polish | 0 / 5 / 6 / 0 |
