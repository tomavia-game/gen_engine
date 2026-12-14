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

## Edits

The lead made the config's two edits on the live site through the Revise panel (19:57 to 19:59 UTC), one after the other; the page now plays v3. Record: `data/pumpkin-watch/revisions.json`, bundles `bundle.json` (v1), `bundle-v2.json`, `bundle-v3.json`, pictures `web/rev1-*.webp`, `web/rev2-*.webp`. The diffs below compare the two bundles' spec and balance entity by entity (enemies, objects, quests and stages, rules, regions, waves, text). Bots: `data/pumpkin-watch/botplay-v2.md`, `botplay-v3.md` (same three skills and seeds as v1).

Marks: **true** (in the data and seen in play), **false** (not what was made), **data only** (in the spec, but play does not show it or it has no effect).

### Edit 1 (v2): "Make it nine waves, with the Harvest Moon Stag only in the last one."
Job `mc4vuj6mhsshu2yk`, 29.5 s, $0.245, published. The page showed three lines.

| Change line shown | Mark | Evidence |
|---|---|---|
| The quest "Guard the Pumpkin Patch" has new steps: Survive 9 waves in the Pumpkin Patch; Reach Stag Hill through the Stag Hill Gate; Defeat the Autumn Moon Stag at Stag Hill. | **true** for the 9 waves; **false** for the Stag | `waves.count` 8 to 9 and stage 1 `n` 8 to 9. The bots fight nine waves, each cleared, and win 9 of 9 with no deaths (2:59 to 3:44). Only the first step changed: the other two are the same as v1. The Stag was not moved into the last wave: it still waits in its own region after the waves (mid bot: wave 9 cleared at 153 s, "Reach Stag Hill. Take the north exit", the Stag at 163.7 s on Stag Hill). The line reads as if the request were met. |
| Rewrote what 2 characters say: Granny Thistle and Pip. | **true** | Their lines now say 9 waves; Pip: "The Stag only comes after the last wave.", which is what was made, and the opposite of what was asked. |
| Rewrote 3 other lines of text. | **true**, and two of them wrong | `patch_sign` says 9 waves. The Pumpkin Patch banner subtitle was cut to "Pumpkin Patch" (it repeats the name). The Stag Hill banner says "Wave 9: the Autumn Moon Stag waits in the stone circle.": there is no wave on Stag Hill. |
| (not listed) | **missed** | The synopsis and intro line 2 still say "8 waves" (fixed only by edit 2). Rule `wave_8_portal` still fires on wave 8: in play the banner "The portal to Stag Hill is open. Step in to face the Stag." comes after wave 8 (128.4 s, mid bot), one wave before the quest lets the player go. |

### Edit 2 (v3): "Let the beetles attack the pumpkins, and I lose if all the pumpkins are smashed."
Job `8m4stzfnmyvzfpy8`, 26.9 s, $0.13, published. The page's done card showed three lines; the job has four, and the fourth ("Rewrote 8 other lines of text.") is only in the edit history (`CreatorArea.tsx` shows `changes.slice(0, 3)` with no "and 1 more").

