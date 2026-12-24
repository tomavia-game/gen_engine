# Bot play: Raft Home

open world (survival). Game -, job -, play-page seed 1234, balance {"magmaw.hp":0.76,"magmaw.damage":0.28}. Story missions chained in story order, then side missions and activities from their starts. Wall cap 180s per mission.

Plan: a winning path exists (paced search), 16 steps; missions on the plan: tools_from_driftwood, roof_before_dark, supper_at_tamos_hut, stone_for_a_pick, break_the_vine_seal, nell_in_the_dark, the_iron_vein, break_the_basalt, key_of_sunstone, the_sail_of_magmaw.

**Headline:** story 10/10 missions passed, the whole chain in one go; side 3/3 passed. Deaths: 0. Traffic: no driven cars sampled.

## Missions

`from`: chain = continued from the mission before; plan = the solver's planned start beside the giver; derived = a side mission started from the first story start that holds what it requires. Stages seen: the stages the bot saw active; a stage missing from a passed mission passed the tick it began (its objective already held).

| mission | kind | from | outcome | sim time / cap | cpu ms | retries | deaths | drove s | stages seen | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| tools_from_driftwood | story | plan | done | 17s / 360s | 1338 | 0 | 0 | 0 | 1,2 of 2 |  |
| roof_before_dark | story | chain | done | 69.4s / 360s | 2224 | 0 | 0 | 0 | 1,2,3,4 of 4 |  |
| supper_at_tamos_hut | story | chain | done | 26.4s / 300s | 1138 | 0 | 0 | 0 | 1,2,3 of 4 |  |
| stone_for_a_pick | story | chain | done | 31.5s / 360s | 1507 | 0 | 0 | 0 | 1,2,3 of 4 |  |
| break_the_vine_seal | story | chain | done | 193.7s / 300s | 8511 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| nell_in_the_dark | story | chain | done | 93.5s / 300s | 6230 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| the_iron_vein | story | chain | done | 191.9s / 360s | 4414 | 0 | 0 | 0 | 1,2,3,4,5 of 5 |  |
| break_the_basalt | story | chain | done | 111.4s / 300s | 2631 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| key_of_sunstone | story | chain | done | 162s / 360s | 3944 | 0 | 0 | 0 | 1,2,3,5 of 5 |  |
| the_sail_of_magmaw | finale | chain | done | 225.3s / 420s | 12314 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| a1_lagoon_fishing | activity | derived | done | 31s / 240s | 1976 | 0 | 0 | 0 | 1 of 1 |  |
| a2_turtle_friend | side | derived | done | 34.9s / 300s | 1051 | 0 | 0 | 0 | 1 of 1 |  |
| a3_lagoon_stashes | side | derived | done | 6.2s / 300s | 216 | 0 | 0 | 0 | 1,2 of 2 |  |

## Survival ladder

From a fresh start through the story until every tool tier is held: **done** after 597.7s (28257 ms wall). Tiers wood_pick > stone_pick > iron_pick; reached wood_pick at 5.9s, stone_pick at 145.7s, iron_pick at 597.7s; missions passed on the way: tools_from_driftwood, roof_before_dark, supper_at_tamos_hut, stone_for_a_pick, break_the_vine_seal, nell_in_the_dark.

## Each mission

### Tools from Driftwood (tools_from_driftwood, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0.1 | Chop 4 Logs on Wreck Beach. | 0 |
| 2/2 | 2.7 | Mine 2 Stone on the Ash Slopes. | 0 |

States: states/tools_from_driftwood.json, states/tools_from_driftwood-1.json, states/tools_from_driftwood-2.json

### Roof Before Dark (roof_before_dark, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 9.6 | Place 6 blocks at Driftwood Camp. | 0 |
| 2/4 | 18 | Make a Campfire. | 0 |
| 3/4 | 18 | Survive for 40 seconds. | 0 |
| 4/4 | 58 | Defeat 4 Night Crabs on Wreck Beach (0 of 4). | 0 |

States: states/roof_before_dark.json, states/roof_before_dark-1.json, states/roof_before_dark-2.json, states/roof_before_dark-3.json, states/roof_before_dark-4.json

### Supper at Tamo's Hut (supper_at_tamos_hut, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 4.4 | Reach Tamo's Hut in the Palm Jungle. | 0 |
| 2/4 | 16.6 | Talk to Tamo in Tamo's Hut in the Palm Jungle. | 0 |
| 3/4 | 18 | Defeat a Wild Boar. | 0 |

Stages never seen active: 4 (each passed the tick it began: its objective already held).

States: states/supper_at_tamos_hut.json, states/supper_at_tamos_hut-1.json, states/supper_at_tamos_hut-2.json, states/supper_at_tamos_hut-3.json

### Stone for a Pick (stone_for_a_pick, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 7.7 | Reach Rock Quarry in the Palm Jungle. Leave Tamo's Hut. | 0 |
| 2/4 | 12.7 | Mine 4 Stone in the Palm Jungle. | 0 |
| 3/4 | 15.3 | Make a Stone Pick at your Workbench. You need 1 more Plank. | 0 |

