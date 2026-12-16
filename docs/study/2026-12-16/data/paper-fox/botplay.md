# Bot play: Fox Fold

top-view regional (top_chambers). Game 3pfqqjq8su849r2u, job uxny8i9ys24c2xh8, play-page seed 1392889390, balance {"crumple_pup.damage":1.25,"ink_blot.damage":1.25}. 9 full playthroughs (low, mid, high skill on seeds 1392889390, 1, 2; * is the play page's seed). Wall cap 300s each.

## Runs

| seed | skill | outcome | sim time | deaths | damage | kills | quests | bosses won | wall ms | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| 1392889390* | low | lost | 3:29 (cap 18:00) | 1 | 110 | 36 | 0/1 | 0/1 | 667 |  |
| 1392889390* | mid | won | 4:50 (cap 18:00) | 0 | 132 | 71 | 1/1 | 1/1 | 1009 |  |
| 1392889390* | high | won | 3:44 (cap 18:00) | 0 | 37 | 70 | 1/1 | 1/1 | 812 |  |
| 1 | low | lost | 2:50 (cap 18:00) | 1 | 101 | 31 | 0/1 | 0/1 | 258 |  |
| 1 | mid | won | 5:46 (cap 18:00) | 0 | 77 | 72 | 1/1 | 1/1 | 650 |  |
| 1 | high | won | 5:08 (cap 18:00) | 0 | 119 | 67 | 1/1 | 1/1 | 778 |  |
| 2 | low | lost | 2:15 (cap 18:00) | 1 | 100 | 25 | 0/1 | 0/1 | 146 |  |
| 2 | mid | softlock | 1:33 (cap 18:00) | 0 | 0 | 1 | 0/1 | 0/1 | 61 | region folded_foyer (combat_room beat) at x 32.7, y 53.3: no progress for 90s |
| 2 | high | softlock | 1:55 (cap 18:00) | 0 | 0 | 3 | 0/1 | 0/1 | 83 | region folded_foyer (combat_room beat) at x 77.4, y 52.3: no progress for 90s |

**Headline:** on the play page's seed 2 of 3 skills won (low lost in 3:29, 1 deaths; mid won in 4:50, 0 deaths; high won in 3:44, 0 deaths). Over all seeds 4 of 9 runs won; not won: low/s1392889390 lost, low/s1 lost, low/s2 lost, mid/s2 softlock, high/s2 softlock. Deaths over all runs: 3. Other seeds build other worlds from the same spec: a failure only there is a risk of the generator, not something a player of this game meets.

Deaths by place over all runs: region ink_study (combat_room beat) 3.

## Seed 1392889390 (play page), low skill: lost

3:29 of play, 1 deaths, 110 damage taken, 36 kills, quests done: none. Trace: traces/low-s1392889390.jsonl (414 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Folded Foyer (folded_foyer) | 55.2 | 0 | 0 | 0 |
| Ink Study (ink_study) | 154.1 | 110 | 110 | 1 |

Bosses never met: The Shredder.

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 3:28 | region ink_study (combat_room beat) at x 5.8, y 37.1 | enemy:inkwell | Clear the room: the doors open when every enemy is down. | An Inkwell knocked you down in Ink Study. Keep out of its reach and strike between its attacks. Fight one enemy at a ti… |

Last decision-log lines:

```
[0.0s folded_foyer] quest stop_the_shredder started: Talk to Old Pleat at Pleat's Perch in Folded Foyer.
[0.0s folded_foyer] task talk: talk to old_pleat
[0.1s folded_foyer] quest stop_the_shredder advanced: Defeat every enemy in Folded Foyer (11 left).
[0.1s folded_foyer] task hunt: clear folded_foyer
[53.3s folded_foyer] quest stop_the_shredder advanced: Reach Crease's Stall in the east of Ink Study. Take the north exit from Folded Foyer.
[53.3s folded_foyer] task go: reach landmark creases_stall
[55.3s ink_study] area folded_foyer -> ink_study
[96.8s ink_study] quest stop_the_shredder advanced: Reach the Big Inkwell in Ink Study.
[96.8s ink_study] task go: reach landmark big_inkwell
[131.3s ink_study] quest stop_the_shredder advanced: Reach the Shredder Pit in Shred Hall. Take the north exit from Ink Study.
[131.3s ink_study] task go: reach landmark shredder_pit
[174.4s ink_study] no headway on go reach landmark shredder_pit; trying another way
[199.5s ink_study] no headway on go reach landmark shredder_pit; trying another way
[207.8s ink_study] player died
```

## Seed 1392889390 (play page), mid skill: won

4:50 of play, 0 deaths, 132 damage taken, 71 kills, quests done: stop_the_shredder. Trace: traces/mid-s1392889390.jsonl (577 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Folded Foyer (folded_foyer) | 52.7 | 0 | 0 | 0 |
| Ink Study (ink_study) | 113.3 | 95 | 95 | 0 |
| Shred Hall (shred_hall) | 124 | 37 | 37 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| The Shredder (the_shredder) | true | 21.2 | 0 | 1 |

States saved: states/start.json, states/area-ink_study.json, states/area-shred_hall.json, states/boss-the_shredder.json.

## Seed 1392889390 (play page), high skill: won

3:44 of play, 0 deaths, 37 damage taken, 70 kills, quests done: stop_the_shredder. Trace: traces/high-s1392889390.jsonl (445 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Folded Foyer (folded_foyer) | 44.8 | 0 | 0 | 0 |
| Ink Study (ink_study) | 80.3 | 27 | 27 | 0 |
| Shred Hall (shred_hall) | 98.4 | 10 | 10 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| The Shredder (the_shredder) | true | 28.2 | 0 | 1 |

## Seed 1, low skill: lost

2:50 of play, 1 deaths, 101 damage taken, 31 kills, quests done: none. Trace: traces/low-s1.jsonl (336 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Folded Foyer (folded_foyer) | 65.5 | 0 | 0 | 0 |
| Ink Study (ink_study) | 104.4 | 101 | 101 | 1 |

Bosses never met: The Shredder.

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:49 | region ink_study (combat_room beat) at x 63.8, y 31.7 | zone:explosion (explosion) | Clear the room: the doors open when every enemy is down. | A Rubber Stamp caught you in a blast in Ink Study. Step out of the marked ground before it goes off. |

Last decision-log lines:

```
[0.0s folded_foyer] quest stop_the_shredder started: Talk to Old Pleat at Pleat's Perch in Folded Foyer.
[0.0s folded_foyer] task talk: talk to old_pleat
[0.1s folded_foyer] quest stop_the_shredder advanced: Defeat every enemy in Folded Foyer (10 left).
[0.1s folded_foyer] task hunt: clear folded_foyer
[64.3s folded_foyer] quest stop_the_shredder advanced: Reach Crease's Stall in the east of Ink Study. Take the north exit from Folded Foyer.
[64.3s folded_foyer] task go: reach landmark creases_stall
[65.6s ink_study] area folded_foyer -> ink_study
[163.7s ink_study] quest stop_the_shredder advanced: Reach the Big Inkwell in Ink Study.
[163.7s ink_study] task go: reach landmark big_inkwell
[168.6s ink_study] player died
```

## Seed 1, mid skill: won

5:46 of play, 0 deaths, 77 damage taken, 72 kills, quests done: stop_the_shredder. Trace: traces/mid-s1.jsonl (690 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Folded Foyer (folded_foyer) | 78.5 | 0 | 0 | 0 |
| Ink Study (ink_study) | 141.8 | 17 | 17 | 0 |
| Shred Hall (shred_hall) | 125.7 | 60 | 60 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| The Shredder (the_shredder) | true | 18.6 | 0 | 1 |

## Seed 1, high skill: won

5:08 of play, 0 deaths, 119 damage taken, 67 kills, quests done: stop_the_shredder. Trace: traces/high-s1.jsonl (612 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Folded Foyer (folded_foyer) | 79.2 | 0 | 0 | 0 |
| Ink Study (ink_study) | 95 | 52 | 51 | 0 |
| Shred Hall (shred_hall) | 133.3 | 67 | 66 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| The Shredder (the_shredder) | true | 22.3 | 0 | 1 |

## Seed 2, low skill: lost

2:15 of play, 1 deaths, 100 damage taken, 25 kills, quests done: none. Trace: traces/low-s2.jsonl (265 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Folded Foyer (folded_foyer) | 58.1 | 0 | 0 | 0 |
| Ink Study (ink_study) | 76.4 | 100 | 100 | 1 |

Bosses never met: The Shredder.

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:13 | region ink_study (combat_room beat) at x 59.4, y 32.5 | enemy:rubber_stamp | Clear the room: the doors open when every enemy is down. | The poison wore you down in Ink Study. Heal before you go on, and keep away from what hurt you. |

Last decision-log lines:

```
[0.0s folded_foyer] quest stop_the_shredder started: Talk to Old Pleat at Pleat's Perch in Folded Foyer.
[0.0s folded_foyer] task talk: talk to old_pleat
[0.1s folded_foyer] quest stop_the_shredder advanced: Defeat every enemy in Folded Foyer (9 left).
[0.1s folded_foyer] task hunt: clear folded_foyer
[56.2s folded_foyer] quest stop_the_shredder advanced: Reach Crease's Stall in the east of Ink Study. Take the north exit from Folded Foyer.
[56.2s folded_foyer] task go: reach landmark creases_stall
[58.2s ink_study] area folded_foyer -> ink_study
[104.3s ink_study] quest stop_the_shredder advanced: Reach the Big Inkwell in Ink Study.
[104.3s ink_study] task go: reach landmark big_inkwell
[133.1s ink_study] player died
```

## Seed 2, mid skill: softlock

1:33 of play, 0 deaths, 0 damage taken, 1 kills, quests done: none. Trace: traces/mid-s2.jsonl (186 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Folded Foyer (folded_foyer) | 93 | 0 | 0 | 0 |

Bosses never met: The Shredder.

**Stuck** in region folded_foyer (combat_room beat) at x 32.7, y 53.3 (folded_foyer at 32.7,53.3) on "stop_the_shredder stage 2: Clear the Folded Foyer rooms: clear folded_foyer": no progress for 90s

Last decision-log lines:

```
[0.0s folded_foyer] quest stop_the_shredder started: Talk to Old Pleat at Pleat's Perch in Folded Foyer.
[0.0s folded_foyer] task talk: talk to old_pleat
[0.1s folded_foyer] quest stop_the_shredder advanced: Defeat every enemy in Folded Foyer (9 left).
[0.1s folded_foyer] task hunt: clear folded_foyer
[28.1s folded_foyer] no headway on hunt clear folded_foyer; trying another way
[53.1s folded_foyer] no headway on hunt clear folded_foyer; trying another way
[78.1s folded_foyer] no headway on hunt clear folded_foyer; trying another way
```

## Seed 2, high skill: softlock

1:55 of play, 0 deaths, 0 damage taken, 3 kills, quests done: none. Trace: traces/high-s2.jsonl (229 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Folded Foyer (folded_foyer) | 114.6 | 0 | 0 | 0 |

Bosses never met: The Shredder.

**Stuck** in region folded_foyer (combat_room beat) at x 77.4, y 52.3 (folded_foyer at 77.4,52.3) on "stop_the_shredder stage 2: Clear the Folded Foyer rooms: clear folded_foyer": no progress for 90s

Last decision-log lines:

```
[0.0s folded_foyer] quest stop_the_shredder started: Talk to Old Pleat at Pleat's Perch in Folded Foyer.
[0.0s folded_foyer] task talk: talk to old_pleat
[0.1s folded_foyer] quest stop_the_shredder advanced: Defeat every enemy in Folded Foyer (9 left).
[0.1s folded_foyer] task hunt: clear folded_foyer
[49.7s folded_foyer] no headway on hunt clear folded_foyer; trying another way
[74.7s folded_foyer] no headway on hunt clear folded_foyer; trying another way
[99.7s folded_foyer] no headway on hunt clear folded_foyer; trying another way
```