| Change line shown | Mark | Evidence |
|---|---|---|
| New goal: Defeat the Autumn Moon Stag on Stag Hill, and keep at least one pumpkin in the Pumpkin Patch safe. | **data only** (text) | `text.goal` changed. The win is still `quest guard_the_field` (waves and Stag); nothing reads the pumpkins. The bots win 9 of 9 with "Protect the Pumpkins" never done (quests 1/2). |
| Added a quest: "Protect the Pumpkins". | **data only**, and wrong | New side quest (`main: false`), one stage `defend garden_pumpkin_1` for 300 s. The engine writes "Protect the Garden Pumpkin 1 in Pumpkin Patch for 300 seconds." It guards one pumpkin of three, and a defend target never breaks: when it would fall, it is made whole and the timer restarts (`defendFalls`, `packages/sim/src/logic/defend.ts`). Three new pylon objects (hp 40) stand in the yard (40.5,64.5; 29.5,61.5; 30.5,63.5), outside the arena where every wave is fought (behind the door at 37.5,56.5). |
| 2 enemies are harder to fight: the Rot Beetle and the Iron Beetle. | **true in the data, not what was asked** | `rot_beetle.aggression` 4 to 5; `iron_beetle.aggression` 3 to 5 and `speed` 1 to 2. Aggression sets aggro range, attack cooldown and tell time (`packages/sim/src/stats.ts`): it makes them chase and hit the player harder; no field makes an enemy go for objects. The model turned "let the beetles attack the pumpkins" into "more aggressive beetles". The bots took about the same damage as on v2. |
| Rewrote 8 other lines of text (history only) | **false** in what they promise | Intro: "If all the pumpkins are smashed, you lose."; banner: "Pumpkin Patch: beetles smash pumpkins. Guard them all."; sign: "Keep one alive or you lose."; lose text: "The pumpkins were smashed or the Stag beat you. Defeat the beetles before they reach the pumpkins, and try again." `lose` is still `{death: respawn, timeLimit: 0}` and no rule loses the game. The vocabulary has a `lose` action, but no trigger fires when an object breaks, so the request cannot be expressed. The edit should have been refused or narrowed, not published with text that claims it. The synopsis and intro now say 9 waves (edit 1's leftover fixed). |

**What happens to the pumpkins (Node check on v3, a player who never presses attack; scratch `passive.ts`):**
- **Standing at the start** (37,66.5, in the yard): no wave starts, because waves need the player in the arena. The defend stage sends crows and rats from the wave-1 roster (not beetles) around pumpkin 1 every 3 s. Pumpkin 1 went 40 → 28 → 16 → 12 in 37 s from bodies touching it while they chased the player; the player's weapons fire by themselves and killed them. Then one night crow hovered at the yard's north edge (about 40,56.5), within 10 tiles of the pumpkin but never reaching it. That counts as "under attack", so the timer ran and no new attackers came. "Protect the Pumpkins" finished on its own at 318.9 s. Pumpkins 2 and 3 were never touched. After 600 s nothing had ended: mode `playing`, waves 0 of 9.
- **Hiding in a far corner of the arena** (12.5,13.5): all nine waves started on their 30 s timers and piled up (58 live enemies at 300 s). The auto weapon killed what came close, most stood near the top of the arena, and health stayed 100. No pumpkin took damage (no enemy left the arena for the yard). "Protect the Pumpkins" again finished on its own (838 s). After 900 s: mode `playing`, wave 9 of 9 still running, no win, no loss.
- So the beetles never go for the pumpkins, pumpkins 2 and 3 could break only if something wandered into them, pumpkin 1 cannot break, and the game cannot be lost through the pumpkins. The lose text above is never shown for them.

**In the real player:** TODO (part 2). Planned run of the live v3 page with the new passive mode: `scripts/heavy.sh --browser node scripts/study/play-live.mjs --url https://gen-engine-ten.vercel.app/g/jxkh2ypzuwx9u2r3 --mode passive --budget 25 --play-size 640x360 --out docs/study/2026-12-14-b/data/pumpkin-watch/live-passive`. On v3 the passive player picks the arena's top-left corner (19.5,8.5), the open spot farthest from Garden Pumpkin 1, so it walks through the arena and the waves start.

### Findings from the edits

| Finding | Owner | Severity | Issue |
|---|---|---|---|
| Edit 2 published "I lose if all the pumpkins are smashed" as text only: no lose condition exists or can be written (no object-broken trigger), the pumpkins sit outside the fight, one cannot break, and the goal, intro, sign and lose text promise it | E | major | new |
| Edit 1 did not put the Stag into the last wave, and the change line and Pip's new line hide that; the Stag Hill banner now says "Wave 9" | E | major | new |
| Edit 1 left two "8 waves" lines and the wave-8 portal rule, and cut the Pumpkin Patch banner subtitle to the name | E | minor | new |
| "2 enemies are harder to fight": the model changed beetle aggression and speed for a request about targets, against "We change only what you ask about" | E | minor | new |
| The done card shows the first three change lines and drops the rest without saying so | E | polish | new |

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

## Version 3 in the real player, passive (20:42 UTC): the game cannot be lost and never ends

A scripted player that never attacks and waits in the arena's far corner (`--mode passive`, 640x360) played 1461 game seconds in 25 wall minutes (`data/pumpkin-watch/live-passive/`). The intro says "If all the pumpkins are smashed, you lose." All nine waves started on their timers; "Protect the Pumpkins" finished on its own at 323 s; no pumpkin was smashed; no lose rule fired; the game neither won nor ended. Two separate faults (lead, 21:27 UTC):

1. **The text promises a lose rule that does not exist** (#199). The edit wrote the goal, intro, sign and lose text for a loss when the pumpkins are smashed; the spec has no such rule and the engine has no trigger for a fallen object. Owner E; the text-promise repair is on the list after round C.
2. **A defend stage ends on its timer with nothing attacking what is defended.** "Protect the Garden Pumpkin 1 for 300 seconds" passes because the timer runs out; no wave enemy is sent at the pumpkin (crows and rats wore it from 40 to 12 health in the Node check, beetles never). Owner L: its Milestone 2 tip sends wave enemies at a defended object for new games, behind a generator version, so this published game keeps playing as it does (#69 is the same fault in the original game).
