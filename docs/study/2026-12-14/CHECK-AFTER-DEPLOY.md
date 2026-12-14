# Round A issues: what to check after the deploy

The checklist stream J works through once the fixes below are on `main` and deployed. One row per round A issue (90, #33 to #122), grouped by owner stream, blockers first. **An issue closes only when its fix is on `main` and the row's observation is seen in a new round B game or a replay of the stored round A bundle.** Causes, fixes and checks are in [../ROOT-CAUSES.md](../ROOT-CAUSES.md); the issues themselves in [ISSUES-A.md](ISSUES-A.md) and [issues-a.json](issues-a.json) (whose "Check to add" and "Done when" each row follows).

State is as the branches showed on 2026-12-14 at about 09:35 UTC. **Nothing below is on `main` yet.** Branch names are short: "integration" is `claude/dazzling-turing-xmvez6`, `-regional` is `claude/dazzling-turing-xmvez6-regional`, and so on. "Fixed on integration" means the stream branch and the integration branch both hold the commit.

Six issues are already closed on GitHub by stream L (#35, #36, #37, #38, #98, #99, closed 09:07 UTC with "Fixed on `claude/dazzling-turing-xmvez6-regional`"). By this file's rule they are not done until their rows are ticked; reopen them or leave them closed with a link here, the lead decides.

## How to run each check

Run on a checkout of `main` after the merge, wrapped in `scripts/heavy.sh` when other agents work.

| Short | Command | What it gives |
|---|---|---|
| `RP <slug>` | `(cd packages/pipeline && pnpm tsx scripts/replay.ts ../../docs/study/2026-12-14/bundles/<slug>.json)`; add `--ladder` to see the code-only repair | verify on the stored round A spec with today's code: verdict, playtests, every blocking code; with `--ladder`, the repair's path and what it kept |
| `BP <slug>` | `cp -r docs/study/2026-12-14/data/<slug> /tmp/rp-<slug> && node_modules/.bin/tsx scripts/study/botplay.ts /tmp/rp-<slug>` | `botplay.md`: per stage and mission, time, falls, "Stages never seen active", the outcome |
| `IN <slug>` | `node_modules/.bin/tsx scripts/study/inspect.ts /tmp/rp-<slug>` (after the copy above) | `inspect.md`: verify on the stored spec, plain-text check, every string, the asset table |
| `NEW <nn>` | `scripts/study/make-round-web.sh b --only <slug>` for `scripts/study/rounds/b/<nn>-<slug>.json`, then `IN`, `BP` and `play-live.mjs` on `study-runs/b/<slug>` | a new game on the live site from the same prompt and answers (01 to 08 are round A's eight prompts again) |
| `T <file>` | `pnpm vitest run <file>` | the stream's own check, on `main` |

Round B configs that re-make round A's prompts: 01 ringside-couriers (Rain Courier), 02 cannery-row (Fog and Rye), 03 ice-shelf, 04 sky-shepherd (Woolwind), 05 clockwork-mouse (Tick Tock Climb), 06 drowned-archive (The Drowned Archive), 07 pumpkin-watch (Straw Sentinel), 08 hotel-heron (Pearls in the Snow). New prompts: 09 tide-knight, 10 kitchen-titans (bosses, tough, Savant), 11 dry-gulch (western city, horses), 12 oasis-keepers (desert survival, Savant), 13 paper-fox, 14 redline-canyon (racing, no fighting), 15 last-ferry (city and survival, 18+, tough).

A replay sees what code catches or repairs on the old spec; only a new game shows what the pipeline now builds. Where both are listed, both must hold.

## Stream K (open worlds), 28 issues

| Issue | Sev | State | What to see after the deploy | Done |
|---|---|---|---|---|
| #33 Finishing the finale does not win | blocker | fixed on integration at `ce3952a` | `RP sky-shepherd`: reports `open.win_not_finale` and `playtest.open_finale_no_win`; with `--ladder`, `winFix` makes the win the finale quest and the run passes. `NEW 04`: `BP` ends with `mode: won` right after "Calm the Storm Crown" (or the new finale), no "Defeat Rumble" line after it | [ ] |
| #34 Arctic survival world fails to build | blocker | fixed on integration at `170db22`, `61c434d`, `d0cbbae` | `NEW 03`: the job is done (not failed), `inspect.md` shows tool tiers above 0 and the mast-repair ending as the finale; `job.json` changes have no "every block ... tier 0" line. Offline: `replay.ts --ladder` on the stored stand-in run (`data/ice-shelf/local-standin.tar.gz`) passes on the first full run with four tiers and eleven missions | [ ] |
| #39 "Talk to" and "Reach" pass the tick they begin | major | in progress (K worker A; no commit on a pushed branch) | `RP ringside-couriers`, `RP cannery-row`, `RP sky-shepherd`: verify reports `playtest.open_stage_unplayed` on the stages `BP` lists today as "Stages never seen active". `NEW 01`, `NEW 02`, `NEW 04`: no stage in `botplay.md` "Stages never seen active"; Rain Courier's crew choice is offered in play | [ ] |
| (K's rule for #39 and #71) Every talk, reach and law-escape stage is played after it begins: verify code `playtest.open_stage_unplayed` | (rule) | in progress: at 09:35 UTC the code is named only in stream K's design (`docs/feedback/streams/k-openworld.md`: "the open playtest reports `playtest.open_stage_unplayed` (error) for any story stage that had no playing tick, so the ladder repairs it (drop the stage)"); not yet on `-openworld` or integration, no test named | First check the code and its test are on `main` (`git grep open_stage_unplayed origin/main -- packages`). Replays: `RP ringside-couriers`, `RP cannery-row`, `RP sky-shepherd` report it on the stages listed in #39 (ringside-couriers-01, cannery-row-01, sky-shepherd-06) and #71 (ringside-couriers-05, the escape). First real test, round B's eight open worlds `NEW 01 02 03 04 11 12 14 15`: no stage in any `botplay.md` "Stages never seen active" list, and none reported by verify (`inspect.md`) | [ ] |
| #40 The ending choice is never offered, comes after the win, or does nothing | major | in progress (part of K's first wave; no commit, no cause written) | `RP ringside-couriers`, `RP cannery-row`, `RP sky-shepherd`: a verify error names the unreachable ending or choice. `NEW 01`, `NEW 02`, `NEW 04`: the story's choice is offered before the win and `BP` reaches two different endings | [ ] |
| #41 Promised seals are not built | major | fixed on integration at `74efd52` (and `b1d4de3b`) | `RP ringside-couriers`: reports `open.finale_open`; `--ladder`: `gateFix` shuts Neon Mile to the Governor's Spire behind `spire_keycard`, solver still wins. `NEW 01`: from a fresh start the Spire is shut; no win without the story missions (`BP` finale probe) | [ ] |
| #42 The ladder cuts chases to plain drives | major | in progress (K worker C; cause "to be confirmed") | `NEW 01`: the finale still has its hover-bike chase (a `chase` stage in `inspect.md`), or `job.json` changes say "The chase in ... became a drive" | [ ] |
| #43 A "no fighting" open world ships with a sword-swinging crook, a defeat stage and a boss | major | partly fixed: D's `peaceFix` (`96b6384`, integration), K's no boss stage for a combat-none finale (`ce3952a`), D's prompt line (`0185d05f`, `-controls` only); open: hostile hazards and hunted animals in a peaceful open world | `NEW 04`: the crook is weapon kind `none`, no `defeat` stage, no boss in the win, checklist line "no fighting" met in `inspect.md`; if not met, the job failed with "You asked for no fighting ...". `T packages/pipeline/src/stages/promises.test.ts` "open-world ladder: Woolwind as written ships peaceful" | [ ] |
| #44 Floating sky islands come out as continuous ground | major | in progress (K worker B, branch `openworld-k-islands`, not pushed; pipeline does not set the field yet) | `NEW 04`: `spec.open.layout` is `islands`; the map (screenshot from `play-live.mjs`) shows separate islands joined by bridges, and `BP` crosses them | [ ] |
| #45 A build that cannot be proven spends ten minutes before it fails | major | part fixed on integration at `61c434d` (preview note on the tool ladder); failing early stays open | `NEW 03` and `NEW 12`: `timeline.jsonl` shows the "tool ladder before the fill" note; if a job fails, the time from the last model call to the verdict is recorded and compared with ice-shelf's 4.5 minutes | [ ] |
| #46 ensureTargets puts targets in the wrong place or copies one | major | fixed on `-openworld` at `31c2077e` (not on integration) | `NEW 02` and `NEW 01`: in `inspect.md` every destroy target stands in the district the stage names, never the player's home; no "3 Relay Mast As" (a lettered family counts its members) | [ ] |
| #71 "Escape the Spire Security" passes 0.1 s after it begins with 3 stars on | minor | in progress with #39 (K worker A) | `NEW 01`: the escape stage in `BP` lasts until the wanted level is 0; `RP ringside-couriers` reports it under `playtest.open_stage_unplayed` | [ ] |
| #72 Text still describes stages the ladder removed | minor | in progress (K first wave, worker C) | `NEW 01` and `NEW 04`: if `job.json` changes name a removed chase or stage, no mission description, giver line or call in `inspect.md` still says "chase", "wreck" or the removed target | [ ] |
| #73 The boss is fought under "Clear the guards" | minor | in progress (K worker F started; no commit) | `NEW 01` and `NEW 02`: the finale's `BP` trace fights the boss under its own stage, after the clear; the boss's taunt plays before his death | [ ] |
| #74 After an escort the guide sends the player to the NPC's home district | minor | in progress (K worker F) | `NEW 01` (or any escort in 01, 02, 11, 15): the stage after an escort names the landmark nearest where the NPC now stands (guide line in `BP` trace or `play-live` screenshot) | [ ] |
| #75 Mission enemies spawn on top of the player and die in a second | minor | in progress (K worker F) | `NEW 01`, `NEW 02`: `BP` shows mission enemies alive for more than a few seconds; no hostile spawns inside view (`play-live` screenshot at the stage start) | [ ] |
| #76 Mission lines name a different place than the target | minor | not started (K second wave) | `NEW 02` and `NEW 04`: every stage line's place in `inspect.md` matches the district of its target ("Find 3 Wool Tufts at Storm Crown" style lines gone) | [ ] |
| #77 "Yard Courier" promises deliveries and sends the player to drive taxi fares | minor | not started (K second wave) | `NEW 01`: a job stage has a non-empty ref matching its line (courier job for a delivery line) in `inspect.md` | [ ] |
| #78 A mission opens with a timed "Drive to the Signal Tower" at the Signal Tower | minor | fixed on `-openworld` at `04024933` | `NEW 01`: no mission's first stage goes to where the mission is offered (`inspect.md` missions list); `RP ringside-couriers --ladder` or a recompile logs "its first stage went to ..." | [ ] |
| #79 Two places called "Drip Loft" 33 tiles apart | minor | fixed on `-openworld` at `cb74679b` | `NEW 01`: no two landmarks share a name in `inspect.md`; the home is bought at its own door | [ ] |
| #80 Companions join before the story frees or meets them | minor | not started (K second wave) | `NEW 02`: no companion joins before the mission that frees or meets them (`inspect.md` story order) | [ ] |
| #81 The Cannery Key sits in a strongbox reachable two missions early | minor | not started (K second wave) | `NEW 02`: the key that gates the cannery has no source reachable before the mission that hands it out (`BP` finale probe from a fresh start cannot enter) | [ ] |
| #82 "Tame your first sky-goat" tames a Cloud Sheep, and the player already owns the goat | minor | not started (K second wave) | `NEW 04`: the tame stage names the steed the mission is about, and the start vehicle is not the mission's reward | [ ] |
| #83 A collect stage asks for the currency the player holds by the hundred | minor | fixed on `-openworld` at `7caa382d` | `NEW 04`: no collect stage of the currency; `BP` shows no collect stage passing in its first tick | [ ] |
| #84 "Ring the 3 Calm Bells" is one bell pressed three times | minor | fixed on `-openworld` at `089b1b46` | `NEW 04`: a lettered family of switches is one stage per bell (`inspect.md`); in `BP` each bell is used once | [ ] |
| #85 Side activities ship unplayed; the bot remounts every second | minor | not started (K second wave) | `NEW 04`: `botplay.md` lists the side activities as played (or the build report names them as unproven), no remount loop in the trace | [ ] |
| #103 The open-world map legend calls every law faction "the police" | minor | in progress (K worker F) | `NEW 01`: the map legend (pause map screenshot in `play-live`) says "Spire Security", not "police" | [ ] |
| #110 Races are six checkpoints on one street and last six seconds | polish | in progress (K worker E took it; not in the merged minors) | `NEW 01`, `NEW 02`, `NEW 14`: each race in `BP` lasts well beyond six seconds and spans more than one street | [ ] |
| #111 The shop sells "Static Grenade" and "Static Grenades" | polish | fixed on `-openworld` at `8631d093` | `NEW 01`: no two items differ only by a plural ending in `inspect.md`; ammo has its own name ("... Pack", "... Rounds") | [ ] |

## Stream L (regional games), 33 issues

| Issue | Sev | State | What to see after the deploy | Done |
|---|---|---|---|---|
| #35 A greeting carrying advance_quest passes two stages | blocker | fixed on integration at `704c1626`, `328b8643`, `d35c5277` (closed on GitHub) | `RP drowned-archive`: the Golem and the Ink Warden are fought (no win at 76 s); `RP pumpkin-watch`: "Survive 5 waves" is played; `RP hotel-heron`: "Find the Torn Glove" shows. `NEW 06`, `NEW 07`, `NEW 08`: `BP` has every stage seen active and the stored form warns no `quest.action_spent` | [ ] |
| #36 The accusation decides nothing | blocker | fixed on integration at `5c044752`, `2213f1a9`, `0f605b9a`; prompt `fe3a4937` on `-regional` only (closed on GitHub) | `RP hotel-heron`: FAIL with `choice.decides_nothing`; `--ladder` repairs it and passes. `NEW 08`: `BP`'s `choices` stage shows a win on the right guest and a loss on a wrong one; labels carry no bracketed result | [ ] |
| #37 Searching rooms early softlocks a find stage | blocker | fixed on integration at `704c1626` (test `99992f1d`) (closed on GitHub) | `RP hotel-heron` passes; `T packages/verify/src/solver/conversation.test.ts` "hotel-heron: the find and bring stages pass when the quest reaches them". In `NEW 08`, play-live with the clue picked up before its stage: the find stage completes | [ ] |
| #38 A climbing platformer ships as one flat boss arena | blocker | fixed on integration at `d0b5a144`, `0b241b9d` (closed on GitHub); the climb itself passing depends on #53 (not started) | `NEW 05`: either the game keeps at least two places with jumps and hazards (`inspect.md` regions and beats), or the job failed with the plain `structure.core_lost` sentence. Never one flat arena | [ ] |
| #64 Nobody is questioned and no lie is caught | major | not started (L W2 list) | `NEW 08`: at least one conversation per suspect offers showing a clue, and a caught lie opens something (`inspect.md` dialogue) | [ ] |
| #65 The text pass cuts sentences at "Mr." | major | fixed on `-regional` at `89ef369d` | `IN hotel-heron` (text pass re-run through `RP hotel-heron --ladder`): goal and win text keep "Mr. Finch"; `NEW 08`: no goal, title or end card ends at a title or reads "Decide what to do." | [ ] |
| #66 Rooms a story beat should unlock are open from the start | major | fixed on `-regional` at `be7e9deb`, `04c973bf` | `RP hotel-heron`: warning `object.story_door_ungated` on the two doors. `NEW 08`: Lady Vane's and Mr. Finch's doors stay shut in `play-live` until their lies are caught | [ ] |
| #67 The ladder's "Opening locked ways" removes every lock and puzzle | major | fixed on `-regional` at `deb50e4e` | `RP drowned-archive --ladder`: if a lock rung runs, only the named region's gate opens and no key is left without a door. `NEW 06`: keys open doors in `inspect.md`, or `job.json` changes name each lock opened and key removed | [ ] |
| #68 In a wave arena the boss is live from the start | major | fixed on `-regional` at `bd2bdd45` | `RP pumpkin-watch`: warning `quest.boss_before_waves` gone after the rebuild; `NEW 07`: in `BP` the Stag appears after the last wave, and waves 8 and 9 are played | [ ] |
| #69 Nothing to defend in a defend-the-field game | major | part fixed on `-regional` at `4d879ed9` (warning `quest.unguarded`); the losable defence stays open (needs a sim change, stream L) | `RP pumpkin-watch`: warning `quest.unguarded`. Stays open until `NEW 07` can be lost by losing the pumpkins | [ ] |
| #70 Directions in every mouth: villains give directions, givers send you to themselves | major | not started (L W4 list) | `NEW 01`, `NEW 02`, `NEW 04`, `NEW 08`: no hostile character or boss gives directions, no giver says "Talk to <self>" (`inspect.md` dialogue) | [ ] |
| #92 Engine grammar of names | minor | fixed on `-regional` at `c484f86c` | `NEW 02`: "Defeat Victor Krall ..." (no "the"); `NEW 05`: "in the Clock Face"; `NEW 01`: "Relay Masts" (guide lines in `BP` traces) | [ ] |
| #93 Model strings clipped mid-sentence | minor | fixed on `-regional` at `9c1b1af3` (with `e8ca0355`, `1702200b`) | `NEW 01`, `NEW 02`, `NEW 03`, `NEW 05`: summary, tone, plan pitch and choice labels end on a whole phrase; `inspect.md` has no `text.cut_off` | [ ] |
| #94 Games far shorter than asked | minor | fixed (warning only) on `-regional` at `ff9c2c90`, `04c973bf` | `NEW 05` and `NEW 08`: if the bots finish well under the minutes asked, `job.json` changes carry "The game is shorter than asked: about N minutes ..." and verify `pace.short` | [ ] |
| #95 18+ confirmed and strong language asked for, but the game has none | minor | not started (L W4 list) | `NEW 02` (mature confirmed): strong language present in dialogue lines in `inspect.md` | [ ] |
| #96 Regional cuts leave dead parts | minor | fixed on `-regional` at `2468e0db` | `RP clockwork-mouse --ladder`, `RP hotel-heron --ladder`: no `enemy.unused`, `item.key_unused` or `item.unobtainable`; Cold Cellar not dark without a lantern. `NEW 05`, `NEW 08`: same warnings absent | [ ] |
| #97 A wall-jump shaft right after a landing: the bot cannot route while checkWorld passes | minor | not started (L W1 list) | `NEW 05`: `BP` high bot routes every shaft that `checkWorld` passes (no stuck point in a wall-jump shaft) | [ ] |
| #98 The "Frozen Pearls" chest gives nothing | minor | fixed on `-regional` at `03ca4a32` (closed on GitHub) | `RP hotel-heron --ladder`: the Frozen Pearls chest holds the Pearl Necklace; `NEW 08`: no `object.chest_empty` in `inspect.md` | [ ] |
| #99 The top-view bot dies five times on spikes with a free lane | minor | fixed on `-regional` at `68e78447` (closed on GitHub); generator half (a visible clean lane) not done | `T packages/verify/src/dynamic/nav-top.test.ts` "hotel-heron, world seed 2 ..."; `NEW 06`, `NEW 08`: `BP` shows no repeated hazard deaths, no world rerolls in `timeline.jsonl` for this reason | [ ] |
| #101 No notice that a mystery is at the edge of what the engine makes | minor | not started (L intake list) | `NEW 08`: the sheet or plan (`intake.json`, `plan-0.json`) says what the game will and will not have before the build | [ ] |
| #102 "I am alone" became a cast of nine | minor | not started (L intake list) | `NEW 03`: no on-map rival or shopkeeper and a non-boss finale (`inspect.md` cast) | [ ] |
| #104 The plan card repeats the loop among the systems and hides the camera | minor | not started (L intake list) | `NEW 03`: `plan-0.json` systems do not repeat the loop and the plan shows the chosen camera (make-web screenshot of the plan) | [ ] |
| #105 The flooded archive has no water; the swim vest is never needed | minor | not started (L W3 list) | `NEW 06`: water where the archive is drowned and a stage that needs swimming (`BP` uses swim) | [ ] |
| #106 "Rescue" is a conversation: the scribes stay in the dungeon | minor | not started (L W1 list) | `NEW 06`: rescued people appear in town after their rescue stage (`play-live` screenshot of town) | [ ] |
| #107 renameProtected turned "Harvest Moon Stag" into invented syllables | minor | fixed on `-regional` at `50af09d3` | `NEW 07`: the boss keeps "Harvest Moon Stag" (or the creator's name) in goal, banners and tracker; no invented syllables in `inspect.md` | [ ] |
| #108 Wave counts disagree | minor | fixed on `-regional` at `c3c52cab` | `RP pumpkin-watch`: the stage line reads the stage's own n ("Survive 4 waves"); `NEW 07`: survive stages add up to the region's waves and each line names its own count | [ ] |
| #109 Wave rewards also lie in chests by the start | minor | fixed on `-regional` at `372c276f` | `RP pumpkin-watch`: warning `item.wave_and_chest`; `NEW 07`: no wave reward in a chest or treasure beat (`inspect.md`) | [ ] |
| #117 The sheet promises ten to fifteen minutes for an open world while the spec says thirty | polish | not started (L intake list) | `NEW 01`, `NEW 02`: the sheet's length hint (`intake.json`) equals the plan's and `meta.minutes` | [ ] |
| #118 After a big cut the briefing repeats the goal three times | polish | fixed on `-regional` at `625410f7` | `NEW 05`: goal and intro lines differ (`inspect.md` text dump); after any cut the briefing never repeats the goal | [ ] |
| #119 The sheet asks open-world questions for a side-view platformer | polish | not started (L intake list) | `NEW 05`: `intake.json` offers no camera, size or features question | [ ] |
| #120 Pearls in the Snow text: two toasts for one lie, an Accuse Altar that is not there | polish | part fixed on `-regional` at `48da27e7` (double toast); wrong places in model lines stay open (with #76) | `RP hotel-heron`: warning `text.double_toast`; `NEW 08`: one toast per caught lie (`play-live` log); no named place that is not in the built world (open part) | [ ] |
| #121 Intake flags "police" as an 18+ theme for a cosy detective story | polish | not started (L intake list) | `NEW 08`: `intake.json` lists no mature theme | [ ] |
| #122 The Drowned Archive text: the hero called "Girl", a boss saying jump in a top view | polish | part fixed on `-regional` at `48da27e7` (no jump in top view, sign not repeating banner); forms of address and a boss coaching stay open | `RP drowned-archive`: warnings `text.no_such_move`, `text.sign_repeats_banner`; `NEW 06`: no "jump" in a top-view game without vault, signs add to banners; (open part) no "Girl" | [ ] |

## Stream F (gallery, job record, progress), 4 issues

| Issue | Sev | State | What to see after the deploy | Done |
|---|---|---|---|---|
| #47 A failed job says only "Something went wrong"; a cut game keeps no build record | major | fixed on integration at `2d6edb11` | Every round B job has a build record (DynamoDB item `build#<jobId>`, `docs/OPERATIONS.md`); a failed job (if any, e.g. `NEW 03`) shows a plain reason on the progress screen and its record has the ladder | [ ] |
| #48 Job.changes says what a mission is now, not what was lost | major | fixed on integration at `a34e3a11`; the mission-stage sentence (what a mission lost) stays with stream K (#42, #72) | `NEW 05`, `NEW 06`, `NEW 07`: when the ladder ran, `job.json` changes name the locks opened, the places' lost parts, cut cast, an eased boss and renames; an untouched game has no lines | [ ] |
| #112 The progress list shows "Writing, casting and painting" running during playtesting | polish | fixed on integration at `694f5d84` | Any `NEW`: `timeline.jsonl` shows `fill` done before the first `verify`, and no stage left running at publish | [ ] |
| #113 While the plan is written the progress screen shows 5% and every stage pending | polish | fixed on integration at `ae241ad2` | `NEW 01` (plan review with a change): `timeline.jsonl` shows the design stage running with "Writing the plan" and "Revising the plan with your change" | [ ] |

## Stream D (controls and promises), 4 issues

| Issue | Sev | State | What to see after the deploy | Done |
|---|---|---|---|---|
| #49 Games ship with verify errors: failed checklist lines relabelled warnings | major | fixed on integration at `90647ec`, `96b6384`; prompt half `0185d05f` on `-controls` only | `NEW 04`, `NEW 05`, `NEW 08`: no `checklist.fail` relabelled; every unmet line is an error in the shipped report and a "You asked for ...; the game has ..." line in `job.json` changes; no "Cut to make the game playable: No fighting" double negative | [ ] |
| #50 Text promises what the game lacks | major | not started (D: "Study issues #50, #114, #115" left; #114 since done) | `NEW 01`, `NEW 02`, `NEW 04`, `NEW 06`, `NEW 07`, `NEW 08`: no "gives you"/"take this" without a gift, no "defeat X" without a defeat stage, no banner naming an enemy kind not placed there (`inspect.md`) | [ ] |
| #114 verify's flag.unused is false for flags read by barks and endings | polish | fixed on `-controls` at `098fa631` | `IN cannery-row`: no `flag.unused` for flags read by barks or endings | [ ] |
| #115 verify false alarms: "Tame" not a verb, a shop unaffordable in a rich game | polish | not started | `IN sky-shepherd`: no `no_verb` for "Tame ..." and no `shop_unaffordable` when mission rewards pay the currency | [ ] |

## Stream G (difficulty), 7 issues

| Issue | Sev | State | What to see after the deploy | Done |
|---|---|---|---|---|
| #51 A game asked to be tough plays gentle | major | fixed for regional games on integration at `02f19117`, `41233739`; not for the open-world city (G: Fog and Rye's boss stays won at first try by the practised player, who heals through it) | `NEW 05` (tough): bundle `human` record with profile `practised`, the boss usually won at the second try or later, boss damage well above x0.13. `NEW 02` (tough): note whether Victor Krall is still won at the first try (stays open if so). `NEW 10` (tough boss rush): same | [ ] |
| #52 Auto-balance shrinks the boss when minions do the damage, and ships when it misses | major | not started by name (G: Tick Tock Climb's boss stays at health x0.4 because summons are not scaled) | `NEW 05` and `NEW 07`: the bundle's balance does not cut the boss below its own share while summons do the damage; no `balance.boss_window` warning shipped | [ ] |
| #53 A lost boss fight was answered by cutting every place | major | not started (L's #38 depends on it) | `NEW 05`: with a boss-class failure only, no region is cut (`job.json` changes and the build record's ladder); the minions are fixed first | [ ] |
| #54 A boss the build's playthrough never fought ships unbalanced and unproven | major | not started by name | `NEW 06`: every boss a quest names has a fight in the build record and a `human` entry in the bundle | [ ] |
| #86 Shop prices are not checked against what the game pays | minor | not started by name (G's human stage measures shop prices from one playthrough; not tied to this issue) | `NEW 06`: the Steel Quill (or the shop's prompt-named item) is affordable on the bot's run; `NEW 04`: no 60-penny item in an 11-penny game | [ ] |
| #100 No difficulty question for a story adventure; "no fighting" ships as standard | minor | addressed by G's sheet work (evidence row 6.3: the difficulty question is on every sheet) but not tied to #100 by G | `NEW 08`: `intake.json` offers the difficulty question; `meta.difficulty` is `relaxed` as answered | [ ] |
| #116 "Bigger and bigger waves" are 3 to 7 enemies each | polish | not started | `NEW 07`: wave sizes in `BP` grow to the last wave and the brute kind is held back from the first waves | [ ] |

## Stream I (art), 9 issues

| Issue | Sev | State | What to see after the deploy | Done |
|---|---|---|---|---|
| #55 The picker lets role and one shared word beat the look tags | major | fixed on `-art` at `daffa93d` | `NEW 02`: patrolmen are police, the liquor crate a crate (`assets.json` / `inspect.md` asset table); `NEW 07`: the scarecrow is a scarecrow or flagged and generated; any wrong kind is flagged `kindMismatch`, never shipped as a match | [ ] |
| #56 The small asset-match model overrules a better offline match | major | fixed on `-art` at `daffa93d` | `NEW 04`, `NEW 02`: no slot whose model pick scores under 60% of the offline pick; a wrong-kind slot keeps its flag and gets a sprite | [ ] |
| #57 Wrong species, sex or style | major | fixed on `-art` at `daffa93d` | `NEW 04`: the sky-goat is not a person; `NEW 06`: scribes are human, Pell's sex follows its text; one proportion per cast (title-card and in-game screenshots) | [ ] |
| #58 Library gaps: no goat mount, scarecrow, crow, hotel interior, owlet | major | fixed on `-art` at `d13cadc4`, `924a1316`, `cb3740dc` (new art); check `packages/pipeline/src/assets/study-a-coverage.test.ts` at `67056960` (13 tests, fail on the old library) | `NEW 04`: a goat mount drawn as a goat; `NEW 07`: scarecrow hero and crows; `NEW 08`: hotel lobby tiles; `NEW 05`: clockwork owlets (screenshots) | [ ] |
| #59 The tile set follows the wrong biome | major | fixed on `-art` at `00a7b0e7` | `NEW 05`: the clock's inside uses the `factory` set, no battlements; `NEW 08`: the hotel uses the `library` set, no cannons; `NEW 04`: no city roofs on fields (screenshots, asset table) | [ ] |
| #60 Object art comes only from the mechanic's role | major | fixed on `-art` at `00a7b0e7` | `NEW 07`: lantern pumpkins drawn as pumpkins; `NEW 06`: the bookcase is a bookcase on rollers or a block, never a squashed shelf | [ ] |
| #87 Vehicles: an unused picture beats the right kind; no police art for siren cars | minor | fixed on `-art` at `daffa93d` | `NEW 01`: both hover-bikes are hover-bikes, law cars have police art; `NEW 11`: horses and stagecoaches are what they say | [ ] |
| #88 Projectiles use the shooter's tags | minor | fixed on `-art` at `00a7b0e7` | `NEW 02`: revolvers fire bullets; `NEW 05`: the cog flies as a gear (asset table, screenshot of a shot) | [ ] |
| #89 A 1930s town gets modern cars and a vending machine | minor | fixed on `-art` at `00a7b0e7` (picker) and `d13cadc4`, `cb3740dc` (period art) | `NEW 02`: period cars, street lamps, no hatchback, light-bar cruiser or vending machine (screenshots) | [ ] |

## Stream B (visuals), 3 issues

| Issue | Sev | State | What to see after the deploy | Done |
|---|---|---|---|---|
| #61 Image allowance unused or spent on minor sprites | major | fixed on `-visuals` at `43b344bd` | `NEW 02`, `NEW 04`, `NEW 05`, `NEW 06`, `NEW 07`: the whole allowance is spent, first on the hero and final boss when their picks are wrong-kind or poor (`assets.json` generated list) | [ ] |
| #62 One character, two looks | major | fixed on `-visuals` at `be433c0` | `NEW 01`, `NEW 02`, `NEW 04`: a character who is an NPC and a boss has one asset id in both slots (asset table; screenshots of the talk and the fight) | [ ] |
| #63 The title card copies a wrong player sprite | major | fixed on `-visuals` at `009a0ff` | `NEW 06`, `NEW 07`, `NEW 08`: the title card's hero matches the in-game hero and the look tags (title card image vs a play screenshot) | [ ] |

## Stream C (mechanics), 2 issues

| Issue | Sev | State | What to see after the deploy | Done |
|---|---|---|---|---|
| #90 "Drive to" for a goat you ride | minor | fixed on `-mechanics` at `4cbfe7e`; compile's default stage text and model dialogue stay open | `NEW 04`: mount stages say "Ride to" and "Get on" (guide lines in `BP`, tracker in `play-live`); `NEW 11`: horses ridden. Open part: no "Drive to" from an empty stage line | [ ] |
| #91 Riding a mount over a doorway takes the rider inside on foot | minor | fixed on `-mechanics` at `021dda8` | `NEW 04`: riding over a doorway keeps the rider outside and mounted; a race starting on a doorstep starts in the saddle (`play-live` from the race state) | [ ] |

## Counts at collection

| | Count | Issues |
|---|---|---|
| Fixed on a branch, whole or the part the stream claims | 53 | K 11: #33 #34 #41 #46 #78 #79 #83 #84 #111, in part #43 #45. L 21: #35 #36 #37 #38 #65 #66 #67 #68 #92 #93 #94 #96 #98 #99 #107 #108 #109 #118, in part #69 #120 #122. F 4: #47 #48 #112 #113. D 2: #49 #114. G 1: #51 (regional part). I 9: #55 to #60, #87 #88 #89. B 3: #61 #62 #63. C 2: #90 #91 |
| In progress (a worker named in the stream's log, no pushed commit) | 11 | K: #39 #40 #42 #44 #71 #72 #73 #74 #75 #103 #110 |
| Addressed by other work, not linked to the issue by its stream | 1 | G: #100 |
| Not started | 25 | K 6: #76 #77 #80 #81 #82 #85. L 12: #64 #70 #95 #97 #101 #102 #104 #105 #106 #117 #119 #121. D 2: #50 #115. G 5: #52 #53 #54 #86 #116 |
| On `main` | 0 | |

## Round B: the difficulty asked for against the difficulty played

Issue #124 (stream G, "tough is not tough") and #51. One row per round B game, filled from the make run (`state.json`: the answer sent and what the sheet and the game card show) and from the real-player pass (`live/report.md`: deaths, sim time to the ending, boss fights and how long each lasted). A tough game finished without a fall, or a relaxed game the script cannot finish for falls, is a finding in that direction.

| # | Game | Asked | On the sheet and card | Playtest line shown | Real player: deaths | Sim time to the end | Boss fights (seconds each) | Verdict |
|---|---|---|---|---|---|---|---|---|
| 01 | ringside-couriers | standard | | | | | | |
| 02 | cannery-row | tough | | | | | | |
| 03 | ice-shelf | standard | | | | | | |
| 04 | sky-shepherd | relaxed | | | | | | |
| 05 | clockwork-mouse | tough | | | | | | |
| 06 | drowned-archive | standard | | | | | | |
| 07 | pumpkin-watch | standard | | | | | | |
| 08 | hotel-heron | relaxed | | | | | | |
| 09 | tide-knight | relaxed | | | | | | |
| 10 | kitchen-titans | tough | | | | | | |
| 11 | dry-gulch | standard | | | | | | |
| 12 | oasis-keepers | relaxed | | | | | | |
| 13 | paper-fox | standard | | | | | | |
| 14 | redline-canyon | standard | | | | | | |
| 15 | last-ferry | tough | | | | | | |

Round A, for comparison (same prompts 01 to 08): Tick Tock Climb, tough: 0 deaths, 37 s, boss 22 s (too easy). The other rows are filled as round A's real-player passes finish.
