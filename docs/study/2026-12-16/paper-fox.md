# Fox Fold (`paper-fox`, round C)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/3pfqqjq8su849r2u` (published, v1, "Edit game, 3 of 3 edits left") |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/3pfqqjq8su849r2u/v1/bundle.json` |
| Job / game / seed | `uxny8i9ys24c2xh8` / `3pfqqjq8su849r2u` / `1392889390` |
| Kind | top view, 2D render, regional: three `top_chambers` places; sheet genre `roguelite_chambers`; `lose.death: permadeath` |
| Made | 2026-12-16 on the live Milestone 2 site, 02:08:36 to 02:10:55 UTC: 139 s from the job to done (the done page's dial: 1:43 after the plan), $1.11 (254,308 tokens in, 20,858 out, 8 images) |
| Models | default |
| Data | `docs/study/2026-12-16/data/paper-fox/` (`config.json`, `intake.json`, `state.json`, `job.json`, `game.json`, `bundle.json`, `assets.json`, `timeline.jsonl`, `plan-0.json`, `inspect.md`, `botplay.md`, `web/` pages of the making, `live-1` to `live-4`: the four real-player runs' `report.md` and `log.jsonl`) |

Config: `scripts/study/rounds/c/` (round B's `13-paper-fox.json`, held back in round B; this prompt had never been made before).

## The request

**Prompt.** A game of short runs. I am an origami fox folding my way through a paper mansion, room after room. Every room has paper cranes, ink blots and scissors traps; after each room I choose one of three folds that change how I attack or move. If I fall I start a new run with a different chain of rooms. The Shredder waits in the last room.

**Sheet.** Intake's summary: "A paper fox runs through randomly chained paper-mansion rooms, picking one fold upgrade after each room until a boss waits at the end." (`web/02-sheet-as-offered.webp`). The config's `structure: runs` and `progression: level_ups` were not asked: the genre question ("One more run: Fight room to room, pick a power-up after each; dying starts a fresh run.") was preselected as `roguelite_chambers` and sent as offered. Sent: genre `roguelite_chambers`, combat **ranged** (preselected `mixed`), length standard, difficulty standard, narrative light, tone playful, notes empty. 18+: not asked. Controls: the left-handed layout (move I J K L) with Special rebound to A ("Left-handed, 1 change"); the game has no special weapon (`player.special` empty), so that change does nothing. The pause and "What now?" cards show the creator's keys (`012-what_now`).

**Plan review.** Shown and approved as offered after 1.7 s (`plan-0.json`, `web/05-plan-0.webp`): "Fox Fold", three places (Folded Foyer: "Teaches shooting, rolling and your first Fold picks; Crumple Pup King waits at the end"; Ink Study: spawners, lobbed stamps, "first shop at Crease's Stall"; Shred Hall: "scissors traps, staplers and confetti; the Shredder waits in the last room"), Kit, Crease (a paper frog shopkeeper), Old Pleat (a paper crane mentor), a five-part story ("You beat the Crumple Pup King ...", "You pop the Inkwell Queen ..."), 12 minutes. The plan says nothing about runs, a new chain after a fall, or how often a Fold is offered.

## How generation went

| Time (UTC) | Stage | Seconds | Notes shown |
|---|---|---|---|
| 02:08:36 | Reading your idea | 6.2 | |
| 02:08:42 to 02:09:10 | Designing the game (plan) | 28.1, then review 1.7, then 0.01 | "Writing the plan", "Plan ready", "Building the plan you approved" |
| 02:09:13 | Planning the world | 14.8 | Building the world |
| 02:09:29 | Writing, casting and painting | 14.4 | Writing dialogue, encounters and text; Checking the game's text |
| 02:09:29 | Choosing the art | 57.2 | Finding art (in parallel) |
| 02:09:43 | Playtesting | 32.7 | Playing the game |
| 02:09:50 | Fixing what the playtest found | 25.1 | "Adjusting the game (counts, bosses)", "(bosses, summons)", "Reworking what the playtest found" (a model round: $0.74 to $0.97), "Softening the fights", "Playtested" |
| 02:10:25 to 02:10:55 | Packaging | 29.5 | Final look (`needs_shots`) |

`Job.changes`, as the done page showed them (`web/08-done.webp`):

1. "The boss "The Shredder" was made easier to make the game playable: it has less health and its attacks are softer."
2. ""Defeat the Shredder in Shred Hall" lost a step to make the game playable: "Clear the Ink Study rooms"."

The build's playtest sentence: "Playtested for a balanced game: our test player (average skill), a simulated player that reacts later than a bot, makes mistakes and has a limited number of tries, beat The Shredder on the first try in a test fight, but lost the game when playing it through."

### Each change line against the bundle

There is no build record of a finished job, so "before" is read from what the bundle and the timeline show.

| Line | Mark | Evidence |
|---|---|---|
| 1. The Shredder easier: less health, softer attacks | **true, incomplete** | The shipped boss sits at the floor: toughness 1, every one of its nine attacks power 1 and speed 1. The note "Adjusting the game (bosses, summons)" is `bossFix` and `summonFix` (`packages/pipeline/src/stages/fixes.ts`); phase 2 now holds only `ring` and `leap`, which is what `summonFix` leaves when it takes a summon out of a three-attack phase. The line does not say the Shredder no longer summons, and the text still says it does: the phase-2 banner "The Shredder summons Confetti. Keep rolling." and its bark "Confetti, eat them!". Every bot beats it on the first try with **0%** health lost (18.6 to 28.2 s). |
| 2. The quest lost "Clear the Ink Study rooms" | **true for the tracker, false for play** | The quest has no `clear ink_study` stage now. But the way from the Ink Study to Shred Hall is still gated by `{kind: "clear"}` (`regions[1].connections[0]`), so the player must still clear the Ink Study; only the tracker stopped saying so. After "Reach the Big Inkwell" the next step is "Reach the Shredder Pit in Shred Hall. Take the north exit from Ink Study." while that exit is shut; the one line left that says what opens it is the stage-4 toast "Clear the last rooms of the Ink Study to open Shred Hall." The low bot on the play seed stalled exactly there ("no headway on go reach landmark shredder_pit", 174 s and 199 s) before it died (c-pf-04). |
| (not listed) First-room enemies made harder | **missing** | `balance`: `crumple_pup.damage` x1.25 and `ink_blot.damage` x1.25. Auto-balance found the Folded Foyer trivial (`playtest.region_trivial`: "0% health in 53s") and raised it. A Crumple Pup's touch is 7 of the fox's 100. These are the foes that killed the real player (addition to #48). |

What of the prompt did not arrive: a new chain of rooms after a fall (c-pf-01), a Fold after each room (c-pf-02), scissors traps (the "Scissor Snapper" is a charging enemy in the last floor only; there is no trap object or hazard anywhere), paper cranes in "every room" (Paper Cranes are in the Ink Study only).

## What was asked against what was made

| Asked | Made | Verdict |
|---|---|---|
| A game of short runs | One life (`permadeath`); one run is the whole 12-minute game (three floors of 11 rooms, 3:44 to 5:46 for the bots); a fall ends it and "Play again" restarts it | weaker |
| An origami fox | Kit, `chr_origami_fox`, an orange paper fox ![fox](img/paper-fox-04-crumple-pup-hound.webp) | has it |
| A paper mansion, room after room | Folded Foyer (castle set drawn with library art), Ink Study (library), Shred Hall (factory); sealed chambers in a chain | has it |
| Paper cranes, ink blots and scissors traps in every room | Ink Blots in the Foyer and the Study, Paper Cranes in the Study only, scissors as a charging enemy in the last floor; no trap | weaker |
| After each room, one of three folds that change attack or movement | Eleven Folds (extra dart, pierce, fire rate, damage, area, heal on kill, speed, roll cooldown, crit, max health, luck), offered three at a time **on a level-up**: the mid bot had 1 Fold entering the Ink Study, 3 entering Shred Hall, 5 at the boss | weaker (c-pf-02) |
| If I fall, a new run with a different chain of rooms | The same world every run (same seed); nothing kept | **lacks** (c-pf-01) |
| The Shredder in the last room | The Shredder, Eater of Every Page, three phases, in Shred Hall's last room; drawn as a brass Boiler Engine | has it (art: addition to #61) |
| Ranged, standard, playful (sheet) | Paper Darts and a charged Big Crane Shot, twin-stick aim; "BALANCED" badge; bright playful text | has it; for "standard" see c-pf-03 |

### Is it really "short runs"?

No, not in the sense the prompt and the sheet ("dying starts a fresh run", "A fresh run every time through chains of rooms") give it.

- **A new run after a loss:** yes, in that one fall ends the game ("One life: if you fall, the run ends and starts over from the beginning." on the title, `img/paper-fox-01-title.webp`) and the end card's "Play again" starts again in the Folded Foyer.
- **A different chain of rooms:** no. `GameController.restart` (`packages/runtime/src/player/controller.ts`) makes a new sim on `this.world` with `this.seed`; the world is built once from `spec.meta.seed`. All four real runs started at 12.5,56.5 with the same 11 foes in the same places (first Crumple Pup at 13.5,37.5). The bots show the generator can make other chains from this spec (seeds 1 and 2), but the player never gets one.
- **Choices between rooms:** the Fold draft is real and is a choice of three, but it comes with experience levels, not rooms (c-pf-02). The `choice` beat between chambers is two chests on pedestals (`packages/worldgen/src/top/beats.ts`), not a Fold.
- **Something kept between runs:** nothing (no currency, unlock or Fold carries over; the prompt did not ask for it).

## The first frame

![first frame](img/paper-fox-02-first-frame.webp)

`live-1` `006-briefing` (the first frame with the HUD, before any key):

- **Who am I:** not clear. Kit and Old Pleat stand on the same spot (the play seed's start anchor and Old Pleat's spawn are both 12.5,56.5), so the middle of the room holds one grey-and-orange tangle of a paper crane over a fox. The fox alone is first seen about 19 s later, after the talk, when it walks away (`013-guide`). c-pf-06.
- **Who to talk to:** told, not shown: the bottom chip "U Talk to Old Pleat", the hint "Use I J K L to walk.", and the goal card's "FIRST Talk to Old Pleat at Pleat's Perch in Folded Foyer." Old Pleat is the tangle; a "!" marker appears over it once the card closes (`007-first_play`).
- **Where the goal text is:** plain and in two places: the "YOUR GOAL" card in the middle ("Defeat The Shredder in Shred Hall to jam it and save the paper mansion." with the first step) and the tracker top right. Five hearts, "Lv 1" and the Paper Scraps count top left; the roll (Shift) and Big Crane Shot (D) buttons bottom right.

## Playthrough

### In Node with the bots

Source: `data/paper-fox/botplay.md` (three skills on the play seed and on seeds 1 and 2, the shipped balance).

| Seed | Low | Mid | High |
|---|---|---|---|
| 1392889390 (play) | lost 3:29, Ink Study, an Inkwell | **won 4:50**, 0 deaths | **won 3:44**, 0 deaths |
| 1 | lost 2:50, Ink Study, a Rubber Stamp blast | won 5:46 | won 5:08 |
| 2 | lost 2:15, Ink Study, poison | softlock 1:33, Folded Foyer | softlock 1:55, Folded Foyer |

- **Folded Foyer:** 0 damage in all nine runs (44.8 to 79.2 s). Seven of nine clear it.
- **Ink Study is the wall:** every death of every run is there (three low-skill deaths); on the play seed the mid bot took **95** damage (of 100) there; verify's own re-run warns `playtest.permadeath_harsh` ("the mid-skill bot lost 86% of its health in ink_study ... a first-time player would likely lose the whole run there") and `human.stuck` ("the average profile gave up").
- **Shred Hall and the Shredder:** 10 to 67% of health in the hall; the boss on the first try with 0% lost by every skill that reached it.
- **Folds the mid bot took (play seed, from its saved states):** Swift Roll (level 2, at the Ink Study), then Sticky Glue and Wide Wing (level 4, at Shred Hall), then Gold Foil and Twin Fold (level 6, at the boss). Gold Foil Fold took its maximum health from 100 to **101** (c-pf-07).
- **Seed 2, on another world of this spec:** mid and high stand still at full health in the Folded Foyer for 90 s (at 32.7,53.3 and 77.4,52.3) with 1 and 3 kills and stop as softlocks; low skill, on the same world, clears the Foyer in 58 s. A flood fill over that world's Foyer (doors open) reaches all nine foes, so it is not an enclosed enemy; it looks like a bot stall at a door, not a world fault (not read further). The shipped world has no such stop.
- **Verify now, full:** 1 error, `inject.quest_stage` on stage 5 ("Reach the Shredder Pit ... did not complete: time"), from the injected situation; the whole-game bots reach and pass it, so this is the injection's time budget (#214) rather than a fault a player meets.

**What the mid bot does in the Folded Foyer that the script does not** (trace `mid-s1392889390.jsonl` against `live-1/log.jsonl`): it walks the same corridor (x 15 to 31 in 3 s, the spot where the script died at x 31.2), stops at 33.6,56.2 for one second while it shoots the room's foes from range, and walks on; it is at x 80 by 12 s and never below 100 health in the Foyer. Its fight (`packages/verify/src/dynamic/combat.ts`) keeps a stand-off distance for a ranged weapon, backs off when a foe is too close (`tooClose`), plans each step against the bodies and telegraphs it predicts, rolls where its skill uses the dash, and aims at the foe. The script does none of these (next section).

### In the real player

Four runs on the live page from a fresh start (`live-1` to `live-4`, guide mode, 640x360, no injected jump), each ending at the first death because a run ends there. 0 console errors, 0 failed requests, 0 HUD findings in each.

| Sim s (run 1) | Frame | What happened |
|---|---|---|
| 2.1 | `002-title` | The title card is right for the prompt: an origami fox, paper cranes, scissors, a stapler, and a toothy paper-shredder on a throne ![title](img/paper-fox-01-title.webp). Tagline, goal, the synopsis "refolds stronger after every cleared room", and the permadeath note. |
| 4.3 to 7.7 | `003` to `005` | Three intro lines: the goal, "Start in Folded Foyer. Talk to Old Pleat at Pleat's Perch.", "Clear each room to pick a Fold that makes you stronger." |
| 9.2 | `006-briefing` | The first frame (above). |
| 16.6 to 20.9 | `009` to `011` | Old Pleat (portrait: the generated paper crane, good) "Welcome, little Kit. Clear the enemies in Folded Foyer. Each cleared room lets you pick a new Fold. Then you can face the Shredder in Shred Hall." ![Pleat](img/paper-fox-03-pleat-fold-line.webp), then the Shredder tip. Tracker: "Defeat every enemy in Folded Foyer (11 left)." |
| 23 | `012-what_now` | What now: goal, next step, the creator's keys (Move I J K L, Aim Mouse, Paper Darts F, Big Crane Shot D, Dodge Shift, Interact U). |
| 28.3 | `013-guide` | The first chamber, doors shut; the guide "Clear the room: the doors open when every enemy is down." (the #135 line, now there); hint "Press F to fire the Paper Darts."; a Crumple Pup closing in ![closing in](img/paper-fox-05-closing-in.webp). |
| 29.9 to 40.5 | (log) | 18 hits in 10.6 s while the fox stands at 31.2,55.2 (it moves 0.4 tiles in that time): Crumple Pup body 10 x 7 = 70, Ink Blot hop 2 x 12 = 24 (the hop shows a circle telegraph), poison ticks 6 x 1 = 6. The pup is at 0.00 to 0.04 tiles from the fox throughout. The script fired 16 darts; 1 hit (killing the Ink Blot). |
| 40.9 | `014-death` | "The poison wore you down in Folded Foyer. Heal before you go on, and keep away from what hurt you." with a **Try again** button and "Knocked down 1 time" ![poison card](img/paper-fox-06-poison-card.webp) |
| 45.7 | `015-ending_lost` | GAME OVER, the same line, 0:25, 1 defeated, 36 damage dealt, 100 taken, "Play again" ![game over](img/paper-fox-08-game-over.webp) |

Runs 2 to 4 are the same up to the first chamber, then:

| Run | Death (sim s) | Damage by source | Darts fired / hits | Card |
|---|---|---|---|---|
| 1 | 40.5 | Crumple Pup 70, Ink Blot 24, poison 6 | 16 / 1 | "The poison wore you down ..." |
| 2 | 42.5 | Crumple Pup 98, Ink Blot 12 | 21 / 0 | "An Ink Blot knocked you down ..." ![ink blot card](img/paper-fox-07-ink-blot-card.webp) |
| 3 | 42.3 | two Crumple Pups 35 + 70 | 22 / 1 | "A Crumple Pup knocked you down ..." |
| 4 | 45.3 | Crumple Pups 7 + 77, Ink Blot 12, poison 6, 1 unknown | 20 / 2 (a pup and the Ink Blot) | "A Crumple Pup knocked you down ..." (`015-death`) |

`node scripts/study/live/fights.mjs` names the killing hit by the nearest foe, so it reports "body contact with crumple_pup" for run 1 (a poison tick, `src: 0`) and run 2 (an Ink Blot hop, `src: 7`); the table above reads each `player_hurt`'s `src`.

### The deaths in the first room: the game's fault or the script's?

**The script's.** What decided all four:

- **It does not move.** In `act.mjs` `fight()` a foe within 1.4 tiles gets no movement keys, only taps of the attack key; `kite()`, which keeps a distance, runs only for weapons that fire by themselves (`s.wpn.auto`), and Paper Darts are aimed. A Crumple Pup is a `chaser` and sits on the fox, so the script stands in its body for 10 to 15 s: 15 to 19 hits each run.
- **It cannot aim at a foe at distance 0.** `aim()` moves the mouse to the foe's position, which is the fox's own position; the darts leave along the facing (down, `dir` 1.57 rad) and miss: 0 to 2 hits from 16 to 22 darts.
- **It never rolls.** No dash in any run, although the hint "Press Shift to roll. You cannot be hurt while rolling." was shown (`live-2/012`) and Old Pleat said to roll.
- **It gives up and stays.** `gave-up-foe` after 8 s without the pup's health moving, and it keeps standing there.

The bots on the same world take **0 damage** in this room (above), the build's own check calls it trivial, and a person who steps away from a pup and shoots it kills it with one dart (run 4's one hit on a pup did 12 and killed it). So the first room is not too hard for "standard".

What the game adds, none of it deciding:

- **Poison with no warning:** the Ink Blot (`element: poison`) poisons on its hop; the only sign is a green tint on the fox's body (`render2d/entities.ts`); no status icon, no hint, nothing in the region banner ("beat the Crumple Pups and Ink Blots") or the sign ("Roll to dodge ink"). Its share was 6 of 100 in runs 1 and 4, 0 in runs 2 and 3.
- **The card blames the last tick:** run 1's card says poison wore the fox down when a Crumple Pup did 70 of the 100 and the poisoner had been dead for 5.7 s; run 2 blames an Ink Blot for 12 of 110 (addition to #134). Its advice, "Heal before you go on", cannot be followed: there is no heal in the Foyer (the Tape Patch and Glue Pot are sold in the Ink Study, Sticky Glue Fold needs a level-up), and after a permadeath fall there is no "on".
- **"Try again" that does nothing:** the down card shows its respawn button in a permadeath game; the run ends 1.5 s later whatever is pressed (c-pf-05).
- **Pups hit 25% harder than written** (auto-balance, not told, addition to #48).
- **No knockback that frees the fox:** a contact hit pushes the fox at 7 tiles/s for 0.12 s, about half a tile, and the chaser follows; a person has to move or roll out.

What would show whether a person passes the Foyer is the same run with a script that kites aimed weapons (`kite()` for `s.wpn.ranged`) and rolls out of contact; the bots say yes.

## Issues

Severity and area as in the template. Keys in `issues-c.json` (new, `c-pf-NN`) and `issues-c-additions.json` (existing issues).

### c-pf-01: every run is the same chain of rooms; nothing differs after a fall
- **GitHub:** [#220](https://github.com/tomavia-game/gen_engine/issues/220)
- **Severity / area:** major / runtime (with verify: the extra worlds must be proven). Owner L.
- **Evidence:** the prompt "If I fall I start a new run with a different chain of rooms"; the sheet's own genre "dying starts a fresh run", onboarding "A fresh run every time through chains of rooms" (`packages/design/src/onboarding.ts`); the four live runs start in the same world (start 12.5,56.5, the same 11 foes at the same spots). `restart` in `packages/runtime/src/player/controller.ts` creates the new sim on the same `this.world` and `this.seed` (confirmed in code).
- **Reproduce:** game `3pfqqjq8su849r2u`; die, press "Play again"; the Foyer is the same.
- **Expected:** a `roguelite_chambers` game gives each run another world from a set of seeds the build proved (the bots already play seeds 1 and 2; seed 2 softlocks two skills, so those worlds need the same proof as the shipped one), or the sheet and text stop promising a fresh chain.
- **Why the build did not catch it:** nothing compares the genre's promise with what a restart does; verify proves one seed for play.

### c-pf-02: the text promises a Fold after every room; Folds come with levels, five in a whole run
- **GitHub:** [#221](https://github.com/tomavia-game/gen_engine/issues/221)
- **Severity / area:** major / pipeline (with sim). Owner L.
- **Evidence:** synopsis "refolds stronger after every cleared room"; intro "Clear each room to pick a Fold that makes you stronger."; Old Pleat "Each cleared room lets you pick a new Fold." (`img/paper-fox-03-pleat-fold-line.webp`); the region sign "Pick a Fold after every fight."; the brief's twist "After every room you refold yourself" and checklist line "After rooms you pick from three Folds". The engine opens the draft on a level-up (`packages/sim/src/logic/progression.ts`, `grantXp` and `openDraft`); the mid bot reached level 2 after the Foyer's 11 rooms and had 5 Folds at the boss after about 33 rooms and 70 kills.
- **Expected:** either a draft when a chamber's doors open (a `room_cleared` draft for `top_chambers`, the loop the genre card sells), or text that says "Level up to pick a Fold".
- **Why the build did not catch it:** `has_upgrades` passes on any upgrade; no check compares a promise of "after each room" with how drafts are triggered. Pattern card `chamber_run_rhythm` (`packages/design/src/cards/runs.ts`) asks for `xp: true` with a draft, which gives level-ups, while the genre's own words say "pick a power-up after each".

### c-pf-03: a "balanced" permadeath game ships although the build's own average player lost it and the mid bot nearly died in the Ink Study
- **GitHub:** [#222](https://github.com/tomavia-game/gen_engine/issues/222)
- **Severity / area:** major / pipeline (repair ladder), with verify. Owner G.
- **Evidence:** the playtest sentence shown to the creator ("... but lost the game when playing it through"); verify's re-run on the shipped spec: `playtest.permadeath_harsh` (mid bot 86% of its health lost in the Ink Study), `human.stuck` ("the average profile gave up"), both warnings; the study's bots: the mid bot takes 95 damage of 100 in the Ink Study, every low-skill run dies there on all three seeds. The ladder's answer was to soften the Shredder (beaten at 0% health lost by every skill) and to drop a tracker step that does not open anything (c-pf-04), and auto-balance made the Foyer, which nobody found hard, 25% harsher.
- **Expected:** for "standard" ("A fair challenge most players finish") with one life, the build eases the place where its average player and the mid bot nearly die (the Ink Study: its Inkwells, Rubber Stamps, poison) before it ships, or fails the "standard" promise loudly; softening a boss nobody struggled with is not an answer to a region fault.
- **Why the build did not catch it:** `permadeath_harsh` and `human.stuck` are warnings; `verdict` counts any won mid-bot run; the ladder's fight rungs went to the boss (the human profile "beat The Shredder on the first try in a test fight").

### c-pf-04: the change line says "Clear the Ink Study rooms" was dropped, but the way on still opens only when the Ink Study is cleared
- **GitHub:** [#223](https://github.com/tomavia-game/gen_engine/issues/223)
- **Severity / area:** minor / pipeline. Owner L.
- **Evidence:** change line 2; quest `stop_the_shredder` has no `clear` stage for the Ink Study; `regions[1].connections[0]` is `{to: "shred_hall", gate: {kind: "clear"}}`; the next tracker step "Reach the Shredder Pit in Shred Hall. Take the north exit from Ink Study." points at the shut exit; the low bot stalls there (174 s, 199 s) and dies.
- **First guess at the cause:** the model repair round ("Reworking what the playtest found") removed the stage; `changes-lost.ts` reports it as lost; nothing removed or reported the gate that still asks for it. A stage dropped while its region's gate stays should either stay or have its line moved into the next stage ("Clear the Ink Study, then reach the Shredder Pit").
- **Why the build did not catch it:** the bots clear rooms on their own; no check compares a `clear` gate with the tracker's steps.

### c-pf-05: in a permadeath game the down card offers "Try again", which does nothing
- **GitHub:** [#224](https://github.com/tomavia-game/gen_engine/issues/224)
- **Severity / area:** minor / runtime. Owner C.
- **Evidence:** `img/paper-fox-06-poison-card.webp`: "Try again" and "Knocked down 1 time" under the death line; 1.5 s later the GAME OVER card. `DeadScreen` (`packages/runtime/src/ui/screens/Menus.tsx`) always renders the respawn button; `modes.ts` ignores the respawn message when `lose.death` is `permadeath` and ends the game after 1.5 s (confirmed in code).
- **Expected:** with permadeath the down card says the run is over (or goes straight to the end card) and offers no respawn.
- **Check to add:** runtime test: the dead screen of a permadeath spec has no "Try again".

### c-pf-06: Old Pleat stands on the player's start: the first frame shows one fox-and-crane tangle
- **GitHub:** [#225](https://github.com/tomavia-game/gen_engine/issues/225)
- **Severity / area:** minor / worldgen. Owner L. Related to #139 (sprites merge when walking into a person) and #209 (the first frame).
- **Evidence:** `img/paper-fox-02-first-frame.webp`; the play seed's world: start anchor and `old_pleat` spawn both at 12.5,56.5 (on seed 2 one tile apart, 12.5,57.5).
- **First guess at the cause (guess, not confirmed):** `buildTopChambers` (`packages/worldgen/src/top/chambers.ts`) sets the arrival at the first room's centre plus (0.5, 1.5) after the beats are placed; the `npc` beat's host is placed with `freeNear` on the same room centre, and `kit.safe` is pushed only after, so nothing keeps the arrival spot free.
- **Expected:** the first person to talk to stands a few tiles from the arrival, facing it, so the first frame shows the hero alone and the person beside.
- **Why the build did not catch it:** `checkWorld` checks reachability, not spawns that overlap the arrival.

### c-pf-07: Gold Foil Fold "You get more max health" adds 1% (100 to 101)
- **GitHub:** [#226](https://github.com/tomavia-game/gen_engine/issues/226)
- **Severity / area:** minor / pipeline (compile). Owner L.
- **Evidence:** `upgrades[9]`: `{stat: "max_hp", amount: 1}`; `max_hp` is a percent stat (`UPGRADE_STAT_IMPLS`, `packages/sim/src/logic/progression.ts`); the mid bot's saved state at the boss: `maxHp` 101 after taking it. Compile clamps a percent amount to 1..100 (`compile.ts`), so 1 passes. The other Folds are 10 to 15%.
- **Expected:** upgrade strength is a tier the model writes and compile turns into a number (the repo's rule "tiers, not numbers"), or compile lifts a percent amount below a floor (5%) to it.

### Additions to existing issues

- **#134** (the knockout card does not fit what happened): the card is chosen by the last hit alone (`deathCard`, `packages/sim/src/guide/death.ts`): "The poison wore you down" when a Crumple Pup did 70 of 100 and the poisoner had died 5.7 s earlier; "An Ink Blot knocked you down" when a Crumple Pup did 98 of 110. Its advice "Heal before you go on" in a permadeath game with no heal in reach.
- **#48** (Job.changes incomplete): the Foyer's Crumple Pup and Ink Blot damage x1.25 by auto-balance is not told; the Shredder's lost summon is not told while its banner and bark still announce it.
- **#61** (image allowance spent on minor sprites while the boss has no fitting picture): six pictures went to Paper Darts, Big Crane Shot, Tape Patch, Old Pleat, Scissor Snapper and Stapler Brute, while the prompt's named final boss, "huge clanking grey paper shredder with a wide toothy slot mouth", is the library's brass Boiler Engine (text score 3.7). The done page tells the creator the poor fits are "Ink Blot and Crease" (the Ink Blot's pick scores 24.8) and names neither the Shredder nor the Crumple Pup.
- **#55** (role and one shared word beat the look tags): the Crumple Pup ("crumpled white paper ball shaped like a small dog") is a realistic brindle War Hound in a red coat (`enm_fb_war_hound`, score 6.1, not flagged) ![war hound](img/paper-fox-04-crumple-pup-hound.webp); the Rubber Stamp is a Kobold Clerk; the Confetti Swarm shares the Paper Crane's picture.
- **#50** (text promises what the game lacks): Old Pleat's repeat line "Then beat the Crumple Pup King to open the way to Ink Study." (the miniboss beat places the region's toughest ordinary enemy, an Ink Blot; nobody is called King); the Shredder's banner "The Shredder summons Confetti. Keep rolling." and bark "Confetti, eat them!" after the summon was cut; the plan's "Inkwell Queen" is not in the game.

Not re-filed: the body-contact rule (known), #135 (here the guide does say "Clear the room: the doors open when every enemy is down."), #146.

**For the study harness (not a game issue):** `act.mjs` should kite aimed ranged weapons as it kites automatic ones, roll out of body contact, and not aim at a foe at distance 0; `fights.mjs` should name the killing hit by its `src`, not by the nearest foe.

## Visual check and reused art

- **The visual check ran:** asked once at 02:10:25, `state.json` `shots: {asked: 1, uploaded: 1, status: [200]}`, the page started 0.26 s after the ask.
- **Reference cards:** the build read 8 cards and compared 2; the closest published game was The Drowned Archive at 0.17; nothing was taken (`REFERENCES-LIVE.md`).
- **Art:** the library has an Origami Fox hero, Paper Crane, Ink Blob and Inkpot enemies, and paper props; the generated Old Pleat portrait and the title card fit the prompt well. Misfits are in the additions above.

## What worked well

- The look is the prompt: an orange origami fox, a paper-crane mentor, ink blots, an inkwell, a paper-shredder title card, warm library rooms.
- The opening is clear and short: three intro lines, a goal card with the first step, the mentor's two lines, and a tracker that counts foes ("11 left").
- The chamber guide line is right where #135 was: "Clear the room: the doors open when every enemy is down."
- The creator's left-handed keys reach every card.
- The Fold draft is a real choice of three, and the eleven Folds change attack and movement as asked.
- The build told the creator, honestly, that its own average player lost the game.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high (play seed) | lost / won / won; 4 of 9 over three seeds (mid and high softlock on seed 2, another world of this spec) |
| Bot: simulated minutes to finish (mid, play seed) | 4:50 |
| Bot: deaths (low / mid / high, play seed) | 1 / 0 / 0; all 3 deaths of all runs in the Ink Study |
| Bot: Folded Foyer damage | 0 in all nine runs |
| Boss first try (bots) | 3 of 3 skills that reached it (0% health lost) |
| Real player: runs / sim seconds per run / deaths | 4 / 46 to 48 / 1 each (Folded Foyer, first chamber, 40.5 to 45.3 s), no injected jump |
| Real player: damage taken from Crumple Pup bodies | 70, 98, 105, 84 of the 100 to 110 per run |
| Console errors / failed requests / HUD findings | 0 / 0 / 0 in each run |
| Issues | 0 blocker, 3 major, 4 minor new (c-pf-01 to c-pf-07); additions to #134, #48, #61, #55, #50 |
