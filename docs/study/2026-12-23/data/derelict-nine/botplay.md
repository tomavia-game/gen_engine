# Bot play: Hollow Orbit

side-view regional (side_hub, side_vertical, side_arena). Game -, job -, play-page seed 9153, balance {"crawler.damage":1.25,"drifter.damage":1.25,"shellback.damage":0.5,"lurker.damage":0.5,"husk.damage":0.5,"guard_turret.damage":0.5}. 9 full playthroughs (low, mid, high skill on seeds 9153, 1, 2; * is the play page's seed). Wall cap 300s each.

## Runs

| seed | skill | outcome | sim time | deaths | damage | kills | quests | bosses won | wall ms | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| 9153* | low | lost | 3:39 (cap 30:00) | 2 | 240 | 16 | 0/2 | 0/2 | 15180 | region hydroponics_deck (boss beat) at x 67.1, y 39.0: gave up on boss vine_warden after 2 failed attempts |
| 9153* | mid | won | 9:17 (cap 30:00) | 0 | 291 | 29 | 1/2 | 2/2 | 14735 |  |
| 9153* | high | won | 9:50 (cap 30:00) | 1 | 256 | 27 | 1/2 | 2/2 | 9855 |  |
| 1 | low | lost | 4:23 (cap 30:00) | 2 | 219 | 17 | 0/2 | 0/2 | 3070 | region hydroponics_deck (boss beat) at x 86.8, y 13.0: gave up on boss vine_warden after 2 failed attempts |
| 1 | mid | won | 13:09 (cap 30:00) | 3 | 534 | 26 | 1/2 | 2/2 | 6985 |  |
| 1 | high | won | 13:07 (cap 30:00) | 6 | 804 | 30 | 1/2 | 2/2 | 10000 |  |
| 2 | low | lost | 4:04 (cap 30:00) | 2 | 268 | 13 | 0/2 | 0/2 | 2715 | region hydroponics_deck (boss beat) at x 42.8, y 13.0: gave up on boss vine_warden after 2 failed attempts |
| 2 | mid | lost | 11:21 (cap 30:00) | 3 | 608 | 30 | 0/2 | 1/2 | 8603 | region reactor_core (boss beat) at x 150.2, y 19.0: gave up on boss hive_heart after 2 failed attempts |
| 2 | high | lost | 4:24 (cap 30:00) | 2 | 210 | 22 | 0/2 | 0/2 | 4952 | region hydroponics_deck (boss beat) at x 42.8, y 13.0: gave up on boss vine_warden after 2 failed attempts |

**Headline:** on the play page's seed 2 of 3 skills won (low lost in 3:39, 2 deaths; mid won in 9:17, 0 deaths; high won in 9:50, 1 deaths). Over all seeds 4 of 9 runs won; not won: low/s9153 lost, low/s1 lost, low/s2 lost, mid/s2 lost, high/s2 lost. Deaths over all runs: 21. Other seeds build other worlds from the same spec: a failure only there is a risk of the generator, not something a player of this game meets.

Deaths by place over all runs: region hydroponics_deck (boss beat) 10, region research_lab 5, region research_lab (ambush beat) 3, region reactor_core (boss beat) 3.

## Seed 9153 (play page), low skill: lost

3:39 of play, 2 deaths, 240 damage taken, 16 kills, quests done: none. Trace: traces/low-s9153.jsonl (308 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Docking Ring (docking_ring) | 36.1 | 0 | 0 | 0 |
| Hydroponics Deck (hydroponics_deck) | 183.1 | 240 | 240 | 2 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Vine Warden (vine_warden) | false | 42.6 | 100 | 3 |

Bosses never met: Hive Heart.

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:12 | region hydroponics_deck (boss beat) at x 67.4, y 35.6 | enemy:drifter | Defeat the Vine Warden on the Hydroponics Deck. | A Drifter knocked you down on the Hydroponics Deck. Keep out of its reach and strike between its attacks. Fight one ene… |
| 3:13 | region hydroponics_deck (boss beat) at x 67.4, y 38.3 | projectile:vine_warden (vine_warden) | Defeat the Vine Warden on the Hydroponics Deck. | Vine Warden knocked you down on the Hydroponics Deck. Watch for its warning before each attack, dodge it, then hit Vine… |

**Stuck** in region hydroponics_deck (boss beat) at x 67.1, y 39.0 (hydroponics_deck at 67.1,39) on "silence_of_kestrel stage 2: Defeat the Vine Warden in the Hydroponics Deck: defeat vine_warden": gave up on boss vine_warden after 2 failed attempts

Last decision-log lines:

```
[0.0s docking_ring] quest silence_of_kestrel started: Talk to Chief Ida Mosk in Docking Ring.
[0.0s docking_ring] quest crew_logs started: Collect 5 Crew Logs (0 of 5). 3 are in Docking Ring.
[0.0s docking_ring] task talk: talk to chief_ida_mosk
[7.0s docking_ring] quest silence_of_kestrel advanced: Defeat the Vine Warden on the Hydroponics Deck. Take the exit at the bottom right of Docking Ring.
[7.0s docking_ring] task boss: defeat vine_warden
[9.7s docking_ring] tested 16 jumps from x 15-16, y 26 to x 22-45, y 39 and none landed
[36.1s hydroponics_deck] area docking_ring -> hydroponics_deck
[96.2s hydroponics_deck] tested 16 jumps from x 56-109, y 26 to x 44-102, y 39 and none landed
[107.4s hydroponics_deck] boss vine_warden fight starts (attempt 1)
[132.2s hydroponics_deck] player died
[140.7s hydroponics_deck] tested 16 jumps from x 56-109, y 26 to x 44-102, y 39 and none landed
[150.4s hydroponics_deck] boss vine_warden fight starts (attempt 2)
[193.0s hydroponics_deck] player died
[193.1s hydroponics_deck] tested 14 jumps from x 13-100, y 13 to x 56-109, y 26 and none landed
[205.7s hydroponics_deck] tested 15 jumps from x 56-109, y 26 to x 44-102, y 39 and none landed
[219.2s hydroponics_deck] boss vine_warden fight starts (attempt 3)
```

## Seed 9153 (play page), mid skill: won

9:17 of play, 0 deaths, 291 damage taken, 29 kills, quests done: silence_of_kestrel. Trace: traces/mid-s9153.jsonl (683 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Docking Ring (docking_ring) | 60.9 | 0 | 0 | 0 |
| Hydroponics Deck (hydroponics_deck) | 154 | 111 | 111 | 0 |
| Cargo Shaft (cargo_shaft) | 60.2 | 10 | 10 | 0 |
| Research Lab (research_lab) | 108.5 | 85 | 85 | 0 |
| Reactor Core (reactor_core) | 173.9 | 85 | 85 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Vine Warden (vine_warden) | true | 42.3 | 77 | 1 |
| Hive Heart (hive_heart) | true | 127 | 65 | 1 |

States saved: states/start.json, states/area-hydroponics_deck.json, states/boss-vine_warden.json, states/area-docking_ring.json, states/area-cargo_shaft.json, states/area-research_lab.json, states/area-reactor_core.json, states/boss-hive_heart.json.

## Seed 9153 (play page), high skill: won

9:50 of play, 1 deaths, 256 damage taken, 27 kills, quests done: silence_of_kestrel. Trace: traces/high-s9153.jsonl (758 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Docking Ring (docking_ring) | 65.5 | 0 | 0 | 0 |
| Hydroponics Deck (hydroponics_deck) | 150.3 | 118 | 118 | 0 |
| Cargo Shaft (cargo_shaft) | 72.7 | 28 | 28 | 0 |
| Research Lab (research_lab) | 145.6 | 68 | 68 | 1 |
| Reactor Core (reactor_core) | 155.4 | 42 | 42 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Vine Warden (vine_warden) | true | 27.9 | 66 | 1 |
| Hive Heart (hive_heart) | true | 112.6 | 26 | 1 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 5:41 | region research_lab at x 52.6, y 38.3 | enemy:lurker | Open the chest in the Research Lab to get the Red Access Card. | A Lurker knocked you down in the Research Lab. Keep out of its reach and strike between its attacks. Fight one enemy at… |

## Seed 1, low skill: lost

4:23 of play, 2 deaths, 219 damage taken, 17 kills, quests done: none. Trace: traces/low-s1.jsonl (337 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Docking Ring (docking_ring) | 32.6 | 0 | 0 | 0 |
| Hydroponics Deck (hydroponics_deck) | 230.3 | 219 | 219 | 2 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Vine Warden (vine_warden) | false | 32.2 | 100 | 3 |

Bosses never met: Hive Heart.

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:11 | region hydroponics_deck (boss beat) at x 84.4, y 11.1 | projectile:plasma_cutter (plasma_cutter) | Defeat the Vine Warden on the Hydroponics Deck. | Vine Warden knocked you down on the Hydroponics Deck. Watch for its warning before each attack, dodge it, then hit Vine… |
| 3:31 | region hydroponics_deck (boss beat) at x 68.8, y 11.7 | enemy:drifter | Defeat the Vine Warden on the Hydroponics Deck. | Vine Warden knocked you down on the Hydroponics Deck. Watch for its warning before each attack, dodge it, then hit Vine… |

**Stuck** in region hydroponics_deck (boss beat) at x 86.8, y 13.0 (hydroponics_deck at 86.8,13) on "silence_of_kestrel stage 2: Defeat the Vine Warden in the Hydroponics Deck: defeat vine_warden": gave up on boss vine_warden after 2 failed attempts

Last decision-log lines:

```
[0.0s docking_ring] quest silence_of_kestrel started: Talk to Chief Ida Mosk in Docking Ring.
[0.0s docking_ring] quest crew_logs started: Collect 5 Crew Logs (0 of 5). 3 are in Docking Ring.
[0.0s docking_ring] task talk: talk to chief_ida_mosk
[6.4s docking_ring] quest silence_of_kestrel advanced: Defeat the Vine Warden on the Hydroponics Deck. Take the exit at the top right of Docking Ring.
[6.4s docking_ring] task boss: defeat vine_warden
[32.7s hydroponics_deck] area docking_ring -> hydroponics_deck
[77.1s hydroponics_deck] no headway on boss defeat vine_warden; trying another way
[111.9s hydroponics_deck] boss vine_warden fight starts (attempt 1)
[131.0s hydroponics_deck] player died
[178.8s hydroponics_deck] boss vine_warden fight starts (attempt 2)
[211.0s hydroponics_deck] player died
[263.0s hydroponics_deck] boss vine_warden fight starts (attempt 3)
```

## Seed 1, mid skill: won

13:09 of play, 3 deaths, 534 damage taken, 26 kills, quests done: silence_of_kestrel. Trace: traces/mid-s1.jsonl (1167 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Docking Ring (docking_ring) | 47.4 | 0 | 0 | 0 |
| Hydroponics Deck (hydroponics_deck) | 169.3 | 47 | 47 | 0 |
| Cargo Shaft (cargo_shaft) | 65.8 | 20 | 20 | 0 |
| Research Lab (research_lab) | 176.4 | 268 | 268 | 2 |
| Reactor Core (reactor_core) | 330.4 | 199 | 199 | 1 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Vine Warden (vine_warden) | true | 49.5 | 42 | 1 |
| Hive Heart (hive_heart) | true | 105.6 | 78 | 2 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 5:05 | region research_lab at x 16.4, y 25.3 | enemy:shellback | Open the Red Card Chest in the Research Lab to get the Red Access Card. | A Shellback knocked you down in the Research Lab. Keep out of its reach and strike between its attacks. Fight one enemy… |
| 6:26 | region research_lab (ambush beat) at x 82.5, y 25.3 | enemy:shellback | Clear the room: the doors open when every enemy is down. | A Shellback knocked you down in the Research Lab. Keep out of its reach and strike between its attacks. Fight one enemy… |
| 10:47 | region reactor_core (boss beat) at x 166.6, y 25.3 | boss:hive_heart | Defeat the Hive Heart in Reactor Core. | The Hive Heart overwhelmed you in Reactor Core. Dash out of its spiral attacks, and use Med Gel when your health runs l… |

## Seed 1, high skill: won

13:07 of play, 6 deaths, 804 damage taken, 30 kills, quests done: silence_of_kestrel. Trace: traces/high-s1.jsonl (1142 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Docking Ring (docking_ring) | 47 | 0 | 0 | 0 |
| Hydroponics Deck (hydroponics_deck) | 254.5 | 164 | 164 | 1 |
| Cargo Shaft (cargo_shaft) | 72.7 | 20 | 20 | 0 |
| Research Lab (research_lab) | 299 | 548 | 548 | 5 |
| Reactor Core (reactor_core) | 113.6 | 72 | 72 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Vine Warden (vine_warden) | true | 47.5 | 58 | 2 |
| Hive Heart (hive_heart) | true | 71 | 52 | 1 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:35 | region hydroponics_deck (boss beat) at x 86.7, y 11.1 | projectile:vine_warden (vine_warden) | Defeat the Vine Warden on the Hydroponics Deck. | Vine Warden knocked you down on the Hydroponics Deck. Watch for its warning before each attack, dodge it, then hit Vine… |
| 6:52 | region research_lab at x 16.8, y 25.3 | enemy:shellback | Open the Red Card Chest in the Research Lab to get the Red Access Card. | A Shellback knocked you down in the Research Lab. Keep out of its reach and strike between its attacks. Fight one enemy… |
| 7:56 | region research_lab at x 18.8, y 25.3 | enemy:shellback | Open the Red Card Chest in the Research Lab to get the Red Access Card. | A Shellback knocked you down in the Research Lab. Keep out of its reach and strike between its attacks. Fight one enemy… |
| 8:30 | region research_lab at x 20.5, y 25.3 | enemy:shellback | Open the Red Card Chest in the Research Lab to get the Red Access Card. | A Shellback knocked you down in the Research Lab. Keep out of its reach and strike between its attacks. Fight one enemy… |
| 9:35 | region research_lab (ambush beat) at x 83.7, y 24.7 | enemy:shellback | Clear the room: the doors open when every enemy is down. | A Shellback knocked you down in the Research Lab. Keep out of its reach and strike between its attacks. Fight one enemy… |
| 10:42 | region research_lab (ambush beat) at x 68.9, y 24.7 | enemy:shellback | Clear the room: the doors open when every enemy is down. | A Shellback knocked you down in the Research Lab. Keep out of its reach and strike between its attacks. Fight one enemy… |

## Seed 2, low skill: lost

4:04 of play, 2 deaths, 268 damage taken, 13 kills, quests done: none. Trace: traces/low-s2.jsonl (319 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Docking Ring (docking_ring) | 46.7 | 0 | 0 | 0 |
| Hydroponics Deck (hydroponics_deck) | 197.3 | 268 | 268 | 2 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Vine Warden (vine_warden) | false | 18.8 | 100 | 3 |

Bosses never met: Hive Heart.

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:17 | region hydroponics_deck (boss beat) at x 42.7, y 12.3 | projectile:vine_warden (vine_warden) | Defeat the Vine Warden on the Hydroponics Deck. | Vine Warden knocked you down on the Hydroponics Deck. Watch for its warning before each attack, dodge it, then hit Vine… |
| 3:25 | region hydroponics_deck (boss beat) at x 42.6, y 12.1 | boss:vine_warden | Defeat the Vine Warden on the Hydroponics Deck. | Vine Warden knocked you down on the Hydroponics Deck. Watch for its warning before each attack, dodge it, then hit Vine… |

**Stuck** in region hydroponics_deck (boss beat) at x 42.8, y 13.0 (hydroponics_deck at 42.8,13) on "silence_of_kestrel stage 2: Defeat the Vine Warden in the Hydroponics Deck: defeat vine_warden": gave up on boss vine_warden after 2 failed attempts

Last decision-log lines:

```
[0.0s docking_ring] quest silence_of_kestrel started: Talk to Chief Ida Mosk in Docking Ring.
[0.0s docking_ring] quest crew_logs started: Collect 5 Crew Logs (0 of 5). 3 are in Docking Ring.
[0.0s docking_ring] task talk: talk to chief_ida_mosk
[6.9s docking_ring] quest silence_of_kestrel advanced: Defeat the Vine Warden on the Hydroponics Deck. Take the exit at the top right of Docking Ring.
[6.9s docking_ring] task boss: defeat vine_warden
[46.8s hydroponics_deck] area docking_ring -> hydroponics_deck
[125.8s hydroponics_deck] boss vine_warden fight starts (attempt 1)
[137.3s hydroponics_deck] player died
[186.2s hydroponics_deck] boss vine_warden fight starts (attempt 2)
[205.0s hydroponics_deck] player died
[244.0s hydroponics_deck] boss vine_warden fight starts (attempt 3)
```

## Seed 2, mid skill: lost

11:21 of play, 3 deaths, 608 damage taken, 30 kills, quests done: none. Trace: traces/mid-s2.jsonl (947 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Docking Ring (docking_ring) | 58.3 | 0 | 0 | 0 |
| Hydroponics Deck (hydroponics_deck) | 221.6 | 208 | 208 | 1 |
| Cargo Shaft (cargo_shaft) | 70.8 | 24 | 24 | 0 |
| Research Lab (research_lab) | 111.4 | 122 | 122 | 0 |
| Reactor Core (reactor_core) | 218.8 | 254 | 254 | 2 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Vine Warden (vine_warden) | true | 44 | 94 | 2 |
| Hive Heart (hive_heart) | false | 34.5 | 100 | 3 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:13 | region hydroponics_deck (boss beat) at x 23.4, y 9.6 | enemy:drifter | Defeat the Vine Warden on the Hydroponics Deck. | A Drifter knocked you down on the Hydroponics Deck. Keep out of its reach and strike between its attacks. Fight one ene… |
| 10:01 | region reactor_core (boss beat) at x 154.3, y 18.3 | zone:spikes (spikes) | Defeat the Hive Heart in Reactor Core. | The Hive Heart overwhelmed you in Reactor Core. Dash out of its spiral attacks, and use Med Gel when your health runs l… |
| 11:02 | region reactor_core (boss beat) at x 176.5, y 18.3 | projectile:hive_heart (hive_heart) | Defeat the Hive Heart in Reactor Core. | The Hive Heart overwhelmed you in Reactor Core. Dash out of its spiral attacks, and use Med Gel when your health runs l… |

**Stuck** in region reactor_core (boss beat) at x 150.2, y 19.0 (reactor_core at 150.2,19) on "silence_of_kestrel stage 6: Defeat the Hive Heart in the Hive Chamber: defeat hive_heart": gave up on boss hive_heart after 2 failed attempts

Last decision-log lines:

```
[43.8s hydroponics_deck] area docking_ring -> hydroponics_deck
[104.3s hydroponics_deck] boss vine_warden fight starts (attempt 1)
[132.8s hydroponics_deck] player died
[175.8s hydroponics_deck] boss vine_warden fight starts (attempt 2)
[204.5s hydroponics_deck] tested 15 jumps from x 23-27, y 13 to x 30-43, y 13 and none landed
[219.8s hydroponics_deck] boss vine_warden defeated
[219.8s hydroponics_deck] quest silence_of_kestrel advanced: Open the Jetpack Locker in Cargo Shaft to get the Jetpack. Take the exit at the bottom right of the Hydroponics Deck.
[219.9s hydroponics_deck] task use: collect 1 jetpack: open the chest with jetpack
[265.4s docking_ring] area hydroponics_deck -> docking_ring
[265.6s docking_ring] task use: collect 1 jetpack: open the chest with jetpack: needs key blue_access_card: open the chest with blue_access_card
[271.6s docking_ring] task use: collect 1 jetpack: open the chest with jetpack
[280.0s cargo_shaft] area docking_ring -> cargo_shaft
[281.1s cargo_shaft] tested 4 jumps from x 28-32, y 161 to x 2-32, y 153 and none landed
[281.1s cargo_shaft] tested 4 jumps from x 28-32, y 161 to x 28-32, y 155 and none landed
[300.9s cargo_shaft] tested 4 jumps from x 2-6, y 107 to x 2-6, y 83 and none landed
[301.6s cargo_shaft] tested 4 jumps from x 2-6, y 105 to x 2-6, y 83 and none landed
[302.8s cargo_shaft] tested 4 jumps from x 2-32, y 103 to x 2-6, y 83 and none landed
[304.5s cargo_shaft] tested 4 jumps from x 2-6, y 98 to x 2-6, y 83 and none landed
[305.2s cargo_shaft] tested 4 jumps from x 2-6, y 96 to x 2-6, y 83 and none landed
[306.4s cargo_shaft] tested 4 jumps from x 2-32, y 94 to x 2-6, y 83 and none landed
[326.0s cargo_shaft] quest silence_of_kestrel advanced: Open the Red Card Chest in the Research Lab to get the Red Access Card. Take the exit at the top right of Cargo Shaft.
[326.0s cargo_shaft] task use: collect 1 red_access_card: open the chest with red_access_card
[327.4s cargo_shaft] tested 5 jumps from x 2-32, y 59 to x 2-32, y 40 and none landed
[329.1s cargo_shaft] tested 5 jumps from x 28-32, y 54 to x 2-32, y 40 and none landed
[329.8s cargo_shaft] tested 5 jumps from x 28-32, y 52 to x 2-32, y 40 and none landed
[350.8s research_lab] area cargo_shaft -> research_lab
[389.3s research_lab] task use: collect 1 red_access_card: open the chest with red_access_card
[389.8s research_lab] task use: collect 1 red_access_card: open the chest with red_access_card
[391.4s research_lab] task use: collect 1 red_access_card: open the chest with red_access_card
[430.5s research_lab] task use: collect 1 red_access_card: open the chest with red_access_card
[436.5s research_lab] quest silence_of_kestrel advanced: Reach the Core Bridge at the west end of Reactor Core. Take the exit at the top left of the Research Lab.
[436.5s research_lab] task go: reach landmark core_bridge
[462.2s reactor_core] area research_lab -> reactor_core
[470.0s reactor_core] quest silence_of_kestrel advanced: Defeat the Hive Heart in Reactor Core.
[470.0s reactor_core] task boss: defeat hive_heart
[488.7s reactor_core] boss hive_heart fight starts (attempt 1)
[601.4s reactor_core] player died
[627.2s reactor_core] boss hive_heart fight starts (attempt 2)
[661.7s reactor_core] player died
[681.0s reactor_core] boss hive_heart fight starts (attempt 3)
```

## Seed 2, high skill: lost

4:24 of play, 2 deaths, 210 damage taken, 22 kills, quests done: none. Trace: traces/high-s2.jsonl (364 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Docking Ring (docking_ring) | 41.9 | 0 | 0 | 0 |
| Hydroponics Deck (hydroponics_deck) | 221.7 | 210 | 210 | 2 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Vine Warden (vine_warden) | false | 39 | 100 | 3 |

Bosses never met: Hive Heart.

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:10 | region hydroponics_deck (boss beat) at x 42.3, y 12.3 | enemy:drifter | Defeat the Vine Warden on the Hydroponics Deck. | A Drifter knocked you down on the Hydroponics Deck. Keep out of its reach and strike between its attacks. Fight one ene… |
| 3:41 | region hydroponics_deck (boss beat) at x 35.6, y 12.3 | projectile:vine_warden (vine_warden) | Defeat the Vine Warden on the Hydroponics Deck. | Vine Warden knocked you down on the Hydroponics Deck. Watch for its warning before each attack, dodge it, then hit Vine… |

**Stuck** in region hydroponics_deck (boss beat) at x 42.8, y 13.0 (hydroponics_deck at 42.8,13) on "silence_of_kestrel stage 2: Defeat the Vine Warden in the Hydroponics Deck: defeat vine_warden": gave up on boss vine_warden after 2 failed attempts

Last decision-log lines:

```
[0.0s docking_ring] quest silence_of_kestrel started: Talk to Chief Ida Mosk in Docking Ring.
[0.0s docking_ring] quest crew_logs started: Collect 5 Crew Logs (0 of 5). 3 are in Docking Ring.
[0.0s docking_ring] task talk: talk to chief_ida_mosk
[6.9s docking_ring] quest silence_of_kestrel advanced: Defeat the Vine Warden on the Hydroponics Deck. Take the exit at the top right of Docking Ring.
[6.9s docking_ring] task boss: defeat vine_warden
[42.0s hydroponics_deck] area docking_ring -> hydroponics_deck
[106.3s hydroponics_deck] boss vine_warden fight starts (attempt 1)
[130.4s hydroponics_deck] player died
[182.0s hydroponics_deck] boss vine_warden fight starts (attempt 2)
[221.0s hydroponics_deck] player died
[263.7s hydroponics_deck] boss vine_warden fight starts (attempt 3)
```

