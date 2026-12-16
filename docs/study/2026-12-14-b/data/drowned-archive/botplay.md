# Bot play: The Drowned Archive

top-view regional (top_town, top_dungeon). Game ecdsffnywgtx937j, job zaydchy23zt958qy, play-page seed 361983706, balance {"ink_blot.damage":1.25,"page_moth.damage":1.25,"bookend_guard.damage":1.25,"ink_lurker.damage":1.25,"inkwell_nest.damage":1.25}. 9 full playthroughs (low, mid, high skill on seeds 361983706, 1, 2; * is the play page's seed). Wall cap 300s each.

## Runs

| seed | skill | outcome | sim time | deaths | damage | kills | quests | bosses won | wall ms | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| 361983706* | low | lost | 5:33 (cap 21:00) | 4 | 532 | 30 | 3/4 | 0/1 | 7309 | region deep_vault at x 98.6, y 27.6: gave up on boss ink_warden after 2 failed attempts |
| 361983706* | mid | won | 4:13 (cap 21:00) | 2 | 254 | 31 | 4/4 | 1/1 | 3797 |  |
| 361983706* | high | won | 3:19 (cap 21:00) | 0 | 109 | 29 | 4/4 | 1/1 | 1954 |  |
| 1 | low | lost | 4:47 (cap 21:00) | 3 | 412 | 27 | 3/4 | 0/1 | 2085 | region deep_vault at x 97.8, y 41.7: gave up on boss ink_warden after 2 failed attempts |
| 1 | mid | won | 3:33 (cap 21:00) | 0 | 126 | 25 | 4/4 | 1/1 | 1513 |  |
| 1 | high | won | 3:55 (cap 21:00) | 1 | 119 | 22 | 4/4 | 1/1 | 1367 |  |
| 2 | low | won | 5:58 (cap 21:00) | 3 | 499 | 29 | 4/4 | 1/1 | 3934 |  |
| 2 | mid | won | 4:33 (cap 21:00) | 1 | 158 | 35 | 4/4 | 1/1 | 2359 |  |
| 2 | high | won | 3:43 (cap 21:00) | 0 | 79 | 31 | 4/4 | 1/1 | 1445 |  |

**Headline:** on the play page's seed 2 of 3 skills won (low lost in 5:33, 4 deaths; mid won in 4:13, 2 deaths; high won in 3:19, 0 deaths). Over all seeds 7 of 9 runs won; not won: low/s361983706 lost, low/s1 lost. Deaths over all runs: 14. Other seeds build other worlds from the same spec: a failure only there is a risk of the generator, not something a player of this game meets.

Deaths by place over all runs: region deep_vault (boss beat) 7, region deep_vault (combat_room beat) 5, region drowned_stacks (combat_room beat) 1, region deep_vault 1.

## Seed 361983706 (play page), low skill: lost

5:33 of play, 4 deaths, 532 damage taken, 30 kills, quests done: rescue_pell, rescue_ivo, rescue_dara. Trace: traces/low-s361983706.jsonl (661 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Inkwell Town (inkwell_town) | 8.5 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 64.1 | 0 | 0 | 0 |
| Drowned Stacks (drowned_stacks) | 51.8 | 114 | 114 | 1 |
| Deep Vault (deep_vault) | 208.5 | 418 | 418 | 3 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | false | 32.1 | 100 | 3 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 1:35 | region drowned_stacks (combat_room beat) at x 81.7, y 31.7 | enemy:ink_lurker | Use the switch in the Drowned Stacks. | An Ink Lurker knocked you down in the Drowned Stacks. Keep out of its reach and strike between its attacks. Fight one e… |
| 3:03 | region deep_vault (combat_room beat) at x 86.2, y 5.9 | enemy:seal_knight | Defeat the Ink Warden in the Deep Vault. | The Ink Warden overwhelmed you. Bomb the inkwell pylons when its shield is up, and dodge its slam before you attack. |
| 4:13 | region deep_vault (boss beat) at x 105.7, y 30.3 | projectile:shockwave (shockwave) | Defeat the Ink Warden in the Deep Vault. | The Ink Warden overwhelmed you. Bomb the inkwell pylons when its shield is up, and dodge its slam before you attack. |
| 5:09 | region deep_vault (boss beat) at x 104.3, y 37.8 | projectile:ink_warden (ink_warden) | Defeat the Ink Warden in the Deep Vault. | The Ink Warden overwhelmed you. Bomb the inkwell pylons when its shield is up, and dodge its slam before you attack. |

**Stuck** in region deep_vault at x 98.6, y 27.6 (deep_vault at 98.6,27.6) on "find_the_scribes stage 5: Defeat the Ink Warden in Warden's Vault: defeat ink_warden": gave up on boss ink_warden after 2 failed attempts

Last decision-log lines:

```
[0.0s inkwell_town] quest find_the_scribes started: Talk to Mara in Inkwell Town.
[0.0s inkwell_town] task talk: talk to mara
[0.8s inkwell_town] quest rescue_pell started: Talk to Pell at Pell's Desk in the Upper Stacks. Take the north exit from Inkwell Town.
[0.8s inkwell_town] quest find_the_scribes advanced: Talk to Pell at Pell's Desk in the Upper Stacks. Take the north exit from Inkwell Town.
[0.8s inkwell_town] task talk: talk to pell
[6.9s upper_stacks] area inkwell_town -> upper_stacks
[7.2s upper_stacks] task push: talk to pell: needs flag upper_stacks_seal_2
[34.0s upper_stacks] task use: talk to pell: needs key brass_key: open the chest with brass_key
[35.9s upper_stacks] task talk: talk to pell
[49.0s upper_stacks] quest find_the_scribes advanced: Talk to Ivo in the Drowned Stacks. Take the south exit from the Upper Stacks.
[49.0s upper_stacks] quest rescue_pell done: Free Pell in Upper Stacks
[49.0s upper_stacks] quest rescue_ivo started: Talk to Ivo in the Drowned Stacks. Take the south exit from the Upper Stacks.
[49.1s upper_stacks] task talk: talk to ivo
[71.1s inkwell_town] area upper_stacks -> inkwell_town
[72.7s drowned_stacks] area inkwell_town -> drowned_stacks
[73.0s drowned_stacks] task use: talk to ivo: needs flag drowned_stacks_seal_6
[95.2s drowned_stacks] player died
[115.9s drowned_stacks] task talk: talk to ivo
[121.3s drowned_stacks] quest find_the_scribes advanced: Talk to Dara in the Deep Vault. Take the northwest exit from the Drowned Stacks.
[121.3s drowned_stacks] quest rescue_ivo done: Free Ivo in Drowned Stacks
[121.3s drowned_stacks] quest rescue_dara started: Talk to Dara in the Deep Vault. Take the northwest exit from the Drowned Stacks.
[121.3s drowned_stacks] task talk: talk to dara
[124.5s deep_vault] area drowned_stacks -> deep_vault
[124.8s deep_vault] task use: talk to dara: needs flag deep_vault_seal_2
[143.0s deep_vault] task talk: talk to dara
[149.8s deep_vault] quest find_the_scribes advanced: Defeat the Ink Warden in the Deep Vault.
[149.8s deep_vault] quest rescue_dara done: Free Dara in Deep Vault
[149.8s deep_vault] task boss: defeat ink_warden
[149.9s deep_vault] task use: defeat ink_warden: needs key vault_key: open the chest with vault_key
[153.6s deep_vault] task boss: defeat ink_warden
[182.5s deep_vault] player died
[207.6s deep_vault] no headway on boss defeat ink_warden; trying another way
[214.8s deep_vault] boss ink_warden fight starts (attempt 1)
[253.2s deep_vault] player died
[277.1s deep_vault] boss ink_warden fight starts (attempt 2)
[309.2s deep_vault] player died
[333.0s deep_vault] boss ink_warden fight starts (attempt 3)
```

## Seed 361983706 (play page), mid skill: won

4:13 of play, 2 deaths, 254 damage taken, 31 kills, quests done: rescue_pell, rescue_ivo, rescue_dara, find_the_scribes. Trace: traces/mid-s361983706.jsonl (502 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Inkwell Town (inkwell_town) | 8.5 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 64.4 | 0 | 0 | 0 |
| Drowned Stacks (drowned_stacks) | 29 | 0 | 0 | 0 |
| Deep Vault (deep_vault) | 151.3 | 254 | 254 | 2 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | true | 33.8 | 0 | 2 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:12 | region deep_vault (combat_room beat) at x 21.4, y 48.0 | enemy:seal_knight | Use the switch in the Deep Vault. | The Ink Warden overwhelmed you. Bomb the inkwell pylons when its shield is up, and dodge its slam before you attack. |
| 3:16 | region deep_vault (boss beat) at x 93.5, y 38.1 | projectile:ink_warden (ink_warden) | Defeat the Ink Warden in the Deep Vault. | The Ink Warden overwhelmed you. Bomb the inkwell pylons when its shield is up, and dodge its slam before you attack. |

States saved: states/start.json, states/area-upper_stacks.json, states/area-inkwell_town.json, states/area-drowned_stacks.json, states/area-deep_vault.json, states/boss-ink_warden.json.

## Seed 361983706 (play page), high skill: won

3:19 of play, 0 deaths, 109 damage taken, 29 kills, quests done: rescue_pell, rescue_ivo, rescue_dara, find_the_scribes. Trace: traces/high-s361983706.jsonl (393 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Inkwell Town (inkwell_town) | 8.5 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 64.3 | 0 | 0 | 0 |
| Drowned Stacks (drowned_stacks) | 31.5 | 10 | 10 | 0 |
| Deep Vault (deep_vault) | 94.4 | 99 | 99 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | true | 41.5 | 8 | 1 |

## Seed 1, low skill: lost

4:47 of play, 3 deaths, 412 damage taken, 27 kills, quests done: rescue_pell, rescue_ivo, rescue_dara. Trace: traces/low-s1.jsonl (569 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Inkwell Town (inkwell_town) | 8.6 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 45.1 | 0 | 0 | 0 |
| Drowned Stacks (drowned_stacks) | 40.1 | 0 | 0 | 0 |
| Deep Vault (deep_vault) | 192.8 | 412 | 412 | 3 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | false | 36.4 | 100 | 3 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:50 | region deep_vault (combat_room beat) at x 97.1, y 11.5 | enemy:ink_lurker | Defeat the Ink Warden in the Deep Vault. | The Ink Warden overwhelmed you. Bomb the inkwell pylons when its shield is up, and dodge its slam before you attack. |
| 4:03 | region deep_vault (boss beat) at x 102.6, y 63.2 | zone:explosion (explosion) | Defeat the Ink Warden in the Deep Vault. | The Ink Warden overwhelmed you. Bomb the inkwell pylons when its shield is up, and dodge its slam before you attack. |
| 4:43 | region deep_vault (boss beat) at x 105.0, y 53.7 | projectile:shockwave (shockwave) | Defeat the Ink Warden in the Deep Vault. | The Ink Warden overwhelmed you. Bomb the inkwell pylons when its shield is up, and dodge its slam before you attack. |

**Stuck** in region deep_vault at x 97.8, y 41.7 (deep_vault at 97.8,41.7) on "find_the_scribes stage 5: Defeat the Ink Warden in Warden's Vault: defeat ink_warden": gave up on boss ink_warden after 2 failed attempts

Last decision-log lines:

```
[0.0s inkwell_town] quest find_the_scribes started: Talk to Mara in Inkwell Town.
[0.0s inkwell_town] task talk: talk to mara
[0.8s inkwell_town] quest rescue_pell started: Talk to Pell at Pell's Desk in the Upper Stacks. Take the north exit from Inkwell Town.
[0.8s inkwell_town] quest find_the_scribes advanced: Talk to Pell at Pell's Desk in the Upper Stacks. Take the north exit from Inkwell Town.
[0.8s inkwell_town] task talk: talk to pell
[7.0s upper_stacks] area inkwell_town -> upper_stacks
[7.2s upper_stacks] task use: talk to pell: needs flag upper_stacks_seal_2
[15.5s upper_stacks] task use: talk to pell: needs key brass_key: open the chest with brass_key
[18.1s upper_stacks] task talk: talk to pell
[31.4s upper_stacks] quest find_the_scribes advanced: Talk to Ivo in the Drowned Stacks. Take the south exit from the Upper Stacks.
[31.4s upper_stacks] quest rescue_pell done: Free Pell in Upper Stacks
[31.4s upper_stacks] quest rescue_ivo started: Talk to Ivo in the Drowned Stacks. Take the south exit from the Upper Stacks.
[31.5s upper_stacks] task talk: talk to ivo
[52.1s inkwell_town] area upper_stacks -> inkwell_town
[53.8s drowned_stacks] area inkwell_town -> drowned_stacks
[54.1s drowned_stacks] task push: talk to ivo: needs flag drowned_stacks_seal_6
[84.9s drowned_stacks] task talk: talk to ivo
[90.1s drowned_stacks] quest find_the_scribes advanced: Talk to Dara in the Deep Vault. Take the west exit from the Drowned Stacks.
[90.1s drowned_stacks] quest rescue_ivo done: Free Ivo in Drowned Stacks
[90.1s drowned_stacks] quest rescue_dara started: Talk to Dara in the Deep Vault. Take the west exit from the Drowned Stacks.
[90.2s drowned_stacks] task talk: talk to dara
[93.9s deep_vault] area drowned_stacks -> deep_vault
[94.2s deep_vault] task push: talk to dara: needs flag deep_vault_seal_2
[143.8s deep_vault] task talk: talk to dara
[149.6s deep_vault] quest find_the_scribes advanced: Defeat the Ink Warden in the Deep Vault.
[149.6s deep_vault] quest rescue_dara done: Free Dara in Deep Vault
[149.6s deep_vault] task boss: defeat ink_warden
[149.7s deep_vault] task use: defeat ink_warden: needs key vault_key: open the chest with vault_key
[155.3s deep_vault] task boss: defeat ink_warden
[170.3s deep_vault] player died
[199.1s deep_vault] boss ink_warden fight starts (attempt 1)
[243.1s deep_vault] player died
[246.7s deep_vault] boss ink_warden fight starts (attempt 2)
[283.1s deep_vault] player died
[286.7s deep_vault] boss ink_warden fight starts (attempt 3)
```

## Seed 1, mid skill: won

3:33 of play, 0 deaths, 126 damage taken, 25 kills, quests done: rescue_pell, rescue_ivo, rescue_dara, find_the_scribes. Trace: traces/mid-s1.jsonl (420 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Inkwell Town (inkwell_town) | 8.6 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 44 | 0 | 0 | 0 |
| Drowned Stacks (drowned_stacks) | 39.5 | 0 | 0 | 0 |
| Deep Vault (deep_vault) | 120.1 | 126 | 126 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | true | 47.9 | 62 | 1 |

## Seed 1, high skill: won

3:55 of play, 1 deaths, 119 damage taken, 22 kills, quests done: rescue_pell, rescue_ivo, rescue_dara, find_the_scribes. Trace: traces/high-s1.jsonl (465 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Inkwell Town (inkwell_town) | 8.6 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 43.9 | 0 | 0 | 0 |
| Drowned Stacks (drowned_stacks) | 39.8 | 0 | 0 | 0 |
| Deep Vault (deep_vault) | 142.5 | 119 | 119 | 1 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | true | 45.5 | 19 | 1 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:47 | region deep_vault at x 98.5, y 13.4 | nothing near (a hazard, the cold, a status) | Defeat the Ink Warden in the Deep Vault. | The Ink Warden overwhelmed you. Bomb the inkwell pylons when its shield is up, and dodge its slam before you attack. |

## Seed 2, low skill: won

5:58 of play, 3 deaths, 499 damage taken, 29 kills, quests done: rescue_pell, rescue_ivo, rescue_dara, find_the_scribes. Trace: traces/low-s2.jsonl (712 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Inkwell Town (inkwell_town) | 9.8 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 59.7 | 0 | 0 | 0 |
| Drowned Stacks (drowned_stacks) | 37.1 | 0 | 0 | 0 |
| Deep Vault (deep_vault) | 251.4 | 499 | 499 | 3 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | true | 52.1 | 85 | 2 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:29 | region deep_vault (combat_room beat) at x 49.7, y 9.7 | projectile:shockwave (shockwave) | Defeat the Ink Warden in the Deep Vault. | The Ink Warden overwhelmed you. Bomb the inkwell pylons when its shield is up, and dodge its slam before you attack. |
| 3:16 | region deep_vault (combat_room beat) at x 38.5, y 9.2 | enemy:ink_lurker | Defeat the Ink Warden in the Deep Vault. | The Ink Warden overwhelmed you. Bomb the inkwell pylons when its shield is up, and dodge its slam before you attack. |
| 4:42 | region deep_vault (boss beat) at x 11.9, y 4.2 | zone:pool_fire (pool_fire) | Defeat the Ink Warden in the Deep Vault. | The Ink Warden overwhelmed you. Bomb the inkwell pylons when its shield is up, and dodge its slam before you attack. |

## Seed 2, mid skill: won

4:33 of play, 1 deaths, 158 damage taken, 35 kills, quests done: rescue_pell, rescue_ivo, rescue_dara, find_the_scribes. Trace: traces/mid-s2.jsonl (541 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Inkwell Town (inkwell_town) | 9.8 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 59 | 0 | 0 | 0 |
| Drowned Stacks (drowned_stacks) | 37.2 | 0 | 0 | 0 |
| Deep Vault (deep_vault) | 167.2 | 158 | 158 | 1 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | true | 58.7 | 39 | 2 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 3:10 | region deep_vault (boss beat) at x 15.3, y 8.3 | projectile:ink_warden (ink_warden) | Defeat the Ink Warden in the Deep Vault. | The Ink Warden overwhelmed you. Bomb the inkwell pylons when its shield is up, and dodge its slam before you attack. |

## Seed 2, high skill: won

3:43 of play, 0 deaths, 79 damage taken, 31 kills, quests done: rescue_pell, rescue_ivo, rescue_dara, find_the_scribes. Trace: traces/high-s2.jsonl (441 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Inkwell Town (inkwell_town) | 9.8 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 59.1 | 0 | 0 | 0 |
| Drowned Stacks (drowned_stacks) | 37.5 | 0 | 0 | 0 |
| Deep Vault (deep_vault) | 116.1 | 79 | 79 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | true | 66.5 | 31 | 1 |

