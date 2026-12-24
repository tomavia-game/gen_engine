# Bot play: Golden Hour Safari

open world (city). Game -, job -, play-page seed 9153, balance {}. Story missions chained in story order, then side missions and activities from their starts. Wall cap 180s per mission.

Plan: a winning path exists (paced search), 26 steps; missions on the plan: lions_at_lion_rock, tall_necks_at_tall_grove, birds_from_the_lookout, owls_at_night_camp, moyo_goes_home, the_trackers_rope, crowned_eagle, the_rhino_cave, eight_for_the_album, the_cover_shot.

**Headline:** story 10/10 missions passed, the whole chain in one go; side 2/2 passed. Deaths: 0. Traffic: 89% of 247 driven-car samples moving.

## Missions

`from`: chain = continued from the mission before; plan = the solver's planned start beside the giver; derived = a side mission started from the first story start that holds what it requires. Stages seen: the stages the bot saw active; a stage missing from a passed mission passed the tick it began (its objective already held).

| mission | kind | from | outcome | sim time / cap | cpu ms | retries | deaths | drove s | stages seen | stuck / note |
|---|---|---|---|---|---|---|---|---|---|---|
| lions_at_lion_rock | story | plan | done | 58.8s / 300s | 2828 | 0 | 0 | 37.6 | 1,2,3 of 3 |  |
| tall_necks_at_tall_grove | story | chain | done | 54.2s / 300s | 2619 | 0 | 0 | 43.2 | 1,2,3,4 of 4 |  |
| birds_from_the_lookout | story | chain | done | 58.4s / 300s | 1443 | 0 | 0 | 0 | 1,3 of 3 |  |
| owls_at_night_camp | story | chain | done | 34.9s / 300s | 668 | 0 | 0 | 15.9 | 1,2 of 3 |  |
| moyo_goes_home | story | chain | done | 73.2s / 300s | 1427 | 0 | 0 | 20 | 1,2,3 of 3 |  |
| the_trackers_rope | story | chain | done | 86.5s / 300s | 3330 | 0 | 0 | 36.6 | 1,2,3 of 3 |  |
| crowned_eagle | story | chain | done | 20.4s / 300s | 573 | 0 | 0 | 0 | 1,2,3 of 3 |  |
| the_rhino_cave | story | chain | done | 20.3s / 300s | 592 | 0 | 0 | 0 | 1,2 of 2 |  |
| eight_for_the_album | story | chain | done | 54.1s / 300s | 970 | 0 | 0 | 0 | 1,2 of 2 |  |
| the_cover_shot | finale | chain | done | 88.5s / 420s | 2446 | 0 | 0 | 0 | 1 of 2 |  |
| a1_savanna_sprint | activity | derived | done | 14.5s / 240s | 1465 | 0 | 0 | 10.3 | 1,2 of 2 |  |
| a3_sunset_album | activity | derived | done | 4.6s / 240s | 219 | 0 | 0 | 0 | 1 of 1 | NOTE: passed in 4.6s of play: check that it is not satisfied before the player does anything |

## Each mission

### Lions at Lion Rock (lions_at_lion_rock, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.2 | Drive to Lion Rock on the Waterhole Plains. Get in a car first. | 0 |
| 2/3 | 3.1 | Use the Tall Grove Photo Blind in the Acacia Forest. | 0 |
| 3/3 | 28.7 | Talk to Ranger Amara at Waterhole Camp on the Waterhole Plains. | 0 |

States: states/lions_at_lion_rock.json, states/lions_at_lion_rock-1.json, states/lions_at_lion_rock-2.json, states/lions_at_lion_rock-3.json

### Tall Necks at Tall Grove (tall_necks_at_tall_grove, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/4 | 0.1 | Talk to Ranger Amara at Waterhole Camp on the Waterhole Plains. | 0 |
| 2/4 | 0.5 | Drive to Tall Grove in the Acacia Forest. Get in a car first. | 0 |
| 3/4 | 24.8 | Use the Lion Rock Photo Blind on the Waterhole Plains. | 0 |
| 4/4 | 50.4 | Talk to Ranger Amara at Waterhole Camp on the Waterhole Plains. | 0 |

States: states/tall_necks_at_tall_grove.json, states/tall_necks_at_tall_grove-1.json, states/tall_necks_at_tall_grove-2.json, states/tall_necks_at_tall_grove-3.json, states/tall_necks_at_tall_grove-4.json

