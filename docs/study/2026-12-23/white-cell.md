# Heart Guard (`white-cell`, round F)

| | |
|---|---|
| Play page | none: made in the pipeline workflow, played on a local copy of the player |
| Bundle | `bundles/white-cell.json` |
| Seed | 1234 (simulation version 4) |
| Kind | top view, 2D, wave arena, attacks fire on their own |
| Made | 2026-12-24, 00:32 UTC, 68 s, $0.78 (238,912 tokens in, 15,949 out, pictures switched off) |
| Models | default |

## The request

**Prompt.** I am a white blood cell defending a human heart. Viruses and bacteria pour in from the veins in waves that grow bigger. My antibodies fire by themselves while I move and dodge, and I choose one of three upgrades each time I level up. Survive ten waves and beat the giant Fever Virus.

**Answers.** Top view, arena, hands free, level-ups, light story, quick, standard, intense, WASD.

## How generation went

Plan 31 s, build 36 s. One repair round ("Fixing 1 problems"), then the first full playtest passed; the ladder took no step. The change list, verbatim:

1. You asked for "Germs pour in as waves that grow bigger, and you must survive 10 of them"; the game has no waves of enemies.
2. "Fever Core" was made simpler to make the game playable: it is easier to get through.
3. Not checked by the build: "Each heartbeat heals you a little and pumps in new Flu Swarms from the Vein Mouths". Play the game to see whether it keeps this promise.

Line 1 is false. The one problem the repair round worked on was that same false alarm, and line 2 is its side effect (02). Line 3 is honest, and the promise is indeed broken (01).

## What was asked against what was made

| Asked | In the game |
|---|---|
| You are a white blood cell | in words; on screen a pink robot with a gun (04) |
| Inside a beating heart | in words; on screen a glowing alien forest, then a lava field (04) |
| Germs in growing waves, ten of them | yes: 6, 10, 9, 10, 11, 12, 12, 14, 15, 16 enemies |
| Hordes | **no**: one or two germs on screen on average; the rest wait behind a locked door (01) |
| Antibodies fire on their own | yes (drawn as paper planes) |
| One of three upgrades per level | yes, eight times in one run |
| A giant Fever Virus at the end | yes, three phases; drawn as a flame reading a book |
| Quick | yes: 5:30 for the bots, 8:17 for the real player |

So it is the game asked for in its rules, and not in its looks or its crowds.

## Playthrough

### In Node with the bots

Nine of nine runs won. On the play seed 5:28, 5:45 and 5:36 (low, middle, high skill), no falls, boss beaten in 15 to 26 s. The worst run was the high skill bot on seed 1: 9:28 with two falls. The ten waves cannot be skipped (`repro/skip.ts`).

### In the real player

- **From the title, no jump: won**, 497 simulated seconds, no falls. The first frame shows the hero, both people, two chests, the goal and an arrow to the arena. The script never talked to anyone and did not need to.
- **Waves.** Each wave starts on time and the counter is right. The arena is mostly bare ground: "The heart beats. You heal and new germs arrive." appears every eight seconds and nobody comes. The last two waves took two minutes, much of it looking for the last germ.
- **Boss.** Standing beside it cost 44 health (its charge and the burning) and the lava took more; the player had 34 of 160 left when the boss was nearly down.
- **Again from the saved state before the boss:** knocked down once, won on the second try.

Both runs ended with the game won. The script did not photograph the win card, so its picture was not judged.

## Issues

Full text with evidence and steps: `issues/white-cell.json`.

| Id | Severity | Area | What | Known as |
|---|---|---|---|---|
| white-cell-01 | major | worldgen | The heartbeat's germs pile up behind the locked door; the arena is empty | new |
| white-cell-02 | major | verify | "The game has no waves of enemies", about a game with ten | #49 |
| white-cell-03 | minor | pipeline | Wave rewards in chests beside the start | #109 |
| white-cell-04 | major | assets | Nothing looks like the inside of a body | #55 |
| white-cell-05 | polish | pipeline | Fever Gate or north exit | #186 |

![first frame](img/white-cell-01-first-frame.webp)
![wave 7](img/white-cell-03-empty-arena.webp)

## Earlier fixes, seen here

- **Hold:** the wave counts agree in text and tracker (#108); each wave clears by itself while later ones run (#137); waves are larger than before (#116); nobody stands behind a tree or a house (#316); no dark fans of lines (#305); the length fits "quick" (#94); an unchecked promise is said to be unchecked (#297).
- **Does not hold:** wave rewards in chests (#109): the fix knows `give_item` and this game uses `spawn_item`.
- **Still open and seen:** two ways to the boss (#186).

## What worked well

- Goal, first step and marker are clear from the first second.
- Level-up cards are short and say what each upgrade does.
- Boss lines teach the attack that is coming.
- The difficulty is fair: hurt, but not beaten, on the first try.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | yes / yes / yes |
| Bot: simulated minutes to finish (mid) | 5:45 |
| Bot: falls on the play seed (low / mid / high) | 0 / 0 / 0 |
| Real player: simulated minutes, share reached without a jump | 8:17, all of it |
| Console errors / failed requests / HUD findings | 0 / 0 / 0 |
| Issues: blocker / major / minor / polish | 0 / 3 / 1 / 1 |

## Not checked

- The play page and the gallery (no live job); phone size; sound.
- What a live job's own pictures would have changed.
- The talks with Captain Tess and Pip in the real player.
