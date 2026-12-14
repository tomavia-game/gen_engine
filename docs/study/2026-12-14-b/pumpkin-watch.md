# Straw Sentinel (`pumpkin-watch`, round B)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/jxkh2ypzuwx9u2r3` (published, v1) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/jxkh2ypzuwx9u2r3/v1/bundle.json` |
| Job / game / seed | `iwgprd7tzkm4bisy` / `jxkh2ypzuwx9u2r3` / `884243080` |
| Kind | top view, 2D render, regional: two `top_arena` regions (Pumpkin Patch with 8 waves, Stag Hill with the boss), sheet genre `survivor_arena` |
| Made | 2026-12-14, 13:10:15 to 13:12:16 UTC through the site's pages (Milestone 1 build), 113 s of build, $0.75 (224,686 in, 16,403 out, 1 image: the title card) |
| Models | default |
| Data | `docs/study/2026-12-14-b/data/pumpkin-watch/` (config, job, game, assets, timeline, bundle, `web/`, `botplay.md`, `inspect.md`, `live/` from stream D's share) |

## The request

**Prompt** (round A's, unchanged). A survivor arena game. I am a scarecrow who has come alive to defend a pumpkin field through one long night. Crows, beetles and field rats come in bigger and bigger waves, my attacks fire by themselves, I pick one of three upgrades each time I level up, and the Harvest Moon Stag comes in the last wave.

**Sheet.** Intake summary: "A scarecrow that has come alive defends a pumpkin field through one long night against growing waves of crows, beetles and rats, then faces a huge stag in the final wave." Sent: view top, survivor_arena, **quick** (preselected: standard), **standard difficulty**, spooky. Not offered: structure, combat, progression (implied by the genre). Controls: the WASD layout and, for touch, the stick on the right at medium size ("Stick on the right"). Model: default. 18+: not asked.

**Plan review.** Shown and approved as offered (round 0): Pumpkin Patch ("Survive 8 growing waves; each cleared wave lights a jack-o'-lantern"), Stag Hill ("Final duel under the Autumn Moon"), Hollow Jack, Granny Thistle, Pip the field mouse, 7 minutes. The config's two later revisions ("Make it nine waves, with the Harvest Moon Stag only in the last one."; "Let the beetles attack the pumpkins, and I lose if all the pumpkins are smashed.") had not been applied when this game was studied (v1; the page offers "3 of 3 edits left").

## How generation went

| Stage | Seconds | Notes shown to the creator |
|---|---|---|
| Reading your idea | 3.2 | |
| Designing the game (plan) | 29 until the plan was shown, then 0 | "Writing the plan"; "Building the plan you approved" |
| Planning the world | 11.9 | Building the world |
| Writing, casting and painting | 10.3 | Writing dialogue, encounters and text; Checking the game's text |
| Choosing the art | 24.0 | Finding art |
| Playtesting | 13.1 | Checking the game; Playing the game |
| Fixing what the playtest found | 12.7 | Fixing 1 problems (round 1); Playtested |
| Packaging | 26.3 | Final look (`needs_shots` 13:11:30 to 13:11:55) |

`Job.changes`, verbatim: "The boss now called "Autumn Moon Stag" was renamed, because the name first written for it belongs to an existing game."

## Round B extras

### 1. Difficulty: asked, shown, felt
- Asked: `standard`. The job, the game record and the page badge (**BALANCED**) agree, and so does the playtest line ("a balanced game").
- Shipped balance: every ordinary enemy's damage x1.25; the boss is untouched, toughness 1 of 5.
- Bots: 9 of 9 runs won with **0 deaths**, 0 to 72 damage taken, 2:29 to 3:02. Verify adds `playtest.region_trivial`: the Pumpkin Patch cost the mid bot 0% health in 130 s.
- Real player (stream D's continuous run, 0.35 s reaction): all eight waves without a fall (81 of 100 health left after a spike touch at 138 s); **2 falls at the Stag**, which was won on the third life.
- **Is "standard" right?** For the waves, no. They are the game's body (three quarters of its time) and they play like "relaxed": nothing in them threatens a player, bot or scripted. The Stag is a short fight a person can lose, but most of that comes from two spike blocks in its arena (below), not from the Stag. A standard survivor arena should cost health in the waves; this one stacks all its danger into the last 70 seconds. Related: #51 (one balance window for every difficulty), #124.

### 2. Deaths
- **Bots:** none in 9 runs.
- **Real player:** 2 falls. Both cards blame the Stag: "The Autumn Moon Stag overran you on Stag Hill. Keep moving to dodge its charges, and try again."

| Fall | Sim s | Place | What did the damage |
|---|---|---|---|
| 1 | 211.6 | Stag Hill, by the spike block at 36 to 37, 14 to 15 | the Stag hit 4 times (16, 16, 16, 20) to 12 health; then two spike touches of 9 each (put back on safe ground at 37.1,17 with 3 health, then down) |
| 2 | 237.6 | Stag Hill, the spike block at 22 to 23, 34 to 35 | the Stag hit twice (16, 16); then **seven spike touches of 9 in 8 s**: each touch puts the player back at 22.9,32.9, one tile above the spikes, and the scripted player walks straight back in on its way to the boss marker (`img/pumpkin-watch-04-spike-loop.webp`) |

The second fall is mostly the script: it walks into a visible 2x2 spike block seven times, and a person would step round it after the first touch. Spikes did the last damage in both falls, yet the card names the Stag (comment on #134).

### 3. The boss
- **Bots:** first try in all 9 runs, 14.4 to 25.3 s, losing 0 to 60% of health.
- **Real player:** won on the **third life**. The Stag goes back to full health after each fall: its intro plays again at 217.0 s and 241.9 s, and its phases restart (#125). Life 1: 195.8 to 211.6 s (15.8 s, the Stag in phase 3, under a third of its health). Life 2: 217.0 to 237.6 s (20.6 s, phase 3). Life 3: 241.9 to 265.6 s (23.7 s, won).
- **Boss touch:** walking into the Stag hurt: health 64 to 48 in one hit of 16, 6.4 s after its intro, the Stag at 377 of 560 health (`live/033`).

### 4. Visual check and reused art
- **Visual check: it ran.** Screenshots were asked once (13:11:30) and one was uploaded (status 200, 23 s after the ask).
- **Reused reference art: none.** The only generated picture is the title card, under this game's id. Everything else is from the shared library, which now has what round A lacked: a Scarecrow Guardian hero, a Black Crow, a Field Rat, a Horned Beetle, and a stag boss (`bos_harvest_stag`). That asset's internal name in the library manifest is "Harvest Moon Stag"; it is not shown to players.

### 5. The build's playtest sentence
> "Playtested for a balanced game: our average player beat Autumn Moon Stag on the first try and finished in about 3 minutes."

- **"First try"** matches the bots (first try in 9 of 9) but not the real player (third life).
- **"About 3 minutes"** matches: the bots took 2:29 to 3:02, and the victory card says 3:57 of play.
- That is well short of the sheet's "quick" (five to eight minutes); see #94.
- The sentence drops the article ("beat Autumn Moon Stag"), as in The Drowned Archive (#92).

### 6. The boss's name
- **Round A:** the prompt's "Harvest Moon Stag" was turned into "Thiadoth Vetreir Stag" by `renameProtected` (Harvest Moon is a protected game title), and the creator was not told (#107).
- **Round B:** the boss is the **Autumn Moon Stag**, "Lord of the Last Field". The name is readable, fits the setting, and `Job.changes` tells the creator why. The boss's id is still `harvest_moon_stag`, which players never see.
- **Verdict:** fixed (#107; the creator-facing part of #48 for renames).

### 7. Against round A's game from the same prompt
Round A's doc: `docs/study/2026-12-14/pumpkin-watch.md`.

| Round A finding | GitHub | Round B |
|---|---|---|
| 01 Tobin's greeting skips "Survive 5 waves"; one wave and the boss, won in 47 s | #35 | **Fixed.** No talk stage. The first stage is "Survive 8 waves in Pumpkin Patch (0 of 8)"; the real player played all eight, counted 1 of 8 to 8 of 8. |
| 02 The Stag is live from the start, not in the last wave | #68 | **Fixed in another form.** The Stag has its own region, Stag Hill, opened after wave 8 ("Reach Stag Hill", then "Defeat the Autumn Moon Stag"). It comes after the last wave, not in it (the creator's first revision asks for that). |
| 03 Nothing to defend; cannot be lost; a fake "beetle smashed a pumpkin" toast | #69 | **Still shows, without the false text.** No defend objective, nothing attacks the pumpkins, falls respawn. The lose text no longer mentions pumpkins and the fake toast is gone. The creator's second revision asks for exactly this. |
| 04 Scarecrow drawn as a farm girl, pumpkins as obelisks, crows as gargoyles | #55 #58 #60 #61 #63 | **Fixed.** The hero is a scarecrow with a burlap face and a pitchfork, Night Crows are black crows, rats are rats, the Stag is a deer. The title card shows the scarecrow, the pumpkins and the stag under the moon (`img/pumpkin-watch-01-title.webp`). Left over: the Seed Spitter is an Acorn Beetle, the Rat Burrow a Plague Rat (flagged poor), the Sickle Ring's icon a soup ladle; projectiles are a fireball for corn kernels, a coin for the sickles and a rock for the Stag (#88). |
| 05 Boss renamed to gibberish, creator not told | #107 #48 | **Fixed** (above). |
| 06 Wave counts disagree (9, 1, 7) | #108 | **Fixed.** 8 everywhere: tagline, intro, sign, tracker, HUD "WAVE n / 8". |
| 07 Wave rewards also in chests at the start | #109 | **Fixed.** The Sickle Ring comes only from wave 3's rule (banner "You got the Sickle Ring" at 65 s). The Crow Feather Charm ("Earned at wave 5") has no source at all (`item.unobtainable`; comment on #50). |
| 08 Moon Seeds do nothing | #50 #178 | Now "Harvest Seeds", which the text says "fill your level bar". They still do nothing (D filed #178). |
| 09 A boss its own check called too easy | #52 | **Changed.** No `balance.boss_window` warning. The bots win in 14 to 25 s, which is short for the window, but the boss now waits until the waves are done. |
| 10 Small waves | #116 | **Still shows.** 41 enemies in 8 waves, about 5 a wave; the waves never grow into a horde. |
| 11 The Stag heals to full on every fall while the waves run on | #125 | **Still shows, less harm.** It still resets after each fall (3 intros), but the waves are over by then, so only the boss fight restarts. |
| 12 Wave rewards skipped when waves overlap | #137 | Not met: all 8 waves were cleared in order and the rewards fired. |
| 13 "Use pumpkin field chest o5" | #133 | Not met: no unnamed chest was used in this run. |
| 14 Tracker title cut | #141 | Not seen: the quest is now "Guard the Pumpkin Patch", which fits; no HUD finding. The code cause is not known to be fixed. |
| 15 Banner repeats the region's name | #145 | **Still shows.** "PUMPKIN PATCH: RATS, CROWS AND BEETLES ATTACK IN WAVES. LANTERN LIGHT GROWS." under "PUMPKIN PATCH" (`live/005`). |
| 16 White hit flash hides the player | #142 | Not seen: the Stag is now tan and red, not white. |

## What was asked against what was made

| Asked | Made | Verdict |
|---|---|---|
| Survivor arena | an arena with 8 timed waves, then a boss arena | has it |
| A scarecrow come alive | Hollow Jack, Scarecrow Guardian sprite, scarecrow title card | has it |
| Defend a pumpkin field | pumpkins as scenery; nothing attacks them, no way to lose them | lacks it (#69) |
| Through one long night | dusk lighting, night after wave 4, fog on Stag Hill, "dawn breaks" at the end | has it |
| Crows, beetles and field rats in bigger and bigger waves | all three kinds, plus a seed-spitting beetle and a burrow; about 5 enemies a wave | weaker (#116) |
| Attacks fire by themselves | Corn Kernel Shot (`auto_shot`), Sickle Ring (orbit) from wave 3 | has it |
| Pick one of three upgrades at each level-up | 4 level-ups in the real run, three cards each from a draft of 13 (`img/pumpkin-watch-02-levelup.webp`); the cards show no key hint (D's note) | has it |
| The Harvest Moon Stag in the last wave | the Autumn Moon Stag, after the last wave, on its own hill | has it, renamed and moved |
| Quick (five to eight minutes) | bots 2:29 to 3:02, real player 3:57 on the card | shorter (#94) |
| Standard difficulty | waves trivial, boss short, 2 real falls mostly to spikes | easier than standard in the waves |

## Playthrough

### In Node with the bots
Source: `data/pumpkin-watch/botplay.md` (play seed 884243080 and seeds 1, 2). 9 of 9 runs won, 0 deaths. On the play seed: low 2:29, mid 2:35, high 2:44. The Pumpkin Patch took about 130 s and no health; the Stag took 14 to 25 s.

### In the real player
Stream D's continuous run from a fresh start, guide mode, by keyboard (WASD as the creator set it), `data/pumpkin-watch/live/`, 50 frames; 0 console errors, 0 failed requests, 0 HUD findings. **Full playthrough: yes**, won by play alone at 266.8 sim s, no injected jump.

| Sim s | Frame | What happened |
|---|---|---|
| 0.8 | `002-title` | Title card: a grinning scarecrow with a pitchfork, jack-o'-lanterns, the stag against the moon; goal "Defeat the Autumn Moon Stag on Stag Hill before dawn." |
| 1.8 to 5.8 | `003` to `007` | "First, survive 8 waves of enemies in the Pumpkin Patch."; the farmyard with the barn, Granny Thistle and Pip; the tracker reads "Survive 8 waves in Pumpkin Patch (0 of 8)" with a 0/8 bar; the region banner repeats its name (#145). |
| 15.9 to 177.2 | `008` to `027` | Eight waves, each cleared before the next: "A jack-o'-lantern lights up. The field gets brighter." after each (the eight torch objects around the yard never light: comment on #50). Level 2 at 40 s (Mending Thread / Seed Scholar / Twin Kernels), 3 at 63 s, 4 at 113 s, 5 at 170 s. Sickle Ring at wave 3; "The field is dim now" at wave 4. One spike touch at 138.8 s (81 of 100 health). |
| 177.2 to 191.9 | `028` to `031` | "Stag Hill Gate is open. Step through to face the Stag." and the banner "The portal to Stag Hill is open. Step in to face the Stag." The guide says "Reach Stag Hill. Take the north exit from Pumpkin Patch." (`img/pumpkin-watch-07-north-exit.webp`), so the player walks north while the portal opened by the start (b-10 below). Stag Hill: a foggy graveyard with a mausoleum and jack-o'-lanterns. |
| 195.8 to 211.6 | `032` to `037` | The Stag's intro ("When my antlers glow, I charge in a line. Step aside."); the boss touch at 202.3 s; phase 2 at 202.4 s, phase 3 at 209.2 s ![Stag](img/pumpkin-watch-03-stag.webp); fall 1 (the Stag, then spikes). |
| 217.0 to 237.6 | `038` to `044` | The Stag back at full; the spike loop at 22.9,32.9 ![spike loop](img/pumpkin-watch-04-spike-loop.webp); fall 2, card "The Autumn Moon Stag overran you..." ![fall card](img/pumpkin-watch-05-fall-card-spikes.webp). |
| 241.9 to 266.8 | `045` to `050` | Third life: phases 2 and 3, the Stag falls at 265.6 s ("The Stag falls and the Autumn Moon fades."). VICTORY: "Dawn breaks. The Pumpkin Patch is safe, and Hollow Jack can rest." (3:57, 74 defeated, 2 falls, 2898 dealt, 255 taken, 30 items) ![victory](img/pumpkin-watch-06-victory.webp). |

## Findings

| # | Finding | Owner | Severity | Issue |
|---|---|---|---|---|
| b-10 | Two ways to Stag Hill: the toast and banner send the player into a portal opened by the start, the guide to the north exit | L | polish (pipeline, with sim) | new |
| | Spike deaths on Stag Hill get the card "The Autumn Moon Stag overran you" | C | minor | comment on #134 |
| | "Each wave lights a jack-o'-lantern": the eight torch objects never light (their flags are read by nothing; the portal's gate waits for `lantern_8_lit`); the Crow Feather Charm "earned at wave 5" has no source | D | minor | comment on #50 |
| | The Stag still heals to full on each fall (now only in its own arena) | G | minor | comment on #125 |
| | The waves stay small (41 enemies in 8 waves) and the patch is trivial at "standard" | G | minor | comment on #116 |
| | Still nothing to defend | L | major | comment on #69 |
| | Projectiles and items from the wrong objects: corn kernels as fireballs, sickles as coins, the Stag throws rocks, the Sickle Ring a soup ladle | I | minor | comment on #88 |
| | "Quick" asked, about 3 to 4 minutes played | L | minor | comment on #94 |
| | Fixed in round B: #35, #68, #107, #108, #109 (for this game) | | | comments |

### b-10: Two ways to Stag Hill, and the text and the guide name different ones
- **Severity / area:** polish / pipeline (with the guide in sim)
- **Evidence:** after wave 8 the quest's toast says "Stag Hill Gate is open. Step through to face the Stag." and rule `wave_8_portal` opens `stag_portal` (a portal at 40.5,64.5 by the start; hidden, gated on a flag no torch ever sets, forced open by the rule) with the banner "The portal to Stag Hill is open. Step in to face the Stag." The stage line is "Reach Stag Hill through the Stag Hill Gate", but the engine's instruction is "Reach Stag Hill. Take the north exit from Pumpkin Patch." (the region's connection, a door at the top of the arena). The real player followed the guide north (`live/028`, `029`) and never saw the portal.
- **Expected:** one way to Stag Hill, named the same in the toast, the banner, the stage line and the guide.
- **First guess at the cause:** the model wrote its own portal object and rules beside the region connection the arena layout already builds; the guide routes by the connection. Nothing checks that a portal the text tells the player to use is the way the guide sends them.

## What worked well
- Almost every round A fault in this game is gone. The waves come first and in order, the Stag waits on its own hill, the name is readable and the creator is told, and the counts agree.
- The art fits: the scarecrow, the crows, the stag and the title card.
- The level-up draft offers three real choices from 13 upgrades.
- Granny Thistle and Pip give plain, directive lines.
- The creator's controls carried into play, the visual check ran, and the playtest sentence matches the bots.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high (play seed) | won / won / won (9 of 9) |
| Bot: simulated minutes to finish (mid, play seed) | 2:35 |
| Bot: deaths (low / mid / high) | 0 / 0 / 0 |
| Boss first try (bots / real player) | 9 of 9 / no (won on the third life) |
| Real player: full playthrough, sim time | yes, 266.8 s, no injected jump |
| Real player: falls / Stag lives (s) | 2 (both on Stag Hill; spikes did the last damage) / 15.8, 20.6, 23.7 (won) |
| Boss touch | hurt, 64 to 48 (16) |
| Console errors / failed requests / HUD findings | 0 / 0 / 0 |
| New findings / comments | 1 new (b-10) / 12 comments (five of them record fixes) |
