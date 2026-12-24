# Bot play: Red Maple Pass

top-view regional (top_town, top_overworld, top_dungeon). Game p3ujdcwhd7pjtvrf, job p7tefrkr9qq2kj5f, play-page seed 1356509552, balance {"spear_rusher.damage":0.5,"shield_bearer.damage":0.5,"pot_thrower.damage":0.5,"kuroda.damage":1.3}. 9 full playthroughs (low, mid, high skill on seeds 1356509552, 1, 2; * is the play page's seed). Wall cap 300s each.

## Runs

| seed | skill | outcome | sim time | deaths | damage | kills | quests | bosses won | wall ms | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| 1356509552* | low | lost | 1:46 (cap 22:30) | 3 | 353 | 9 | 0/2 | 0/1 | 3692 | region kuroda_castle at x 80.1, y 13.7: gave up on boss kuroda after 2 failed attempts |
| 1356509552* | mid | won | 2:19 (cap 22:30) | 1 | 264 | 13 | 1/2 | 1/1 | 3000 |  |
| 1356509552* | high | won | 1:40 (cap 22:30) | 0 | 33 | 13 | 1/2 | 1/1 | 1479 |  |
| 1 | low | lost | 3:22 (cap 22:30) | 5 | 566 | 9 | 0/2 | 0/1 | 1676 | region kuroda_castle at x 19.5, y 6.3: gave up on boss kuroda after 2 failed attempts |
| 1 | mid | won | 2:14 (cap 22:30) | 1 | 186 | 13 | 1/2 | 1/1 | 1261 |  |
| 1 | high | won | 3:07 (cap 22:30) | 3 | 323 | 14 | 1/2 | 1/1 | 1463 |  |
| 2 | low | lost | 3:12 (cap 22:30) | 4 | 525 | 11 | 0/2 | 0/1 | 1838 | region kuroda_castle (landmark beat) at x 62.4, y 44.9: gave up on boss kuroda after 2 failed attempts |
| 2 | mid | won | 2:27 (cap 22:30) | 1 | 282 | 15 | 1/2 | 1/1 | 1070 |  |
| 2 | high | won | 2:00 (cap 22:30) | 0 | 99 | 15 | 1/2 | 1/1 | 898 |  |

**Headline:** on the play page's seed 2 of 3 skills won (low lost in 1:46, 3 deaths; mid won in 2:19, 1 deaths; high won in 1:40, 0 deaths). Over all seeds 6 of 9 runs won; not won: low/s1356509552 lost, low/s1 lost, low/s2 lost. Deaths over all runs: 18. Other seeds build other worlds from the same spec: a failure only there is a risk of the generator, not something a player of this game meets.

Deaths by place over all runs: region kuroda_castle (miniboss beat) 6, region kuroda_castle (boss beat) 6, region kuroda_castle (combat_room beat) 6.

## Seed 1356509552 (play page), low skill: lost

1:46 of play, 3 deaths, 353 damage taken, 9 kills, quests done: none. Trace: traces/low-s1356509552.jsonl (209 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Kaede Village (kaede_village) | 6.8 | 0 | 0 | 0 |
| Maple Pass (maple_pass) | 21.9 | 42 | 47 | 0 |
| Kuroda Castle (kuroda_castle) | 76.9 | 311 | 346 | 3 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Kuroda (kuroda) | false | 7 | 100 | 3 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 1:00 | region kuroda_castle (miniboss beat) at x 43.3, y 9.2 | enemy:shield_bearer | Clear the room: the doors open when every enemy is down. | A Shield Bearer knocked you down in the Kuroda Castle. Keep out of its reach and strike between its attacks. Fight one … |
| 1:31 | region kuroda_castle (boss beat) at x 79.9, y 20.6 | boss:kuroda | Defeat Kuroda in the Kuroda Castle. | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he re… |
| 1:42 | region kuroda_castle (boss beat) at x 82.8, y 22.8 | boss:kuroda | Defeat Kuroda in the Kuroda Castle. | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he re… |

**Stuck** in region kuroda_castle at x 80.1, y 13.7 (kuroda_castle at 80.1,13.7) on "free_the_bridges stage 5: Defeat Kuroda in the Moon Courtyard: defeat kuroda": gave up on boss kuroda after 2 failed attempts

Last decision-log lines:

```
[0.0s kaede_village] quest free_the_bridges started: Talk to Elder Sato at Elder's House in Kaede Village.
[0.0s kaede_village] quest fumis_errand started: Bring Fumi's Letter to Jiro in Maple Pass. Take the north exit from Kaede Village.
[0.0s kaede_village] task talk: talk to elder_sato
[0.7s kaede_village] quest free_the_bridges advanced: Reach the First Bridge in the west of Maple Pass. Take the north exit from Kaede Village.
[0.7s kaede_village] task go: reach landmark first_bridge
[6.9s maple_pass] area kaede_village -> maple_pass
[14.3s maple_pass] quest free_the_bridges advanced: Collect 3 Bridge Seals in Maple Pass (0 of 3).
[14.3s maple_pass] task use: collect 3 bridge_seal: open the chest with bridge_seal
[17.5s maple_pass] task use: collect 3 bridge_seal: open the chest with bridge_seal
[22.8s maple_pass] task use: collect 3 bridge_seal: open the chest with bridge_seal
[25.8s maple_pass] quest free_the_bridges advanced: Reach the Moon Courtyard in the northeast of the Kuroda Castle. Take the north exit from Maple Pass.
[25.8s maple_pass] task go: reach landmark moon_courtyard
[28.8s kuroda_castle] area maple_pass -> kuroda_castle
[29.1s kuroda_castle] task use: reach landmark moon_courtyard: needs flag kuroda_castle_seal_4
[45.3s kuroda_castle] task go: reach landmark moon_courtyard
[59.9s kuroda_castle] player died
[80.1s kuroda_castle] quest free_the_bridges advanced: Defeat Kuroda in the Kuroda Castle.
[80.1s kuroda_castle] task boss: defeat kuroda
[81.4s kuroda_castle] boss kuroda fight starts (attempt 1)
[90.9s kuroda_castle] player died
[94.8s kuroda_castle] boss kuroda fight starts (attempt 2)
[101.8s kuroda_castle] player died
[105.7s kuroda_castle] boss kuroda fight starts (attempt 3)
```

## Seed 1356509552 (play page), mid skill: won

2:19 of play, 1 deaths, 264 damage taken, 13 kills, quests done: free_the_bridges. Trace: traces/mid-s1356509552.jsonl (275 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Kaede Village (kaede_village) | 6.8 | 0 | 0 | 0 |
| Maple Pass (maple_pass) | 21.5 | 21 | 23 | 0 |
| Kuroda Castle (kuroda_castle) | 110.5 | 243 | 270 | 1 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Kuroda (kuroda) | true | 51.5 | 86.7 | 1 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 1:03 | region kuroda_castle (miniboss beat) at x 51.7, y 6.5 | enemy:shield_bearer | Clear the room: the doors open when every enemy is down. | A Shield Bearer knocked you down in the Kuroda Castle. Keep out of its reach and strike between its attacks. Fight one … |

States saved: states/start.json, states/area-maple_pass.json, states/area-kuroda_castle.json, states/boss-kuroda.json.

## Seed 1356509552 (play page), high skill: won

1:40 of play, 0 deaths, 33 damage taken, 13 kills, quests done: free_the_bridges. Trace: traces/high-s1356509552.jsonl (198 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Kaede Village (kaede_village) | 6.8 | 0 | 0 | 0 |
| Maple Pass (maple_pass) | 18.4 | 0 | 0 | 0 |
| Kuroda Castle (kuroda_castle) | 75.1 | 33 | 37 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Kuroda (kuroda) | true | 38.3 | 36.7 | 1 |

## Seed 1, low skill: lost

3:22 of play, 5 deaths, 566 damage taken, 9 kills, quests done: none. Trace: traces/low-s1.jsonl (401 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Kaede Village (kaede_village) | 6.9 | 0 | 0 | 0 |
| Maple Pass (maple_pass) | 25.2 | 28 | 31 | 0 |
| Kuroda Castle (kuroda_castle) | 169.4 | 538 | 598 | 5 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Kuroda (kuroda) | false | 18 | 100 | 3 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 0:43 | region kuroda_castle (combat_room beat) at x 15.7, y 34.1 | enemy:spear_rusher | Clear the room: the doors open when every enemy is down. | A Shield Bearer knocked you down in the Kuroda Castle. Keep out of its reach and strike between its attacks. Fight one … |
| 0:58 | region kuroda_castle (combat_room beat) at x 15.7, y 32.4 | enemy:shield_bearer | Clear the room: the doors open when every enemy is down. | A Shield Bearer knocked you down in the Kuroda Castle. Keep out of its reach and strike between its attacks. Fight one … |
| 1:59 | region kuroda_castle (miniboss beat) at x 47.7, y 17.7 | enemy:shield_bearer | Clear the room: the doors open when every enemy is down. | A Shield Bearer knocked you down in the Kuroda Castle. Keep out of its reach and strike between its attacks. Fight one … |
| 2:27 | region kuroda_castle (boss beat) at x 10.9, y 6.5 | boss:kuroda | Defeat Kuroda in the Kuroda Castle. | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he re… |
| 3:04 | region kuroda_castle (boss beat) at x 12.0, y 10.2 | boss:kuroda | Defeat Kuroda in the Kuroda Castle. | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he re… |

**Stuck** in region kuroda_castle at x 19.5, y 6.3 (kuroda_castle at 19.5,6.3) on "free_the_bridges stage 5: Defeat Kuroda in the Moon Courtyard: defeat kuroda": gave up on boss kuroda after 2 failed attempts

Last decision-log lines:

```
[0.0s kaede_village] quest free_the_bridges started: Talk to Elder Sato at Elder's House in Kaede Village.
[0.0s kaede_village] quest fumis_errand started: Bring Fumi's Letter to Jiro in Maple Pass. Take the north exit from Kaede Village.
[0.0s kaede_village] task talk: talk to elder_sato
[0.7s kaede_village] quest free_the_bridges advanced: Reach the First Bridge in the west of Maple Pass. Take the north exit from Kaede Village.
[0.7s kaede_village] task go: reach landmark first_bridge
[7.0s maple_pass] area kaede_village -> maple_pass
[12.5s maple_pass] quest free_the_bridges advanced: Collect 3 Bridge Seals in Maple Pass (0 of 3).
[12.5s maple_pass] task use: collect 3 bridge_seal: open the chest with bridge_seal
[12.8s maple_pass] task use: collect 3 bridge_seal: open the chest with bridge_seal
[16.7s maple_pass] task use: collect 3 bridge_seal: open the chest with bridge_seal
[30.4s maple_pass] quest free_the_bridges advanced: Reach the Moon Courtyard in the northwest of the Kuroda Castle. Take the north exit from Maple Pass.
[30.4s maple_pass] task go: reach landmark moon_courtyard
[32.2s kuroda_castle] area maple_pass -> kuroda_castle
[32.5s kuroda_castle] task push: reach landmark moon_courtyard: needs flag kuroda_castle_seal_4
[42.5s kuroda_castle] player died
[58.2s kuroda_castle] player died
[110.8s kuroda_castle] task go: reach landmark moon_courtyard
[119.0s kuroda_castle] player died
[141.1s kuroda_castle] quest free_the_bridges advanced: Defeat Kuroda in the Kuroda Castle.
[141.1s kuroda_castle] task boss: defeat kuroda
[142.7s kuroda_castle] boss kuroda fight starts (attempt 1)
[147.3s kuroda_castle] player died
[165.5s kuroda_castle] boss kuroda fight starts (attempt 2)
[183.4s kuroda_castle] player died
[201.6s kuroda_castle] boss kuroda fight starts (attempt 3)
```

## Seed 1, mid skill: won

2:14 of play, 1 deaths, 186 damage taken, 13 kills, quests done: free_the_bridges. Trace: traces/mid-s1.jsonl (265 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Kaede Village (kaede_village) | 6.9 | 0 | 0 | 0 |
| Maple Pass (maple_pass) | 16.5 | 0 | 0 | 0 |
| Kuroda Castle (kuroda_castle) | 110.5 | 186 | 207 | 1 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Kuroda (kuroda) | true | 40.7 | 36.7 | 1 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 0:49 | region kuroda_castle (combat_room beat) at x 15.7, y 37.0 | enemy:shield_bearer | Clear the room: the doors open when every enemy is down. | A Shield Bearer knocked you down in the Kuroda Castle. Keep out of its reach and strike between its attacks. Fight one … |

## Seed 1, high skill: won

3:07 of play, 3 deaths, 323 damage taken, 14 kills, quests done: free_the_bridges. Trace: traces/high-s1.jsonl (371 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Kaede Village (kaede_village) | 6.9 | 0 | 0 | 0 |
| Maple Pass (maple_pass) | 16.6 | 0 | 0 | 0 |
| Kuroda Castle (kuroda_castle) | 163.1 | 323 | 359 | 3 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Kuroda (kuroda) | true | 41 | 0 | 1 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 1:05 | region kuroda_castle (combat_room beat) at x 15.5, y 36.9 | enemy:shield_bearer | Clear the room: the doors open when every enemy is down. | A Shield Bearer knocked you down in the Kuroda Castle. Keep out of its reach and strike between its attacks. Fight one … |
| 1:15 | region kuroda_castle (combat_room beat) at x 15.5, y 35.9 | enemy:shield_bearer | Clear the room: the doors open when every enemy is down. | A Shield Bearer knocked you down in the Kuroda Castle. Keep out of its reach and strike between its attacks. Fight one … |
| 2:07 | region kuroda_castle (miniboss beat) at x 39.5, y 20.1 | enemy:shield_bearer | Clear the room: the doors open when every enemy is down. | A Shield Bearer knocked you down in the Kuroda Castle. Keep out of its reach and strike between its attacks. Fight one … |

## Seed 2, low skill: lost

3:12 of play, 4 deaths, 525 damage taken, 11 kills, quests done: none. Trace: traces/low-s2.jsonl (381 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Kaede Village (kaede_village) | 7 | 0 | 0 | 0 |
| Maple Pass (maple_pass) | 44.3 | 56 | 62 | 0 |
| Kuroda Castle (kuroda_castle) | 140.5 | 469 | 521 | 4 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Kuroda (kuroda) | false | 27.9 | 100 | 3 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 1:13 | region kuroda_castle (combat_room beat) at x 83.5, y 22.2 | projectile:short_bow (short_bow) | Clear the room: the doors open when every enemy is down. | A Bandit Archer shot you down in the Kuroda Castle. Watch for its aim line, step aside before it fires, then close in a… |
| 1:41 | region kuroda_castle (miniboss beat) at x 44.7, y 35.4 | enemy:shield_bearer | Clear the room: the doors open when every enemy is down. | A Shield Bearer knocked you down in the Kuroda Castle. Keep out of its reach and strike between its attacks. Fight one … |
| 2:25 | region kuroda_castle (boss beat) at x 59.0, y 36.0 | projectile:bandit_archer (bandit_archer) | Defeat Kuroda in the Kuroda Castle. | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he re… |
| 3:02 | region kuroda_castle (boss beat) at x 64.9, y 34.8 | projectile:bandit_archer (bandit_archer) | Defeat Kuroda in the Kuroda Castle. | Kuroda beat you in the Moon Courtyard. Block his arrows just before they hit to send them back, then strike while he re… |

**Stuck** in region kuroda_castle (landmark beat) at x 62.4, y 44.9 (kuroda_castle at 62.4,44.9) on "free_the_bridges stage 5: Defeat Kuroda in the Moon Courtyard: defeat kuroda": gave up on boss kuroda after 2 failed attempts

Last decision-log lines:

```
[0.0s kaede_village] quest free_the_bridges started: Talk to Elder Sato at Elder's House in Kaede Village.
[0.0s kaede_village] quest fumis_errand started: Bring Fumi's Letter to Jiro in Maple Pass. Take the north exit from Kaede Village.
[0.0s kaede_village] task talk: talk to elder_sato
[0.8s kaede_village] quest free_the_bridges advanced: Reach the First Bridge in Maple Pass. Take the north exit from Kaede Village.
[0.9s kaede_village] task go: reach landmark first_bridge
[7.0s maple_pass] area kaede_village -> maple_pass
[13.1s maple_pass] quest free_the_bridges advanced: Collect 3 Bridge Seals in Maple Pass (0 of 3).
[13.1s maple_pass] task use: collect 3 bridge_seal: open the chest with bridge_seal
[20.3s maple_pass] task use: collect 3 bridge_seal: open the chest with bridge_seal
[27.7s maple_pass] task use: collect 3 bridge_seal: open the chest with bridge_seal
[31.0s maple_pass] task use: collect 3 bridge_seal: open the chest with bridge_seal
[49.6s maple_pass] quest free_the_bridges advanced: Reach the Moon Courtyard in the southeast of the Kuroda Castle. Take the north exit from Maple Pass.
[49.6s maple_pass] task go: reach landmark moon_courtyard
[51.4s kuroda_castle] area maple_pass -> kuroda_castle
[51.6s kuroda_castle] task use: reach landmark moon_courtyard: needs flag kuroda_castle_seal_4
[72.5s kuroda_castle] player died
[88.5s kuroda_castle] task go: reach landmark moon_courtyard
[101.2s kuroda_castle] player died
[110.5s kuroda_castle] quest free_the_bridges advanced: Defeat Kuroda in the Kuroda Castle.
[110.5s kuroda_castle] task boss: defeat kuroda
[111.1s kuroda_castle] boss kuroda fight starts (attempt 1)
[144.5s kuroda_castle] player died
[154.2s kuroda_castle] boss kuroda fight starts (attempt 2)
[182.2s kuroda_castle] player died
[191.9s kuroda_castle] boss kuroda fight starts (attempt 3)
```

## Seed 2, mid skill: won

2:27 of play, 1 deaths, 282 damage taken, 15 kills, quests done: free_the_bridges. Trace: traces/mid-s2.jsonl (292 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Kaede Village (kaede_village) | 7 | 0 | 0 | 0 |
| Maple Pass (maple_pass) | 43.3 | 28 | 31 | 0 |
| Kuroda Castle (kuroda_castle) | 96.8 | 254 | 282 | 1 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Kuroda (kuroda) | true | 43.7 | 36.7 | 1 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 1:29 | region kuroda_castle (miniboss beat) at x 44.9, y 36.5 | enemy:shield_bearer | Clear the room: the doors open when every enemy is down. | A Shield Bearer knocked you down in the Kuroda Castle. Keep out of its reach and strike between its attacks. Fight one … |

## Seed 2, high skill: won

2:00 of play, 0 deaths, 99 damage taken, 15 kills, quests done: free_the_bridges. Trace: traces/high-s2.jsonl (238 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Kaede Village (kaede_village) | 7 | 0 | 0 | 0 |
| Maple Pass (maple_pass) | 29.9 | 14 | 16 | 0 |
| Kuroda Castle (kuroda_castle) | 83.3 | 85 | 94 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Kuroda (kuroda) | true | 36.1 | 0 | 1 |

