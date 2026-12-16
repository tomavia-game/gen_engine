# Bot play: The Drowned Archive

top-view regional (top_town, top_dungeon). Game qg6x3prybcq9cedu, job vg3mcmk7ejqzziek, play-page seed 549841249, balance {}. 9 full playthroughs (low, mid, high skill on seeds 549841249, 1, 2; * is the play page's seed). Wall cap 300s each.

## Runs

| seed | skill | outcome | sim time | deaths | damage | kills | quests | bosses won | wall ms | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| 549841249* | low | lost | 5:17 (cap 22:30) | 4 | 592 | 30 | 0/1 | 0/1 | 3810 | region ink_vault (boss beat) at x 38.2, y 6.6: gave up on boss ink_warden after 2 failed attempts |
| 549841249* | mid | lost | 5:06 (cap 22:30) | 3 | 422 | 35 | 0/1 | 0/1 | 3208 | region ink_vault (boss beat) at x 38.2, y 6.6: gave up on boss ink_warden after 2 failed attempts |
| 549841249* | high | won | 3:49 (cap 22:30) | 1 | 191 | 34 | 1/1 | 1/1 | 1989 |  |
| 1 | low | lost | 4:27 (cap 22:30) | 5 | 638 | 23 | 0/1 | 0/1 | 1983 | region ink_vault at x 62.1, y 13.6: gave up on boss ink_warden after 2 failed attempts |
| 1 | mid | won | 5:08 (cap 22:30) | 3 | 435 | 44 | 1/1 | 1/1 | 2259 |  |
| 1 | high | won | 4:11 (cap 22:30) | 1 | 215 | 31 | 1/1 | 1/1 | 1979 |  |
| 2 | low | lost | 4:10 (cap 22:30) | 4 | 489 | 25 | 0/1 | 0/1 | 1378 | region ink_vault at x 56.4, y 8.9: gave up on boss ink_warden after 2 failed attempts |
| 2 | mid | won | 3:48 (cap 22:30) | 2 | 329 | 22 | 1/1 | 1/1 | 1646 |  |
| 2 | high | won | 2:50 (cap 22:30) | 0 | 185 | 29 | 1/1 | 1/1 | 1169 |  |

**Headline:** on the play page's seed 1 of 3 skills won (low lost in 5:17, 4 deaths; mid lost in 5:06, 3 deaths; high won in 3:49, 1 deaths). Over all seeds 5 of 9 runs won; not won: low/s549841249 lost, mid/s549841249 lost, low/s1 lost, low/s2 lost. Deaths over all runs: 23. Other seeds build other worlds from the same spec: a failure only there is a risk of the generator, not something a player of this game meets.

Deaths by place over all runs: region ink_vault (boss beat) 10, region ink_vault (combat_room beat) 6, region ink_vault (miniboss beat) 3, region ink_vault 3, region ink_vault (treasure beat) 1.

## Seed 549841249 (play page), low skill: lost

5:17 of play, 4 deaths, 592 damage taken, 30 kills, quests done: none. Trace: traces/low-s549841249.jsonl (631 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Quillby Town (quillby_town) | 6.7 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 29 | 16 | 16 | 0 |
| Drowned Stacks (drowned_stacks) | 30 | 33 | 33 | 0 |
| Ink Vault (ink_vault) | 251.3 | 543 | 543 | 4 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | false | 34.3 | 100 | 3 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:11 | region ink_vault (miniboss beat) at x 21.4, y 22.7 | enemy:bound_tome | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |
| 2:36 | region ink_vault at x 17.7, y 21.7 | enemy:bound_tome | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |
| 3:49 | region ink_vault (boss beat) at x 52.1, y 9.7 | enemy:inkling | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |
| 4:52 | region ink_vault (boss beat) at x 38.4, y 2.3 | enemy:inkling | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |

**Stuck** in region ink_vault (boss beat) at x 38.2, y 6.6 (ink_vault at 38.2,6.6) on "rescue_scribes stage 6: Defeat the Ink Warden in Warden's Vault: defeat ink_warden": gave up on boss ink_warden after 2 failed attempts

Last decision-log lines:

```
[0.0s quillby_town] quest rescue_scribes started: Talk to Maren in Quillby Town.
[0.0s quillby_town] task talk: talk to maren
[0.7s quillby_town] quest rescue_scribes advanced: Talk to Pell at Pell's Alcove in the Upper Stacks. Take the north exit from Quillby Town.
[0.7s quillby_town] task talk: talk to pell
[6.8s upper_stacks] area quillby_town -> upper_stacks
[33.7s upper_stacks] quest rescue_scribes advanced: Talk to Ivo in the Drowned Stacks. Take the southeast exit from the Upper Stacks.
[33.8s upper_stacks] task talk: talk to ivo
[35.8s drowned_stacks] area upper_stacks -> drowned_stacks
[62.6s drowned_stacks] quest rescue_scribes advanced: Defeat an Archive Golem in the Ink Vault. Take the west exit from the Drowned Stacks.
[62.7s drowned_stacks] task hunt: defeat 1 archive_golem
[65.8s ink_vault] area drowned_stacks -> ink_vault
[99.0s ink_vault] quest rescue_scribes advanced: Talk to Wren in the Ink Vault.
[99.0s ink_vault] task talk: talk to wren
[105.9s ink_vault] quest rescue_scribes advanced: Defeat the Ink Warden in the Ink Vault.
[106.0s ink_vault] task boss: defeat ink_warden
[130.6s ink_vault] player died
[156.4s ink_vault] player died
[189.8s ink_vault] boss ink_warden fight starts (attempt 1)
[228.8s ink_vault] player died
[258.1s ink_vault] boss ink_warden fight starts (attempt 2)
[292.4s ink_vault] player died
[317.2s ink_vault] boss ink_warden fight starts (attempt 3)
```

## Seed 549841249 (play page), mid skill: lost

5:06 of play, 3 deaths, 422 damage taken, 35 kills, quests done: none. Trace: traces/mid-s549841249.jsonl (608 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Quillby Town (quillby_town) | 6.7 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 37 | 6 | 6 | 0 |
| Drowned Stacks (drowned_stacks) | 27.5 | 7 | 7 | 0 |
| Ink Vault (ink_vault) | 234.7 | 409 | 409 | 3 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | false | 30 | 100 | 3 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:13 | region ink_vault at x 9.7, y 13.3 | enemy:bound_tome | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |
| 3:47 | region ink_vault (boss beat) at x 56.9, y 3.3 | boss:ink_warden | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |
| 4:45 | region ink_vault (boss beat) at x 59.2, y 6.8 | boss:ink_warden | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |

**Stuck** in region ink_vault (boss beat) at x 38.2, y 6.6 (ink_vault at 38.2,6.6) on "rescue_scribes stage 6: Defeat the Ink Warden in Warden's Vault: defeat ink_warden": gave up on boss ink_warden after 2 failed attempts

Last decision-log lines:

```
[0.0s quillby_town] quest rescue_scribes started: Talk to Maren in Quillby Town.
[0.0s quillby_town] task talk: talk to maren
[0.7s quillby_town] quest rescue_scribes advanced: Talk to Pell at Pell's Alcove in the Upper Stacks. Take the north exit from Quillby Town.
[0.7s quillby_town] task talk: talk to pell
[6.8s upper_stacks] area quillby_town -> upper_stacks
[41.8s upper_stacks] quest rescue_scribes advanced: Talk to Ivo in the Drowned Stacks. Take the southeast exit from the Upper Stacks.
[41.8s upper_stacks] task talk: talk to ivo
[43.9s drowned_stacks] area upper_stacks -> drowned_stacks
[68.2s drowned_stacks] quest rescue_scribes advanced: Defeat an Archive Golem in the Ink Vault. Take the west exit from the Drowned Stacks.
[68.3s drowned_stacks] task hunt: defeat 1 archive_golem
[71.4s ink_vault] area drowned_stacks -> ink_vault
[99.2s ink_vault] quest rescue_scribes advanced: Talk to Wren in the Ink Vault.
[99.2s ink_vault] task talk: talk to wren
[106.4s ink_vault] quest rescue_scribes advanced: Defeat the Ink Warden in the Ink Vault.
[106.4s ink_vault] task boss: defeat ink_warden
[133.3s ink_vault] player died
[133.3s ink_vault] no headway on boss defeat ink_warden; trying another way
[164.0s ink_vault] boss ink_warden fight starts (attempt 1)
[227.4s ink_vault] player died
[254.5s ink_vault] boss ink_warden fight starts (attempt 2)
[284.5s ink_vault] player died
[306.1s ink_vault] boss ink_warden fight starts (attempt 3)
```

States saved: states/start.json, states/area-upper_stacks.json, states/area-drowned_stacks.json, states/area-ink_vault.json, states/boss-ink_warden.json.

## Seed 549841249 (play page), high skill: won

3:49 of play, 1 deaths, 191 damage taken, 34 kills, quests done: rescue_scribes. Trace: traces/high-s549841249.jsonl (455 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Quillby Town (quillby_town) | 6.7 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 27.5 | 0 | 0 | 0 |
| Drowned Stacks (drowned_stacks) | 32.9 | 45 | 45 | 0 |
| Ink Vault (ink_vault) | 162 | 146 | 146 | 1 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | true | 68.5 | 46 | 1 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:19 | region ink_vault at x 20.7, y 20.2 | enemy:bound_tome | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |

## Seed 1, low skill: lost

4:27 of play, 5 deaths, 638 damage taken, 23 kills, quests done: none. Trace: traces/low-s1.jsonl (529 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Quillby Town (quillby_town) | 6.8 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 37.8 | 36 | 36 | 0 |
| Drowned Stacks (drowned_stacks) | 32.7 | 44 | 44 | 0 |
| Ink Vault (ink_vault) | 189.3 | 558 | 558 | 5 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | false | 6.8 | 100 | 3 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 1:32 | region ink_vault (combat_room beat) at x 9.0, y 39.7 | enemy:inkling | Defeat an Archive Golem in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |
| 1:57 | region ink_vault (combat_room beat) at x 7.3, y 39.2 | enemy:bound_tome | Talk to Wren in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |
| 2:24 | region ink_vault (treasure beat) at x 42.4, y 22.7 | enemy:bound_tome | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |
| 3:27 | region ink_vault (boss beat) at x 63.5, y 18.8 | projectile:ink_warden (ink_warden) | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |
| 4:06 | region ink_vault (boss beat) at x 61.6, y 22.8 | enemy:inkling | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |

**Stuck** in region ink_vault at x 62.1, y 13.6 (ink_vault at 62.1,13.6) on "rescue_scribes stage 6: Defeat the Ink Warden in Warden's Vault: defeat ink_warden": gave up on boss ink_warden after 2 failed attempts

Last decision-log lines:

```
[0.0s quillby_town] quest rescue_scribes started: Talk to Maren in Quillby Town.
[0.0s quillby_town] task talk: talk to maren
[0.5s quillby_town] quest rescue_scribes advanced: Talk to Pell at Pell's Alcove in the Upper Stacks. Take the north exit from Quillby Town.
[0.6s quillby_town] task talk: talk to pell
[6.9s upper_stacks] area quillby_town -> upper_stacks
[42.5s upper_stacks] quest rescue_scribes advanced: Talk to Ivo in the Drowned Stacks. Take the northeast exit from the Upper Stacks.
[42.5s upper_stacks] task talk: talk to ivo
[44.7s drowned_stacks] area upper_stacks -> drowned_stacks
[75.3s drowned_stacks] quest rescue_scribes advanced: Defeat an Archive Golem in the Ink Vault. Take the west exit from the Drowned Stacks.
[75.3s drowned_stacks] task hunt: defeat 1 archive_golem
[77.5s ink_vault] area drowned_stacks -> ink_vault
[91.9s ink_vault] player died
[102.5s ink_vault] quest rescue_scribes advanced: Talk to Wren in the Ink Vault.
[102.5s ink_vault] task talk: talk to wren
[117.1s ink_vault] player died
[122.2s ink_vault] quest rescue_scribes advanced: Defeat the Ink Warden in the Ink Vault.
[122.2s ink_vault] task boss: defeat ink_warden
[143.5s ink_vault] player died
[184.8s ink_vault] no headway on boss defeat ink_warden; trying another way
[187.8s ink_vault] boss ink_warden fight starts (attempt 1)
[206.6s ink_vault] player died
[239.3s ink_vault] boss ink_warden fight starts (attempt 2)
[246.0s ink_vault] player died
[266.7s ink_vault] boss ink_warden fight starts (attempt 3)
```

## Seed 1, mid skill: won

5:08 of play, 3 deaths, 435 damage taken, 44 kills, quests done: rescue_scribes. Trace: traces/mid-s1.jsonl (613 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Quillby Town (quillby_town) | 6.8 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 27 | 0 | 0 | 0 |
| Drowned Stacks (drowned_stacks) | 29.2 | 0 | 0 | 0 |
| Ink Vault (ink_vault) | 244.8 | 435 | 435 | 3 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | true | 37.7 | 36 | 2 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 1:57 | region ink_vault (combat_room beat) at x 8.6, y 31.6 | enemy:bound_tome | Talk to Wren in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |
| 2:09 | region ink_vault (combat_room beat) at x 11.3, y 32.4 | enemy:bound_tome | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |
| 4:05 | region ink_vault (boss beat) at x 68.5, y 16.6 | projectile:ink_warden (ink_warden) | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |

## Seed 1, high skill: won

4:11 of play, 1 deaths, 215 damage taken, 31 kills, quests done: rescue_scribes. Trace: traces/high-s1.jsonl (497 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Quillby Town (quillby_town) | 6.8 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 25.8 | 0 | 0 | 0 |
| Drowned Stacks (drowned_stacks) | 29.5 | 0 | 0 | 0 |
| Ink Vault (ink_vault) | 188.2 | 215 | 215 | 1 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | true | 47.1 | 43 | 2 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:48 | region ink_vault (boss beat) at x 69.7, y 39.7 | enemy:inkling | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |

## Seed 2, low skill: lost

4:10 of play, 4 deaths, 489 damage taken, 25 kills, quests done: none. Trace: traces/low-s2.jsonl (496 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Quillby Town (quillby_town) | 7.1 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 30.6 | 12 | 12 | 0 |
| Drowned Stacks (drowned_stacks) | 30.9 | 0 | 0 | 0 |
| Ink Vault (ink_vault) | 180.8 | 477 | 477 | 4 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | false | 31 | 100 | 3 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 1:39 | region ink_vault (combat_room beat) at x 95.7, y 49.1 | enemy:bound_tome | Defeat an Archive Golem in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |
| 1:57 | region ink_vault (combat_room beat) at x 97.5, y 44.7 | enemy:shelf_lurker | Defeat an Archive Golem in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |
| 3:30 | region ink_vault (boss beat) at x 51.7, y 19.8 | enemy:inkling | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |
| 4:05 | region ink_vault (boss beat) at x 51.7, y 10.3 | enemy:inkling | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |

**Stuck** in region ink_vault at x 56.4, y 8.9 (ink_vault at 56.4,8.9) on "rescue_scribes stage 6: Defeat the Ink Warden in Warden's Vault: defeat ink_warden": gave up on boss ink_warden after 2 failed attempts

Last decision-log lines:

```
[0.0s quillby_town] quest rescue_scribes started: Talk to Maren in Quillby Town.
[0.0s quillby_town] task talk: talk to maren
[1.6s quillby_town] quest rescue_scribes advanced: Talk to Pell at Pell's Alcove in the Upper Stacks. Take the north exit from Quillby Town.
[1.7s quillby_town] task talk: talk to pell
[7.2s upper_stacks] area quillby_town -> upper_stacks
[34.4s upper_stacks] quest rescue_scribes advanced: Talk to Ivo in the Drowned Stacks. Take the north exit from the Upper Stacks.
[34.5s upper_stacks] task talk: talk to ivo
[37.9s drowned_stacks] area upper_stacks -> drowned_stacks
[65.2s drowned_stacks] quest rescue_scribes advanced: Defeat an Archive Golem in the Ink Vault. Take the north exit from the Drowned Stacks.
[65.2s drowned_stacks] task hunt: defeat 1 archive_golem
[68.8s ink_vault] area drowned_stacks -> ink_vault
[99.3s ink_vault] player died
[116.8s ink_vault] player died
[136.3s ink_vault] quest rescue_scribes advanced: Talk to Wren in the Ink Vault.
[136.3s ink_vault] task talk: talk to wren
[142.9s ink_vault] quest rescue_scribes advanced: Defeat the Ink Warden in the Ink Vault.
[143.0s ink_vault] task boss: defeat ink_warden
[185.2s ink_vault] boss ink_warden fight starts (attempt 1)
[210.0s ink_vault] player died
[214.3s ink_vault] boss ink_warden fight starts (attempt 2)
[245.3s ink_vault] player died
[249.7s ink_vault] boss ink_warden fight starts (attempt 3)
```

## Seed 2, mid skill: won

3:48 of play, 2 deaths, 329 damage taken, 22 kills, quests done: rescue_scribes. Trace: traces/mid-s2.jsonl (453 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Quillby Town (quillby_town) | 7.1 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 30.8 | 6 | 6 | 0 |
| Drowned Stacks (drowned_stacks) | 29.8 | 18 | 18 | 0 |
| Ink Vault (ink_vault) | 160.2 | 305 | 305 | 2 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | true | 39.2 | 30 | 1 |

Deaths:

| t | where | nearest threat when last hurt | doing | death text |
|---|---|---|---|---|
| 2:21 | region ink_vault (miniboss beat) at x 98.5, y 20.9 | enemy:bound_tome | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |
| 2:38 | region ink_vault (miniboss beat) at x 98.4, y 23.2 | enemy:bound_tome | Defeat the Ink Warden in the Ink Vault. | The Ink Warden overwhelmed you. Break the Ink Pylons to stop its shield, then strike while it is open. |

## Seed 2, high skill: won

2:50 of play, 0 deaths, 185 damage taken, 29 kills, quests done: rescue_scribes. Trace: traces/high-s2.jsonl (337 points).

Regions in the order first entered:

| region | seconds | damage | % of max hp | deaths |
|---|---|---|---|---|
| Quillby Town (quillby_town) | 7.1 | 0 | 0 | 0 |
| Upper Stacks (upper_stacks) | 27.5 | 0 | 0 | 0 |
| Drowned Stacks (drowned_stacks) | 25.4 | 0 | 0 | 0 |
| Ink Vault (ink_vault) | 109.9 | 185 | 185 | 0 |

Bosses:

| boss | won | seconds | hp lost % | attempts |
|---|---|---|---|---|
| Ink Warden (ink_warden) | true | 44.1 | 38 | 1 |

