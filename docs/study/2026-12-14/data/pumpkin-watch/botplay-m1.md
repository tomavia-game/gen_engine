# Bot play: Straw Sentinel

top-view regional (top_arena). Game k292gzkv8j4x2zzn, job tut2ut9p6t2ezr7w, play-page seed 1019838583, balance {"harvest_moon_stag.hp":1.46,"harvest_moon_stag.damage":1.05}. 9 full playthroughs (low, mid, high skill on seeds 1019838583, 1, 2; * is the play page's seed). Wall cap 300s each.

## Runs

| seed | skill | outcome | sim time | deaths | damage | kills | quests | bosses won | wall ms | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| 1019838583* | low | won | 2:30 (cap 10:30) | 0 | 19 | 111 | 1/1 | 1/1 | 2699 |  |
| 1019838583* | mid | won | 2:33 (cap 10:30) | 0 | 34 | 112 | 1/1 | 1/1 | 1642 |  |
| 1019838583* | high | won | 2:37 (cap 10:30) | 0 | 19 | 112 | 1/1 | 1/1 | 1919 |  |
| 1 | low | won | 3:55 (cap 10:30) | 0 | 59 | 126 | 1/1 | 1/1 | 2415 |  |
| 1 | mid | softlock | 4:45 (cap 10:30) | 0 | 0 | 122 | 0/1 | 0/1 | 1189 | region pumpkin_field (waves beat) at x 38.5, y 22.3: no progress for 90s |
| 1 | high | won | 3:10 (cap 10:30) | 0 | 73 | 122 | 1/1 | 1/1 | 1330 |  |
| 2 | low | lost | 3:58 (cap 10:30) | 2 | 217 | 106 | 0/1 | 0/1 | 1472 | region pumpkin_field (waves beat) at x 37.1, y 54.6: gave up on boss harvest_moon_stag after 2 failed attempts |
| 2 | mid | won | 2:44 (cap 10:30) | 0 | 74 | 94 | 1/1 | 1/1 | 1044 |  |
| 2 | high | won | 3:05 (cap 10:30) | 0 | 75 | 99 | 1/1 | 1/1 | 1737 |  |

**Headline:** on the play page's seed 3 of 3 skills won (low won in 2:30, 0 deaths; mid won in 2:33, 0 deaths; high won in 2:37, 0 deaths). Over all seeds 7 of 9 runs won; not won: mid/s1 softlock, low/s2 lost. Deaths over all runs: 2. Other seeds build other worlds from the same spec: a failure only there is a risk of the generator, not something a player of this game meets.

Deaths by place over all runs: region pumpkin_field (waves beat) 2.

## Seed 1019838583 (play page), low skill: won

2:30 of play, 0 deaths, 19 damage taken, 111 kills, quests done: guard_the_field. Trace: traces/low-s1019838583.jsonl (299 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Pumpkin Field (pumpkin_field) | 149.6 | 19 | 19 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Thiadoth Vetreir Stag (harvest_moon_stag) | true | 15.1 | 19 | 1 |

## Seed 1019838583 (play page), mid skill: won

2:33 of play, 0 deaths, 34 damage taken, 112 kills, quests done: guard_the_field. Trace: traces/mid-s1019838583.jsonl (306 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Pumpkin Field (pumpkin_field) | 153.2 | 34 | 34 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Thiadoth Vetreir Stag (harvest_moon_stag) | true | 19.6 | 34 | 1 |

States saved: states/start.json, states/boss-harvest_moon_stag.json.

## Seed 1019838583 (play page), high skill: won

2:37 of play, 0 deaths, 19 damage taken, 112 kills, quests done: guard_the_field. Trace: traces/high-s1019838583.jsonl (312 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Pumpkin Field (pumpkin_field) | 156.3 | 19 | 19 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Thiadoth Vetreir Stag (harvest_moon_stag) | true | 20.8 | 19 | 1 |

## Seed 1, low skill: won

3:55 of play, 0 deaths, 59 damage taken, 126 kills, quests done: guard_the_field. Trace: traces/low-s1.jsonl (470 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Pumpkin Field (pumpkin_field) | 235.2 | 59 | 42 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Thiadoth Vetreir Stag (harvest_moon_stag) | true | 31.5 | 42.1 | 1 |

## Seed 1, mid skill: softlock

4:45 of play, 0 deaths, 0 damage taken, 122 kills, quests done: none. Trace: traces/mid-s1.jsonl (569 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Pumpkin Field (pumpkin_field) | 284.5 | 0 | 0 | 0 |

Bosses never met: Thiadoth Vetreir Stag.

**Stuck** in region pumpkin_field (waves beat) at x 38.5, y 22.3 (pumpkin_field at 38.5,22.3) on "guard_the_field stage 4: Defeat the Thiadoth Vetreir Stag at the Moon Stone Circle: defeat harvest_moon_stag": no progress for 90s

Last decision-log lines:

```
[0.0s pumpkin_field] quest guard_the_field started: Talk to Old Tobin in Pumpkin Field.
[0.0s pumpkin_field] task talk: talk to old_tobin
[0.5s pumpkin_field] quest guard_the_field advanced: Survive 5 waves in Pumpkin Field (0 of 5).
[0.6s pumpkin_field] task hold: survive the waves
[83.2s pumpkin_field] quest guard_the_field advanced: Survive 1 wave in Pumpkin Field.
[102.6s pumpkin_field] quest guard_the_field advanced: Defeat the Thiadoth Vetreir Stag in Pumpkin Field.
[102.6s pumpkin_field] task boss: defeat harvest_moon_stag
[219.6s pumpkin_field] no headway on boss defeat harvest_moon_stag; trying another way
[244.7s pumpkin_field] no headway on boss defeat harvest_moon_stag; trying another way
[269.7s pumpkin_field] no headway on boss defeat harvest_moon_stag; trying another way
```

## Seed 1, high skill: won

3:10 of play, 0 deaths, 73 damage taken, 122 kills, quests done: guard_the_field. Trace: traces/high-s1.jsonl (378 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Pumpkin Field (pumpkin_field) | 189.3 | 73 | 73 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Thiadoth Vetreir Stag (harvest_moon_stag) | true | 31.6 | 73 | 1 |

## Seed 2, low skill: lost

3:58 of play, 2 deaths, 217 damage taken, 106 kills, quests done: none. Trace: traces/low-s2.jsonl (475 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Pumpkin Field (pumpkin_field) | 237.8 | 217 | 217 | 2 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Thiadoth Vetreir Stag (harvest_moon_stag) | false | 35.3 | 100 | 3 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 3:19 | region pumpkin_field (waves beat) at x 22.1, y 31.4 | projectile:shockwave (shockwave) | Defeat the Thiadoth Vetreir Stag in Pumpkin Field. | The Lantern Pumpkins went dark and the night closed in before dawn. Stay near the pumpkins and dodge the Stag's charges… |
| 3:56 | region pumpkin_field (waves beat) at x 44.0, y 39.5 | projectile:sickle_whirl (sickle_whirl) | Defeat the Thiadoth Vetreir Stag in Pumpkin Field. | The Lantern Pumpkins went dark and the night closed in before dawn. Stay near the pumpkins and dodge the Stag's charges… |

**Stuck** in region pumpkin_field (waves beat) at x 37.1, y 54.6 (pumpkin_field at 37.1,54.6) on "guard_the_field stage 4: Defeat the Thiadoth Vetreir Stag at the Moon Stone Circle: defeat harvest_moon_stag": gave up on boss harvest_moon_stag after 2 failed attempts

Last decision-log lines:

```
[0.0s pumpkin_field] quest guard_the_field started: Talk to Old Tobin in Pumpkin Field.
[0.0s pumpkin_field] task talk: talk to old_tobin
[0.5s pumpkin_field] quest guard_the_field advanced: Survive 5 waves in Pumpkin Field (0 of 5).
[0.6s pumpkin_field] task hold: survive the waves
[71.5s pumpkin_field] quest guard_the_field advanced: Survive 1 wave in Pumpkin Field.
[143.2s pumpkin_field] quest guard_the_field advanced: Defeat the Thiadoth Vetreir Stag in Pumpkin Field.
[143.3s pumpkin_field] task boss: defeat harvest_moon_stag
[167.1s pumpkin_field] boss harvest_moon_stag fight starts (attempt 1)
[199.2s pumpkin_field] player died
[200.9s pumpkin_field] boss harvest_moon_stag fight starts (attempt 2)
[236.2s pumpkin_field] player died
[238.0s pumpkin_field] boss harvest_moon_stag fight starts (attempt 3)
```

## Seed 2, mid skill: won

2:44 of play, 0 deaths, 74 damage taken, 94 kills, quests done: guard_the_field. Trace: traces/mid-s2.jsonl (328 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Pumpkin Field (pumpkin_field) | 164.1 | 74 | 74 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Thiadoth Vetreir Stag (harvest_moon_stag) | true | 21.4 | 68 | 1 |

## Seed 2, high skill: won

3:05 of play, 0 deaths, 75 damage taken, 99 kills, quests done: guard_the_field. Trace: traces/high-s2.jsonl (370 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Pumpkin Field (pumpkin_field) | 185 | 75 | 75 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Thiadoth Vetreir Stag (harvest_moon_stag) | true | 31.6 | 75 | 1 |

