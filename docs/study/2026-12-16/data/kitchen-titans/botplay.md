# Bot play: Ladle and Lid

side-view regional (side_arena). Game 8wt9e8n4v6ucvmqg, job s8vwieptvsxbbdtx, play-page seed 183261282, balance {"dough_golem.hp":2.5,"dough_golem.damage":0.51}. 9 full playthroughs (low, mid, high skill on seeds 183261282, 1, 2; * is the play page's seed). Wall cap 300s each.

## Runs

| seed | skill | outcome | sim time | deaths | damage | kills | quests | bosses won | wall ms | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| 183261282* | low | won | 2:08 (cap 10:30) | 0 | 158 | 19 | 1/1 | 2/2 | 1096 |  |
| 183261282* | mid | won | 3:06 (cap 10:30) | 1 | 154 | 35 | 1/1 | 2/2 | 886 |  |
| 183261282* | high | softlock | 1:45 (cap 10:30) | 0 | 39 | 18 | 0/1 | 1/2 | 454 | region the_pantry_pit at x 130.6, y 22.0: cannot reach the_pantry_pit 59.5,21.0: no jump route from the ledge at x 127-172, y 22 to 59.5,21.0 within the jump e… |
| 1 | low | won | 2:44 (cap 10:30) | 1 | 146 | 39 | 1/1 | 2/2 | 656 |  |
| 1 | mid | won | 1:48 (cap 10:30) | 0 | 90 | 22 | 1/1 | 2/2 | 344 |  |
| 1 | high | won | 1:46 (cap 10:30) | 0 | 88 | 22 | 1/1 | 2/2 | 312 |  |
| 2 | low | lost | 3:30 (cap 10:30) | 3 | 321 | 28 | 0/1 | 1/2 | 636 | region the_grand_oven (gauntlet beat) at x 55.2, y 23.0: gave up on boss grand_souffle after 2 failed attempts |
| 2 | mid | won | 3:16 (cap 10:30) | 1 | 245 | 14 | 1/1 | 2/2 | 610 |  |
| 2 | high | softlock | 1:34 (cap 10:30) | 0 | 27 | 13 | 0/1 | 1/2 | 344 | region the_pantry_pit at x 129.6, y 23.0: cannot reach the_pantry_pit 58.5,22.0: no jump route from the ledge at x 126-171, y 23 to 58.5,22.0 within the jump e… |

**Headline:** on the play page's seed 2 of 3 skills won (low won in 2:08, 0 deaths; mid won in 3:06, 1 deaths; high softlock in 1:45, 0 deaths). Over all seeds 6 of 9 runs won; not won: high/s183261282 softlock, low/s2 lost, high/s2 softlock. Deaths over all runs: 6. Other seeds build other worlds from the same spec: a failure only there is a risk of the generator, not something a player of this game meets.

Deaths by place over all runs: region the_pantry_pit (boss beat) 3, region the_grand_oven (gauntlet beat) 3.

## Seed 183261282 (play page), low skill: won

2:08 of play, 0 deaths, 158 damage taken, 19 kills, quests done: hold_the_line. Trace: traces/low-s183261282.jsonl (207 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| The Pantry Pit (the_pantry_pit) | 90.3 | 83 | 92 | 0 |
| The Grand Oven (the_grand_oven) | 37.2 | 75 | 83 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Dough Golem (dough_golem) | true | 50 | 75.6 | 1 |
| Grand Souffle (grand_souffle) | true | 23 | 83.3 | 1 |

## Seed 183261282 (play page), mid skill: won

3:06 of play, 1 deaths, 154 damage taken, 35 kills, quests done: hold_the_line. Trace: traces/mid-s183261282.jsonl (274 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| The Pantry Pit (the_pantry_pit) | 140.5 | 120 | 133 | 1 |
| The Grand Oven (the_grand_oven) | 45 | 34 | 38 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Dough Golem (dough_golem) | true | 13.4 | 18.9 | 2 |
| Grand Souffle (grand_souffle) | true | 30.9 | 37.8 | 1 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 1:07 | region the_pantry_pit (boss beat) at x 136.4, y 21.3 | boss:dough_golem | Defeat the Grand Souffle in the Grand Oven. Take the exit at the right end of the Pantry Pit. | Dough Golem knocked you down in the Pantry Pit. Watch for its warning before each attack, dodge it, then hit Dough Gole… |

States saved: states/start.json, states/boss-dough_golem.json, states/area-the_grand_oven.json, states/boss-grand_souffle.json.

## Seed 183261282 (play page), high skill: softlock

1:45 of play, 0 deaths, 39 damage taken, 18 kills, quests done: none. Trace: traces/high-s183261282.jsonl (172 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| The Pantry Pit (the_pantry_pit) | 105.1 | 39 | 43 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Dough Golem (dough_golem) | true | 40.7 | 26.7 | 1 |

Bosses never met: Grand Souffle.

**Stuck** in region the_pantry_pit at x 130.6, y 22.0 (the_pantry_pit at 130.6,22) on "hold_the_line stage 2: Defeat Grand Souffle: defeat grand_souffle: needs ability dash: open the chest with whisk_boots": cannot reach the_pantry_pit 59.5,21.0: no jump route from the ledge at x 127-172, y 22 to 59.5,21.0 within the jump envelope (max climb 3.6, max gap 5.7)

Last decision-log lines:

```
[0.0s the_pantry_pit] quest hold_the_line started: Talk to Chef Gristle in the Pantry Pit.
[0.0s the_pantry_pit] task talk: talk to chef_gristle
[5.5s the_pantry_pit] quest hold_the_line advanced: Defeat the Grand Souffle in the Grand Oven. Take the exit at the right end of the Pantry Pit.
[5.5s the_pantry_pit] task boss: defeat grand_souffle
[5.5s the_pantry_pit] task boss: defeat dough_golem
[40.5s the_pantry_pit] boss dough_golem fight starts (attempt 1)
[81.1s the_pantry_pit] boss dough_golem defeated
[81.1s the_pantry_pit] task boss: defeat grand_souffle
[81.2s the_pantry_pit] task use: defeat grand_souffle: needs ability dash: open the chest with whisk_boots
```

## Seed 1, low skill: won

2:44 of play, 1 deaths, 146 damage taken, 39 kills, quests done: hold_the_line. Trace: traces/low-s1.jsonl (264 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| The Pantry Pit (the_pantry_pit) | 116.3 | 129 | 143 | 1 |
| The Grand Oven (the_grand_oven) | 47.5 | 17 | 19 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Dough Golem (dough_golem) | true | 14.4 | 15.6 | 2 |
| Grand Souffle (grand_souffle) | true | 40.9 | 18.9 | 1 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 1:09 | region the_pantry_pit (boss beat) at x 148.5, y 20.8 | boss:dough_golem | Defeat the Grand Souffle in the Grand Oven. Take the exit at the right end of the Pantry Pit. | Dough Golem knocked you down in the Pantry Pit. Watch for its warning before each attack, dodge it, then hit Dough Gole… |

## Seed 1, mid skill: won

1:48 of play, 0 deaths, 90 damage taken, 22 kills, quests done: hold_the_line. Trace: traces/mid-s1.jsonl (178 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| The Pantry Pit (the_pantry_pit) | 82.1 | 49 | 54 | 0 |
| The Grand Oven (the_grand_oven) | 25.2 | 41 | 46 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Dough Golem (dough_golem) | true | 40.8 | 37.8 | 1 |
| Grand Souffle (grand_souffle) | true | 18.6 | 45.6 | 1 |

## Seed 1, high skill: won

1:46 of play, 0 deaths, 88 damage taken, 22 kills, quests done: hold_the_line. Trace: traces/high-s1.jsonl (175 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| The Pantry Pit (the_pantry_pit) | 75.9 | 54 | 60 | 0 |
| The Grand Oven (the_grand_oven) | 29.7 | 34 | 38 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Dough Golem (dough_golem) | true | 34.8 | 48.9 | 1 |
| Grand Souffle (grand_souffle) | true | 23.1 | 37.8 | 1 |

## Seed 2, low skill: lost

3:30 of play, 3 deaths, 321 damage taken, 28 kills, quests done: none. Trace: traces/low-s2.jsonl (324 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| The Pantry Pit (the_pantry_pit) | 144.1 | 117 | 130 | 1 |
| The Grand Oven (the_grand_oven) | 65.9 | 204 | 227 | 2 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Dough Golem (dough_golem) | true | 18.7 | 26.7 | 2 |
| Grand Souffle (grand_souffle) | false | 26.9 | 100 | 3 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 1:07 | region the_pantry_pit (boss beat) at x 132.4, y 22.3 | boss:dough_golem | Defeat the Grand Souffle in the Grand Oven. Take the exit at the right end of the Pantry Pit. | Dough Golem knocked you down in the Pantry Pit. Watch for its warning before each attack, dodge it, then hit Dough Gole… |
| 2:59 | region the_grand_oven (gauntlet beat) at x 73.8, y 22.3 | projectile:grand_souffle (grand_souffle) | Defeat the Grand Souffle in the Grand Oven. | The Souffle flattened you. Its shadow shows where it will land, so jump away before it drops, and block its sugar volle… |
| 3:28 | region the_grand_oven (gauntlet beat) at x 74.3, y 22.3 | projectile:grand_souffle (grand_souffle) | Defeat the Grand Souffle in the Grand Oven. | The Souffle flattened you. Its shadow shows where it will land, so jump away before it drops, and block its sugar volle… |

**Stuck** in region the_grand_oven (gauntlet beat) at x 55.2, y 23.0 (the_grand_oven at 55.2,23) on "hold_the_line stage 2: Defeat Grand Souffle: defeat grand_souffle": gave up on boss grand_souffle after 2 failed attempts

Last decision-log lines:

```
[0.0s the_pantry_pit] quest hold_the_line started: Talk to Chef Gristle in the Pantry Pit.
[0.0s the_pantry_pit] task talk: talk to chef_gristle
[1.8s the_pantry_pit] quest hold_the_line advanced: Defeat the Grand Souffle in the Grand Oven. Take the exit at the right end of the Pantry Pit.
[1.8s the_pantry_pit] task boss: defeat grand_souffle
[1.8s the_pantry_pit] task boss: defeat dough_golem
[34.9s the_pantry_pit] boss dough_golem fight starts (attempt 1)
[66.8s the_pantry_pit] player died
[88.2s the_pantry_pit] boss dough_golem fight starts (attempt 2)
[106.9s the_pantry_pit] boss dough_golem defeated
[107.1s the_pantry_pit] task boss: defeat grand_souffle
[107.1s the_pantry_pit] task use: defeat grand_souffle: needs ability dash: open the chest with whisk_boots
[126.7s the_pantry_pit] task boss: defeat grand_souffle
[144.1s the_grand_oven] area the_pantry_pit -> the_grand_oven
[154.5s the_grand_oven] boss grand_souffle fight starts (attempt 1)
[178.8s the_grand_oven] player died
[180.9s the_grand_oven] boss grand_souffle fight starts (attempt 2)
[203.8s the_grand_oven] no headway on boss defeat grand_souffle; trying another way
[207.8s the_grand_oven] player died
[210.0s the_grand_oven] boss grand_souffle fight starts (attempt 3)
```

## Seed 2, mid skill: won

3:16 of play, 1 deaths, 245 damage taken, 14 kills, quests done: hold_the_line. Trace: traces/mid-s2.jsonl (336 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| The Pantry Pit (the_pantry_pit) | 74.7 | 85 | 94 | 0 |
| The Grand Oven (the_grand_oven) | 121 | 160 | 178 | 1 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Dough Golem (dough_golem) | true | 39.4 | 83.3 | 1 |
| Grand Souffle (grand_souffle) | true | 70.8 | 64.4 | 2 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:03 | region the_grand_oven (gauntlet beat) at x 84.2, y 22.0 | boss:grand_souffle | Defeat the Grand Souffle in the Grand Oven. | The Souffle flattened you. Its shadow shows where it will land, so jump away before it drops, and block its sugar volle… |

## Seed 2, high skill: softlock

1:34 of play, 0 deaths, 27 damage taken, 13 kills, quests done: none. Trace: traces/high-s2.jsonl (161 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| The Pantry Pit (the_pantry_pit) | 93.6 | 27 | 30 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Dough Golem (dough_golem) | true | 38.2 | 18.9 | 1 |

Bosses never met: Grand Souffle.

**Stuck** in region the_pantry_pit at x 129.6, y 23.0 (the_pantry_pit at 129.6,23) on "hold_the_line stage 2: Defeat Grand Souffle: defeat grand_souffle: needs ability dash: open the chest with whisk_boots": cannot reach the_pantry_pit 58.5,22.0: no jump route from the ledge at x 126-171, y 23 to 58.5,22.0 within the jump envelope (max climb 3.6, max gap 5.7)

Last decision-log lines:

```
[0.0s the_pantry_pit] quest hold_the_line started: Talk to Chef Gristle in the Pantry Pit.
[0.0s the_pantry_pit] task talk: talk to chef_gristle
[1.8s the_pantry_pit] quest hold_the_line advanced: Defeat the Grand Souffle in the Grand Oven. Take the exit at the right end of the Pantry Pit.
[1.8s the_pantry_pit] task boss: defeat grand_souffle
[1.8s the_pantry_pit] task boss: defeat dough_golem
[30.6s the_pantry_pit] boss dough_golem fight starts (attempt 1)
[68.8s the_pantry_pit] boss dough_golem defeated
[68.9s the_pantry_pit] task boss: defeat grand_souffle
[68.9s the_pantry_pit] task use: defeat grand_souffle: needs ability dash: open the chest with whisk_boots
```

