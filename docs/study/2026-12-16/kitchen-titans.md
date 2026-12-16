# Ladle and Lid (`kitchen-titans`, round C)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/8wt9e8n4v6ucvmqg` (published, v1) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/8wt9e8n4v6ucvmqg/v1/bundle.json` |
| Job / game / seed | `s8vwieptvsxbbdtx` / `8wt9e8n4v6ucvmqg` / `183261282` |
| Kind | side view, 2D render, regional: two `side_arena` places; sheet genre `action_platformer`, structure `bosses` |
| Made | 2026-12-16 on the live Milestone 2 site through its pages. Intake 02:19:59 UTC (26 s), plan 02:20:31 to 02:25:08, approved 02:25:10, done 02:38:30: 1083 s in the worker from the sheet to done (800 s after the approval; the dial read "13:19 of 6:00"), $0.30 (176,337 tokens in, 70,670 out, 6 images) |
| Models | SubQ Savant (the home page's model switch on; the page shows a SUBQ SAVANT badge) |
| Data | `docs/study/2026-12-16/data/kitchen-titans/` (`config.json`, `intake.json`, `job.json` with `changes`, `state.json`, `timeline.jsonl`, `plan-0.json`, `game.json`, `bundle.json`, `assets.json`, `inspect.md`, `botplay.md`, `web/` pages of the making, `live/` = the real player's `report.md`, `log.jsonl` with the fight log, and `fights.md`, every death with its cause) |

Config: `scripts/study/rounds/c/03-kitchen-titans.json` (round B's `10-kitchen-titans.json`, held back then and never made before). The config's one revision ("Add a fourth boss before the last one: the Frozen Fishmonger") is an edit to the published game for `revise.mjs`; it was not run for this doc.

## The request

**Prompt.** Just boss fights, one after another. I am a tiny line cook with a ladle and a pot lid shield fighting giant kitchen monsters: the Dough Golem, the Kettle Hydra and at last the Grand Soufflé. Each boss has clear attacks I can learn to dodge, and I pick one new utensil power after each win.

**Sheet.** The Savant intake gave no answer in time (25.7 s): the sheet opened with "We could not read your idea in detail in time, so these choices start from its plain words. Check the kind of game and the view before you start." (`job.notice`, `web/02-sheet-as-offered.webp`). Sent: genre `action_platformer` (preselected), structure **`bosses`** ("Just the bosses: Skip the walking: fight one big boss after another"), combat `mixed`, progression `abilities` (preselected), length **`quick`** ("About five to eight minutes"), difficulty **`tough`** ("For practised players. Hard fights and tricky jumps."), narrative `some`, tone `playful`, notes empty. The sheet offers no "level-up choices after each boss" for this genre other than progression `level_ups` ("Pick one of three power-ups whenever you level up"), which the config did not choose; the prompt asks for it in words. Controls: the arrows preset ("Arrow keys: Move with the arrows; attacks on A, S and D."). 18+: not asked.

**Plan review.** Used, approved as shown 2 s after it appeared (`plan-0.json`, `web/05-plan-0.webp`). "Ladle and Lid": four places (The Pantry Pit with the Dough Golem, The Boiling Hall with the Kettle Hydra, The Dish Pit "a breather: shop, wash up", The Grand Oven with the Grand Souffle), a cast of four (Pip; Chef Gristle; Potwasher Odd, a shopkeeper; Taster Tam), six story parts including a choice at the sink, "Between courses, trade your win for a new utensil power". The plan already added walking places and a shop between the bosses; the creator approved it. Caveat on the card: "intake: the model gave no answer in time".

## How generation went

| Time (UTC) | Stage | Seconds | Notes shown |
|---|---|---|---|
| 02:19:59 | Reading your idea | 25.7 | the intake notice above |
| 02:20:31 to 02:25:08 | Designing the game (plan) | 277 | "Writing the plan", then review; "Building the plan you approved" (18 ms) |
| 02:25:12 | Planning the world | 236 | Building the world |
| 02:29:09 | Writing, casting and painting | 331 | Writing dialogue, encounters and text; Checking the game's text |
| 02:25:40 to 02:38:28 | Choosing the art | 768 | Finding art (in parallel with everything after the world) |
| 02:34:39 | Playtesting | 229 | Playing the game |
| 02:34:44 to 02:38:28 | Fixing what the playtest found | 225 | the ladder's nine rungs: "Adjusting the game (seed+1)", "(simplify)", "(seed+2)", "(bosses)", "(bosses, summons)", "Softening the fights", "Fewer summons in the fights", "Leaving out optional extras", "Keeping the main path only" |
| 02:38:28 | Packaging | 0.07 | Ready; **no "Final look"**: the status never became `needs_shots` |

`Job.changes`, verbatim, each checked against the shipped bundle:

| # | Line | Against the bundle |
|---|---|---|
| 1 | You asked for "Fight three giant kitchen monsters, one after another, with no walking between them"; the boss is Grand Souffle, because the playtest could not finish the game with it. | True that the requirement failed (verify: "2 placed bosss (need 3)"), but the sentence is wrong: the game has **two** bosses, Dough Golem and Grand Souffle. `instead()` in `packages/pipeline/src/stages/promises.ts` answers every `has_boss` line with "the boss is <last boss>" whatever `n` is. "No walking between them" is not checked at all: the game is a 172-tile walk with two chests and three waves before the first boss, and a 152-tile one with a gauntlet room before the second. |
| 2 | ... Potwasher Odd sells Health Pies ...; the game has no shop ... | True. |
| 3 | ... blaming Chef Gristle or taking the blame changes the final oven; no conversation in the game offers a choice ... | True. |
| 4 | Places were cut ...: The Boiling Hall and The Dish Pit. | True: two regions ship. |
| 5 | A quest was cut ...: "Bring Odd the 3 Recipe Cards". | True; but the Recipe Box chest still gives a Recipe Card whose text reads "Find all 3, one per arena, and Odd trades the set for a heart". |
| 6 | The character "Potwasher Odd" was cut ... | True. |
| 7 | The boss "Kettle Hydra" was cut ... | True. On the done page this line is hidden behind "And 7 more changes like these" (`web/07-done.webp`): the creator sees lines 1 to 5 only. |
| 8 | "The Pantry Pit" was made simpler ...: it lost its 2 lessons. | Not checkable from the bundle (no beat or text called a lesson ships). |
| 9 | "The Grand Oven" was made simpler ...: it lost its ambush and is easier to get through. | True that no ambush ships; what it did not say: its gauntlet room now holds a Grand Souffle (see finding c-kt-04). |
| 10 | The boss "Dough Golem" was made easier ...: it has less health and its attacks are softer. | Attacks: true (toughness 1, every attack power 1 speed 1). Health: misleading. After the cut the human stage of verification raised it **x2.5** (`balance {"dough_golem.hp":2.5,"dough_golem.damage":0.51}`, verify info `human.balanced`: "outside its time window (won ... 21.1s); now health x2.5, damage x0.51"): 1536 health in play, the health of a written tier 3 to 4 boss. The creator is not told. |
| 11 | The boss "Grand Souffle" was made easier ...: its attacks are softer. | True (toughness 1, all eight attacks power 1 speed 1, no balance entry). |
| 12 | "Sauce Slinger" and "Lid Lurker" fight the plain way now ... | Not checkable (the written behaviours are not stored); consistent with the shipped enemies. |

**Why twelve lines on a boss rush.** The ladder ran all nine rungs to the end of the run's time (the last, "Keeping the main path only", from 02:38:17 to 02:38:28), and each rung adds lines; lines 1 to 3 are the three checklist requirements still failing after it. What the playtest failure was that drove the ladder is not in the study's data (the worker log keeps only the references line for this job, and a finished job keeps no build record, #47). Guess: the shipped game still fails one of verify's three playtests by a bot softlock (`inspect.md`, mid bot on the play seed: "cannot reach the_pantry_pit 171.5,20.0: no jump route"), the same bot fault that makes the high-skill bot softlock in botplay (finding c-kt-05); a fault of that kind is answered by the ladder's later rungs, which cut places.

**What the twelve lines do not say** (true, complete? No):
- The utensil power after each win is gone: `progression.draft` is empty; of the four upgrades written, Deep Pot, Quick Whisk and Extra Heart are given by nothing (`item.unobtainable` warnings), and Heavy Ladle lies in a chest **before** the first boss (finding c-kt-01).
- The Dough Golem is not a quest stage: the quest is "Talk to Chef Gristle", then "Defeat Grand Souffle"; the Golem is a gate on a door.
- The Golem's health was raised x2.5 after the cut (line 10 says the opposite).
- The game is not "just the bosses": waves, chests and a gauntlet room (finding c-kt-02).
- The text still promises three monsters, Odd, and Whisk Boots from Chef Gristle (finding to #50).

**Visual check: why no screenshot was asked.** `state.json` `shots: {asked: 0, uploaded: 0}`; the timeline has no `needs_shots` status and Packaging took 69 ms. `visualCheck` (`packages/pipeline/src/stages/visual.ts`) returns `skipped: "behind schedule"` without asking when the run's deadline has under 25 s left. On a Savant run the deadline is the regional 170 s x1.8 (`SUBQ_PROFILE.deadlineScale`) stretched by the measured pace up to x4, capped at the worker's 900 s wall minus the ladder's grace (60 s), the review floor (30 s) and slack (30 s): about 780 s after the build began, which is when the ladder's last rung ended (02:25:10 + 786 s = 02:38:16; the rung ran to 02:38:28). So the ladder spent the run's time and the check was skipped, and nothing told the creator (comment to #185, whose round B case was the other way round: asked, and the answer refused). Inferred from the timeline and the code; the run's `visual.skipped` is not stored for a done job.

## What was asked against what was made

| Asked | Made |
|---|---|
| Just boss fights, one after another (prompt; sheet "Just the bosses: skip the walking") | **Lacks.** Pantry Pit: walk, Chef Gristle, two chests, three waves of Crumb Biters and Whisk Wisps behind shut doors, then the Golem; Grand Oven: walk, Taster Tam, a gauntlet room that holds the Souffle ![waves](img/kitchen-titans-03-waves-before-boss.webp) |
| Three bosses: Dough Golem, Kettle Hydra, Grand Soufflé | **Weaker:** two (Kettle Hydra cut, told in line 7, hidden behind "7 more") |
| Each boss has clear attacks I can learn to dodge | **Weaker:** all attacks at the floor (power 1, speed 1) and the Golem's damage x0.51 (a swing does 7); its body does 10 a touch and does 88% of the harm (see Playthrough) |
| Pick one new utensil power after each win | **Lacks:** no choice anywhere; one upgrade (Heavy Ladle) in a chest before the first boss |
| Tiny line cook, ladle, pot lid shield | **Has:** Pip (library `chr_line_cook`, "Tiny Line Cook"), Ladle (melee, generated picture), Pot Lid (thrown boomerang, generated), `shield_block` with a timed block that sends shots back (control hint "Hold D to block. Block just before a hit to send shots back.") |
| Kitchen monsters | **Has, in a dungeon:** a fine Dough Golem (`bos_dough_golem`) and Grand Souffle; the places are a dungeon (gallows and cage, bone chest, skull door) and a temple (finding c-kt-06) |
| Quick (five to eight minutes) | **Shorter for the bots:** 1:46 to 3:16 to win; the build's practised profile "about 6 minutes"; the real player could not finish |
| Tough | **Shown** (TOUGH badge, playtest line "a tough game"); felt: see Round C question 5 |
| Playful tone | Text yes ("I'm flat as a pancake"); places no (gallows, bones, prayer cushions) |

## Round C questions

1. **Twelve changes: true, complete?** Eight of twelve true as written, two unverifiable, line 1 wrong in its second half ("the boss is Grand Souffle" for a game with two), line 10 misleading (health x2.5 after the cut). Not complete: the power after each win, the boss stages and the walking are not mentioned. Detail above. Why twelve: the ladder ran all nine rungs, each adding lines, plus three failing checklist lines.
2. **Three boss fights in a row with a power chosen after each?** No. Two bosses, each at the end of a walk (the first behind three waves), no power chosen ever; the second boss is fought in the gauntlet room (two Grand Souffles are placed in the Grand Oven, c-kt-04). The Golem is not even a step of the quest.
3. **Why no screenshot.** The visual check was skipped "behind schedule": on the Savant path the run's deadline stretches to the worker's wall, the ladder ran to its end, and the check needs 25 s. Nothing records or shows the skip (#185).
4. **Can the real-player script win the bosses?** No (0 of 78 fights with the Golem; the Souffle never reached). Besides the body rule (off on this build, known): the Golem has 1536 health (x2.5 by balance) and goes back to full at every fall (`resetBoss` in `packages/sim/src/modes.ts`; health is kept only while waves run, the #125 fix); a fight lasted 14.7 s on average from intro to fall (12.2 to 17.8), in which the script's ladle (16 a hit) took 261 health on average and 352 at best (to 1184/1536, 77%). It never reached phase 2 (67%). At its rate (about 18 a second) a win needs about 85 s alive in one life; it lives 15. **Hits by cause over the run** (`live/fights.md`): the Golem's body 683, its shots 31, its sweep 23, Crumb Biter bodies 14, Whisk Wisp bodies 14, Whisk Wisp swoops 8: 773 hits, 88% from the Golem's body (93% of the hits inside the boss room). Boss touch: 55 to 45 at 6.27 s after the intro, the Golem at full health, no telegraph (`035`). **The high-skill bot's softlock** is a bot fault, not the game's: the bot decides the Souffle needs a dash, goes back for the Whisk Boots it walked past, and finds "no jump route" over a flat floor whose only obstacle is the waves room's door, open after the waves; the built world has no dash gate at all (c-kt-05).
5. **Is "tough" fair here?** The bots win easily (play seed: low 2:08 with 0 deaths, the Golem in 50 s on the first try; 6 of 9 runs over three seeds) while the script falls 82 times. What differs: (a) the bots take the Golem's 1536 health in one winning attempt of 13 to 50 s (at least 31 a second), the script about 18 a second; (b) the bots' dodge runs the simulation forward and steps out of the body (`planDodge`), the script stands at about 1.5 tiles, inside the 1.6-scale Golem's body (`035`, `105`), and is hit by it nine times a life; (c) the fall resets the Golem, so only a one-life win counts. The build's own human stage judged the Golem "ok" for tough with the practised profile winning in 47.6 s at the second try while **losing 92% of its health** (`bundle.human`): a coin flip for a practised player, which is what tough promises, but the difficulty comes from health and body contact, not from "clear attacks I can learn to dodge" (every written attack is at the floor and does 7). For a person learning, not fair in the way asked: the one lesson is "never touch it", and nothing in the game says that (the death card says to watch for warnings before attacks).
6. **The first frame** (`004-briefing`, before any key) ![first frame](img/kitchen-titans-02-first-frame.webp). Who am I: yes, Pip stands at the left on a low step, small but clear (white toque, pot lid), beside a pile of rocks and a gallows with a hanging cage. Who to talk to: yes, Chef Gristle at centre right with a yellow pin and her name tag. Where the goal text is: yes, twice: the goal card in the middle ("Defeat the Grand Souffle in the Grand Oven. FIRST Talk to Chef Gristle in the Pantry Pit.") and the tracker at the top right. Off: the health row shows four and a half hearts at full health (90 of 90 under tough), so a new player sees a broken heart before any hit (c-kt-07), and the first thing in view is a gallows in a playful kitchen game.
7. **The round B issue this concept was held back for** (each named in the brief):
   - **#51 / #124 tough:** #124 ("won in 37 s with no death") **fixed** here: no quick win, the build's practised profile needs a second try. #51 ("tough plays gentle") **still there** in its own form: the ladder flattened both bosses' attacks to the floor and the balance halved the Golem's damage again (x0.51), and toughness was put back as health (x2.5); comment added.
   - **#125 boss reset:** **not exercised**: its case is a boss that resets while waves run on; here the waves end before the Golem. The Golem resets to full at all 78 falls, which the #125 fix keeps on purpose outside waves; that is what makes the fight a one-life fight for the script.
   - **#52 (balance shrinks the boss when minions do the damage):** **not exercised**: neither boss summons (`addsShare 0`); the 28 minion-body hits are the waves before the boss.
   - **The boss body rule:** **still there** (off on this build, as known): 683 body hits, 88%; not re-filed.

## Playthrough

### In Node with the bots
`botplay.md`, nine runs, wall cap 300 s, balance as shipped.

| Seed | Low | Mid | High |
|---|---|---|---|
| 183261282 (play) | won 2:08, 0 deaths; Golem 50 s first try (76% hp lost), Souffle 23 s | won 3:06, 1 death (the Golem, 1:07); Golem won at the 2nd try in 13.4 s, Souffle 30.9 s | softlock 1:45 after beating the Golem in 40.7 s: wants the Whisk Boots, "no jump route from the ledge at x 127-172, y 22 to 59.5,21.0" |
| 1 | won 2:44, 1 death (Golem) | won 1:48, 0 | won 1:46, 0 |
| 2 | lost 3:30: Golem at the 2nd try, then the Souffle 3 times (2 deaths, "The Souffle flattened you") | won 3:16, 1 death (Souffle) | softlock 1:34, the same as the play seed |

Six of nine won; six deaths in all (3 to the Golem, 3 to the Souffle), every Souffle fight in the Grand Oven's **gauntlet** room (x 55 to 84), not its boss room. verify's own re-run (`inspect.md`): 2 of 3 won, the third a mid-bot softlock at the Whisk Boots' block ("cannot reach ... 171.5,20.0"). The human report in the bundle: practised profile, Golem 47.6 s at the 2nd try losing 92% health, Souffle 30.6 s at the 2nd try losing 53%, "about 6 minutes".

### In the real player
`live/report.md`: the live play page, 640x360, guide mode, one continuous run of 45 wall minutes = 2625 sim seconds, stopped by the budget. No injected jump, 0 console errors, 0 failed requests, 0 HUD findings, 188 screenshots, 82 deaths.

- **Title (2.1 s)** ![title](img/kitchen-titans-01-title.webp): a bright storybook card (a cook with a ladle and pot lid, a furious souffle, a candy castle), "Block with your pot lid, swing your ladle, and beat three giant kitchen monsters." (three; the game has two), goal "Defeat the Grand Souffle in the Grand Oven.", synopsis "three giant kitchen monsters now guard it". Badges TOUGH and SUBQ SAVANT.
- **Intro and briefing (4.1 to 9.7 s):** "Talk to Chef Gristle at the Flour Ring." (the Flour Ring is the boss arena's landmark; Gristle stands at the start, 20,22); first frame as above; control hints: arrows and Space, then "Hold D to block. Block just before a hit to send shots back." (`005`).
- **Chef Gristle (19.7 to 23.1 s):** "Defeat the Grand Souffle in the Grand Oven. Defeat the Dough Golem in The Pantry Pit, past the Flour Ring. Block its sticky buns with your pot lid and they bounce back. Then swing your ladle!" (the far goal first, then the near one; "The Pantry Pit" capitalised mid-sentence), then "When the Golem punches the floor, jump. Then swing your ladle three times." The quest moves to "Defeat the Grand Souffle in the Grand Oven. Take the exit at the right end of the Pantry Pit." with a marker "the way to the Grand Oven 150 m" (`010`).
- **The waves (40.9 to 174 s):** at x 97 the doors shut, "Wave 1 of 3", the tracker's NEXT says "Clear the room: the doors open when every enemy is down." (the #135 step works here). Four deaths to Whisk Wisps (67.6, 92.1, 116.0, 149.2 s), each a respawn at the Warm Oven checkpoint (47,22), outside the room; three waves of 3 to 4 enemies, cleared at 173.8 s.
- **The Dough Golem (180.7 s to the end)** ![intro](img/kitchen-titans-04-golem-tracker-souffle.webp): bar "Dough Golem, The Unrisen", intro "The Unrisen rolls forward. Block my sticky buns and send them back to me!". Through the whole fight the tracker reads "Defeat the Grand Souffle in the Grand Oven. Take the exit at the right end of the Pantry Pit." and the marker "the way to the Grand Oven 40 m" sits on the Golem's arm; no step names the Golem (comment to #135). At 186.8 s the script, standing at the Golem's feet, is hit by the body with no telegraph ![inside](img/kitchen-titans-05-inside-the-body.webp); the Golem is drawn at 1.6 scale and the cook disappears behind its legs. Then 78 lives of 12 to 18 s each in the same 6 tiles (x 148.7 to 155.1), each ending "Dough Golem knocked you down in the Pantry Pit. Watch for its warning before each attack, dodge it, then hit Dough Golem while it recovers." with the bar at 77 to 95% ![mid-fight](img/kitchen-titans-06-golem-mid-fight.webp); each "Try again" walks from the checkpoint back through the open waves room, the boss door shuts, the intro plays again at full health. Last frame: "Knocked down 82 times" ![82](img/kitchen-titans-07-knocked-down-82.webp).
- **Not reached:** the Grand Oven, Taster Tam, the Grand Souffle, the ending.

Would a person be stuck too? A person who reads the Golem's body as harmful and fights from the side with the thrown Pot Lid and timed blocks may do much better than the script; the script fights at melee range and never blocks on purpose. But the fight asks a person to take 1536 health in one life with a 16-damage ladle while the 1.6-scale body hurts on touch in every state, and nothing in the game says the body hurts. A person would likely stop after a few of these.

## Findings

Severity and area as in `PLAYTHROUGH.md`. Entries are in `issues-c.json` (new, keys below) and `issues-c-additions.json` (existing issues).

### c-kt-01: "I pick one new utensil power after each win" is gone, and the change list does not say so
- **Severity / area / owner:** major / pipeline / L
- **Evidence:** `bundle.json`: `progression.draft: []`; four `upgrades` (Heavy Ladle, Deep Pot, Quick Whisk, Extra Heart); verify warnings `item.unobtainable` for `deep_pot`, `quick_whisk`, `extra_heart`; `heavy_ladle` is the item of the Utensil Rack chest at x 81, before the waves and the Golem; Whisk Boots (dash) in a chest at 59.5,21, also before the Golem, while its text and the Golem's defeat line say Chef Gristle gives them after the Golem. No checklist line was written for the power choice, so nothing failed and `Job.changes` is silent.
- **Expected:** after each boss, a choice of one of three utensil powers (the `level_ups` draft the engine has), or a change line saying it is not made.
- **First guess at the cause:** the brief's checklist had no requirement for a choice after a boss win (the plan's loop sentence says it), and the compile turned the written upgrades into items with no source; nothing ties `upgrades` to a draft when `progression` is not `level_ups`. Guess; not traced in code.
- **Why the build did not catch it:** `item.unobtainable` is a warning; no check compares the prompt's "after each win" with the progression.

### c-kt-02: "Just the bosses" is a walk with chests and three waves before the first boss
- **Severity / area / owner:** major / pipeline / L
- **Evidence:** region beats `intro > npc > rest > landmark > treasure > treasure > landmark > waves > boss > exit` and `intro > npc > rest > landmark > gauntlet > landmark > boss`; the real player spent 174 s and four deaths on the waves before seeing the Golem (`011`). The sheet's answer reads "Skip the walking: fight one big boss after another"; the checklist line "with no walking between them" is checked only as a count of bosses.
- **Expected:** for `structure: bosses`, places that are boss arenas with at most a short lead-in; or a change line.
- **First guess:** the model writes the beats and nothing holds a boss-rush structure to boss-only beats (guess).

### c-kt-03: (to #135) In the Golem's arena the tracker and marker name the Grand Souffle and the far exit; no step names the Golem
- **Severity / area:** minor / sim (guide)
- **Evidence:** `034`, `105`: tracker "Defeat the Grand Souffle in the Grand Oven. Take the exit at the right end of the Pantry Pit.", marker "the way to the Grand Oven 20 m" over the Golem, for 41 minutes. `sealedRoomGuide` (`packages/sim/src/guide/index.ts`) leaves boss arenas out (#135's fix: "not a boss arena"), which is right when the boss is the stage's target and wrong here, where the stage names another boss.
- **Filed as:** a comment on #135.

### c-kt-04: Two Grand Souffles are placed in the Grand Oven; the final fight is in the gauntlet room
- **Severity / area / owner:** minor / worldgen / L
- **Evidence:** `buildWorld(spec, 183261282)`: the_grand_oven spawns `grand_souffle` at 79.5,22 in room `gauntlet_4` and at 132.5,21 in room `boss_2`; the gauntlet's exit door (o4) and the boss room's exit (o6) are both gated `boss grand_souffle`. Every bot fight with the Souffle happens at x 55 to 84 ("gauntlet beat"); the boss room with the Serving Hatch beyond is never used. `inspect.md` World table: the_grand_oven "boss 2".
- **Cause (read in code):** `buildArenaOnce` (under `buildSideArena`) in `packages/worldgen/src/side/arena.ts` makes the region's first combat beat the arena, and `arena()` treats any non-waves beat as a boss fight when the region has a boss (`isBoss = beat.beat === "boss" || (!!bossId && beat.beat !== "waves")`), spawning the boss; the later `boss` beat is then built by `runBeat` and spawns it again. The ladder's "lost its ambush" left a gauntlet as the first combat beat.
- **Expected:** one Souffle, in the boss room; the gauntlet room holds the gauntlet's enemies.
- **Why the build did not catch it:** `checkWorld` passes two spawns of one boss; the bot wins the first.

### c-kt-05: The bot softlocks over a flat floor: it wants a dash nothing asks for, and treats an opened waves door as a wall
- **Severity / area / owner:** minor / verify / L
- **Evidence:** `botplay.md`, high skill on the play seed and seed 2: after the Golem, "defeat grand_souffle: needs ability dash: open the chest with whisk_boots", then "no jump route from the ledge at x 127-172, y 22 to 59.5,21.0". verify's re-run: mid bot at the chest's block, "no jump route from the ledge at x 57-61, y 21 to 171.5,20.0". The built Pantry Pit floor (row 22) is flat from x 40 to 171, the chest sits on a one-tile block; the only things between are doors o8 and o9 of the waves room (o9 gated `clear`, open after the waves) and o10/o11 of the boss room. No door or connection in either area has an ability gate.
- **First guess:** the bot's route model (`packages/verify/src/dynamic/brain.ts`, `ensure` and the reach model) counts a waves-room door as closed after the room was cleared, and derives "needs dash" for the Souffle from the second Souffle's placement (c-kt-04) or from geometry it cannot route. Guess.
- **Why it matters:** a playtest lost to a bot fault is a reason for the ladder to cut; this game shipped with one of verify's three playtests failed this way, and the ladder ran all nine rungs (guess that this drove the cuts).

### c-kt-06: A playful kitchen is drawn as a dungeon and a temple
- **Severity / area / owner:** minor / assets (with pipeline) / I
- **Evidence:** the start shows a gallows with a hanging cage (`004`); Bone Chest, Bone Sign, Bone Checkpoint, a skull door, wall shackles and bones (`assets.json`: `objtype:chest:dungeon` `obj_chest_crypt`, `prop:dungeon:small` `prop_dungeon_bones`); the Grand Oven is `temple` (prayer cushions, bell tower, offering stone). The title card is a bright bakery town. Region biomes are the model's (`dungeon`, `temple`): the vocabulary has no kitchen or bakery biome, and the props follow the biome.
- **Expected:** props that fit a kitchen in a playful game (pans, sacks, ovens), and no gallows.

### c-kt-07: Four and a half hearts at full health
- **Severity / area / owner:** polish / runtime / D
- **Evidence:** `004`, `005`: `hp 90/90` and the heart row shows four full hearts and a broken one; tough gives the player 0.9 of the standard health, and the HUD draws hearts of 20.
- **Expected:** a full row at full health (hearts sized to the maximum, or five full hearts).

### To existing issues (`issues-c-additions.json`)
- **#48** (Job.changes): line 1's "the boss is Grand Souffle" for a game with two bosses (`instead()` in `promises.ts` ignores `n`); line 10 says "less health" where balance then raised it x2.5; the power after each win, the walking and the Golem's quest stage are not mentioned; the boss cut sits behind "And 7 more changes like these".
- **#50** (text promises what the game lacks): tagline and synopsis "three giant kitchen monsters", Recipe Card "Odd trades the set for a heart" (Odd cut), Whisk Boots "Chef Gristle gives them to you after you beat the Dough Golem" (a chest before it), the Golem's defeat line "Take the Whisk Boots", Gristle's `gristle_after` "Dash past the steam" (the Boiling Hall is cut), Extra Heart with no description.
- **#51** (tough plays gentle): the attacks are flattened to the floor and halved, toughness comes back as health x2.5 and body contact.
- **#135** (the guide in a shut room): c-kt-03.
- **#185** (visual check skipped without a word): skipped here without being asked ("behind schedule"), on the Savant path.
- **#94** (games shorter than asked): "quick" (five to eight minutes); the bots finish in 1:46 to 3:16.

## What worked well

- The art for the stars of the prompt: Pip as a tiny line cook with a toque and a pot lid, a Dough Golem with rolling pins, a gingham bandana and an apron with a windmill (`034`), and a Grand Souffle on the title card; the two generated weapon pictures (Ladle, Pot Lid) fit.
- The first frame answers all three questions at once (hero, person to talk to with a pin, the goal card and tracker).
- In the waves room the guide says what opens the doors ("Clear the room: the doors open when every enemy is down."), the #135 fix at work.
- The text is plain and playful ("I'm flat as a pancake. Take the Whisk Boots and rise to the next hall."), the death card names the killer and the place, and the run had no console error or failed request in 45 minutes.
- The reference check compared the game with Bit Bounce (0.53) and took nothing, as it should (`REFERENCES-LIVE.md`).

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high (play seed) | won / won / softlock (bot fault, c-kt-05); 6 of 9 over three seeds |
| Bot: simulated minutes to finish (mid, play seed) | 3:06 |
| Bot: falls (low / mid / high, play seed) | 0 / 1 / 0 |
| Real player: sim minutes played, share reached without an injected jump | 43.7 min (2625 s), all without injection; stopped at the first boss (stage 2 of 2, 0 of 2 bosses) |
| Real player: deaths, hits by cause | 82 (4 in the waves, 78 to the Golem); 773 hits: Golem body 683 (88%), Golem shots 31, sweep 23, Crumb Biter bodies 14, Whisk Wisp bodies 14, Wisp swoops 8 |
| Real player: Golem health per fight | 1536 at each intro; 261 taken on average, lowest 1184 (77%); fights 12.2 to 17.8 s |
| Console errors / failed requests / HUD findings | 0 / 0 / 0 |
| Visual check | not asked (0 screenshots), skipped for time |
| Issues: blocker / major / minor / polish | 0 / 2 / 4 (one as a comment on #135) / 1; plus comments on #48, #50, #51, #94, #185 |
