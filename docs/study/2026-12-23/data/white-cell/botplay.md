# Bot play: Heart Guard

top-view regional (top_arena). Game -, job -, play-page seed 1234, balance {}. 9 full playthroughs (low, mid, high skill on seeds 1234, 1, 2; * is the play page's seed). Wall cap 300s each.

## Runs

| seed | skill | outcome | sim time | deaths | damage | kills | quests | bosses won | wall ms | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| 1234* | low | won | 5:28 (cap 12:00) | 0 | 131 | 259 | 1/1 | 1/1 | 13730 |  |
| 1234* | mid | won | 5:45 (cap 12:00) | 0 | 99 | 262 | 1/1 | 1/1 | 9520 |  |
| 1234* | high | won | 5:36 (cap 12:00) | 0 | 104 | 253 | 1/1 | 1/1 | 4321 |  |
| 1 | low | won | 5:41 (cap 12:00) | 0 | 47 | 278 | 1/1 | 1/1 | 2836 |  |
| 1 | mid | won | 6:14 (cap 12:00) | 0 | 237 | 285 | 1/1 | 1/1 | 7575 |  |
| 1 | high | won | 9:28 (cap 12:00) | 2 | 736 | 600 | 1/1 | 1/1 | 15365 |  |
| 2 | low | won | 5:30 (cap 12:00) | 0 | 178 | 290 | 1/1 | 1/1 | 3305 |  |
| 2 | mid | won | 6:54 (cap 12:00) | 0 | 536 | 418 | 1/1 | 1/1 | 9111 |  |
| 2 | high | won | 5:58 (cap 12:00) | 0 | 29 | 310 | 1/1 | 1/1 | 3504 |  |

**Headline:** on the play page's seed 3 of 3 skills won (low won in 5:28, 0 deaths; mid won in 5:45, 0 deaths; high won in 5:36, 0 deaths). Over all seeds 9 of 9 runs won. Deaths over all runs: 2. Other seeds build other worlds from the same spec: a failure only there is a risk of the generator, not something a player of this game meets.

Deaths by place over all runs: region heart_chamber (waves beat) 1, region heart_chamber 1.

## Seed 1234 (play page), low skill: won

5:28 of play, 0 deaths, 131 damage taken, 259 kills, quests done: guard_the_heart. Trace: traces/low-s1234.jsonl (654 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Heart Chamber (heart_chamber) | 311.1 | 85 | 53 | 0 |
| Fever Core (fever_core) | 17.1 | 46 | 29 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Fever Virus (fever_virus) | true | 14.9 | 28.8 | 1 |

## Seed 1234 (play page), mid skill: won

5:45 of play, 0 deaths, 99 damage taken, 262 kills, quests done: guard_the_heart. Trace: traces/mid-s1234.jsonl (688 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Heart Chamber (heart_chamber) | 316.8 | 44 | 28 | 0 |
| Fever Core (fever_core) | 28 | 55 | 34 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Fever Virus (fever_virus) | true | 26.1 | 34.4 | 1 |

States saved: states/start.json, states/area-fever_core.json, states/boss-fever_virus.json.

## Seed 1234 (play page), high skill: won

5:36 of play, 0 deaths, 104 damage taken, 253 kills, quests done: guard_the_heart. Trace: traces/high-s1234.jsonl (669 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Heart Chamber (heart_chamber) | 309.8 | 14 | 9 | 0 |
| Fever Core (fever_core) | 25.7 | 90 | 56 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Fever Virus (fever_virus) | true | 23.6 | 56.3 | 1 |

## Seed 1, low skill: won

5:41 of play, 0 deaths, 47 damage taken, 278 kills, quests done: guard_the_heart. Trace: traces/low-s1.jsonl (680 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Heart Chamber (heart_chamber) | 322.6 | 0 | 0 | 0 |
| Fever Core (fever_core) | 17.8 | 47 | 39 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Fever Virus (fever_virus) | true | 15.7 | 39.2 | 1 |

## Seed 1, mid skill: won

6:14 of play, 0 deaths, 237 damage taken, 285 kills, quests done: guard_the_heart. Trace: traces/mid-s1.jsonl (745 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Heart Chamber (heart_chamber) | 349.8 | 211 | 151 | 0 |
| Fever Core (fever_core) | 23.6 | 26 | 19 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Fever Virus (fever_virus) | true | 21.7 | 18.6 | 1 |

## Seed 1, high skill: won

9:28 of play, 2 deaths, 736 damage taken, 600 kills, quests done: guard_the_heart. Trace: traces/high-s1.jsonl (1134 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Heart Chamber (heart_chamber) | 549.4 | 712 | 593 | 2 |
| Fever Core (fever_core) | 18.2 | 24 | 20 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Fever Virus (fever_virus) | true | 16 | 20 | 1 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 5:22 | region heart_chamber (waves beat) at x 28.7, y 12.3 | enemy:rod_germ | Clear the room: the doors open when every enemy is down. | A Rod Germ knocked you down in the Heart Chamber. Keep out of its reach and strike between its attacks. Fight one enemy… |
| 6:37 | region heart_chamber at x 40.7, y 67.5 | enemy:flu_swarm | Survive 10 waves in the Heart Chamber (7 of 10). | A Flu Swarm knocked you down in the Heart Chamber. Keep out of its reach and strike between its attacks. Fight one enem… |

## Seed 2, low skill: won

5:30 of play, 0 deaths, 178 damage taken, 290 kills, quests done: guard_the_heart. Trace: traces/low-s2.jsonl (658 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Heart Chamber (heart_chamber) | 314.4 | 118 | 74 | 0 |
| Fever Core (fever_core) | 15.4 | 60 | 38 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Fever Virus (fever_virus) | true | 13.2 | 37.5 | 1 |

## Seed 2, mid skill: won

6:54 of play, 0 deaths, 536 damage taken, 418 kills, quests done: guard_the_heart. Trace: traces/mid-s2.jsonl (827 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Heart Chamber (heart_chamber) | 387.4 | 442 | 276 | 0 |
| Fever Core (fever_core) | 26.5 | 94 | 59 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Fever Virus (fever_virus) | true | 24.3 | 58.8 | 1 |

## Seed 2, high skill: won

5:58 of play, 0 deaths, 29 damage taken, 310 kills, quests done: guard_the_heart. Trace: traces/high-s2.jsonl (715 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Heart Chamber (heart_chamber) | 343.6 | 29 | 21 | 0 |
| Fever Core (fever_core) | 14.7 | 0 | 0 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Fever Virus (fever_virus) | true | 12.5 | 0 | 1 |