### Birds from the Lookout (birds_from_the_lookout, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 27.5 | Reach the Lookout Tower in the Acacia Forest. | 0 |
| 3/3 | 36.8 | Talk to Zuri at Tall Grove in the Acacia Forest. | 0 |

Stages never seen active: 2 (each passed the tick it began: its objective already held).

States: states/birds_from_the_lookout.json, states/birds_from_the_lookout-1.json, states/birds_from_the_lookout-3.json

### Owls at Night Camp (owls_at_night_camp, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Drive to Night Camp in the Riverbend Marsh. Get in a vehicle first. | 0 |
| 2/3 | 24.9 | Search the hidden stash in the Riverbend Marsh (0 of 2). | 0 |

Stages never seen active: 3 (each passed the tick it began: its objective already held).

States: states/owls_at_night_camp.json, states/owls_at_night_camp-1.json, states/owls_at_night_camp-2.json

### Moyo Goes Home (moyo_goes_home, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 32 | Talk to Moyo at Night Camp in the Riverbend Marsh. | 0 |
| 2/3 | 63.9 | Take Moyo to Elephant Pool in the Riverbend Marsh. | 0 |
| 3/3 | 67.2 | Talk to Ranger Tomas in Ranger Post in the Riverbend Marsh. | 0 |

States: states/moyo_goes_home.json, states/moyo_goes_home-1.json, states/moyo_goes_home-2.json, states/moyo_goes_home-3.json

### The Tracker's Rope (the_trackers_rope, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 40.8 | Drive to Ranger Post in the Riverbend Marsh. Get in a vehicle first. | 0 |
| 2/3 | 68.9 | Reach Rhino Cave on the Red Cliffs. | 0 |
| 3/3 | 83.3 | Talk to Baraka at Rhino Cave on the Red Cliffs. | 0 |

States: states/the_trackers_rope.json, states/the_trackers_rope-1.json, states/the_trackers_rope-2.json, states/the_trackers_rope-3.json

### Photograph the Crowned Eagle (crowned_eagle, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/3 | 0.1 | Pick up the Golden Feather on the Red Cliffs (0 of 2). | 0 |
| 2/3 | 13.4 | Use the Eagle Ledge Photo Blind on the Red Cliffs. | 0 |
| 3/3 | 20 | Talk to Vance Holt at Eagle Ledge on the Red Cliffs and make your choice. | 0 |

States: states/crowned_eagle.json, states/crowned_eagle-1.json, states/crowned_eagle-2.json, states/crowned_eagle-3.json

### Find the Rhino Map (the_rhino_cave, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 19.9 | Pick up the Rhino Map on the Red Cliffs. | 0 |
| 2/2 | 20.3 | Talk to Baraka at Rhino Cave on the Red Cliffs. | 0 |

States: states/the_rhino_cave.json, states/the_rhino_cave-1.json, states/the_rhino_cave-2.json

### Eight for the Album (eight_for_the_album, story): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 47 | Collect 2 Wildlife Photos on the Waterhole Plains (1 of 2). | 0 |
| 2/2 | 50.6 | Bring 2 Wildlife Photos to Ranger Amara at Waterhole Camp on the Waterhole Plains (0 of 2). | 0 |

States: states/eight_for_the_album.json, states/eight_for_the_album-1.json, states/eight_for_the_album-2.json

### The Cover Shot (the_cover_shot, finale): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 87.8 | Reach Rhino Wallow in the south of the Hidden Valley. | 0 |

Stages never seen active: 2 (each passed the tick it began: its objective already held).

States: states/the_cover_shot.json, states/the_cover_shot-1.json

### Savanna Sprint (a1_savanna_sprint, activity): done

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/2 | 0.5 | Race to checkpoint 1 of 5. | 0 |
| 2/2 | 10.5 | Talk to Editor Lena at Waterhole Camp on the Waterhole Plains. | 0 |

States: states/a1_savanna_sprint.json, states/a1_savanna_sprint-1.json, states/a1_savanna_sprint-2.json

### Sunset Album (a3_sunset_album, activity): done

Note: passed in 4.6s of play: check that it is not satisfied before the player does anything.

| stage | began at s | instruction | retries |
|---|---|---|---|
| 1/1 | 0.1 | Use the Lion Rock Photo Blind on the Waterhole Plains. | 0 |

States: states/a3_sunset_album.json, states/a3_sunset_album-1.json

## Loading a state in the real player

See the header of scripts/study/botplay.ts. In short, on the game's play page:

```
const p = document.querySelector('[data-gen-player]').__genPlayer;
const st = /* states/<file>.json */;
p.sim.load(st.sim);
p.loaded();
```

