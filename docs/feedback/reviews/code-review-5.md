# Code review 5: the Milestone 1 tree before it goes to `main`

2026-12-14, from 09:50 UTC. Independent readers (no part in writing the code, read-only, each given one slice and the project's rules) read the tree with the final tips of the mechanics, gallery, revise and controls streams merged (`5f7e558c`) against what is live (`f6758bc6`). The slices were chosen as the code that no reader had seen in its final form: revising and controls (reviewed once, early, in code review 1), play telemetry after the fixes of code review 3, and the simulation changes, which no reader had seen at all. Further slices were appended as their tips arrived: the visual plan (part f), the regional ladder (part d) and the fixes of code review 4 in the open-world and difficulty streams (part e), then the fixes the streams sent for parts d and e, read as merged on top of each other (part g), and, last, two readers who looked only for faults that exist between the streams' work and in no stream's own (part h).

The rulings are the lead session's. "Before the push" means the push of Milestone 1 to `main` waits for it. "Milestone 1 if small" means a tested follow-up tip by the time named to the stream, otherwise Milestone 2. Each reader's report follows the rulings word for word. One exception: in part d, finding 1, the list of the fifteen titles and the example names built from them are left out (they are the keys of `COMMON_PHRASE_NAMES` in `packages/design/src/names.ts`); nothing else in any report is changed.

## Rulings

### Part a: revising, controls, the no-fighting promise

No blocker. Authorization, the limit of three under concurrent requests, the publish order, proof before publishing, no retry on a provider's refusal and mature gating were all found sound.

| # | Finding | Ruling | Owner |
|---|---|---|---|
| a1 | "Refused" and "unsupported" can end after the paid run and are given back, so full runs can be repeated up to the per-game and per-day caps (about three times the intended spend per game) | Milestone 2: an outcome that ends after paid work counts or gets its own name. Now: correct the comment in `revision.ts` that says nothing was tried | E |
| a2 | The revision lock is taken before the content check, a model call inside a 30 s function; a killed function leaves the lock for up to 40 minutes with no job (unconfirmed timing) | Milestone 1 if it is a reorder: check the text first | E |
| a3 | The counters are added before the job is written; a death between them loses an edit for good | Milestone 2 | E |
| a4 | A record update that fails after the job is written leaves a job that never runs for 17 minutes and releases the lock twice | Milestone 2 | E |
| a5 | The bias loops have no deadline; an open-world revision can run into the worker's 900 s. A worker death after publishing refunds a published edit | The deadline check: Milestone 1 if small. The refund of a published edit: Milestone 2 | E |
| a6 | No per-address cap on revisions: a holder of many games' tokens can spend the global daily cap, which blocks creation for everyone | Milestone 1 if it reuses the per-address counter (12 attempts a day suggested); otherwise it is stated in the report to the owner | E |
| a7 | A controls save reads the raw `revisingJobId`; if clearing it failed once, saves answer 409 until a token holder's read clears it, and never with revisions switched off | Milestone 1 if small | D with E |
| a8 | The no-fighting repair moves only boss drops into chests; an item a quest needs that only enemies drop is lost, and the job fails where the creator asked for a peaceful game | Milestone 1 if small and tested, otherwise first in Milestone 2 | D |
| a9 | The API accepts the edit token from the query string on every route; the site never sends it so, and a token in a URL lands in access logs | Milestone 1: remove it, with a test | E |

### Part b: play telemetry

The privacy rule holds: no client string reaches a committed file, a prompt or a log line; ids are checked against the stored game at export; consent is checked before a collector exists; the collector fails open.

| # | Finding | Ruling | Owner |
|---|---|---|---|
| b1 | One accepted session can repeat its first-time events in every later batch: nothing caps stage-time histograms, reaches, falls, stuck, help or heat cells per session, so one address can set a game's medians. The test meant to prove otherwise gives the hostile sender one batch per session. A sender is counted as a new person each UTC day | **Before any export of real play.** The route refuses a repeated batch number per session and the export deduplicates first-time events per session before folding, with a test where one session sends many batches. If that is not merged at the push, Milestone 1 ships the collector and the route and the export's schedule is taken out until it is | H |
| b2 | The leftmost `X-Forwarded-For` is trusted, so a direct caller chooses its own address and the floors on people stop no determined caller | As ruled in code review 3: it needs a secret between the site and the API that only the owner can set. In the final report | owner |
| b3 | Per-game counters are spent before the per-sender checks; one address can use up a game's daily sessions and blank its data for a day | Milestone 2 | H |
| b4 | If the commit's push fails after the script wrote the private state, a game promoted in that run loses what was folded before the old cursor | Milestone 2 | H |
| b5 | The export can be started by hand from any branch with production credentials and would overwrite production's private state | Done by the lead: the job runs on `main` only. The script-level check: Milestone 2 | lead, H |
| b6 | The millisecond arrival key is now also the committed cursor | Milestone 2, with the two older items (missions section, the key) | H |
| b7 | The salt in the table lets a reader of the table link an address to a game for about two days | Accepted as documented (code review 3) | |
| b8 | Unconfirmed: whether a flood of telemetry requests shares the function's concurrency with the job routes | H states what bounds it | H |

### Part c: the simulation

Found sound: every switch that is off is identical to the old behaviour, no clock or unseeded randomness, old saves load, blasts are telegraphed for the whole fuse, a driving player is immune to the blast, wrecks are capped and cleared, the solver mirrors the new quest rule exactly, no boundary breach.

| # | Finding | Ruling | Owner |
|---|---|---|---|
| c1 | A burnt wreck stays "alive" with the same reference, and the guide's destroy target, the tracked vehicle of a steal stage and the side jobs' vehicle lookups do not skip wrecks. In "wreck three cars" the marker and the bot stay on the first wreck for up to 45 s | **Before the push.** Skip wrecks in every such lookup; a test per lookup | C |
| c2 | A driving player on a doorway is told "Get out to go in" and a guard is set that clears only off the doorway; getting out on the spot does nothing, and the bot never steps off and on. Very likely the cause of the stored city game's mission that sticks at its giver | **Before the push.** Getting out on the doorway goes in; the line stays true; the stored game's line is back to won | C |
| c3 | The new quest rule changes how published games play: a stage a conversation used to pass must now be played, and the bots never played it. In compile, `dropSpentAdvances` can remove the only source of a stage's completion | Before the push every live published game is verified on `main`'s code and on the merged tree (F, from the public bundles), and L shows what puts such a game right without a model. The compile case gets a test | L, F |
| c4 | The player's own vehicle finished by a blast gives 1.2 s to get clear, and the player is put out inside the blast; chained blasts outlast the invulnerability after a hit | If small, otherwise Milestone 2: a vehicle the player is in always gets the long fuse | C |
| c5 | A mount goes through the damage stages: it smokes, burns, "blows" and leaves a wreck, with a line that says so | **Before the push** if a mount can take damage at all: a mount is hurt and leaves; it never burns or explodes | C, B |
| c6 | `Math.pow` every tick in the driving code; engines need not agree on its last bit | If trivial: multiply | C |

### Part f: the visual plan, state visuals and effects

Read on the visuals stream's tip `de861152` (its diff from the merged tree). No blocker: nothing throws, no vehicle is drawn invisible, and an old game's wreck keeps its heading. Found sound: one derivation of a vehicle's damage (the old names are aliases with a test), no creator text in an image prompt, refusals never retried, failed slots never asked again, caps on particles, debris, decals and wrecks, a missing state ships with a `visual.state_uncovered` issue.

| # | Finding | Ruling | Owner |
|---|---|---|---|
| f1 | A mount that the sim blows up is drawn as an intact, bobbing animal in 3D after metal debris flies from it; the 2D renderer shows it burnt; the plan lists no state for a mount | Follows c5: once a mount cannot burn or explode in the sim (before the push), "a mount is drawn intact" is right and no blast is drawn for one. Then both renderers agree on a hurt mount, with a test | C, then B |
| f2 | The plan calls an effect "matched" when the library has art for it, but the renderers draw only three of those keys (and none of them in a regional game). Smoke, fire, a boat's water blast and wood and stone debris are reported matched and drawn by the stand-in | **Milestone 1, by 11:15 UTC**: an effect counts as matched only when the renderer of that kind of game draws its art: one exported list read by the plan and by the preload, with a test that they are one list. If it is late, the push goes with the overstatement written into the milestone notes and the evals leave effect keys out of the coverage column until it is merged | B |
| f3 | A vehicle drawn as the low-poly model, in a bundle that has the old single wreck picture, becomes one fixed picture that ignores its heading: the complaint this task started from, in a narrower case (Heat Run itself is fine) | Milestone 1 if small: a vehicle drawn as the model gets the charred model, which keeps its heading | B |
| f4 | Every element's explosion plays the orange fuel fireball once that art is loaded | Milestone 1 if small: the painted fireball only for fire and fuel; other elements keep their coloured blast | B |
| f5 | Close particles fade for every particle in first person, hit sparks included (not checked in a browser) | Milestone 2: fade only smoke | B |
| f6 | Images in flight can overshoot the dollar cap; a failed call is booked at nothing | Milestone 2. Bounded by the count cap (four images a game by default), and state images ship switched off | B |
| f7 | A state image is used without checking its background, that it is not empty, or that its outline is near the base sprite's | Before `PIPELINE_STATE_IMAGES` is switched on anywhere (it ships off): reject and fall back to the stand-in | B |
| f8 | A frame hitch when a wreck is first baked; textures held after a cache clear; a temporary script left in the tree | The script is removed now; the other two are Milestone 2 | B |

### Part d: the regional stream's tip (waves, the ladder, text, intake)

Read on `30accc67` (its difference from `a79490b2`) before it was merged. Found sound: determinism, the wave and boss bookkeeping across saves, the claim behind the one re-recorded request hash (exactly three unanswered open-world lines leave a side-view game's requests), every spec change additive, the narrow lock opening strictly narrower than the old one, a bot that reads nothing a player cannot see.

| # | Finding | Ruling | Owner |
|---|---|---|---|
| d1 | Fifteen real titles that are also ordinary phrases are protected only when they stand alone, so a real sequel's name (the title plus one more word) passes the check and the renamer | **Before the push.** No exemption by position: the title-cased phrase is protected wherever it stands. What the issue behind it was about is the replacement: a plain stand-in ("Autumn Moon Stag"), never invented syllables | L |
| d2 | Words such as "on my own" or "the only person" in a prompt put a line into the brief as a binding choice of the creator: no companions, allies, rivals, shopkeepers or crowds. The creator never saw or chose it | **Before the push: out of Milestone 1.** It returns as an answer the creator sees on the sheet | L |
| d3 | The repair that removes a conversation's spent quest advance removes one that does work when the talk stage is not the current stage, and its warning says the engine ignores the action, which is false there | **Before the push.** Only when the stage current at that moment is that person's own talk stage; a test for the other order | L |
| d4 | An arena's boss is now held until the last wave is cleared, in every game whose existing fields meet the condition; one wave enemy that cannot be killed keeps the boss away for good | Milestone 2 (the same risk a survive stage always had). The stored games that meet the condition are named in the stream's doc; the two live published games do not | L |
| d5 | A held boss can deal contact damage on the frame it appears, to a player standing on its spawn point, with no tell | **Before the push** (a fairness floor): no contact damage until the intro has shown for at least `FAIR.minTell`; a test | L |
| d6 | A door that is opened by its own use is now gated by the flag its own use sets, so it can never be used | In the tip if small, with a test | L |
| d7 | An empty chest is now a blocking error, and a ladder cut can create one with no rung that mends it | **Before the push**: the chest fill runs after every cut, or the code is a warning again | L |
| d8 | The last survive stage is given the waves of every wave region | In the tip if small: its own region's | L |
| d9 | The repair of a choice that decides nothing can turn a mercy or flavour option into a loss on a word list alone, and the creator is not told | In the tip if small: an option loses only when the win text or the solution names another as right; every repair is a line the creator reads | L |
| d10 | Text repairs rewrite or cut inside names ("Jumping Jack", "the Letter in a Bottle"); a cut quest's ordinary title makes the text pass drop sentences | In the tip if small: the spec's own names are never rewritten or cut | L |
| d11 | The sim writes some instructions differently for every published game (a boss who is a person, place nouns, honorifics, plurals) | Accepted: text only | |

### Part e: the open-world and difficulty fixes of code review 4

Read at `4711df2b`: the open-world stream's merge (`66c69553..324de208`: the stage rule, the unplayed-stage check, the finale settling, compile's stage drops, the pylon repair) and the difficulty stream's merge (`324de208..e43e5bbe`: the review 4 fixes in the human stage). Found sound: determinism and old saves under the stage rule (a record without the new field is played to the old rule), the guide's wording for each stage kind, the Interact rule and the bot's fallback (a person pressing Interact gets the same result), no clock or random reads in the simulation or the generator, a job cannot pass the worker's 900 s, balance does not compound across runs, and a game that no bot won does not ship. The lead verified e6 and e7 in the code before ruling.

| # | Finding | Ruling | Owner |
|---|---|---|---|
| e1 | When compile or the ladder drops a mission's first stage, that stage's completion actions run only when the new first stage is done, not when the mission is taken: a package the first stage handed over arrives after the delivery it was for | **Before the push.** A first stage that has completion actions is not dropped, or its actions move to the new first stage's begin; a test | K |
| e2 | An unplayed stage in a one-stage mission has no repair, so the job fails | Not live: in the tip that was merged (`683d0802`) the code is a warning. It goes with the return of the error in Milestone 2 | K |
| e3 | The plain-finale rungs, the cut of optional content and the clean-up block do not settle the finale's seal, so a job can end on `open.finale_open` after the ladder's own step; what settling changes is not told to the creator | Milestone 1 if small, with the ladder's results over the stored open worlds as evidence either way; otherwise Milestone 2 and a line in the Milestone 1 plan | K |
| e4 | A fight chain the time purse cut is left out of the judgement, and a chain can only be cut after a loss, so the seeds that remain are mostly winners: the verdict leans to "ok" and the boss is not eased | **Before the push.** A boss judged on fewer seeds than asked, where a cut chain had not won, is never "ok": the cut chain's losses count, or the result is unproven and the creator's line says the fight was only partly tested | G |
| e5 | With the whole-verify budget at 30 s, a regional job with 20 to 30 s left skips its playtests and ships on static checks alone, where it was played before | **Before the push.** The decision to skip the playtests keeps the old threshold; the larger number only plans the rungs that include the human stage | G |
| e6 | The pylon repair turns a pylon into a torch, but a torch with no flag starts lit and can never be used, so the stage stays impossible while the static check passes | **Before the push.** The converted torch starts unlit; a test on a pylon that has no flag, played by the simulation | K |
| e7 | Compile drops every stage that asks for a count of the game's currency, whatever the player holds ("Earn 500 coins" in a game that starts with none) | **Before the push.** Only a count the player is sure to hold when the stage begins | K |
| e8 | The stage rule changes published open worlds at play time: a talk needs a fresh conversation, a reach needs the player there, so a person who has died or stands behind a closed gate no longer passes from memory. Unconfirmed | The replay gate's lines for the stored open worlds and the check of every published game after the deploy are the evidence; a game that was won before and is not now is named in `docs/feedback/replay/README.md` with its cause | K, lead |
| e9 | Rules that name a stage number are not renumbered when a stage is dropped; a rule for the last stage never fires | Milestone 2 | K |
| e10 | A drop carries two world begin actions at most and loses the rest without a line; the ladder's drop moves begin actions to a place where spawns are no longer the mission's own | Milestone 2 | K |
| e11 | Two talks in a row with one person are still merged, although each is now a real conversation | Milestone 2 | K |
| e12 | When the clock cuts a later boss, the creator's line names only the boss that was measured and reads as if the game was played through | **Before the push** if it is a clause in the line | G |
| e13 | The clock is not bounded on a revision or a reverify, and several loops inside the stage are not gated by it | Milestone 2 | G |
| e14 | The sheet's help says the game is playtested at the chosen level; in an open world a steady bot plays the story missions | **Before the push**: one sentence that is true for both kinds of game | G |
| e15 | A region message can show a stale multiplier; the stream's doc calls the floor relative and the code's is absolute | Milestone 2; the doc is corrected now | G |

Also from this stretch, not from the reader: a faction escape stage under the new rule needs the player to really get away, and the bot is given no movement for it, so it softlocks after 60 s (the stored city game `flesh-f/make_gta.json`, seed 1234, mission "Ride Out"; found by the mechanics stream). Owner K: a bot skill if small, otherwise first in Milestone 2.

### Part g: the fixes for parts d and e, read as merged

Read at `ade70df0`: the open-world stream's fixes for e1, e3, e6, e7 with its new bot skill (the merge `6ec595aa`) and the regional stream's fixes for d1 to d10 (the merge `ade70df0`), one on top of the other, with the mechanics stream's switched-off on-foot changes underneath. The reader's table of what is fixed is in its report below: d1, d2, d7, d9, d10, e6, e7 fixed; e3 fixed with two residuals; d3, d6, d8 partly; d5 and e1 fixed with a new fault each. The lead verified g1, g2 and g4 in the code before sending them back.

| # | Finding | Ruling | Owner |
|---|---|---|---|
| g1 | **A fault that exists only on the merged tree.** The regional fix for d5 sets a boss's contact damage to zero when the boss is made and relies on the intro's end to restore it; the mechanics stream's switch-off, merged an hour earlier, had made that restore conditional on `FEEL.bossCalm`, which is off. Each is right alone and git merged them cleanly. On the merged tree every boss of every game does no contact damage and no knockback from the moment it appears until its first attack ends; a boss whose attacks never start is harmless for ever; after a death the sleeping boss and its second intro harm again, against the fix's own rule. The fix's test looks only at the first moments | **Before the push.** One place for the rule: zero while dormant and through every intro without condition, restored at the intro's end without condition; the switch governs the phase change only. Tests for the touch right after the intro and for the second intro after a death. Every boss measurement taken on the merged tree since `ade70df0` is void and is taken again | L (with C's lines left as they are) |
| g2 | The fix for e1 puts a dropped first stage's completion actions into the next stage's `begin`. The contract says `begin` runs again on every retry and "must be safe to run twice": money given there is a farm (fail the timed drive, retry, be paid again), money or items taken there are taken on every retry, `start_quest` and toasts repeat. No test retries the stage | **Before the push if small**: only actions that are safe twice move to `begin` (what the stage needs to be playable); the rest stay in the new first stage's `then`, where they ran once before e1. A test that fails and retries | K |
| g3 | A held arena boss is woken at once and made a second time when the arena's first fight beat is not the waves (beats such as ambush, waves, boss): entering the room wakes every dormant spawn unless the room's beat is `waves`, and the end of the waves spawns the same boss again without checking that it is awake. The check that reports held bosses says "held" | **Before the push** if the reader is right (L verifies): held bosses are skipped on entering the room, and the end of the waves skips one already woken or alive | L |
| g4 | The new sentence clip keeps whole sentences with no minimum share: "Listen. Take the Ember Key to the Warden at the North Gate before the bell tolls." clipped to 70 becomes "Listen." It is behind every clip of stage text, choices, dialogue and descriptions, and behind the clips of the creator's notes and the intake summary that go into prompts, where no recorded hash sees it | **Before the push**: the whole-sentence result only when it is a fair share of the limit, with that sentence as a test | L |
| g5 | "Cut off" is reported for complete lines that end on a title or a short word ("Thank you, Captain.", "Yes, sir.", "I think so.", "The answer is no."); every such report goes to the model text repair: a paid call and a rewritten good line | Milestone 1 if small, else Milestone 2 | L |
| g6 | Worse sentences: the plural of "Vitamin C", "Plan B", "Exhibit A" loses its label; a descriptive boss that shares its name with a character loses "the"; "hold" as a place noun; a name ending in one capital letter is read as an initial, so two sentences are dropped where one was stale | Milestone 2 | L |
| g7 | Locks are part of a game's core now (issue #67): when the checklist mentions keys or locks, a rung that would remove the last key gate is not played, so a job whose bot is stuck at its only key door fails where it used to ship with the door opened. Open-world sheet hints reach the open-world prompts (issue #117), with no recorded hash for open worlds | Deliberate; both go into the stream's doc and the milestone's notes as behaviour changes, with the count of stored games that take the path | L |
| g8 | d3, d6, d8 are partly fixed: a spent advance is still removed in the review's own case (safe, but the creator is not told); a door whose opener is a rule on the stage that uses it, or a stage behind it, is still gated; a survive stage whose text names no region is given the first wave region not yet used while the simulation counts waves cleared anywhere. e3 residuals: the settling can put a key gate back on a way a rung just opened, and the creator is not told what settling changed | Milestone 2, each with the reader's case as a test | L, K |

### Part h: what only exists between the streams (two readers of the merged tree)

Read at `d3419889` against `f6758bc6`, 11:03 to 11:10 UTC, by two readers who were given no stream's account of its own work: one for the simulation and the playtests, one for the pipeline. The question was narrow: faults that no stream's own tests can see because each half is right alone (g1 was the first of that kind). Both reports are below as written. The lead read h1, h2, h3 and h4 in the code before sending them on. h4 is not from a reader: the regional stream traced it from a stored game that stopped passing, and it is listed here because it is the same kind of fault.

| # | Finding | Ruling | Owner |
|---|---|---|---|
| h1 | **A game that promised no fighting cannot use the third rung of the repair ladder, and fails with a false reason.** The core of the request (what no rung may remove, issue #38) is read from the game as authored, before the peace repair takes the fight beats out. For a genre whose recipe plans fights (mystery, dungeon, roguelite, arena), every rung is then refused with "lost its fights", including rungs that touched no fight, and the job fails saying it would not give the creator a game without the fights: to a creator who asked for none | **Before the push.** The core of such a game never contains what the peace repair removes. A test: no fighting, a recipe that plans a fight room, a region whose only core beat is a fight, a third-rung situation | D |
| h2 | The same game's change list tells the creator that the boss and the fights were cut "to make the game playable", after the correct line that says they were taken out because no fighting was asked for. Three lists written by three streams are all compared against the game before the peace repair, and they use up the twelve lines the list may have | **Before the push.** Only what the ladder cut is blamed on playability; the peace line stays first | D |
| h3 | The guide step "a door held shut by other enemies" (written for an open world that softlocked) is not limited to open worlds and runs before the guide looks for a target in reach. In a regional game with a chain of sealed rooms, "Defeat 2 X" can become "Defeat the enemies here. The door opens when the enemies nearby are defeated" as soon as a later room's shut door holds other foes, and the marker goes to the nearest hostile of any kind. The regional bot reads the same guide | **Before the push**: the step is taken only when no asked-for foe is in reach, or only in open worlds until that is tested; with a regional test that fails on the current code | K |
| h4 | **A game whose first playtest is lost at a boss gets no boss tuning at all.** With the human profile on, the classic balance leaves bosses to the human stage; the human stage accepts a run lost at a boss, but its entry check lets a failed stage replay pass only when the run was won, and a run lost at a boss nearly always fails the replay of that boss's defeat stage too. So neither tunes the boss and nothing replays. On `main` the classic balance eased the boss and the game passed (the stored game drowned-archive is the example). This is the commonest balance fault a new game has | **Before the push if the difficulty stream judges the fix safe**: a run lost at a boss enters the human stage with the errors that this loss itself causes set aside, the stage steers, its own replay decides. Otherwise listed as known not met, with the example | G |
| h5 | The reach of g1 beyond the line that was reported: after a death the boss goes back to sleep with its full contact damage (the reset ends the attack, which restores it); a boss placed at a later phase for a stage replay gets its contact back at once while a boss at its first phase waits for the intro; a boss rebalanced while asleep relies wholly on the intro's end for the new value | **With the g1 fix**, each as a test | L |
| h6 | The open-world human pass measures the time to nightfall minus the dusk warning. The mechanics stream doubled the warning (30 to 60 seconds) after the check was calibrated, so every survival game has 30 seconds less before the "timer is tight" warning | Milestone 2: decide whether the deadline is nightfall or the warning | G |
| h7 | The same pass still counts a story mission that ends in "won" as finished. Since only the finale wins, that case means the win condition is wrong; the static check already blocks it, so nothing ships | Milestone 2 | G |
| h8 | The open-world bot's record of which stage was played is updated inside the trial steps of its dodge planner, which are rolled back. The realistic effect is that a stage nobody played is now and then not reported | Milestone 2 (one condition) | K |
| h9 | Time budgets that fit alone and may not fit together on a slow model: a second paid brief when the hero's name or the title is taken, decided after the run was judged to fit its wall; the human stage's clock, which a full verification still gets after the deadline, against the reserve before the wall | Milestone 2; measured on the first Savant games after the deploy | F, G, A |
| h10 | The republish check rewrites the win of every stored open world to "finish the finale", also where the win was a legal one (a boss the finale's last stage defeats), and says so to the creator. A repair written for revisions and the republish check (`unplayedFix`) has no caller | Milestone 2; before any republish the open-world stream says whether the three study games that printed that line had a wrong win | K |
| h11 | The republish check verifies without the calibration from play data that every new game is verified with. No effect today (the calibration file is empty); once it has data every check would report new numbers and applying them would remove the calibration | Milestone 2, before the first export that writes calibration | G, H |
| h12 | An unused export (`gameBundle`) and the README line that describes it; the embedding call of the reference check is made after the job's cost is totalled, so its (small) cost is in no total | Milestone 2 | G, F |

### What was fixed before the push (parts g and h), and how each was checked

Every finding ruled "before the push" in parts g and h is in the tree that goes to `main`. The commits are the streams' own; the lead merged them after reading each diff. "Checked" is what was run on the merged tree, not on the stream's branch.

| Finding | Fixed by | Checked on the merged tree |
|---|---|---|
| g1, and its reach h5 | L `29f60cb9` (`sim/src/boss/machine.ts`: a boss is harmless by touch while it waits, through its intro and after a reset, without condition; `FEEL.bossCalm` governs the phase change only). One part of it was taken out again by L `9d07a608`: the intro for a boss that a playtest starts in a later phase, which the lead had asked for on the reader's point. It made the stored study game `clockwork-mouse` fail its phase-two check and failed `human/tough.test.ts`; an injected later phase goes through `enterPhase` as on `main`, which restores the contact damage itself | The boss and logic tests; G's recorded side-view playthrough (`human/legacy.test.ts`) matches again without a re-record; `clockwork-mouse` in the replay gate |
| g2 | K `662eb6b8` (`pipeline/src/compile/open/sense.ts`, `moveFirstDone`: only actions that are safe to run twice, and an item a later stage asks for, move into the next stage's `begin`; the rest go to the front of its `then`) | The compile and ladder tests; the acceptance run |
| g3 | L `29f60cb9` (`sim/src/rooms.ts`: entering a wave region's room no longer wakes its boss; `sim/src/logic/waves.ts`: the end of the waves skips a spawn that is already awake or alive) | `sim/src/logic/waves-boss.test.ts`; the boss rush and `pumpkin-watch` in the replay gate |
| g4, g5 | L `29f60cb9` (`spec/src/sentences.ts`: a clip keeps whole sentences only when they are at least 0.6 of the room, and a short complete reply is not "cut off"; `pipeline/src/text/pass.ts`: a cut-off report alone buys no model repair) | The spec and text-pass tests; the default-path identity test unchanged |
| h1, h2 | D `7feb10a7` (`pipeline/src/stages/promises.ts`, `peaceBase`: the core of the request and the creator's list of changes are both read from the game after the no-fighting promise has been applied) | Two new tests in `promises.test.ts`; the stages folder |
| h3 | K `c77ebdaf` (`sim/src/guide/plan.ts`: the shut-door step is taken only when no asked-for foe is at hand, meaning in the player's own room, or near where an area has no rooms). **In part.** The simulation has no walking reach inside an area (`reachableNow` knows district crossings only), so "in reach" became "in the same room": an asked-for foe that can be walked to in another room still loses the step to another room's shut door until the player enters its room. A detour of one step, not a dead end; the two-sealed-room test is Milestone 2 with the reach helper | `sim/src/guide/guide.test.ts` (the new case fails on the old code); the stored city game that softlocked at that door (`flesh-b/make_gta`, seed 9153) in the replay gate; the acceptance run |
| h4 | G `d7d45b04` (`verify/src/dynamic/human/stage.ts`: a run lost at a boss reaches the human stage although the replay of that boss's stage failed too) | `human/lost-at-boss.test.ts` on the stored bundle; `drowned-archive` in the replay gate |
| h10, the part that mattered for the republish | K `c77ebdaf` (`pipeline/src/stages/repair.ts`: `winFix` uses the check's own rule, so a win by the boss that the finale's last stage defeats is left alone) | The stages, compile and rebalance tests. Of the three study games the republish check had rewritten, one (`cannery-row`) had a legal win and is no longer touched |

Not from a reader, found by the gates on the merged tree in the same hour and fixed the same way:

| Found by | Fault | Fixed by |
|---|---|---|
| The acceptance run on `6ba8e96f` (the city finale's boss left at 60%) | A line-of-sight clause the regional stream added to the fighting code that the open-world bot shares. Found by taking files back one at a time at the failing commit: the boss machine alone did not restore the run, `combat.ts` alone did | L `29f60cb9`: the clause applies only to games without `spec.open`. The rule since: whoever changes bot code that the open-world bot shares runs the acceptance run on the merged tree before naming a tip |
| The combined browser flows on `8857f0b1` (the controls flow, step i1) | The play-data notice card lay over the title screen's Continue button at 1280 by 800; a probe in the flow named the card as the element on top of the button | H `66100d6b`, taken as its four files (`cab7ff9f`): the card sits in the band under the bar, and the telemetry flow asserts at three window sizes that it touches no title-screen button or text |

What this part of the review cost and what it bought: three independent readers, about forty minutes of the lead's time on rulings, and one gate run lost to a reader's point that was merged before it was checked against the stored games. It found five faults that no stream's tests could see because each half was right alone (g1, h1, h2, h3, h4). The lesson that goes into the method (`docs/FEEDBACK.md`, "Gates before every push to main"): a reader's finding is a claim; it is checked in the code by the lead and against the stored games by the gate before the fix is merged, the same as a stream's.

## The reports, as written

### Part a

Review of f6758bc6..5f7e558c: revisions, editable controls and the no-fighting promise. I read everything at the HEAD commit with git show/grep and ran nothing.

**No BLOCKER found.** Authorization, the limit of three under concurrency, publish order, proof before publish, no retry on refusal and mature gating all hold. Findings below, most severe first.

1. **MINOR: some refunded outcomes come after the full paid run.**
   - `packages/pipeline/src/revise/run.ts`, near its end: `if (limitHits(after).length) return done({ outcome: "refused", reason: LIMITS_AFTER ...` runs after verifyAndRepair, the bias playtests and art.
   - In the section path, `cannotRemoveWin` returns "unsupported" after the edit calls.
   - Both are refundable: `refundable = !revisionCounts(outcome)` in `server/src/revise/end.ts`, and `REVISION_COUNTED` is only published, unproven and unchanged.
   - `spec/src/revision.ts` says "refused" and "unsupported" mean "nothing was tried", which is not true for these paths.
   - Scenario: a creator whose requests lead the model to text that trips the term check gets full runs refunded again and again. The spend is still bounded: `jobsPerGame: 9`, `attemptsPerDay: 8`. So the worst case is about 3x the intended spend per game, not unlimited.

2. **MINOR (UNCONFIRMED; depends on intake latency): the lock is taken before an inline model call in a 30 s Lambda.**
   - In `handler.ts` reviseGame, `takeRevisionLock` comes before `checkText` (intake: moderation plus a model call with retry). The API Lambda has `Timeout: 30` (`infra/stack.yaml`, the API function).
   - If the Lambda is killed during checkText, the `catch` that calls `releaseRevision` never runs.
   - The time-bucket lock (`revise/lock.ts`) then refuses for up to 40 minutes, with no job and no `revisingJobId`. The creator reads "This game is being changed already" with nothing running.

3. **MINOR: an edit can be lost for good if the process dies between two writes.**
   - In reviseGame, `addToCounter(usedCounter…)` and `addToCounter(jobsCounter…)` come before `storage.putJob(job)`.
   - If the process dies in that window there is no job to refund through, so the edit is lost permanently and a jobsPerGame slot is burned. The window is tiny.

4. **MINOR: a rare failure after the job is written leaves a job that never runs, and releases the lock twice.**
   - After `putJob`, `updateGame(... revisingJobId)` throws after 8 conflicts; the catch runs `releaseRevision` and the request returns 500.
   - The job stays "running" and is never launched. After 17 minutes, `failStaleJob` → `endRevisionJob` releases the same lock token again, so that bucket's counter goes to -1.
   - Effects: the creator sees nothing happen for 17 minutes, and the rest of that bucket rejects new locks (`n !== 1`). It is self-healing.

5. **MINOR: a published revision can also be refunded.**
   - The revision bias loops have no deadline check: `for (let tries = 0; tries < 6 …)` in run.ts and in direct.ts `proveDirect`, each running `checkBossFight` and a full confirming playtest (every story mission for an open world).
   - An open-world run could reach the 900 s worker timeout. Before publish this only wastes money; the game stays intact because the publish order is safe.
   - If the worker dies after `publishVersion` and before `endRevisionJob`, the stale check ends the job with `refund: true` (`revise/active.ts` failStaleJob). The edit is published and also given back. This is bounded by jobsPerGame.

6. **MINOR: no per-address cap on revisions.**
   - reviseGame has no `takeIpSlot` or other per-address limit, and no `assertAccessCode`.
   - One person holding many edit tokens can spend 8 revisions a day per game. Only the global `dailySpendCapUsd` stops it, and reaching that cap blocks game creation for everyone.

7. **MINOR: a controls save trusts the raw `revisingJobId`.**
   - `controls/save.ts`: `if (game.revisingJobId) throw conflict(REVISING_MESSAGE)` reads the field directly instead of calling `activeRevision`.
   - If `clearRevising` failed (it logs and swallows), controls saves answer 409 until something clears the field. Only `getGame` with the token clears it, and only when `config.revisions` is on.
   - With `REVISIONS=0` such a game can never save its controls again.

8. **MINOR: peaceFix does not turn enemy drops into chests.**
   - In `pipeline/src/stages/promises.ts` peaceFix, only boss drops with `chance >= 0.5` become chests. Enemy `drops` are not converted, and the player's weapon becomes kind none.
   - A collect stage that needs an item only enemies drop then cannot be done in a top-view game.
   - The repaired game is still verified (repair.ts runs `verifyStatic` after `peace.apply`, then bots, then `coreFailures`), so an unwinnable game does not ship; the job fails instead.
   - What was removed is reported (`promiseNotes`/`peaceNote`).

9. **MINOR: the edit token is accepted in the query string.**
   - `presentedToken` in `handler.ts` accepts `url.searchParams.get("editToken")` on every route.
   - The web app never uses it (header and body only), but a token sent that way would land in access logs.

**Checked and found sound**
- **Token check:** sha256 of the token compared with `timingSafeEqual`, length capped (`server/src/util.ts`). Every mutating route checks it: revise, controls, publish, approve (`handler.ts`).
- **No leaks:** `publicJob` strips `editTokenHash`, ip, lock and controls, and returns the token only to someone who presented it. `revisions` (prompts and history) are returned only to the token holder. The gallery uses `publicGame(g)` without them. No route returns a build record. Responses are `no-store` (`http.ts`).
- **Limit of three:** the per-game revision lock plus atomic counters, re-checked under the lock (`n > perGame`). The refund is exactly-once through the `revend#` claim (`revise/end.ts`). Attempts per day are counted before the content check and never refunded.
- **In-place safety:** the content-addressed bundle is written first, then a record write conditioned on `rev` (`publish.ts`, `storage/aws.ts`). A revision publishes only onto `expectedVersion`; otherwise it is superseded and refunded. Job writes are conditioned on "running", so a dead job is never revived.
- **Saves:** they are keyed by a spec hash that leaves out controls (`runtime/src/player/saves.ts`), so a content change invalidates them and a controls-only save keeps them. `contentVersion` is kept for controls saves.
- **Proof:** the section path runs the full verify-and-repair, `acceptRevision` (which requires `report.ok` and a bot win, and rejects last-resort repair steps), `checkBossFight` and a confirming playtest. The direct path runs static checks for anything newly blocking, a full verify when balance changes, the human check per boss and the confirming playtest. No path skips proof.
- **Content:** the revision prompt goes through `checkText` (the intake check). `limitHits` runs before and after. The content review runs for mature games. A provider refusal becomes the "refused" outcome with no retry or rewording (triage.ts, edit.ts, direct.ts; `isRetryable` excludes `RefusalError`).
- **Mature gating:** content is written plainly only when the game is already mature (`input.mature`, `markMature` no-op otherwise). The record's mature flag is passed only if `fresh.mature` (`jobs/revise.ts`).
- **Controls validation:** a strict zod shape with an 8,000-character cap, a closed `KEY_RE` and pad list, reserved inputs, and checks for conflicts, unbound required actions and duplicates (`spec/src/controls.ts`). The runtime layers go through `fitControls`. No `innerHTML` anywhere, and labels come from a fixed table.
- **Controls saves:** limited to 20 per game per day, with stale-writer protection through `expectedVersion`.
- **Lambda safety:** the worker never throws; `MaximumRetryAttempts: 0`. Request bodies are capped at 16 KB; revision prompts at 400 characters.

### Part b

## Review of anonymous play telemetry: f6758bc6 to 5f7e558c

I read everything at 5f7e558c and ran nothing. Each finding below was traced through the route, `sanitizeBatch`, `foldBatch`, the summary, and the lessons and calibration code.

### Findings

**1. MAJOR: one session can repeat its "first time" events in every later batch, so one address can set a game's medians. M1 is only partly fixed.**
- `closed.ts` `capEvents` keeps one `begin`, one `end`, and one first reach or first finish per stage (`stage`/`stage_done` with `n<=1`) **per batch**. First reaches and finishes do not count against `BATCH_CAPS`.
- The route's later-batch path (`server/src/telemetry.ts`, the `else` branch) only checks that the session's first batch was accepted (the `telok#` mark). It does not check `seq` for repeats or order.
- So one accepted session can send up to the per-sender cap of 3,000 batches a day (or 6,000 per game). Each batch can carry up to 240 `stage_done` events with `n:1` and any `dt` up to 10,800 s.
- `acc.ts` `foldEvent` adds every one: `s.done++`, `histAdd(s.dt, ev.dt)`, `s.reach++`, and `again` and `boss` events the same way.
- `endsOf` (`summary.ts:132`) caps wins and losses at the sessions that began, and `finished = min(done, reach)` caps finishes at reaches. Nothing caps stage-time histograms, reaches, falls, stuck, help or heat cells.
- The test that is meant to prove this cannot happen (`hostile.test.ts:447`, "the lead's case") gives the hostile sender one honest-shaped batch per session, so it misses this. The claim in `docs/TELEMETRY.md:38` that one sender is at most 2 of 6 plays and the median stays honest is false: medians are taken over finishes, not sessions.
- A single address can reach the people floor without forging anything. `newSender` is per UTC day (`telses#…[sender,g,day,kind]`), so the same IP on 5 days counts as 5 people and 10 sessions, which is `humanOk`. Do that on 3 games and their lessons and `calibration.json` rows become "ok". With finding 3, all of this takes one day.
- What bounds the damage:
  - `HUMAN_CALIBRATION.maxShift` is 1.5 (`spec/tuning.ts:284`), so each human-profile parameter moves by at most 1.5 times.
  - Lessons are template sentences.
  - The people index only nudges reference ranking by ±0.04 (`similarity.ts:203`).
- Even so, the data folds into committed accumulators, and nothing can take it back out once the raw batches expire after 90 days. The daily cron (`telemetry-export.yml:9`) folds automatically from 05:17 UTC on 2026-12-15.
- Fix:
  - In the route, refuse a repeated `seq` per session with a keyed per-(session, seq) mark.
  - In the export, deduplicate first reaches, finishes, boss attempts and `again` events per session id within raw data before folding. The session id can be used for this and never written out.
  - Hold the export until this is in.

**2. MAJOR: M2 is still open as designed, so the people floors stop no determined caller.**
- `http.ts:75-79` uses the leftmost `X-Forwarded-For`, and `infra/stack.yaml:77-79` sets `TrustForwardedFor` to "true" by default.
- One script that sets a new `X-Forwarded-For` per request gets `newSender:true` on every session, up to 300 sessions per game per day (`config.ts:171`).
- Together with finding 1, that gives "ok" games and lessons in one day. This is acknowledged in the docs and the ruling. The shared secret between the site and the API is still owed.

**3. MINOR: per-game counters are spent before the per-sender checks, so one address can blank a game's telemetry for a day.**
- In `telemetry.ts` step 4, `telg#<g>#<day>#h` (the game's sessions) is incremented before the repeat-session check and before the per-sender session cap (step 5).
- Scenario: 300 first batches with fresh session ids from one honest IP, well inside its 3,000-a-day cap. Every real session of that game is then answered 204 and dropped for the rest of the UTC day.
- The same applies to `telg…#b`, which later batches with made-up session ids also use up.
- The global cap `telall` (20,000, which answers 429 and stops every collector, `transport.ts:51`) can be exhausted by forged senders.
- Players are never affected, only the data.

**4. MINOR: if the push fails, the held-back history of newly promoted games is lost.**
- The script writes the pending store and the live copy before the commit step. For a game promoted on this run (not read from a file), `export.ts` calls `pending.remove(game)`.
- If `git push` then fails (`telemetry-export.yml` commit step), the next run starts from the old `state.json`, finds no file and no pending entry, and loses everything that was folded before the old cursor.
- Production also serves the live copy built from data that never reached the repository.

**5. MINOR: m2's script-level guard was never added.**
- `scripts/telemetry-export.ts` always writes the pending store and calls `storeLive`; there is no environment flag for the main run.
- `workflow_dispatch` (`telemetry-export.yml:11`) can be run on any branch with production credentials, and that branch's `telemetry/` then overwrites production's private state.

**6. MINOR: m9 is not fixed, and the millisecond key is now committed.**
- `storage/types.ts:86` keeps arrival time to the millisecond in the raw key.
- That key is the cursor written to `telemetry/state.json` and to every game file's `cursor`.
- The repository is private, and the key is not linked to any person or address.

**7. MINOR: the salt in the table still lets someone who can read the table link addresses to games (m4 is partly fixed).**
- With the day's `telsalt#` item, the IPv4 space can be hashed into `tel#<hash>` names. For a known IP and any game id, `keyedHash(salt,[sender,g,day,kind])` then finds its `telses#` counter.
- This lasts about two days. It was ruled acceptable for now and is documented.

**8. MINOR (UNCONFIRMED): unbounded refused requests.**
- Each schema-valid request writes at least one counter. A made-up game id costs a `getGame` read every 60 s per id.
- Lambda has no reserved concurrency, so only the function URL's rate limits this. It is documented in `OPERATIONS.md:175`.
- I did not check whether a telemetry flood shares concurrency with job routes and slows game generation.

### Checked and found sound
- **Closed set** (`closed.ts:228-313`): quest and stage ids, areas, bosses and causes are checked against the stored bundle's spec at export. Kinds, main, mission kind, kind and difficulty are rewritten from the spec. `by` falls back to "unknown" outside the closed set. `acts` and `rebound` are filtered to `TELEMETRY_ACTIONS`. Build id and session id are dropped. Grid shape comes from `gridShape` of the real area, and points are clamped.
- **No client string reaches a committed file:** `acc.ts` `foldBatch` never reads `batch.s`. Game ids are regex-validated before any path.
- **Prompts:** lesson text comes from templates (`lessons.ts:40-110`) and is filtered again in `pipeline/src/lessons.ts` and `data.ts` `lessonsFor`. Calibration is clamped in `verify/.../calibrate.ts`. The index only adjusts ranking.
- **Logs:** the route logs only the error name and message. Export annotations carry counts and validated ids.
- **Consent:** DNT, GPC and the stored "off" are checked before a collector exists (`consent.ts`, `collector.ts:72`). The pause-menu switch is `TelemetryRow.tsx`. The session id lives in memory only. No edit token or creator data is sent.
- **Fail-open:** collector calls are guarded and the transport is fire-and-forget. A timer flush runs outside the frame loop, and the recorder only reads `sim.state` after `sim.step` (`controller.ts:378-382`).
- **Workflow:** it commits only `telemetry/**` with `[skip ci]`, and a `GITHUB_TOKEN` push triggers no deploy. The concurrency group is set. Malformed raw docs are skipped (`aws.ts` `parseDoc`).
- **Storage errors** fail the run before the cursor moves (`telemetryExport.ts:61-95`).

### Code-review-3 items
| Item | Status | Evidence |
|---|---|---|
| M1 | Partly fixed | Per-batch caps in `closed.ts` `capEvents`; `began` counted only at seq 0 (`acc.ts:299`). Repeats across batches are open (finding 1). |
| M2 | Not fixed (ruled to wait for the owner) | `http.ts:76-79`; caps added (`config.ts:168-174`); docs corrected (`OPERATIONS.md:175`) |
| M3 | Fixed | `closed.ts` grid shape from `gridShape`; `pointIn` clamping; `MAX_HOT_CELLS`/`MAX_GUIDE_CELLS` (`acc.ts:38-39`) |
| m1 | Fixed | `util.ts:105` `dict()` is `Object.create(null)`; `getOwn`; `loadAcc` uses `rehome` |
| m2 | Partly fixed | Push trigger limited to main (`telemetry-export.yml:12-17`); no script flag, and dispatch works from any branch (finding 5) |
| m3 | Fixed | `PlayClient.tsx:104` reads `h?.telemetry` |
| m4 | Partly fixed | Counter names hashed (`telemetry.ts` `keyedHash`); salt still in the table (finding 7) |
| m5 | Fixed | `telemetryExport.ts:61-67` throws on storage errors |
| m6 | Not fixed | `recorder.ts:273` unchanged; no `missions` section in `summary.ts` |
| m7 | Fixed (docs) | `docs/TELEMETRY.md:21` |
| m8 | Fixed (docs) | `transport.ts:5-7`; `OPERATIONS.md:163` |
| m9 | Not fixed | `storage/types.ts:86` (millisecond key, now also committed) |

**Verdict:** the privacy rule holds. No client string reaches a file, a prompt or a log line. Shipping the collector is safe, but the daily export should stay off until finding 1 is fixed, because it would fold poisoned data into committed accumulators that cannot be cleaned later.

### Part c

Review of the sim slice, f6758bc6 to 5f7e558c. Every path below was read at 5f7e558c. Nothing was run.

**Findings**

1. **MAJOR (close to BLOCKER): the guide and the bot point at burnt wrecks that can no longer be damaged.**
   - At BASE, `explode()` set `v.alive = false`. Now `husk()` (collide.ts ~174-202) leaves the wreck with `alive` true, the same `ref` and `hp=0`. It stays 20 s, or up to 45 s while the player can see it.
   - `describe.ts:208-211` (destroy planner) picks the nearest entity with `e.alive && !e.gone && vehicles.includes(e.ref)` and does not filter wrecking or wrecked.
   - A destroy stage counts at the moment burning starts (`objectives.ts:148`, on the `vehicle_wrecked` signal from `wreck()`).
   - Scenario: "Wreck 3 police cars". After the first, the nearest match is the wreck the player is standing beside. It counts as seen, so it stays up to 45 s, and the guide says "Wreck … (1 so far)" with the marker on it.
   - The bot follows the guide entity (`director.ts:42`, regex `^(Wreck|…)` → `smash`) and hits it. `damageVehicle` returns false on `wrecking(v)`, so there is no progress until the wreck is cleared.
   - The same stale-target problem: `trackedEntity` (`describe.ts:93,98`) for steal ("Get back in the X" at a wreck), and the jobs `liveEntity`/`lastVehicle` (`jobs.ts:238,386`).
   - Fix: skip `wrecking(e)` / `Flag.Wrecked` in these lookups.
   - Confirmed by reading `husk()` → `describe.destroy` → `director` → `damageVehicle`.

2. **MAJOR: a player who stops on a doorway in a vehicle and gets out is held outside, and the hint says otherwise.**
   - `logic/index.ts:384-390`: a driving player on a doorway gets the hint "Get out to go in. You cannot drive inside." and `exitGuard = true`.
   - The guard clears only when the player is off every exit rect (`:378-380`). If the exit spot is still on the door rect, getting out does nothing.
   - A person told "Get out to go in" gets out and is not taken in. The hint should say "Get out and walk through the door", or the guard should not be set on a driving crossing.
   - Bot: on a `feet` goal it gets out where it is (`bot.ts:1330`), then walks to the exit centre with `r=0` (`bot.ts:854`). Standing in the rect, it never steps off and back on.
   - Likely trigger: a drive stage whose destination landmark is a shop door, followed by "talk to the giver inside".
   - UNCONFIRMED:
     - whether `exitSpot` actually lands inside the rect in the stored city game;
     - whether this is your "no progress for 60s at the giver" symptom. The walk-in metric's cap is exactly 60 s (`giver.ts:15`). `walkIn` injects the player on foot beside the door, so finding 1 or this guard are the most likely sim-side causes. I could not prove which.

3. **MAJOR (UNCONFIRMED): the new quest rule changes how already-published games play.**
   - Old sim: `interactNpc` → `signal("interact")` → `questSignal` → `updateQuests` (`quests.ts:221-223`) passed a talk stage before the conversation ran. A model-written `advance_quest` then skipped the next stage (a defeat, say).
   - Recorded bot runs of stored games relied on that skip. Now those stages must be played, as must conversations that used two `advance_quest`s to pass two stages.
   - The old solver ran the dialogue before `completeAt`, so it never skipped. Those stages were proven statically but never played by a bot.
   - Suggestion: re-run the solver and the bot over the stored games before deploy.
   - Related (pipeline): `dropSpentAdvances` removes any `advance_quest` for quest Q in the conversation of an NPC named by any talk stage of Q, whatever the stage index. With stages [collect letter, talk Ode], Ode's advance on stage 0 was the only source and gets removed. The solver should then fail the job rather than ship it.

4. **MINOR: a player's own car that a blast finishes off gives only 1.2 s to escape, down from 3 s.**
   - `VEHICLE.chainDelay` 1.2; `damageVehicle` with `cause === "blast"`.
   - `explode()` force-exits the player and then hurts them (they are no longer Driving) if within R+0.3 = 2.8 tiles, which includes the spot beside the car.
   - Chained blasts 1.2 s apart outlast `TOP.hurtInvuln` 0.8, so three nearby cars can do about 3 × 35%. Each blast is telegraphed for at least `FAIR.minTell`, so this is legal but harsh.
   - The `vehicle_burning` hint goes through `g.hint` and may show only once.

5. **MINOR (text): mounts burn, "blow" and leave a burnt wreck.**
   - `damageVehicle` has no mount exclusion.
   - `wreck()` says "Your mount is on fire! … get off before it blows." That contradicts `VEHICLE_WORDS.mount.wreck: ""` ("hurt, not wrecked") and the new fail text "was hurt too badly".

6. **MINOR (determinism, UNCONFIRMED impact): `thrustAt` uses `Math.pow`.**
   - `drive.ts:68`: `Math.pow(a, VEHICLE.thrustExp)` runs per tick for every driven vehicle, AI included. Engines are not required to return the same bits for `pow` as for `a*a`.
   - It only matters if browsers replay bot-verified input streams. With exponent 2, `a*a` is exact; cheap to fix.

7. **MINOR: jobs and steal fallbacks point at the wreck for the job's `outSeconds` or the wreck's lifetime** (see finding 1). The job still fails honestly.

**Checked and found sound**
- **(B) Off switches are identical to BASE:**
  - `aim.ts`: `softLock` returns `dir` first when `aimAssistDeg <= 0`, with no queries or RNG.
  - `boss/machine.ts`: every `e.dmg` write is guarded by `FEEL.bossCalm`.
  - `side.ts`: `nearWall` with reach 0.06 equals the old `e.wall` test (touchingWall is pure), and branch and assignments are unchanged.
  - `snapOntoLedge` returns false at `up <= 0` before any mutation (`world/collide.ts:191`).
  - `top.ts`: `knocked` = `hurtLock > playerHurtLock`, never true because `hurtLock` is only ever set to `playerHurtLock` (`damage.ts:138`).
  - `game.ts`: `TOP.dashCooldown` 0.7 equals the old literal.
- **(B) Games without `spec.open`:** destruction, doorway (needs `Flag.Driving`) and rideWords paths need vehicles, which exist only in open worlds. The dialogue rule and `handedInLater` do apply to regional games by design.
- **(A) Determinism:**
  - No `Math.random`, `Date.now` or `performance.now` added in sim.
  - Wreck eviction sort has an id tie-break (`collide.ts:200`).
  - New state (`ai.stg`, `cause`, `huskT`, `spin`, `chain`, `Flag.Wrecked` bit 23) lives in the entity's `ai` and `flags`.
  - Wrecks drop `uid`/`dv`, so saves never restore them.
- **(A) Old saves:** `damageStage` is derived; `stg` undefined is handled; `dialogue.at` is optional and its absence falls back to the old behaviour (except the PLAYED check).
- **(C) Fairness:**
  - The blast circle is telegraphed for the whole fuse (`wreck`).
  - A driving player is immune to the blast.
  - Thrown wrecks never ram-damage the player (`walkerContact`).
  - NPCs (givers, escorts) are not in the blast's victim list.
  - The ram announcement is unchanged.
- **(D) Wrecks:** at most `wreckCap` 10, cleared by `wreckLingerMax` 45 s at the latest, pushable at 0.6× mass, not enterable (`enterable` skips wrecking). No permanent road or door block.
- **(E) Solver vs sim:** `search.ts` `runConvo`/`talk` mirrors `dialogue.ts` (snapshot before talk and hand-in, same-stage check, PLAYED set, `start_dialogue` continues the same snapshot).
- **(F) Cost:** explosion queries are bounded; the wreck scan runs only per explosion; chains are fuse-delayed, not recursive; wrecks skip the parked fast-path but there are at most 10.
- **(G) Boundaries:** no DOM or renderer imports in sim; no new `sin`, `pow` or `**` in `packages/worldgen/src/open`.
- **(H) Text:** the new ride-word lines ("Get off to go in. You cannot ride inside.", "You can only ride mounts you own.") are plain, with no franchise names. The exceptions are the misleading lines in findings 2 and 5.

### Part f

## Review of the VISUALS branch at `de861152` (diff from `f9133aa0`)

I found no blockers: nothing throws, nothing draws an invisible vehicle, and old games get a wreck that keeps its heading. I found two major problems and six minor ones. I read everything with `git show`/`git grep` at the commit and ran no tests.

### Findings

**1. MAJOR (A, H, G): a mount (horse) that blows up is still drawn alive in 3D, and the visual plan never lists it.**
- **Sim side:** the sim does not treat mounts differently. `damageVehicle` (`sim/open/vehicles/collide.ts:46-58`) runs `wreck()` → `explode()` → `husk()` for any `kind === "vehicle"`. `husk()` sets `Flag.Wrecked` and `anim "dead"` (lines 179-196). `missions/fails.ts:86` even talks about a mount being "wrecked/hurt".
- **3D renderer:** `render3d/open/vehicles.ts:379` has `const stage = mount ? "intact" : vehicleStage(e);`. A burning mount therefore shows no flames or char. On the explosion, `blastAt(x, y, id)` finds it by id (`fx.ts:387`) and throws metal car debris (`vehicleBlast`). Afterwards the husk is drawn as an intact, still-bobbing horse (line 443: the bob is `abs(sin(time*…))`, so it never stops) for the whole husk linger time.
- **2D renderer:** it has no mount exception (`wreck2d.ts:84` `vehLook` → `vehicleStage`), so the two renderers disagree.
- **Plan:** `verify/visuals/reach.ts:132` filters vehicles through `WRECK_CLASS_OF`, which has no `mount` entry. The plan reports no reachable state for mounts, not even "missing".
- **Scenario:** in a fantasy world, enemies kill the player's horse. In 3D it explodes into metal chunks and keeps standing.
- I confirmed this by tracing collide.ts → `damageStage` → `vehicles.ts` `draw()` and `blastAt`.

**2. MAJOR (G): `matched` is claimed for effect art that no renderer draws.**
- `assets/states.ts:62-67` resolves every reached `fx:*` slot from the library. The library has `fx_smoke_seq`, `fx_fire_loop`, `fx_water_blast`, `fx_debris_wood` and `fx_debris_stone`.
- `visuals/plan.ts:65` then returns `matched` for any resolved `#state` or `fx:` key (`return item(made ? "generated" : "matched", key)`).
- But the runtime reads only `fx:explosion`, `fx:debris_metal` and `fx:scorch` (`render2d/open/index.ts:164`, the `OpenWorld3D` preload list, `fxArt.ts:77-96`). Your own log says "painted fire and smoke flipbooks … procedural stays".
- **Result:** `vehicle.smoking` (via `fx:smoke`), `vehicle.burning` (`fx:fire`), a boat's explode (`fx:water_blast`), `block.mined` and `object.broken` (wood/stone debris) are reported `matched` but drawn by the procedural stand-in.
- It is worse for regional games: `fx:explosion` is used only by the open-world 3D/2D layers. A regional game with bombs reports `world.explosion` as `matched` while the regional renderers draw procedural effects.
- So the job's numbers (and stream A's metric) do not match what the runtime draws. Two separate implementations decide "covered" and they disagree.

**3. MINOR (D, the exact complaint, a narrower case): the fixed-view "rotated" wreck can still appear.**
- In `wreckPlan.ts:149-153` and `vehicles.ts:435`, a vehicle without directional art (drawn as the low-poly model, or its sheet failed to load and was marked failed) whose bundle has the legacy `vehicle:_wreck_car` takes source `"single"`.
- It is drawn as one fixed view: `flip: !burnt && …`, so it never flips and ignores the heading. The 2D renderer does the same with `upright` (`render2d/open/vehicles.ts:268-279`).
- The charred low-poly model, which keeps the heading, would be the better choice.
- Heat Run itself is fine: all six vehicles have `dir` and `top`, so they take the derived path. I checked the fixture bundle.

**4. MINOR (H): explosions of other elements show an orange fuel fireball.**
- `render3d/fx.ts:253-256`: when `fx:explosion` art is loaded, `fireball()` plays the flipbook and ignores `color`.
- `explosion()` (line 343) calls it for ice, poison and other element blasts.
- In an open world with the art, a poison lobber's blast shows an orange fuel fireball.

**5. MINOR (H, first person; not checked in a browser): close effects fade out for every particle.**
- `render3d/particles.ts:67,83`: `vNear = smoothstep(0.4, 2.2, -mvPosition.z)` multiplies the alpha of every particle, not only smoke.
- In the open-world first-person camera, hit sparks on an enemy at melee range (about 1 to 1.2 tiles) drop to roughly 26–41% alpha.
- It is in the shared particle shader, so it also applies wherever else first person is used.

**6. MINOR (B): the dollar cap can be overshot, and spend is recorded only after the call.**
- `AssetJob.canGenerate` checks `meter.usd + 0.06 <= maxUsd`, but the router (`router.ts:345-356`) records spend only after a call ends.
- `startStateImages` (`act.ts:88-91, 100-102`) and `makeStateImages` take several images in a synchronous loop before any of them lands, so `MAX_USD_PER_GAME` can be exceeded by everything in flight.
- The count cap (`MAX_IMAGES_PER_GAME`, clamped to 12, default 4) does hold, so a plan cannot request dozens of images.
- A failed call is recorded at $0 even if the provider bills it.
- The price of an edit's input image is assumed, not measured (`prices.ts` `imageIn`).

**7. MINOR (C): state images are not checked before use.**
- `composeAtlas` (`stateImages.ts:189-211`) only trims and fits. There is no check for a transparent background, an empty result or a matching silhouette. Your notes record that one edit grew limbs on a legless jar.
- An opaque response would ship as a box with its background in the hurt pose. Base sprites have the same gap, which predates this branch.
- The input image is always sent labelled `image/webp`, but `generateOne` can store PNG (`resolve.ts` ext check). If the provider rejects the mismatch, the image is dropped cleanly as `failed`.

**8. MINOR (F): one-time hitch and stale textures.**
- The derived wreck is baked synchronously on the main thread (a `getImageData` and per-pixel hash loop over the whole sheet, about 0.6 MP) at the moment a car starts burning. That is a likely frame hitch on phones, once per vehicle asset.
- After `TexBridge` clears its caches (`textures.ts`, on an area change), a `Car` still holds `burnt.frames` pointing at disposed textures, because `burntCheck = Infinity` and nothing recomputes them. Three.js re-uploads such a texture on its next use, and it is never disposed again.
- `packages/pipeline/scripts/_tmp_fx.ts` is a leftover temporary script that was committed.

### Checked and found sound
- **A:** `spec/visuals.ts` `vehicleVisualState`/`VEHICLE_VISUAL` are deprecated aliases of `damageStage`/`VEHICLE.stage` and nothing reads them. `wreckPlan.vehicleStage` delegates to `damageStage`; its extra `anim === "dead"` case only covers pre-husk saves. The 2D stage logic (`wreck2d.ts:84`) and the audio sputter (`audio/open/loops.ts`) use the same function.
- **B:** the state-image prompt is fixed text plus `STYLE_BIBLE`. Refusals are never retried (`retryOnce`/`isRetryable` skip 4xx and `RefusalError`). Failed slots are never asked for again (`failedSprites`, the early `ready` reuse). With `PIPELINE_STATE_IMAGES` off, no model call is made. Job cost is re-read after `actOnPlan` (`run.ts` `ready()`).
- **C:** no creator text reaches the state-image prompt.
- **D:** an old bundle without the new slots gets procedural effects (`lib.has` gates every new key) and a derived char that keeps the heading in both open renderers. It does not throw and the vehicle is never invisible.
- **E:** no `@gen/runtime` import in sim or spec, no `Math.random` or clock reads in sim or spec, and I found no renderer writing to entity state.
- **F:** particle caps (`particles.ts` cap with shift), 2D debris and flipbook pools (`vehfx.ts:193,266`), scorch decal caps (`decals.ts`), full fire on the nearest 4 vehicles only (`fullFxSet`), the sim's husk cap (`VEHICLE.wreckCap`), and a failed library load is remembered and not retried (`library.ts` `failed`).
- **G:** a missing state ships with a `visual.state_uncovered` issue (`plan.ts reconcileVisualIssues`), and a directional class wreck is counted only when it really is directional (`isDirectionalWreck`).
- **Explosions:** the explosion and `destruct` events of the same tick are de-duplicated in 3D (`fx.ts` `claimed`/`remember`) and in 2D (`vehfx.ts` `BlastClaims`).
- **Stand-in counted as matched:** I found no case of a stand-in being counted as matched, apart from finding 2.

### Part d

Review of a79490b2..30accc67, read from git only, at 30accc67.

FINDINGS, MOST SEVERE FIRST

1. MAJOR: the protected-names list is weaker for 15 real titles. CONFIRMED.
packages/design/src/names.ts:134-150 (COMMON_PHRASE_NAMES), 185 (these names are taken out of the case-sensitive matchers), 201-210 (standsAlone).
- The 15 titles are the keys of `COMMON_PHRASE_NAMES` in that file.
- They now count only when they stand alone. A capitalised word straight after them, or before them (other than The/A/An/Play/Like/In/From/Of), exempts them. None of them is also in PROTECTED_NAMES (the one at line 15 is a comment).
- Scenario: a real sequel's title (one of the fifteen followed by one more capitalised word), or one of them inside a longer place name, passes `findProtectedNames` and `renameProtected` (packages/pipeline/src/protected.ts:60-63) and can ship.
- This breaks the CLAUDE.md rule "No existing intellectual property in game text". Only one name of round A (#107) needed the exemption. Most of the 15 are distinctive titles, not ordinary phrases.

2. MAJOR: "I am alone" detection fires on common prompts, and its line is sent to the brief as a binding choice. CONFIRMED by reading the code; not run.
packages/pipeline/src/stages/solitary.ts:10 (ALONE regex), stages/intake.ts:113, run.ts:143-147, compile/compile.ts:1005.
- The regex matches "on my own" and "by myself" ("a game I can play on my own"), and "the only person"/"the last human" ("I'm the only person who can save the kingdom").
- When it fires:
  - SOLITARY_PREFERENCE is added to `preferences`. preferencesBlock (prompts/preferences.ts:40) renders it under "The creator chose these on the design sheet; they are binding". It tells the brief model: no companions, allies, rivals, shopkeepers or crowds.
  - Compile adds a manual checklist line.
- The creator never sees or confirms any of this on the sheet. An ordinary RPG prompt loses its cast.
- This is a prompt change on the default models' path, triggered only by prompt words. The identity test ("a test game") does not cover it.

3. MAJOR (still present; the code is unchanged in this range): `dropSpentAdvances` removes advances that do work. CONFIRMED.
- packages/verify/src/spent.ts:30-46 flags any advance_quest Q in the conversation of an NPC named by ANY talk stage of Q, whatever the stage index. packages/pipeline/src/compile/spent.ts:11-19 deletes it.
- The sim does run such an advance when it fires on the stage that was current when the conversation opened, if that stage is not a played one (packages/sim/src/logic/dialogue.ts:118-130; PLAYED = defeat/survive/defend/clear).
- With stages [collect letter, talk Ode], Ode's advance passes stage 0. Compile deletes it, and the warning text ("the engine ignores this action") is false.
- The only test (packages/pipeline/src/compile/spent.test.ts) covers just the case where the talk stage is stage 0.
- Outcome:
  - If the letter has no other source: the solver reports quest.stage_unreachable (an error) and the ladder cuts or fails the job honestly.
  - If it has a source: the game ships with Ode's line ("here it is") no longer doing anything, and the player must find the letter.
- The creator is not told: compile repairs are not in `creatorChanges`, which diffs against `built.spec` (repair.ts:216, 834).

4. MAJOR (published games, not behind a new field): already-published arena games change how they play. CONFIRMED for the code path; I could not check the stored games.
- packages/worldgen/src/top/arena.ts:108-116 marks the boss spawn dormant when all of these hold:
  - layout is top_arena;
  - region.boss and region.waves are set, and region.enemies is not empty;
  - the waves beat comes before the boss beat.
- Every one of those fields already exists, so any published game that meets this changes on its next load. The boss is absent during the waves and spawns when the last wave is cleared (packages/sim/src/logic/waves.ts:63-64; area.ts:73 on later visits).
- No RNG draws were added, so geometry is unchanged. What changes is when the boss enters and whether it fights alongside the waves.
- New risk for such a game: the last wave only ends when every spawned enemy is dead (waves.ts:56-68). Before, a game won by "defeat the boss" could be won with a stray wave enemy still alive (stuck, or a turret, which never hunts: waves.ts:86). Now the boss never appears and the game soft-locks. UNCONFIRMED whether any stored game has such an enemy.
- The claim that only one stored game is affected (pumpkin-watch) cannot be checked from the repo, because stored games live outside it. Only the docs/study bundles are present: pumpkin-watch matches the condition; sky-shepherd is also top_arena but I did not check its beat order.

5. MINOR: a held boss can hit the player on the frame it appears, with no tell. CONFIRMED by reading.
- spawnBoss sets e.dmg = contact and no spawnT (boss/machine.ts:52-56). The boss spawns in logicTick, after contactDamage, at waves.ts:64.
- On the next tick, updateBoss moves it from dormant to intro, but dmg is only zeroed inside the "intro" case on the tick after that (machine.ts:168-183). contactDamage (combat/damage.ts:215-245) runs between the two.
- If the player stands on the boss's spawn point when the last wave dies (likely, since the waves are fought in the same arena), they take contact damage and knockback without a telegraph. That breaks the "nothing hostile appears on top of the player" floor.
- Fix: give the woken boss spawnT, or zero dmg in startFight.

6. MINOR: the story-door gate (#66) can lock a door behind itself. CONFIRMED in compile and solver; whether the ladder recovers is UNCONFIRMED.
- packages/pipeline/src/compile/storydoors.ts:12-23 gates every door that any rule, stage `then` or conversation `open`s.
- When the `open` is fired by interacting with that same door (a rule on interact, or a stage whose objective is to use the door), the door can no longer be used: canUse needs no gate (sim/objects/index.ts:207), and the solver also needs the gate open (solver/search.ts:216-221). So the flag is never set.
- The job then depends on the ladder's open_here removing the gate again. Its creator line would describe a flag gate the creator never wrote.

7. MINOR: chests with no item are now a blocking error, with no code fix in the ladder. Whether any rung removes such chests is UNCONFIRMED.
- packages/verify/src/codes.ts:52 makes object.chest_empty severity "error" for a chest with neither item nor flag; fixes.ts:31 counts it as blocking.
- `pruneDangling` blanks objects[i].item when an item is cut (compile/prune.ts, else-branch near line 85). A ladder step that removes an item can therefore create this error itself.
- A decorative empty chest that used to ship harmlessly now fails the job unless the model rounds fix it.

8. MINOR: the #108 rule can make the last survive stage demand waves from every wave region. CONFIRMED in code.
- packages/pipeline/src/compile/waves.ts:52-56 gives the main quest's last survive stage all waves left across EVERY wave region (the pool sums all regions).
- In a game with waves in two regions, "Survive N waves" in one region then needs the other region's waves too. The sim only ends the stage early once no waves remain anywhere (sim/logic/quests.ts:96-100).
- If the second region is reached only after this quest step, the stage stalls. The bots would catch it, so the job ladders or fails rather than shipping, but it is a regression for multi-region wave games.

9. MINOR: the deciding-choice repair (pre-existing, unchanged here) can turn a flavour or mercy choice into a loss, and the creator is not told. CONFIRMED.
- packages/pipeline/src/compile/deciding.ts:19: the BAD regex includes "escape", "slips", "innocent", "false" and "lost".
- On the winning quest's choice stage whose outcome flags nothing reads, "Let the fox escape" or "Declare him innocent" become lose options, with only a partial guard when the win text names someone.
- It never leaves every option losing: decide() returns null when all options are bad.
- Its change is a compile repair or a ladder fix note, not a `creatorChanges` line.

10. MINOR, text:
- noJump (pipeline/src/text/templates.ts:155) rewrites every "jump" in dialogue, signs, hints and barks of a top-view game without vault. Names get corrupted ("Jumping Jack" becomes "Dodging Jack", "Jump Boots" becomes "Dodge Boots"), and "Jump over the pit" becomes "Dodge over the pit", which is wrong if a roll cannot cross pits.
- questTitleTemplate (templates.ts:98-100) cuts at the first " in/at/on ", so "Bring the Letter in a Bottle to Ode" becomes "Bring the Letter", which misnames the item.
- Cut quests' titles are now counted as stale names (verify/src/text.ts:633). An ordinary imperative title ("Talk to Ode") makes the text pass drop any sentence containing it.

11. INFO, published-game text:
- packages/sim/src/guide/names.ts:19-20 (bossIsPerson) and packages/spec/src/words.ts (ROLES/roleOwned, new PLACE_NOUNS and HONORIFICS, the plural-label rule) change the instructions the sim writes for every published game, open worlds included.
- These are text only; no mechanics change. Examples: "Defeat Victor Krall", "the Clock Face", "Relay Masts".

CHECKED AND FOUND SOUND

- Determinism (Q2): no Math.random, Date.now, performance.now or new RNG use in sim or worldgen.
  - The new loops go over arrays (area.spawns, b.spawns) in fixed order.
  - The worldgen change only sets `dormant` after placement, with no rng draws, so geometry is identical.
  - The wave code's existing g.rand is untouched.
- Waves and boss consistency: the worldgen condition (arena.ts:113) and the sim condition (waves.ts:40, waveRegions) both need waves and enemies, so a held boss is always woken.
  - Save and load: mem.objs.waves.done is persisted, and area.ts:73 respawns the boss.
  - inject.ts:82-88 only changes verify replays.
  - Guide targets handle dormant bosses (guide/places.ts:89-91).
  - verify's bossHeldForWaves (verify/src/waves.ts:184-190) matches the worldgen rule.
  - FAIR: projectile speed and boss recovery code are untouched; waves end before a held boss arrives, so there are no minion interactions.
- Default models' path (Q4), confirmed by reading 72808294 and the prompt code:
  - onboarding.ts:606-609 removes open_world from the structure options only when there is no family and recipe.view === "side". layoutAsked then becomes false, and camera, size and features are no longer asked (onboarding.ts:619-645).
  - designChoices (pipeline/src/authoring/axes.ts:420-445) turns each asked question into one answer line; regional games get no extra Camera/World size lines (axes.ts:461-467). So exactly three lines leave the side-view requests. top_lanternfox's hash is unchanged, which rules out other shared prompt changes, and the fe3a4937 prompt sentence is fully reverted (no diff under prompts/ except mature.ts).
  - Other changes that alter prompts outside the fixtures:
    - the open-world length answer now carries a new hint ("About thirty to forty-five minutes…", onboarding.ts:613; #117). It is deliberate, but no identity test covers open worlds.
    - the solitary line (finding 2).
    - mature keywords no longer treat "detective" as policing (prompts/mature.ts:68).
    - Top-view and "any"-view genres are unaffected, and open worlds still get their camera, size and features lines.
  - No raw balance numbers were added to prompts or schemas. The minutes in the length hint are length, not balance.
  - The new compile passes (wave treasure removal, last survive stage, fillEmptyChests, gateStoryDoors, clause clip, solitary checklist) can change a default game's compiled spec when triggered. The fixtures do not trigger them, and their spec hashes are unchanged.
- Contract (Q9): all spec changes are additive.
  - New: sentences.ts (splitSentences, firstSentence, endsCutOff, clipText), bossIsPerson, an optional second parameter on bossInSentence, PACE in tuning.ts, and an export in index.ts.
  - No existing field was renamed or removed, and no existing tuning number changed.
  - OPEN_LENGTH_MINUTES moved to @gen/design with the same values and is re-exported from axes.ts.
- Ladder (Q6):
  - open_here (pipeline/src/stages/locks.ts:25-52) is strictly narrower than the existing openFix and comes before it, so it adds no new way to skip quests. Like openFix it opens flag and quest gates too, including compile's story-door gates.
  - Creator lines are written for opened ways and doors (changes-lost.ts:119-150) and for cut keys (changes.ts:35-39). Plate and push-block removals and leftover tidies only go to run notes and ladder fixes.
  - deadLocks never removes a key that a gate, quest, rule or condition still names.
  - pace (stages/pace.ts) only warns and adds one plain creator line, appended after the 12-line cap.
  - leftovers re-homes or removes only what this step left behind.
- Bot (Q7): the hold step reads st.wave.ids, which the HUD view also exposes, and hunts the nearest enemy. lineClear uses tile solidity. Hazard routing only changes path costs. None of it reads hidden timers or dodges perfectly, so it does not make the bot superhuman.
- Not checked: stored games outside the repo, the open-world acceptance run, and anything that needed running code.

### Part e

Review of merges K (66c69553..324de208) and G (324de208..e43e5bbe). All code was read at 4711df2b with git show. Nothing was run.

FINDINGS, most severe first

1. MAJOR: when the ladder drops a first stage, that stage's completion actions now run late. CONFIRMED by reading.
   - Where: packages/pipeline/src/stages/open-ladder.ts:345-351 (dropUnplayed, k == 0). It does `next.then = [...st.then, ...next.then]`.
   - The same timing is in compile's dropStage (packages/pipeline/src/compile/open/sense.ts:41-44). For si = 0, `prev` falls back to `next`, so the first stage's `then` is prepended to the new first stage's `then`. Two callers hit this:
     - dropRouteToGiver (sense.ts:133). It has no "then must be empty" guard, unlike closeMissions' talk and reach drops.
     - settleHeldCollects (sense.ts:183) when si == 0.
   - Why it is wrong: the dropped stage passed the moment the mission was taken, so its `then` ran at accept time. After the drop it runs only when the new first stage is finished.
   - Scenario: "Go to Rook's Garage" (where the mission is taken) has then: give_item package. Stage 2 is "deliver the package to Pier Four". After the drop the package is handed over only once the delivery is done, so stage 2 cannot be done.
   - The bot then fails a mission it had won. The ladder softens, simplifies or cuts it (possibly a story mission), or the job fails.
   - Test gap: open-ladder.test.ts only checks `begin` for the k == 0 case. The fix is to move a dropped first stage's `then` into the new first stage's `begin`.

2. MAJOR: `playtest.open_stage_unplayed` on a one-stage mission has no repair, so the job fails. CONFIRMED by reading.
   - dropUnplayed skips missions with fewer than 2 stages (open-ladder.ts:342). openStep then finds no fault, because the mission was won, and returns "none", so the loop breaks (repair.ts:536-538).
   - surePath cuts only unproven story missions, and this one is proven. stripStatic ignores `playtest.*` codes.
   - The code is an error (codes.ts:240), so openVerdict keeps failing and the job throws (repair.ts:617-624).
   - Ways to get there: a one-stage story mission or finale whose stage is a reach of where the player stands, a collect of items the bot already holds, a buy of something already owned, or a defeat of a boss already down.
   - Before this merge such a game shipped; the player just got the reward on accepting.
   - The error is also seed-dependent. For a collect, it fires because the bot happened to pick the items up earlier.

3. MAJOR: the plain-finale rungs and the clean-up block skip settleFinale. Part of finding 1 of review 4 is still open. CONFIRMED path; whether the error fires depends on the game.
   - `finish()` (open-ladder.ts:116-121) is the only place settleFinale runs. These steps do not go through it:
     - plainFinale (open-optional.ts:323; its own pruneDangling and parseSpec only), called at repair.ts:520 and in the end rung at repair.ts:582;
     - cutOptional (:511), settleCounts (:501), codeConsistency, cleanStatic and degrade;
     - verifyFull applies no static code fix.
   - Scenario: the finale's last place is a sealed tower, and its boss stands in a separate, ungated arena region. The end rung makes the finale "reach the arena, defeat the boss".
     - finaleRegion becomes the arena, and checkFinaleSeal reports `open.finale_open`.
     - The rung is kept, because it is judged "no worse" on unproven count.
     - finaleHome runs only when the finale is stuck on its way, and here it is proven. So the job fails on `open.finale_open`.
   - The same happens when cutOptional or degrade cuts a side mission that used the finale's region, because finaleSeal then stops treating the region as open on purpose. In the loop that is only cured by surePath, which also removes every gate on the way to the finale.
   - Narrow residual case: in `plain` mode, when the finale has no quest prerequisite, finaleSeal(plain) returns null, but the non-plain check still asks for the key seal (verify/src/open/finale.ts:115, 128, 132-134).
   - settleFinale's change lines are thrown away in finish(). A seal added, a key turned into a plain item or a win rewritten by a ladder step is never named in ladder.cut or to the creator.
   - The ruling's "one ladder run whose finale is stuck on its way ends in a shipped game" test does not exist. The tests are step-level static checks only, and the survival case is skipped when the step changes nothing.

4. MAJOR: the human stage's fight verdict is biased toward "ok" when the purse cuts chains. CONFIRMED by reading.
   - A chain can only be marked `cut` at i > 0, after a lost attempt (fight.ts:91-101; it breaks on a win). So every cut chain is a seed that had not won yet.
   - judgeBoss drops them (stage.ts:52) and judges the seeds that remain, which are mostly the winners.
   - Example with 3 seeds: seed 0 wins on try 5 and uses up the purse; seeds 1 and 2 lose their first attempt and are cut. The result is judged=1, wonShare 1 and verdict "ok", so the boss is not eased.
   - A partial judgement only adds an info-level `human.unproven` (stage.ts:298-300). It does not set `unproven`, so the report verdict stays "ok".
   - The same holds in steerHumanBoss: when the clock passes during the first measurement, the result is still kept as "the last complete measurement (inside the window)" (stage.ts:284-286), although that measurement may be missing attempts.
   - The creator reads "our <profile> beat X on the Nth try in a test fight". If the playthrough then loses at X, the verdict becomes unproven and ships with a `human.stuck` warning. Under the old judgement the boss would have been `human.boss_hard` and eased.
   - Fix options: a cut chain that already lost `pass.tries[1]` attempts counts as lost; or any judged < seeds sets `unproven`.

5. MAJOR: raising `fullVerifyMs` to 30 s makes regional games ship unplayed more often. CONFIRMED by reading.
   - What reads it: FULL_VERIFY_MS = REGIONAL_BUDGET.fullVerifyMs (repair.ts:150), plus `budgetOf(run).fullVerifyMs` at repair.ts:263.
   - Effects:
     - repair.ts:299: a regional job with 20 to 30 s left now skips playtests and ships "verified with static checks only". Before, it was played.
     - Writing calls stop 35 s before the deadline but may take at least 30 s (design.ts:106-108), so arriving with under 30 s left is plausible.
     - Rung 1 now needs 35 s left instead of 25 (:319), so there are fewer code-fix attempts. The model rung needs 70 s instead of 60 (:359), and static model rounds need 65/80 s instead of 55/70 (:263).
   - This hits games without bosses, whose verify is about 4 s (the doc's measured median is 4.4 s).
   - The doc's measured worst whole verify, 37.2 s, is above the new 30 s, so the number fits neither case.

6. MAJOR: the pylon repair can leave the stage just as impossible. CONFIRMED by reading; how often, unknown.
   - lightPylons (compile/prune.ts, new) changes the type to "torch" but does not give the object a flag.
   - A torch with no flag starts lit (sim objects/index.ts:418), and `canUse` needs it unlit (:422). Fire hits also return early when it is lit (:428). So it can never be used or counted.
   - Written pylons (defend targets) usually have no flag. The test fixture gives them `${id}_lit`, which hides this.
   - The static check now passes (quests.ts:121 treats torches as usable), so pylonFix looks done. The bot then fails the finale stage as before (the make_minecraft regression in k-openworld.md).
   - Also, an activate ref written as a type or prefix ("pylon", "brazier") counts `used[ref]`. A converted torch counts `used["torch"]` and its own id, never the prefix. UNCONFIRMED whether compile rewrites such refs.
   - lightPylons and the quests.ts change also apply to regional games. This is a fix, but regional compile output and static results change. Stored regional games with such a stage now fail `quest.activate_invalid` on re-verify.

7. MAJOR: compile drops every "collect N of the currency" stage, whatever the player holds. CONFIRMED by reading.
   - Where: sense.ts:178-185. `money` is true for any collect of `progression.currency`, with no check of starting money or earnings.
   - "Earn 500 coins to pay the debt" is removed even when the player starts with 0. A one-stage mission of that kind becomes "Talk to <giver>" (sense.ts:186-193).
   - It is reported only as a compile fix line.

8. MAJOR, UNCONFIRMED: the stage rule changes published open worlds at play time, and nothing re-proves them.
   - The browser runs the current sim, so every published open world now needs these, though bots proved them under the old rule:
     - a fresh conversation for each talk stage;
     - presence at the place for each reach stage;
     - for escape stages naming the law, stars under the bound (objectives.ts escaped). With a time_out fail, the timer now has to cover losing the stars too.
   - The guide points the player correctly: describe.ts escape now says "Lose the police until you are under N stars". talk and reach still point at the person or place. interactNpc always signals "interact" before the mode check (logic/dialogue.ts:22), including used-up dialogue, shops, givers with offers, interiors and companions (nearby.ts interactPress defers live NPCs to the core pass).
   - Risk remains where the person cannot be reached again: an NPC who died (npc_dies) or one behind a gate that has since closed. Under the old rule those stages passed from memory.
   - k-openworld.md itself notes the shipped cannery-row bundle softlocks in `sals_price` under the new rule when chained (blamed on the bot). Cannot be confirmed without the stored bundles.

9. MINOR: stage drops do not renumber references to stage numbers. CONFIRMED by reading.
   - Rules `on: quest_stage, n` (vocab.ts:349; sim logic/index.ts:52) are not renumbered by dropUnplayed, mergeRepeats, dropRouteToGiver, settleHeldCollects or splitSiblingActivates.
   - After a drop, such a rule fires one stage late, and a rule for the last stage never fires.

10. MINOR: drops can silently lose or misplace begin actions. CONFIRMED by reading.
    - dropStage (sense.ts:32-37) carries at most 2 world begin actions. The rest are lost, and all are lost when the last stage is dropped. The fix line does not say so.
    - The sameAsk merge (sense.ts:47-50) drops the next stage's calls and text.
    - dropUnplayed with k > 0 (open-ladder.ts:345-347) moves begin actions into the previous stage's `then`, so:
      - spawns are no longer tagged to the mission: not removed on retry or abandon, and give_vehicle is no longer the mission's vehicle;
      - claimFoes no longer finds them;
      - a begin action that was waiting for another area (runBegin pending) now runs at once, wherever the player is.

11. MINOR: mergeRepeats now merges talks that are no longer instant. CONFIRMED by reading.
    - missions.ts REPEATABLE_STATE includes "talk".
    - Under the new rule a second consecutive talk with the same person is a real second conversation, not an instant pass. Merging removes it and runs the later stage's begin actions before the first talk.

12. MINOR: the creator's line hides an unmeasured boss. CONFIRMED by reading.
    - When the clock cuts a later boss (`unmeasured`, stage.ts:270-276 and 287-292), the playthrough is not attempted, but neither `skipped` nor `unfinished` is set.
    - The line reads only "Playtested for a tough game: our expert beat X on the second try in a test fight." It says nothing about the boss that was not measured or the game not played through.
    - "after 1 tries" is possible (stage.ts:367).

13. MINOR: the clock end is not bounded everywhere. CONFIRMED by reading.
    - revise/direct.ts:343 and rebalance.ts:63 call runVerify without `clockMs` and with PIPELINE_HUMAN from process.env only, so finding 6(a) and finding 12 are fixed only for generation.
    - hardEnd counts from the human stage's own start (stage.ts:252), not from the verify start, so it overshoots by however long the playtest and balance stages took.
    - The mid-bot `playFrom` replay (stage.ts:328) is not clock-gated.
    - The playthrough is gated by an estimate (stage.ts:347) and is then bounded only by simulated seconds.
    - Each seed's first attempt always runs.

14. MINOR: the sheet's help is the same for open worlds (finding 10, partly done).
    - "Sets how forgiving fights and timers are. The game is playtested at this level before you get it." is used for every game. In an open world the mid-skill bot plays, not a player of that level.
    - The ruling asked for open-world wording ("the bot plays every story mission").

15. MINOR: the region_hard message can show a stale number. Each region's message prints the enemy's multiplier at that moment; a later region can lower it further. The 0.35 floor is absolute (stage.ts, REGION_FLOOR), while the stream doc says "0.35 of what it was".

ANSWERS TO THE QUESTIONS

Q1, determinism and old saves: sound.
- acts.ts and the changed sim files use no randomness, no clock and no iteration-order dependence.
- A record without `c.since` is played to the old rule, and so is escape without stars.
- "wait" lasts until the next playing tick, when tickStages creates the record (stages.ts, `if (!s) s = beginRecord(g, q)`). stageOf matches on stage index, so a stale record never counts.
- "wait" cannot last forever: it ends unless the game stays out of "playing" mode.

Q2: see finding 8. The guide's wording is right for each case.

Q3:
- Legitimate stages that are now errors:
  - a collect already held: seed-dependent, and the deliver guide still finds the items;
  - buy or own already done;
  - a boss already down;
  - a stage met by the previous stage's actions;
  - a deliver followed by a talk with the same NPC: one press delivers, then signals the talk (dialogue.ts:21-22).
- Escape is never reported, because it needs t > 0.
- Dropping is mostly harmless, except for findings 1, 2, 9 and 10. The finale's last defeat stage can also be dropped. A quest is never left with zero stages.

Q4: findings 1-3 above. The steps covered (openStep, stripStep, openWayStep, surePath, finaleHome) do settle; healCuts handles companion `after` and empty acts.

Q5: findings 1, 7, 9, 10 and 11. Every compile change writes a fix line, but lost begin actions and late `then` actions are not mentioned.

Q6: sound.
- The press goes to the target when `otherInteractCloser` holds (vehicles/player.ts:80-89: target distance minus half its size is no more than the vehicle's edge distance).
- The bot's fallback requires the Interactable prompt to be on the target (bot.ts:893), so a person pressing Interact gets the same result. It does not hide a softlock.

Q7: no Math.random or clock reads in sim or worldgen, and no numbers in prompts. Regional behaviour changed only through lightPylons and the activate check (finding 6).

Q8, the G findings:
- Finding 2: done (fight.ts cut, stage.ts:52-53), but see finding 4.
- Finding 3: done. `minutes` is set only when the playthrough was won (stage.ts:359-368); a loss sets unproven.
- Finding 6: (a) done in verifyFull only; (b) done (boss_unmeasured is a warning); (c) done, but see finding 5; (d) done.
- Finding 7: partial-steering cuts are now reported, though see finding 4 for the first-measurement case. A skipped playthrough is stated.
- Finding 8: done.
- Finding 10: partly done (finding 14).
- Finding 12: generation path only (finding 13).

Q9: a person-unbeatable boss can ship as "unproven", through finding 4 and through the documented `human.stuck` path.
- The line is honest and plain: "... beat X on the second try in a test fight, but gave up on X after N tries when playing the whole game."
- A game that no bot won does not ship: the pipeline's verdict requires a won playtest (fixes.ts verdict), even when boss_unmeasured is only a warning.

Q10: cannot pass 900 s.
- Worst case for a regional job: deadline 170 s + 60 s ladder grace + one verify. The human clock floor is 8 s when the time left is at or below zero.
- Not every loop is clock-bound (finding 13).

Q11: no compounding across runs. Balance is recomputed from the spec on each verify (balance.ts autoBalance), and the human stage starts from that.
- A tough game can be steered down to boss health x0.15 and damage x0.1, and regions to x0.35.
- The creator's line does not mention it; it is reported only as `human.balanced` (info) and `human.region_hard` / `human.boss_trivial` (warnings).

Q12: finding 5.

CHECKED AND FOUND SOUND
- Stage-rule wrappers: registered after the district wrapper; regional games and quests without `mission` return "ever" (acts.ts:31-36); talk/reach are not overridden after missions/register.
- StageWatch: the constructor ignores injected starting stages; abandoning resets it; failQuest/retry keeps the stage.
- finaleHome, surePath and openWayStep: re-seal with a plain quest gate; the tests show none of the three finale codes on the city game.
- healCuts: act renumbering is monotonic, so act order holds.
- humanFight: cut chains are no longer counted as losses.
- humanLine: "finished" appears only after a won playthrough.
- Region easing within one run: takes the smallest multiplier from `entering`, with the absolute floor.
- boss_unmeasured: never leads to a repair, since it is a warning.
- The verdict's need for a won playtest blocks shipping when both the mid bot and the person profile failed.

### Part g

Review of the two merges, 6ec595aa (stream K: e1, e3, e6, e7 and the escape skill) and ade70df0 (stream L: part d). I only read code. I ran no tests, typechecks or browsers.

#### A. Finding status

| id | Status | Where | Notes / scenario |
|---|---|---|---|
| d1 | FIXED | design/src/names.ts:134-150, 191-202; pipeline/src/protected.ts:47-74 | The position exemption is gone: a substring match on title case. The stand-ins are plain, and none of them is itself a protected name. Lower-case use passes. |
| d2 | FIXED | pipeline/src/stages/solitary.ts:18-20; intake.ts:113; run.ts:145 | The only way in is `state.solitary`, set only when `PIPELINE_SOLITARY=1`. With the flag off the default path is unchanged. |
| d3 | PARTLY | verify/src/spent.ts:29-80 | The removal is now safe (it cannot make a game unwinnable), but it does not follow the ruling ("only when the current stage is that person's talk stage"). The review's own case is still removed: stages [collect letter, talk Ode], an unconditional greeting `advance_quest` in Ode's conversation, the letter has a source. The advance is deleted, so talking to Ode during stage 0 no longer passes the collect. The fix line stays in compile repairs; the creator is not told. |
| d5 | FIXED BUT NEW FAULT | sim/src/boss/machine.ts:56, 190 | No contact damage while dormant or in the intro: correct. But the end of the intro restores `e.dmg = b.contact` only `if (FEEL.bossCalm)`, and bossCalm is `false`. See B1. |
| d6 | PARTLY | verify/src/storydoors.ts:37-41 | Only `interact` rules and `activate` stages or rewards count as self-openers. A rule `on: quest_stage` (or `quest_done`) for a quest whose stage k is "activate cellar_door", with `do: open cellar_door`, still gets the door gated. The door is then unusable (`canUse` requires no gate), the stage never completes, and the rule never fires. The same applies to an opener that needs passing through the door (a reach stage behind it). The solver and `open_here` probably catch these, so the job is not shipped broken. |
| d7 | FIXED | compile/prune.ts:38-44; compile/chests.ts:28-44; verify/src/chests.ts:49-61 | `mendEmptyChests` covers exactly the set that `checkChests` errors on (no item, no flag, unused) after every prune. Small gap: `objectUsed` ignores `a.at`, so a chest used only as a spawn `at` is removed and the spawn's `at` is pruned to "near the player". Harmless. |
| d8 | PARTLY | pipeline/src/compile/waves.ts:53-73 | A stage's region is guessed from its text, else "the first wave region not yet used". The sim counts waves cleared globally (sim/logic/quests.ts:96-100). Scenario: regions [village (9 waves), castle (2 waves)]; the main quest's only survive stage is played in the castle and its text does not name it. It is assigned to the village and raised to 9. After the castle's 2 waves, the village's waves still remain, so the stage stalls until the player goes back there. That is a softlock if the village is gated behind this quest. Narrower than before, not gone. |
| d9 | FIXED | compile/deciding.ts:41-55, 113-117; repair.ts:887 | An option loses only on a positive signal: an option that already loses, or the win text naming exactly one option. The word list only supports. The creator gets a line. |
| d10 | FIXED | text/templates.ts:97-104, 164-171; verify/src/text.ts:540-548, 670-673 | Names are masked before "jump" is rewritten, the title cut skips spans inside names, and instruction-shaped cut titles are not stale names. |
| e1 | FIXED BUT NEW FAULT | compile/open/sense.ts:42-49; stages/open-ladder.ts:350-353 | Timing is right: the sim runs the new first stage's `begin` when the mission is taken (missions/stages.ts:47-65, `beginRecord` then `runBegin`). Nothing is lost, and the `keepBegin` filter still applies to `begin` only. But `begin` runs again on every retry and can run again on a return to the area. See B2. |
| e3 | FIXED (residual) | stages/repair.ts:497-503, 559, 570, 582, 598, 617 | Every spec the open ladder verifies goes through `sealed()`. It returns the same object when nothing changes, so it is a no-op on a settled spec. `parseSpec` could only throw on a spec `settleFinale` made invalid; it only sets gates, item kinds and win, so that is unlikely. Nothing zips `ladder.fixes` with `ladder.steps`: they are only joined or listed, so the extra `finale:` lines are harmless. Residuals: (1) `sealed()` uses the non-plain rule. After `finish(s, true)`, where the plain seal found nothing (a finale with no quest prerequisite), it can put back a key gate on the way the "open"/"sure"/"home" step just opened. Before, that was `open.finale_open`, so the job failed either way. (2) The creator is still not told what settling changed (info lines in the report only). |
| e6 | FIXED | compile/prune.ts:113-116; sim objects/index.ts:415-430 | A torch with a flag starts unlit (`lit = !flag`). Lighting it sets the flag, and the use counts on its id. The free-form `flag` field cannot be rejected by the schema; the worst is a `flag.unused` warning. A collision needs another flag literally named `<id>_lit` meaning something else, which is negligible. No test plays the converted spec in the sim; the test relies on objects.test. Pre-existing and untouched: an activate ref written as a prefix ("brazier") gets converted but is counted as `used["brazier"]` and never matches. |
| e7 | FIXED | compile/open/sense.ts:186-189 | A currency collect is dropped only when the starting amount covers n. Other held items keep their rule. |
| new escape skill | OK | verify/dynamic/open/skills.ts:40-62 | Only plans a walk to a named place 30 to 140 away from the player and away from the hostiles. It reads hostiles within 60, about what a person sees. It gives the bot nothing a person lacks. |

#### B. New faults, most severe first

**B1. Every boss in every game, published ones included, does no contact damage from spawn until its first attack ends.** Fix before shipping: it is a one-line fix, and it changes play in stored games unintentionally.
- Where: sim/src/boss/machine.ts:56 sets `e.dmg = 0` at spawn. The only restores are machine.ts:190 (inside `if (FEEL.bossCalm)`, which is false) and `endAttack` (:140), plus the charge, leap and dash patterns.
- Scenario: any boss finishes its intro and walks into the player during its first 0.6 s recovery and its first attack's tell. No damage, no knockback. Before the merge it hit.
- A boss with no startable attack (only passive patterns, or `canStart` always false) stays harmless forever.
- The same happens after a `bossPhase` injection (inject.ts goes through intro or transition).
- The new waves-boss test only checks the window before `FAIR.minTell`, so it does not catch this.
- Fix: at intro end, set `e.dmg = b.contact` unconditionally (keep the bossCalm lines for transition).

**B2. What a dropped first stage did on completion now runs again on every retry, and possibly on a return to the area.** Should be fixed soon: it is an exploit or a loss, not a softlock.
- Where: sense.ts:48 and open-ladder.ts:352 put the dropped first stage's `then` into the new first stage's `begin`.
- `retryStage` (missions/stages.ts:299-335) calls `beginRecord(g, q, true)`, which runs `runBegin`, which runs `runActions(st.begin)` (:89) again.
- `reloadStages` (:265-275) also reruns the whole `begin` when the stage's spawns are gone on return to its area and the begin spawns something.
- Before, these actions ran once per acceptance.
- Scenario: a first stage "Go to Rook's Garage" with `then: give_money` (or `give_item med_kit`) is dropped by `dropRouteToGiver`. The new first stage is a timed drive with a `time_out` fail. Each fail and retry pays again: a money farm.
- Scenario with a cost: "collect 100 coins", `then: take_item coins 100`, dropped by `settleHeldCollects` because the start money covers it. 100 coins are taken on every retry.
- Also `set_flag`, `start_quest` and `toast` repeat.
- No test retries the stage.

**B3. A held arena boss is woken at once and later spawned a second time when the arena's first fight beat is not `waves`.** Fix before shipping if any stored or new game can have this beat order; the fix is small.
- Where: worldgen/top/arena.ts:110-116 marks the boss dormant when `waves` precedes `boss` among the fight beats. The arena room's beat is the FIRST fight beat (arena.ts:88-89). The boss spawn carries `room`.
- `enterRoom` (sim/rooms.ts:41-48) wakes every dormant spawn of the room unless `room.beat === "waves"`.
- Scenario: beats [ambush or combat_room, waves, boss] in a `top_arena` region. Entering the arena wakes the boss with the first enemies, so the hold is lost. When the last wave clears, waves.ts:64 calls `spawnFrom` on the same spawn again (it checks only `mem.gone`, not `mem.woke` or a live entity), so a second copy of the boss appears.
- `bossHeldForWaves` (verify/waves.ts:189) says "held", so no warning fires.
- Fix: skip held bosses in `enterRoom`, and in waves.ts skip when `mem.woke` holds the uid or a live entity has it.

**B4. `clipText` keeps whole sentences with no minimum share, so a short first sentence wipes out the instruction.** Should fix; player-visible text, and it changes default-path prompt inputs.
- Where: spec/src/sentences.ts:129-135. `clip` in pipeline/util/text.ts now delegates to it for every compile clip and the intake/axes clips.
- Example: `clip("Listen. Take the Ember Key to the Warden at the North Gate before the bell tolls.", 70)` gives `"Listen."`. The old clip kept the instruction up to the last word.
- It hits stage text (80), choices (80), dialogue and descriptions.
- The clause rule (:142) cuts at the last comma past 50% of `max`, dropping up to half the text. On creator notes, intake summary and reference "feel" (axes.ts:273, 343, 451; intake.ts:100), that removes the creator's words from default-model prompts. The identity hashes do not cover it, because the fixtures never clip.
- Fix: keep the whole-sentence result only if it is at least about 60% of `max`.

**B5. `endsCutOff` false positives feed model rewrites.** Can wait; costs money and changes lines on the default path.
- Where: sentences.ts:72, 78-86. A line ending in a full stop on "captain", "sir", "lady", "lord", "miss", "no", "not", "so", "can" or "for" is flagged.
- Examples: "Thank you, Captain.", "Yes, sir.", "I think so.", "The answer is no.", "That's what I came for."
- These become `text.cut_off` plain issues. `candidates()` (text/pass.ts:99-104) sends every plain issue to the model text repair, so a game that needed no repair now gets a text-repair call, and good lines are rewritten.
- Fix: limit it to articles and prepositions without a final full stop, or exempt vocatives after a comma.

**B6. Worse sentences from words.ts and splitSentences.** Text only; can wait.
- `bossIsPerson` (words.ts:89, 101): a descriptive boss that shares its id or name with an NPC loses "the". Boss "Hollow King" with NPC "Hollow King": "Defeat Hollow King" (was "Defeat the Hollow King").
- "hold" in PLACE_NOUNS (:63): "Frostfang Hold" reads "in the Frostfang Hold" (was "in Frostfang Hold"). "works" and "deck" are similar but read fine.
- Plural label rule (:171) drops a trailing single capital, number or numeral that is part of the identity:
  - "Vitamin C" becomes "Vitamins"
  - "Plan B" becomes "Plans"
  - "Exhibit A" becomes "Exhibits"
  - "Apollo XI" becomes "Apollos"
- `splitSentences`' initial rule (sentences.ts:35-36) treats a name ending in one capital letter as an initial. "Light Beacon A. Then return to Ode." stays one sentence, so stale-sentence and promise dropping (stale.ts `withoutNames`, open/consistency.ts `fixDialoguePromise`, openings.ts) removes both sentences when one names something gone.

**B7. Locks are now part of the core (stages/core.ts:63-66, 109).** A behaviour change on the default regional path; deliberate (#67). Can wait, but be aware.
- If any checklist line mentions key, keys, lock or locked, and the game has a key gate, then a rung that removes the last key gate is `structure.core_lost` and is not played.
- A regional job whose bot is stuck at its only key door now fails where it used to ship with the door opened.

**B8. Open-world sheet hints reach the prompts.** Low.
- The open-world length hint (`openLengthHint`, onboarding.ts) is sheet option text. `designChoices` copies option hints into the picked answers (axes.ts:433, 444), so open-world prompts change.
- Deliberate (#117), but no identity test covers open worlds.

#### Other questions checked

- **`arena.ts` determinism:** deterministic. No RNG draws; it sets `dormant` after placement, so geometry is unchanged. It does change stored `top_arena` games whose beats put waves before the boss (the accepted d4).
- **`inject.ts`:** affects verify replays only (marks the waves done and spawns the held boss).
- **`area.ts`:** a later visit spawns the held boss once the waves are done; `gone` is respected.
- **Bot changes (hold chase, `lineClear`, hazard costs):** nothing a person cannot do, no hidden state, no check weakened.
- **`mature.ts`:** only drops "detective" from the police keywords. `CONTENT_LIMITS` and `ALWAYS_REFUSE` are untouched, so the four limits are not weakened.
- **Identity hash:** `side_emberwake`'s requests hash moved with the #119 sheet change (commit e53394d7 records why). `top_lanternfox` is unchanged, and both spec hashes are unchanged.
- **`@gen/spec` changes are additive:** `sentences.ts`, `bossIsPerson`, the optional `bossInSentence` hint, `PACE`, and an index export.

#### C. Not verified by reading

- Whether the recorded identity hashes are the values the test now computes (needs a run).
- Whether any stored or published `top_arena` game has a non-waves fight beat before its waves (B3), or a boss whose attacks can never start (B1, harmless for ever).
- Whether `reloadStages` actually reruns `begin` in open worlds on leaving and re-entering an interior (B2, second path). It depends on how stream.ts keeps tagged spawns.
- That the converted torch lights and counts in the sim for the stored make_minecraft regression. There is no sim test on the converted spec.
- The open-world acceptance run, the typechecks, and the 4,000-line smoke-result JSON (skipped as instructed).

### Part h

Two reports. Neither reader modified or ran anything.

#### Reader 1: the simulation and the playtests

I only read code; I modified nothing and ran nothing. Apart from the known boss-contact fault, I found no new two-stream fault that must be fixed before shipping. Five lesser findings follow.

##### A. Findings, most severe first

**A1. The known boss-contact fault has more reach than the intro line. Check this when fixing it (certain by reading).**
File: `packages/sim/src/boss/machine.ts`. Not a new report, but the fix needs to cover more than line 190:
- **Phase 0 vs later phases differ.** `endAttack` (line 140) sets `e.dmg = b.contact` without any condition. `enterPhase` and `resetBoss` both call it.
  - A boss injected at phase n>0 (`packages/sim/src/inject.ts:92-94`: `startFight` then `enterPhase`) gets its touch damage back at once.
  - A phase-0 boss stays at 0 until its first attack ends.
  - So under the bug, state-injection and auto-balance fights from later phases behave differently from phase-0 fights.
- **`resetBoss` breaks L's "harmless while dormant".** After the player dies, `resetBoss` (line 303) runs `endAttack`, so the boss goes back to dormant with full touch damage.
  - If the fix only makes the intro zero damage unconditionally, that is enough, because waking always comes before touching.
  - If the fix instead restores contact damage in `spawnBoss` when `!FEEL.bossCalm`, the dormant-after-reset case needs a look.
- **Saves loaded for balancing.** `rebalanceBosses` (line 81) only moves `e.dmg` when it equals the old contact value. A boss saved while dormant (`dmg=0`) keeps 0 and depends entirely on the intro's end to restore it, which is the guarded line.
- **Consequence for stream G's stage.** Every boss measured on the merged tree was harmless by touch until its first attack ended. G's human stage and auto-balance will therefore have judged fights too easy and may have steered damage up (`HUMAN_OPEN.steer.trivialDamage`). Re-measure after the fix; don't trust balance numbers recorded on this tree.

**A2. `packages/sim/src/guide/plan.ts:316-330`: K's "door held shut by other enemies" step can take over the guide in regional games (K d37d7016, guide shared with L's regional games; possible, medium; fix before shipping if confirmed).**
- The block is gated only on `refs.length && this.guiding`, not on `spec.open`. It runs before the reachable-target search (`live`, line 349).
- It scans every shut clear-gated door in the area (`clear` gates are what regional worldgen uses for seal rooms: `top/chambers.ts:153`, `side/chunks.ts:486`, `side/vertical.ts:399`, `top/arena.ts:132`). It redirects whenever that door's room holds enemies that are not the ones asked for.
- It never checks whether the door stands between the player and the target, or whether a target is reachable now.
- The replacement step is `need(gate)`, which runs `hunt([], 0)`: the nearest hostile anywhere, not the door's holders.
- Scenario: a regional stage asks "Defeat 1 Warden"; the Warden is in reach. A side seal room elsewhere in the same area still has bats. The HUD shows "Defeat the enemies here. The door opens when the enemies nearby are defeated." and points at whatever foe is nearest, which may be the Warden or a bat.
- This is misguidance, not a softlock. The regional bot also reads `st.guide` (`dynamic/bot.ts:717`), so playtests can shift.
- Suggested fix: run the block only when `!live` (no asked-for foe is reachable). Better still, only when the door is on the way to the nearest asked-for placement.
- I could not confirm whether regional seal doors have `obj.open` set before the player enters. If they do, the block is skipped and this does not happen. That is why this is "possible".
- I could not see any regional test that covers it.

**A3. `packages/verify/src/dynamic/open/human.ts:549`: G's night check subtracts `CLOCK.duskWarning`, which C doubled from 30 to 60 (C c6643766; G 57061534, written when it was 30). Certain by reading; can wait.**
- `toNight` is the time to nightfall minus the dusk warning. G's branch had 30; the merged tree has 60.
- Each survival game now gets 30 s less allowance before `human.timer_tight` fires for "first light or bed".
- It is a warning only, but it is now stricter than G calibrated or tested. Decide whether the deadline is nightfall or the warning.

**A4. `packages/verify/src/dynamic/open/human.ts:627`: G treats a story run whose outcome is "won" as finished (G 2c43d917/57061534; K ce3952a7). Likely; can wait.**
- After K's change only finishing the finale wins (compile plus `open.win_not_finale`). A story mission that ends in "won" now means the game's win condition is wrong.
- G's gate still counts it as a pass and runs the human pass. The static error already blocks shipping, so there is no player impact. But `"won"` in that filter is now dead or misleading; it should be `"done"` only.

**A5. `packages/verify/src/dynamic/open/bot.ts:191-194`: K's `StageWatch.observe` runs inside forward-model dodge trials (K 47e96efe; base `planDodge` with `inTrial`). Possible; low; can wait.**
- The step wrapper observes after every `real.step`, including `planDodge` trials (lines 1119-1127) that are later rolled back. `drainEvents` checks `inTrial`; `observe` does not.
- A trial that advances the quest sets `cur` ahead, and after rollback the real step resyncs. The realistic effect is that an unplayed stage is occasionally missed.
- A false "unplayed" report (which the ladder acts on) would need the quest to go `inactive` inside a 22-tick trial. That only happens through `abandonMission`, which needs UI input, so I judge it very unlikely.
- Fix: skip `observe` when `self.inTrial`.

##### B. Coverage
1. `boss/machine.ts` and callers (`area.ts` spawnFrom, `inject.ts`, `modes.ts` resetBoss, `game.ts` rebalanceBosses, pattern files): read. Only the known fault and its reach (A1).
2. `sim/src/data.ts`: read, no interplay fault found. C's `exitRide` and L's `dialogue.at` are independent optional fields.
3. `sim/src/logic/index.ts`: read, no interplay fault found. K's `atLandmark`/`LANDMARK_NEAR` refactor and C's `checkExits` changes don't touch each other.
4. `guide/plan.ts`: read. L's `handedInLater` (collect) and K's door block don't interact. A2 is K's block reaching regional games. I also checked that L's conversation snapshot (`dialogue.ts`) and K's talk rule (`acts.ts`, `noteTalk` on the interact signal) agree on order: the snapshot is taken before the signal, and the advance runs before `updateQuests`.
5. `open/missions/describe.ts`: read, no interplay fault found. K's escape line for the law and C's ride words and dead-vehicle filter are separate. `DEAD_VEHICLE` agrees with `connect.ts` `wrecked()`.
6. `open/bot.ts` and `open/playtest.ts`: read. C's net contribution is two lines (caf1f330), and the reverts of be9b099e and 25596c60 are clean in the sim (diff is empty). K's wedge press and sweep, and G's human hands, reading and pace, are compatible: all inputs go through `Bot.step`, and `planDodge` plays its chosen plan through the hands. K's noWin idle loop works with the human. Findings A4 and A5 come from here.
7. `dynamic.ts`, `dynamic/bot.ts`, `dynamic/combat.ts`: read, no interplay fault found. Stage order `[world, playtest, inject, choices, balance, human]` is consistent. L's survive-the-waves chase and `lineClear` close-in both produce intentions that pass through G's `human.filter` in `Bot.step`; neither bypasses notice or reaction (`combat.ts` notice). The human stage does inherit L's better wave hunting, which is intended, not undone.
8. `verify/index.ts`, `codes.ts`, `static.ts`: read, no interplay fault found. There are no duplicate codes (TypeScript would reject them). The new passes sit before `plain_text`, as its comment requires. L's `story_doors` check and compile gate both skip open worlds, so they cannot collide with K's finale seal.
9. `spec/tuning.ts`: read. `FAIR.minAreaTell` was added and removed cleanly; no live reference remains. Changed values (dodge cooldown, knockback hold, wanted escape 30→28, tool power, hunger, dusk) are read live by every consumer I found. The exception is G's night check (A3). L's `PACE.personPerMidBot = 2` matches G's `HUMAN.average.timeFactor = 2`.

##### C. What reading cannot settle
- Whether G's regression tests (the Bit Bounce boss fails the standard profile as shipped and passes after re-verification; the human acceptance and identity tests) still hold. They were written on G's branch before C's 09:31 FEEL defaults (aim assist off, ledge pop and wall-jump reach back) and before L's boss contact zero. Both change fight outcomes.
- Whether L's `lineClear` close-in (`combat.ts:414`) changes open-world fights at under 3.2 tiles (`OpenBot.fight`), and so the knife-edge finales in K's acceptance run. The open-world acceptance and human acceptance runs on the merged tree are the check.
- Whether regional seal doors are `obj.open` before the player enters, which decides whether A2 happens in practice.

Main file referenced: `packages/sim/src/boss/machine.ts`. The other paths above are relative to `packages/`.

#### Reader 2: the pipeline

##### A. Findings, most severe first

**1. A no-fighting regional game cannot use the simplification ladder at all, and fails with a false reason. Must fix.**
- Where: `packages/pipeline/src/stages/repair.ts` 222 (`const authored = built.spec`), 233–242 (peaceFix in the static phase), 395 (`const core = coreOf(authored, run.axes)`), 429–434 (`coreLost` refuses the rung), 456–468 (the job fails on `structure.core_lost`). Also `stages/core.ts` (`CHALLENGE` includes `combat_room` and `waves`) and `@gen/verify` `peace.ts` (`FIGHT_BEATS = combat_room, miniboss, waves`).
- Commits that combine: D 96b63844 (peaceFix runs on `v.spec` after `authored` has been captured, and removes every `FIGHT_BEATS` beat) and L d0b5a144 (#38: the core is read from `authored`, counts `combat_room` and `waves` as core beats, and refuses any rung whose result lacks them). L's own comment in `core.ts` says "Stream D's promises table … is not on this branch", so L wrote this without D's code.
- Scenario:
  1. The creator picks `combat: none`, with a genre whose recipe plans `combat_room` or `waves`. The mystery recipe does (genres.ts:694), and that is D's main use case. Dungeon, roguelite and arena recipes do too.
  2. The skeleton still has a `combat_room` beat. Compile does not strip combat beats when combat is off; only the prompt asks.
  3. peaceFix removes the beat. A region whose only core beat was that fight now has no core beat.
  4. If rung 1 or 2 does not pass (a nav fault, say), every rung of rung 3 (trim, open, layouts, bare, spine) reports "X lost its fights". That includes rungs that changed nothing about fights. So every rung is refused and none is played.
  5. The job fails with `coreFailureReason`: "We could not make the fights in X playable, so we stopped instead of giving you a game without the fights."
- What should happen: the core should be read from the peace-repaired spec, or should leave out `FIGHT_BEATS` when `promisedNoFighting`. The ladder then runs as normal.
- Confidence: certain by reading. How often it happens depends on the model writing fight beats despite D's prompt line (0185d05f), which is exactly the case peaceFix exists for.

**2. A no-fighting game's change list tells the creator the fights were cut "to make the game playable". Must fix (creator told something false).**
- Where: `stages/changes.ts` 33 (L's "Parts of X were cut to make the game playable: its fights / waves of enemies"), 44 (F's `castLines`: "The boss X was cut to make the game playable"), 56 (F's `placeLines`: "X was made simpler to make the game playable: it lost its fight room(s)"). All are fed from `repair.ts:885` `creatorChanges(authored, v.spec)`, where `authored` is the spec before peaceFix.
- Commits that combine:
  - D 96b63844 adds `promiseNotes`/`peaceNote` ("You asked for no fighting; the game has none: the boss X was taken out…"). It was written on the older `creatorChanges`, which had none of the other lines.
  - L d0b5a144 adds the "Parts of" line.
  - F a34e3a11 adds castLines, placeLines and fightLines.
- Scenario: in any `combat: none` game whose skeleton had a boss or fight beats, the list gives the correct peace line first, then three to four lines blaming playability for the same removals. They also use up the 12-line `MAX`, which can push real cuts off the list.
- Fix: drop the boss, fight and `FIGHT_BEATS` lines when `promisesPeace(spec)` and peaceFix removed them, or diff against the post-peace spec.
- Confidence: certain by reading.

**3. Two time-budget interplays on a slow (SubQ Savant) model; any one alone fits. Possible; can wait.**
- (a) F e799b723/5324f46e (`stageBrief`, design.ts 65–76): when the brief's hero or title matches a taken name, a second paid top-model brief call is made. The only guard is `deadline.has(120 s)`, and on a Savant run the deadline is stretched, so that guard passes easily. A 0b03a91b decides "regional fits the 900 s wall" before the brief, assuming one brief call. `checkAfterBrief` (run.ts 258–267) can then stop the job with `SLOW_FAIL` after paying for two briefs, where one brief would have finished.
- (b) G 289148d9 (`verifyFull`, repair.ts): the human stage gets `clockMs = max(8 s, remaining + ladderGrace/2)`, so past the deadline every full run still gets 30 s (regional) or 45 s (open). A's `maxTotalMs` (run.ts 172) reserves only `ladderGrace + reviewFloor + 30 s` before the wall. A full run started late in the grace period can therefore extend beyond that reserve, if the human stage actually uses its clock (see C).

**4. `reverify` rewrites stored open worlds whose win is legal. Low; can wait.**
- Where: `rebalance.ts` 142–145 applies K's `winFix` to every stored open world, unconditionally. `winFix` (K ce3952a7, repair.ts) accepts only `win.kind === "quest"` naming the finale.
- K's own later compile rule (`bossAgrees`, compile.ts ~786) and `settleFinale` → `winDisagrees` also allow a boss win when the finale's last stage defeats that boss.
- Result: such a game comes back from G 244a3a26 with `repaired` lines, the republish check calls it `would_repair` (F f55de68c), and `--apply` publishes a spec with a changed `win`.
- Also, K's `unplayedFix` (6cb75b40, written "for revisions and reverify") has no caller. It is dead anyway while `playtest.open_stage_unplayed` is a warning.

**5. Republish and new games disagree on balance calibration. Low; latent.**
- `rebalanceBundle`/`reverify` call `runVerify` without `playCalibration`, while every new game's `verifyFull` applies H's `calibration.json` through G fa4c285d.
- Once calibration has data, every republish check reports `would_republish`, and applying it would remove the calibration from published games.
- Today `telemetry/calibration.json` is empty, so there is no effect yet. (Both sides are G's code; H's data is what makes it show.)

**6. Leftover `gameBundle()` export and stale doc. Low.**
- G's `gameBundle()` (run.ts 418) is no longer used by run.ts: E's `finishGame` builds the bundle and `finishHuman` adds `human`.
- The pipeline README still says the bundle gets `human` through `gameBundle`. The behaviour is correct; only the doc and the dead export are stale.

##### B. Coverage
1. `run.ts`: read. The stage order, references (set after the brief, read only by later stages), the names and lessons loads, the failure detail, `closeRunning`, `finishGame` order and output fields are all consistent apart from items 3 and 6.
2. `stages/repair.ts`: findings 1 and 2. The open ladder's `sealed()` covers every full run; the static fixes are re-applied after the model round; `weaponFix` never arms a peace game. Otherwise read, no interplay fault found.
3. `fixes.ts`: read, no interplay fault found (`human.boss_hard` fits the boss class and the core-failure message). `changes.ts`: finding 2. `intake.ts`: read, no interplay fault found. `context.ts` and `design.ts`: read, no interplay fault found. H's lessons go into `designContext` rather than F's capped stored-context registry, which is a divergence but not a fault.
4. `compile.ts` and `prune.ts`: read, no interplay fault found. Mending chests inside `pruneDangling` is safe for every caller. `withSheetPromises`' checklist entry survives compile's cut to 16.
5. `rebalance.ts`: findings 4 and 5. F's republish uses `res.bundle` (the repaired spec) and reports `repairs`. It publishes exactly the spec it verified. Revisions do not call `reverify`.
6. `spec/pipeline.ts`, `api.ts`, `index.ts`: read, no interplay fault found. All additions are optional, with no duplicate meanings. `playData` is shared by H's lessons and G's calibration on purpose.
- (a) Default models' path: read, no interplay fault found. New prompt text is gated:
  - D's no-fighting line only when combat is none.
  - Solitary only with `PIPELINE_SOLITARY=1`.
  - Lessons only with non-empty play data; the fake host has none, and `lessons.json` is empty.
  - Names only with a reference library; the identity test's host has none.
  - Set-ups are off in the default "art" mode.
  - L's re-recorded side hash (72808294) is deliberate.
- (b) Cost and time: no doubled paid call within the cost cap (images share one `AssetJob` count and spend cap); the time interplays are item 3.

##### C. What I could not judge by reading
- The human stage's real wall-clock time per full verification. It is budgeted in simulated seconds, so whether item 3(b) happens depends on CPU.
- A's `projectSeconds` estimates compared with today's real stage times, now that the human stage, the names and lessons loads and the reference check are added.
- How often real models write `combat_room` or `waves` beats despite the no-fighting prompt line (how often item 1 triggers).
- Whether the identity hashes still pass on the merged tree (tests were not run).
- The embedding call in `withEmbedding` is made after `cost` is captured and takes no meter, so its cost is not in `output.cost`. It is small, single-stream, and I did not size it.
