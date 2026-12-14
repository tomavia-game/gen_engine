# Straw Sentinel (`pumpkin-watch`, round A)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/k292gzkv8j4x2zzn` (unpublished: opens in the creator's browser only) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/k292gzkv8j4x2zzn/draft/103f40869c/bundle.json` |
| Job / game / seed | `tut2ut9p6t2ezr7w` / `k292gzkv8j4x2zzn` / `1019838583` |
| Kind | top view, 2D render, regional, one `top_arena` region (farm biome), sheet genre `survivor_arena`, no camera choice (2D) |
| Made | 2026-12-14, 07:04:07 to 07:05:35 UTC, 89 s from start to done (85 s from the build's start), $0.79 (229,589 in, 15,619 out, 2 images: title card and the Stag) |
| Models | default |

## The request

**Prompt.** A survivor arena game. I am a scarecrow who has come alive to defend a pumpkin field through one long night. Crows, beetles and field rats come in bigger and bigger waves, my attacks fire by themselves, I pick one of three upgrades each time I level up, and the Harvest Moon Stag comes in the last wave.

**Sheet.** Intake summary: "A scarecrow that has come alive guards a pumpkin field through one long night, fending off waves of crows, beetles and field rats until a huge stag arrives at dawn." (Intake already dropped "Harvest Moon" from the stag's name.)

| Question | Intake preselected | Sent |
|---|---|---|
| view | top ("From above") | top |
| genre | survivor_arena ("Survive the horde: Your weapons fire on their own; level up and outlast waves of enemies.") | survivor_arena |
| length | standard ("An evening snack: about ten to fifteen minutes") | **quick** ("A quick game: about five to eight minutes: a coffee-break adventure.") |
| difficulty ("How tough should the waves get?") | standard ("Balanced challenge: A fair fight that most players can finish.") | standard |
| tone ("Should the night feel creepy or cheerful?") | spooky ("Creepy field at night: Lanterns in the dark, creaking fence posts and eerie sounds.") | spooky |
| notes | (empty) | (empty) |

Not offered: the config's `structure: arena`, `combat: hands_free` and `progression: level_ups` (the sheet asked neither combat nor progression for this prompt; the genre implies both, and the spec has an `auto_shot` weapon and a 13-upgrade draft).

18+: no themes found, not asked. Notes: none.

**Plan review.** Not used.

## How generation went

| Stage | Seconds | Notes shown to the creator |
|---|---|---|
| Reading your idea (intake) | 3.7 | |
| Designing the game (brief) | 18.1 | Designing the game |
| Planning the world (skeleton) | 11.8 | Building the world |
| Writing, casting and painting (fill) | 8.9 | Writing dialogue, encounters and text; Checking the game's text. Shown as running from 07:04:43 to the very end (as in cannery-row-17) |
| Choosing the art (assets) | 25.0 | Finding art (in parallel from 07:04:43) |
| Playtesting (verify) | about 10 | Checking the game (07:04:54); Playing the game (07:05:04) |
| Fixing what the playtest found (repair) | 11.9 | Fixing 2 problems (round 1); Playtested |
| Packaging (publish) | 25.1 | Final look (`needs_shots` for 26 s; no screenshots through the API, so the visual check was skipped) |

Spend by time: $0.12 after the brief, $0.50 after the skeleton, $0.79 by the end of fill.

`Job.changes`: empty. The build shipped with one verify warning, `balance.boss_window` ("After auto-balance (hp x1.46, damage x1.05) the fight with harvest_moon_stag is won in 45s at 15% of the player's health; the target is 40-120s and 30-70%."), and with the boss renamed by the protected-names pass (pumpkin-watch-05); neither was told to the creator.

What of the prompt did not arrive: the waves as the body of the game and the level-ups (pumpkin-watch-01); the Stag in the last wave (pumpkin-watch-02); anything to defend (pumpkin-watch-03); the scarecrow, the pumpkins and the crows on screen (pumpkin-watch-04); the Stag's name (pumpkin-watch-05).

## What was asked against what was made

| Asked | Made | Verdict |
|---|---|---|
| Survivor arena | One `top_arena` region: a yard at the south edge (Old Tobin, the pumpkins, chests, a campfire) and a 3-wide door into the arena room, 9 timed waves of 35 s | has it in the spec; in play one wave (pumpkin-watch-01) |
| I am a scarecrow come alive | Hollis, "straw scarecrow, burlap sack head with stitched grin, patched brown coat" | drawn as a human farm girl (pumpkin-watch-04) |
| Defend a pumpkin field | Three "Lantern Pumpkin" objects of type `pylon` in the yard beside the start; no defend objective; nothing attacks them | lacks it (pumpkin-watch-03); drawn as stone obelisks, no pumpkin anywhere (pumpkin-watch-04) |
| Through one long night | Region lighting `dark`, fireflies, "spooky" UI and eerie sound kit; a rule switches to `night` after wave 5 | has it in the spec (to judge in part 2) |
| Crows, beetles and field rats | Field Rat, Night Crow, Bore Beetle, Plough Beetle, plus Gourd Mite and Crow Nest | has them; the crow is a gargoyle, the nest a beehive (pumpkin-watch-04); crows first appear in wave 5 |
| Bigger and bigger waves | 3, 4, 4, 5, 5, 6, 6, 7, 7 enemies (47 in all) | weaker (pumpkin-watch-10) |
| Attacks fire by themselves | Straw Darts (`auto_shot`), Sickle Whirl (`orbit`), Ember Husk (`aura`) | has it; the two extra weapons lie in chests at the start (pumpkin-watch-07) |
| Pick one of three upgrades at each level-up | `progression.xp: true`, a draft of 13 distinct upgrades, all with implemented stats (more darts, pierce, attack speed, damage, area, lifesteal, regen, armour, health, speed, crit, pickup range, XP gain) | has it, but the shipped game ends before the first level-up (pumpkin-watch-01); Moon Seeds do nothing (pumpkin-watch-08) |
| The Harvest Moon Stag in the last wave | A two-phase stag boss, a fine generated sprite, named "Thiadoth Vetreir Stag" | the stag is a stag; the name is gibberish (pumpkin-watch-05); it is in the arena from the start, not the last wave (pumpkin-watch-02) |
| Quick (five to eight minutes) | `meta.minutes: 7`; the bot wins in 0:47 to 1:50 | lacks it (pumpkin-watch-01) |
| Standard difficulty | No death in nine bot runs; the build's own check says the boss is too easy | weaker (pumpkin-watch-09) |
| Spooky | Spooky UI theme, eerie sfx, dark lighting, a title card with a moon and glowing pumpkins | has it in the spec |

## Playthrough

### In Node with the bots

Source: `study-runs/a/pumpkin-watch/botplay.md` (play-page seed 1019838583, bundle balance `harvest_moon_stag.hp x1.46, damage x1.05`), plus an event replay of the mid run and a replay with Old Tobin's `advance_quest` removed.

| Seed | Low | Mid | High |
|---|---|---|---|
| 1019838583 (play page) | won 0:48, 0 deaths, 83 damage; Stag 45.4 s, 83% lost | won 0:47, 0 deaths, 30 damage; Stag 44.8 s, 30% lost | won 0:49, 0 deaths; Stag 47.1 s, 34% lost |
| 1 | won 1:15; Stag 90% lost | won 1:12; Stag 15% lost | won 1:50; Stag 45% lost |
| 2 | won 0:52; Stag 30% lost | won 0:55; Stag 34% lost | won 0:55; Stag 0% lost |

The mid run on the play page, beat by beat:

| Sim time | What happened |
|---|---|
| 0.6 s | Talk to Old Tobin. In one tick: stage 1 passes (toast "Guard the Lantern Pumpkins. Waves are coming."), his first node's `advance_quest` passes stage 2 "Survive 5 waves" (banner "The night deepens. Crow Nests rise."), the tracker reads "Survive 1 wave in Pumpkin Field." |
| 2.4 s | Into the arena: the Stag's intro and banner "Thiadoth Vetreir Stag, Lord of the Last Furrow". The boss is already standing in the arena (37.5,21.5). |
| 3.9 s | Wave 1 of 9 starts (3 enemies); hint "The Straw Darts fires at the nearest enemy on its own." |
| 11.7 s | Wave 1 cleared: stage 3 passes, banner "The Thiadoth Vetreir Stag arrives. Dodge its charges." (it arrived 9 s earlier). |
| 15.2 s | Wave 2 starts while the Stag fights. |
| 26.8 s | Stag enraged (phase 2). |
| 47.1 s | Stag defeated, quest done, win. Hollis is level 1 (18 of 20 XP), holds 1 Moon Seed, only the Straw Darts. |

No level-up, no draft, no Sickle Whirl, Crow Charm or Ember Husk from the waves, no darkening at wave 5.

**As written** (Old Tobin's `advance_quest` removed), play-page seed: low won in 2:17 (83 kills, 0 deaths), mid 2:25 (81 kills, 0 deaths), high 2:29. Mid run: the Stag still appears at 2.3 s and dies at 47 s during wave 2; level-ups at 52 s (Light Feet), 79 s (Wide Harvest) and 108 s (Extra Dart); stage 2 ends after wave 6 at 130 s, stage 3 after wave 7 at 145 s, and stage 4 "Defeat the Stag" passes at once (it is long dead): the win comes at wave 7 of 9, 2:25 against the five to eight minutes asked.

### In the real player

**TODO (part 2):** not played yet. `scripts/study/play-live.mjs` is still being built; this section is written when it is ready. What to look at, in order:

1. Title card and briefing (the name "Thiadoth Vetreir Stag" in the goal and the first intro line).
2. The yard: the scarecrow (farm girl sprite) beside Old Tobin (farmer), the three "Lantern Pumpkins" (stone pylons), the three chests with the wave rewards, the campfire, the sign; whether a person opens the chests and gets every weapon in the first ten seconds.
3. The first conversation and the tracker skipping to "Survive 1 wave".
4. Entering the arena: the Stag already there; whether the arena door seals; how the boss and wave 1 read together; whether "Survive 1 wave" and "Defeat the Stag" make sense to a person while both are on screen.
5. Darkness: how much a person can see with `dark` lighting and no light ability; the wave 5 switch to `night`, if it is reached; whether the Lantern Pumpkins glow.
6. Load `states/start.json` with the quest at stage 2 and play the waves as written: wave sizes, the level-up draft (three real choices, readable cards), the wave 3, 4 and 6 rewards against the chest copies, the fake "Plough Beetle smashed a Lantern Pumpkin" toast at wave 5.
7. A death: what happens (respawn at the Harvest Fire; the lose text about pumpkins going dark never shows?).
8. The Stag's attacks and telegraphs (charge, ring, slam), the enrage banner, the win card.
9. Console errors, HUD overlaps, the spooky UI theme, the eerie sound kit.

## Issues

Severity: **blocker** (cannot finish, or the game is not what was asked for at all), **major** (a person would likely stop, or a main promise is broken), **minor** (noticed, worked around), **polish**.
Area: sim, worldgen, verify, pipeline, runtime, assets, web, server.

### pumpkin-watch-01: Old Tobin's greeting skips "Survive 5 waves": the game is one wave and a boss, won in 47 seconds, before the first level-up
- **GitHub:** [#35](https://github.com/tomavia-game/gen_engine/issues/35)
- **Severity / area:** blocker / pipeline (with verify); same cause as drowned-archive-01
- **Evidence:** quest `guard_the_field` stages: talk old_tobin, survive 5, survive 1 (text "Survive 9 waves"), defeat harvest_moon_stag; reward `win`. Old Tobin's `first` node carries `{ do: "advance_quest", ref: "guard_the_field" }`. Event replay (mid, play-page seed): at 0.6 s stage 1 and stage 2 pass in the same tick; wave 1 cleared at 11.7 s passes stage 3; the Stag dies at 47.1 s and the game is won. Player at the end: level 1, 18 of 20 XP, Straw Darts only. botplay: 9 of 9 won in 0:47 to 1:50, no death. A survivor arena whose waves and level-up draft are the whole point ends before either is seen.
- **Reproduce:** game `k292gzkv8j4x2zzn`, seed 1019838583, `states/start.json`; talk to Old Tobin (33.5,63.5) and read the tracker.
- **Expected:** talking to Tobin passes stage 1 only; the waves run their course before the boss stage.
- **First guess at the cause:** as drowned-archive-01: the model put `advance_quest` on the first node of the conversation its own talk stage names; the talk objective and the action each complete a stage (`packages/sim/src/logic/quests.ts` `updateQuests`, `completeStage`; `advance_quest` in `packages/sim/src/logic/index.ts`); compile keeps the action (confirmed in code and trace).
- **Why the build did not catch it:** the solver and the bot treat the skip as a legal path; no verify code flags a survive stage completed by an action rather than by waves, or a game won before any level-up in a game with a draft; nothing compares the bot's 47 s with `meta.minutes: 7`.

### pumpkin-watch-02: The Stag is in the arena from the start, not in the last wave; it is fought during wave 1 and 2, and even as written the game ends at wave 7 of 9
- **GitHub:** [#68](https://github.com/tomavia-game/gen_engine/issues/68)
- **Severity / area:** major / worldgen (with pipeline)
- **Evidence:** world: `boss harvest_moon_stag` spawned at 37.5,21.5 in room `arena_3`, the same room as all 47 dormant wave enemies (`w1_e1` ... `w9_*`). Boss intro at 2.4 s, before wave 1 starts (3.9 s). Every bot run fights it during the first waves (boss fight 43 to 53 s of a 47 to 110 s game). As written (pumpkin-watch-01 removed): the Stag dies at 47 s during wave 2, the waves go on, stage 3 ends with wave 7 and stage 4 "Defeat the Stag at the Moon Stone Circle" passes the tick it begins, so the win comes at wave 7 of 9 with waves 8 and 9 never played. The stage 3 banner "The Thiadoth Vetreir Stag arrives. Dodge its charges." plays after it has been fighting for 9 s (or 98 s after it died, as written). The brief's own checklist line "The Stag arrives after the last wave as the final boss" passes as `has_boss`. The Moon Stone Circle, where the stage says to fight it, is a grain silo in the yard, not the arena (pumpkin-watch-04).
- **Reproduce:** `states/start.json`, walk north through the arena door (37.5,56.5).
- **Expected:** the boss appears when its stage begins, after the last wave (the prompt and the brief both say so), at the place the stage names.
- **First guess at the cause:** `packages/worldgen/src/top/arena.ts` puts every fight beat (`waves`, `boss`) into the one arena room, and the boss spawns as a live boss in that room; there is no "dormant until stage N" for a regional boss the way wave enemies are dormant until their wave. The model's beats list `waves` then `boss` in order, which the arena layout does not turn into a sequence.
- **Why the build did not catch it:** the bot wins; no check compares when a boss is met with the stage that names it, or flags a defeat stage that is already complete when it begins.

### pumpkin-watch-03: There is nothing to defend: the Lantern Pumpkins are pylons nothing attacks, the game cannot be lost, and a toast says a beetle smashed a pumpkin whatever happens
- **GitHub:** [#50](https://github.com/tomavia-game/gen_engine/issues/50), [#69](https://github.com/tomavia-game/gen_engine/issues/69)
- **Severity / area:** major / pipeline (with sim)
- **Evidence:** objects `lantern_pumpkin_west/east/north`, type `pylon` ("A destructible object tied to a boss shield phase or a defend objective"), placed in the yard at y 64.5 beside the start, outside the arena where the waves are; no quest stage is `defend`; the Stag has no `shield_phase`. `lose: { death: "respawn" }`, no time limit: a death respawns at the Harvest Fire and nothing else can end the game, yet the lose text reads "The Lantern Pumpkins went dark and the night closed in before dawn." Rule `pumpkin_lost_darkness` on `wave_cleared` n 5: toast "The Plough Beetle smashed a Lantern Pumpkin. The field is darker. Guard the rest." and `set_lighting night`, scripted, with no pumpkin touched; and `night` ("dark blue ambience") is lighter than the region's starting `dark` ("near black"), so "darker" is likely brighter (guess, part 2). Text everywhere promises the defence: goal "keep the Lantern Pumpkins safe until dawn", sign "Guard the 3 Lantern Pumpkins", Tobin "If a Lantern Pumpkin falls, the field goes dark", the brief's twist "guard them, because when they fall the night closes in".
- **Reproduce:** `states/start.json`; stand by the pumpkins through a wave; die once.
- **Expected:** the pumpkins can be attacked and lost (a `defend` stage, or enemies that go for them), with a real consequence, as the prompt ("defend a pumpkin field") and the brief say; or text that does not promise it.
- **First guess at the cause:** the model wrote the pumpkins as objects and the darkening as a scripted rule, but no objective uses them; the arena layout places objects as calm beats in the yard (`packages/worldgen/src/top/arena.ts`), away from the fight; `defend` in a waves game exists in the vocabulary but nothing in compile turns "guard the X" in the brief into one. Verify's `quest.defend_unthreatened` looks at defend stages only.
- **Why the build did not catch it:** the brief's checklist has no line for the defence (its twist is prose); `plainTextIssues` does not compare a lose text with the lose rule; no check for rules whose toast describes an event the rule does not cause.

### pumpkin-watch-04: The scarecrow is a farm girl, the pumpkins are stone obelisks, the crows are gargoyles: the field has no pumpkin and no scarecrow in it
- **GitHub:** [#55](https://github.com/tomavia-game/gen_engine/issues/55), [#58](https://github.com/tomavia-game/gen_engine/issues/58), [#60](https://github.com/tomavia-game/gen_engine/issues/60), [#61](https://github.com/tomavia-game/gen_engine/issues/61), [#63](https://github.com/tomavia-game/gen_engine/issues/63)
- **Severity / area:** major / pipeline (asset choice; assets for the missing scarecrow and crow)
- **Evidence:** ![art](img/pumpkin-watch-01-art.webp) Hollis ("straw scarecrow, burlap sack head with stitched grin, patched brown coat, tattered straw hat, glowing orange eyes") = `chr_farm_girl`, a red-haired girl in overalls with a pitchfork (text score 6.6, so not flagged); Old Tobin ("ghostly lantern on a crooked wooden pole, faded green farmer's cap") = `npc_farmer`, an old man in a straw hat with a pitchfork: player and mentor look like grandchild and grandfather. Lantern Pumpkins = `obj_pylon_wood`, a stone obelisk with a blue crystal; landmark Lantern Pumpkins = `prop_farm_barn_lantern`; the farm props are cabbage rows, carrots and apple trees: no pumpkin is drawn anywhere, although the library holds `prop_farm_pumpkin_vine`, `prop_haunted_big_pumpkin`, `prop_autumn_woods_pumpkin_lantern` and `prop_farm_scarecrow`. Night Crow = `enm_gargoyle` (purple stone gargoyle; flagged poor, 1.3), Crow Nest = `enm_beehive_nest` (a beehive with bees), Gourd Mite = `enm_cherry_bomb` (a frosted cherry bomb), Bore Beetle and Plough Beetle the same `enm_acorn_beetle` (hue -10 for the brute). Moon Stone Circle ("ring of tall grey standing stones") = `prop_farm_grain_silo`. Straw Darts = `wpn_crossbow` firing `prj_fire_arrow`; Sickle Whirl = `wpn_bone_wand`, item icon an iron sword; Ember Husk item = a sack of gold corn; the Stag's shot = a bone. The generated Stag (pale stag, glowing antlers) is exactly right. Title card ![title](img/pumpkin-watch-00-titlecard.webp): a human farm girl with a pitchfork defends glowing pumpkins against a horde of scarecrows, under a moon with the stag: the picture inverts the premise (the scarecrows are the enemy).
- **Reproduce:** `assets.json` slots `player`, `npc:old_tobin`, `object:lantern_pumpkin_*`, `enemy:*`, `landmark:*`, `weapon:*`, `proj:*`.
- **Expected:** a scarecrow hero (generated: the second image went to the Stag, the player should outrank it or the budget allow both), pumpkins that look like pumpkins, a crow that is a crow.
- **First guess at the cause:** the library has no scarecrow character and no crow enemy; `rankPool` (`packages/pipeline/src/assets/offline.ts`) rates the farm girl on "straw hat, patched" and does not see that "scarecrow" is the noun; object slots rank only assets of the object's role (`prefer: [o.type]` in `packages/pipeline/src/assets/slots.ts`), so a `pylon` can only be a pylon picture and never a pumpkin prop; the farm biome's prop set has no pumpkin; the title card is drawn around the chosen player sprite (as in drowned-archive-07 and cannery-row), so the human hero turns the scarecrows into enemies.
- **Why the build did not catch it:** the player's text score is above the poor line; inspect's four poor flags are not a build check; the visual check was skipped.

### pumpkin-watch-05: "Harvest Moon Stag" became "Thiadoth Vetreir Stag" in the title-screen goal, the intro, every banner and the tracker
- **GitHub:** [#48](https://github.com/tomavia-game/gen_engine/issues/48), [#107](https://github.com/tomavia-game/gen_engine/issues/107)
- **Severity / area:** minor / pipeline
- **Evidence:** boss `harvest_moon_stag`, name "Thiadoth Vetreir Stag"; goal "Defeat the Thiadoth Vetreir Stag in Pumpkin Field..."; intro "The Thiadoth Vetreir Stag is coming to claim the harvest."; stage 4, sign, banners, enrage banner, win text. `Job.changes` empty. "Harvest Moon" is on the protected list in `packages/design/src/names.ts` (a farming game's title), and it is also the ordinary English name of the full moon of the harvest season, which is what the prompt meant.
- **Reproduce:** `inspect.md`, "Player-facing text".
- **Expected:** a name the creator recognises and a player can read aloud ("the Moon Stag", "the Harvest-Night Stag"), and a line in the changes when the creator's own name for something was replaced.
- **First guess at the cause:** `renameProtected` (`packages/pipeline/src/protected.ts`) replaces each word of a protected name with invented syllables (`inventName`), whatever the setting; a protected title that is also a common phrase gets the same treatment as a character name. Intake had already avoided it ("a huge stag"), but the brief or skeleton model used the prompt's name.
- **Why the build did not catch it:** the rename is logged as a fixed info issue (`names.protected`) and is not a creator change; `plainTextIssues` does not judge invented words.

### pumpkin-watch-06: Wave counts disagree: "Survive nine waves" in the tagline, the sign and stage 3; "Survive 1 wave" in the tracker; the game ends after wave 1 (shipped) or wave 7 (as written)
- **GitHub:** [#108](https://github.com/tomavia-game/gen_engine/issues/108)
- **Severity / area:** minor / pipeline
- **Evidence:** region `waves: { count: 9, seconds: 35 }`; stage 2 `survive n 5` ("Survive 5 waves in the Pumpkin Field"), stage 3 `survive n 1` with model text "Survive 9 waves in the Pumpkin Field", engine instruction "Survive 1 wave in Pumpkin Field."; tagline "Survive nine waves"; sign "Survive 9 waves, then face the Stag"; synopsis "through nine waves". The HUD's wave counter will read "of 9" (event `wave n 1 of 9`).
- **Reproduce:** `inspect.md` quest table; play past stage 2 as written.
- **Expected:** stage 2 plus stage 3 add up to the region's nine waves, and every line says nine.
- **First guess at the cause:** the model wrote stage 3 as "survive until wave 9" (n 9); `quest.survive_waves` (`packages/verify/src/waves.ts`, "each survive stage counts the waves cleared during it") reported 14 against 9 and the round 1 repair ("Fixing 2 problems") lowered n to 1 instead of 4 (guess); the text-wave check accepts "9" because 9 is a valid wave count of the region, and the stage line was not rewritten with its n.
- **Why the build did not catch it:** `text.wave_count` checks numbers against the region's count, not against the stage's own n.

### pumpkin-watch-07: The wave rewards are in chests beside the start: Sickle Whirl, Crow Charm and Ember Husk can be had in the first ten seconds
- **GitHub:** [#109](https://github.com/tomavia-game/gen_engine/issues/109)
- **Severity / area:** minor / pipeline (with worldgen)
- **Evidence:** world: chests at 37.5,62.5 (`sickle_whirl`), 39.5,62.5 (`crow_charm`), 43.5,62.5 (`ember_husk`), 2 to 10 tiles from Old Tobin at 33.5,63.5; region beats `treasure sickle_whirl`, `treasure crow_charm`, `treasure ember_husk`. The same three are also given by `wave_cleared` rules at waves 3, 4 and 6 with toasts "You got Sickle Whirl." and so on; item texts "You get it at wave 3", "at wave 4", "at wave 6".
- **Reproduce:** `states/start.json`; open the three chests by the barn.
- **Expected:** one source per reward, at the wave the text names, so the weapons arrive as the waves grow.
- **First guess at the cause:** the model wrote both treasure beats and wave rules for the same items; the arena layout places treasure beats as calm beats in the yard (`packages/worldgen/src/top/arena.ts`); verify does not flag an item given both by a chest and by a rule.
- **Why the build did not catch it:** two sources are not an error; nothing reads "You get it at wave 3" against the item's sources.

### pumpkin-watch-08: Moon Seeds do nothing: experience comes only from kills, so "pick up Moon Seeds to grow stronger", the Crow Charm and the Seed Sense upgrade are empty promises
- **GitHub:** [#50](https://github.com/tomavia-game/gen_engine/issues/50)
- **Severity / area:** minor / pipeline (with sim)
- **Evidence:** `progression.currency: moon_seed`, `progression.xp: true`; Moon Seed (currency) "Fills your level bar when you collect it ... Dropped by enemies"; no shop in the game. `grantXp` is called only from `onEnemyKilled` (`packages/sim/src/logic/progression.ts`); picking up a seed adds one to a currency nothing spends (the mid bot ends with 1 seed and 18 XP). Old Tobin: "Pick up Moon Seeds to grow stronger"; Crow Charm ("Pulls Moon Seeds toward you", ability `magnet`), upgrade Seed Sense ("Moon Seeds are drawn to you from farther away") act on that empty pickup.
- **Reproduce:** `states/start.json`; kill, collect seeds, watch the XP bar.
- **Expected:** XP pickups that fill the bar (the genre's usual loop, and what the text says), or text that says kills fill it and no seed items.
- **First guess at the cause:** the sim has no "currency is experience" mode, and the model described the genre's XP gems as a currency; compile does not check a currency that nothing spends.
- **Why the build did not catch it:** no check for a currency without a sink, or for item text claiming an effect the item kind does not have.

### pumpkin-watch-09: The build shipped a boss its own check calls too easy
- **GitHub:** [#52](https://github.com/tomavia-game/gen_engine/issues/52)
- **Severity / area:** minor / verify (with pipeline)
- **Evidence:** verify warning `balance.boss_window`: won in 45 s at 15% health lost after auto-balance (hp x1.46, damage x1.05), target 30 to 70%; hint "Raise harvest_moon_stag's attack power or speed." Shipped as is. botplay: mid loses 15 to 34% in 44 to 52 s, high 0 to 45%, no death in nine runs. The fight runs inside wave 1 and 2 (pumpkin-watch-02), so the balance measured a fight with wave enemies around.
- **Reproduce:** `states/boss-harvest_moon_stag.json` with the bundle balance.
- **Expected:** the balancer reaches its window (raise power or speed tiers when damage multipliers are not enough), or the job's report says the boss is easier than asked.
- **First guess at the cause:** `packages/verify/src/dynamic/balance.ts` steers only `hp` and `damage` multipliers within limits; when the window is not reached it warns and nothing in repair acts on the hint.
- **Why the build did not catch it:** it did, as a warning; warnings do not block or trigger a repair.

### pumpkin-watch-10: The "bigger and bigger waves" are 3 to 7 enemies each, 47 in the whole night
- **GitHub:** [#116](https://github.com/tomavia-game/gen_engine/issues/116)
- **Severity / area:** polish / worldgen
- **Evidence:** dormant wave spawns by wave: 3, 4, 4, 5, 5, 6, 6, 7, 7. Crows first appear in wave 5; the first Plough Beetle (the brute) in wave 2. As written, the mid bot clears a wave in 12 to 22 s of its 35 (wave 4: 82.8 to 97.5 s).
- **Reproduce:** `buildWorld(spec, 1019838583)`, count enemy spawns by the `w<n>_` prefix of their uid.
- **Expected:** a horde that grows (the genre's promise and the sheet's "outlast waves of enemies"), with the toughest kinds later.
- **First guess at the cause:** the `waves` beat in `packages/worldgen/src/top/beats.ts` sizes wave i as `min(8, 1 + count(2) + floor(i / 2))` and draws kinds by weight from wave 1.
- **Why the build did not catch it:** nothing measures a waves game's density.

## What worked well

- The design fits the prompt: a yard and an arena, nine timed waves, three automatic weapons of different kinds (darts, orbiting sickles, a burning aura), a draft of 13 upgrades that are all real stats, a two-phase stag with an enrage. As written, the level-ups come every 30 to 40 s and offer genuine choices.
- The generated Stag sprite is exactly the prompt's stag.
- Old Tobin's lines are clear and directive ("Crows, beetles and rats will come in waves.").
- The title card is a beautiful spooky harvest night (with the hero problem in pumpkin-watch-04).
- Fast and cheap: 89 s and $0.79.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | 3 / 3 / 3 on the play seed (9 of 9 over three seeds); as written 3 / 3 / 3 |
| Bot: simulated minutes to finish (mid) | 0.8 (0:47); as written 2:25 |
| Bot: falls (low / mid / high) | 0 / 0 / 0 (as written too) |
| Real player: sim minutes played, share reached without an injected jump | TODO (part 2) |
| Console errors / failed requests / HUD findings | TODO (part 2) |
| Issues: blocker / major / minor / polish | 1 / 3 / 5 / 1 (before part 2) |
