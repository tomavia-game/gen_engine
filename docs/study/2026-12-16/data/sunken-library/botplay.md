# Bot play: Saltbound

top-view regional (top_town, top_dungeon). Game qvjzuvrpgpvj3tvi, job h6wphp3yy2ges5bh, play-page seed 371268831, balance {"blot_crawler.damage":1.25,"quill_spitter.damage":1.25,"the_great_blot.damage":0.77}. 9 full playthroughs (low, mid, high skill on seeds 371268831, 1, 2; * is the play page's seed). Wall cap 300s each.

## Runs

| seed | skill | outcome | sim time | deaths | damage | kills | quests | bosses won | wall ms | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| 371268831* | low | softlock | 11:33 (cap 22:30) | 16 | 1863 | 23 | 0/3 | 0/1 | 3546 | region blot_cellar (boss beat) at x 23.4, y 46.1: no progress for 90s; blocked by flag blot_cellar_seal_2, key black_key |
| 371268831* | mid | won | 6:26 (cap 22:30) | 6 | 709 | 24 | 1/3 | 1/1 | 2136 |  |
| 371268831* | high | won | 6:05 (cap 22:30) | 5 | 677 | 24 | 1/3 | 1/1 | 1732 |  |
| 1 | low | lost | 9:17 (cap 22:30) | 17 | 1841 | 25 | 0/3 | 0/1 | 2043 | region blot_cellar at x 87.6, y 6.6: gave up on boss the_great_blot after 2 failed attempts |
| 1 | mid | won | 6:50 (cap 22:30) | 7 | 780 | 26 | 1/3 | 1/1 | 1874 |  |
| 1 | high | won | 7:14 (cap 22:30) | 6 | 704 | 25 | 1/3 | 1/1 | 2030 |  |
| 2 | low | timeout | 22:30 (cap 22:30) | 0 | 24 | 3 | 0/3 | 0/1 | 1041 | region salt_reading_rooms (puzzle beat) at x 79.1, y 47.2: time limit reached; blocked by flag salt_reading_rooms_seal_4, key brass_key |
| 2 | mid | timeout | 22:30 (cap 22:30) | 0 | 24 | 3 | 0/3 | 0/1 | 946 | region salt_reading_rooms (puzzle beat) at x 75.7, y 46.5: time limit reached; blocked by flag salt_reading_rooms_seal_4, key brass_key |
| 2 | high | timeout | 22:30 (cap 22:30) | 0 | 24 | 3 | 0/3 | 0/1 | 1011 | region salt_reading_rooms (puzzle beat) at x 79.6, y 47.7: time limit reached; blocked by flag salt_reading_rooms_seal_4, key brass_key |

**Headline:** on the play page's seed 2 of 3 skills won (low softlock in 11:33, 16 deaths; mid won in 6:26, 6 deaths; high won in 6:05, 5 deaths). Over all seeds 4 of 9 runs won; not won: low/s371268831 softlock, low/s1 lost, low/s2 timeout, mid/s2 timeout, high/s2 timeout. Deaths over all runs: 57. Other seeds build other worlds from the same spec: a failure only there is a risk of the generator, not something a player of this game meets.

Deaths by place over all runs: region blot_cellar (combat_room beat) 37, region blot_cellar (miniboss beat) 13, region blot_cellar (boss beat) 5, region sunken_shelves (combat_room beat) 2.

## Seed 371268831 (play page), low skill: softlock

11:33 of play, 16 deaths, 1863 damage taken, 23 kills, quests done: none. Trace: traces/low-s371268831.jsonl (1383 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Gull Landing (gull_landing) | 6.7 | 0 | 0 | 0 |
| Salt Reading Rooms (salt_reading_rooms) | 78.6 | 24 | 24 | 0 |
| Sunken Shelves (sunken_shelves) | 94.7 | 104 | 104 | 1 |
| Blot Cellar (blot_cellar) | 513.1 | 1735 | 1735 | 15 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| The Great Blot (the_great_blot) | false | 103.5 | 100 | 2 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:28 | region sunken_shelves (combat_room beat) at x 60.0, y 30.5 | enemy:quill_spitter | Clear the room: the doors open when every enemy is down. | A Quill Spitter knocked you down in the Sunken Shelves. Keep out of its reach and strike between its attacks. Fight one… |
| 3:08 | region blot_cellar (combat_room beat) at x 43.0, y 52.5 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:18 | region blot_cellar (combat_room beat) at x 43.0, y 48.6 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:27 | region blot_cellar (combat_room beat) at x 41.4, y 52.7 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:33 | region blot_cellar (combat_room beat) at x 43.2, y 52.7 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:40 | region blot_cellar (combat_room beat) at x 44.5, y 52.4 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:53 | region blot_cellar (combat_room beat) at x 39.4, y 46.3 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 4:06 | region blot_cellar (combat_room beat) at x 48.7, y 45.3 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 4:25 | region blot_cellar (combat_room beat) at x 45.8, y 46.9 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 4:35 | region blot_cellar (combat_room beat) at x 43.8, y 47.9 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 5:07 | region blot_cellar (miniboss beat) at x 49.7, y 32.3 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 5:50 | region blot_cellar (miniboss beat) at x 40.6, y 33.6 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 6:23 | region blot_cellar (miniboss beat) at x 41.9, y 35.4 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 6:55 | region blot_cellar (miniboss beat) at x 43.7, y 35.3 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 7:29 | region blot_cellar (miniboss beat) at x 44.6, y 36.4 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 9:51 | region blot_cellar (boss beat) at x 23.6, y 45.3 | zone:explosion (explosion) | Defeat the Great Blot in the Blot Cellar. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |

**Stuck** in region blot_cellar (boss beat) at x 23.4, y 46.1 (blot_cellar at 23.4,46.1) on "free_archivists stage 6: Defeat The Great Blot at Blot Pool: defeat the_great_blot": no progress for 90s; blocked by flag blot_cellar_seal_2, key black_key

Last decision-log lines:

```
[120.8s sunken_shelves] task go: reach landmark lunes_alcove
[132.0s sunken_shelves] quest free_archivists advanced: Talk to Lune in the Sunken Shelves.
[132.0s sunken_shelves] task talk: talk to lune
[148.1s sunken_shelves] player died
[148.6s sunken_shelves] quest free_archivists advanced: Talk to Corvin in the Blot Cellar. Take the southwest exit from the Sunken Shelves.
[148.6s sunken_shelves] task talk: talk to corvin
[148.6s sunken_shelves] task use: talk to corvin: needs flag sunken_shelves_seal_9
[168.9s sunken_shelves] task talk: talk to corvin
[180.2s blot_cellar] area sunken_shelves -> blot_cellar
[180.4s blot_cellar] task use: talk to corvin: needs flag blot_cellar_seal_2
[187.8s blot_cellar] player died
[198.1s blot_cellar] player died
[207.1s blot_cellar] player died
[213.1s blot_cellar] player died
[219.5s blot_cellar] player died
[232.5s blot_cellar] player died
[246.0s blot_cellar] player died
[264.7s blot_cellar] player died
[275.4s blot_cellar] player died
[282.4s blot_cellar] task use: talk to corvin: needs key black_key: open the chest with black_key
[286.9s blot_cellar] task talk: talk to corvin
[294.1s blot_cellar] quest free_archivists advanced: Defeat the Great Blot in the Blot Cellar.
[294.2s blot_cellar] task boss: defeat the_great_blot
[307.2s blot_cellar] player died
[333.9s blot_cellar] no headway on boss defeat the_great_blot; trying another way
[350.4s blot_cellar] player died
[375.4s blot_cellar] no headway on boss defeat the_great_blot; trying another way
[382.6s blot_cellar] player died
[407.6s blot_cellar] no headway on boss defeat the_great_blot; trying another way
[414.9s blot_cellar] player died
[448.7s blot_cellar] player died
[473.8s blot_cellar] no headway on boss defeat the_great_blot; trying another way
[487.4s blot_cellar] boss the_great_blot fight starts (attempt 1)
[539.5s blot_cellar] no headway on boss defeat the_great_blot; trying another way
[564.5s blot_cellar] no headway on boss defeat the_great_blot; trying another way
[590.9s blot_cellar] player died
[595.3s blot_cellar] boss the_great_blot fight starts (attempt 2)
[628.3s blot_cellar] no headway on boss defeat the_great_blot; trying another way
[653.3s blot_cellar] no headway on boss defeat the_great_blot; trying another way
[678.4s blot_cellar] no headway on boss defeat the_great_blot; trying another way
```

## Seed 371268831 (play page), mid skill: won

6:26 of play, 6 deaths, 709 damage taken, 24 kills, quests done: free_archivists. Trace: traces/mid-s371268831.jsonl (769 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Gull Landing (gull_landing) | 6.7 | 0 | 0 | 0 |
| Salt Reading Rooms (salt_reading_rooms) | 76.6 | 0 | 0 | 0 |
| Sunken Shelves (sunken_shelves) | 76 | 14 | 14 | 0 |
| Blot Cellar (blot_cellar) | 226.6 | 695 | 695 | 6 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| The Great Blot (the_great_blot) | true | 66.1 | 40 | 1 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:49 | region blot_cellar (combat_room beat) at x 48.1, y 47.9 | enemy:blot_crawler | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:07 | region blot_cellar (combat_room beat) at x 43.1, y 50.7 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:19 | region blot_cellar (combat_room beat) at x 48.1, y 47.3 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:32 | region blot_cellar (combat_room beat) at x 50.0, y 46.3 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 4:10 | region blot_cellar (miniboss beat) at x 45.0, y 37.4 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 4:42 | region blot_cellar (miniboss beat) at x 41.4, y 38.8 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |

States saved: states/start.json, states/area-salt_reading_rooms.json, states/area-sunken_shelves.json, states/area-blot_cellar.json, states/boss-the_great_blot.json.

## Seed 371268831 (play page), high skill: won

6:05 of play, 5 deaths, 677 damage taken, 24 kills, quests done: free_archivists. Trace: traces/high-s371268831.jsonl (726 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Gull Landing (gull_landing) | 6.7 | 0 | 0 | 0 |
| Salt Reading Rooms (salt_reading_rooms) | 76.4 | 0 | 0 | 0 |
| Sunken Shelves (sunken_shelves) | 80.9 | 17 | 17 | 0 |
| Blot Cellar (blot_cellar) | 200.6 | 660 | 660 | 5 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| The Great Blot (the_great_blot) | true | 72.9 | 33 | 1 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:57 | region blot_cellar (combat_room beat) at x 40.1, y 51.2 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:13 | region blot_cellar (combat_room beat) at x 41.9, y 47.3 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:28 | region blot_cellar (combat_room beat) at x 48.7, y 52.7 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:43 | region blot_cellar (combat_room beat) at x 44.0, y 50.4 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 4:18 | region blot_cellar (miniboss beat) at x 47.7, y 38.7 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |

## Seed 1, low skill: lost

9:17 of play, 17 deaths, 1841 damage taken, 25 kills, quests done: none. Trace: traces/low-s1.jsonl (1108 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Gull Landing (gull_landing) | 6.7 | 0 | 0 | 0 |
| Salt Reading Rooms (salt_reading_rooms) | 65.5 | 48 | 48 | 0 |
| Sunken Shelves (sunken_shelves) | 111.7 | 107 | 107 | 1 |
| Blot Cellar (blot_cellar) | 372.5 | 1686 | 1686 | 16 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| The Great Blot (the_great_blot) | false | 48.5 | 100 | 3 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 1:37 | region sunken_shelves (combat_room beat) at x 26.6, y 31.3 | enemy:drip_lurker | Clear the room: the doors open when every enemy is down. | A Drip Lurker knocked you down in the Sunken Shelves. Keep out of its reach and strike between its attacks. Fight one e… |
| 3:13 | region blot_cellar (combat_room beat) at x 56.4, y 60.3 | enemy:blot_crawler | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:20 | region blot_cellar (combat_room beat) at x 56.4, y 63.7 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:27 | region blot_cellar (combat_room beat) at x 56.4, y 64.2 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:39 | region blot_cellar (combat_room beat) at x 65.7, y 66.0 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:46 | region blot_cellar (combat_room beat) at x 63.8, y 66.3 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:57 | region blot_cellar (combat_room beat) at x 65.0, y 61.7 | enemy:quill_spitter | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 4:08 | region blot_cellar (combat_room beat) at x 65.7, y 66.0 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 4:21 | region blot_cellar (combat_room beat) at x 67.7, y 60.3 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 4:32 | region blot_cellar (combat_room beat) at x 67.7, y 65.7 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 4:42 | region blot_cellar (combat_room beat) at x 67.7, y 65.7 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 4:51 | region blot_cellar (combat_room beat) at x 66.7, y 64.2 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 5:07 | region blot_cellar (combat_room beat) at x 63.4, y 63.5 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 5:54 | region blot_cellar (miniboss beat) at x 65.5, y 21.6 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 6:26 | region blot_cellar (miniboss beat) at x 65.1, y 20.8 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 7:34 | region blot_cellar (boss beat) at x 101.9, y 8.8 | projectile:the_great_blot (the_great_blot) | Defeat the Great Blot in the Blot Cellar. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 8:50 | region blot_cellar (boss beat) at x 103.7, y 9.7 | zone:explosion (explosion) | Defeat the Great Blot in the Blot Cellar. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |

**Stuck** in region blot_cellar at x 87.6, y 6.6 (blot_cellar at 87.6,6.6) on "free_archivists stage 6: Defeat The Great Blot at Blot Pool: defeat the_great_blot": gave up on boss the_great_blot after 2 failed attempts

Last decision-log lines:

```
[29.5s salt_reading_rooms] task talk: talk to fenn
[43.6s salt_reading_rooms] quest free_archivists advanced: Reach Lune's Alcove in the southeast of the Sunken Shelves. Take the north exit from the Salt Reading Rooms.
[43.7s salt_reading_rooms] task go: reach landmark lunes_alcove
[72.3s sunken_shelves] area salt_reading_rooms -> sunken_shelves
[72.5s sunken_shelves] task use: reach landmark lunes_alcove: needs key copper_key: open the chest with copper_key
[97.3s sunken_shelves] player died
[116.3s sunken_shelves] task go: reach landmark lunes_alcove
[124.8s sunken_shelves] quest free_archivists advanced: Talk to Lune in the Sunken Shelves.
[124.8s sunken_shelves] task talk: talk to lune
[140.0s sunken_shelves] quest free_archivists advanced: Talk to Corvin in the Blot Cellar. Take the northwest exit from the Sunken Shelves.
[140.0s sunken_shelves] task talk: talk to corvin
[140.0s sunken_shelves] task push: talk to corvin: needs flag sunken_shelves_seal_9
[170.7s sunken_shelves] task talk: talk to corvin
[184.0s blot_cellar] area sunken_shelves -> blot_cellar
[184.3s blot_cellar] task push: talk to corvin: needs flag blot_cellar_seal_2
[193.1s blot_cellar] player died
[199.8s blot_cellar] player died
[207.2s blot_cellar] player died
[219.4s blot_cellar] player died
[225.5s blot_cellar] player died
[236.7s blot_cellar] player died
[248.2s blot_cellar] player died
[261.2s blot_cellar] player died
[272.1s blot_cellar] player died
[281.7s blot_cellar] player died
[290.8s blot_cellar] player died
[307.4s blot_cellar] player died
[329.6s blot_cellar] task use: talk to corvin: needs key black_key: open the chest with black_key
[334.2s blot_cellar] task talk: talk to corvin
[341.1s blot_cellar] quest free_archivists advanced: Defeat the Great Blot in the Blot Cellar.
[341.1s blot_cellar] task boss: defeat the_great_blot
[354.3s blot_cellar] player died
[382.1s blot_cellar] no headway on boss defeat the_great_blot; trying another way
[386.4s blot_cellar] player died
[411.4s blot_cellar] no headway on boss defeat the_great_blot; trying another way
[424.7s blot_cellar] boss the_great_blot fight starts (attempt 1)
[454.3s blot_cellar] player died
[481.5s blot_cellar] boss the_great_blot fight starts (attempt 2)
[530.0s blot_cellar] player died
[556.6s blot_cellar] boss the_great_blot fight starts (attempt 3)
```

## Seed 1, mid skill: won

6:50 of play, 7 deaths, 780 damage taken, 26 kills, quests done: free_archivists. Trace: traces/mid-s1.jsonl (814 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Gull Landing (gull_landing) | 6.7 | 0 | 0 | 0 |
| Salt Reading Rooms (salt_reading_rooms) | 59.4 | 12 | 12 | 0 |
| Sunken Shelves (sunken_shelves) | 84.1 | 20 | 20 | 0 |
| Blot Cellar (blot_cellar) | 259.3 | 748 | 748 | 7 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| The Great Blot (the_great_blot) | true | 50.1 | 53 | 2 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:45 | region blot_cellar (combat_room beat) at x 65.7, y 66.0 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 2:52 | region blot_cellar (combat_room beat) at x 63.5, y 66.2 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:10 | region blot_cellar (combat_room beat) at x 66.9, y 65.7 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:25 | region blot_cellar (combat_room beat) at x 57.1, y 60.3 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:32 | region blot_cellar (combat_room beat) at x 58.2, y 65.1 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 4:21 | region blot_cellar (miniboss beat) at x 65.6, y 21.5 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 5:33 | region blot_cellar (boss beat) at x 96.7, y 10.7 | zone:explosion (explosion) | Defeat the Great Blot in the Blot Cellar. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |

## Seed 1, high skill: won

7:14 of play, 6 deaths, 704 damage taken, 25 kills, quests done: free_archivists. Trace: traces/high-s1.jsonl (863 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Gull Landing (gull_landing) | 6.7 | 0 | 0 | 0 |
| Salt Reading Rooms (salt_reading_rooms) | 58.5 | 12 | 12 | 0 |
| Sunken Shelves (sunken_shelves) | 80.1 | 10 | 10 | 0 |
| Blot Cellar (blot_cellar) | 288.7 | 682 | 682 | 6 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| The Great Blot (the_great_blot) | true | 46 | 13 | 2 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:38 | region blot_cellar (combat_room beat) at x 57.1, y 65.7 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:12 | region blot_cellar (combat_room beat) at x 66.9, y 60.3 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 3:37 | region blot_cellar (combat_room beat) at x 60.0, y 66.6 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 4:29 | region blot_cellar (miniboss beat) at x 62.4, y 20.2 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 5:01 | region blot_cellar (miniboss beat) at x 61.7, y 19.9 | enemy:spine_guard | Clear the room: the doors open when every enemy is down. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |
| 6:02 | region blot_cellar (boss beat) at x 95.1, y 5.1 | projectile:the_great_blot (the_great_blot) | Defeat the Great Blot in the Blot Cellar. | The Great Blot overwhelmed you in the Blot Cellar. Block its sweep with the Cover Board and stab its back when it stops… |

## Seed 2, low skill: timeout

22:30 of play, 0 deaths, 24 damage taken, 3 kills, quests done: none. Trace: traces/low-s2.jsonl (2698 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Gull Landing (gull_landing) | 6.7 | 0 | 0 | 0 |
| Salt Reading Rooms (salt_reading_rooms) | 1343.2 | 24 | 24 | 0 |

Bosses never met: The Great Blot.

**Stuck** in region salt_reading_rooms (puzzle beat) at x 79.1, y 47.2 (salt_reading_rooms at 79.1,47.2) on "free_archivists stage 1: Free Fenn in Fenn's Cell: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held": time limit reached; blocked by flag salt_reading_rooms_seal_4, key brass_key

Last decision-log lines:

```
[1227.0s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1230.1s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1233.3s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1236.4s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1239.6s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1242.7s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1245.9s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1249.0s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1252.2s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1255.3s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1258.5s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1261.6s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1264.8s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1267.9s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1271.1s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1274.2s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1277.4s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1280.5s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1283.7s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1286.8s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1290.0s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1293.1s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1296.3s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1299.4s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1302.6s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1305.7s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1308.9s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1312.0s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1315.2s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1318.3s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1321.5s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1324.6s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1327.8s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1330.9s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1334.1s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1337.2s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1340.4s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1343.5s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1346.7s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1349.8s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
```

## Seed 2, mid skill: timeout

22:30 of play, 0 deaths, 24 damage taken, 3 kills, quests done: none. Trace: traces/mid-s2.jsonl (2698 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Gull Landing (gull_landing) | 6.7 | 0 | 0 | 0 |
| Salt Reading Rooms (salt_reading_rooms) | 1343.6 | 24 | 24 | 0 |

Bosses never met: The Great Blot.

**Stuck** in region salt_reading_rooms (puzzle beat) at x 75.7, y 46.5 (salt_reading_rooms at 75.7,46.5) on "free_archivists stage 1: Free Fenn in Fenn's Cell: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held": time limit reached; blocked by flag salt_reading_rooms_seal_4, key brass_key

Last decision-log lines:

```
[1224.4s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1227.5s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1230.7s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1233.8s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1237.0s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1240.1s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1243.3s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1246.4s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1249.6s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1252.7s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1255.9s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1259.0s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1262.2s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1265.3s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1268.5s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1271.6s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1274.8s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1277.9s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1281.1s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1284.2s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1287.4s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1290.5s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1293.7s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1296.8s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1300.0s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1303.1s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1306.3s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1309.4s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1312.6s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1315.7s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1318.9s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1322.0s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1325.2s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1328.3s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1331.5s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1334.6s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1337.8s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1340.9s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1344.1s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1347.2s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
```

## Seed 2, high skill: timeout

22:30 of play, 0 deaths, 24 damage taken, 3 kills, quests done: none. Trace: traces/high-s2.jsonl (2698 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Gull Landing (gull_landing) | 6.7 | 0 | 0 | 0 |
| Salt Reading Rooms (salt_reading_rooms) | 1343.2 | 24 | 24 | 0 |

Bosses never met: The Great Blot.

**Stuck** in region salt_reading_rooms (puzzle beat) at x 79.6, y 47.7 (salt_reading_rooms at 79.6,47.7) on "free_archivists stage 1: Free Fenn in Fenn's Cell: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held": time limit reached; blocked by flag salt_reading_rooms_seal_4, key brass_key

Last decision-log lines:

```
[1226.9s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1230.0s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1233.2s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1236.3s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1239.5s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1242.6s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1245.8s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1248.9s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1252.1s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1255.2s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1258.4s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1261.5s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1264.7s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1267.8s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1271.0s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1274.1s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1277.3s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1280.4s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1283.6s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1286.7s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1289.9s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1293.0s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1296.2s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1299.3s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1302.5s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1305.6s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1308.8s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1311.9s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1315.1s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1318.2s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1321.4s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1324.5s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1327.7s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1330.8s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1334.0s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1337.1s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1340.3s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1343.4s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
[1346.6s salt_reading_rooms] task push: reach landmark fenns_cell: needs flag salt_reading_rooms_seal_4
[1349.7s salt_reading_rooms] task push: reach landmark fenns_cell: needs key brass_key: open the chest with brass_key: needs flag shelf_plate_held
```