Stages never seen active: 4 (each passed the tick it began: its objective already held).

States: states/stone_for_a_pick.json, states/stone_for_a_pick-1.json, states/stone_for_a_pick-2.json, states/stone_for_a_pick-3.json

### Break the Vine Seal (break_the_vine_seal, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 13.4 | Reach the Temple Steps in the Vine Temple. Leave Tamo's Hut. | 0 |
| 2/3 | 167.1 | Reach the Palm Jungle. | 0 |
| 3/3 | 176.4 | Talk to Tamo in Tamo's Hut in the Palm Jungle and make your choice. | 0 |

States: states/break_the_vine_seal.json, states/break_the_vine_seal-1.json, states/break_the_vine_seal-2.json, states/break_the_vine_seal-3.json

### Nell in the Dark (nell_in_the_dark, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 13.7 | Talk to Nell at the Temple Steps in the Vine Temple. | 0 |
| 2/3 | 51 | Defeat 2 Vine Snappers in the Vine Temple (0 of 2). | 0 |
| 3/3 | 51 | Take Nell to Driftwood Camp on Wreck Beach. | 0 |

States: states/nell_in_the_dark.json, states/nell_in_the_dark-1.json, states/nell_in_the_dark-2.json, states/nell_in_the_dark-3.json

### The Iron Vein (the_iron_vein, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/5 | 0.2 | Reach Iron Vein Hall in the Vine Temple. | 0 |
| 2/5 | 36.2 | Defeat a Stone Guardian in the Vine Temple. | 0 |
| 3/5 | 36.9 | Mine 3 Iron Ore in the Vine Temple. | 0 |
| 4/5 | 39 | Make an Iron Pick at an Anvil. You need 3 more Iron Ingots. | 0 |
| 5/5 | 150.9 | Collect 2 Raft Parts on the Ash Slopes (1 of 2). | 0 |

States: states/the_iron_vein.json, states/the_iron_vein-1.json, states/the_iron_vein-2.json, states/the_iron_vein-3.json, states/the_iron_vein-4.json, states/the_iron_vein-5.json

### Break the Basalt (break_the_basalt, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 40.6 | Reach the Vine Temple. | 0 |
| 2/3 | 68.5 | Reach Sunstone Ridge on the Ash Slopes. | 0 |
| 3/3 | 111.1 | Talk to Ember at Sunstone Ridge on the Ash Slopes. | 0 |

States: states/break_the_basalt.json, states/break_the_basalt-1.json, states/break_the_basalt-2.json, states/break_the_basalt-3.json

### Key of Sunstone (key_of_sunstone, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/5 | 0.1 | Mine 3 Sunstone on the Ash Slopes. | 0 |
| 2/5 | 8 | Defeat 3 Lava Toads on the Ash Slopes (0 of 3). | 0 |
| 3/5 | 16.6 | Make the Crater Key at your Anvil. You need 2 more Iron Ingots. | 0 |
| 5/5 | 88.4 | Reach the Crater Gate on the Ash Slopes. | 0 |

Stages never seen active: 4 (each passed the tick it began: its objective already held).

States: states/key_of_sunstone.json, states/key_of_sunstone-1.json, states/key_of_sunstone-2.json, states/key_of_sunstone-3.json, states/key_of_sunstone-5.json

### The Sail of Magmaw (the_sail_of_magmaw, finale): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Reach Lava Ring in the south of the Fire Crater. Its entrance is on the Ash Slopes. | 0 |
| 2/3 | 118 | Defeat Magmaw in the Fire Crater. | 0 |
| 3/3 | 148.9 | Talk to Dax at Boar Wallow in the Palm Jungle. Go back outside. | 0 |

States: states/the_sail_of_magmaw.json, states/the_sail_of_magmaw-1.json, states/the_sail_of_magmaw-2.json

### Lagoon Fishing (a1_lagoon_fishing, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/1 | 0 | Collect 2 Cooked Fish (0 of 2). Buy a Cooked Fish from Tamo in Tamo's Hut in the Palm Jungle for 20 Shells. | 0 |

States: states/a1_lagoon_fishing.json, states/a1_lagoon_fishing-1.json

### Turtle Friend (a2_turtle_friend, side): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/1 | 0.1 | Tame a Sea Turtle on Wreck Beach: feed it Cooked Fish 2 times. | 0 |

States: states/a2_turtle_friend.json, states/a2_turtle_friend-1.json

### Lagoon Stashes (a3_lagoon_stashes, side): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0.1 | Talk to Ike at the Lagoon Pier on Wreck Beach. | 0 |
| 2/2 | 0.5 | Pick up the Gold Shells on Wreck Beach (0 of 2). | 0 |

States: states/a3_lagoon_stashes.json, states/a3_lagoon_stashes-1.json, states/a3_lagoon_stashes-2.json

## Loading a state in the real player

See the header of scripts/study/botplay.ts. In short, on the game's play page:

```
const p = document.querySelector('[data-gen-player]').__genPlayer;
const st = /* states/<file>.json */;
p.sim.load(st.sim);
p.loaded();
```

